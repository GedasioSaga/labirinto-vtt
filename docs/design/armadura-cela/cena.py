"""C1: cela escura com a armadura sentada e os 5 quadros parados (um por plano).

Uso (sem janela):
    blender --background --factory-startup --python cena.py -- <modelo.glb> <pasta-de-saida>
        [--quadros 1,2,3,4,5] [--escala 100] [--amostras 64]

Monta a cena do zero a cada execução (o .glb entra só pelo importador glTF, via inspecionar.py):
 - armadura reescalada para 1,42 m sentada, pés no chão, Object_10 (cubo que sobrou) escondido;
 - cela de pedra úmida (tijolo procedural), chão de laje com poças, teto, banco de pedra contra a parede do fundo,
   parede da frente de barras de ferro com porta, corredor escuro do lado de fora;
 - correntes da parede até os pulsos (caminho escolhido por colisão com a malha), algemas;
 - janela alta gradeada: spot frio de lua do lado de fora (a grade faz o gobo), ar com volume e poeira;
 - névoa baixa no chão (volume com ruído), cor ligada a p_aura (cinza-escuro em 0, azul em 1);
 - chama azul nos olhos: volume de emissão por órbita (ruído 4D subindo, máscara em cone), núcleo e luz no visor,
   força ligada a p_chama (0 = apagado, 0,08 = faísca, 1 = chama forte); elmo acende de leve (<= 15% da chama);
 - EEVEE, view transform Standard, Bloom no compositor.

Grava na pasta: quadro-N.png e quadros.json (parâmetros, região dos olhos por raio, folga com o banco, tempos).
Parâmetros que a C2 anima: p_chama, p_aura, p_tempo (nós Value nos materiais 'chama', 'nevoa', 'elmo') e as
energias das luzes 'luz_olho_*', aplicados em aplicar_quadro().
"""
import json
import math
import os
import random
import sys
import time

import bmesh
import bpy
import numpy as np
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Matrix, Vector, noise
from mathutils.bvhtree import BVHTree

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import itertools

from inspecionar import (
    OBJETO_ELMO,
    achar_olhos,
    achar_pulsos,
    caixa_do_mundo,
    folga_com_o_banco,
    importar_normalizado,
    medir_assento,
    pontos_do_mundo,
)

# ---------------------------------------------------------------- cela (metros; armadura em x = 0, frente para -Y)
FOLGA_DAS_COSTAS = 0.03        # da costa da armadura até a parede do fundo
PENETRACAO_NO_BANCO = 0.004    # o ponto mais baixo do corpo afunda isso no banco (contato, não flutua)
X_CELA = 1.5
Y_GRADE = -2.0
Y_CORREDOR = -4.4
Z_TETO = 2.6
ESPESSURA = 0.3
X_BANCO = 1.1
JANELA = {"x": 0.80, "largura": 0.32, "z0": 1.70, "z1": 2.30}
# onde o feixe toca o chão. A 51 graus a parede de 30 cm fechava a janela (1a passada): a ~42 graus sobra ~0,3 m
# ao lado da armadura (x ~ 0,9): em x 0,15 o feixe e a poeira caíam na frente dela no P3 (3a passada)
ALVO_DA_LUA = Vector((0.95, -1.40, 0.0))
PORTA = (0.25, 1.03)                       # x das ombreiras da porta na grade

# ---------------------------------------------------------------- luz
COR_DA_LUA = (0.55, 0.68, 1.0)
LUA_W = 260.0
LUA_NO_VOLUME = 3.0            # o feixe aparece no ar mais que no chão
RAIO_DO_FEIXE = 0.17           # m em volta do eixo da janela: onde a poeira brilha
BRILHO_DA_POEIRA = 0.6           # 2,0 virava confete (3a passada)
COR_FRIA = (0.62, 0.74, 1.0)
# Recortes ligados SÓ à armadura (light linking): a armadura está a 3 cm da parede e, sem o vínculo, a luz de
# recorte acendia a parede e não a borda (1a passada). De trás e dos lados, rasantes: brilho só na borda.
RECORTES = (
    {"nome": "recorte_alto", "posicao": (0.05, 0.30, 2.5), "alvo": (0.0, 0.05, 1.25), "watts": 6.0, "tamanho": 0.5},
    {"nome": "recorte_esq", "posicao": (-1.25, 0.33, 1.6), "alvo": (0.0, 0.1, 0.95), "watts": 9.0, "tamanho": 0.4},
    {"nome": "recorte_dir", "posicao": (1.25, 0.33, 1.3), "alvo": (0.0, 0.1, 0.85), "watts": 6.0, "tamanho": 0.4},
)
# rasante do corredor ligada SÓ à grade: sem ela as barras somem no preto (P1 e P2 da 2a passada)
CORREDOR = {"posicao": (-4.6, -3.0, 2.1), "alvo": (0.0, -2.0, 1.1), "watts": 40.0}
# rebate do feixe na parede do fundo, ligado SÓ às paredes: a armadura e as barras do P2 viram silhueta contra ele
REBATE = {"posicao": (0.3, -0.9, 2.3), "alvo": (0.0, 0.40, 1.15), "watts": 9.0, "tamanho": 1.5}  # 12 W: luma 0,0585 no início do P2

# ---------------------------------------------------------------- olhos e chama
COR_NUCLEO = (0.02, 0.16, 1.0)
FORCA_NUCLEO = 3.4             # verde do núcleo <= ~0,55 no PNG: azul forte, nunca branco
# núcleo = brasa achatada no fundo da órbita, com a borda sumindo (facing): esfera chapada parecia adesivo
COR_CHAMA_MIOLO = (0.012, 0.045, 0.38)    # marinho
COR_CHAMA_BORDA = (0.10, 0.40, 1.0)       # borda mais clara, para ler no escuro
FORCA_CHAMA = 100.0            # emissão do volume (por metro) em p_chama = 1; com 120 a chama saturava em azul-claro
ESPESSURA_TIPICA = 0.025       # m: brilho da chama ~ FORCA x espessura (para comparar com o elmo)
FRACAO_ELMO = 0.12             # elmo <= 15% da chama
COR_ELMO = (0.04, 0.2, 1.0)
ALTURA_DA_CHAMA = (0.010, 0.09)    # 0,13 saía pelo topo do P5 (C1)
RAIO_DA_CHAMA = (0.004, 0.015)
ACHATAR_DA_CHAMA = 0.6       # profundidade / largura da língua
SUBIDA_M_POR_S = 0.25
LUZ_BRASA_W = 0.025            # C2b: a brasa respirando é só esta luz, macia, no fundo da órbita (sem núcleo).
                               # Com 0,3 W o pixel mais claro da órbita ia a 0,94; o limite é 0,35
LUZ_OLHO_W = 0.5               # por olho, DENTRO da órbita (entre os olhos ela contornava o nariz de azul)
COR_LUZ_OLHO = (0.12, 0.3, 1.0)

# ---------------------------------------------------------------- névoa e ar
NEVOA_ALTURA = 0.5
NEVOA_DENSIDADE = 1.6
NEVOA_COR_0 = (0.42, 0.44, 0.47)
NEVOA_COR_1 = (0.22, 0.42, 1.0)
NEVOA_EMISSAO = 0.30
# C2b: com aura 0 a névoa já é azul-escuro fraca (35% do caminho do cinza ao azul, 60% da densidade, emissão de
# base): ela tem de aparecer rastejando no chão do P1. Antes só se via no P3, que saiu
NEVOA_COR_BASE = 0.35
NEVOA_DENSIDADE_BASE = 0.6
NEVOA_EMISSAO_BASE = 0.06
NEVOA_COR_EMISSAO = (0.02, 0.08, 0.55)
AR_DENSIDADE = 0.05
AR_ANISOTROPIA = 0.55

# ---------------------------------------------------------------- armadura
ESCURECER = 0.5
METALICO = 0.85
RUGOSIDADE = 0.4

# ---------------------------------------------------------------- câmeras e quadros
# alvo/posicao: vetor no mundo, ou {"olhos": [rumo], "dist": m} relativo ao meio dos olhos.
# vol = (início, fim) do volume do EEVEE: apertado em volta do assunto para a chama pequena ter resolução.
CAMERAS = {
    "P1": {"posicao": (-0.45, -4.05, 1.40), "alvo": (0.05, 0.0, 0.85), "lente": 32.0, "fstop": None, "vol": (0.3, 5.2),
           "dolly": 0.45},
    # entre as barras de x -0,03 e 0,11, a 0,4-0,22 m da grade: as duas cruzam o quadro a 1/4 e 3/4 da largura,
    # desfocadas (f/2,8), na frente da parede acesa pelo rebate ao lado da armadura, e escorregam para a borda com o
    # dolly. A 0,75 m elas caíam sobre o corpo escuro e sumiam (rascunho C2); a 0,3 m (C1) só cabia uma
    "P2": {"posicao": (0.04, -2.40, 1.22), "alvo": "olhos", "lente": 50.0, "fstop": 2.8, "vol": (0.1, 3.0),
           "dolly": 0.18},
    "P3": {"posicao": (0.50, -1.85, 1.00), "alvo": (0.0, 0.05, 0.66), "lente": 21.0, "fstop": None, "vol": (0.3, 3.0),
           "dolly": 0.25},
    # P4/P5 de frente para o rosto curvado (normal da face: 30 graus para baixo) e mirando um pouco acima dos olhos:
    # a crista fica escorçada atrás da chama. Diafragma fechado (f/8, f/11) para a chama não virar névoa; volume com
    # ladrilho de 1 px
    "P4": {"posicao": {"rumo": (0.15, -0.866, -0.5), "dist": 0.66}, "alvo": "olhos", "desvio": (0.0, 0.0, 0.03),
           "lente": 50.0, "fstop": 8.0, "vol": (0.15, 1.4), "dolly": 0.10, "ladrilho": "1"},
    "P5": {"posicao": {"rumo": (0.04, -0.866, -0.5), "dist": 0.46}, "alvo": "olhos", "desvio": (0.0, 0.0, 0.035),
           "lente": 50.0, "fstop": 11.0, "vol": (0.1, 1.0), "dolly": 0.08, "ladrilho": "1"},
}
# multiplicador da energia de cada luz por plano (muda só no corte). Nos closes o recorte de lado acendia as pontas da
# ombreira de branco (C1) e o de cima acendia a crista; no P2 a rasante do corredor tirava a silhueta das barras
LUZES_POR_PLANO = {
    # o rebate na parede só existe para as barras do P2: nos outros planos ele tirava a escuridão da C1 (luma do P1
    # de 0,01 para 0,035)
    "P1": {"rebate": 0.0}, "P2": {"corredor": 0.3}, "P3": {"rebate": 0.25},
    "P4": {"recorte_esq": 0.2, "recorte_dir": 0.2, "recorte_alto": 0.15, "rebate": 0.0},
    "P5": {"recorte_esq": 0.2, "recorte_dir": 0.2, "recorte_alto": 0.15, "rebate": 0.0},
}
# avanco = fração do dolly do plano já andada
QUADROS = [
    {"n": 1, "plano": "P1", "rotulo": "corredor", "chama": 0.0, "aura": 0.0, "tempo": 3.0, "avanco": 0.5},
    {"n": 2, "plano": "P2", "rotulo": "nas barras", "chama": 0.08, "aura": 0.0, "tempo": 9.5, "avanco": 0.7},
    {"n": 3, "plano": "P3", "rotulo": "plano medio", "chama": 0.3, "aura": 0.3, "tempo": 13.0, "avanco": 0.5},
    {"n": 4, "plano": "P4", "rotulo": "close no elmo", "chama": 0.65, "aura": 0.7, "tempo": 16.5, "avanco": 0.5},
    {"n": 5, "plano": "P5", "rotulo": "olhos", "chama": 0.95, "aura": 1.0, "tempo": 19.0, "avanco": 0.8},
]
ATRAVESSAR = {"ar", "nevoa", "chama_0", "chama_1", "orbita_0", "orbita_1", "poeira", "ceu"}  # o raio da medida passa


def argumentos():
    resto = sys.argv[sys.argv.index("--") + 1:]
    opcoes = {"quadros": None, "escala": 100, "amostras": 64}
    posicionais = []
    i = 0
    while i < len(resto):
        if resto[i] == "--quadros":
            opcoes["quadros"] = [int(x) for x in resto[i + 1].split(",")]
            i += 2
        elif resto[i] in ("--escala", "--amostras"):
            opcoes[resto[i][2:]] = int(resto[i + 1])
            i += 2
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
        return no.outputs[0]

    def cor(self, fator, a, b, tipo="MIX"):
        no = self.no("ShaderNodeMix", data_type="RGBA", blend_type=tipo)
        self.entrar(no.inputs[0], fator)
        self.entrar(next(s for s in no.inputs if s.identifier == "A_Color"), a if not isinstance(a, tuple) else (*a, 1.0))
        self.entrar(next(s for s in no.inputs if s.identifier == "B_Color"), b if not isinstance(b, tuple) else (*b, 1.0))
        return next(s for s in no.outputs if s.identifier == "Result_Color")

    def ruido(self, vetor, escala, detalhe=3.0, aspereza=0.6, distorcao=0.0, w=None):
        no = self.no("ShaderNodeTexNoise", noise_dimensions="4D" if w is not None else "3D")
        self.entrar(no.inputs["Vector"], vetor)
        if w is not None:
            self.entrar(no.inputs["W"], w)
        no.inputs["Scale"].default_value = escala
        no.inputs["Detail"].default_value = detalhe
        no.inputs["Roughness"].default_value = aspereza
        no.inputs["Distortion"].default_value = distorcao
        return no.outputs["Fac"]


def material_novo(nome):
    material = bpy.data.materials.new(nome)
    arvore = material.node_tree
    for no in list(arvore.nodes):
        arvore.nodes.remove(no)
    return material, Nos(arvore)


def saida_de_superficie(nos, shader):
    saida = nos.no("ShaderNodeOutputMaterial")
    nos.arvore.links.new(shader, saida.inputs["Surface"])


def saida_de_volume(nos, shader):
    saida = nos.no("ShaderNodeOutputMaterial")
    nos.arvore.links.new(shader, saida.inputs["Volume"])


# ================================================================ materiais
def material_pedra(nome, bloco_largura, bloco_altura, deslocamento, base, umidade, rejunte=0.012):
    """Pedra em bloco (Brick Texture em metros, UV = mundo projetado), grão, manchas úmidas mais escuras e lisas."""
    material, nos = material_novo(nome)
    uv = nos.no("ShaderNodeTexCoord").outputs["UV"]
    tijolo = nos.no("ShaderNodeTexBrick", offset=deslocamento)
    nos.entrar(tijolo.inputs["Vector"], uv)
    tijolo.inputs["Scale"].default_value = 1.0
    tijolo.inputs["Brick Width"].default_value = bloco_largura
    tijolo.inputs["Row Height"].default_value = bloco_altura
    tijolo.inputs["Mortar Size"].default_value = rejunte
    tijolo.inputs["Mortar Smooth"].default_value = 0.4
    tijolo.inputs["Bias"].default_value = 0.0
    tijolo.inputs["Color1"].default_value = (base[0], base[1], base[2], 1.0)
    tijolo.inputs["Color2"].default_value = (base[0] * 1.6, base[1] * 1.6, base[2] * 1.55, 1.0)
    tijolo.inputs["Mortar"].default_value = (base[0] * 0.3, base[1] * 0.3, base[2] * 0.3, 1.0)
    grao = nos.ruido(uv, 9.0, detalhe=8.0, aspereza=0.65)
    mancha = nos.ruido(uv, 1.3, detalhe=3.0)
    molhado = nos.mat("MULTIPLY", nos.suave(0.50, 0.60, mancha), umidade)
    clareia = nos.mat("MULTIPLY", nos.mat("MULTIPLY_ADD", grao, 0.9, 0.55), nos.mat("MULTIPLY_ADD", molhado, -0.45, 1.0))
    cinza = nos.juntar(clareia, clareia, clareia)
    cor = nos.cor(1.0, tijolo.outputs["Color"], cinza, "MULTIPLY")
    rugosidade = nos.mat("MULTIPLY_ADD", molhado, -0.68, 0.86)
    altura = nos.mat("ADD", nos.mat("SUBTRACT", 1.0, tijolo.outputs["Fac"]), nos.mat("MULTIPLY", grao, 0.25))
    relevo = nos.no("ShaderNodeBump")
    relevo.inputs["Strength"].default_value = 0.5
    relevo.inputs["Distance"].default_value = 0.01
    nos.entrar(relevo.inputs["Height"], altura)
    bsdf = nos.no("ShaderNodeBsdfPrincipled")
    nos.entrar(bsdf.inputs["Base Color"], cor)
    nos.entrar(bsdf.inputs["Roughness"], rugosidade)
    nos.entrar(bsdf.inputs["Normal"], relevo.outputs["Normal"])
    saida_de_superficie(nos, bsdf.outputs[0])
    return material


def material_ferro(nome):
    material, nos = material_novo(nome)
    posicao = nos.no("ShaderNodeNewGeometry").outputs["Position"]
    ferrugem = nos.suave(0.55, 0.68, nos.ruido(posicao, 6.0, detalhe=6.0))
    bsdf = nos.no("ShaderNodeBsdfPrincipled")
    nos.entrar(bsdf.inputs["Base Color"], nos.cor(ferrugem, (0.05, 0.047, 0.045), (0.06, 0.024, 0.01)))
    nos.entrar(bsdf.inputs["Metallic"], nos.mat("MULTIPLY_ADD", ferrugem, -0.9, 1.0))
    nos.entrar(bsdf.inputs["Roughness"], nos.mat("MULTIPLY_ADD", ferrugem, 0.45, 0.42))
    saida_de_superficie(nos, bsdf.outputs[0])
    return material


def material_simples(nome, cor, rugosidade=0.9, emissao=None, forca=0.0):
    material, nos = material_novo(nome)
    bsdf = nos.no("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = (*cor, 1.0)
    bsdf.inputs["Roughness"].default_value = rugosidade
    if emissao is not None:
        bsdf.inputs["Emission Color"].default_value = (*emissao, 1.0)
        bsdf.inputs["Emission Strength"].default_value = forca
    saida_de_superficie(nos, bsdf.outputs[0])
    return material, bsdf


def escurecer_armadura():
    """Metal escuro: textura de cor x ESCURECER, metálico, rugosidade baixa (o reflexo frio vem na borda)."""
    for material in bpy.data.materials:
        arvore = material.node_tree
        if arvore is None:
            continue
        principled = next((n for n in arvore.nodes if n.type == "BSDF_PRINCIPLED"), None)
        if principled is None or not principled.inputs["Base Color"].is_linked:
            continue
        nos = Nos(arvore)
        base = principled.inputs["Base Color"]
        origem = base.links[0].from_socket
        arvore.links.new(nos.cor(1.0, origem, (ESCURECER, ESCURECER, ESCURECER), "MULTIPLY"), base)
        principled.inputs["Metallic"].default_value = METALICO
        principled.inputs["Roughness"].default_value = RUGOSIDADE


def brilho_do_elmo(elmo, bocas):
    """Emissão no elmo mascarada por cavidade (AO) e perto dos olhos; força = FRACAO_ELMO do brilho da chama."""
    material = elmo.material_slots[0].material
    arvore = material.node_tree
    nos = Nos(arvore)
    principled = next(n for n in arvore.nodes if n.type == "BSDF_PRINCIPLED")
    chama = nos.valor("p_chama", 0.0)
    oclusao = nos.no("ShaderNodeAmbientOcclusion", only_local=True)
    oclusao.inputs["Distance"].default_value = 0.03
    cavidade = nos.mat("SUBTRACT", 1.0, oclusao.outputs["AO"])
    posicao = nos.no("ShaderNodeNewGeometry").outputs["Position"]
    distancias = []
    for boca in bocas:
        ate_a_orbita = nos.no("ShaderNodeVectorMath", operation="SUBTRACT")
        nos.entrar(ate_a_orbita.inputs[0], posicao)
        ate_a_orbita.inputs[1].default_value = boca
        distancias.append(nos.comprimento(ate_a_orbita.outputs[0]))
    # só em volta de cada órbita: com o meio dos olhos, o buraco do nariz acendia (1a passada)
    perto = nos.suave(0.045, 0.012, nos.mat("MINIMUM", distancias[0], distancias[1]))
    mascara = nos.mat("MULTIPLY", nos.mat("MULTIPLY_ADD", cavidade, 0.7, 0.3), perto)
    forca = nos.mat("MULTIPLY", nos.mat("POWER", chama, 0.6), FRACAO_ELMO * FORCA_CHAMA * ESPESSURA_TIPICA)
    principled.inputs["Emission Color"].default_value = (*COR_ELMO, 1.0)
    nos.entrar(principled.inputs["Emission Strength"], nos.mat("MULTIPLY", mascara, forca))
    return chama


# ================================================================ geometria
def objeto_de(nome, bm, material, uv_do_mundo=False):
    if uv_do_mundo:
        camada = bm.loops.layers.uv.new("UVMap")
        bm.normal_update()
        for face in bm.faces:
            eixo = max(range(3), key=lambda i: abs(face.normal[i]))
            for loop in face.loops:
                c = loop.vert.co
                loop[camada].uv = (c.y, c.z) if eixo == 0 else (c.x, c.z) if eixo == 1 else (c.x, c.y)
    malha = bpy.data.meshes.new(nome)
    bm.to_mesh(malha)
    bm.free()
    if material is not None:
        malha.materials.append(material)
    objeto = bpy.data.objects.new(nome, malha)
    bpy.context.scene.collection.objects.link(objeto)
    return objeto


def bloco(bm, minimo, maximo):
    centro = (Vector(minimo) + Vector(maximo)) / 2.0
    tamanho = Vector(maximo) - Vector(minimo)
    bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Translation(centro) @ Matrix.Diagonal((*tamanho, 1.0)))


def caixas(nome, lista, material):
    bm = bmesh.new()
    for minimo, maximo in lista:
        bloco(bm, minimo, maximo)
    return objeto_de(nome, bm, material, uv_do_mundo=True)


def barra(bm, base, altura, raio, eixo="Z"):
    giro = {"Z": Matrix.Identity(4), "X": Matrix.Rotation(math.pi / 2, 4, "Y")}[eixo]
    centro = Vector(base) + (Vector((0, 0, altura / 2)) if eixo == "Z" else Vector((altura / 2, 0, 0)))
    bmesh.ops.create_cone(bm, cap_ends=True, segments=12, radius1=raio, radius2=raio, depth=altura,
                          matrix=Matrix.Translation(centro) @ giro)


def anel(bm, matriz, a, b, r, segmentos=14, segmentos_do_tubo=6):
    """Elo/argola: tubo de raio r em volta de uma elipse (a, b) no plano XY local."""
    grade = []
    for i in range(segmentos):
        t = 2 * math.pi * i / segmentos
        centro = Vector((a * math.cos(t), b * math.sin(t), 0.0))
        fora = Vector((b * math.cos(t), a * math.sin(t), 0.0)).normalized()
        grade.append([bm.verts.new(matriz @ (centro + fora * (r * math.cos(2 * math.pi * j / segmentos_do_tubo))
                                            + Vector((0, 0, r * math.sin(2 * math.pi * j / segmentos_do_tubo)))))
                      for j in range(segmentos_do_tubo)])
    for i in range(segmentos):
        for j in range(segmentos_do_tubo):
            proximo_i, proximo_j = (i + 1) % segmentos, (j + 1) % segmentos_do_tubo
            bm.faces.new((grade[i][j], grade[proximo_i][j], grade[proximo_i][proximo_j], grade[i][proximo_j]))


def base_de(x, z, posicao):
    """Matriz com eixo X = x, eixo Z = z (ortogonalizado), origem em posicao."""
    x = Vector(x).normalized()
    z = (Vector(z) - x * Vector(z).dot(x)).normalized()
    y = z.cross(x)
    return Matrix(((x.x, y.x, z.x, posicao[0]), (x.y, y.y, z.y, posicao[1]), (x.z, y.z, z.z, posicao[2]), (0, 0, 0, 1)))


def montar_cela(y_parede, assento, materiais):
    pedra, laje, ferro = materiais["pedra"], materiais["laje"], materiais["ferro"]
    fundo = y_parede + ESPESSURA
    j = JANELA
    x0, x1 = j["x"] - j["largura"] / 2, j["x"] + j["largura"] / 2
    paredes = [
        # fundo, com a janela
        ((-X_CELA - ESPESSURA, y_parede, 0.0), (X_CELA + ESPESSURA, fundo, j["z0"])),
        ((-X_CELA - ESPESSURA, y_parede, j["z1"]), (X_CELA + ESPESSURA, fundo, Z_TETO + ESPESSURA)),
        ((-X_CELA - ESPESSURA, y_parede, j["z0"]), (x0, fundo, j["z1"])),
        ((x1, y_parede, j["z0"]), (X_CELA + ESPESSURA, fundo, j["z1"])),
        # lados da cela
        ((-X_CELA - ESPESSURA, Y_GRADE, 0.0), (-X_CELA, y_parede, Z_TETO)),
        ((X_CELA, Y_GRADE, 0.0), (X_CELA + ESPESSURA, y_parede, Z_TETO)),
        # parede do corredor dos dois lados da grade, verga em cima da grade
        ((-5.0, Y_GRADE - 0.15, 0.0), (-X_CELA, Y_GRADE + 0.15, Z_TETO)),
        ((X_CELA, Y_GRADE - 0.15, 0.0), (5.0, Y_GRADE + 0.15, Z_TETO)),
        ((-X_CELA, Y_GRADE - 0.12, 2.3), (X_CELA, Y_GRADE + 0.12, Z_TETO)),
        # fundo e pontas do corredor
        ((-5.0, Y_CORREDOR - ESPESSURA, 0.0), (5.0, Y_CORREDOR, Z_TETO)),
        ((-5.0 - ESPESSURA, Y_CORREDOR, 0.0), (-5.0, Y_GRADE, Z_TETO)),
        ((5.0, Y_CORREDOR, 0.0), (5.0 + ESPESSURA, Y_GRADE, Z_TETO)),
        # teto
        ((-5.0, Y_CORREDOR - ESPESSURA, Z_TETO), (5.0, fundo, Z_TETO + ESPESSURA)),
    ]
    caixas("paredes", paredes, pedra)
    caixas("chao", [((-5.0, Y_CORREDOR - ESPESSURA, -0.2), (5.0, fundo, 0.0))], laje)
    topo = assento["z_contato"] + PENETRACAO_NO_BANCO
    banco = montar_banco(assento["y_frente_do_banco"], y_parede, topo, materiais["banco"])

    # grade: barras redondas, faixas chatas, porta com ombreiras, dobradiças e fechadura
    bm = bmesh.new()
    xs = np.arange(-X_CELA + 0.07, X_CELA - 0.05, 0.14)
    for x in xs:
        barra(bm, (float(x), Y_GRADE, 0.0), 2.32, 0.016)
    for z in (0.08, 1.05, 2.2):
        bloco(bm, (-X_CELA, Y_GRADE - 0.012, z - 0.025), (X_CELA, Y_GRADE + 0.012, z + 0.025))
    for x in PORTA:
        bloco(bm, (x - 0.025, Y_GRADE - 0.03, 0.02), (x + 0.025, Y_GRADE - 0.005, 2.12))
    for z in (0.14, 1.0, 2.05):
        bloco(bm, (PORTA[0], Y_GRADE - 0.03, z - 0.022), (PORTA[1], Y_GRADE - 0.012, z + 0.022))
    for z in (0.45, 1.75):
        barra(bm, (PORTA[1] + 0.03, Y_GRADE - 0.03, z), 0.12, 0.018)
    bloco(bm, (PORTA[0] - 0.07, Y_GRADE - 0.075, 0.92), (PORTA[0] + 0.06, Y_GRADE - 0.03, 1.10))
    # janela: três barras no meio da parede
    for dx in (-0.08, 0.0, 0.08):
        barra(bm, (j["x"] + dx, y_parede + ESPESSURA / 2, j["z0"]), j["z1"] - j["z0"], 0.011)
    objeto_de("grade", bm, ferro)
    return banco, topo


def material_banco():
    """Pedra do banco: cada pedra com seu tom (célula de Voronoi do tamanho de um bloco), grão e manchas, encardida
    nas frestas (AO) e perto do chão, topo gasto e mais escuro, áspera."""
    material, nos = material_novo("banco")
    geometria = nos.no("ShaderNodeNewGeometry")
    posicao = geometria.outputs["Position"]
    _nx, _ny, nz = nos.separar(geometria.outputs["Normal"])
    _px, _py, pz = nos.separar(posicao)
    pedras = nos.no("ShaderNodeTexVoronoi")
    nos.entrar(pedras.inputs["Vector"], posicao)
    pedras.inputs["Scale"].default_value = 2.2
    tom, _g, _b = nos.separar(pedras.outputs["Color"])
    celulas = nos.no("ShaderNodeTexVoronoi")
    nos.entrar(celulas.inputs["Vector"], posicao)
    celulas.inputs["Scale"].default_value = 9.0
    grao = nos.ruido(posicao, 26.0, detalhe=8.0, aspereza=0.7)
    mancha = nos.ruido(posicao, 3.0, detalhe=4.0)
    oclusao = nos.no("ShaderNodeAmbientOcclusion", only_local=True)
    oclusao.inputs["Distance"].default_value = 0.12
    topo = nos.suave(0.6, 0.9, nz)
    claro = nos.mat("MULTIPLY", nos.mat("MULTIPLY_ADD", grao, 1.2, 0.3), nos.mat("MULTIPLY_ADD", mancha, 1.0, 0.4))
    claro = nos.mat("MULTIPLY", claro, nos.mat("MULTIPLY_ADD", tom, 1.0, 0.45))
    claro = nos.mat("MULTIPLY", claro, nos.mat("POWER", oclusao.outputs["AO"], 1.6))
    claro = nos.mat("MULTIPLY", claro, nos.mat("MULTIPLY_ADD", nos.suave(0.0, 0.25, pz), 0.5, 0.5))
    claro = nos.mat("MULTIPLY", claro, nos.mat("MULTIPLY_ADD", topo, -0.7, 1.0))
    cor = nos.cor(1.0, nos.juntar(claro, claro, claro), (0.032, 0.03, 0.027), "MULTIPLY")
    relevo = nos.no("ShaderNodeBump")
    relevo.inputs["Strength"].default_value = 1.0
    relevo.inputs["Distance"].default_value = 0.035
    nos.entrar(relevo.inputs["Height"], nos.mat("MULTIPLY_ADD", celulas.outputs["Distance"], 0.6, nos.mat("MULTIPLY", grao, 0.5)))
    bsdf = nos.no("ShaderNodeBsdfPrincipled")
    nos.entrar(bsdf.inputs["Base Color"], cor)
    nos.entrar(bsdf.inputs["Roughness"], nos.mat("MULTIPLY_ADD", topo, -0.12, 0.95))
    nos.entrar(bsdf.inputs["Normal"], relevo.outputs["Normal"])
    saida_de_superficie(nos, bsdf.outputs[0])
    return material


def pedra_irregular(bm, minimo, maximo, aleatorio, manter_topo, chanfro=0.014):
    """Bloco talhado: quina chanfrada, faces subdivididas e cada vértice deslocado por um ruído suave de ~1 cm (a
    borda ondula como pedra lascada) mais 2 mm soltos. Com 4 mm só nos cantos ele ainda lia como caixa (C2, fixos).
    manter_topo: a face de cima fica no z exato (é onde a armadura senta; a folga é medida contra ela)."""
    peca = bmesh.new()
    bloco(peca, minimo, maximo)
    bmesh.ops.bevel(peca, geom=peca.edges[:], offset=chanfro, segments=2, profile=0.5, affect="EDGES", clamp_overlap=True)
    bmesh.ops.subdivide_edges(peca, edges=peca.edges[:], cuts=4, use_grid_fill=True)
    semente = Vector((aleatorio.uniform(0.0, 100.0), aleatorio.uniform(0.0, 100.0), aleatorio.uniform(0.0, 100.0)))
    z_topo = maximo[2]
    for v in peca.verts:
        desvio = noise.noise_vector(v.co * 5.0 + semente) * (0.014 if manter_topo else 0.024) + Vector(
            (aleatorio.uniform(-1, 1), aleatorio.uniform(-1, 1), aleatorio.uniform(-1, 1))) * 0.002
        no_topo = v.co.z >= z_topo - 1e-6
        v.co.x += desvio.x
        v.co.y += desvio.y
        if not (manter_topo and no_topo):
            v.co.z += desvio.z
        if manter_topo and not no_topo:
            v.co.z = min(v.co.z, z_topo - 0.001)
    malha = bpy.data.meshes.new("_peca")
    peca.to_mesh(malha)
    peca.free()
    bm.from_mesh(malha)
    bpy.data.meshes.remove(malha)


def montar_banco(y_frente, y_parede, topo, material, semente=11):
    """Três lajes de 9 cm (a do meio, onde ela senta, com o topo exato; as dos lados uns mm abaixo) sobre duas
    fiadas de blocos recuadas 5 cm: a sombra embaixo da laje e as juntas tiram a cara de caixa da C1."""
    aleatorio = random.Random(semente)
    bm = bmesh.new()
    espessura = 0.09
    for x0, x1, desnivel in ((-X_BANCO, -0.405, -0.004), (-0.40, 0.40, 0.0), (0.405, X_BANCO, -0.006)):
        pedra_irregular(bm, (x0, y_frente, topo - espessura + desnivel), (x1, y_parede + 0.01, topo + desnivel),
                        aleatorio, manter_topo=desnivel == 0.0, chanfro=0.01)
    altura = topo - espessura - 0.004
    for fiada, (z0, z1) in enumerate(((0.0, altura / 2 - 0.003), (altura / 2 + 0.003, altura))):
        x = -X_BANCO + 0.05
        primeiro = 0.2 if fiada else 0.0
        while x < X_BANCO - 0.06:
            largura = primeiro or aleatorio.uniform(0.30, 0.46)
            primeiro = 0.0
            x1 = min(x + largura, X_BANCO - 0.05)
            pedra_irregular(bm, (x, y_frente + 0.05, z0), (x1, y_parede + 0.01, z1), aleatorio, manter_topo=False)
            x = x1 + 0.008
    return objeto_de("banco", bm, material)


def caminho_da_corrente(a, b, queda, passo=0.032):
    """Pontos e tangentes ao longo de uma parábola de a até b caindo 'queda' no meio, a cada 'passo' de arco."""
    amostras = [a.lerp(b, t) - Vector((0, 0, queda * 4 * t * (1 - t))) for t in np.linspace(0, 1, 240)]
    acumulado = [0.0]
    for p, q in itertools.pairwise(amostras):
        acumulado.append(acumulado[-1] + (q - p).length)
    pontos = []
    s = passo / 2
    while s < acumulado[-1] - passo / 2:
        k = int(np.searchsorted(acumulado, s))
        k = max(1, min(k, len(amostras) - 1))
        tangente = (amostras[k] - amostras[k - 1]).normalized()
        pontos.append((amostras[k - 1].lerp(amostras[k], 0.5), tangente))
        s += passo
    return pontos


def arvore_da_armadura(corpo):
    vertices, faces, deslocamento = [], [], 0
    for objeto in corpo:
        vertices.extend(Vector(p) for p in pontos_do_mundo(objeto))
        faces.extend([deslocamento + i for i in poligono.vertices] for poligono in objeto.data.polygons)
        deslocamento += len(objeto.data.vertices)
    return BVHTree.FromPolygons(vertices, faces)


def montar_correntes(pulsos, y_parede, corpo, ferro):
    """Para cada pulso, escolhe a âncora na parede e a queda com menos elos encostando na armadura."""
    arvore = arvore_da_armadura(corpo)
    bm = bmesh.new()
    escolhas = []
    for pulso in pulsos:
        lado, centro, eixo = pulso["lado"], Vector(pulso["centro"]), Vector(pulso["eixo"])
        melhor = None
        for ax in (0.75, 0.88, 1.0):  # fora da silhueta: em 0,45 a corrente sumia atrás do braço (3a passada)
            for az in (0.85, 1.0, 1.15, 1.3):
                for queda in (0.06, 0.15, 0.25):
                    a = Vector((lado * ax, y_parede - 0.035, az))
                    fora = (a - centro) - eixo * (a - centro).dot(eixo)
                    b = centro + fora.normalized() * 0.062
                    elos = caminho_da_corrente(a, b, queda)
                    batidas = sum(1 for p, _t in elos[:-3] if arvore.find_nearest(p)[3] < 0.022)
                    nota = batidas * 10 + abs(az - 1.15) + abs(queda - 0.15)
                    if melhor is None or nota < melhor[0]:
                        melhor = (nota, a, b, queda, batidas, elos)
        _nota, a, b, queda, batidas, elos = melhor
        for k, (p, tangente) in enumerate(elos):
            plano = tangente.cross(Vector((0, 0, 1)))
            if plano.length < 1e-3:
                plano = Vector((1, 0, 0))
            plano.normalize()
            if k % 2:
                plano = tangente.cross(plano).normalized()
            anel(bm, base_de(tangente, plano, p), 0.024, 0.0135, 0.0055)
        anel(bm, base_de(Vector((0, 1, 0)).cross(eixo) if abs(eixo.y) < 0.99 else Vector((1, 0, 0)), eixo, centro),
             0.058, 0.058, 0.011, segmentos=20)
        anel(bm, base_de(Vector((0, 1, 0)), Vector((1, 0, 0)), a + Vector((0, 0, -0.0))), 0.028, 0.028, 0.007)
        bloco(bm, (a.x - 0.045, y_parede - 0.012, a.z - 0.02), (a.x + 0.045, y_parede + 0.002, a.z + 0.07))
        escolhas.append({"lado": lado, "ancora": [round(v, 3) for v in a], "algema": [round(v, 3) for v in b],
                         "queda": queda, "elos": len(elos), "elos_encostando": batidas})
    objeto_de("correntes", bm, ferro)
    return escolhas


def montar_poeira(janela, rumo, semente=7, no_feixe=380, soltos=40):
    """Grãos de poeira (tetraedros de 1,5-3 mm): a maioria dentro do feixe, que é o que os acende."""
    aleatorio = random.Random(semente)
    lado_1 = rumo.cross(Vector((0, 0, 1))).normalized()
    lado_2 = rumo.cross(lado_1).normalized()
    comprimento = janela.z / -rumo.z
    pontos = [janela + rumo * aleatorio.uniform(0.12, 0.95) * comprimento
              + lado_1 * aleatorio.uniform(-0.17, 0.17) + lado_2 * aleatorio.uniform(-0.21, 0.21)
              for _ in range(no_feixe)]
    pontos += [Vector((aleatorio.uniform(-1.4, 1.4), aleatorio.uniform(-1.9, 0.3), aleatorio.uniform(0.1, 2.4)))
               for _ in range(soltos)]
    bm = bmesh.new()
    for p in pontos:
        t = aleatorio.uniform(0.0007, 0.0015)
        cantos = [bm.verts.new(p + Vector(d) * t) for d in ((1, 1, 1), (1, -1, -1), (-1, 1, -1), (-1, -1, 1))]
        for f in ((0, 1, 2), (0, 3, 1), (0, 2, 3), (1, 3, 2)):
            bm.faces.new([cantos[i] for i in f])
    objeto = objeto_de("poeira", bm, material_da_poeira(janela, rumo))
    objeto.visible_shadow = False
    return objeto


# ================================================================ volumes
def caixa_de_volume(nome, minimo, maximo, material):
    bm = bmesh.new()
    bloco(bm, minimo, maximo)
    objeto = objeto_de(nome, bm, material)
    objeto.visible_shadow = False
    return objeto


def criar_ar(y_parede):
    material, nos = material_novo("ar")
    volume = nos.no("ShaderNodeVolumePrincipled")
    volume.inputs["Color"].default_value = (0.8, 0.85, 1.0, 1.0)
    volume.inputs["Density"].default_value = AR_DENSIDADE
    volume.inputs["Anisotropy"].default_value = AR_ANISOTROPIA
    saida_de_volume(nos, volume.outputs[0])
    return caixa_de_volume("ar", (-2.6, Y_CORREDOR, 0.0), (2.6, y_parede, Z_TETO), material)


def criar_nevoa(y_parede):
    material, nos = material_novo("nevoa")
    aura = nos.valor("p_aura", 0.0)
    tempo = nos.valor("p_tempo", 0.0)
    posicao = nos.no("ShaderNodeNewGeometry").outputs["Position"]
    x, y, z = nos.separar(posicao)
    perfil = nos.mat("POWER", nos.suave(NEVOA_ALTURA, 0.0, z), 1.6)
    deriva = nos.juntar(nos.mat("ADD", x, nos.mat("MULTIPLY", tempo, 0.06)), y, nos.mat("MULTIPLY", z, 2.5))
    ruido = nos.ruido(deriva, 1.8, detalhe=4.0, aspereza=0.6, w=nos.mat("MULTIPLY", tempo, 0.08))
    densidade = nos.mat("MULTIPLY", nos.mat("MULTIPLY", perfil, nos.suave(0.35, 0.75, ruido)),
                        nos.mat("MULTIPLY_ADD", aura, NEVOA_DENSIDADE * (1.0 - NEVOA_DENSIDADE_BASE),
                                NEVOA_DENSIDADE * NEVOA_DENSIDADE_BASE))
    volume = nos.no("ShaderNodeVolumePrincipled")
    nos.entrar(volume.inputs["Color"], nos.cor(nos.mat("MULTIPLY_ADD", aura, 1.0 - NEVOA_COR_BASE, NEVOA_COR_BASE),
                                               NEVOA_COR_0, NEVOA_COR_1))
    nos.entrar(volume.inputs["Density"], densidade)
    volume.inputs["Anisotropy"].default_value = 0.3
    volume.inputs["Emission Color"].default_value = (*NEVOA_COR_EMISSAO, 1.0)
    nos.entrar(volume.inputs["Emission Strength"],
               nos.mat("MULTIPLY", densidade, nos.mat("MULTIPLY_ADD", aura, NEVOA_EMISSAO, NEVOA_EMISSAO_BASE)))
    saida_de_volume(nos, volume.outputs[0])
    dominio = caixa_de_volume("nevoa", (-X_CELA + 0.02, Y_GRADE - 0.5, 0.0), (X_CELA - 0.02, y_parede - 0.01, NEVOA_ALTURA),
                              material)
    return dominio, aura, tempo


def material_da_chama():
    """Volume de emissão no espaço do domínio (origem na boca da órbita, Z = eixo da chama, em metros).

    Mesma receita da aura aprovada do cavaleiro, em escala de olho: envelope que afina para cima com a borda
    empurrada pelo ruído (raio irregular) e limiar que sobe com a altura (as línguas se soltam no alto); ruído 4D
    esticado em z subindo com o tempo. Com envelope liso + ruído somado, a chama saía como coluna (1a e 2a passadas).
    """
    material, nos = material_novo("chama")
    chama = nos.valor("p_chama", 0.0)
    tempo = nos.valor("p_tempo", 0.0)
    x, y, z = nos.separar(nos.no("ShaderNodeTexCoord").outputs["Object"])
    altura = nos.mat("MULTIPLY_ADD", nos.mat("POWER", chama, 0.8), ALTURA_DA_CHAMA[1] - ALTURA_DA_CHAMA[0], ALTURA_DA_CHAMA[0])
    raio0 = nos.mat("MULTIPLY_ADD", nos.mat("POWER", chama, 0.7), RAIO_DA_CHAMA[1] - RAIO_DA_CHAMA[0], RAIO_DA_CHAMA[0])
    zn = nos.mat("DIVIDE", nos.mat("MAXIMUM", z, 0.0), altura, limitar=True)
    subida = nos.mat("SUBTRACT", z, nos.mat("MULTIPLY", tempo, SUBIDA_M_POR_S))
    # verga: o eixo anda de lado com um ruído lento, mais no alto
    lento = nos.ruido(nos.juntar(0.0, 0.0, nos.mat("MULTIPLY", subida, 8.0)), 1.0, detalhe=1.0, w=nos.mat("MULTIPLY", tempo, 0.6))
    x_verga = nos.mat("SUBTRACT", x, nos.mat("MULTIPLY", nos.mat("SUBTRACT", lento, 0.5),
                                             nos.mat("MULTIPLY", nos.mat("POWER", zn, 1.3), 0.05)))
    raio = nos.mat("MULTIPLY_ADD", raio0, nos.mat("SUBTRACT", 1.0, nos.mat("POWER", zn, 1.6)), 0.0004)
    rn = nos.comprimento(nos.juntar(nos.mat("DIVIDE", x_verga, raio),
                                    nos.mat("DIVIDE", y, nos.mat("MULTIPLY", raio, ACHATAR_DA_CHAMA)), 0.0))
    ruido = nos.ruido(nos.juntar(x_verga, y, nos.mat("MULTIPLY", subida, 0.35)), 85.0, detalhe=3.0, aspereza=0.6,
                      distorcao=0.5, w=nos.mat("MULTIPLY", tempo, 0.9))
    raio_irregular = nos.mat("MULTIPLY_ADD", ruido, 0.45, 0.78)
    # bordas curtas (0,18 e 0,035): com 0,35 e 0,07 a língua virava fumaça na C1
    lado = nos.suave(raio_irregular, nos.mat("SUBTRACT", raio_irregular, 0.18), rn)
    limiar = nos.mat("MULTIPLY_ADD", zn, 0.30, 0.42)
    chamas = nos.suave(limiar, nos.mat("ADD", limiar, 0.035), ruido)
    densidade = nos.mat("MULTIPLY", nos.mat("MULTIPLY", lado, chamas), nos.suave(-0.002, 0.003, z))
    borda = nos.mat("SUBTRACT", 1.0, nos.suave(0.05, 0.6, densidade))
    volume = nos.no("ShaderNodeVolumePrincipled")
    volume.inputs["Density"].default_value = 0.0
    nos.entrar(volume.inputs["Emission Color"], nos.cor(borda, COR_CHAMA_MIOLO, COR_CHAMA_BORDA))
    # veios: ruído fino esticado que escurece faixas dentro da língua (contraste interno, sem virar névoa)
    fino = nos.ruido(nos.juntar(x_verga, y, nos.mat("MULTIPLY", subida, 0.25)), 160.0, detalhe=2.0,
                     w=nos.mat("MULTIPLY", tempo, 1.3))
    veios = nos.mat("MULTIPLY_ADD", nos.suave(0.40, 0.70, fino), 0.9, 0.45)
    nos.entrar(volume.inputs["Emission Strength"],
               nos.mat("MULTIPLY", nos.mat("MULTIPLY", densidade, veios),
                       nos.mat("MULTIPLY", nos.mat("POWER", chama, 0.6), FORCA_CHAMA)))
    saida_de_volume(nos, volume.outputs[0])
    return material, chama, tempo


def material_da_poeira(janela, rumo):
    """Grão que brilha só dentro do feixe (distância ao eixo da janela). Difuso, ele tapava o brilho do ar e
    aparecia como ponto preto contra o feixe (2a passada)."""
    material, nos = material_novo("poeira")
    posicao = nos.no("ShaderNodeNewGeometry").outputs["Position"]
    rel = nos.no("ShaderNodeVectorMath", operation="SUBTRACT")
    nos.entrar(rel.inputs[0], posicao)
    rel.inputs[1].default_value = janela
    ao_longo = nos.no("ShaderNodeVectorMath", operation="DOT_PRODUCT")
    nos.entrar(ao_longo.inputs[0], rel.outputs["Vector"])
    ao_longo.inputs[1].default_value = rumo
    no_eixo = nos.no("ShaderNodeVectorMath", operation="SCALE")
    no_eixo.inputs[0].default_value = rumo
    nos.entrar(no_eixo.inputs["Scale"], ao_longo.outputs["Value"])
    fora = nos.no("ShaderNodeVectorMath", operation="SUBTRACT")
    nos.entrar(fora.inputs[0], rel.outputs["Vector"])
    nos.entrar(fora.inputs[1], no_eixo.outputs["Vector"])
    no_feixe = nos.suave(RAIO_DO_FEIXE, RAIO_DO_FEIXE * 0.5, nos.comprimento(fora.outputs["Vector"]))
    brilho = nos.no("ShaderNodeEmission")
    brilho.inputs["Color"].default_value = (*COR_DA_LUA, 1.0)
    nos.entrar(brilho.inputs["Strength"], nos.mat("MULTIPLY", no_feixe, BRILHO_DA_POEIRA))
    saida_de_superficie(nos, brilho.outputs[0])
    return material


def criar_olhos(olhos):
    """Por órbita: domínio da chama, núcleo emissivo dentro da órbita; uma luz azul na frente do visor."""
    material, chama, tempo = material_da_chama()
    nucleo_material, nos = material_novo("nucleo")
    nucleo_forca = nos.valor("p_nucleo", 0.0)
    frente = nos.mat("POWER", nos.mat("SUBTRACT", 1.0, nos.no("ShaderNodeLayerWeight").outputs["Facing"]), 3.0)
    brasa = nos.no("ShaderNodeEmission")
    brasa.inputs["Color"].default_value = (*COR_NUCLEO, 1.0)
    nos.entrar(brasa.inputs["Strength"], nos.mat("MULTIPLY", frente, nucleo_forca))
    saida_de_superficie(nos, brasa.outputs[0])
    vazio, _ = material_simples("orbita", (0.0, 0.0, 0.0))
    cima = Vector((0, 0, 1))
    dominios, nucleos, orbitas, luzes = [], [], [], []
    for i, olho in enumerate(sorted(olhos, key=lambda o: o["lado"])):
        normal = Vector(olho["normal"])
        boca = Vector(olho["boca"])
        eixo = (normal * 0.45 + cima + Vector((olho["lado"] * 0.25, 0, 0))).normalized()
        bm = bmesh.new()
        bloco(bm, (-0.045, -0.035, -0.015), (0.045, 0.035, ALTURA_DA_CHAMA[1] + 0.02))
        dominio = objeto_de(f"chama_{i}", bm, material)
        dominio.matrix_world = base_de(Vector((1, 0, 0)), eixo, boca)
        dominio.visible_shadow = False
        dominios.append(dominio)
        bm = bmesh.new()
        bmesh.ops.create_uvsphere(bm, u_segments=16, v_segments=8, radius=1.0)
        nucleo = objeto_de(f"nucleo_{i}", bm, nucleo_material)
        dentro = boca - normal * (0.6 * olho["profundidade"])
        nucleo.matrix_world = base_de(Vector((1, 0, 0)), normal, dentro) @ Matrix.Diagonal(
            (olho["largura"] * 0.17, olho["altura"] * 0.075, 0.003, 1.0))
        nucleo.visible_shadow = False
        nucleos.append(nucleo)
        # caixa da órbita (invisível no render): região do "olho apagado" na medida
        bm = bmesh.new()
        bloco(bm, (-0.022, -0.02, -0.015), (0.022, 0.02, 0.012))
        orbita = objeto_de(f"orbita_{i}", bm, vazio)
        orbita.matrix_world = base_de(Vector((1, 0, 0)), normal, boca)
        orbita.hide_render = True
        orbitas.append(orbita)
        luzes.append(luz(f"luz_olho_{i}", "POINT", 0.0, COR_LUZ_OLHO, dentro + normal * 0.008, raio=0.004))
    meio = sum((Vector(o["boca"]) for o in olhos), Vector()) / len(olhos)
    return {"dominios": dominios, "nucleos": nucleos, "orbitas": orbitas, "chama": chama, "tempo": tempo,
            "nucleo": nucleo_forca, "luzes": luzes, "meio": meio}


# ================================================================ luz, render, câmera
def apontar(objeto, alvo):
    objeto.rotation_euler = (Vector(alvo) - objeto.location).to_track_quat("-Z", "Y").to_euler()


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


def criar_luzes(y_parede, corpo):
    """Lua (spot pela janela), recortes ligados à armadura, rasante da grade, rebate na parede e o céu da janela.

    Devolve a janela, o rumo do feixe e {nome: (objeto, watts base)} das luzes que mudam por plano.
    """
    elmo = bpy.data.objects[OBJETO_ELMO]
    janela = Vector((JANELA["x"], y_parede + ESPESSURA / 2, (JANELA["z0"] + JANELA["z1"]) / 2))
    rumo = (ALVO_DA_LUA - janela).normalized()
    lua = luz("lua", "SPOT", LUA_W, COR_DA_LUA, janela - rumo * 2.2, alvo=ALVO_DA_LUA, raio=0.02)
    lua.data.spot_size = math.radians(18.0)
    lua.data.spot_blend = 0.15
    lua.data.volume_factor = LUA_NO_VOLUME
    # o de cima pega o elmo (borda da crista); os de lado não: eles acendiam o rosto curvado com o olho apagado
    com_elmo = bpy.data.collections.new("recebe_recorte")
    sem_elmo = bpy.data.collections.new("recebe_recorte_lado")
    # o banco fica fora do recorte de cima: ele clareava o topo (C2 pede topo escuro), os de lado ainda marcam a quina
    for objeto in [*corpo, bpy.data.objects["correntes"], bpy.data.objects["banco"]]:
        if objeto.name != "banco":
            com_elmo.objects.link(objeto)
        if objeto is not elmo:
            sem_elmo.objects.link(objeto)
    luzes = {}
    for r in RECORTES:
        recorte = luz(r["nome"], "AREA", r["watts"], COR_FRIA, r["posicao"], alvo=r["alvo"], tamanho=r["tamanho"])
        recorte.data.volume_factor = 0.0
        recorte.light_linking.receiver_collection = com_elmo if r["nome"] == "recorte_alto" else sem_elmo
        luzes[r["nome"]] = (recorte, r["watts"])
    for nome, dados, receptor in (("corredor", CORREDOR, "grade"), ("rebate", REBATE, "paredes")):
        colecao = bpy.data.collections.new(f"recebe_{nome}")
        colecao.objects.link(bpy.data.objects[receptor])
        objeto = luz(nome, "AREA", dados["watts"], COR_FRIA, dados["posicao"], alvo=dados["alvo"],
                     tamanho=dados.get("tamanho", 0.6))
        objeto.data.volume_factor = 0.0
        objeto.light_linking.receiver_collection = colecao
        luzes[nome] = (objeto, dados["watts"])
    # céu atrás da janela: retângulo azul-noite bem fraco, para a janela ler como janela
    ceu, _ = material_simples("ceu", (0.0, 0.0, 0.0), 1.0, (0.03, 0.06, 0.16), 0.6)
    caixas("ceu", [((-2.0, y_parede + 3.6, 0.0), (4.0, y_parede + 3.65, 6.0))], ceu)  # atrás do spot da lua
    return janela, rumo, luzes


def mundo_preto(cena):
    mundo = bpy.data.worlds.new("preto")
    mundo.color = (0.0, 0.0, 0.0)
    if mundo.node_tree:
        fundo = next((n for n in mundo.node_tree.nodes if n.type == "BACKGROUND"), None)
        if fundo:
            fundo.inputs["Color"].default_value = (0.0, 0.0, 0.0, 1.0)
            fundo.inputs["Strength"].default_value = 0.0
    cena.world = mundo


def configurar_render(cena, escala, amostras):
    try:
        cena.render.engine = "BLENDER_EEVEE"
    except TypeError:
        cena.render.engine = "BLENDER_EEVEE_NEXT"
    cena.render.resolution_x = 1920
    cena.render.resolution_y = 1080
    cena.render.resolution_percentage = escala
    cena.render.image_settings.file_format = "PNG"
    cena.render.image_settings.color_mode = "RGB"
    cena.render.image_settings.color_depth = "8"
    eevee = cena.eevee
    eevee.taa_render_samples = amostras
    eevee.use_shadows = True
    eevee.use_raytracing = False
    eevee.volumetric_tile_size = "2"
    eevee.volumetric_samples = 128
    eevee.use_volumetric_shadows = True
    for nome, valor in (("volumetric_shadow_samples", 32), ("volumetric_ray_depth", 16)):
        if hasattr(eevee, nome):
            setattr(eevee, nome, valor)
    cena.view_settings.view_transform = "Standard"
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
    brilho.inputs["Threshold"].default_value = 0.35
    brilho.inputs["Strength"].default_value = 0.6
    brilho.inputs["Size"].default_value = 0.45
    saida = arvore.nodes.new("NodeGroupOutput")
    arvore.links.new(camadas.outputs["Image"], brilho.inputs["Image"])
    arvore.links.new(brilho.outputs["Image"], saida.inputs[0])
    cena.compositing_node_group = arvore


def criar_camera(cena):
    dados = bpy.data.cameras.new("camera")
    dados.sensor_width = 36.0
    dados.clip_start = 0.02
    dados.clip_end = 30.0
    camera = bpy.data.objects.new("camera", dados)
    cena.collection.objects.link(camera)
    cena.camera = camera
    return camera


def posicionar_camera(cena, camera, plano, meio_dos_olhos, avanco=0.0):
    """Câmera do plano andando 'avanco' metros na direção do alvo. Devolve a distância até o meio dos olhos."""
    c = CAMERAS[plano]
    if c["alvo"] == "olhos":
        alvo = meio_dos_olhos + Vector(c.get("desvio", (0.0, 0.0, 0.0)))
    else:
        alvo = Vector(c["alvo"])
    if isinstance(c["posicao"], dict):
        base = meio_dos_olhos + Vector(c["posicao"]["rumo"]).normalized() * c["posicao"]["dist"]
    else:
        base = Vector(c["posicao"])
    camera.location = base + (alvo - base).normalized() * avanco
    apontar(camera, alvo)
    camera.data.lens = c["lente"]
    camera.data.dof.use_dof = c["fstop"] is not None
    if c["fstop"] is not None:
        camera.data.dof.focus_distance = (meio_dos_olhos - camera.location).length
        camera.data.dof.aperture_fstop = c["fstop"]
    cena.eevee.volumetric_start, cena.eevee.volumetric_end = c["vol"]
    # ladrilho de volume em pixels da imagem final: "1" a 540p tem o mesmo tamanho na tela que "2" a 1080p, e a 1080p
    # com "1" o P4/P5 levava 150 s por quadro (C2). Acima de 60% da resolução o "1" vira "2"
    ladrilho = c.get("ladrilho", "2")
    if ladrilho == "1" and cena.render.resolution_percentage > 60:
        ladrilho = "2"
    cena.eevee.volumetric_tile_size = ladrilho
    bpy.context.view_layer.update()
    return (meio_dos_olhos - camera.location).length


def deriva_da_poeira(tempo):
    """A poeira desce e balança devagar (poucos cm em 20 s); o brilho é do feixe, então ela entra e sai da luz."""
    return Vector((0.004 * tempo, 0.0015 * math.sin(0.37 * tempo), -0.0025 * tempo + 0.006 * math.sin(0.5 * tempo)))


def aplicar_quadro(q, c):
    """Parâmetros de um quadro: chama, aura (névoa), tempo do ruído, tremor da luz do olho, luzes do plano, poeira."""
    olhos = c["olhos"]
    p = q["chama"]
    olhos["chama"].default_value = p
    olhos["tempo"].default_value = q["tempo"]
    c["chama_do_elmo"].default_value = p
    for dominio in olhos["dominios"]:
        dominio.hide_render = p <= 0.0
    # "nucleo" (0 a 1) deixa o núcleo nítido entrar devagar depois do nascimento da chama (C2b)
    olhos["nucleo"].default_value = FORCA_NUCLEO * (p ** 0.35 if p > 0 else 0.0) * q.get("nucleo", 1.0)
    for luz_olho in olhos["luzes"]:
        # a brasa (C2b) e a chama dividem a luz da órbita: vale a mais forte, então não há salto no nascimento
        luz_olho.data.energy = max(LUZ_OLHO_W * p ** 1.2 * q.get("tremor", 1.0), LUZ_BRASA_W * q.get("brasa", 0.0))
        luz_olho.data.shadow_soft_size = q.get("raio_luz", 0.004)
    c["nevoa_aura"].default_value = q["aura"]
    c["nevoa_tempo"].default_value = q["tempo"]
    fatores = LUZES_POR_PLANO.get(q["plano"], {})
    for nome, (objeto, watts) in c["luzes"].items():
        objeto.data.energy = watts * fatores.get(nome, 1.0)
    c["poeira"].location = deriva_da_poeira(q["tempo"])
    bpy.context.view_layer.update()


# ================================================================ região dos olhos por raio
def regiao_do_olho(cena, camera, dominio, maximo_por_lado=120, aceita=None):
    """Pixels cujo raio da câmera entra no domínio da chama ANTES de bater em algo opaco (barra, mão, metal).

    É o lugar onde a chama pode aparecer; o mesmo domínio em todos os planos, então a fração azul é comparável.
    Origem dos pixels: baixo-esquerda, na resolução do render. Com passo > 1, cada pixel vale um bloco passo x passo.
    aceita(objeto, ponto): troca o alvo (padrão: o próprio domínio); o animar.py usa para o chão da cela no P1.
    """
    if aceita is None:
        def aceita(objeto, _ponto):
            return objeto.name == dominio.name
    largura = cena.render.resolution_x * cena.render.resolution_percentage // 100
    altura = cena.render.resolution_y * cena.render.resolution_percentage // 100
    cantos = [dominio.matrix_world @ Vector(c) for c in dominio.bound_box]
    projetados = [world_to_camera_view(cena, camera, c) for c in cantos]
    if all(p.z <= 0 for p in projetados):
        return None
    x0 = max(0, int(min(p.x for p in projetados) * largura))
    x1 = min(largura - 1, int(max(p.x for p in projetados) * largura) + 1)
    y0 = max(0, int(min(p.y for p in projetados) * altura))
    y1 = min(altura - 1, int(max(p.y for p in projetados) * altura) + 1)
    if x0 > x1 or y0 > y1:
        return None
    passo = max(1, math.ceil(max(x1 - x0, y1 - y0) / maximo_por_lado))
    camada = bpy.context.evaluated_depsgraph_get()
    quadro = camera.data.view_frame(scene=cena)
    fx = (min(v.x for v in quadro), max(v.x for v in quadro))
    fy = (min(v.y for v in quadro), max(v.y for v in quadro))
    giro = camera.matrix_world.to_3x3()
    origem0 = camera.matrix_world.translation.copy()
    pixels = []
    for py in range(y0, y1 + 1, passo):
        for px in range(x0, x1 + 1, passo):
            local = Vector((fx[0] + (px + 0.5) / largura * (fx[1] - fx[0]),
                            fy[0] + (py + 0.5) / altura * (fy[1] - fy[0]), quadro[0].z))
            rumo = (giro @ local).normalized()
            origem = origem0
            for _ in range(10):
                bateu, onde, _n, _i, objeto, _m = cena.ray_cast(camada, origem, rumo, distance=40.0)
                if not bateu:
                    break
                if aceita(objeto, onde):
                    pixels.append([px, py])
                    break
                if objeto.name in ATRAVESSAR:
                    origem = onde + rumo * 1e-4
                    continue
                break
    return {"x0": x0, "x1": x1, "y0": y0, "y1": y1, "passo": passo, "origem": "baixo-esquerda", "pixels": pixels}


def montar_cena(modelo, opcoes):
    """A cena inteira, sem render. O animar.py usa a mesma montagem e só põe tempo nela."""
    _raiz, corpo, sobras, escala = importar_normalizado(modelo)
    cena = bpy.context.scene
    elmo = bpy.data.objects[OBJETO_ELMO]
    olhos_achados, _dados, busca = achar_olhos(elmo)
    assento = medir_assento()
    pulsos = achar_pulsos()
    y_parede = assento["y_costas"] + FOLGA_DAS_COSTAS

    mundo_preto(cena)
    escurecer_armadura()
    configurar_render(cena, opcoes["escala"], opcoes["amostras"])
    materiais = {
        "pedra": material_pedra("pedra", 0.42, 0.21, 0.5, (0.05, 0.047, 0.043), 1.0),
        "laje": material_pedra("laje", 0.62, 0.48, 0.35, (0.045, 0.043, 0.04), 1.2, rejunte=0.015),
        "ferro": material_ferro("ferro"),
        "banco": material_banco(),
    }
    banco, topo = montar_cela(y_parede, assento, materiais)
    # folga medida na cena montada: o banco sai do raio, o corpo é medido contra o topo da laje do meio (exato)
    banco.hide_viewport = True
    bpy.context.view_layer.update()
    folga = folga_com_o_banco(topo, assento["y_frente_do_banco"], X_BANCO)
    banco.hide_viewport = False
    correntes = montar_correntes(pulsos, y_parede, corpo, materiais["ferro"])
    janela, rumo_da_lua, luzes = criar_luzes(y_parede, corpo)
    poeira = montar_poeira(janela, rumo_da_lua)
    criar_ar(y_parede)
    _nevoa, nevoa_aura, nevoa_tempo = criar_nevoa(y_parede)
    olhos = criar_olhos(olhos_achados)
    chama_do_elmo = brilho_do_elmo(elmo, [Vector(o["boca"]) for o in olhos_achados])
    camera = criar_camera(cena)
    bpy.context.view_layer.update()
    minimo, maximo = caixa_do_mundo([elmo])
    registro = {
        "escala_da_armadura": escala, "olhos": olhos_achados, "busca_do_visor": busca, "assento": assento,
        "folga_com_o_banco": {**folga, "alvo": "vao <= 0,01 m e interpenetracao <= 0,01 m"},
        "pulsos": pulsos, "correntes": correntes,
        "sobras": {o.name: {"hide_render": o.hide_render, "hide_viewport": o.hide_viewport} for o in sobras},
        "y_parede": round(y_parede, 4), "elmo_sobre_chama": FRACAO_ELMO,
        "meio_dos_olhos": [round(v, 4) for v in olhos["meio"]],
        "centro_do_elmo": [round(v, 4) for v in (minimo + maximo) / 2.0],
    }
    print("FOLGA", json.dumps(folga), "CORRENTES", json.dumps(correntes))
    return {"cena": cena, "camera": camera, "olhos": olhos, "nevoa_aura": nevoa_aura, "nevoa_tempo": nevoa_tempo,
            "chama_do_elmo": chama_do_elmo, "luzes": luzes, "poeira": poeira, "corpo": corpo, "sobras": sobras,
            "registro": registro, "centro_do_elmo": (minimo + maximo) / 2.0}


def main():
    modelo, pasta, opcoes = argumentos()
    os.makedirs(pasta, exist_ok=True)
    c = montar_cena(modelo, opcoes)
    cena, camera, olhos = c["cena"], c["camera"], c["olhos"]
    caminho_json = os.path.join(pasta, "quadros.json")
    registro = {**c["registro"], "quadros": {}}
    if os.path.exists(caminho_json):
        with open(caminho_json, encoding="utf-8") as arquivo:
            registro["quadros"] = json.load(arquivo).get("quadros", {})
    for q in QUADROS:
        if opcoes["quadros"] is not None and q["n"] not in opcoes["quadros"]:
            continue
        distancia = posicionar_camera(cena, camera, q["plano"], olhos["meio"], q["avanco"] * CAMERAS[q["plano"]]["dolly"])
        aplicar_quadro(q, c)
        # a região é medida com os domínios visíveis ao raio (hide_render não tira do raio)
        regioes = [regiao_do_olho(cena, camera, d) for d in olhos["dominios"]]
        orbitas = [regiao_do_olho(cena, camera, o) for o in olhos["orbitas"]]
        arquivo = os.path.join(pasta, f"quadro-{q['n']}.png")
        cena.render.filepath = arquivo
        inicio = time.time()
        bpy.ops.render.render(write_still=True)
        segundos = time.time() - inicio
        registro["quadros"][str(q["n"])] = {
            **q, "arquivo": os.path.basename(arquivo), "distancia_camera_olhos_m": round(distancia, 3),
            "camera": [round(v, 3) for v in camera.location], "lente_mm": CAMERAS[q["plano"]]["lente"],
            "olhos_px": regioes, "orbitas_px": orbitas,
            "resolucao": [cena.render.resolution_x * cena.render.resolution_percentage // 100,
                          cena.render.resolution_y * cena.render.resolution_percentage // 100],
            "amostras": opcoes["amostras"], "segundos_de_render": round(segundos, 2),
            "sobras_hide_render": {s.name: s.hide_render for s in c["sobras"]},
        }
        print(f"QUADRO {q['n']} {segundos:.1f}s {arquivo}")
    with open(caminho_json, "w", encoding="utf-8") as arquivo:
        json.dump(registro, arquivo, ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main()
