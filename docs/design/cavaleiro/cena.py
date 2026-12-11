"""B1: cena do cavaleiro (visual) e os 6 quadros parados.

Uso (sem janela):
    blender --background --factory-startup --python cena.py -- <modelo.glb> <pasta-de-saida>
        [--quadros 1,2,3,4,5,6] [--escala 100] [--amostras 64] [--penacho]

Monta a cena do zero a cada execução (o .glb entra só pelo importador glTF):
 - mundo preto puro (cor 0, sem HDRI), duas luzes de recorte por trás/lados, frente quase nula;
 - metal escurecido: as texturas PBR ficam, o base color é multiplicado por ESCURECER e a rugosidade é remapeada;
 - dois olhos emissivos atrás das duas frestas do visor (achadas por raio), presos ao osso da cabeça;
 - aura: volume procedural (ruído 4D subindo, envelope que afina para cima, emissão vermelho-sangue)
   e duas luzes vermelhas ligadas a ela;
 - pose por parâmetro: giro (yaw) repartido entre coluna, pescoço e cabeça, com leve inclinação para baixo;
 - EEVEE 1920x1080 com Glare (Bloom) no compositor.

Grava na pasta: quadro-N.png e quadros.json (parâmetros, caixa do olho em pixels e tempo de render).

Parâmetros da cena (o que a B2 anima): giro, inclinacao, aura, estouro, olho, tempo (fase do ruído).
"""
import json
import math
import os
import sys
import time

import bmesh
import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Matrix, Quaternion, Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from inspecionar import MATERIAIS_FORA_DO_ELMO, vertices_do_osso

# ---------------------------------------------------------------- ossos (achados na inspeção)
OSSO_CABECA = "head_06"
OSSO_PESCOCO = "spine.004_05"
# fração do giro por osso, de baixo para cima (somam 1). A coluna leva 12%.
REPARTICAO_DO_GIRO = (("spine.002_03", 0.05), ("spine.003_04", 0.07), (OSSO_PESCOCO, 0.25), (OSSO_CABECA, 0.63))
REPARTICAO_DA_INCLINACAO = ((OSSO_PESCOCO, 0.4), (OSSO_CABECA, 0.6))
INCLINACAO_PADRAO = 8.0  # graus para baixo no giro máximo

# ---------------------------------------------------------------- material
ESCURECER = 0.22          # multiplica o base color das texturas
RUGOSIDADE_MULT = 0.75    # rugosidade' = rugosidade * MULT + SOMA
RUGOSIDADE_SOMA = 0.12

# ---------------------------------------------------------------- olho
# Miolo vermelho-quente. Vermelho puro tem luma 0,21 e não chega a "luma > 0,5"; no PNG final o miolo precisa de
# G entre ~0,40 e 0,5 (luma > 0,5 e R > 2G ao mesmo tempo). O bloom soma ~0,3 de G ao miolo (5a passada: fonte 0,44
# virou 0,74), então a fonte fica em ~0,16 depois do corte do Standard.
COR_DO_OLHO = (1.0, 0.0036, 0.0011, 1.0)
FORCA_DO_OLHO = 45.0
# A fresta contorna o canto do elmo; o olho fica só na parte da frente (vista de frente: |x| até ~6 cm),
# senão a elipse fura a casca no canto e aparece como bolha fora da fresta (3a passada).
FRESTA_X_MAX = 0.06
RECUO_DO_OLHO = 0.008     # metros atrás da face do visor
LUZ_DO_OLHO_W = 1.2

# ---------------------------------------------------------------- aura
RAIO_X_DO_ELMO = 0.095
RAIO_Y_DO_ELMO = 0.12
SUBIDA_M_POR_S = 0.32
DENSIDADE_DA_AURA = 14.0
EMISSAO_DA_AURA = 38.0
COR_DA_LUZ_DA_AURA = (1.0, 0.05, 0.015)
SUPRESSAO_DE_FRENTE = 0.92  # quanto some da chama na metade da casca voltada para a câmera

# ---------------------------------------------------------------- luzes de recorte
# Ficam quase do lado oposto ao da câmera (que anda entre 15 e 35 graus de azimute): assim só a borda
# da silhueta reflete a luz para a câmera e o miolo do metal fica preto. A ~90 graus da câmera elas
# acendiam o lado inteiro do elmo (1a passada, 17/11).
RECORTES = (
    {"nome": "recorte_esq", "azimute": 190.0, "elevacao": 35.0, "distancia": 1.6, "watts": 50.0},
    {"nome": "recorte_dir", "azimute": 240.0, "elevacao": 30.0, "distancia": 1.6, "watts": 45.0},
)
TAMANHO_DO_RECORTE = 0.35
FRENTE_W = 1.0
# luz vermelha de recorte ligada à aura: também do lado oposto, um pouco para o lado do giro
RECORTE_VERMELHO = {"azimute": 205.0, "elevacao": 25.0, "distancia": 0.8}

# ---------------------------------------------------------------- câmeras: alvo, azimute (de +Y para +X), elevação, distância, desvio de composição
CAMERAS = {
    "aberta": {"alvo": (0.0, 0.0, 1.31), "azimute": 15.0, "elevacao": 4.0, "distancia": 2.45, "desvio": 0.0},
    "fechada": {"alvo": (0.0, -0.03, 1.55), "azimute": 35.0, "elevacao": 6.0, "distancia": 1.3, "desvio": 0.10},
}
LENTE_MM = 50.0

QUADROS = [
    {"n": 1, "rotulo": "costas", "camera": "aberta", "giro": 0, "aura": 0.0, "olho": 0.0, "estouro": 0.0, "tempo": 1.0},
    {"n": 2, "rotulo": "nuca", "camera": "fechada", "giro": 0, "aura": 0.3, "olho": 0.0, "estouro": 0.0, "tempo": 4.0},
    {"n": 3, "rotulo": "giro 30", "camera": "fechada", "giro": 30, "aura": 0.4, "olho": 0.0, "estouro": 0.0, "tempo": 5.0},
    {"n": 4, "rotulo": "giro 60", "camera": "fechada", "giro": 60, "aura": 0.6, "olho": 0.0, "estouro": 0.0, "tempo": 6.2},
    {"n": 5, "rotulo": "giro 75", "camera": "fechada", "giro": 75, "aura": 0.85, "olho": 0.0, "estouro": 0.0, "tempo": 7.4},
    {"n": 6, "rotulo": "olho e estouro", "camera": "fechada", "giro": 75, "aura": 1.0, "olho": 1.0, "estouro": 1.0, "tempo": 8.25},
]


def argumentos():
    resto = sys.argv[sys.argv.index("--") + 1:]
    opcoes = {"quadros": None, "escala": 100, "amostras": 64, "penacho": False}
    posicionais = []
    i = 0
    while i < len(resto):
        if resto[i] == "--quadros":
            opcoes["quadros"] = [int(x) for x in resto[i + 1].split(",")]
            i += 2
        elif resto[i] == "--escala":
            opcoes["escala"] = int(resto[i + 1])
            i += 2
        elif resto[i] == "--amostras":
            opcoes["amostras"] = int(resto[i + 1])
            i += 2
        elif resto[i] == "--penacho":
            opcoes["penacho"] = True
            i += 1
        else:
            posicionais.append(resto[i])
            i += 1
    return posicionais[0], posicionais[1], opcoes


# ================================================================ nós
class Nos:
    """Atalhos para montar árvore de nós por código (procura sempre por tipo, nunca por nome)."""

    def __init__(self, arvore):
        self.arvore = arvore

    def no(self, tipo, **props):
        no = self.arvore.nodes.new(tipo)
        for chave, valor in props.items():
            setattr(no, chave, valor)
        return no

    def entrar(self, entrada, valor):
        if isinstance(valor, bpy.types.NodeSocket):
            self.arvore.links.new(valor, entrada)
        else:
            entrada.default_value = valor

    def mat(self, operacao, a, b=0.0, c=0.0, limitar=False):
        no = self.no("ShaderNodeMath", operation=operacao, use_clamp=limitar)
        self.entrar(no.inputs[0], a)
        self.entrar(no.inputs[1], b)
        self.entrar(no.inputs[2], c)
        return no.outputs[0]

    def separar(self, vetor):
        no = self.no("ShaderNodeSeparateXYZ")
        self.entrar(no.inputs[0], vetor)
        return no.outputs[0], no.outputs[1], no.outputs[2]

    def juntar(self, x, y, z):
        no = self.no("ShaderNodeCombineXYZ")
        for i, valor in enumerate((x, y, z)):
            self.entrar(no.inputs[i], valor)
        return no.outputs[0]

    def vet(self, operacao, a, b=None):
        no = self.no("ShaderNodeVectorMath", operation=operacao)
        self.entrar(no.inputs[0], a)
        if b is not None:
            self.entrar(no.inputs[1], b)
        return no.outputs["Value"] if operacao in ("DOT_PRODUCT", "LENGTH", "DISTANCE") else no.outputs["Vector"]

    def comprimento(self, vetor):
        no = self.no("ShaderNodeVectorMath", operation="LENGTH")
        self.entrar(no.inputs[0], vetor)
        return no.outputs["Value"]

    def suave(self, de, ate, x):
        """smoothstep de 'de' a 'ate' (aceita de > ate: vira descida)."""
        no = self.no("ShaderNodeMapRange", interpolation_type="SMOOTHSTEP", data_type="FLOAT", clamp=True)
        self.entrar(no.inputs[0], x)
        self.entrar(no.inputs[1], de)
        self.entrar(no.inputs[2], ate)
        no.inputs[3].default_value = 0.0
        no.inputs[4].default_value = 1.0
        return no.outputs[0]

    def valor(self, nome, padrao):
        no = self.no("ShaderNodeValue")
        no.name = nome
        no.label = nome
        no.outputs[0].default_value = padrao
        return no, no.outputs[0]


# ================================================================ cena
def limpar_e_importar(modelo, penacho):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=modelo)
    for objeto in list(bpy.data.objects):
        if objeto.type == "MESH" and not objeto.material_slots and not objeto.vertex_groups:
            bpy.data.objects.remove(objeto)
    for objeto in bpy.data.objects:
        if objeto.type == "MESH" and any(
            s.material and s.material.name in MATERIAIS_FORA_DO_ELMO for s in objeto.material_slots
        ):
            objeto.hide_render = not penacho
            objeto.hide_viewport = not penacho
    return next(o for o in bpy.data.objects if o.type == "ARMATURE")


def mundo_preto(cena):
    mundo = bpy.data.worlds.new("preto")
    mundo.color = (0.0, 0.0, 0.0)
    try:
        mundo.use_nodes = True
    except AttributeError:
        pass
    if mundo.node_tree:
        fundo = next((n for n in mundo.node_tree.nodes if n.type == "BACKGROUND"), None)
        if fundo:
            fundo.inputs["Color"].default_value = (0.0, 0.0, 0.0, 1.0)
            fundo.inputs["Strength"].default_value = 0.0
    cena.world = mundo


def escurecer_materiais():
    for material in bpy.data.materials:
        arvore = material.node_tree
        if arvore is None:
            continue
        principled = next((n for n in arvore.nodes if n.type == "BSDF_PRINCIPLED"), None)
        if principled is None:
            continue
        nos = Nos(arvore)
        base = principled.inputs["Base Color"]
        if base.is_linked:
            origem = base.links[0].from_socket
            mistura = nos.no("ShaderNodeMix", data_type="RGBA", blend_type="MULTIPLY")
            mistura.inputs[0].default_value = 1.0
            a = next(s for s in mistura.inputs if s.identifier == "A_Color")
            b = next(s for s in mistura.inputs if s.identifier == "B_Color")
            arvore.links.new(origem, a)
            b.default_value = (ESCURECER, ESCURECER, ESCURECER, 1.0)
            arvore.links.new(next(s for s in mistura.outputs if s.identifier == "Result_Color"), base)
        else:
            cor = base.default_value
            base.default_value = (cor[0] * ESCURECER, cor[1] * ESCURECER, cor[2] * ESCURECER, cor[3])
        rug = principled.inputs["Roughness"]
        if rug.is_linked:
            origem = rug.links[0].from_socket
            arvore.links.new(nos.mat("MULTIPLY_ADD", origem, RUGOSIDADE_MULT, RUGOSIDADE_SOMA, limitar=True), rug)
        else:
            rug.default_value = min(1.0, rug.default_value * RUGOSIDADE_MULT + RUGOSIDADE_SOMA)


def no_azimute(alvo, azimute, elevacao, distancia):
    """Ponto em volta do alvo. Azimute em graus a partir de +Y (as costas dele) para +X (a esquerda dele)."""
    az = math.radians(azimute)
    el = math.radians(elevacao)
    return Vector(alvo) + distancia * Vector((math.sin(az) * math.cos(el), math.cos(az) * math.cos(el), math.sin(el)))


def apontar(objeto, alvo):
    direcao = Vector(alvo) - objeto.location
    objeto.rotation_euler = direcao.to_track_quat("-Z", "Y").to_euler()


def luz(nome, tipo, energia, cor, posicao, alvo=None, tamanho=0.5, raio=0.05, sombra=True):
    dados = bpy.data.lights.new(nome, tipo)
    dados.energy = energia
    dados.color = cor
    dados.use_shadow = sombra
    if tipo == "AREA":
        dados.size = tamanho
    else:
        dados.shadow_soft_size = raio
    objeto = bpy.data.objects.new(nome, dados)
    bpy.context.scene.collection.objects.link(objeto)
    objeto.location = posicao
    if alvo is not None:
        apontar(objeto, alvo)
    return objeto


def caixa_do_elmo(malhas):
    pontos, _ = vertices_do_osso(OSSO_CABECA, malhas)
    minimo = Vector(min(p[i] for p in pontos) for i in range(3))
    maximo = Vector(max(p[i] for p in pontos) for i in range(3))
    return minimo, maximo


def achar_frestas(centro_do_elmo):
    """Raios de frente para trás (+Y) achando a fresta do visor de cada lado.

    Na fresta o raio atravessa a casca e bate longe (forro ou nuca); fora dela bate na face do visor.
    Devolve, por lado, o centro da fresta (x, y da face, z) e a largura/altura.
    """
    camada = bpy.context.evaluated_depsgraph_get()
    cena = bpy.context.scene
    z0 = centro_do_elmo.z
    frestas = []
    for lado in (-1, 1):
        x_teste = lado * 0.035
        linhas = []
        for k in range(-40, 81):
            z = z0 + k * 0.0005
            bateu, ponto, *_ = cena.ray_cast(camada, Vector((x_teste, -0.6, z)), Vector((0, 1, 0)), distance=1.0)
            linhas.append((z, ponto.y if bateu else 1.0))
        faces = sorted(y for _, y in linhas)
        face_y = faces[len(faces) // 4]
        passa = [z for z, y in linhas if y > face_y + 0.02]
        if not passa:
            raise RuntimeError(f"fresta do visor não achada no lado {lado}")
        z_meio = (min(passa) + max(passa)) / 2.0

        def atravessa(x, z_meio=z_meio, face_y=face_y):
            # só conta se o raio entrou pela fresta e bateu lá dentro (forro ou nuca);
            # raio que passa por fora do elmo não bate em nada e não é fresta
            bateu, ponto, *_ = cena.ray_cast(camada, Vector((x, -0.6, z_meio)), Vector((0, 1, 0)), distance=1.0)
            return bateu and ponto.y > face_y + 0.02

        colunas = [x_teste]
        for sentido in (-1, 1):
            x = x_teste + sentido * 0.001
            while atravessa(x) and abs(x) <= FRESTA_X_MAX:
                colunas.append(x)
                x += sentido * 0.001
        x_min, x_max = min(colunas), max(colunas)
        altura = max(passa) - min(passa) + 0.0005

        def face_em(x, z_meio=z_meio, altura=altura):
            # face do visor logo acima da fresta: o visor é em V e recua para os cantos
            _b, ponto, *_ = cena.ray_cast(camada, Vector((x, -0.6, z_meio + altura)), Vector((0, 1, 0)), distance=1.0)
            return ponto.y

        y_ini, y_fim = face_em(x_min), face_em(x_max)
        frestas.append({
            "x": (x_min + x_max) / 2.0,
            "y_face": (y_ini + y_fim) / 2.0,
            "angulo": math.atan2(y_fim - y_ini, x_max - x_min),
            "z": z_meio,
            "largura": x_max - x_min,
            "altura": altura,
        })
    return frestas


def prender_no_osso(objeto, armadura, nome_osso):
    """Prende ao osso mantendo a posição de agora no mundo (o pai de osso fica na CAUDA do osso)."""
    bpy.context.view_layer.update()
    mundo = objeto.matrix_world.copy()
    pose = armadura.pose.bones[nome_osso]
    objeto.parent = armadura
    objeto.parent_type = "BONE"
    objeto.parent_bone = nome_osso
    pai = armadura.matrix_world @ pose.matrix @ Matrix.Translation((0.0, pose.length, 0.0))
    objeto.matrix_parent_inverse = pai.inverted()
    objeto.matrix_basis = mundo


def criar_olhos(frestas, armadura):
    material = bpy.data.materials.new("olho")
    arvore = material.node_tree
    for no in list(arvore.nodes):
        arvore.nodes.remove(no)
    nos = Nos(arvore)
    emissao = nos.no("ShaderNodeEmission")
    emissao.inputs["Color"].default_value = COR_DO_OLHO
    emissao.inputs["Strength"].default_value = 0.0
    saida = nos.no("ShaderNodeOutputMaterial")
    arvore.links.new(emissao.outputs[0], saida.inputs["Surface"])
    olhos = []
    for i, fresta in enumerate(frestas):
        malha = bpy.data.meshes.new(f"olho_{i}")
        bm = bmesh.new()
        bmesh.ops.create_uvsphere(bm, u_segments=16, v_segments=8, radius=1.0)
        bm.to_mesh(malha)
        bm.free()
        malha.materials.append(material)
        objeto = bpy.data.objects.new(f"olho_{i}", malha)
        bpy.context.scene.collection.objects.link(objeto)
        # deitado ao longo da face do visor (inclinação medida), RECUO_DO_OLHO para dentro
        objeto.location = (fresta["x"], fresta["y_face"] + RECUO_DO_OLHO, fresta["z"])
        objeto.rotation_euler = (0.0, 0.0, fresta["angulo"])
        objeto.scale = (fresta["largura"] * 0.40 / math.cos(fresta["angulo"]), 0.003, fresta["altura"] * 0.8)
        prender_no_osso(objeto, armadura, OSSO_CABECA)
        olhos.append(objeto)
    meio = sum((Vector((f["x"], f["y_face"] + RECUO_DO_OLHO + 0.01, f["z"])) for f in frestas), Vector()) / len(frestas)
    luz_olho = luz("luz_olho", "POINT", 0.0, COR_DO_OLHO[:3], meio, raio=0.004)
    prender_no_osso(luz_olho, armadura, OSSO_CABECA)
    return olhos, emissao, luz_olho


def criar_aura(centro, armadura=None):
    """Volume procedural em volta do elmo. Coordenadas em metros a partir do centro do elmo.

    Com a armadura, o envelope horizontal (o oco do metal e a casca) gira com o osso da cabeça; o ruído e a altura
    ficam no mundo, para a chama continuar subindo reto. Sem isso, com o giro de 75 graus o visor saía do oco (que
    ficava parado na pose de costas) e a chama aparecia DENTRO do elmo, acendendo a fresta antes do olho (B2, 17/11).
    """
    origem = bpy.data.objects.new("centro_da_aura", None)
    bpy.context.scene.collection.objects.link(origem)
    origem.location = centro
    elmo = None
    if armadura is not None:
        elmo = bpy.data.objects.new("elmo_da_aura", None)
        bpy.context.scene.collection.objects.link(elmo)
        elmo.location = centro
        prender_no_osso(elmo, armadura, OSSO_CABECA)

    malha = bpy.data.meshes.new("aura")
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bm.to_mesh(malha)
    bm.free()
    dominio = bpy.data.objects.new("aura", malha)
    bpy.context.scene.collection.objects.link(dominio)
    dominio.location = centro + Vector((0.0, 0.0, 0.25))
    dominio.scale = (0.56, 0.66, 1.06)

    material = bpy.data.materials.new("aura")
    arvore = material.node_tree
    for no in list(arvore.nodes):
        arvore.nodes.remove(no)
    nos = Nos(arvore)
    no_aura, aura = nos.valor("p_aura", 0.0)
    no_estouro, estouro = nos.valor("p_estouro", 0.0)
    no_tempo, tempo = nos.valor("p_tempo", 0.0)

    coordenadas = nos.no("ShaderNodeTexCoord", object=origem)
    x, y, z = nos.separar(coordenadas.outputs["Object"])
    if elmo is not None:
        x_elmo, y_elmo, _z_elmo = nos.separar(nos.no("ShaderNodeTexCoord", object=elmo).outputs["Object"])
    else:
        x_elmo, y_elmo = x, y

    # envelope: raio horizontal normalizado (1 = lado do elmo) contra um raio que afina para cima
    rn = nos.comprimento(nos.juntar(nos.mat("DIVIDE", x_elmo, RAIO_X_DO_ELMO), nos.mat("DIVIDE", y_elmo, RAIO_Y_DO_ELMO), 0.0))
    # casca fina como na 1a passada: com raio0 1,30-2,05 (2a passada) a aura virou uma coluna de névoa
    # com o corte da frente (abaixo), só aparece o que passa do contorno: a casca precisa de 3-7 cm para ler
    altura = nos.mat("ADD", nos.mat("MULTIPLY_ADD", aura, 0.30, 0.16), nos.mat("MULTIPLY", estouro, 0.25))
    raio0 = nos.mat("ADD", nos.mat("MULTIPLY_ADD", aura, 0.40, 1.25), nos.mat("MULTIPLY", estouro, 0.25))
    # intensidade com curva: aura 0,3 ("leve") já precisa aparecer; linear, ela sumia (4a passada)
    intensidade = nos.mat("POWER", aura, 0.6)
    zn = nos.mat("DIVIDE", nos.mat("MAXIMUM", z, 0.0), altura, limitar=True)
    raio = nos.mat("MULTIPLY", raio0, nos.mat("SUBTRACT", 1.0, nos.mat("POWER", zn, 1.6)))
    baixo = nos.suave(-0.17, -0.07, z)
    # a casca começa um pouco fora do metal (película vermelha sobre o elmo na 1a passada);
    # acima do topo do elmo a coluna de chama pode ocupar o miolo
    fora_do_metal = nos.mat("MAXIMUM", nos.suave(1.0, 1.12, rn), nos.suave(0.10, 0.16, z))
    sem_lado = nos.mat("MULTIPLY", baixo, fora_do_metal)

    # chamas: ruído 4D esticado em z, subindo com o tempo; o limiar sobe com a altura (línguas que se soltam)
    z_subindo = nos.mat("MULTIPLY", nos.mat("SUBTRACT", z, nos.mat("MULTIPLY", tempo, SUBIDA_M_POR_S)), 0.5)
    ruido = nos.no("ShaderNodeTexNoise", noise_dimensions="4D")
    nos.entrar(ruido.inputs["Vector"], nos.juntar(x, y, z_subindo))
    nos.entrar(ruido.inputs["W"], nos.mat("MULTIPLY", tempo, 0.45))
    # esticado 2x em z (com 2,6x saíam riscos verticais retos) e distorção alta para a língua enrolar
    ruido.inputs["Scale"].default_value = 12.0
    ruido.inputs["Detail"].default_value = 3.0
    ruido.inputs["Roughness"].default_value = 0.6
    ruido.inputs["Distortion"].default_value = 0.5
    # erosão forte no alto: com 0,18 o topo do estouro saía como cúpula lisa (6a passada)
    limiar = nos.mat("SUBTRACT", nos.mat("MULTIPLY_ADD", zn, 0.30, 0.50), nos.mat("MULTIPLY", estouro, 0.04))
    chamas = nos.suave(limiar, nos.mat("ADD", limiar, 0.10), ruido.outputs["Fac"])

    # borda de fora irregular: o próprio ruído empurra o raio para fora onde a chama é forte.
    # Com raio liso, a lateral do envelope (um cilindro abaixo do centro) saía como reta vertical (render 1080p).
    raio_irregular = nos.mat("MULTIPLY", raio, nos.mat("MULTIPLY_ADD", ruido.outputs["Fac"], 0.45, 0.78))
    lado = nos.suave(raio_irregular, nos.mat("SUBTRACT", raio_irregular, 0.30), rn)
    envelope = nos.mat("MULTIPLY", lado, sem_lado)

    # aura de anime fica no CONTORNO: a metade da casca voltada para a câmera quase some (abaixo do topo do elmo),
    # senão a chama cobre a frente do metal (3a passada). p_cam_* = câmera menos centro do elmo, em metros.
    no_cam_x, cam_x = nos.valor("p_cam_x", 0.0)
    no_cam_y, cam_y = nos.valor("p_cam_y", 1.0)
    rumo_do_ponto = nos.vet("NORMALIZE", nos.juntar(x, y, 0.0))
    rumo_da_camera = nos.vet("NORMALIZE", nos.juntar(cam_x, cam_y, 0.0))
    de_frente = nos.suave(0.2, 0.6, nos.vet("DOT_PRODUCT", rumo_do_ponto, rumo_da_camera))
    acima_do_elmo = nos.suave(0.10, 0.18, z)
    corte = nos.mat("MULTIPLY", nos.mat("MULTIPLY", de_frente, nos.mat("SUBTRACT", 1.0, acima_do_elmo)), SUPRESSAO_DE_FRENTE)
    densidade = nos.mat("MULTIPLY", nos.mat("MULTIPLY", envelope, chamas), nos.mat("SUBTRACT", 1.0, corte))

    # vermelho-sangue sem verde: com o view transform Standard, verde alto satura para laranja/rosa
    rampa = nos.no("ShaderNodeValToRGB")
    pontos = rampa.color_ramp.elements
    pontos[0].position = 0.0
    pontos[0].color = (0.08, 0.0, 0.0, 1.0)
    pontos[1].position = 1.0
    pontos[1].color = (1.0, 0.035, 0.01, 1.0)
    meio = pontos.new(0.5)
    meio.color = (0.5, 0.0, 0.0, 1.0)
    nos.entrar(rampa.inputs["Fac"], nos.mat("MULTIPLY", densidade, nos.mat("MULTIPLY_ADD", aura, 0.4, 0.6), limitar=True))
    forca = nos.mat("MULTIPLY", intensidade, nos.mat("MULTIPLY_ADD", estouro, 0.5 * EMISSAO_DA_AURA, EMISSAO_DA_AURA))

    volume = nos.no("ShaderNodeVolumePrincipled")
    volume.inputs["Color"].default_value = (0.0, 0.0, 0.0, 1.0)
    volume.inputs["Absorption Color"].default_value = (0.0, 0.0, 0.0, 1.0)
    nos.entrar(volume.inputs["Density"], nos.mat("MULTIPLY", densidade, nos.mat("MULTIPLY", intensidade, DENSIDADE_DA_AURA)))
    nos.entrar(volume.inputs["Emission Strength"], nos.mat("MULTIPLY", densidade, forca))
    nos.entrar(volume.inputs["Emission Color"], rampa.outputs["Color"])
    saida = nos.no("ShaderNodeOutputMaterial")
    arvore.links.new(volume.outputs[0], saida.inputs["Volume"])
    malha.materials.append(material)

    luz_aura = luz("luz_aura", "POINT", 0.0, COR_DA_LUZ_DA_AURA, centro + Vector((0.0, 0.0, 0.18)), raio=0.12)
    recorte_vermelho = luz(
        "recorte_vermelho", "AREA", 0.0, COR_DA_LUZ_DA_AURA,
        no_azimute(centro, **RECORTE_VERMELHO), alvo=centro, tamanho=0.3,
    )
    return {
        "dominio": dominio,
        "aura": no_aura.outputs[0],
        "estouro": no_estouro.outputs[0],
        "tempo": no_tempo.outputs[0],
        "cam_x": no_cam_x.outputs[0],
        "cam_y": no_cam_y.outputs[0],
        "centro": centro.copy(),
        "luz_aura": luz_aura,
        "recorte_vermelho": recorte_vermelho,
    }


def configurar_render(cena, escala, amostras):
    try:
        cena.render.engine = "BLENDER_EEVEE"
    except TypeError:
        cena.render.engine = "BLENDER_EEVEE_NEXT"
    cena.render.resolution_x = 1920
    cena.render.resolution_y = 1080
    cena.render.resolution_percentage = escala
    cena.render.film_transparent = False
    cena.render.image_settings.file_format = "PNG"
    cena.render.image_settings.color_mode = "RGB"
    cena.render.image_settings.color_depth = "8"
    eevee = cena.eevee
    eevee.taa_render_samples = amostras
    eevee.use_shadows = True
    eevee.use_raytracing = False
    eevee.volumetric_tile_size = "2"
    eevee.volumetric_samples = 96
    eevee.volumetric_start = 0.2
    eevee.volumetric_end = 6.0
    eevee.use_volumetric_shadows = False
    try:
        cena.view_settings.view_transform = "Standard"
    except TypeError:
        print("AVISO: view transform Standard indisponível:", cena.view_settings.view_transform)
    cena.view_settings.look = "None"
    cena.view_settings.exposure = 0.0
    cena.view_settings.gamma = 1.0

    arvore = bpy.data.node_groups.new("composicao", "CompositorNodeTree")
    arvore.interface.new_socket(name="Image", in_out="OUTPUT", socket_type="NodeSocketColor")
    camadas = arvore.nodes.new("CompositorNodeRLayers")
    brilho = arvore.nodes.new("CompositorNodeGlare")
    for tipo in ("Bloom", "Fog Glow"):
        try:
            brilho.inputs["Type"].default_value = tipo
            break
        except TypeError:
            continue
    try:
        brilho.inputs["Quality"].default_value = "High"
    except TypeError:
        pass
    # bloom contido: limiar alto para só olho, chama e fio de borda vazarem; tamanho pequeno para não acinzentar o preto
    brilho.inputs["Threshold"].default_value = 0.8
    brilho.inputs["Strength"].default_value = 0.5
    brilho.inputs["Size"].default_value = 0.4
    saida = arvore.nodes.new("NodeGroupOutput")
    arvore.links.new(camadas.outputs["Image"], brilho.inputs["Image"])
    arvore.links.new(brilho.outputs["Image"], saida.inputs[0])
    cena.compositing_node_group = arvore
    try:
        cena.render.use_compositing = True
    except AttributeError:
        pass


def criar_camera(cena):
    dados = bpy.data.cameras.new("camera")
    dados.lens = LENTE_MM
    dados.sensor_width = 36.0
    dados.clip_start = 0.05
    dados.clip_end = 50.0
    camera = bpy.data.objects.new("camera", dados)
    cena.collection.objects.link(camera)
    cena.camera = camera
    return camera


def posicionar_camera(camera, nome):
    c = CAMERAS[nome]
    alvo = Vector(c["alvo"])
    az = math.radians(c["azimute"])
    el = math.radians(c["elevacao"])
    camera.location = alvo + c["distancia"] * Vector((math.sin(az) * math.cos(el), math.cos(az) * math.cos(el), math.sin(el)))
    frente = (alvo - camera.location).normalized()
    direita = frente.cross(Vector((0, 0, 1))).normalized()
    apontar(camera, alvo - direita * c["desvio"])


# ================================================================ pose
def guardar_pose(armadura):
    return {p.name: (p.rotation_mode, p.rotation_quaternion.copy(), p.rotation_euler.copy()) for p in armadura.pose.bones}


def restaurar_pose(armadura, guardada):
    for nome, (modo, quat, euler) in guardada.items():
        osso = armadura.pose.bones[nome]
        osso.rotation_mode = modo
        osso.rotation_quaternion = quat
        osso.rotation_euler = euler
    bpy.context.view_layer.update()


def girar_cabeca(armadura, giro_graus, inclinacao_graus):
    """Giro em torno do Z do MUNDO (positivo = vira para a esquerda dele, o lado +X), repartido de baixo para cima.

    Para cada osso, a rotação-alvo no espaço da armadura é R_acumulada @ R_repouso; o delta vai para a base do osso.
    """
    bpy.context.view_layer.update()
    mundo = armadura.matrix_world.to_3x3().normalized()
    para_armadura = mundo.inverted()
    eixo_z = (para_armadura @ Vector((0, 0, 1))).normalized()
    eixo_x = (para_armadura @ Vector((1, 0, 0))).normalized()
    repouso = {nome: armadura.pose.bones[nome].matrix.to_3x3().normalized().to_quaternion() for nome, _ in REPARTICAO_DO_GIRO}
    inclinacao_por_osso = dict(REPARTICAO_DA_INCLINACAO)
    giro_acum = 0.0
    incl_acum = 0.0
    for nome, fracao in REPARTICAO_DO_GIRO:
        giro_acum += fracao * giro_graus
        incl_acum += inclinacao_por_osso.get(nome, 0.0) * inclinacao_graus
        alvo = Quaternion(eixo_z, math.radians(giro_acum)) @ Quaternion(eixo_x, math.radians(incl_acum)) @ repouso[nome]
        bpy.context.view_layer.update()
        osso = armadura.pose.bones[nome]
        atual = osso.matrix.to_3x3().normalized().to_quaternion()
        delta = atual.inverted() @ alvo
        osso.rotation_mode = "QUATERNION"
        osso.rotation_quaternion = osso.rotation_quaternion @ delta
    bpy.context.view_layer.update()


def medir_pescoco(armadura, pose_inicial, malhas, giro=75.0):
    """Malha quebrando no pescoço? Estiramento das arestas que pesam em cabeça/pescoço/peito alto, giro 0 contra giro máximo.

    razao = comprimento girado / comprimento em repouso. Rasgo ou dobra feia aparece como razão longe de 1.
    """
    import numpy as np

    grupos = {OSSO_CABECA, OSSO_PESCOCO, "spine.003_04"}
    camada = bpy.context.evaluated_depsgraph_get()

    def posicoes(objeto):
        avaliado = objeto.evaluated_get(camada)
        malha = avaliado.to_mesh()
        pontos = np.empty(len(malha.vertices) * 3, dtype=np.float64)
        malha.vertices.foreach_get("co", pontos)
        avaliado.to_mesh_clear()
        return pontos.reshape(-1, 3)

    alvo = []
    for objeto in malhas:
        indices = {objeto.vertex_groups[g].index for g in grupos if g in objeto.vertex_groups}
        if not indices or objeto.hide_render:
            continue
        pesa = np.zeros(len(objeto.data.vertices), dtype=bool)
        for vertice in objeto.data.vertices:
            pesa[vertice.index] = any(g.group in indices and g.weight > 0.05 for g in vertice.groups)
        arestas = np.empty(len(objeto.data.edges) * 2, dtype=np.int64)
        objeto.data.edges.foreach_get("vertices", arestas)
        arestas = arestas.reshape(-1, 2)
        arestas = arestas[pesa[arestas[:, 0]] | pesa[arestas[:, 1]]]
        if len(arestas):
            alvo.append((objeto, arestas))

    restaurar_pose(armadura, pose_inicial)
    antes = {o.name: posicoes(o) for o, _ in alvo}
    girar_cabeca(armadura, giro, INCLINACAO_PADRAO)
    resultado = {"giro": giro, "por_objeto": {}}
    pior = 1.0
    for objeto, arestas in alvo:
        depois = posicoes(objeto)
        a = antes[objeto.name]
        comprimento_0 = np.linalg.norm(a[arestas[:, 0]] - a[arestas[:, 1]], axis=1)
        comprimento_1 = np.linalg.norm(depois[arestas[:, 0]] - depois[arestas[:, 1]], axis=1)
        validas = comprimento_0 > 1e-5
        razao = comprimento_1[validas] / comprimento_0[validas]
        material = objeto.active_material.name if objeto.active_material else ""
        resultado["por_objeto"][f"{objeto.name}/{material}"] = {
            "arestas": int(validas.sum()),
            "razao_min": round(float(razao.min()), 3),
            "razao_max": round(float(razao.max()), 3),
            "fora_de_0,8_a_1,25": int(((razao < 0.8) | (razao > 1.25)).sum()),
        }
        pior = max(pior, float(razao.max()), 1.0 / max(float(razao.min()), 1e-6))
    resultado["pior_razao"] = round(pior, 3)
    restaurar_pose(armadura, pose_inicial)
    return resultado


# ================================================================ quadro
def caixa_em_pixels(cena, camera, objeto):
    largura = cena.render.resolution_x * cena.render.resolution_percentage / 100.0
    altura = cena.render.resolution_y * cena.render.resolution_percentage / 100.0
    xs, ys, profundidades = [], [], []
    for canto in objeto.bound_box:
        p = world_to_camera_view(cena, camera, objeto.matrix_world @ Vector(canto))
        xs.append(p.x * largura)
        ys.append(p.y * altura)
        profundidades.append(p.z)
    return {
        "x0": min(xs), "x1": max(xs), "y0": min(ys), "y1": max(ys), "origem": "baixo-esquerda",
        "na_frente": min(profundidades) > 0, "visivel": olho_visivel(cena, camera, objeto),
    }


def olho_visivel(cena, camera, objeto):
    """O olho aparece pela fresta? Raio da câmera até 5 pontos ao longo do olho; basta um bater no próprio olho."""
    camada = bpy.context.evaluated_depsgraph_get()
    camera_em = camera.matrix_world.translation
    for u in (-0.8, -0.4, 0.0, 0.4, 0.8):
        ponto = objeto.matrix_world @ Vector((u, 0.0, 0.0))
        origem = camera_em.copy()
        for _ in range(6):
            rumo = ponto - origem
            bateu, onde, _n, _i, atingido, _m = cena.ray_cast(camada, origem, rumo.normalized(), distance=rumo.length + 0.01)
            if bateu and atingido.name == "aura":
                # a caixa do volume da aura é malha: o raio atravessa e segue
                origem = onde + rumo.normalized() * 1e-4
                continue
            if bateu and atingido.name == objeto.name:
                return True
            break
    return False


def aplicar_quadro(q, armadura, pose_inicial, olhos, emissao_olho, luz_olho, aura, camera):
    restaurar_pose(armadura, pose_inicial)
    inclinacao = INCLINACAO_PADRAO * min(1.0, q["giro"] / 75.0)
    girar_cabeca(armadura, q["giro"], inclinacao)
    emissao_olho.inputs["Strength"].default_value = FORCA_DO_OLHO * q["olho"]
    luz_olho.data.energy = LUZ_DO_OLHO_W * q["olho"]
    aura["aura"].default_value = q["aura"]
    aura["estouro"].default_value = q["estouro"]
    aura["tempo"].default_value = q["tempo"]
    relativo = camera.location - aura["centro"]
    aura["cam_x"].default_value = relativo.x
    aura["cam_y"].default_value = relativo.y
    aura["dominio"].hide_render = q["aura"] <= 0.0
    # fraca de propósito: forte, ela lavava o topo do elmo de rosa (2a passada); o vermelho no metal vem do recorte
    aura["luz_aura"].data.energy = 8.0 * q["aura"] + 12.0 * q["estouro"]
    aura["recorte_vermelho"].data.energy = 35.0 * q["aura"] + 40.0 * q["estouro"]
    bpy.context.view_layer.update()


def main():
    modelo, pasta, opcoes = argumentos()
    os.makedirs(pasta, exist_ok=True)
    armadura = limpar_e_importar(modelo, opcoes["penacho"])
    cena = bpy.context.scene
    malhas = [o for o in bpy.data.objects if o.type == "MESH"]
    minimo, maximo = caixa_do_elmo(malhas)
    centro = (minimo + maximo) / 2.0

    mundo_preto(cena)
    escurecer_materiais()
    configurar_render(cena, opcoes["escala"], opcoes["amostras"])
    camera = criar_camera(cena)

    frestas = achar_frestas(centro)
    pose_inicial = guardar_pose(armadura)
    olhos, emissao_olho, luz_olho = criar_olhos(frestas, armadura)
    aura = criar_aura(centro, armadura)
    alvo_recorte = centro + Vector((0.0, 0.0, -0.12))
    for r in RECORTES:
        luz(r["nome"], "AREA", r["watts"], (0.85, 0.9, 1.0),
            no_azimute(alvo_recorte, r["azimute"], r["elevacao"], r["distancia"]),
            alvo=alvo_recorte, tamanho=TAMANHO_DO_RECORTE)

    escolhidos = [q for q in QUADROS if opcoes["quadros"] is None or q["n"] in opcoes["quadros"]]
    caminho_json = os.path.join(pasta, "quadros.json")
    registro = {
        "frestas": frestas, "centro_do_elmo": list(centro), "caixa_do_elmo": [list(minimo), list(maximo)],
        "pescoco": medir_pescoco(armadura, pose_inicial, malhas), "quadros": {},
    }
    print("PESCOCO pior razao", registro["pescoco"]["pior_razao"])
    if os.path.exists(caminho_json):
        with open(caminho_json, encoding="utf-8") as arquivo:
            registro["quadros"] = json.load(arquivo).get("quadros", {})

    for q in escolhidos:
        posicionar_camera(camera, q["camera"])
        aplicar_quadro(q, armadura, pose_inicial, olhos, emissao_olho, luz_olho, aura, camera)
        frente = luz("frente", "AREA", FRENTE_W, (1, 1, 1), camera.location.copy(), alvo=centro, tamanho=1.0, sombra=False)
        bpy.context.view_layer.update()
        arquivo = os.path.join(pasta, f"quadro-{q['n']}.png")
        cena.render.filepath = arquivo
        inicio = time.time()
        bpy.ops.render.render(write_still=True)
        segundos = time.time() - inicio
        bpy.data.objects.remove(frente)
        registro["quadros"][str(q["n"])] = {
            **q,
            "arquivo": os.path.basename(arquivo),
            "olhos_px": [caixa_em_pixels(cena, camera, o) for o in olhos],
            "resolucao": [cena.render.resolution_x * cena.render.resolution_percentage // 100,
                          cena.render.resolution_y * cena.render.resolution_percentage // 100],
            "amostras": opcoes["amostras"],
            "segundos_de_render": round(segundos, 2),
        }
        print(f"QUADRO {q['n']} {segundos:.1f}s {arquivo}")

    with open(caminho_json, "w", encoding="utf-8") as arquivo:
        json.dump(registro, arquivo, ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main()
