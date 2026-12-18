"""Tests for CAPE content dependency graph (CAPE-24)."""

import pytest

from apps.cape.models import ContentDependencyEdge
from apps.cape.services.dependency_graph import DependencyGraph, EdgeSpec


@pytest.mark.django_db
class TestDependencyGraph:
    def test_add_edge_creates_dependency_edge(self):
        graph = DependencyGraph()
        edge = graph.add_edge("catalog", "adventure", "pirate-bay", "catalog", "npc", "pip")
        assert isinstance(edge, ContentDependencyEdge)
        assert edge.from_engine == "catalog"
        assert edge.to_engine == "catalog"
        assert edge.edge_type == "requires"

    def test_add_edge_idempotent(self):
        graph = DependencyGraph()
        graph.add_edge("catalog", "adventure", "pirate-bay", "catalog", "npc", "pip")
        graph.add_edge("catalog", "adventure", "pirate-bay", "catalog", "npc", "pip")
        count = ContentDependencyEdge.objects.filter(
            from_stable_id="pirate-bay", to_stable_id="pip"
        ).count()
        assert count == 1

    def test_get_dependencies_returns_edges_from_node(self):
        graph = DependencyGraph()
        graph.add_edge("catalog", "adventure", "adv-01", "catalog", "npc", "npc-01")
        graph.add_edge("catalog", "adventure", "adv-01", "assets", "content-asset", "chest-01")
        deps = graph.get_dependencies("catalog", "adventure", "adv-01")
        assert len(deps) == 2
        targets = {e.to_stable_id for e in deps}
        assert "npc-01" in targets
        assert "chest-01" in targets

    def test_get_dependents_returns_reverse_edges(self):
        graph = DependencyGraph()
        graph.add_edge("catalog", "adventure", "adv-01", "catalog", "npc", "pip")
        graph.add_edge("catalog", "adventure", "adv-02", "catalog", "npc", "pip")
        dependents = graph.get_dependents("catalog", "npc", "pip")
        assert len(dependents) == 2
        sources = {e.from_stable_id for e in dependents}
        assert "adv-01" in sources
        assert "adv-02" in sources

    def test_impact_analysis_returns_dict(self):
        graph = DependencyGraph()
        graph.add_edge("catalog", "adventure", "adv-01", "catalog", "npc", "pip")
        result = graph.impact_analysis("catalog", "npc", "pip")
        assert "direct_dependents" in result
        assert "total_affected" in result
        assert result["total_affected"] >= 1

    def test_impact_analysis_no_dependents(self):
        graph = DependencyGraph()
        result = graph.impact_analysis("catalog", "npc", "isolated-npc")
        assert result["total_affected"] == 0
        assert result["direct_dependents"] == []

    def test_add_edges_bulk(self):
        graph = DependencyGraph()
        specs = [
            EdgeSpec("catalog", "adventure", "adv-bulk", "catalog", "npc", f"npc-{i}")
            for i in range(3)
        ]
        graph.add_edges(specs)
        deps = graph.get_dependencies("catalog", "adventure", "adv-bulk")
        assert len(deps) == 3

    def test_detect_cycles_finds_simple_cycle(self):
        graph = DependencyGraph()
        graph.add_edge("catalog", "quest", "q1", "catalog", "quest", "q2")
        graph.add_edge("catalog", "quest", "q2", "catalog", "quest", "q1")
        cycles = graph.detect_cycles("catalog", "quest", "q1")
        assert len(cycles) >= 1

    def test_detect_cycles_no_cycle(self):
        graph = DependencyGraph()
        graph.add_edge("catalog", "adventure", "linear-adv", "catalog", "npc", "linear-npc")
        cycles = graph.detect_cycles("catalog", "adventure", "linear-adv")
        assert cycles == []

    def test_publication_order_sorts_dependencies_first(self):
        graph = DependencyGraph()
        graph.add_edge("catalog", "adventure", "adv", "catalog", "npc", "npc")
        graph.add_edge("catalog", "npc", "npc", "assets", "content-asset", "asset")
        order = graph.publication_order(["catalog/adventure/adv", "catalog/npc/npc", "assets/content-asset/asset"])
        adv_i = order.index("catalog/adventure/adv")
        npc_i = order.index("catalog/npc/npc")
        asset_i = order.index("assets/content-asset/asset")
        assert asset_i < npc_i < adv_i

    def test_publication_order_raises_on_cycle(self):
        from apps.cape.services.dependency_graph import DependencyGraph as DG

        graph = DG()
        graph.add_edge("catalog", "quest", "cycle-q1", "catalog", "quest", "cycle-q2")
        graph.add_edge("catalog", "quest", "cycle-q2", "catalog", "quest", "cycle-q1")
        with pytest.raises(ValueError, match="[Cc]ycle"):
            graph.publication_order(
                ["catalog/quest/cycle-q1", "catalog/quest/cycle-q2"]
            )
