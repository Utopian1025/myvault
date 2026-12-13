"""Desktopia 的离线模型导出。将带修改器、硬边、平滑法线和材质的网格烘焙为可离线加载的轻量资源。"""
from pathlib import Path
import json
import math
import re
import bpy


def _srgb(c):
    c = min(1, max(0, c))
    return round(255 * (12.92 * c if c <= .0031308 else 1.055 * c ** (1 / 2.4) - .055))


def _material(material):
    if material is None:
        return ("default", "flat", "#ebdfcb")
    rgba = material.diffuse_color
    if material.use_nodes and material.node_tree:
        bsdf = next((n for n in material.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
        if bsdf and not bsdf.inputs["Base Color"].is_linked:
            rgba = bsdf.inputs["Base Color"].default_value
    color = "#" + "".join(f"{_srgb(c):02x}" for c in rgba[:3])
    return (material.name, material.get("mat", "flat"), color)


def export_asset(name, objects, dst, *, scene=None, budget=None):
    """Coordinates are Blender X/Y/Z, in metres. The pivot is the scene origin.
    Material custom property 'mat' is a key in PP.g3.MAT. Hidden render meshes are skipped.
    Objects named with <scene> prefix load only in the matching portal worker.
    """
    if not re.fullmatch(r"[A-Za-z][A-Za-z0-9_]*", name):
        raise ValueError("Invalid model name")
    if scene is None:
        scene = next((s for s in ("metro","brook","castle","fauna","city") if name.startswith(s)), "all")
    graph = bpy.context.evaluated_depsgraph_get()
    verts, faces, palette, index = [], [], [], {}
    bpy.context.view_layer.update()
    for source in sorted(objects, key=lambda o: o.name):
        if source.hide_render or source.type not in {"MESH", "CURVE", "SURFACE", "FONT"}:
            continue
        obj = source.evaluated_get(graph)
        world = obj.matrix_world.copy()
        det = world.to_3x3().determinant()
        if abs(det) < 1e-12:
            raise ValueError(f"Singular transform on {source.name}")
        normal = world.inverted().transposed().to_3x3()
        mesh = obj.to_mesh()
        try:
            mesh.calc_loop_triangles()
            points = [tuple(round(v * 10000) for v in (world @ p.co)) for p in mesh.vertices]
            norms = [tuple(round(v * 32767) for v in (normal @ n.vector).normalized()) for n in mesh.corner_normals]
            slots = [_material(slot.material) for slot in obj.material_slots] or [_material(None)]
            for tri in mesh.loop_triangles:
                if tri.area < 1e-12:
                    continue
                mat = slots[tri.material_index] if tri.material_index < len(slots) else _material(None)
                if mat not in palette:
                    palette.append(mat)
                corners = []
                loops = list(tri.loops)
                if det < 0:
                    loops.reverse()
                for loop in loops:
                    p = points[mesh.loops[loop].vertex_index] + norms[loop]
                    if p not in index:
                        index[p] = len(index)
                        verts.extend(p)
                    corners.append(index[p])
                a, b, c = [verts[i*6:i*6+3] for i in corners]
                ab = [b[i]-a[i] for i in range(3)]
                ac = [c[i]-a[i] for i in range(3)]
                if not any(ab[i]*ac[(i+1)%3] != ab[(i+1)%3]*ac[i] for i in range(3)):
                    continue
                faces.extend(corners + [palette.index(mat)])
        finally:
            obj.to_mesh_clear()
    count = len(faces)//4
    if not count or (budget is not None and count > budget):
        raise ValueError(f"{name} triangle count {count} fails budget {budget}")
    payload = {"name":name, "scene":scene, "materials":palette, "v":verts, "f":faces}
    path = Path(dst)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text("// Blender · "+name+" · "+str(count)+" triangles\nwindow.PP.ATELIER.register(" +
                    json.dumps(payload, ensure_ascii=True, separators=(',',':'), allow_nan=False) + ");\n", encoding="utf-8", newline="\n")
    print(f"Desktopia asset {name} · {count} triangles · {len(index)} split normals · {path.stat().st_size} bytes")
    return payload
