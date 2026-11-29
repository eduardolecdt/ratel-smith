"""Ajudas dos répteis (jacaré, tartaruga).

pesos_em_malha_limpa(): troca o cálculo de pesos da base por um bone heat feito numa cópia
limpa da pele (sem vértices duplicados/triângulos degenerados). Na pele escamada (bem densa e
deslocada) o bone heat direto falha e cai inteiro no peso por distância.
"""
import bpy, bmesh
from mathutils.kdtree import KDTree
import base as B

def _calcular_pesos_limpo():
    arm = B._criar_armadura()
    arm_d = arm.data
    bm = bmesh.new()
    bm.from_mesh(B.ME)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.003)
    bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=0.002)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me_l = bpy.data.meshes.new('PeleLimpa')
    bm.to_mesh(me_l)
    bm.free()
    tmp = bpy.data.objects.new('PeleLimpa', me_l)
    B.colecao.objects.link(tmp)
    for b in arm_d.bones:
        b.use_deform = b.name not in B.PONTEIRAS and b.name not in B.FORA_DA_PELE
    bpy.ops.object.select_all(action='DESELECT')
    tmp.select_set(True)
    arm.select_set(True)
    bpy.context.view_layer.objects.active = arm
    try:
        bpy.ops.object.parent_set(type='ARMATURE_AUTO')
    except Exception as e:
        print(f'[{B.ID}] bone heat (limpa) falhou:', e)
    nomes = {g.index: g.name for g in tmp.vertex_groups}
    pl = [[(nomes[g.group], g.weight) for g in v.groups if g.weight > 1e-3] for v in me_l.vertices]
    kd = KDTree(len(me_l.vertices))
    for v in me_l.vertices:
        kd.insert(v.co, v.index)
    kd.balance()
    f = B.pesos_cadeia(B._segs_pele(), 4)
    pesos, vazios = [], 0
    for v in B.ME.vertices:
        w = pl[kd.find(v.co)[1]]
        if not w:
            vazios += 1
            w = list(f(v.co).items())
        pesos.append(w)
    print(f'[{B.ID}] bone heat na malha limpa: {vazios} de {len(pesos)} vértices sem peso (completados por distância)')
    bpy.data.objects.remove(tmp)
    bpy.data.meshes.remove(me_l)
    bpy.data.objects.remove(arm)
    bpy.data.armatures.remove(arm_d)
    B.PESOS_PELE = pesos
    B.KD = KDTree(B.N_PELE)
    for i, v in enumerate(B.ME.vertices):
        B.KD.insert(v.co, i)
    B.KD.balance()

def pesos_em_malha_limpa():
    B._calcular_pesos = _calcular_pesos_limpo
