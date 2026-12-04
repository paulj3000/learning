"""Preparing one model out of a multi-model pack (TR-PALM-02, TR-ENV-02). No database."""

import io
import json
import struct
import zlib

import pytest

from apps.assets import gltf_prep, png_tools
from apps.assets.png_tools import Png
from apps.assets.validation import validate_model

from .pack_files import pack_glb, rgba_png

NODES = {"Tall": (1.0, 0.6, 5.0), "Short": (2.0, 2.0, 1.0)}


def prepared(name="Tall", data=None, **options):
    document, binary = gltf_prep.read_glb(data or pack_glb(NODES, texture=rgba_png(16, 16)))
    return gltf_prep.extract_model(document, binary, name, **options)


def output(model):
    document, binary = gltf_prep.read_glb(model.data)
    positions = gltf_prep._read_accessor(
        document, binary, document["meshes"][0]["primitives"][0]["attributes"]["POSITION"]
    )
    return document, binary, positions


def test_one_node_becomes_a_standalone_y_up_model_standing_on_its_origin():
    model = prepared()
    document, _binary, positions = output(model)
    assert document["nodes"] == [{"name": "Tall", "mesh": 0}]  # identity transform
    assert document["scenes"] == [{"nodes": [0]}]
    assert "cameras" not in document and "animations" not in document
    assert "extras" not in json_text(model)
    ys = [p[1] for p in positions]
    assert min(ys) == pytest.approx(0.0, abs=1e-6)
    assert max(ys) == pytest.approx(5.0, abs=1e-5)  # Z-up height became Y, x100 baked in
    assert model.dimensions == {"x": 1.0, "y": 5.0, "z": 0.6}
    # The node's 100 m translation is gone: the trunk's foot stays on the vertical axis.
    xs = [p[0] for p in positions]
    assert min(xs) == pytest.approx(-0.5) and max(xs) == pytest.approx(0.5)
    assert model.triangles == 12 and model.vertices == 8


def json_text(model) -> str:
    length = struct.unpack_from("<I", model.data, 12)[0]
    return model.data[20 : 20 + length].decode()


def test_the_output_passes_the_asset_library_validation_with_its_real_bounds():
    model = prepared(target_height=4.6)
    result = validate_model(io.BytesIO(model.data), size=len(model.data))
    assert result.passed, result.report()
    assert result.dimensions["y"] == pytest.approx(4.6, abs=1e-3)


def test_fit_scales_uniformly_along_the_named_axis():
    model = prepared("Short", fit=("x", 3.0))
    assert model.dimensions == {"x": 3.0, "y": 1.5, "z": 3.0}
    assert any("x1.5000" in note for note in model.modifications)


def test_fit_box_fills_a_layout_box_per_axis_and_corrects_the_normals():
    model = prepared("Short", fit_box=(1.2, 0.3, 1.2), center_footprint=True)
    assert model.dimensions == pytest.approx({"x": 1.2, "y": 0.3, "z": 1.2}, abs=1e-4)
    assert any(
        "Scaled per axis" in note and "normals corrected" in note for note in model.modifications
    )
    document, binary, _positions = output(model)
    normals = gltf_prep._read_accessor(
        document, binary, document["meshes"][0]["primitives"][0]["attributes"]["NORMAL"]
    )
    for n in normals:
        assert sum(v * v for v in n) == pytest.approx(1.0, abs=1e-5)
    result = validate_model(io.BytesIO(model.data), size=len(model.data))
    assert result.passed, result.report()


def test_fit_box_is_exclusive_and_needs_positive_sizes():
    with pytest.raises(gltf_prep.PrepError, match="not several"):
        prepared("Short", fit_box=(1.0, 1.0, 1.0), fit=("x", 1.0))
    with pytest.raises(gltf_prep.PrepError, match="three positive"):
        prepared("Short", fit_box=(1.0, 0.0, 1.0))


def test_yaw_turns_a_long_axis_onto_x_and_footprints_can_be_centred():
    model = prepared("Tall", yaw_degrees=90.0, center_footprint=True)
    assert model.dimensions["x"] == pytest.approx(0.6, abs=1e-4)
    assert model.dimensions["z"] == pytest.approx(1.0, abs=1e-4)
    _document, _binary, positions = output(model)
    assert sum(p[0] for p in positions) == pytest.approx(0.0, abs=1e-5)


def test_align_axis_lays_an_icon_posed_model_down():
    # After the bake the box is 1.0 wide (X), 5.0 tall (Y), 0.6 deep (Z). Turning its tall axis
    # onto X lays it down; a quarter roll about X then swaps its height and depth.
    lying = prepared("Tall", align_axis=(0.0, 1.0, 0.0), center_footprint=True)
    assert lying.dimensions == {"x": 5.0, "y": 1.0, "z": 0.6}
    rolled = prepared("Tall", align_axis=(0.0, 1.0, 0.0), roll_degrees=90.0)
    assert rolled.dimensions == {"x": 5.0, "y": 0.6, "z": 1.0}
    assert any("Re-posed" in note for note in rolled.modifications)


def test_shortest_arc_handles_opposite_vectors():
    quaternion = gltf_prep._shortest_arc((-1.0, 0.0, 0.0), (1.0, 0.0, 0.0))
    turned = gltf_prep._apply(gltf_prep._rotation_matrix(quaternion), (-1.0, 0.0, 0.0))
    assert turned == pytest.approx((1.0, 0.0, 0.0), abs=1e-9)


def test_material_fixes_cut_out_alpha_and_drop_fbx_metalness():
    fixes = gltf_prep.MaterialFixes(
        blend_to_mask=True, double_sided_cutouts=True, metallic=0.0, roughness=1.0
    )
    document, _binary, _positions = output(prepared(fixes=fixes))
    (material,) = document["materials"]
    assert material["alphaMode"] == "MASK" and material["alphaCutoff"] == 0.5
    assert material["doubleSided"] is True
    assert material["pbrMetallicRoughness"]["metallicFactor"] == 0.0
    assert material["pbrMetallicRoughness"]["roughnessFactor"] == 1.0
    plain, _b, _p = output(prepared())
    assert plain["materials"][0]["alphaMode"] == "BLEND"  # nothing changes unless asked


def test_textures_are_embedded_and_shrunk_once_per_image():
    cache = {}
    data = pack_glb(NODES, texture=rgba_png(32, 32))
    first = prepared("Tall", data=data, max_texture_size=8, texture_cache=cache)
    second = prepared("Short", data=data, max_texture_size=8, texture_cache=cache)
    assert len(cache) == 1
    for model in (first, second):
        document, binary = gltf_prep.read_glb(model.data)
        view = document["bufferViews"][document["images"][0]["bufferView"]]
        image = binary[view["byteOffset"] : view["byteOffset"] + view["byteLength"]]
        assert png_tools.dimensions(image) == (8, 8)
        assert model.textures[0]["from"] == [32, 32] and model.textures[0]["to"] == [8, 8]


def test_preparation_is_deterministic():
    assert prepared(target_height=3.0).data == prepared(target_height=3.0).data


@pytest.mark.parametrize(
    ("data", "name", "message"),
    [
        (pack_glb(NODES), "Missing", "Expected exactly one node"),
        (b"glTF" + b"\x00" * 30, "Tall", "not a glTF 2.0 binary"),
        (b"short", "Tall", "too short"),
    ],
)
def test_refuses_what_it_cannot_prepare(data, name, message):
    with pytest.raises(gltf_prep.PrepError, match=message):
        document, binary = gltf_prep.read_glb(data)
        gltf_prep.extract_model(document, binary, name)


def test_bakes_a_positive_non_uniform_scale_before_the_rotation():
    # Kenney Food Kit 2.0 nodes carry a non-uniform scale (TR2-07). glTF scales, then rotates:
    # the node's local Y (depth) halves, and after Z-up to Y-up that is the world's Z.
    document, binary = gltf_prep.read_glb(pack_glb(NODES))
    document["nodes"][1]["scale"] = [100.0, 50.0, 100.0]
    model = gltf_prep.extract_model(document, binary, "Tall")
    assert model.dimensions == pytest.approx({"x": 1.0, "y": 5.0, "z": 0.3}, abs=1e-4)
    assert any("non-uniform scale" in note for note in model.modifications)
    out_document, out_binary = gltf_prep.read_glb(model.data)
    normals = gltf_prep._read_accessor(
        out_document,
        out_binary,
        out_document["meshes"][0]["primitives"][0]["attributes"]["NORMAL"],
    )
    for n in normals:
        assert sum(v * v for v in n) == pytest.approx(1.0, abs=1e-5)


@pytest.mark.parametrize("scale", [[100.0, -50.0, 100.0], [100.0, 0.0, 100.0]])
def test_refuses_a_zero_or_negative_scale(scale):
    document, binary = gltf_prep.read_glb(pack_glb(NODES))
    document["nodes"][1]["scale"] = scale
    with pytest.raises(gltf_prep.PrepError, match="zero or negative"):
        gltf_prep.extract_model(document, binary, "Tall")


def test_refuses_an_image_that_is_not_embedded():
    data = pack_glb(NODES, texture=rgba_png(4, 4))
    document, binary = gltf_prep.read_glb(data)
    document["images"][0] = {"uri": "https://example.invalid/leaves.png"}
    with pytest.raises(gltf_prep.PrepError, match="embedded"):
        gltf_prep.extract_model(document, binary, "Tall")


# --- PNG ----------------------------------------------------------------------------------------


def _png_with_filter(kind: int, width: int = 4, height: int = 3) -> tuple[bytes, bytes]:
    """A raw RGB PNG whose every row uses filter `kind`, and its decoded pixels."""
    pixels = bytes(
        (x * 20 + y * 7 + c * 3) % 256
        for y in range(height)
        for x in range(width)
        for c in range(3)
    )
    stride, bpp = width * 3, 3
    raw = bytearray()
    previous = bytes(stride)
    for y in range(height):
        line = pixels[y * stride : (y + 1) * stride]
        out = bytearray(stride)
        for i in range(stride):
            a = line[i - bpp] if i >= bpp else 0
            b = previous[i]
            c = previous[i - bpp] if i >= bpp else 0
            if kind == 0:
                predictor = 0
            elif kind == 1:
                predictor = a
            elif kind == 2:
                predictor = b
            elif kind == 3:
                predictor = (a + b) >> 1
            else:
                p = a + b - c
                pa, pb, pc = abs(p - a), abs(p - b), abs(p - c)
                predictor = a if pa <= pb and pa <= pc else (b if pb <= pc else c)
            out[i] = (line[i] - predictor) & 0xFF
        raw += bytes((kind,)) + out
        previous = line
    header = struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0)
    data = (
        png_tools.SIGNATURE
        + png_tools._chunk(b"IHDR", header)
        + png_tools._chunk(b"IDAT", zlib.compress(bytes(raw)))
        + png_tools._chunk(b"IEND", b"")
    )
    return data, pixels


@pytest.mark.parametrize("kind", [0, 1, 2, 3, 4])
def test_png_decodes_every_filter_type(kind):
    data, pixels = _png_with_filter(kind)
    image = png_tools.decode(data)
    assert (image.width, image.height, image.channels) == (4, 3, 3)
    assert image.pixels == pixels


def test_png_round_trips_and_halves_with_alpha_weighted_colour():
    # Two opaque red pixels next to two transparent white ones: no pale fringe.
    image = Png(2, 2, 4, bytes([200, 0, 0, 255, 255, 255, 255, 0] * 2))
    assert png_tools.decode(png_tools.encode(image)) == image
    half = png_tools.halve(image)
    assert (half.width, half.height) == (1, 1)
    assert half.pixels == bytes([200, 0, 0, 128])


def test_downscale_png_leaves_small_and_unsupported_images_alone():
    small = rgba_png(8, 8)
    assert png_tools.downscale_png(small, 8) is None
    assert png_tools.downscale_png(b"not a png", 8) is None
    palette = bytearray(rgba_png(16, 16))
    palette[25] = 3  # colour type: palette
    assert png_tools.downscale_png(bytes(palette), 8) is None
    shrunk = png_tools.downscale_png(rgba_png(16, 16), 8)
    assert png_tools.dimensions(shrunk) == (8, 8)


# --- .gltf with sibling files (ENV-2) -----------------------------------------------------------


def _split(data: bytes):
    document, binary = gltf_prep.read_glb(data)
    document["buffers"] = [{"byteLength": len(binary), "uri": "Model.bin"}]
    return json.dumps(document).encode(), binary


def test_read_gltf_pulls_in_its_bin_and_images_by_plain_name():
    gltf, binary = _split(pack_glb(NODES))
    document, assembled = gltf_prep.read_gltf(gltf, {"Model.bin": binary}.get)
    assert document["buffers"] == [{"byteLength": len(assembled)}]
    model = gltf_prep.extract_model(document, assembled, "Tall")
    assert model.dimensions["y"] == pytest.approx(5.0)


@pytest.mark.parametrize(
    "uri", ["../secret.bin", "/etc/passwd", "https://example.invalid/m.bin", "sub/dir.bin"]
)
def test_read_gltf_never_follows_paths_or_urls(uri):
    gltf, binary = _split(pack_glb(NODES))
    document = json.loads(gltf)
    document["buffers"][0]["uri"] = uri
    with pytest.raises(gltf_prep.PrepError, match="plain file name"):
        gltf_prep.read_gltf(json.dumps(document).encode(), lambda name: binary)


def test_read_gltf_refuses_missing_and_short_files():
    gltf, binary = _split(pack_glb(NODES))
    with pytest.raises(gltf_prep.PrepError, match="not in the source"):
        gltf_prep.read_gltf(gltf, lambda name: None)
    with pytest.raises(gltf_prep.PrepError, match="shorter"):
        gltf_prep.read_gltf(gltf, lambda name: binary[:10])
    with pytest.raises(gltf_prep.PrepError, match="glTF 2.0"):
        gltf_prep.read_gltf(b'{"asset": {"version": "1.0"}}', lambda name: None)


# --- LAI-07 A4: malformed source graphs are a PrepError, never a hang or a crash ---------------


def _pack_document():
    return gltf_prep.read_glb(pack_glb(NODES))


def _index(document, name):
    return next(i for i, node in enumerate(document["nodes"]) if node.get("name") == name)


def _extract_bounded(document, binary, name, **options):
    """Runs the extraction in a thread so a regression to an endless walk fails, not hangs."""
    import threading

    outcome = {}

    def run():
        try:
            outcome["model"] = gltf_prep.extract_model(document, binary, name, **options)
        except Exception as error:  # noqa: BLE001 - the test inspects whatever was raised
            outcome["error"] = error

    worker = threading.Thread(target=run, daemon=True)
    worker.start()
    worker.join(timeout=10)
    assert not worker.is_alive(), "extract_model did not finish: the child walk is unbounded"
    return outcome


def test_a_cyclic_child_graph_is_refused_instead_of_looping():
    document, binary = _pack_document()
    tall, short = _index(document, "Tall"), _index(document, "Short")
    document["nodes"][tall]["children"] = [short]
    document["nodes"][short]["children"] = [tall]
    outcome = _extract_bounded(document, binary, "Tall", include_children=True)
    assert isinstance(outcome.get("error"), gltf_prep.PrepError)
    assert "appears twice" in str(outcome["error"])


@pytest.mark.parametrize("children", [[99], [-1], "1", [True], 4])
def test_malformed_children_are_a_prep_error(children):
    document, binary = _pack_document()
    document["nodes"][_index(document, "Tall")]["children"] = children
    outcome = _extract_bounded(document, binary, "Tall", include_children=True)
    assert isinstance(outcome.get("error"), gltf_prep.PrepError)


def test_unforeseen_malformed_data_becomes_a_prep_error():
    """A buffer view without a byteLength raised KeyError; any such shape is now a PrepError."""
    document, binary = _pack_document()
    for view in document["bufferViews"]:
        view.pop("byteLength")
    with pytest.raises(gltf_prep.PrepError):
        gltf_prep.extract_model(document, binary, "Tall")
    document, binary = _pack_document()
    document["meshes"] = "not a list"
    with pytest.raises(gltf_prep.PrepError, match="malformed"):
        gltf_prep.extract_model(document, binary, "Tall")


def test_a_valid_child_graph_still_bakes_every_mesh_below_the_node():
    document, binary = _pack_document()
    tall, short = _index(document, "Tall"), _index(document, "Short")
    document["nodes"][tall]["children"] = [short]
    with_child = _extract_bounded(document, binary, "Tall", include_children=True)["model"]
    alone = gltf_prep.extract_model(*_pack_document(), "Tall")
    assert with_child.triangles == 2 * alone.triangles
