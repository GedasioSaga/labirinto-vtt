"""Provas da etapa M1 do Kirin 3D: abre o kirin.blend e mostra o modelo.

Uso (sem janela):
    blender --background --factory-startup --python provar.py -- <kirin.blend> <pecas.json> <traco.json> <referencia.png> <pasta-das-provas>

Gera na pasta:
 - angulos.png: folha 3x3 (frente; giro de 15, 30 e 45 graus para cada lado; 20 graus de cima e de baixo),
   mesma distância e enquadramento em todos. É a folha que o usuário aprova.
 - de-lado.png: perfil (90 graus) e de cima, sem perspectiva, cada peça de uma cor: só para conferir a profundidade.
 - frente-sobre-referencia.png: as linhas 3D de frente, sem perspectiva, sobre a referência escurecida
   (branco = perto, ciano = longe; vermelho = traço 2D que ficou sem linha 3D por cima).
 - medidas.json: B1 (aderência das linhas 3D ao traço 2D) e B2 (volume), com `passou`.

Provas da etapa M2 (ossos e pesos), com o modelo já armado pelo armar.py:
    blender --background --factory-startup --python provar.py -- --poses <kirin-armado.blend> <pecas.json> <armacao.json> <pasta-das-provas> [--sufixo -a] [--modelo modelo.json]

Gera na pasta:
 - poses.png: as poses de teste da armacao.json, de três quartos (giro de 25 graus); as de boca aberta também de frente.
 - boca-aberta.png: mandíbula a 25 graus, de perto: de frente, de três quartos e de baixo.
 - pesos.png: a malha colorida pelo osso dominante de cada vértice.
 - medidas.json: por pose, o maior esticamento de segmento de linha, a maior distância de ponto de linha à superfície
   onde está assentado, a maior abertura de emenda, a interpenetração nova e a diferença entre a armadura do Blender e a
   conta em numpy (a mesma que a cena faz); mais os pesos, o tamanho do modelo.json e `passou`.
"""
import itertools
import json
import math
import os
import subprocess
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

# =============================== PARÂMETROS ===================================
LARGURA_DO_QUADRO, ALTURA_DO_QUADRO = 640, 360
DISTANCIA_DA_CAMERA = 3.6
LENTE_MM = 58.0
ALVO = (0.0, 0.0, -0.07)  # um pouco abaixo do centro: sobra a faixa do rótulo embaixo
ESCALA_SEM_PERSPECTIVA = 1.95
AMOSTRAS_DO_RENDER = 16
# (rótulo, giro em graus: + = o Kirin vira para a esquerda de quem olha, elevação da câmera em graus)
ANGULOS = [
    ("giro 45° p/ esquerda", 45, 0), ("giro 30° p/ esquerda", 30, 0), ("giro 15° p/ esquerda", 15, 0),
    ("20° de cima", 0, 20), ("FRENTE", 0, 0), ("20° de baixo", 0, -20),
    ("giro 15° p/ direita", -15, 0), ("giro 30° p/ direita", -30, 0), ("giro 45° p/ direita", -45, 0),
]  # fmt: skip
COR_DO_FUNDO = "#070D22"
COR_DO_ROTULO = "#DCEBFF"
# metas (plano aprovado, critérios B1 e B2)
TOLERANCIA_B1_PX = 2.0
META_B1_PCT = 95.0
META_DE_PROFUNDIDADE_TOTAL = 0.35
META_DA_CABECA_A_FRENTE = 0.10
META_DA_ESPESSURA_FINA = 0.01
META_DE_INTERPENETRACAO_PCT = 1.0
PASSO_DA_GRADE_DE_VOLUME = 0.005
ABERTURA_DA_BOCA_GRAUS = 25.0
DISTANCIA_DA_BOCA = 1.5  # câmera mais perto, só para a prova da boca aberta
ALVO_DA_BOCA = (0.07, -0.15, -0.36)


def apontar(camera, giro, elevacao, distancia, alvo=ALVO):
    g, e = math.radians(giro), math.radians(elevacao)
    alvo = Vector(alvo)
    camera.location = alvo + Vector((math.sin(g) * math.cos(e), -math.cos(g) * math.cos(e), math.sin(e))) * distancia
    camera.rotation_euler = (alvo - camera.location).to_track_quat("-Z", "Y").to_euler()


PALETA_DAS_PECAS = [
    "#FF5A5A", "#FFB03A", "#F4E04D", "#7BE04D", "#39D9A5", "#39C8F0", "#5A8CFF", "#A06BFF", "#F06BE0", "#FF8FA8",
    "#C9A27A", "#9AD0FF", "#D4FF7A", "#FFD0A0", "#7AF0D0", "#B0A0FF", "#FFA0E0", "#E0E0E0", "#80B0A0", "#F08040",
]  # fmt: skip
COR_DAS_LINHAS_NO_PERFIL = "#8FA0B8"


def cor_linear(hexa):
    def linear(c):
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

    return tuple(linear(int(hexa[i : i + 2], 16) / 255.0) for i in (1, 3, 5)) + (1.0,)


def material_plano(nome, hexa):
    material = bpy.data.materials.new(nome)
    try:
        material.use_nodes = True
    except (AttributeError, TypeError):
        pass
    nos = material.node_tree.nodes
    nos.clear()
    saida, emissao = nos.new("ShaderNodeOutputMaterial"), nos.new("ShaderNodeEmission")
    emissao.inputs["Color"].default_value = cor_linear(hexa)
    material.node_tree.links.new(emissao.outputs[0], saida.inputs[0])
    return material


def ler_imagem(caminho):
    """Imagem como matriz (altura, largura, 3), de 0 a 1, linha 0 em cima."""
    imagem = bpy.data.images.load(caminho, check_existing=False)
    largura, altura = imagem.size
    pontos = np.empty(largura * altura * 4, dtype=np.float32)
    imagem.pixels.foreach_get(pontos)
    bpy.data.images.remove(imagem)
    return pontos.reshape(altura, largura, 4)[::-1, :, :3].copy()


def gravar_imagem(caminho, rgb):
    altura, largura = rgb.shape[:2]
    imagem = bpy.data.images.new("saida", largura, altura, alpha=False)
    rgba = np.ones((altura, largura, 4), dtype=np.float32)
    rgba[:, :, :3] = np.clip(rgb, 0.0, 1.0)
    imagem.pixels.foreach_set(rgba[::-1].ravel())
    imagem.filepath_raw = caminho
    imagem.file_format = "PNG"
    imagem.save()
    bpy.data.images.remove(imagem)


def preparar_cena():
    cena = bpy.context.scene
    motores = [i.identifier for i in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items]
    try:
        cena.render.engine = next((m for m in motores if "EEVEE" in m), "BLENDER_EEVEE")
    except TypeError as erro:
        print("PROVA motor recusado:", erro)
    cena.render.resolution_x, cena.render.resolution_y, cena.render.resolution_percentage = LARGURA_DO_QUADRO, ALTURA_DO_QUADRO, 100
    cena.render.image_settings.file_format = "PNG"
    cena.render.film_transparent = False
    cena.view_settings.view_transform = "Standard"
    try:
        cena.eevee.taa_render_samples = AMOSTRAS_DO_RENDER
    except AttributeError:
        pass
    mundo = cena.world or bpy.data.worlds.new("mundo")
    cena.world = mundo
    fundo = next((n for n in mundo.node_tree.nodes if n.type == "BACKGROUND"), None) if mundo.node_tree else None
    if fundo is not None:
        fundo.inputs[0].default_value = cor_linear(COR_DO_FUNDO)
    else:
        mundo.color = cor_linear(COR_DO_FUNDO)[:3]
    camera = bpy.data.objects.new("camera_da_prova", bpy.data.cameras.new("camera_da_prova"))
    cena.collection.objects.link(camera)
    camera.data.lens = LENTE_MM
    cena.camera = camera
    texto = bpy.data.curves.new("rotulo", "FONT")
    texto.align_x = "CENTER"
    meia_altura = 18.0 / LENTE_MM * ALTURA_DO_QUADRO / LARGURA_DO_QUADRO
    texto.size = meia_altura * 0.1
    texto.materials.append(material_plano("rotulo", COR_DO_ROTULO))
    rotulo = bpy.data.objects.new("rotulo", texto)
    cena.collection.objects.link(rotulo)
    rotulo.parent = camera
    rotulo.location = (0.0, -meia_altura * 0.9, -1.0)
    print("PROVA motor", cena.render.engine, "vista", cena.view_settings.view_transform)
    return cena, camera, rotulo


def renderizar(cena, rotulo, texto, caminho):
    rotulo.data.body = texto
    cena.render.filepath = caminho
    bpy.ops.render.render(write_still=True)
    return ler_imagem(caminho)


def montar_folha(quadros, colunas, vao=6):
    altura, largura = quadros[0].shape[:2]
    linhas = math.ceil(len(quadros) / colunas)
    folha = np.empty((linhas * altura + (linhas + 1) * vao, colunas * largura + (colunas + 1) * vao, 3), dtype=np.float32)
    folha[:] = [0.11, 0.13, 0.19]
    for k, quadro in enumerate(quadros):
        y = vao + (k // colunas) * (altura + vao)
        x = vao + (k % colunas) * (largura + vao)
        folha[y : y + altura, x : x + largura] = quadro
    return folha


def colorir_por_peca(objetos):
    cinza = material_plano("linhas_no_perfil", COR_DAS_LINHAS_NO_PERFIL)
    for objeto in bpy.data.objects:
        if objeto.name.startswith("linhas_"):
            objeto.data.materials.clear()
            objeto.data.materials.append(cinza)
    for k, nome in enumerate(sorted(objetos)):
        objetos[nome].data.materials.clear()
        objetos[nome].data.materials.append(material_plano(f"prova_{nome}", PALETA_DAS_PECAS[k % len(PALETA_DAS_PECAS)]))


def riscar(imagem, inicio, fim, cores):
    """Desenha segmentos (em pixels) na imagem, 1 px de largura, sem suavizar."""
    altura, largura = imagem.shape[:2]
    for a, b, cor in zip(inicio, fim, cores):
        passos = max(2, math.ceil(float(np.hypot(*(b - a))) * 2) + 1)
        p = a[None] + (b - a)[None] * np.linspace(0.0, 1.0, passos)[:, None]
        xs, ys = np.rint(p[:, 0]).astype(int), np.rint(p[:, 1]).astype(int)
        fica = (xs >= 0) & (xs < largura) & (ys >= 0) & (ys < altura)
        imagem[ys[fica], xs[fica]] = cor


def frente_sobre_referencia(caminho_da_referencia, dados_do_traco):
    imagem = ler_imagem(caminho_da_referencia) * 0.35
    (cx, cy), alt = dados_do_traco["origem"]["centroPx"], dados_do_traco["origem"]["alturaPx"]
    for traco in dados_do_traco["tracos"]:
        p = np.asarray(traco["pontos"], dtype=np.float64).reshape(-1, 2)
        px = np.column_stack([p[:, 0] * alt + cx, cy - p[:, 1] * alt])
        for dx, dy in ((0, 0), (1, 0), (0, 1), (-1, 0), (0, -1)):
            riscar(imagem, px[:-1] + [dx, dy], px[1:] + [dx, dy], [(1.0, 0.15, 0.15)] * (len(px) - 1))
    inicio, fim, fundo = eixos_em_px(bpy.data.objects["eixos_das_linhas"], dados_do_traco["origem"])
    perto = np.clip((fundo + 0.3) / 0.6, 0.0, 1.0)[:, None]
    cores = (1.0 - perto) * np.array([0.15, 0.75, 1.0]) + perto * np.array([1.0, 1.0, 1.0])
    for dx, dy in ((0, 0), (1, 0), (0, 1), (-1, 0), (0, -1)):
        riscar(imagem, inicio + [dx, dy], fim + [dx, dy], cores)
    return imagem


# ================================ MEDIDAS =====================================


def distancia_aos_segmentos(pontos, inicio, fim, bloco=400):
    menor = np.full(len(pontos), np.inf)
    d = fim - inicio
    comprimento2 = np.maximum((d * d).sum(axis=1), 1e-12)
    for i in range(0, len(pontos), bloco):
        p = pontos[i : i + bloco, None, :]
        t = np.clip(((p - inicio[None]) * d[None]).sum(axis=2) / comprimento2[None], 0.0, 1.0)
        perto = inicio[None] + t[..., None] * d[None]
        menor[i : i + bloco] = np.sqrt(((p - perto) ** 2).sum(axis=2)).min(axis=1)
    return menor


def eixos_em_px(objeto, origem):
    """Os eixos das linhas 3D vistos de frente, sem perspectiva: (início, fim, profundidade média) em pixels."""
    (cx, cy), alt = origem["centroPx"], origem["alturaPx"]
    malha = objeto.data
    v = np.asarray([(p.co.x * alt + cx, cy - p.co.z * alt, -p.co.y) for p in malha.vertices])
    arestas = np.asarray([tuple(e.vertices) for e in malha.edges])
    return v[arestas[:, 0], :2], v[arestas[:, 1], :2], (v[arestas[:, 0], 2] + v[arestas[:, 1], 2]) / 2


def amostras_do_traco(dados, passo=0.5):
    (cx, cy), alt = dados["origem"]["centroPx"], dados["origem"]["alturaPx"]
    amostras = []
    for traco in dados["tracos"]:
        p = np.asarray(traco["pontos"], dtype=np.float64).reshape(-1, 2)
        px = np.column_stack([p[:, 0] * alt + cx, cy - p[:, 1] * alt])
        for a, b in itertools.pairwise(px):
            partes = max(1, math.ceil(float(np.hypot(*(b - a))) / passo))
            amostras += [a + (b - a) * (k + 0.5) / partes for k in range(partes)]
    return np.asarray(amostras)


def intervalos(objeto, passo):
    """Para cada célula da grade (x, y do modelo), os trechos de profundidade que a peça ocupa (raios no eixo de profundidade)."""
    malha = objeto.data
    return intervalos_da_malha([v.co.copy() for v in malha.vertices], [tuple(p.vertices) for p in malha.polygons], passo)


def intervalos_da_malha(vertices, poligonos, passo):
    """O mesmo, para vértices (no espaço do Blender) e polígonos dados: serve à malha posada."""
    arvore = BVHTree.FromPolygons(vertices, poligonos)
    xs, zs = [v.x for v in vertices], [v.z for v in vertices]
    direcao = Vector((0.0, 1.0, 0.0))
    mapa = {}
    for i in range(math.floor(min(xs) / passo), math.ceil(max(xs) / passo) + 1):
        for j in range(math.floor(min(zs) / passo), math.ceil(max(zs) / passo) + 1):
            y, toques = -10.0, []
            for _ in range(16):
                toque = arvore.ray_cast(Vector(((i + 0.5) * passo, y, (j + 0.5) * passo)), direcao)[0]
                if toque is None:
                    break
                toques.append(toque.y)
                y = toque.y + 1e-6
            if len(toques) >= 2:
                mapa[(i, j)] = [(toques[k], toques[k + 1]) for k in range(0, len(toques) - 1, 2)]
    return mapa


def volume_e_centro(mapa, passo):
    soma = sum(b - a for trechos in mapa.values() for a, b in trechos)
    meio = sum((b - a) * (a + b) / 2 for trechos in mapa.values() for a, b in trechos)
    return soma * passo * passo, (-meio / soma if soma > 0 else 0.0)


def volume_em_comum(mapa_a, mapa_b, passo):
    if len(mapa_b) < len(mapa_a):
        mapa_a, mapa_b = mapa_b, mapa_a
    soma = 0.0
    for celula, trechos in mapa_a.items():
        for a0, a1 in trechos:
            for b0, b1 in mapa_b.get(celula, ()):
                soma += max(0.0, min(a1, b1) - max(a0, b0))
    return soma * passo * passo


def contar(objeto):
    bm = bmesh.new()
    bm.from_mesh(objeto.data)
    saida = (len(bm.verts), sum(len(f.verts) - 2 for f in bm.faces), sum(1 for e in bm.edges if len(e.link_faces) != 2), bm.calc_volume(signed=True))
    bm.free()
    return saida


def linhas_visiveis_de_frente(cena, camera, rotulo, dados_do_traco, caminho):
    """% do traço 2D que tem linha 3D VISÍVEL por cima, de frente e sem perspectiva (linha enterrada ou tapada não conta).

    Render de 640 px: linhas brancas, todo o resto preto. A tolerância de 2 px em 1280 vira 1 px aqui.
    """
    origem = dados_do_traco["origem"]
    (cx, cy), alt = origem["centroPx"], origem["alturaPx"]
    branco, preto = material_plano("so_linha", "#FFFFFF"), material_plano("so_corpo", "#000000")
    for objeto in bpy.data.objects:
        if objeto.type == "MESH":
            objeto.data.materials.clear()
            objeto.data.materials.append(branco if objeto.name.startswith("linhas_") else preto)
    fundo = next((n for n in cena.world.node_tree.nodes if n.type == "BACKGROUND"), None)
    if fundo is not None:
        fundo.inputs[0].default_value = (0.0, 0.0, 0.0, 1.0)
    rotulo.hide_render = True
    camera.data.type = "ORTHO"
    camera.data.ortho_scale = origem["larguraPx"] / alt
    camera.location = ((origem["larguraPx"] / 2 - 0.5 - cx) / alt, -5.0, (cy - (origem["alturaDaImagemPx"] / 2 - 0.5)) / alt)
    camera.rotation_euler = Vector((0.0, 1.0, 0.0)).to_track_quat("-Z", "Y").to_euler()
    cena.render.filepath = caminho
    bpy.ops.render.render(write_still=True)
    claro = ler_imagem(caminho)[:, :, 0] > 0.3
    borda = np.pad(claro, 1, constant_values=False)
    perto = np.zeros_like(claro)
    for dy in (0, 1, 2):
        for dx in (0, 1, 2):
            perto |= borda[dy : dy + claro.shape[0], dx : dx + claro.shape[1]]
    amostras = amostras_do_traco(dados_do_traco)
    escala = claro.shape[1] / origem["larguraPx"]
    xs = np.clip(np.floor((amostras[:, 0] + 0.5) * escala).astype(int), 0, claro.shape[1] - 1)
    ys = np.clip(np.floor((amostras[:, 1] + 0.5) * escala).astype(int), 0, claro.shape[0] - 1)
    return float(perto[ys, xs].mean() * 100)


def ilhas_da_malha(malha):
    """Separa a malha em ilhas (cada tubo é uma). Devolve (vértices, faces por ilha, ilha de cada vértice)."""
    vertices = [v.co.copy() for v in malha.vertices]
    dono = list(range(len(vertices)))

    def raiz(i):
        while dono[i] != i:
            dono[i] = dono[dono[i]]
            i = dono[i]
        return i

    for aresta in malha.edges:
        a, b = raiz(aresta.vertices[0]), raiz(aresta.vertices[1])
        if a != b:
            dono[b] = a
    faces = {}
    for poligono in malha.polygons:
        faces.setdefault(raiz(poligono.vertices[0]), []).append(tuple(poligono.vertices))
    return vertices, faces, [raiz(i) for i in range(len(vertices))]


def arvore_da_ilha(ilhas, ponto):
    """A árvore de busca da ilha cujo vértice está mais perto do ponto dado."""
    vertices, faces, ilha_do_vertice = ilhas
    perto = min(range(len(vertices)), key=lambda i: (vertices[i] - ponto).length_squared)
    return BVHTree.FromPolygons(vertices, faces[ilha_do_vertice[perto]])


def medir(pecas, dados_do_traco, objetos):
    inicio, fim, _ = eixos_em_px(bpy.data.objects["eixos_das_linhas"], dados_do_traco["origem"])
    distancias = distancia_aos_segmentos(amostras_do_traco(dados_do_traco), inicio, fim)
    b1 = float((distancias <= TOLERANCIA_B1_PX).mean() * 100)
    mapas = {nome: intervalos(objeto, PASSO_DA_GRADE_DE_VOLUME) for nome, objeto in objetos.items()}
    volumes = {nome: volume_e_centro(mapa, PASSO_DA_GRADE_DE_VOLUME) for nome, mapa in mapas.items()}
    por_peca, abertas_no_total, do_avesso = {}, 0, []
    for nome, objeto in objetos.items():
        vertices, triangulos, abertas, volume_com_sinal = contar(objeto)
        abertas_no_total += abertas
        if volume_com_sinal <= 0:
            do_avesso.append(nome)
        zs = [-v.co.y for v in objeto.data.vertices]
        por_peca[nome] = {
            "vertices": vertices, "triangulos": triangulos, "arestasNaoManifold": abertas,
            "volume": round(volumes[nome][0], 6), "centroEmProfundidade": round(volumes[nome][1], 4),
            "profundidadeMin": round(min(zs), 4), "profundidadeMax": round(max(zs), 4),
        }  # fmt: skip
    pares = []
    nomes = sorted(objetos)
    for i, a in enumerate(nomes):
        for b in nomes[i + 1 :]:
            comum = volume_em_comum(mapas[a], mapas[b], PASSO_DA_GRADE_DE_VOLUME)
            menor = min(volumes[a][0], volumes[b][0])
            if comum > 0 and menor > 0:
                pares.append({"par": [a, b], "volumeEmComum": round(comum, 7), "pctDoMenor": round(comum / menor * 100, 3)})
    pares.sort(key=lambda p: -p["pctDoMenor"])
    # espessura das peças finas, medida na malha: do eixo do tubo até a face mais próxima, vezes 2
    # (cada tubo é uma ilha da malha da peça: mede contra a ilha do próprio tubo, achada pelo centro da tampa da base)
    menor_fina, onde, ilhas = None, None, {}
    for traco in pecas["tracos"]:
        if "eixo3d" not in traco or traco["peca"] not in objetos:
            continue
        if traco["peca"] not in ilhas:
            ilhas[traco["peca"]] = ilhas_da_malha(objetos[traco["peca"]].data)
        eixo = np.asarray(traco["eixo3d"]).reshape(-1, 3)
        arvore = arvore_da_ilha(ilhas[traco["peca"]], Vector((eixo[0][0], -eixo[0][2], eixo[0][1])))
        # no meio de cada trecho e na ponta (o primeiro ponto do eixo fica em cima da tampa da base)
        for x, y, z in list((eixo[:-1] + eixo[1:]) / 2) + [eixo[-1]]:
            espessura = 2 * arvore.find_nearest(Vector((x, -z, y)))[3]
            if menor_fina is None or espessura < menor_fina:
                menor_fina, onde = espessura, traco["peca"]
    todos_z = [-v.co.y for objeto in objetos.values() for v in objeto.data.vertices]
    total = max(todos_z) - min(todos_z)
    a_frente = volumes["cabeca"][1] - volumes["corpo"][1]
    pior = pares[0]["pctDoMenor"] if pares else 0.0
    criterios = {
        "B1_linhasDeFrente": b1 >= META_B1_PCT,
        "B2_profundidadeTotal": total >= META_DE_PROFUNDIDADE_TOTAL,
        "B2_cabecaAFrenteDoCorpo": a_frente >= META_DA_CABECA_A_FRENTE,
        "B2_espessuraDaPecaFina": menor_fina is not None and menor_fina >= META_DA_ESPESSURA_FINA,
        "B2_interpenetracao": pior <= META_DE_INTERPENETRACAO_PCT,
        "B2_semArestaNaoManifold": abertas_no_total == 0,
        "B2_nenhumaPecaDoAvesso": not do_avesso,
    }
    return {
        "B1": {
            "pctDoTraco2dAte2pxDasLinhas3d": round(b1, 2), "metaPct": META_B1_PCT, "toleranciaPx": TOLERANCIA_B1_PX,
            "larguraDaMedidaPx": dados_do_traco["origem"]["larguraPx"], "amostras": len(distancias),
            "piorDistanciaPx": round(float(distancias.max()), 2),
        },
        "B2": {
            "profundidadeTotal": round(total, 4), "metaDeProfundidadeTotal": META_DE_PROFUNDIDADE_TOTAL,
            "cabecaAFrenteDoCorpo": round(a_frente, 4), "metaDaCabecaAFrente": META_DA_CABECA_A_FRENTE,
            "menorEspessuraDePecaFina": round(menor_fina or 0.0, 5), "pecaDaMenorEspessura": onde, "metaDaEspessuraFina": META_DA_ESPESSURA_FINA,
            "piorInterpenetracaoPct": pior, "metaDeInterpenetracaoPct": META_DE_INTERPENETRACAO_PCT,
            "paresQueSeTocam": pares[:12], "passoDaGradeDeVolume": PASSO_DA_GRADE_DE_VOLUME,
            "arestasNaoManifold": abertas_no_total,
            "verticesDoCorpoInteiro": sum(p["vertices"] for p in por_peca.values()),
            "triangulosDoCorpoInteiro": sum(p["triangulos"] for p in por_peca.values()),
            "alvoDeVertices": 8000,
            "porPeca": por_peca,
        },
        "criterios": criterios,
        "passou": all(criterios.values()),
    }  # fmt: skip


# --- o giro em vídeo: A à esquerda e B à direita, mesma câmera; cada rodada do provar.py renderiza UMA metade
DURACAO_DO_GIRO_S = 8.0
QUADROS_POR_SEGUNDO = 30
QUADROS_DA_FOLHA_DO_GIRO = (0, 29, 61, 114)  # início (frente), giro +45°, giro -45°, inclinado +20°


def suave(u):
    return u * u * (3.0 - 2.0 * u)


def pose_do_giro(t):
    """(giro, elevação) em graus no instante t do laço: balanço de giro, balanço de inclinação e um círculo pequeno.

    Cada trecho começa e termina parado no centro (tempo deformado por `suave`): o laço não tem tranco.
    """
    if t < 3.0:
        return 45.0 * math.sin(2 * math.pi * suave(t / 3.0)), 0.0
    if t < 5.5:
        return 0.0, 20.0 * math.sin(2 * math.pi * suave((t - 3.0) / 2.5))
    u = (t - 5.5) / 2.5
    fase = 2 * math.pi * suave(u)
    return 25.0 * math.sin(fase), 12.0 * math.cos(fase) * math.sin(math.pi * u) ** 2


def montar_video(pasta):
    """Junta as duas metades em giro.mp4 (quando as duas existem) e tira uma folha de 4 quadros do próprio vídeo."""
    total = round(DURACAO_DO_GIRO_S * QUADROS_POR_SEGUNDO)
    padroes = [os.path.join(pasta, "quadros", nome, "%04d.png") for nome in ("giro-a", "giro-b")]
    if not all(os.path.exists(padrao % (total - 1)) for padrao in padroes):
        print("GIRO falta uma das metades: o vídeo sai quando A e B tiverem sido renderizados")
        return
    video = os.path.join(pasta, "giro.mp4")
    entradas = [parte for padrao in padroes for parte in ("-framerate", str(QUADROS_POR_SEGUNDO), "-i", padrao)]
    escolha = "+".join(f"eq(n,{n})" for n in QUADROS_DA_FOLHA_DO_GIRO)
    try:
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", *entradas, "-filter_complex", "hstack=inputs=2", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18", video], check=True)
        subprocess.run(
            ["ffmpeg", "-y", "-loglevel", "error", "-i", video, "-vf", f"select='{escolha}',tile=1x{len(QUADROS_DA_FOLHA_DO_GIRO)}", "-frames:v", "1", os.path.join(pasta, "giro-quadros.png")],
            check=True,
        )
        print("GIRO gravado", video)
    except (OSError, subprocess.CalledProcessError) as erro:
        print("GIRO falhou:", erro)


def main():
    argumentos = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    opcoes = {"--sufixo": "", "--rotulo": "A: relevo"}  # sufixo dos arquivos de saída e rótulo desta metade do vídeo
    for opcao in opcoes:
        if opcao in argumentos:
            posicao = argumentos.index(opcao)
            opcoes[opcao] = argumentos[posicao + 1]
            del argumentos[posicao : posicao + 2]
    sufixo = opcoes["--sufixo"]
    if len(argumentos) != 5:
        raise SystemExit(__doc__)
    caminho_do_blend, caminho_das_pecas, caminho_do_traco, caminho_da_referencia, pasta = argumentos
    os.makedirs(os.path.join(pasta, "quadros"), exist_ok=True)
    bpy.ops.wm.open_mainfile(filepath=os.path.abspath(caminho_do_blend))
    with open(caminho_das_pecas, encoding="utf-8") as arquivo:
        pecas = json.load(arquivo)
    with open(caminho_do_traco, encoding="utf-8") as arquivo:
        dados_do_traco = json.load(arquivo)
    objetos = {p["nome"]: bpy.data.objects[p["objeto"]] for p in pecas["pecas"]}

    cena, camera, rotulo = preparar_cena()
    quadros = []
    for k, (texto, giro, elevacao) in enumerate(ANGULOS):
        apontar(camera, giro, elevacao, DISTANCIA_DA_CAMERA)
        quadros.append(renderizar(cena, rotulo, texto, os.path.join(pasta, "quadros", f"angulo{sufixo}-{k}.png")))
    gravar_imagem(os.path.join(pasta, f"angulos{sufixo}.png"), montar_folha(quadros, 3))

    # o modelo girando (a câmera é que anda em volta dele): os quadros desta metade do vídeo
    pasta_do_giro = os.path.join(pasta, "quadros", f"giro{sufixo or '-a'}")
    os.makedirs(pasta_do_giro, exist_ok=True)
    rotulo.data.body = opcoes["--rotulo"]
    for k in range(round(DURACAO_DO_GIRO_S * QUADROS_POR_SEGUNDO)):
        giro, elevacao = pose_do_giro(k / QUADROS_POR_SEGUNDO)
        apontar(camera, giro, elevacao, DISTANCIA_DA_CAMERA)
        cena.render.filepath = os.path.join(pasta_do_giro, f"{k:04d}.png")
        bpy.ops.render.render(write_still=True)
    montar_video(pasta)

    # a mandíbula aberta na dobradiça (prova de que a boca não mostra o vazio de dentro da cabeça)
    dobradica = pecas.get("dobradicaDaMandibula", {}).get("ponto")
    if dobradica and "mandibula" in objetos and not sufixo:
        ponto = Vector((dobradica[0], -dobradica[2], dobradica[1]))
        mandibula, fechada = objetos["mandibula"], objetos["mandibula"].matrix_world.copy()
        giro_da_boca = Matrix.Translation(ponto) @ Matrix.Rotation(math.radians(ABERTURA_DA_BOCA_GRAUS), 4, "X") @ Matrix.Translation(-ponto)
        mandibula.matrix_world = giro_da_boca @ fechada
        abertas = []
        for k, (texto, giro, elevacao) in enumerate((("boca aberta 25°: frente", 0, 0), ("boca aberta 25°: giro 30° p/ esquerda", 30, 0), ("boca aberta 25°: 20° de baixo", 0, -20))):
            apontar(camera, giro, elevacao, DISTANCIA_DA_BOCA, ALVO_DA_BOCA)
            abertas.append(renderizar(cena, rotulo, texto, os.path.join(pasta, "quadros", f"boca-{k}.png")))
        gravar_imagem(os.path.join(pasta, "boca-aberta.png"), montar_folha(abertas, 3))
        mandibula.matrix_world = fechada

    colorir_por_peca(objetos)
    camera.data.type = "ORTHO"
    camera.data.ortho_scale = ESCALA_SEM_PERSPECTIVA
    meia_altura = ESCALA_SEM_PERSPECTIVA * ALTURA_DO_QUADRO / LARGURA_DO_QUADRO / 2
    rotulo.location, rotulo.data.size = (0.0, -meia_altura * 0.9, -1.0), meia_altura * 0.1
    de_lado = []
    camera.location = Vector(ALVO) + Vector((5.0, 0.0, 0.0))
    camera.rotation_euler = Vector((-1.0, 0.0, 0.0)).to_track_quat("-Z", "Y").to_euler()
    de_lado.append(renderizar(cena, rotulo, "perfil (90°): frente à esquerda", os.path.join(pasta, "quadros", "perfil.png")))
    camera.location = Vector((0.0, 0.0, 5.0))
    camera.rotation_euler = (0.0, 0.0, 0.0)
    de_lado.append(renderizar(cena, rotulo, "de cima: frente embaixo", os.path.join(pasta, "quadros", "de-cima.png")))
    gravar_imagem(os.path.join(pasta, f"de-lado{sufixo}.png"), montar_folha(de_lado, 2))

    gravar_imagem(os.path.join(pasta, f"frente-sobre-referencia{sufixo}.png"), frente_sobre_referencia(caminho_da_referencia, dados_do_traco))

    medidas = medir(pecas, dados_do_traco, objetos)
    visivel = linhas_visiveis_de_frente(cena, camera, rotulo, dados_do_traco, os.path.join(pasta, "quadros", "so-linhas-de-frente.png"))
    medidas["B1"]["pctDoTraco2dComLinha3dVisivelDeFrente"] = round(visivel, 2)
    medidas["criterios"]["B1_linhasVisiveisDeFrente"] = visivel >= META_B1_PCT
    medidas["passou"] = all(medidas["criterios"].values())
    with open(os.path.join(pasta, f"medidas{sufixo}.json"), "w", encoding="utf-8", newline="\n") as arquivo:
        json.dump(medidas, arquivo, ensure_ascii=False, indent=2)
        arquivo.write("\n")
    resumo = {k: v for k, v in medidas["B2"].items() if k not in ("porPeca", "paresQueSeTocam")}
    print("MEDIDAS B1", medidas["B1"])
    print("MEDIDAS B2", resumo)
    print("MEDIDAS pares", medidas["B2"]["paresQueSeTocam"][:8])
    print("MEDIDAS criterios", medidas["criterios"], "passou", medidas["passou"])


# ============================ ETAPA M2: POSES =================================
META_DE_ESTICAMENTO = 1.25  # nenhum segmento de linha estica mais que isso (critério B4)
META_DA_LINHA_A_SUPERFICIE = 0.02
META_DA_EMENDA = 0.005
META_DO_BLENDER = 1e-4  # a armadura do Blender e a conta em numpy (a mesma da cena) têm de dar a mesma pose
META_DO_MODELO_KB = 400.0
GIRO_DE_TRES_QUARTOS = 25
POSES_TAMBEM_DE_FRENTE = ("mandíbula", "boca")  # poses com a boca aberta ganham também o quadro de frente
INTERPENETRACAO_NOVA_PCT = 0.05  # aumento (em pontos percentuais do volume da peça menor) que entra na lista


def material_da_cor_do_osso():
    """Emissão com a cor gravada em cada vértice pelo armar.py (atributo 'cor_do_osso': osso dominante)."""
    material = bpy.data.materials.new("cor_do_osso")
    try:
        material.use_nodes = True
    except (AttributeError, TypeError):
        pass
    nos, elos = material.node_tree.nodes, material.node_tree.links
    nos.clear()
    saida, emissao, atributo = nos.new("ShaderNodeOutputMaterial"), nos.new("ShaderNodeEmission"), nos.new("ShaderNodeAttribute")
    atributo.attribute_name = "cor_do_osso"
    elos.new(next(s for s in atributo.outputs if s.type == "RGBA"), emissao.inputs["Color"])
    elos.new(emissao.outputs[0], saida.inputs[0])
    return material


def interpenetracao(posadas, poligonos, para_blender):
    """% do volume da peça menor que cada par de peças tem em comum, com a malha na pose."""
    mapas = {n: intervalos_da_malha([Vector(v) for v in para_blender(p)], poligonos[n], PASSO_DA_GRADE_DE_VOLUME) for n, p in posadas.items()}
    volumes = {n: volume_e_centro(mapa, PASSO_DA_GRADE_DE_VOLUME)[0] for n, mapa in mapas.items()}
    pares, nomes = {}, sorted(mapas)
    for i, a in enumerate(nomes):
        for b in nomes[i + 1 :]:
            comum = volume_em_comum(mapas[a], mapas[b], PASSO_DA_GRADE_DE_VOLUME)
            menor = min(volumes[a], volumes[b])
            if comum > 0 and menor > 0:
                pares[(a, b)] = comum / menor * 100
    return pares


def main_das_poses():
    """Provas da etapa M2: poses de teste renderizadas e medidas (ver o topo do arquivo)."""
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import armar

    argumentos = sys.argv[sys.argv.index("--") + 1 :]
    argumentos.remove("--poses")
    opcoes = {"--sufixo": "", "--modelo": ""}
    for opcao in opcoes:
        if opcao in argumentos:
            posicao = argumentos.index(opcao)
            opcoes[opcao] = argumentos[posicao + 1]
            del argumentos[posicao : posicao + 2]
    sufixo = opcoes["--sufixo"]
    if len(argumentos) != 4:
        raise SystemExit(__doc__)
    caminho_do_blend, caminho_das_pecas, caminho_da_armacao, pasta = argumentos
    os.makedirs(os.path.join(pasta, "quadros"), exist_ok=True)
    bpy.ops.wm.open_mainfile(filepath=os.path.abspath(caminho_do_blend))
    with open(caminho_das_pecas, encoding="utf-8") as arquivo:
        pecas = json.load(arquivo)
    with open(caminho_da_armacao, encoding="utf-8") as arquivo:
        armacao = json.load(arquivo)
    ossos = armar.ler_ossos(armacao)
    objetos = {p["nome"]: bpy.data.objects[p["objeto"]] for p in pecas["pecas"]}
    armadura = bpy.data.objects["ossos_do_kirin"]
    repouso = {n: armar.ler_malha(objeto) for n, objeto in objetos.items()}
    poligonos = {n: [tuple(p.vertices) for p in objeto.data.polygons] for n, objeto in objetos.items()}
    pesos = {n: (np.asarray(armacao["malha"][n]["ossos"], dtype=np.int64).reshape(-1, 4), np.asarray(armacao["malha"][n]["pesos"], dtype=np.int64).reshape(-1, 4)) for n in objetos}
    tracos = pecas["tracos"]
    linhas = [
        (np.asarray(t["pontos3d"], dtype=np.float64).reshape(-1, 3), np.asarray(w["ossos"], dtype=np.int64).reshape(-1, 4), np.asarray(w["pesos"], dtype=np.int64).reshape(-1, 4))
        for t, w in zip(tracos, armacao["linhas"])
    ]
    cena, camera, rotulo = preparar_cena()

    def aplicar(angulos):
        for osso in armadura.pose.bones:
            osso.rotation_mode = "ZYX"  # o Euler XYZ do three.js
            osso.rotation_euler = [math.radians(v) for v in angulos.get(osso.name, (0.0, 0.0, 0.0))]
        bpy.context.view_layer.update()

    def maior_esticamento(angulos):
        pele = armar.matrizes_de_pele(ossos, angulos)
        maior, menor, onde, posadas = 1.0, 1.0, None, []
        for i, (pontos, o, w) in enumerate(linhas):
            posadas.append(armar.posar(pontos, o, w, pele))
            estica, encolhe = armar.esticamento(pontos, posadas[-1])
            if estica > maior:
                maior, onde = estica, {"traco": i, "peca": tracos[i]["peca"]}
            menor = min(menor, encolhe)
        return maior, menor, onde, posadas

    grossas = [p["nome"] for p in pecas["pecas"] if p["tipo"] == "grossa"]
    todos_os_pesos = np.vstack([w for _, w in pesos.values()] + [w for _, _, w in linhas])
    todos_os_ossos = np.vstack([o for o, _ in pesos.values()] + [o for _, o, _ in linhas])
    resultado, quadros, em_repouso = [], [], {}
    for indice, pose in enumerate(armacao["poses"]):
        nome, angulos = pose["nome"], {osso: tuple(a) for osso, a in pose["angulos"].items()}
        aplicar(angulos)
        pele = armar.matrizes_de_pele(ossos, angulos)
        posadas = {n: armar.posar(repouso[n], *pesos[n], pele) for n in objetos}
        grafo = bpy.context.evaluated_depsgraph_get()
        diferenca = 0.0
        for n, objeto in objetos.items():
            avaliada = objeto.evaluated_get(grafo).data
            co = np.empty(len(avaliada.vertices) * 3, dtype=np.float32)
            avaliada.vertices.foreach_get("co", co)
            diferenca = max(diferenca, float(np.abs(armar.para_modelo(co.reshape(-1, 3)) - posadas[n]).max()))
        estica, encolhe, onde, linhas_posadas = maior_esticamento(angulos)
        fracao = 1.0
        if estica > META_DE_ESTICAMENTO:  # até que fração desta pose o esticamento cabe na meta
            baixo, alto = 0.0, 1.0
            for _ in range(12):
                meio = (baixo + alto) / 2
                if maior_esticamento({osso: tuple(v * meio for v in a) for osso, a in angulos.items()})[0] <= META_DE_ESTICAMENTO:
                    baixo = meio
                else:
                    alto = meio
            fracao = baixo
        arvores = {n: BVHTree.FromPolygons([Vector(v) for v in posadas[n]], poligonos[n]) for n in objetos}
        # linha: distância de cada ponto à superfície onde está assentado (a da própria peça ou a da peça grossa mais
        # próxima), e quanto isso cresceu em relação ao repouso
        da_superficie = np.asarray([
            min(arvores[n].find_nearest(Vector(p))[3] for n in {tracos[i]["peca"], *grossas})
            for i, posada in enumerate(linhas_posadas) for p in posada
        ])  # fmt: skip
        do_traco = np.concatenate([np.full(len(posada), i) for i, posada in enumerate(linhas_posadas)])
        # emenda: distância de cada vértice da emenda do membro à malha do corpo, idem
        abertura, aumento_da_abertura, afastamento = 0.0, 0.0, {}
        for membro, emenda in armacao["emendas"].items():
            d = np.asarray([arvores["corpo"].find_nearest(Vector(posadas[membro][i]))[3] for i in emenda["vertices"]])
            if indice == 0:
                em_repouso[membro] = d
            if emenda["comCorte"]:
                abertura, aumento_da_abertura = max(abertura, float(d.max())), max(aumento_da_abertura, float((d - em_repouso[membro]).max()))
            afastamento[membro] = round(float((d - em_repouso[membro]).max()), 5)
        if indice == 0:
            em_repouso["linhas"] = da_superficie
        longe = int(da_superficie.argmax())
        pares = interpenetracao(posadas, poligonos, armar.para_blender)
        if indice == 0:
            em_repouso["pares"] = pares
        novas = sorted(((par, pct - em_repouso["pares"].get(par, 0.0), pct) for par, pct in pares.items()), key=lambda item: -item[1])
        pior = max(pares.items(), key=lambda item: item[1]) if pares else (("", ""), 0.0)
        resultado.append({
            "nome": nome, "angulos": pose["angulos"],
            "maiorEsticamentoDeLinha": round(estica, 4), "ondeEstica": onde, "maiorEncolhimentoDeLinha": round(encolhe, 4),
            "fracaoDaPoseQueCabeNaMetaDeEsticamento": round(fracao, 3),
            "maiorDistanciaDaLinhaASuperficie": round(float(da_superficie[longe]), 5), "ondeALinhaFicaMaisLonge": {"traco": int(do_traco[longe]), "peca": tracos[int(do_traco[longe])]["peca"]},
            "linhasAMaisDe0v02DaSuperficie": int((da_superficie > META_DA_LINHA_A_SUPERFICIE).sum()),
            "maiorAumentoDaDistanciaDaLinhaASuperficie": round(float((da_superficie - em_repouso["linhas"]).max()), 5),
            "maiorAberturaDeEmenda": round(abertura, 5), "maiorAumentoDaAberturaDeEmenda": round(aumento_da_abertura, 5),
            "afastamentoDaBaseDosMembros": afastamento,
            "diferencaEntreOBlenderEAConta": float(f"{diferenca:.2e}"),
            "interpenetracao": {
                "piorPct": round(pior[1], 3), "piorPar": list(pior[0]),
                "novas": [{"par": list(par), "emRepousoPct": round(pct - aumento, 3), "naPosePct": round(pct, 3)} for par, aumento, pct in novas[:8] if aumento > INTERPENETRACAO_NOVA_PCT],
            },
        })  # fmt: skip
        print("POSE", json.dumps(resultado[-1], ensure_ascii=False))
        apontar(camera, GIRO_DE_TRES_QUARTOS, 0, DISTANCIA_DA_CAMERA)
        quadros.append(renderizar(cena, rotulo, nome, os.path.join(pasta, "quadros", f"pose{sufixo}-{indice}.png")))
        if any(trecho in nome for trecho in POSES_TAMBEM_DE_FRENTE):
            apontar(camera, 0, 0, DISTANCIA_DA_CAMERA)
            quadros.append(renderizar(cena, rotulo, f"{nome} (de frente)", os.path.join(pasta, "quadros", f"pose{sufixo}-{indice}-frente.png")))
    gravar_imagem(os.path.join(pasta, f"poses{sufixo}.png"), montar_folha(quadros, 3))

    # a boca aberta de perto: de frente, de três quartos e de baixo
    aplicar({"mandibula": (ABERTURA_DA_BOCA_GRAUS, 0.0, 0.0)})
    abertas = []
    for k, (texto, giro, elevacao) in enumerate((("boca aberta 25°: frente", 0, 0), (f"boca aberta 25°: giro {GIRO_DE_TRES_QUARTOS}° p/ esquerda", GIRO_DE_TRES_QUARTOS, 0), ("boca aberta 25°: 20° de baixo", 0, -20))):
        apontar(camera, giro, elevacao, DISTANCIA_DA_BOCA, ALVO_DA_BOCA)
        abertas.append(renderizar(cena, rotulo, texto, os.path.join(pasta, "quadros", f"boca{sufixo}-{k}.png")))
    gravar_imagem(os.path.join(pasta, f"boca-aberta{sufixo}.png"), montar_folha(abertas, 3))

    # a malha colorida pelo osso dominante (mais escura onde o osso divide o vértice com outros), sem as linhas
    aplicar({})
    da_cor = material_da_cor_do_osso()
    for objeto in bpy.data.objects:
        if objeto.name.startswith("linhas_"):
            objeto.hide_render = True
    for objeto in objetos.values():
        objeto.data.materials.clear()
        objeto.data.materials.append(da_cor)
    coloridas = []
    for k, (texto, giro) in enumerate((("pesos: osso dominante, de frente", 0), (f"pesos: osso dominante, giro {GIRO_DE_TRES_QUARTOS}°", GIRO_DE_TRES_QUARTOS))):
        apontar(camera, giro, 0, DISTANCIA_DA_CAMERA)
        coloridas.append(renderizar(cena, rotulo, texto, os.path.join(pasta, "quadros", f"pesos{sufixo}-{k}.png")))
    gravar_imagem(os.path.join(pasta, f"pesos{sufixo}.png"), montar_folha(coloridas, 2))

    medidas = {
        "variante": armacao["variante"], "ossos": len(ossos),
        "vertices": int(sum(len(p) for p in repouso.values())), "pontosDeLinha": int(sum(len(p) for p, _, _ in linhas)),
        "metas": {"esticamento": META_DE_ESTICAMENTO, "linhaASuperficie": META_DA_LINHA_A_SUPERFICIE, "emenda": META_DA_EMENDA, "blender": META_DO_BLENDER, "modeloKb": META_DO_MODELO_KB},
        "pesos": {
            "somam1": bool((todos_os_pesos.sum(axis=1) == 255).all()), "maximoDeOssosPorPonto": int((todos_os_pesos > 0).sum(axis=1).max()),
            "todoIndiceDeOssoExiste": bool(todos_os_ossos.max() < len(ossos)),
        },
        "poses": resultado,
    }  # fmt: skip
    criterios = {
        "esticamentoDeLinha": all(p["maiorEsticamentoDeLinha"] <= META_DE_ESTICAMENTO for p in resultado),
        # as distâncias em repouso são as da M1 (a pose 'repouso' mostra quanto); o que a pose pode estragar é o aumento
        "linhaNaoDescolaNaPose": all(p["maiorAumentoDaDistanciaDaLinhaASuperficie"] <= META_DA_LINHA_A_SUPERFICIE for p in resultado),
        "emendaNaoAbreNaPose": all(p["maiorAumentoDaAberturaDeEmenda"] <= META_DA_EMENDA for p in resultado),
        "linhaAte0v02DaSuperficieEmValorAbsoluto": all(p["maiorDistanciaDaLinhaASuperficie"] <= META_DA_LINHA_A_SUPERFICIE for p in resultado),
        "emendaAte0v005EmValorAbsoluto": all(p["maiorAberturaDeEmenda"] <= META_DA_EMENDA for p in resultado),
        "pesosSomam1ComAte4Ossos": medidas["pesos"]["somam1"] and medidas["pesos"]["maximoDeOssosPorPonto"] <= 4 and medidas["pesos"]["todoIndiceDeOssoExiste"],
        "armaduraDoBlenderIgualAConta": all(p["diferencaEntreOBlenderEAConta"] <= META_DO_BLENDER for p in resultado),
    }
    if opcoes["--modelo"]:
        tamanho = os.path.getsize(opcoes["--modelo"])
        medidas["modelo"] = {"arquivo": os.path.basename(opcoes["--modelo"]), "bytes": tamanho, "kb": round(tamanho / 1024, 1)}
        criterios["modeloAte400Kb"] = tamanho / 1024 <= META_DO_MODELO_KB
    medidas["criterios"], medidas["passou"] = criterios, all(criterios.values())
    with open(os.path.join(pasta, f"medidas{sufixo}.json"), "w", encoding="utf-8", newline="\n") as arquivo:
        json.dump(medidas, arquivo, ensure_ascii=False, indent=2)
        arquivo.write("\n")
    print("MEDIDAS criterios", criterios, "passou", medidas["passou"], medidas.get("modelo"))


if __name__ == "__main__":
    if "--poses" in sys.argv:
        main_das_poses()
    else:
        main()
