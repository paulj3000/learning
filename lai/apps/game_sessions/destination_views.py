"""NAV-ENGINE-02a: `GET children/<id>/destinations/`, the server's navigation access answer.

The world graph on the client (NAV-ENGINE-02b) joins each `DestinationId` to its Place slug and
3D region id, and takes the open/locked decision from here; it never decides access itself.
Deny by default: another family's child is a 404 before this runs (`ChildScopedAPIView`), and a
hidden Place or Area is simply absent, exactly like one that does not exist.
"""

from rest_framework.response import Response

from apps.users.scoping import ChildScopedAPIView

from .destination_access import DESTINATIONS_VERSION, Access, child_destinations


def access_json(access: Access) -> dict:
    data: dict = {"open": access.open}
    if not access.open:
        data["reason"] = access.reason
        if access.hint:
            data["hint"] = access.hint
        if access.missing:
            data["missing"] = list(access.missing)
    return data


class DestinationAccessView(ChildScopedAPIView):
    def get(self, request, child_id):
        places, areas = child_destinations(self.child)
        return Response(
            {
                "version": DESTINATIONS_VERSION,
                "places": [
                    {"slug": d.place.slug, "island": d.place.world.slug, **access_json(d.access)}
                    for d in places
                ],
                "areas": [
                    {
                        "regionId": d.region.region_id,
                        "place": d.region.location.slug,
                        **access_json(d.access),
                    }
                    for d in areas
                ],
            }
        )
