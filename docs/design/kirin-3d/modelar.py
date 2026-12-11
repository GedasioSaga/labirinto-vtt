"""Etapa M1 do Kirin 3D: as FORMAS do modelo, saídas do traço do desenho.

Uso (sem janela):
    blender --background --factory-startup --python modelar.py -- <traco.json> <referencia.png> <kirin.blend> <pecas.json>

Nenhuma forma é desenhada à mão. O que este arquivo fixa são RÓTULOS (polígonos
que dizem a que peça pertence cada região do desenho) e NÚMEROS de volume
(profundidade e espessura), que o desenho não tem.

Passos:
 1. silhueta: o que os traços fecham (banda em volta de cada traço, inunda de
    fora, devolve a folga); cada peça grossa é a silhueta dentro da sua região;
 2. peça grossa: contorno da máscara (cantos vivos) -> triangulação -> volume
    fechado entre duas superfícies (frente e trás), fino na borda e cheio no
    miolo. Camada do corpo (corpo, patas, membros do alto) é UM volume contínuo
    cortado nas emendas; a camada da cabeça (cabeça, mandíbula) é um relevo
    apoiado na frente do corpo, cortado na linha da boca;
 3. peça fina (galhada, bigodes, crista, presas): tubo facetado ao longo do
    próprio traço, com quina viva e ponta afinada;
 4. cada traço mantém x e y e ganha profundidade assentando na frente da
    superfície da própria peça (raio no eixo de profundidade);
 5. grava kirin.blend e pecas.json.

Eixos do modelo (pecas.json): x direita, y cima, z na direção de quem olha;
unidade = altura do Kirin. No Blender: X = x, Z = y, Y = -z (câmera em -Y).
"""
import itertools
import json
import math
import os
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.geometry import delaunay_2d_cdt

# =============================== PARÂMETROS ===================================
# Tudo em pixels da referência (1280x720) ou em alturas do Kirin (profundidade).

# --- silhueta
FOLGA_DO_FECHO_PX = 11  # vão máximo entre traços que ainda fecha a silhueta
AREA_MINIMA_DO_LACO_PX2 = 150.0
TOLERANCIA_DO_CONTORNO_PX = 1.2  # Douglas-Peucker: tira a escada do pixel, mantém a quina
FRAGMENTO_MINIMO_PX = 12.0  # pedaço de traço menor que isso fica com a peça vizinha

# --- regiões de rótulo das peças GROSSAS (ordem = precedência dentro da camada)
REGIOES_DA_CAMADA_DO_CORPO = [
    ("pata_frente_esq", [(180, 640), (180, 480), (300, 412), (318, 405), (392, 424), (378, 440), (330, 520), (320, 640)]),
    ("pata_frente_dir", [(850, 655), (1010, 655), (1010, 430), (925, 400), (905, 432), (893, 470), (840, 500), (835, 560)]),
    ("membro_alto_esq", [(190, 15), (285, 15), (300, 200), (345, 285), (322, 338), (300, 338), (190, 215)]),
    ("membro_alto_dir", [(940, 90), (1125, 90), (1125, 250), (1015, 275), (1000, 262), (985, 240), (945, 232)]),
    (
        "corpo",
        [
            (300, 338), (322, 338), (345, 285), (350, 150), (350, 3), (940, 3), (945, 232),
            (985, 240), (1000, 262), (1015, 275), (1012, 430), (925, 400), (905, 432), (893, 470), (840, 500),
            (800, 480), (800, 470), (600, 470), (560, 500), (520, 530), (486, 545), (450, 520), (392, 424), (318, 405),
            (290, 400),
        ],
    ),
]
REGIOES_DA_CAMADA_DA_CABECA = [
    ("mandibula", [(675, 524), (790, 524), (792, 600), (700, 632), (624, 606), (634, 568), (675, 568)]),
    (
        "cabeca",
        [
            (536, 446), (530, 410), (552, 378), (562, 332), (600, 296), (627, 279), (629, 250), (660, 240), (700, 236),
            (760, 224), (838, 212), (846, 255), (830, 320), (805, 360), (803, 430), (800, 470), (790, 524), (675, 524),
            (675, 570), (626, 570), (600, 468),
        ],
    ),
]
# --- regiões de rótulo das peças FINAS (só para os traços; vêm antes das grossas)
REGIOES_FINAS = [
    ("presas_cima", [(600, 466), (676, 466), (676, 571), (624, 571)]),
    ("presas_cima", [(668, 492), (736, 492), (736, 524), (668, 524)]),
    ("presas_baixo", [(684, 526), (756, 526), (756, 592), (684, 592)]),
    ("crista", [(552, 270), (634, 248), (634, 300), (622, 345), (622, 410), (580, 410), (554, 365)]),
    ("bigodes", [(470, 490), (560, 450), (596, 432), (604, 450), (604, 480), (520, 518), (480, 512)]),
    ("bigodes", [(795, 458), (845, 455), (895, 462), (895, 490), (865, 522), (800, 480)]),
]
REGIAO_DA_GALHADA = [
    (410, 25), (940, 25), (940, 118), (872, 124), (848, 205), (838, 212), (760, 224), (700, 236), (660, 240),
    (629, 250), (627, 279), (600, 296), (562, 322), (500, 290), (455, 250), (432, 200), (410, 140),
]
# A galhada é dividida em feixes pela posição x da base de cada risco (para os ossos em cadeia da M2).
LIMITES_DOS_FEIXES_PX = [470, 560, 660, 760]

# --- camada do corpo: âncoras (x px, y px, profundidade, meia espessura no miolo)
ANCORAS_DO_CORPO = [
    ("corpo centro", 690, 380, 0.00, 0.115),
    ("corpo placa esq", 450, 465, 0.03, 0.06),
    ("corpo flanco esq", 430, 330, -0.02, 0.08),
    ("corpo flanco dir", 900, 350, 0.00, 0.08),
    ("corpo topo", 650, 180, -0.10, 0.06),
    ("corpo topo esq", 400, 170, -0.13, 0.045),
    ("corpo topo dir", 880, 160, -0.13, 0.045),
    ("sob o queixo", 700, 600, 0.04, 0.05),
    ("ombro esq", 370, 428, 0.06, 0.055),
    ("garra esq", 250, 585, 0.22, 0.05),
    ("ombro dir", 905, 455, 0.06, 0.055),
    ("garra dir", 930, 610, 0.22, 0.05),
    ("membro esq base", 312, 335, -0.08, 0.045),
    ("membro esq cotovelo", 212, 200, -0.20, 0.04),
    ("membro esq ponta", 258, 40, -0.30, 0.035),
    ("membro dir base", 1000, 262, -0.14, 0.045),
    ("membro dir laco", 1100, 195, -0.24, 0.04),
    ("membro dir ponta", 1014, 135, -0.30, 0.035),
]
RAIO_DO_BISEL_DO_CORPO = 0.085  # distância da borda em que a espessura chega ao cheio
FATOR_DE_TRAS_DO_CORPO = 0.8  # as costas são um pouco mais rasas que a frente
ESPESSURA_MINIMA_DO_CORPO = 0.02
ESPESSURA_MAXIMA_DO_CORPO = 0.13

# --- camada da cabeça: relevo apoiado na frente do corpo; âncoras (x px, y px, altura sobre o apoio)
ANCORAS_DA_CABECA = [
    ("testa", 700, 265, 0.05),
    ("crista", 585, 345, 0.05),
    ("bochecha dir", 818, 320, 0.04),
    ("olho", 680, 400, 0.10),
    ("nariz", 738, 420, 0.17),
    ("canto esq da boca", 615, 482, 0.12),
    ("canto dir da boca", 782, 482, 0.12),
    ("labio", 705, 490, 0.19),
    ("queixo", 705, 585, 0.17),
]
RAIO_DO_BISEL_DA_CABECA = 0.10  # largo: onde o desenho não tem traço, o relevo da cabeça morre suave no corpo
ALTURA_MINIMA_DA_CABECA = 0.02
VAO_ENTRE_CABECA_E_CORPO = 0.008  # onde mora a malha escura da boca
# --- boca: malha escura atrás dos dentes, dentro do vão; as tampas do corte da boca também são escuras
REGIAO_DA_BOCA = [(622, 478), (790, 478), (790, 598), (700, 626), (628, 600)]
BOCA_FRENTE = 0.006
BOCA_TRAS = 0.002
DOBRADICA_DA_MANDIBULA_PX = (732, 524)  # eixo x, na linha do corte da boca, no fundo do relevo

# --- malha
PASSO_DA_MALHA_PX = {"corpo": 17, "cabeca": 11, "mandibula": 10, "boca": 14}
PASSO_PADRAO_DA_MALHA_PX = 9
# --- peças finas (tubos)
LADOS_DO_TUBO = 6
FATOR_DO_RAIO_DO_TUBO = 2.4  # raio = meia largura medida do traço x fator
RAIO_MINIMO_DO_TUBO = 0.0085
RAIO_MAXIMO_DO_TUBO = 0.016
RAIO_DA_PONTA_DO_TUBO = 0.0068  # espessura mínima (entre faces do hexágono) = 1,73 x raio da ponta
ESPACO_MINIMO_DO_TUBO_PX = 10.0  # vértices do traço mais colados que isso não viram dobra do tubo
INICIO_DO_AFINAMENTO = 0.45  # fração do comprimento a partir da qual afina
# --- linhas (os traços do desenho, como tubos finos só para a prova)
FOLGA_DA_LINHA = 0.0055  # para fora da superfície (do eixo da linha até a superfície)
RAIO_DA_LINHA = 0.003
LADOS_DA_LINHA = 5
PASSO_DA_LINHA_PX = 3.5  # curto: a linha acompanha o relevo sem afundar entre duas amostras
# --- olho
FOLGA_DO_OLHO = 0.003
PONTOS_DO_OLHO = 24
# --- cores da prova (emissão, sem luz)
COR_DO_CORPO_MIOLO = "#1C6CD2"
COR_DO_CORPO_BORDA = "#2FA4E6"
COR_DA_LINHA = "#F4FFFF"
COR_DO_HALO = "#6FEFF8"
COR_DA_BOCA = "#0B1C5A"
COR_DO_FUNDO = "#070D22"
COR_DA_ESCLERA = "#05060A"
COR_DA_IRIS = "#E2283E"
COR_DO_BRILHO = "#FFD9E4"

# --- material da prova que mostra o relevo (só emissão): a cor muda com a inclinação da face em relação à câmera
COR_DE_FRENTE = "#1C6CD2"  # face virada para a câmera
COR_RASANTE = "#6FEFF8"  # face quase de lado (a borda do volume acende e acompanha o giro)
COR_DO_VALE = "#0B1C5A"  # fundo de vale: onde o relevo em volta é mais alto
PESO_DA_COR_RASANTE = 0.22  # baixo: só a face bem inclinada clareia; de frente fica o azul médio
RAIOS_DO_VALE_PX = (10.0, 22.0, 36.0)  # a que distância o relevo em volta é consultado
ALTURA_DO_VALE = 0.012  # relevo em volta mais alto que isso (em média) = vale cheio

# --- variantes do volume: os mesmos rótulos e o mesmo desenho, só os números de espessura mudam
#     uso: ... -- <traco.json> <referencia.png> <saida.blend> <saida.json> --variante b
VARIANTES = {
    "a": {},  # "relevo": os parâmetros acima
    "b": {  # "mais miolo": corpo, peito, ombros, patas e cabeça mais cheios; a borda continua em quina
        "ANCORAS_DO_CORPO": [
            ("corpo centro", 690, 380, 0.00, 0.20),
            ("corpo placa esq", 450, 465, 0.03, 0.13),
            ("corpo flanco esq", 430, 330, -0.02, 0.15),
            ("corpo flanco dir", 900, 350, 0.00, 0.15),
            ("corpo topo", 650, 180, -0.10, 0.10),
            ("corpo topo esq", 400, 170, -0.13, 0.07),
            ("corpo topo dir", 880, 160, -0.13, 0.07),
            ("sob o queixo", 700, 600, 0.04, 0.08),
            ("ombro esq", 370, 428, 0.06, 0.12),
            ("garra esq", 250, 585, 0.22, 0.115),
            ("ombro dir", 905, 455, 0.06, 0.12),
            ("garra dir", 930, 610, 0.22, 0.115),
            ("membro esq base", 312, 335, -0.08, 0.10),
            ("membro esq cotovelo", 212, 200, -0.20, 0.09),
            ("membro esq ponta", 258, 40, -0.30, 0.08),
            ("membro dir base", 1000, 262, -0.14, 0.10),
            ("membro dir laco", 1100, 195, -0.24, 0.09),
            ("membro dir ponta", 1014, 135, -0.30, 0.08),
        ],
        "RAIO_DO_BISEL_DO_CORPO": 0.15,  # a espessura cresce por mais tempo a partir da borda: peito e ombros redondos
        "ESPESSURA_MAXIMA_DO_CORPO": 0.21,
        "ANCORAS_DA_CABECA": [
            ("testa", 700, 265, 0.08),
            ("crista", 585, 345, 0.08),
            ("bochecha dir", 818, 320, 0.07),
            ("olho", 680, 400, 0.15),
            ("nariz", 738, 420, 0.25),
            ("canto esq da boca", 615, 482, 0.17),
            ("canto dir da boca", 782, 482, 0.17),
            ("labio", 705, 490, 0.26),
            ("queixo", 705, 585, 0.24),
        ],
        "RAIO_DO_BISEL_DA_CABECA": 0.13,
    },
}

PECAS_GROSSAS_DO_CORPO = [nome for nome, _ in REGIOES_DA_CAMADA_DO_CORPO]
PECAS_GROSSAS_DA_CABECA = [nome for nome, _ in REGIOES_DA_CAMADA_DA_CABECA]
PAI_SUGERIDO = {
    "corpo": None, "cabeca": "corpo", "mandibula": "cabeca", "boca": "cabeca", "olho": "cabeca",
    "pata_frente_esq": "corpo", "pata_frente_dir": "corpo", "membro_alto_esq": "corpo", "membro_alto_dir": "corpo",
    "presas_cima": "cabeca", "presas_baixo": "mandibula", "crista": "cabeca", "bigodes": "cabeca",
}
PIVO_SUGERIDO_PX = {
    "corpo": (690, 380), "cabeca": (700, 400), "mandibula": DOBRADICA_DA_MANDIBULA_PX, "boca": DOBRADICA_DA_MANDIBULA_PX,
    "pata_frente_esq": (370, 428), "pata_frente_dir": (905, 455), "membro_alto_esq": (312, 335),
    "membro_alto_dir": (1000, 262), "presas_cima": (690, 480), "presas_baixo": DOBRADICA_DA_MANDIBULA_PX,
    "crista": (600, 340), "bigodes": (700, 450),
}

# ============================== IMAGEM (numpy) =================================


def distancia_aos_segmentos(pontos, inicio, fim):
    """Menor distância de cada ponto (n,2) ao conjunto de segmentos inicio->fim (m,2)."""
    pontos = np.asarray(pontos, dtype=np.float64).reshape(-1, 2)
    menor = np.full(len(pontos), np.inf)
    if len(inicio) == 0:
        return menor
    d = fim - inicio
    comprimento2 = np.maximum((d * d).sum(axis=1), 1e-12)
    for i in range(0, len(pontos), 2000):
        p = pontos[i : i + 2000, None, :]
        t = np.clip(((p - inicio[None]) * d[None]).sum(axis=2) / comprimento2[None], 0.0, 1.0)
        perto = inicio[None] + t[..., None] * d[None]
        menor[i : i + 2000] = np.sqrt(((p - perto) ** 2).sum(axis=2)).min(axis=1)
    return menor


def banda_dos_tracos(curvas, raio, forma):
    banda = np.zeros(forma, dtype=bool)
    altura, largura = forma
    for curva in curvas:
        for a, b in itertools.pairwise(curva):
            x0, x1 = max(0, int(min(a[0], b[0]) - raio - 1)), min(largura, int(max(a[0], b[0]) + raio + 3))
            y0, y1 = max(0, int(min(a[1], b[1]) - raio - 1)), min(altura, int(max(a[1], b[1]) + raio + 3))
            if x1 <= x0 or y1 <= y0:
                continue
            gx, gy = np.meshgrid(np.arange(x0, x1), np.arange(y0, y1))
            grade = np.column_stack([gx.ravel(), gy.ravel()])
            perto = distancia_aos_segmentos(grade, a[None], b[None]) <= raio
            banda[y0:y1, x0:x1] |= perto.reshape(gy.shape)
    return banda


def inundar_de_fora(livre):
    """Células livres alcançáveis a partir da moldura da imagem (4 vizinhos), por varredura de corridas."""
    fora = np.zeros_like(livre)
    fora[0, :], fora[-1, :], fora[:, 0], fora[:, -1] = livre[0, :], livre[-1, :], livre[:, 0], livre[:, -1]

    def varrer(marca, vago):
        corrida = np.cumsum(~vago, axis=1) + np.arange(vago.shape[0])[:, None] * (vago.shape[1] + 1)
        ids = corrida[vago]
        tem = np.bincount(ids, weights=marca[vago].astype(np.float64), minlength=int(corrida.max()) + 1) > 0
        novo = np.zeros_like(marca)
        novo[vago] = tem[ids]
        return novo

    while True:
        antes = int(fora.sum())
        fora = varrer(fora, livre)
        fora = np.ascontiguousarray(varrer(np.ascontiguousarray(fora.T), np.ascontiguousarray(livre.T)).T)
        if int(fora.sum()) == antes:
            return fora


def erodir(mascara, passos):
    """Erosão por um octógono de raio `passos` (alterna cruz e quadrado)."""
    for k in range(passos):
        p = np.pad(mascara, 1, constant_values=False)
        mascara = p[1:-1, 1:-1] & p[:-2, 1:-1] & p[2:, 1:-1] & p[1:-1, :-2] & p[1:-1, 2:]
        if k % 2:
            mascara = mascara & p[:-2, :-2] & p[:-2, 2:] & p[2:, :-2] & p[2:, 2:]
    return mascara


def dentro_do_poligono(pontos, poligono):
    """Par-ímpar: quais pontos (n,2) caem dentro do polígono (lista de vértices)."""
    pontos = np.asarray(pontos, dtype=np.float64).reshape(-1, 2)
    v = np.asarray(poligono, dtype=np.float64)
    dentro = np.zeros(len(pontos), dtype=bool)
    x, y = pontos[:, 0], pontos[:, 1]
    for a, b in zip(v, np.roll(v, -1, axis=0)):
        if a[1] == b[1]:
            continue
        cruza = ((a[1] > y) != (b[1] > y)) & (x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0])
        dentro ^= cruza
    return dentro


def mascara_do_poligono(poligono, forma):
    gy, gx = np.mgrid[0 : forma[0], 0 : forma[1]]
    return dentro_do_poligono(np.column_stack([gx.ravel(), gy.ravel()]), poligono).reshape(forma)


def sem_diagonal(mascara):
    """Fecha os encontros só pela quina (o contorno fica com um caminho único em cada vértice)."""
    mascara = mascara.copy()
    while True:
        a, b, c, d = mascara[:-1, :-1], mascara[:-1, 1:], mascara[1:, :-1], mascara[1:, 1:]
        ys, xs = np.nonzero((a & d & ~b & ~c) | (b & c & ~a & ~d))
        if len(ys) == 0:
            return mascara
        mascara[ys, xs] = mascara[ys, xs + 1] = mascara[ys + 1, xs] = mascara[ys + 1, xs + 1] = True


def simplificar_fechado(pontos, tolerancia):
    """Douglas-Peucker num laço fechado: mantém as quinas, tira a escada do pixel."""
    n = len(pontos)
    longe = int(np.argmax(((pontos - pontos[0]) ** 2).sum(axis=1)))
    manter = np.zeros(n + 1, dtype=bool)
    aberto = np.vstack([pontos, pontos[:1]])
    manter[[0, longe, n]] = True
    pilha = [(0, longe), (longe, n)]
    while pilha:
        i, j = pilha.pop()
        if j - i < 2:
            continue
        d = distancia_aos_segmentos(aberto[i + 1 : j], aberto[i][None], aberto[j][None])
        k = int(np.argmax(d))
        if d[k] > tolerancia:
            manter[i + 1 + k] = True
            pilha += [(i, i + 1 + k), (i + 1 + k, j)]
    return aberto[:-1][manter[:-1]]


def area_com_sinal(laco):
    x, y = laco[:, 0], laco[:, 1]
    return 0.5 * float((x * np.roll(y, -1) - np.roll(x, -1) * y).sum())


def lacos_da_mascara(mascara):
    """Contornos da máscara como laços simplificados (coordenada do pixel = centro do pixel)."""
    m = np.pad(sem_diagonal(mascara), 1, constant_values=False)
    largura = m.shape[1] + 1
    proximo = {}

    def juntar(condicao, dx0, dy0, dx1, dy1):
        ys, xs = np.nonzero(condicao)
        for a, b in zip(((ys + dy0) * largura + xs + dx0).tolist(), ((ys + dy1) * largura + xs + dx1).tolist()):
            proximo[a] = b

    juntar(m & ~np.roll(m, 1, axis=0), 0, 0, 1, 0)
    juntar(m & ~np.roll(m, -1, axis=1), 1, 0, 1, 1)
    juntar(m & ~np.roll(m, -1, axis=0), 1, 1, 0, 1)
    juntar(m & ~np.roll(m, 1, axis=1), 0, 1, 0, 0)
    lacos = []
    for inicio in sorted(proximo):
        if inicio not in proximo:
            continue
        cadeia = [inicio]
        atual = proximo.pop(inicio)
        while atual != inicio:
            cadeia.append(atual)
            atual = proximo.pop(atual)
        c = np.asarray(cadeia)
        pontos = np.column_stack([c % largura, c // largura]).astype(np.float64) - 1.5
        if abs(area_com_sinal(pontos)) < AREA_MINIMA_DO_LACO_PX2:
            continue
        laco = simplificar_fechado(pontos, TOLERANCIA_DO_CONTORNO_PX)
        if len(laco) >= 3:
            lacos.append(laco)
    return lacos


def reamostrar(laco, passo):
    """Divide os lados compridos do laço (os vértices originais, as quinas, ficam)."""
    saida = []
    for a, b in zip(laco, np.roll(laco, -1, axis=0)):
        partes = max(1, math.ceil(float(np.hypot(*(b - a))) / passo))
        for k in range(partes):
            saida.append(a + (b - a) * k / partes)
    return np.asarray(saida)


def segmentos_dos_lacos(lacos):
    if not lacos:
        return np.zeros((0, 2)), np.zeros((0, 2))
    return np.vstack(lacos), np.vstack([np.roll(laco, -1, axis=0) for laco in lacos])


def dentro_dos_lacos(pontos, lacos):
    dentro = np.zeros(len(np.asarray(pontos).reshape(-1, 2)), dtype=bool)
    for laco in lacos:
        dentro ^= dentro_do_poligono(pontos, laco)
    return dentro


class CampoSuave:
    """Interpolação suave (placa fina) de valores dados em âncoras; devolve (n,k) para pontos em pixels."""

    ESCALA = 1.0 / 640.0

    def __init__(self, pontos_px, valores):
        self.p = np.asarray(pontos_px, dtype=np.float64) * self.ESCALA
        valores = np.asarray(valores, dtype=np.float64).reshape(len(self.p), -1)
        n = len(self.p)
        sistema = np.zeros((n + 3, n + 3))
        sistema[:n, :n] = self._nucleo(self.p, self.p) + np.eye(n) * 1e-4
        sistema[:n, n:] = np.column_stack([np.ones(n), self.p])
        sistema[n:, :n] = sistema[:n, n:].T
        self.pesos = np.linalg.solve(sistema, np.vstack([valores, np.zeros((3, valores.shape[1]))]))

    @staticmethod
    def _nucleo(a, b):
        r2 = ((a[:, None, :] - b[None, :, :]) ** 2).sum(axis=2)
        return np.where(r2 > 0, 0.5 * r2 * np.log(np.maximum(r2, 1e-300)), 0.0)

    def __call__(self, pontos_px):
        q = np.asarray(pontos_px, dtype=np.float64).reshape(-1, 2) * self.ESCALA
        n = len(self.p)
        return self._nucleo(q, self.p) @ self.pesos[:n] + np.column_stack([np.ones(len(q)), q]) @ self.pesos[n:]


# ================================= MALHA ======================================


def triangular(lacos, passo):
    """Triangula o interior dos laços (com pontos internos em grade hexagonal). Devolve (pontos px, triângulos)."""
    borda = [reamostrar(laco, passo * 1.15) for laco in lacos]
    pontos = []
    arestas = []
    for laco in borda:
        base = len(pontos)
        pontos += [(float(p[0]), float(p[1])) for p in laco]
        arestas += [(base + i, base + (i + 1) % len(laco)) for i in range(len(laco))]
    todos = np.vstack(borda)
    inicio, fim = segmentos_dos_lacos(borda)
    (x0, y0), (x1, y1) = todos.min(axis=0), todos.max(axis=0)
    grade = []
    for j, y in enumerate(np.arange(y0, y1, passo * 0.866)):
        xs = np.arange(x0 + (passo / 2 if j % 2 else 0.0), x1, passo)
        grade.append(np.column_stack([xs, np.full(len(xs), y)]))
    grade = np.vstack(grade) if grade else np.zeros((0, 2))
    if len(grade):
        fica = dentro_dos_lacos(grade, borda) & (distancia_aos_segmentos(grade, inicio, fim) >= passo * 0.5)
        pontos += [(float(p[0]), float(p[1])) for p in grade[fica]]
    saida = delaunay_2d_cdt([Vector(p) for p in pontos], arestas, [], 0, 1e-5)
    vertices = np.asarray([(v[0], v[1]) for v in saida[0]], dtype=np.float64)
    triangulos = [tuple(f) for f in saida[2] if len(f) == 3]
    if not triangulos:
        return vertices, []
    centros = vertices[np.asarray(triangulos)].mean(axis=1)
    fica = dentro_dos_lacos(centros, borda)
    return vertices, [t for t, ok in zip(triangulos, fica) if ok]


def arestas_dos_triangulos(triangulos):
    dono = {}
    for i, t in enumerate(triangulos):
        for a, b in ((t[0], t[1]), (t[1], t[2]), (t[2], t[0])):
            dono.setdefault((min(a, b), max(a, b)), []).append(i)
    return dono


def dividir_cordas(pontos, triangulos, espessura_de):
    """Divide ao meio a aresta interna cujas duas pontas têm espessura zero (frente e trás colariam ali)."""
    pontos = [(float(p[0]), float(p[1])) for p in pontos]
    triangulos = list(triangulos)
    forcados = []  # os pontos novos ganham uma espessura mínima: num estrangulamento a costura não cola
    for _ in range(8):
        soldado = espessura_de(np.asarray(pontos)) < 1e-5
        soldado[forcados] = False
        dono = arestas_dos_triangulos(triangulos)
        cordas = [e for e in sorted(dono) if len(dono[e]) == 2 and soldado[e[0]] and soldado[e[1]]]
        if not cordas:
            break
        novos = {}
        for e in cordas:
            if dono[e][0] in novos or dono[e][1] in novos:
                continue
            meio = len(pontos)
            forcados.append(meio)
            pontos.append(((pontos[e[0]][0] + pontos[e[1]][0]) / 2, (pontos[e[0]][1] + pontos[e[1]][1]) / 2))
            for i in dono[e]:
                t = triangulos[i]
                k = next(k for k in range(3) if {t[k], t[(k + 1) % 3]} == set(e))
                a, b, c = t[k], t[(k + 1) % 3], t[(k + 2) % 3]
                novos[i] = [(a, meio, c), (meio, b, c)]
        triangulos = [t for i, t in enumerate(triangulos) if i not in novos] + [t for i in sorted(novos) for t in novos[i]]
    return np.asarray(pontos), triangulos, forcados


ESPESSURA_NO_ESTRANGULAMENTO = 0.004


def solido_entre(lacos, passo, frente, tras, para_blender):
    """Volume fechado entre as superfícies frente(px) e tras(px) (profundidade) sobre o interior dos laços.

    Onde a espessura é zero (borda fina) frente e trás compartilham o vértice; onde não é (corte de emenda),
    nasce uma parede. Devolve (vértices no Blender, faces, tipo de cada face: 0 frente, 1 trás, 2 parede).
    """
    pontos, triangulos = triangular(lacos, passo)
    if not triangulos:
        return [], [], []
    pontos, triangulos, forcados = dividir_cordas(pontos, triangulos, lambda p: frente(p) - tras(p))
    wf, wb = frente(pontos), tras(pontos)
    falta = np.zeros(len(pontos))
    falta[forcados] = np.maximum(ESPESSURA_NO_ESTRANGULAMENTO - (wf - wb)[forcados], 0.0)
    wf, wb = wf + falta / 2, wb - falta / 2
    soldado = (wf - wb) < 1e-5
    wb = np.where(soldado, wf, wb)
    triangulos = [t for t in triangulos if not (soldado[t[0]] and soldado[t[1]] and soldado[t[2]])]
    n = len(pontos)
    costas = np.arange(n)
    livres = np.nonzero(~soldado)[0]
    costas[livres] = n + np.arange(len(livres))
    vertices = list(para_blender(pontos, wf)) + list(para_blender(pontos[livres], wb[livres]))
    faces, tipos = [], []
    for a, b, c in triangulos:
        faces += [(a, b, c), (int(costas[c]), int(costas[b]), int(costas[a]))]
        tipos += [0, 1]
    dono = arestas_dos_triangulos(triangulos)
    for a, b, c in triangulos:
        for p, q in ((a, b), (b, c), (c, a)):
            if len(dono[(min(p, q), max(p, q))]) != 1 or (soldado[p] and soldado[q]):
                continue
            parede = list(dict.fromkeys([q, p, int(costas[p]), int(costas[q])]))
            faces.append(tuple(parede))
            tipos.append(2)
    return vertices, faces, tipos


def tubo(eixo, raios, lados, ponta=2.0):
    """Tubo facetado ao longo do eixo (n,3), com meia-esquadria nas dobras (quina viva) e ponta em cone."""
    eixo = np.asarray(eixo, dtype=np.float64)
    raios = np.asarray(raios, dtype=np.float64)
    fica = [0]
    for i in range(1, len(eixo)):
        if np.linalg.norm(eixo[i] - eixo[fica[-1]]) > 1e-5:
            fica.append(i)
    eixo, raios = eixo[fica], raios[fica]
    if len(eixo) < 2:
        return [], []
    direcoes = np.diff(eixo, axis=0)
    direcoes /= np.linalg.norm(direcoes, axis=1)[:, None]
    referencia = np.array([0.0, -1.0, 0.0])
    if abs(float(direcoes[0] @ referencia)) > 0.9:
        referencia = np.array([1.0, 0.0, 0.0])
    e1 = referencia - (referencia @ direcoes[0]) * direcoes[0]
    e1 /= np.linalg.norm(e1)
    e2 = np.cross(direcoes[0], e1)
    base = [math.cos(2 * math.pi * k / lados) * e1 + math.sin(2 * math.pi * k / lados) * e2 for k in range(lados)]
    vertices = []
    ultimo = len(eixo) - 1
    for i in range(len(eixo)):
        anterior = direcoes[max(0, i - 1)]
        plano = anterior
        if 0 < i < ultimo:
            soma = anterior + direcoes[i]
            if np.linalg.norm(soma) > 1e-6:
                plano = soma / np.linalg.norm(soma)
        anel = []
        for u in base:
            o = u * raios[i]
            inclinacao = float(anterior @ plano)
            desliza = -float(o @ plano) / inclinacao if abs(inclinacao) > 0.3 else 0.0
            desliza = min(1.5 * raios[i], max(-1.5 * raios[i], desliza))
            anel.append(eixo[i] + o + desliza * anterior)
        vertices += anel
        if 0 < i < ultimo:
            d = direcoes[i]
            nova = []
            for k, u in enumerate(base):
                o = anel[k] - eixo[i]
                o = o - (o @ d) * d
                tamanho = np.linalg.norm(o)
                nova.append(o / tamanho if tamanho > 1e-9 else u)
            base = nova
    centro = len(vertices)
    vertices.append(eixo[0])
    bico = len(vertices)
    vertices.append(eixo[-1] + direcoes[-1] * raios[-1] * ponta)
    faces = []
    for i in range(ultimo):
        for k in range(lados):
            a, b = i * lados + k, i * lados + (k + 1) % lados
            faces.append((a, b, b + lados, a + lados))
    for k in range(lados):
        faces.append((centro, (k + 1) % lados, k))
        faces.append((bico, ultimo * lados + k, ultimo * lados + (k + 1) % lados))
    return [tuple(float(c) for c in v) for v in vertices], faces


def juntar_malhas(partes):
    """Concatena (vértices, faces) de várias partes numa malha só."""
    vertices, faces = [], []
    for vs, fs in partes:
        base = len(vertices)
        vertices += list(vs)
        faces += [tuple(base + k for k in f) for f in fs]
    return vertices, faces


def criar_objeto(nome, vertices, faces, materiais, indices=None, liso=True):
    malha = bpy.data.meshes.new(nome)
    bm = bmesh.new()
    vs = [bm.verts.new(v) for v in vertices]
    for i, f in enumerate(faces):
        try:
            face = bm.faces.new([vs[k] for k in f])
        except ValueError:
            continue
        face.smooth = liso
        face.material_index = indices[i] if indices else 0
    soltos = [v for v in bm.verts if not v.link_faces]
    if soltos:
        bmesh.ops.delete(bm, geom=soltos, context="VERTS")
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.to_mesh(malha)
    bm.free()
    for material in materiais:
        malha.materials.append(material)
    objeto = bpy.data.objects.new(nome, malha)
    bpy.context.scene.collection.objects.link(objeto)
    return objeto


def cor_linear(hexa):
    def linear(c):
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

    return tuple(linear(int(hexa[i : i + 2], 16) / 255.0) for i in (1, 3, 5)) + (1.0,)


def material_de_relevo(nome):
    """Emissão pura que mostra o volume: de frente azul médio, rasante claro, vale escuro (atributo 'vale' do vértice)."""
    material = bpy.data.materials.new(nome)
    try:
        material.use_nodes = True
    except (AttributeError, TypeError):
        pass
    nos, elos = material.node_tree.nodes, material.node_tree.links
    nos.clear()
    saida, emissao = nos.new("ShaderNodeOutputMaterial"), nos.new("ShaderNodeEmission")
    elos.new(emissao.outputs[0], saida.inputs[0])

    def mistura(cor_a, cor_b):
        no = nos.new("ShaderNodeMix")
        no.data_type = "RGBA"
        cores = [s for s in no.inputs if s.type == "RGBA" and s.enabled]
        fator = next(s for s in no.inputs if s.type == "VALUE" and s.enabled)
        for entrada, cor in zip(cores, (cor_a, cor_b)):
            if cor is not None:
                entrada.default_value = cor_linear(cor)
        return cores, fator, next(s for s in no.outputs if s.type == "RGBA" and s.enabled)

    angulo = nos.new("ShaderNodeLayerWeight")
    angulo.inputs[0].default_value = PESO_DA_COR_RASANTE
    _, fator_da_borda, cor_do_angulo = mistura(COR_DE_FRENTE, COR_RASANTE)
    elos.new(next(s for s in angulo.outputs if s.identifier == "Facing"), fator_da_borda)
    atributo = nos.new("ShaderNodeAttribute")
    atributo.attribute_name = "vale"
    cores, fator_do_vale, cor_final = mistura(None, COR_DO_VALE)
    elos.new(cor_do_angulo, cores[0])
    saidas = {s.identifier: s for s in atributo.outputs}
    elos.new(saidas.get("Fac") or next(s for s in atributo.outputs if s.type == "VALUE"), fator_do_vale)
    elos.new(cor_final, emissao.inputs["Color"])
    return material


def material_de_emissao(nome, cor_do_miolo, cor_da_borda=None, peso_da_borda=0.4):
    """Emissão pura (sem luz). Com cor de borda, mistura pelo ângulo da face com a vista (borda mais clara)."""
    material = bpy.data.materials.new(nome)
    try:
        material.use_nodes = True
    except (AttributeError, TypeError):
        pass
    nos, elos = material.node_tree.nodes, material.node_tree.links
    nos.clear()
    saida = nos.new("ShaderNodeOutputMaterial")
    emissao = nos.new("ShaderNodeEmission")
    emissao.inputs["Color"].default_value = cor_linear(cor_do_miolo)
    elos.new(emissao.outputs[0], saida.inputs[0])
    if cor_da_borda is not None:
        angulo = nos.new("ShaderNodeLayerWeight")
        angulo.inputs[0].default_value = peso_da_borda
        mistura = nos.new("ShaderNodeMix")
        mistura.data_type = "RGBA"
        cores = [s for s in mistura.inputs if s.type == "RGBA" and s.enabled]
        fator = next(s for s in mistura.inputs if s.type == "VALUE" and s.enabled)
        cores[0].default_value = cor_linear(cor_do_miolo)
        cores[1].default_value = cor_linear(cor_da_borda)
        elos.new(next(s for s in angulo.outputs if s.identifier == "Facing"), fator)
        elos.new(next(s for s in mistura.outputs if s.type == "RGBA" and s.enabled), emissao.inputs["Color"])
    return material


# ================================ MONTAGEM ====================================
PASSO_DO_TUBO_PX = 28.0
MARGEM_DA_BORDA_PX = 1.5  # o contorno simplificado erra até isso: abaixo disso a espessura é zero
TOQUE_ENTRE_RISCOS_PX = 8.0  # riscos da galhada mais próximos que isso são o mesmo feixe
RECUO_NO_TOQUE_PX = 12.0  # o tubo de uma peça fina para a essa distância do risco de OUTRA peça fina
FOLGA_RELATIVA_DO_TUBO = 1.45  # o tubo assenta com 45% do raio de folga sobre o relevo (cobre o relevo íngreme da variante B)


def trecho(pontos, valores, de, ate):
    """O pedaço do traço entre os comprimentos `de` e `ate` (px), com os vértices do meio."""
    arco = np.concatenate([[0.0], np.cumsum(np.hypot(*np.diff(pontos, axis=0).T))])

    def em(s):
        i = min(max(int(np.searchsorted(arco, s, side="right")) - 1, 0), len(pontos) - 2)
        f = (s - arco[i]) / max(arco[i + 1] - arco[i], 1e-9)
        return pontos[i] + (pontos[i + 1] - pontos[i]) * f, valores[i] + (valores[i + 1] - valores[i]) * f

    (pa, va), (pb, vb) = em(de), em(ate)
    meio = [k for k in range(len(pontos)) if de + 1e-6 < arco[k] < ate - 1e-6]
    return np.vstack([pa] + [pontos[k] for k in meio] + [pb]), np.vstack([va] + [valores[k] for k in meio] + [vb])


def subdividir(pontos, valores, passo):
    """Pontos intermediários nos trechos compridos (os vértices do traço ficam). Devolve (pontos, valores)."""
    saida_p, saida_v = [], []
    for i in range(len(pontos) - 1):
        partes = max(1, math.ceil(float(np.hypot(*(pontos[i + 1] - pontos[i]))) / passo))
        for k in range(partes):
            f = k / partes
            saida_p.append(pontos[i] + (pontos[i + 1] - pontos[i]) * f)
            saida_v.append(valores[i] + (valores[i + 1] - valores[i]) * f)
    saida_p.append(pontos[-1])
    saida_v.append(valores[-1])
    return np.asarray(saida_p), np.asarray(saida_v)


def cortar_traco(curva, valores, rotulo_de):
    """Corta o traço onde muda de peça. Devolve [(peça, pontos, valores, é a ponta final do traço)]."""
    params = []
    for i in range(len(curva) - 1):
        partes = max(1, math.ceil(float(np.hypot(*(curva[i + 1] - curva[i]))) / 3.0))
        params += [i + k / partes for k in range(partes)]
    params.append(float(len(curva) - 1))

    def em(vetor, t):
        i = min(int(t), len(curva) - 2)
        return vetor[i] + (vetor[i + 1] - vetor[i]) * (t - i)

    amostras = np.asarray([em(curva, t) for t in params])
    rotulos = rotulo_de(amostras)
    arco = np.concatenate([[0.0], np.cumsum(np.hypot(*np.diff(amostras, axis=0).T))])
    corridas = []
    for i, rotulo in enumerate(rotulos):
        if corridas and corridas[-1][0] == rotulo:
            corridas[-1][2] = i
        else:
            corridas.append([rotulo, i, i])
    while len(corridas) > 1:
        tamanhos = [arco[min(c[2] + 1, len(arco) - 1)] - arco[c[1]] for c in corridas]
        curto = min(range(len(corridas)), key=lambda k: tamanhos[k])
        if tamanhos[curto] >= FRAGMENTO_MINIMO_PX:
            break
        alvo = max([k for k in (curto - 1, curto + 1) if 0 <= k < len(corridas)], key=lambda k: tamanhos[k])
        corridas[alvo][1] = min(corridas[alvo][1], corridas[curto][1])
        corridas[alvo][2] = max(corridas[alvo][2], corridas[curto][2])
        del corridas[curto]
        juntas = []
        for c in corridas:
            if juntas and juntas[-1][0] == c[0]:
                juntas[-1][2] = c[2]
            else:
                juntas.append(c)
        corridas = juntas
    fragmentos = []
    t_inicio = 0.0
    for k, (rotulo, _, ultimo) in enumerate(corridas):
        final = k == len(corridas) - 1
        t_fim = params[-1] if final else (params[ultimo] + params[ultimo + 1]) / 2
        ts = [t_inicio] + [float(j) for j in range(int(t_inicio) + 1, math.ceil(t_fim)) if t_inicio < j < t_fim] + [t_fim]
        fragmentos.append((rotulo, np.asarray([em(curva, t) for t in ts]), np.asarray([em(valores, t) for t in ts]), final))
        t_inicio = t_fim
    return fragmentos


def contar(objeto):
    """(vértices, triângulos, arestas que não têm exatamente 2 faces) da malha do objeto."""
    bm = bmesh.new()
    bm.from_mesh(objeto.data)
    saida = (len(bm.verts), sum(len(f.verts) - 2 for f in bm.faces), sum(1 for e in bm.edges if len(e.link_faces) != 2))
    bm.free()
    return saida


def main():
    argumentos = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    variante = "a"
    if "--variante" in argumentos:
        posicao = argumentos.index("--variante")
        variante = argumentos[posicao + 1].lower()
        del argumentos[posicao : posicao + 2]
    globals().update(VARIANTES[variante])  # os parâmetros da variante valem para toda a montagem
    print("MODELO variante", variante)
    if len(argumentos) != 4:
        raise SystemExit(__doc__)
    caminho_do_traco, caminho_da_referencia, caminho_do_blend, caminho_das_pecas = argumentos
    with open(caminho_do_traco, encoding="utf-8") as arquivo:
        dados = json.load(arquivo)
    (cx, cy), alt = dados["origem"]["centroPx"], dados["origem"]["alturaPx"]
    forma = (int(dados["origem"]["alturaDaImagemPx"]), int(dados["origem"]["larguraPx"]))

    def em_px(normal):
        p = np.asarray(normal, dtype=np.float64).reshape(-1, 2)
        return np.column_stack([p[:, 0] * alt + cx, cy - p[:, 1] * alt])

    def para_blender(px, w):
        px = np.asarray(px, dtype=np.float64).reshape(-1, 2)
        w = np.broadcast_to(np.asarray(w, dtype=np.float64), (len(px),))
        return [((float(x) - cx) / alt, -float(z), (cy - float(y)) / alt) for (x, y), z in zip(px, w)]

    def para_modelo(px, w):
        return [(x, z, -y) for x, y, z in para_blender(px, w)]

    curvas = [em_px(t["pontos"]) for t in dados["tracos"]]
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete()

    # 1. silhueta e máscaras das peças grossas
    silhueta = erodir(~inundar_de_fora(~banda_dos_tracos(curvas, FOLGA_DO_FECHO_PX, forma)), FOLGA_DO_FECHO_PX)

    def repartir(regioes):
        resto, mascaras = silhueta.copy(), {}
        for nome, poligono in regioes:
            mascaras[nome] = resto & mascara_do_poligono(poligono, forma)
            resto &= ~mascaras[nome]
        return mascaras

    mascaras = {**repartir(REGIOES_DA_CAMADA_DO_CORPO), **repartir(REGIOES_DA_CAMADA_DA_CABECA)}
    lacos = {nome: lacos_da_mascara(m) for nome, m in mascaras.items()}
    uniao_do_corpo = np.any([mascaras[n] for n in PECAS_GROSSAS_DO_CORPO], axis=0)
    uniao_da_cabeca = np.any([mascaras[n] for n in PECAS_GROSSAS_DA_CABECA], axis=0)
    lacos_do_corpo, lacos_da_cabeca = lacos_da_mascara(uniao_do_corpo), lacos_da_mascara(uniao_da_cabeca)
    borda_do_corpo, borda_da_cabeca = segmentos_dos_lacos(lacos_do_corpo), segmentos_dos_lacos(lacos_da_cabeca)

    # 2. campos de profundidade
    campo_do_corpo = CampoSuave([(a[1], a[2]) for a in ANCORAS_DO_CORPO], [(a[3], a[4]) for a in ANCORAS_DO_CORPO])
    campo_da_cabeca = CampoSuave([(a[1], a[2]) for a in ANCORAS_DA_CABECA], [(a[3],) for a in ANCORAS_DA_CABECA])

    def perfil(px, lacos_do_grupo, borda, raio):
        """0 na borda da silhueta do grupo, 1 no miolo (parábola: quina na borda, sem virar balão)."""
        d = np.maximum(distancia_aos_segmentos(px, *borda) - MARGEM_DA_BORDA_PX, 0.0) / alt
        t = np.clip(np.where(dentro_dos_lacos(px, lacos_do_grupo), d, 0.0) / raio, 0.0, 1.0)
        return 1.0 - (1.0 - t) ** 2

    def corpo(px):
        v = campo_do_corpo(px)
        meia = np.clip(v[:, 1], ESPESSURA_MINIMA_DO_CORPO, ESPESSURA_MAXIMA_DO_CORPO)
        return v[:, 0], meia * perfil(px, lacos_do_corpo, borda_do_corpo, RAIO_DO_BISEL_DO_CORPO)

    def frente_do_corpo(px):
        base, h = corpo(px)
        return base + h

    def tras_do_corpo(px):
        base, h = corpo(px)
        return base - h * FATOR_DE_TRAS_DO_CORPO

    def apoio(px):
        return frente_do_corpo(px) + VAO_ENTRE_CABECA_E_CORPO

    def frente_da_cabeca(px):
        altura = np.maximum(campo_da_cabeca(px)[:, 0], ALTURA_MINIMA_DA_CABECA)
        return apoio(px) + altura * perfil(px, lacos_da_cabeca, borda_da_cabeca, RAIO_DO_BISEL_DA_CABECA)

    def topo(px):
        px = np.asarray(px, dtype=np.float64).reshape(-1, 2)
        return np.where(dentro_dos_lacos(px, lacos_da_cabeca), frente_da_cabeca(px), frente_do_corpo(px))

    # 3. peças grossas
    def pintar_vale(objeto):
        """Grava em cada vértice da frente quanto ele está num vale (relevo em volta mais alto): atributo 'vale', 0 a 1."""
        malha = objeto.data
        co = np.empty(len(malha.vertices) * 3, dtype=np.float32)
        malha.vertices.foreach_get("co", co)
        co = co.reshape(-1, 3).astype(np.float64)
        px, w = np.column_stack([co[:, 0] * alt + cx, cy - co[:, 2] * alt]), -co[:, 1]
        soma, vezes = np.zeros(len(px)), 0
        for raio in RAIOS_DO_VALE_PX:
            for angulo in np.linspace(0.0, 2 * math.pi, 8, endpoint=False):
                q = px + raio * np.array([math.cos(angulo), math.sin(angulo)])
                mais_alto = np.clip(topo(q) - w, -ALTURA_DO_VALE, ALTURA_DO_VALE)
                # fora da silhueta não há relevo: conta como queda (a borda do bicho não é vale)
                mais_alto[~(dentro_dos_lacos(q, lacos_do_corpo) | dentro_dos_lacos(q, lacos_da_cabeca))] = -ALTURA_DO_VALE
                soma, vezes = soma + mais_alto, vezes + 1
        # (o vértice coberto por outra peça fica escuro de propósito: a cor interpola até o pé do relevo, que é o vale)
        vale = np.clip(soma / vezes / (0.5 * ALTURA_DO_VALE), 0.0, 1.0)
        atributo = malha.attributes.new("vale", "FLOAT", "POINT")
        atributo.data.foreach_set("value", vale.astype(np.float32))

    material_do_corpo = material_de_relevo("corpo")
    material_da_boca = material_de_emissao("boca", COR_DA_BOCA)
    material_da_linha = material_de_emissao("linha", COR_DA_LINHA, COR_DO_HALO, 0.6)
    objetos, arvores, pecas = {}, {}, {}

    def registrar(nome, objeto, tipo, metodo, espessura, pivo_px, pivo_z, pai=None):
        vertices, triangulos, abertas = contar(objeto)
        zs = [-v.co.y for v in objeto.data.vertices]
        objetos[nome] = objeto
        pecas[nome] = {
            "nome": nome, "tipo": tipo, "metodo": metodo, "pai": PAI_SUGERIDO.get(nome, pai),
            "pivo": [round((pivo_px[0] - cx) / alt, 5), round((cy - pivo_px[1]) / alt, 5), round(float(pivo_z), 5)],
            "profundidade": round(float(np.mean(zs)), 5), "profundidadeMin": round(min(zs), 5), "profundidadeMax": round(max(zs), 5),
            "espessura": espessura, "vertices": vertices, "triangulos": triangulos, "arestasAbertas": abertas,
            "objeto": objeto.name, "tracos": [],
        }  # fmt: skip
        print(f"PECA {nome:18s} {tipo:6s} v={vertices:5d} t={triangulos:5d} abertas={abertas} z={min(zs):+.3f}..{max(zs):+.3f}")
        if abertas:
            bm = bmesh.new()
            bm.from_mesh(objeto.data)
            ruins = [e for e in bm.edges if len(e.link_faces) != 2]
            for e in ruins[:6]:
                a, b = e.verts[0].co, e.verts[1].co
                print(f"  ABERTA faces={len(e.link_faces)} px=({a.x * alt + cx:.1f},{cy - a.z * alt:.1f})-({b.x * alt + cx:.1f},{cy - b.z * alt:.1f}) z={-a.y:+.4f},{-b.y:+.4f}")
            bm.free()

    for nome in PECAS_GROSSAS_DO_CORPO + PECAS_GROSSAS_DA_CABECA:
        da_cabeca = nome in PECAS_GROSSAS_DA_CABECA
        frente, tras = (frente_da_cabeca, apoio) if da_cabeca else (frente_do_corpo, tras_do_corpo)
        passo = PASSO_DA_MALHA_PX.get(nome, PASSO_PADRAO_DA_MALHA_PX)
        vs, fs, tipos = solido_entre(lacos[nome], passo, frente, tras, para_blender)
        if not fs:
            print("PECA", nome, "sem malha (a região não fecha nada)")
            continue
        materiais = [material_do_corpo, material_da_boca] if da_cabeca else [material_do_corpo]
        objeto = criar_objeto(nome, vs, fs, materiais, [1 if t == 2 and da_cabeca else 0 for t in tipos])
        pintar_vale(objeto)
        arvores[nome] = BVHTree.FromPolygons([Vector(v) for v in vs], fs)
        ys, xs = np.nonzero(mascaras[nome][::3, ::3])
        amostra = np.column_stack([xs * 3.0, ys * 3.0])
        espessura = round(float((frente(amostra) - tras(amostra)).max()), 5)
        pivo = PIVO_SUGERIDO_PX[nome]
        pivo_z = (apoio if da_cabeca else lambda p: corpo(p)[0])(np.asarray([pivo], dtype=np.float64))[0]
        registrar(nome, objeto, "grossa", "silhueta do desenho inflada (volume fechado entre frente e trás)", espessura, pivo, pivo_z)

    # 4. boca: malha escura dentro do vão, atrás dos dentes
    mascara_da_boca = erodir(uniao_da_cabeca, 6) & mascara_do_poligono(REGIAO_DA_BOCA, forma)
    vs, fs, _ = solido_entre(
        lacos_da_mascara(mascara_da_boca), PASSO_DA_MALHA_PX["boca"],
        lambda p: frente_do_corpo(p) + BOCA_FRENTE, lambda p: frente_do_corpo(p) + BOCA_TRAS, para_blender,
    )  # fmt: skip
    if fs:
        pivo = PIVO_SUGERIDO_PX["boca"]
        registrar("boca", criar_objeto("boca", vs, fs, [material_da_boca]), "boca", "placa escura no vão entre cabeça e corpo; as tampas do corte da boca também são escuras",
                  round(BOCA_FRENTE - BOCA_TRAS, 5), pivo, apoio(np.asarray([pivo], dtype=np.float64))[0])  # fmt: skip

    # 5. traços: cada pedaço vai para uma peça
    ordem = REGIOES_FINAS + REGIOES_DA_CAMADA_DA_CABECA + REGIOES_DA_CAMADA_DO_CORPO[:4] + [("galhada", REGIAO_DA_GALHADA)] + REGIOES_DA_CAMADA_DO_CORPO[4:]

    def rotulo_de(px):
        rotulos = np.full(len(px), "galhada", dtype=object)
        livre = np.ones(len(px), dtype=bool)
        for nome, poligono in ordem:
            aqui = livre & dentro_do_poligono(px, poligono)
            rotulos[aqui] = nome
            livre &= ~aqui
        return list(rotulos)

    fragmentos = []
    for indice, (traco, curva) in enumerate(zip(dados["tracos"], curvas)):
        valores = np.column_stack([traco["larguras"], traco["chegadas"]])
        for peca, pontos, vals, final in cortar_traco(curva, valores, rotulo_de):
            if peca in mascaras:
                # traço solto (não encosta na silhueta da peça grossa) vira peça fina: não pode flutuar
                amostra, _ = subdividir(pontos, vals, 4.0)
                perto = dentro_dos_lacos(amostra, lacos[peca]) | (distancia_aos_segmentos(amostra, *segmentos_dos_lacos(lacos[peca])) <= 5.0)
                if peca not in arvores or perto.mean() < 0.5:
                    peca = "galhada"
            fragmentos.append({"indice": indice, "parte": traco["parte"], "peca": peca, "pontos": pontos, "valores": vals, "final": final})

    # feixes da galhada: riscos que se tocam ficam no mesmo feixe (o galho anda com o tronco)
    galhos = [f for f in fragmentos if f["peca"] == "galhada"]
    densos = [subdividir(f["pontos"], f["valores"], 4.0)[0] for f in galhos]
    grupo = list(range(len(galhos)))

    def raiz(i):
        while grupo[i] != i:
            i = grupo[i]
        return i

    for i in range(len(galhos)):
        for j in range(i + 1, len(galhos)):
            if raiz(i) != raiz(j) and float(((densos[i][:, None] - densos[j][None]) ** 2).sum(axis=2).min()) <= TOQUE_ENTRE_RISCOS_PX**2:
                grupo[raiz(j)] = raiz(i)
    for k in sorted({raiz(i) for i in range(len(galhos))}):
        do_grupo = [i for i in range(len(galhos)) if raiz(i) == k]
        juntos = np.vstack([densos[i] for i in do_grupo])
        base_x = juntos[int(np.argmax(juntos[:, 1]))][0]
        for i in do_grupo:
            galhos[i]["peca"] = f"galhada_{1 + sum(base_x >= limite for limite in LIMITES_DOS_FEIXES_PX)}"

    # onde riscos de peças finas DIFERENTES se tocam, o tubo recua (a linha fica inteira): um não atravessa o outro
    finos = [f for f in fragmentos if f["peca"] not in mascaras]
    densos = [subdividir(f["pontos"], f["valores"], 4.0)[0] for f in finos]
    for i, frag in enumerate(finos):
        outros = [densos[j] for j in range(len(finos)) if finos[j]["peca"] != frag["peca"]]
        arco = np.concatenate([[0.0], np.cumsum(np.hypot(*np.diff(densos[i], axis=0).T))])
        livre = np.ones(len(arco), dtype=bool)
        if outros:
            livre = ((densos[i][:, None] - np.vstack(outros)[None]) ** 2).sum(axis=2).min(axis=1) >= RECUO_NO_TOQUE_PX**2
        i0, i1 = 0, len(arco) - 1
        while i0 < i1 and not livre[i0]:
            i0 += 1
        while i1 > i0 and not livre[i1]:
            i1 -= 1
        if arco[i1] - arco[i0] < 2 * RECUO_NO_TOQUE_PX:
            i0, i1 = 0, len(arco) - 1
        frag["tubo_de"], frag["tubo_ate"], frag["comprimento"] = float(arco[i0]), float(arco[i1]), float(arco[-1])

    def assentar_tubo(px, raios):
        """Profundidade do eixo para o tubo encostar no relevo sem atravessar (esfera de raio r sobre a superfície)."""
        w = np.full(len(px), -np.inf)
        for fracao in (0.0, 0.55, 1.0):
            for angulo in np.linspace(0.0, 2 * math.pi, 8, endpoint=False) if fracao else [0.0]:
                desvio = np.column_stack([math.cos(angulo) * raios, math.sin(angulo) * raios]) * fracao * alt
                w = np.maximum(w, topo(px + desvio) + raios * FOLGA_RELATIVA_DO_TUBO * math.sqrt(1.0 - fracao**2))
        return w

    # amostra todos os tubos de uma vez (o relevo é consultado em lote)
    for frag in finos:
        antes = trecho(frag["pontos"], frag["valores"], 0.0, frag["tubo_de"])
        meio = subdividir(*trecho(frag["pontos"], frag["valores"], frag["tubo_de"], frag["tubo_ate"]), PASSO_DO_TUBO_PX)
        depois = trecho(frag["pontos"], frag["valores"], frag["tubo_ate"], frag["comprimento"])
        frag["n_antes"] = len(antes[0]) - 1 if frag["tubo_de"] > 0 else 0
        frag["n_depois"] = len(depois[0]) - 1 if frag["tubo_ate"] < frag["comprimento"] else 0
        frag["px"] = np.vstack([antes[0][: frag["n_antes"]], meio[0], depois[0][len(depois[0]) - frag["n_depois"] :]])
        frag["vals"] = np.vstack([antes[1][: frag["n_antes"]], meio[1], depois[1][len(depois[1]) - frag["n_depois"] :]])
        raios = np.clip(frag["vals"][:, 0] * FATOR_DO_RAIO_DO_TUBO, RAIO_MINIMO_DO_TUBO, RAIO_MAXIMO_DO_TUBO)
        if frag["final"]:
            arco = np.concatenate([[0.0], np.cumsum(np.hypot(*np.diff(frag["px"], axis=0).T))])
            afina = np.clip((arco / max(arco[-1], 1e-9) - INICIO_DO_AFINAMENTO) / (1.0 - INICIO_DO_AFINAMENTO), 0.0, 1.0)
            raios = raios + (RAIO_DA_PONTA_DO_TUBO - raios) * afina
        frag["raios"] = raios
    if finos:
        todos_px, todos_r = np.vstack([f["px"] for f in finos]), np.concatenate([f["raios"] for f in finos])
        todos_w = assentar_tubo(todos_px, todos_r)
        inicio = np.cumsum([0] + [len(f["px"]) for f in finos])
        de = np.concatenate([np.arange(inicio[k], inicio[k + 1] - 1) for k in range(len(finos))])
        falta = np.zeros(len(de))
        for f in (0.25, 0.5, 0.75):  # o trecho reto entre duas amostras também não pode atravessar o relevo
            no_meio = assentar_tubo(todos_px[de] + (todos_px[de + 1] - todos_px[de]) * f, todos_r[de] + (todos_r[de + 1] - todos_r[de]) * f)
            falta = np.maximum(falta, no_meio - (todos_w[de] + (todos_w[de + 1] - todos_w[de]) * f))
        sobe = np.zeros(len(todos_w))
        np.maximum.at(sobe, de, falta)
        np.maximum.at(sobe, de + 1, falta)
        todos_w = todos_w + sobe
        for k, frag in enumerate(finos):
            frag["w"] = todos_w[inicio[k] : inicio[k + 1]]

    # 6. peças finas (tubos) e linhas
    partes_finas, partes_de_linha, eixos, saida_dos_tracos = {}, {}, [], []
    for frag in fragmentos:
        peca, fina = frag["peca"], frag["peca"] not in mascaras
        registro = {"indice": frag["indice"], "parte": frag["parte"], "peca": peca, "fechado": False}
        if fina:
            px, vals, raios, w = frag["px"], frag["vals"], frag["raios"], frag["w"]
            a, b = frag["n_antes"], len(px) - frag["n_depois"]
            # o tubo pula os vértices colados demais (zigue-zague miúdo): senão as dobras se atravessam e o tubo estrangula
            fica = [a]
            for k in range(a + 1, b - 1):
                if float(np.hypot(*(px[k] - px[fica[-1]]))) >= ESPACO_MINIMO_DO_TUBO_PX:
                    fica.append(k)
            if len(fica) > 1 and float(np.hypot(*(px[b - 1] - px[fica[-1]]))) < ESPACO_MINIMO_DO_TUBO_PX:
                fica.pop()
            fica.append(b - 1)
            partes_finas.setdefault(peca, []).append(tubo(para_blender(px[fica], w[fica]), raios[fica], LADOS_DO_TUBO))
            # a linha fica inteira (todos os vértices do traço), sempre por cima do tubo
            arco = np.concatenate([[0.0], np.cumsum(np.hypot(*np.diff(px, axis=0).T))])
            w_da_linha = np.maximum(w, np.interp(arco, arco[fica], w[fica])) + raios + FOLGA_DA_LINHA
            registro["eixo3d"] = [round(c, 5) for p in para_modelo(px[fica], w[fica]) for c in p]
            registro["raios"] = [round(float(r), 5) for r in raios[fica]]
        else:
            px, vals = subdividir(frag["pontos"], frag["valores"], PASSO_DA_LINHA_PX)
            w_da_linha = topo(px)
            for k, (x, _, z) in enumerate(para_blender(px, 0.0)):
                toque = arvores[peca].ray_cast(Vector((x, -5.0, z)), Vector((0.0, 1.0, 0.0)))
                if toque[0] is not None:
                    w_da_linha[k] = -toque[0].y
            w_da_linha = w_da_linha + FOLGA_DA_LINHA
        linha = para_blender(px, w_da_linha)
        partes_de_linha.setdefault(peca, []).append(tubo(linha, np.full(len(px), RAIO_DA_LINHA), LADOS_DA_LINHA, ponta=1.0))
        eixos.append(linha)
        registro["pontos3d"] = [round(c, 5) for p in para_modelo(px, w_da_linha) for c in p]
        registro["larguras"] = [round(float(v), 5) for v in vals[:, 0]]
        registro["chegadas"] = [round(float(v), 4) for v in vals[:, 1]]
        saida_dos_tracos.append(registro)

    for nome in sorted(partes_finas):
        vs, fs = juntar_malhas(partes_finas[nome])
        bases = np.asarray([f["pontos"][0] for f in fragmentos if f["peca"] == nome])
        pivo = PIVO_SUGERIDO_PX.get(nome, tuple(bases.mean(axis=0)))
        pai = "cabeca" if nome in ("galhada_3", "galhada_4") else "corpo"
        registrar(nome, criar_objeto(nome, vs, fs, [material_do_corpo], liso=False), "fina", "tubo facetado ao longo do traço, quina viva, ponta afinada",
                  round(2 * RAIO_DA_PONTA_DO_TUBO, 5), pivo, topo(np.asarray([pivo], dtype=np.float64))[0], pai)  # fmt: skip
    for nome in sorted(partes_de_linha):
        vs, fs = juntar_malhas(partes_de_linha[nome])
        objeto = criar_objeto(f"linhas_{nome}", vs, fs, [material_da_linha])
        if nome in objetos:
            objeto.parent = objetos[nome]
            pecas[nome]["objetoDasLinhas"] = objeto.name
    for i, registro in enumerate(saida_dos_tracos):
        if registro["peca"] in pecas:
            pecas[registro["peca"]]["tracos"].append(i)
    # os eixos das linhas, sem espessura: é contra eles que a prova B1 mede
    vertices_dos_eixos, arestas_dos_eixos = [], []
    for linha in eixos:
        base = len(vertices_dos_eixos)
        vertices_dos_eixos += linha
        arestas_dos_eixos += [(base + k, base + k + 1) for k in range(len(linha) - 1)]
    malha_dos_eixos = bpy.data.meshes.new("eixos_das_linhas")
    malha_dos_eixos.from_pydata(vertices_dos_eixos, arestas_dos_eixos, [])
    objeto_dos_eixos = bpy.data.objects.new("eixos_das_linhas", malha_dos_eixos)
    bpy.context.scene.collection.objects.link(objeto_dos_eixos)
    objeto_dos_eixos.hide_render = True

    # 7. olho: amêndoa preta, íris vermelha e brilho, assentados na cabeça
    olho = dados["olho"]

    def lente(contorno_uv, centro_uv, folga, calota):
        px = np.column_stack([np.asarray(contorno_uv)[:, 0] * alt + cx, cy - np.asarray(contorno_uv)[:, 1] * alt])
        meio = np.asarray([[centro_uv[0] * alt + cx, cy - centro_uv[1] * alt]])
        n = len(px)
        vs = para_blender(px, topo(px) + folga) + para_blender(meio, topo(meio) + folga + calota) + para_blender(meio, topo(meio) + folga - 0.001)
        fs = [(n, k, (k + 1) % n) for k in range(n)] + [(n + 1, (k + 1) % n, k) for k in range(n)]
        return vs, fs

    def elipse(e, amendoa):
        giro = np.array([[math.cos(e["angulo"]), -math.sin(e["angulo"])], [math.sin(e["angulo"]), math.cos(e["angulo"])]])
        if amendoa:
            s = np.linspace(-1.0, 1.0, PONTOS_DO_OLHO // 2 + 1)
            local = np.vstack([np.column_stack([s, 1.0 - s**2]), np.column_stack([s[-2:0:-1], s[-2:0:-1] ** 2 - 1.0])])
        else:
            a = np.linspace(0.0, 2 * math.pi, PONTOS_DO_OLHO, endpoint=False)
            local = np.column_stack([np.cos(a), np.sin(a)])
        local = local * [e["meioEixoMaior"], e["meioEixoMenor"]]
        return local @ giro.T + [e["x"], e["y"]], (e["x"], e["y"])

    brilho = {"x": olho["brilho"]["x"], "y": olho["brilho"]["y"], "meioEixoMaior": olho["brilho"]["raio"] * 1.6, "meioEixoMenor": olho["brilho"]["raio"] * 1.6, "angulo": 0.0}
    camadas = [(olho["esclera"], True, COR_DA_ESCLERA), (olho["iris"], False, COR_DA_IRIS), (brilho, False, COR_DO_BRILHO)]
    partes, indices, materiais = [], [], []
    for k, (forma_do_olho, amendoa, cor) in enumerate(camadas):
        vs, fs = lente(*elipse(forma_do_olho, amendoa), FOLGA_DO_OLHO * (1 + 1.2 * k), 0.003)
        partes.append((vs, fs))
        indices += [k] * len(fs)
        materiais.append(material_de_emissao(f"olho_{k}", cor))
    vs, fs = juntar_malhas(partes)
    centro_do_olho = em_px([olho["x"], olho["y"]])[0]
    registrar("olho", criar_objeto("olho", vs, fs, materiais, indices), "olho", "amêndoa, íris e brilho como lentes finas assentadas na cabeça",
              round(FOLGA_DO_OLHO, 5), centro_do_olho, topo(centro_do_olho[None])[0])  # fmt: skip

    # 8. hierarquia sugerida, conferência com a referência e gravação
    for nome, peca in pecas.items():
        if peca["pai"] in objetos:
            objetos[nome].parent = objetos[peca["pai"]]
    conferencia = {"pixelsDaSilhueta": int(silhueta.sum())}
    try:
        imagem = bpy.data.images.load(caminho_da_referencia)
        cores = np.empty(imagem.size[0] * imagem.size[1] * 4, dtype=np.float32)
        imagem.pixels.foreach_get(cores)
        cores = cores.reshape(imagem.size[1], imagem.size[0], 4)[::-1]
        ciano = (cores[:, :, 1] > 150 / 255) & (cores[:, :, 1] - cores[:, :, 0] > 40 / 255)
        conferencia["silhuetaSobreCorpoCianoPct"] = round(float(ciano[silhueta].mean()) * 100, 2)
        bpy.data.images.remove(imagem)
    except (RuntimeError, ValueError) as erro:
        conferencia["erro"] = str(erro)
    saida = {
        "versao": 1,
        "eixos": "x para a direita, y para cima, z na direção de quem olha (profundidade); unidade = altura do Kirin (1.0 = alturaPx da origem); origem = centro da caixa do traço. No kirin.blend: X = x, Z = y, Y = -z (a câmera de frente fica em -Y).",
        "origem": dados["origem"],
        "dobradicaDaMandibula": {"eixo": [1, 0, 0], "ponto": pecas["mandibula"]["pivo"] if "mandibula" in pecas else None},
        "conferencia": conferencia,
        "pecas": list(pecas.values()),
        "tracos": saida_dos_tracos,
        "olho": {"centro": pecas["olho"]["pivo"], "dados2d": olho},
    }
    os.makedirs(os.path.dirname(os.path.abspath(caminho_das_pecas)), exist_ok=True)
    with open(caminho_das_pecas, "w", encoding="utf-8", newline="\n") as arquivo:
        json.dump(saida, arquivo, ensure_ascii=False, separators=(",", ":"))
        arquivo.write("\n")
    bpy.context.preferences.filepaths.save_version = 0  # sem kirin.blend1 ao regravar
    bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(caminho_do_blend))
    total = sum(p["vertices"] for p in pecas.values())
    print(f"MODELO pecas={len(pecas)} vertices={total} tracos={len(saida_dos_tracos)} conferencia={conferencia}")


if __name__ == "__main__":
    main()
