"""B1, passo 1: inventário do modelo do cavaleiro.

Uso (sem janela):
    blender --background --factory-startup --python inspecionar.py -- <modelo.glb> <pasta-de-saida>

Abre o .glb SÓ pelo importador glTF do Blender (arquivo baixado = dado não confiável) e grava:
 - inventario.json: objetos, malhas, materiais e texturas, armadura e ossos (com os de cabeça,
   pescoço e coluna achados por nome), caixa do elmo pelos pesos do osso da cabeça, teste de
   armadura oca e mapa das aberturas do elmo (fresta do visor) por raios.
 - inspecao/*.png: vistas rápidas em Workbench (corpo de frente e de costas, elmo de frente e de lado).
"""
import json
import math
import os
import sys

import bpy
from mathutils import Vector

PALAVRAS = {
    "cabeca": ("head",),
    "pescoco": ("neck",),
    "coluna": ("spine", "chest", "torso"),
    "quadril": ("hips", "pelvis", "root"),
}
RAIOS_NA_ESFERA = 4000
PESO_MINIMO_DO_ELMO = 0.5
# O penacho também pesa no osso da cabeça, mas não é casca do elmo: fica fora da caixa e dos raios.
MATERIAIS_FORA_DO_ELMO = ("FeatherRed",)


def argumentos():
    resto = sys.argv[sys.argv.index("--") + 1:]
    return resto[0], resto[1]


def importar(caminho):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=caminho)


def caixa_do_mundo(objetos):
    pontos = []
    for objeto in objetos:
        pontos += [objeto.matrix_world @ Vector(c) for c in objeto.bound_box]
    minimo = Vector(min(p[i] for p in pontos) for i in range(3))
    maximo = Vector(max(p[i] for p in pontos) for i in range(3))
    return minimo, maximo


def vetor(v):
    return [round(x, 4) for x in v]


def ligacoes_da_textura(no_imagem):
    destinos = []
    pendentes = [(link.to_node, link.to_socket.name) for link in no_imagem.outputs[0].links]
    vistos = 0
    while pendentes and vistos < 12:
        no, entrada = pendentes.pop(0)
        vistos += 1
        if no.type == "BSDF_PRINCIPLED":
            destinos.append(entrada)
        else:
            for saida in no.outputs:
                for link in saida.links:
                    destino = f"{no.type}.{saida.name}"
                    if link.to_node.type == "BSDF_PRINCIPLED":
                        destinos.append(f"{link.to_socket.name} (via {destino})")
                    else:
                        pendentes.append((link.to_node, link.to_socket.name))
    return destinos


def inventario_de_materiais():
    saida = []
    for material in bpy.data.materials:
        if not material.use_nodes:
            saida.append({"nome": material.name, "nos": False})
            continue
        texturas = []
        for no in material.node_tree.nodes:
            if no.type == "TEX_IMAGE" and no.image:
                texturas.append({
                    "imagem": no.image.name,
                    "tamanho": list(no.image.size),
                    "espaco_de_cor": no.image.colorspace_settings.name,
                    "liga_em": ligacoes_da_textura(no),
                })
        principled = next((n for n in material.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
        valores = {}
        if principled:
            for nome in ("Base Color", "Metallic", "Roughness", "Emission Strength", "Alpha"):
                entrada = principled.inputs.get(nome)
                if entrada is None:
                    continue
                valor = entrada.default_value
                valores[nome] = vetor(valor) if hasattr(valor, "__len__") else round(valor, 4)
                valores[nome + " ligado"] = entrada.is_linked
        saida.append({
            "nome": material.name,
            "blend": getattr(material, "surface_render_method", None),
            "texturas": texturas,
            "principled": valores,
            "tipos_de_no": sorted({n.type for n in material.node_tree.nodes}),
        })
    return saida


def ossos_por_papel(armadura):
    achados = {papel: [] for papel in PALAVRAS}
    for osso in armadura.data.bones:
        nome = osso.name.lower()
        for papel, palavras in PALAVRAS.items():
            if any(p in nome for p in palavras):
                achados[papel].append(osso.name)
    return achados


def vertices_do_osso(osso_nome, malhas):
    """Vértices com peso no osso, na posição DEFORMADA (a pose da raiz do .glb não é a de repouso)."""
    camada = bpy.context.evaluated_depsgraph_get()
    pontos = []
    por_objeto = {}
    for malha in malhas:
        grupo = malha.vertex_groups.get(osso_nome)
        if grupo is None:
            continue
        if any(s.material and s.material.name in MATERIAIS_FORA_DO_ELMO for s in malha.material_slots):
            continue
        indice = grupo.index
        avaliado = malha.evaluated_get(camada)
        deformada = avaliado.to_mesh()
        matriz = avaliado.matrix_world
        conta = 0
        for vertice in malha.data.vertices:
            for g in vertice.groups:
                if g.group == indice and g.weight >= PESO_MINIMO_DO_ELMO:
                    pontos.append(matriz @ deformada.vertices[vertice.index].co)
                    conta += 1
                    break
        avaliado.to_mesh_clear()
        if conta:
            por_objeto[malha.name] = conta
    return pontos, por_objeto


def posicao_posada(armadura, nome):
    osso = armadura.pose.bones[nome]
    return armadura.matrix_world @ osso.head, armadura.matrix_world @ osso.tail


def direcoes_na_esfera(n):
    dourado = math.pi * (3.0 - math.sqrt(5.0))
    for i in range(n):
        z = 1.0 - 2.0 * (i + 0.5) / n
        r = math.sqrt(max(0.0, 1.0 - z * z))
        a = dourado * i
        yield Vector((math.cos(a) * r, math.sin(a) * r, z))


def raios_de_dentro(centro, raio_maximo):
    """De um ponto interno, dispara raios em toda a esfera.

    oca = a primeira batida de quase todo raio é a face de DENTRO da casca (normal no mesmo sentido do raio).
    Abertura = raio que sai sem bater em nada até raio_maximo.
    """
    camada = bpy.context.evaluated_depsgraph_get()
    cena = bpy.context.scene
    abertas = []
    de_dentro = 0
    de_fora = 0
    distancias = []
    primeiro_objeto = {}
    for d in direcoes_na_esfera(RAIOS_NA_ESFERA):
        bateu, ponto, normal, _i, objeto, _m = cena.ray_cast(camada, centro, d, distance=raio_maximo)
        if not bateu:
            abertas.append(d)
            continue
        distancias.append((ponto - centro).length)
        rotulo = objeto.name
        if objeto.active_material:
            rotulo += "/" + objeto.active_material.name
        primeiro_objeto[rotulo] = primeiro_objeto.get(rotulo, 0) + 1
        if normal.dot(d) > 0:
            de_dentro += 1
        else:
            de_fora += 1
    distancias.sort()
    return {
        "raios": RAIOS_NA_ESFERA,
        "abertos": len(abertas),
        "batida_na_face_de_dentro": de_dentro,
        "batida_na_face_de_fora": de_fora,
        "distancia_min": round(distancias[0], 4) if distancias else None,
        "distancia_mediana": round(distancias[len(distancias) // 2], 4) if distancias else None,
        "primeira_batida_por_objeto": dict(sorted(primeiro_objeto.items(), key=lambda kv: -kv[1])),
    }, abertas


def agrupar_aberturas(abertas):
    """Resume as direções abertas por faixa de azimute/elevação (graus)."""
    faixas = {}
    for d in abertas:
        elevacao = math.degrees(math.asin(max(-1.0, min(1.0, d.z))))
        azimute = math.degrees(math.atan2(d.y, d.x))
        chave = (round(azimute / 15.0) * 15, round(elevacao / 10.0) * 10)
        faixas[chave] = faixas.get(chave, 0) + 1
    return [
        {"azimute": a, "elevacao": e, "raios": n}
        for (a, e), n in sorted(faixas.items(), key=lambda kv: -kv[1])
    ]


def preparar_workbench():
    cena = bpy.context.scene
    cena.render.engine = "BLENDER_WORKBENCH"
    cena.render.resolution_x = 640
    cena.render.resolution_y = 640
    cena.display.shading.light = "STUDIO"
    cena.display.shading.color_type = "MATERIAL"
    cena.display.shading.show_cavity = True
    cena.render.image_settings.file_format = "PNG"
    camera_dados = bpy.data.cameras.new("cam_inspecao")
    camera_dados.type = "ORTHO"
    camera = bpy.data.objects.new("cam_inspecao", camera_dados)
    cena.collection.objects.link(camera)
    cena.camera = camera
    return camera


def fotografar(camera, alvo, direcao, largura, caminho):
    camera.data.ortho_scale = largura
    camera.location = alvo + direcao.normalized() * (largura * 4.0)
    frente = (alvo - camera.location).normalized()
    camera.rotation_euler = frente.to_track_quat("-Z", "Y").to_euler()
    camera.data.clip_end = largura * 20.0
    bpy.context.scene.render.filepath = caminho
    bpy.ops.render.render(write_still=True)


def main():
    modelo, pasta = argumentos()
    os.makedirs(os.path.join(pasta, "inspecao"), exist_ok=True)
    importar(modelo)
    soltos = [o.name for o in bpy.data.objects if o.type == "MESH" and not o.material_slots and not o.vertex_groups]
    for nome in soltos:
        bpy.data.objects.remove(bpy.data.objects[nome])

    malhas = [o for o in bpy.data.objects if o.type == "MESH"]
    armaduras = [o for o in bpy.data.objects if o.type == "ARMATURE"]
    minimo, maximo = caixa_do_mundo(malhas)

    inventario = {
        "modelo": os.path.basename(modelo),
        "objetos": [
            {
                "nome": o.name,
                "tipo": o.type,
                "pai": o.parent.name if o.parent else None,
                "vertices": len(o.data.vertices) if o.type == "MESH" else None,
                "faces": len(o.data.polygons) if o.type == "MESH" else None,
                "materiais": [s.material.name for s in o.material_slots if s.material] if o.type == "MESH" else None,
                "grupos_de_vertice": len(o.vertex_groups) if o.type == "MESH" else None,
                "modificadores": [m.type for m in o.modifiers],
                "caixa": [vetor(v) for v in caixa_do_mundo([o])] if o.type == "MESH" else None,
            }
            for o in bpy.data.objects
        ],
        "caixa_total": [vetor(minimo), vetor(maximo)],
        "altura": round(maximo.z - minimo.z, 4),
        "materiais": inventario_de_materiais(),
        "imagens": [{"nome": i.name, "tamanho": list(i.size)} for i in bpy.data.images],
        "acoes": [a.name for a in bpy.data.actions],
        "removidos_soltos_sem_material_nem_pesos": soltos,
    }

    if armaduras:
        armadura = armaduras[0]
        papeis = ossos_por_papel(armadura)
        inventario["armadura"] = {
            "nome": armadura.name,
            "ossos": len(armadura.data.bones),
            "lista": [
                {
                    "nome": b.name,
                    "pai": b.parent.name if b.parent else None,
                    "cabeca_posada": vetor(posicao_posada(armadura, b.name)[0]),
                    "cauda_posada": vetor(posicao_posada(armadura, b.name)[1]),
                    "rotacao_da_pose": vetor(armadura.pose.bones[b.name].rotation_quaternion),
                    "escala_da_pose": vetor(armadura.pose.bones[b.name].scale),
                }
                for b in armadura.data.bones
            ],
            "papeis": papeis,
        }
        if papeis["cabeca"]:
            osso_cabeca = papeis["cabeca"][0]
            pontos, por_objeto = vertices_do_osso(osso_cabeca, malhas)
            if pontos:
                minimo_e = Vector(min(p[i] for p in pontos) for i in range(3))
                maximo_e = Vector(max(p[i] for p in pontos) for i in range(3))
                centro = (minimo_e + maximo_e) / 2.0
                raio = (maximo_e - minimo_e).length
                for objeto in bpy.data.objects:
                    if objeto.type == "MESH" and any(
                        s.material and s.material.name in MATERIAIS_FORA_DO_ELMO for s in objeto.material_slots
                    ):
                        objeto.hide_set(True)
                        objeto.hide_viewport = True
                bpy.context.view_layer.update()
                resumo, abertas = raios_de_dentro(centro, raio * 3.0)
                inventario["elmo"] = {
                    "osso": osso_cabeca,
                    "vertices_com_peso": len(pontos),
                    "objetos_com_peso": por_objeto,
                    "caixa": [vetor(minimo_e), vetor(maximo_e)],
                    "centro": vetor(centro),
                    "raios_de_dentro": resumo,
                    "aberturas": agrupar_aberturas(abertas)[:24],
                }
        if papeis["coluna"]:
            cabeca, cauda = posicao_posada(armadura, papeis["coluna"][-2])
            centro = (cabeca + cauda) / 2.0
            resumo, _ = raios_de_dentro(centro, inventario["altura"])
            inventario["peito"] = {"osso": papeis["coluna"][-2], "centro": vetor(centro), "raios_de_dentro": resumo}

    with open(os.path.join(pasta, "inventario.json"), "w", encoding="utf-8") as arquivo:
        json.dump(inventario, arquivo, ensure_ascii=False, indent=1)

    camera = preparar_workbench()
    centro_total = (minimo + maximo) / 2.0
    altura = maximo.z - minimo.z
    fotografar(camera, centro_total, Vector((0, -1, 0)), altura * 1.1, os.path.join(pasta, "inspecao", "corpo-menos-y.png"))
    fotografar(camera, centro_total, Vector((0, 1, 0)), altura * 1.1, os.path.join(pasta, "inspecao", "corpo-mais-y.png"))
    if "elmo" in inventario:
        c = Vector(inventario["elmo"]["centro"])
        tamanho = max(Vector(inventario["elmo"]["caixa"][1]) - Vector(inventario["elmo"]["caixa"][0])) * 1.4
        fotografar(camera, c, Vector((0, -1, 0)), tamanho, os.path.join(pasta, "inspecao", "elmo-menos-y.png"))
        fotografar(camera, c, Vector((0, 1, 0)), tamanho, os.path.join(pasta, "inspecao", "elmo-mais-y.png"))
        fotografar(camera, c, Vector((1, 0, 0)), tamanho, os.path.join(pasta, "inspecao", "elmo-mais-x.png"))
    print("INVENTARIO OK", os.path.join(pasta, "inventario.json"))


if __name__ == "__main__":
    main()
