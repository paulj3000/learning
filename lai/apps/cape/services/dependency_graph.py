"""CAPE content dependency graph service (CAPE-24).

Tracks cross-engine dependencies (adventure → NPC, NPC → sound cue,
quest → challenge-spec, etc.) through ContentDependencyEdge rows.

This supplements per-app asset-usage tracking already in
apps.catalog.dependencies; it operates at the higher content level.
"""

from __future__ import annotations

from dataclasses import dataclass


@dataclass
class EdgeSpec:
    from_engine: str
    from_kind: str
    from_stable_id: str
    to_engine: str
    to_kind: str
    to_stable_id: str
    edge_type: str = "requires"


class DependencyGraph:
    """Service for recording and querying the CAPE content dependency graph."""

    def add_edge(
        self,
        from_engine: str,
        from_kind: str,
        from_stable_id: str,
        to_engine: str,
        to_kind: str,
        to_stable_id: str,
        edge_type: str = "requires",
    ):
        from apps.cape.models import ContentDependencyEdge

        edge, _ = ContentDependencyEdge.objects.get_or_create(
            from_engine=from_engine,
            from_kind=from_kind,
            from_stable_id=from_stable_id,
            to_engine=to_engine,
            to_kind=to_kind,
            to_stable_id=to_stable_id,
            edge_type=edge_type,
        )
        return edge

    def add_edges(self, specs: list[EdgeSpec]):
        return [
            self.add_edge(
                s.from_engine,
                s.from_kind,
                s.from_stable_id,
                s.to_engine,
                s.to_kind,
                s.to_stable_id,
                s.edge_type,
            )
            for s in specs
        ]

    def get_dependencies(self, engine_id: str, kind: str, stable_id: str):
        """Return all edges where this item is the source (what it depends on)."""
        from apps.cape.models import ContentDependencyEdge

        return list(
            ContentDependencyEdge.objects.filter(
                from_engine=engine_id,
                from_kind=kind,
                from_stable_id=stable_id,
            )
        )

    def get_dependents(self, engine_id: str, kind: str, stable_id: str):
        """Return all edges where this item is the target (what depends on it)."""
        from apps.cape.models import ContentDependencyEdge

        return list(
            ContentDependencyEdge.objects.filter(
                to_engine=engine_id,
                to_kind=kind,
                to_stable_id=stable_id,
            )
        )

    def impact_analysis(self, engine_id: str, kind: str, stable_id: str) -> dict:
        """What content is affected if this item changes.

        Returns:
          direct_dependents: immediate edges that reference this item
          total_affected: total unique stable_ids in the transitive dependent set
        """
        seen: set[str] = set()
        direct = self.get_dependents(engine_id, kind, stable_id)

        queue = list(direct)
        while queue:
            edge = queue.pop()
            key = f"{edge.from_engine}/{edge.from_kind}/{edge.from_stable_id}"
            if key not in seen:
                seen.add(key)
                queue.extend(
                    self.get_dependents(edge.from_engine, edge.from_kind, edge.from_stable_id)
                )

        return {
            "direct_dependents": [
                {
                    "engine": e.from_engine,
                    "kind": e.from_kind,
                    "stable_id": e.from_stable_id,
                    "edge_type": e.edge_type,
                }
                for e in direct
            ],
            "total_affected": len(seen),
        }

    def detect_cycles(self, engine_id: str, kind: str, stable_id: str) -> list[list[str]]:
        """DFS cycle detection starting from the given node.

        Returns a list of cycles (each cycle is a list of stable_ids).
        Circular content dependencies are forbidden for publication.
        """
        cycles: list[list[str]] = []
        path: list[str] = []
        visited: set[str] = set()

        def dfs(eid: str, knd: str, sid: str) -> None:
            key = f"{eid}/{knd}/{sid}"
            if key in visited:
                return
            if key in path:
                cycle_start = path.index(key)
                cycles.append(path[cycle_start:] + [key])
                return
            path.append(key)
            for edge in self.get_dependencies(eid, knd, sid):
                dfs(edge.to_engine, edge.to_kind, edge.to_stable_id)
            path.pop()
            visited.add(key)

        dfs(engine_id, kind, stable_id)
        return cycles

    def _full_id(self, edge, side: str) -> str:
        """Return 'engine/kind/stable_id' for one side of an edge."""
        engine = getattr(edge, f"{side}_engine")
        kind = getattr(edge, f"{side}_kind")
        stable_id = getattr(edge, f"{side}_stable_id")
        return f"{engine}/{kind}/{stable_id}"

    def publication_order(self, stable_ids: list[str]) -> list[str]:
        """Topological sort so dependencies are published before dependents.

        stable_ids: list of '<engine>/<kind>/<record_key>' strings.
        Returns sorted order (dependencies first).
        Raises ValueError if cycles are detected.
        """
        from apps.cape.models import ContentDependencyEdge

        in_set = set(stable_ids)
        # Build adjacency: node -> set of nodes it depends on
        deps: dict[str, set[str]] = {sid: set() for sid in in_set}

        # Parse stable_ids into component triples for the DB lookup
        from_parts = [s.split("/", 2) for s in stable_ids if len(s.split("/", 2)) == 3]
        from_engines = [p[0] for p in from_parts]
        from_kinds = [p[1] for p in from_parts]
        from_records = [p[2] for p in from_parts]

        relevant_edges = ContentDependencyEdge.objects.filter(
            from_engine__in=from_engines,
            from_kind__in=from_kinds,
            from_stable_id__in=from_records,
            to_engine__in=from_engines,
            to_kind__in=from_kinds,
            to_stable_id__in=from_records,
        )
        for edge in relevant_edges:
            from_full = self._full_id(edge, "from")
            to_full = self._full_id(edge, "to")
            if from_full in in_set and to_full in in_set:
                deps[from_full].add(to_full)

        order: list[str] = []
        visited: set[str] = set()
        in_progress: set[str] = set()

        def visit(node: str) -> None:
            if node in in_progress:
                raise ValueError(f"Cycle detected involving {node}")
            if node in visited:
                return
            in_progress.add(node)
            for dep in deps.get(node, set()):
                visit(dep)
            in_progress.remove(node)
            visited.add(node)
            order.append(node)

        for sid in stable_ids:
            visit(sid)

        return order
