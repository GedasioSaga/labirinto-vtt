"""Etapa M2 do Kirin 3D: OSSOS e PESOS sobre as formas da M1 (nenhuma forma nova).

Uso (sem janela):
    blender --background --factory-startup --python armar.py -- <kirin.blend> <pecas.json> <traco.json> <kirin-armado.blend> <armacao.json> [--variante b] [--param NOME=valor]

O que sai:
 - kirin-armado.blend: o mesmo modelo com a armadura `ossos_do_kirin`, um grupo de vértices por osso em cada
   malha (peças, tubos das linhas, eixos das linhas) e o modificador de armadura. Dá para abrir e posar.
 - armacao.json: ossos (pai, matriz de repouso, limites), pesos de cada vértice e de cada ponto de linha
   (4 ossos, 4 pesos de 0 a 255 que somam 255), o olho em 3D, as emendas e as poses de teste.

EIXOS DOS OSSOS (a cena anima por número). Matriz de repouso no espaço do modelo (x direita, y cima, z para quem
olha). Em TODO osso o eixo local Y aponta ao longo do osso e:
 - X local = DOBRA. Ângulo positivo traz a ponta do osso para a câmera (na mandíbula: abre a boca);
 - Z local = balanço no plano do desenho. Positivo = anti-horário para quem olha de frente. Galhada, bigodes e
   crista estão assentados numa superfície curva: balançar só em Z faz parte deles entrar no corpo; some um pouco
   de X (levantar) junto, como na pose de teste "galhada 15° levantando 6°";
 - Y local = torção (nos ossos de eixos retos, raiz, corpo e cabeça: virar para os lados).
Os ângulos são Euler XYZ do three.js (`osso.rotation.set(x, y, z)`); no Blender isso é o modo 'ZYX'.

PESOS. São funções contínuas da posição no desenho, não da peça: dois vértices no mesmo lugar recebem o mesmo
peso, então a emenda entre corpo, patas e membros não abre.
 - camada do corpo: perto da emenda mistura corpo e primeiro osso do membro; dentro do membro a cadeia se
   reparte pela distância à emenda medida por dentro da malha;
 - camada da cabeça: é um relevo apoiado no corpo. A borda que está sobre o corpo fica COLADA nele e o miolo
   (focinho, olho, boca) acompanha o osso da cabeça. Sem isso, virar a cabeça afundava um lado no corpo;
 - mandíbula: inteira no osso da mandíbula; a placa escura da boca estica entre cabeça e mandíbula e fecha o
   fundo da cavidade em qualquer abertura;
 - peças finas e linhas: recebem os pesos da superfície onde estão assentadas; galhada, bigodes e crista
   têm ossos próprios: a galhada inteira, o bigode da raiz (na superfície) para a ponta, a crista no lugar do corpo.
"""
import colorsys
import heapq
import itertools
import json
import math
import os
import sys
from collections import Counter

import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import modelar  # as regiões e a geometria 2D são as da M1

# =============================== PARÂMETROS ===================================
# Distâncias em alturas do Kirin.

# --- cabeça (relevo colado no corpo)
RAIO_DA_COLA_DA_CABECA = 0.28  # da borda colada até o miolo que acompanha o osso por inteiro
FOLGA_DA_COLA_ATE_A_MANDIBULA = 0.24  # borda a menos que isso da mandíbula não cola: a boca fica rígida
ALTURA_DO_PIVO_DA_CABECA = 0.0  # 0 = no fundo do relevo, 1 = na frente (medido: mais alto estica mais as linhas no galope)
# --- boca
RECUO_DA_DOBRADICA = 0.08  # a dobradiça fica atrás do fundo do relevo: a boca abre de canto a canto
MEIA_FAIXA_DA_BOCA = 0.03  # a placa escura passa da cabeça para a mandíbula nesta distância do corte
# --- membros da camada do corpo: (sufixo do osso, fração do comprimento em que a junta fica, meia faixa da mistura)
MEIA_FAIXA_DO_OMBRO = 0.06
CADEIAS_DOS_MEMBROS = {
    "pata_frente_esq": (("ombro", 0.0, 0.0), ("cotovelo", 0.42, 0.08), ("garra", 0.76, 0.06)),
    "pata_frente_dir": (("ombro", 0.0, 0.0), ("cotovelo", 0.42, 0.08), ("garra", 0.76, 0.06)),
    "membro_alto_esq": (("1", 0.0, 0.0), ("2", 0.40, 0.06), ("3", 0.72, 0.05)),
    "membro_alto_dir": (("1", 0.0, 0.0), ("2", 0.40, 0.06), ("3", 0.72, 0.05)),
}
TOLERANCIA_DA_EMENDA = 0.006  # parede de um membro a menos que isso de uma parede do corpo = emenda
FOLGA_DA_BASE_SEM_CORTE = 0.02  # membro que só encosta no corpo: a base vai até esta distância além do ponto mais próximo
# --- peças finas
PAI_DOS_APENDICES_DA_CABECA = "corpo"  # crista e bigodes: ver o README (com "cabeca" eles afundam no corpo ao virar a cabeça)
TETO_DA_CABECA_NA_RAIZ_DO_BIGODE = 0.25  # quanto a raiz do bigode acompanha a cabeça, no máximo (o resto fica no corpo)
PASSO_DO_RISCO = 0.006  # amostragem dos riscos para agrupar e medir
TOQUE_ENTRE_RISCOS = 0.019  # riscos mais próximos que isso são o mesmo galho
DISTANCIA_DO_RISCO_SOLTO = 0.10  # risco solto a menos que isso de um membro (e mais longe do feixe) segue o membro
JUNTA_DA_CADEIA_FINA = 0.5  # fração do comprimento em que fica o segundo osso (galhada, bigodes)
MEIA_FAIXA_DA_CADEIA_FINA = 0.2  # idem, meia largura da mistura
RAIZ_COLADA_DO_BIGODE = 1.0  # fração do comprimento em que o bigode passa (em linha reta) da superfície da raiz para os ossos dele
FOLGA_DO_OLHO = 0.003
FOLGA_DE_ASSENTAMENTO = 0.012  # ponto de linha a mais que isso da própria peça está assentado em outra (a mais próxima)
# --- limites sugeridos (graus) e o que cada eixo faz, por tipo de osso
FICHAS = {
    "raiz": ({"x": (-45, 45), "y": (-45, 45), "z": (-30, 30)}, "o bicho inteiro. x: tomba para a frente; y: gira (o giro do corpo não passa de 45°); z: roda no plano do desenho"),
    "corpo": ({"x": (-15, 15), "y": (-15, 15), "z": (-10, 10)}, "tudo menos a raiz. x: tomba para a frente; y: gira; z: roda no plano do desenho"),
    "cabeca": ({"x": (-15, 15), "y": (-25, 25), "z": (-12, 12)}, "x: baixa o focinho (+) ou levanta; y: vira (+ = para a direita de quem olha); z: inclina (+ = anti-horário). A borda de cima fica colada no corpo; além destes limites as linhas da testa esticam mais de 1,25x"),
    "mandibula": ({"x": (0, 35), "y": (-4, 4), "z": (-4, 4)}, "x: abre a boca (+). Dobradiça atrás do relevo, eixo de canto a canto"),
    "crista": ({"x": (-20, 20), "y": (0, 0), "z": (-20, 20)}, "x: levanta as pontas da crista para a câmera; z: balança no plano do desenho"),
    "bigode": ({"x": (-15, 15), "y": (0, 0), "z": (-30, 30)}, "x: levanta o bigode para a câmera; z: balança no plano do desenho"),
    "ombro": ({"x": (-30, 30), "y": (-10, 10), "z": (-20, 20)}, "x: leva a pata para a frente (+, para a câmera) ou para trás; z: abre e fecha no plano do desenho"),
    "cotovelo": ({"x": (-45, 45), "y": (0, 0), "z": (-15, 15)}, "x: dobra o cotovelo (+ = antebraço para a câmera)"),
    "garra": ({"x": (-30, 30), "y": (0, 0), "z": (-20, 20)}, "x: dobra a garra (+ = para a câmera)"),
    "membro": ({"x": (-25, 25), "y": (0, 0), "z": (-25, 25)}, "x: traz o membro para a câmera (+) ou afasta; z: balança no plano do desenho"),
    "galhada": ({"x": (-15, 15), "y": (0, 0), "z": (-20, 20)}, "x: inclina o feixe para a câmera; z: balança no plano do desenho"),
}
# --- poses de teste: osso -> (x, y, z) em graus
_GALHADA_15 = {f"galhada_{k}_{parte}": (0, 0, angulo) for k in range(1, 6) for parte, angulo in (("base", 15), ("ponta", 8))}
_BIGODES_15 = {"bigode_esq_1": (0, 0, 15), "bigode_esq_2": (0, 0, 10), "bigode_dir_1": (0, 0, -15), "bigode_dir_2": (0, 0, -10), "crista": (0, 0, 10)}
_PATAS_20 = {
    "pata_frente_esq_ombro": (20, 0, 0), "pata_frente_esq_cotovelo": (-25, 0, 0), "pata_frente_esq_garra": (12, 0, 0),
    "pata_frente_dir_ombro": (-20, 0, 0), "pata_frente_dir_cotovelo": (25, 0, 0), "pata_frente_dir_garra": (-12, 0, 0),
}  # fmt: skip
POSES_DE_TESTE = [
    ("repouso", {}),
    ("mandíbula 25°", {"mandibula": (25, 0, 0)}),
    ("cabeça virada 30° e inclinada 15°", {"cabeca": (0, 30, 15)}),
    ("patas da frente +20° e -20°, cotovelo dobrando", _PATAS_20),
    ("membros do alto 20°", {"membro_alto_esq_1": (20, 0, 0), "membro_alto_esq_2": (10, 0, 8), "membro_alto_dir_1": (-20, 0, 0), "membro_alto_dir_2": (-10, 0, -8)}),
    ("galhada 15° com bigodes", {**_GALHADA_15, **_BIGODES_15}),
    ("galhada 15° levantando 6°", {**{nome: (6 if nome.endswith("base") else 0, 0, z) for nome, (_, _, z) in _GALHADA_15.items()}, **_BIGODES_15}),
    (
        "galope com a boca aberta",
        {
            **_PATAS_20, "corpo": (6, -8, 0), "cabeca": (4, 12, -6), "mandibula": (25, 0, 0),
            "membro_alto_esq_1": (-15, 0, 0), "membro_alto_dir_1": (15, 0, 0), "bigode_esq_1": (8, 0, 8), "bigode_dir_1": (8, 0, -8),
            **{f"galhada_{k}_base": (0, 0, -8) for k in range(1, 6)}, **{f"galhada_{k}_ponta": (0, 0, -6) for k in range(1, 6)},
        },
    ),
]  # fmt: skip


# ============================ CONTA DOS OSSOS (numpy) ==========================


def rotacao_de_euler(x, y, z):
    """Matriz 3x3 de Euler XYZ como no three.js (ângulos em radianos): R = Rx . Ry . Rz."""
    a, b, c, d, e, f = math.cos(x), math.sin(x), math.cos(y), math.sin(y), math.cos(z), math.sin(z)
    return np.array([[c * e, -c * f, d], [a * f + b * e * d, a * e - b * f * d, -b * c], [b * f - a * e * d, b * e + a * f * d, a * c]])


def ler_ossos(armacao):
    """Os ossos da armacao.json prontos para a conta: repouso como matriz 4x4 (colunas = eixos x, y, z e posição)."""
    return [{**osso, "repouso": np.asarray(osso["repouso"], dtype=np.float64).reshape(4, 4).T} for osso in armacao["ossos"]]


def matrizes_de_pele(ossos, angulos):
    """Para cada osso, a matriz que leva um ponto do repouso para a pose. `angulos`: nome -> (x, y, z) em graus."""
    mundo, pele = [], np.empty((len(ossos), 4, 4))
    for i, osso in enumerate(ossos):  # o pai vem sempre antes do filho
        pai = osso["pai"]
        local = osso["repouso"] if pai < 0 else np.linalg.inv(ossos[pai]["repouso"]) @ osso["repouso"]
        giro = np.eye(4)
        giro[:3, :3] = rotacao_de_euler(*(math.radians(v) for v in angulos.get(osso["nome"], (0.0, 0.0, 0.0))))
        mundo.append((mundo[pai] if pai >= 0 else np.eye(4)) @ local @ giro)
        pele[i] = mundo[i] @ np.linalg.inv(osso["repouso"])
    return pele


def posar(pontos, ossos, pesos, pele):
    """Mistura linear: cada ponto (n,3) é levado pelos seus 4 ossos, com os 4 pesos (0 a 255)."""
    pontos = np.asarray(pontos, dtype=np.float64).reshape(-1, 3)
    h = np.column_stack([pontos, np.ones(len(pontos))])
    saida = np.zeros((len(pontos), 3))
    for k in range(4):
        saida += (pesos[:, k : k + 1] / 255.0) * np.einsum("nij,nj->ni", pele[ossos[:, k]], h)[:, :3]
    return saida


def esticamento(pontos, posados):
    """(maior, menor) razão entre o comprimento posado e o de repouso dos segmentos de um traço."""
    antes = np.linalg.norm(np.diff(pontos, axis=0), axis=1)
    depois = np.linalg.norm(np.diff(posados, axis=0), axis=1)
    vale = antes > 1e-6
    if not vale.any():
        return 1.0, 1.0
    razao = depois[vale] / antes[vale]
    return float(razao.max()), float(razao.min())


def comprimir(densos):
    """De pesos densos (n, ossos) para 4 ossos e 4 pesos de 0 a 255 que somam 255 (o resto é renormalizado)."""
    ordem = np.argsort(-densos, axis=1, kind="stable")[:, :4]
    w = np.take_along_axis(densos, ordem, axis=1)
    w = w / w.sum(axis=1, keepdims=True)
    q = np.floor(w * 255.0 + 1e-9).astype(np.int64)
    sobra = w * 255.0 - q
    falta = 255 - q.sum(axis=1)
    for i in np.nonzero(falta)[0]:
        for k in np.argsort(-sobra[i], kind="stable")[: falta[i]]:
            q[i, k] += 1
    ordem = np.where(q > 0, ordem, ordem[:, :1])  # vaga sem peso aponta para o osso dominante: todo índice existe
    return ordem.astype(np.uint8), q.astype(np.uint8)


# ================================ GEOMETRIA ===================================


def para_modelo(co):
    """Do Blender (X, Y, Z) para o modelo (x direita, y cima, z para quem olha)."""
    co = np.asarray(co, dtype=np.float64).reshape(-1, 3)
    return np.column_stack([co[:, 0], co[:, 2], -co[:, 1]])


def para_blender(p):
    p = np.asarray(p, dtype=np.float64).reshape(-1, 3)
    return np.column_stack([p[:, 0], -p[:, 2], p[:, 1]])


def ler_malha(objeto):
    """Vértices da malha do objeto (sem modificador), no espaço do modelo."""
    co = np.empty(len(objeto.data.vertices) * 3, dtype=np.float32)
    objeto.data.vertices.foreach_get("co", co)
    return para_modelo(co.reshape(-1, 3))


def suave(t):
    t = np.clip(t, 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def menor_distancia(a, b):
    """Para cada ponto de a (n,2), a distância ao ponto mais próximo de b (m,2) e o índice dele."""
    d2 = ((a[:, None, :] - b[None, :, :]) ** 2).sum(axis=2)
    perto = d2.argmin(axis=1)
    return np.sqrt(d2[np.arange(len(a)), perto]), perto


def interpolar(xy, pontos, valores, vizinhos=3):
    """Valor em xy pela média dos vizinhos mais próximos, pesada pelo inverso do quadrado da distância."""
    d = np.sqrt(((xy[:, None, :] - pontos[None, :, :]) ** 2).sum(axis=2))
    perto = np.argsort(d, axis=1, kind="stable")[:, :vizinhos]
    w = 1.0 / np.maximum(np.take_along_axis(d, perto, axis=1), 1e-9) ** 2
    return (w * valores[perto]).sum(axis=1) / w.sum(axis=1)


def densificar(pontos, passo):
    """Pontos intermediários a cada `passo` (medido de frente) ao longo do traço (n,3)."""
    saida = [pontos[0]]
    for a, b in itertools.pairwise(pontos):
        partes = max(1, math.ceil(float(np.linalg.norm(b[:2] - a[:2])) / passo))
        saida += [a + (b - a) * k / partes for k in range(1, partes + 1)]
    return np.asarray(saida)


def quadro(posicao, direcao):
    """Matriz de repouso 4x4: Y ao longo do osso, X = dobra (no plano do desenho), Z = o que sobra (para a câmera).

    (Medido: usar a normal da superfície no lugar do eixo de quem olha não diminuiu o quanto a galhada entra no
    corpo ao balançar; ficou o eixo simples.)
    """
    y = np.asarray(direcao, dtype=np.float64)
    y = y / np.linalg.norm(y)
    x = np.cross(y, [0.0, 0.0, 1.0])
    if np.linalg.norm(x) < 1e-3:
        x = np.array([1.0, 0.0, 0.0])
    x = x / np.linalg.norm(x)
    matriz = np.eye(4)
    matriz[:3, 0], matriz[:3, 1], matriz[:3, 2], matriz[:3, 3] = x, y, np.cross(x, y), posicao
    return matriz


class Peca:
    """Uma peça do kirin.blend lida para a conta: vértices no modelo, paredes dos cortes e busca por raio."""

    def __init__(self, nome, objeto):
        malha = objeto.data
        self.nome, self.objeto = nome, objeto
        self.p = ler_malha(objeto)
        self.poligonos = [tuple(poligono.vertices) for poligono in malha.polygons]
        # frente e trás do mesmo ponto do desenho têm exatamente o mesmo x e y: são "gêmeos"
        chaves = [(float(x), float(y)) for x, y in self.p[:, :2].astype(np.float32)]
        vezes = Counter(chaves)
        self.sem_gemeo = np.asarray([vezes[chave] == 1 for chave in chaves])  # borda fina: frente e trás soldadas
        paredes = [poligono for poligono in self.poligonos if len({chaves[i] for i in poligono}) < len(poligono)]
        self.da_parede = np.asarray(sorted({i for poligono in paredes for i in poligono}), dtype=np.int64)
        lados = [(a, b) for poligono in paredes for a, b in zip(poligono, poligono[1:] + poligono[:1]) if chaves[a] != chaves[b]]
        self.parede_a = self.p[[a for a, _ in lados], :2] if lados else np.zeros((0, 2))
        self.parede_b = self.p[[b for _, b in lados], :2] if lados else np.zeros((0, 2))
        self.arvore = BVHTree.FromPolygons([Vector(v) for v in para_blender(self.p)], self.poligonos)

    def frente(self, xy):
        """Profundidade (z do modelo) da frente da peça em cada ponto do desenho; NaN onde a peça não existe."""
        z = np.full(len(xy), np.nan)
        for k, (x, y) in enumerate(xy):
            toque = self.arvore.ray_cast(Vector((float(x), -5.0, float(y))), Vector((0.0, 1.0, 0.0)))[0]
            if toque is not None:
                z[k] = -toque.y
        return z

    def frente_ou_perto(self, xy):
        """Como `frente`, mas onde o raio erra usa o vértice mais à frente entre os 6 mais próximos."""
        z = self.frente(xy)
        for k in np.nonzero(np.isnan(z))[0]:
            perto = np.argsort(((self.p[:, :2] - xy[k]) ** 2).sum(axis=1), kind="stable")[:6]
            z[k] = self.p[perto, 2].max()
        return z


class Membro:
    """Pata ou membro do alto: a emenda com o corpo e a distância à emenda medida por dentro da malha."""

    def __init__(self, peca, corpo, cadeia, primeiro_osso):
        self.nome, self.peca, self.cadeia = peca.nome, peca, cadeia
        self.ossos = list(range(primeiro_osso, primeiro_osso + len(cadeia)))
        ate_o_corpo = modelar.distancia_aos_segmentos(peca.p[peca.da_parede, :2], corpo.parede_a, corpo.parede_b)
        self.emenda = peca.da_parede[ate_o_corpo <= TOLERANCIA_DA_EMENDA]
        self.com_parede = len(self.emenda) > 0
        if self.com_parede:  # cortado do corpo: a emenda é a parede do corte
            lados = np.ones(len(peca.parede_a), dtype=bool)
            for ponta in (peca.parede_a, peca.parede_b):
                lados &= modelar.distancia_aos_segmentos(ponta, corpo.parede_a, corpo.parede_b) <= TOLERANCIA_DA_EMENDA
            self.a, self.b = peca.parede_a[lados], peca.parede_b[lados]
        else:  # membro fino que só encosta no corpo (sem corte): a base são os vértices mais próximos dele
            ate_o_corpo = menor_distancia(peca.p[:, :2], corpo.p[:, :2])[0]
            self.emenda = np.nonzero(ate_o_corpo <= ate_o_corpo.min() + FOLGA_DA_BASE_SEM_CORTE)[0]
            self.a = self.b = peca.p[self.emenda, :2]
        self.s = self._geodesica()
        self.s_max = float(self.s.max())

    def _geodesica(self):
        """Menor caminho (de frente, pelas arestas da malha) de cada vértice até a emenda."""
        p = self.peca.p
        vizinhos = [[] for _ in p]
        for poligono in self.peca.poligonos:
            for a, b in zip(poligono, poligono[1:] + poligono[:1]):
                d = float(np.hypot(*(p[a, :2] - p[b, :2])))
                vizinhos[a].append((b, d))
                vizinhos[b].append((a, d))
        s = np.full(len(p), np.inf)
        s[self.emenda] = 0.0
        fila = [(0.0, int(i)) for i in self.emenda]
        heapq.heapify(fila)
        while fila:
            d, i = heapq.heappop(fila)
            if d > s[i]:
                continue
            for j, passo in vizinhos[i]:
                if d + passo < s[j]:
                    s[j] = d + passo
                    heapq.heappush(fila, (d + passo, j))
        s[np.isinf(s)] = s[~np.isinf(s)].max()
        return s

    def fracoes(self, s):
        """Quanto de cada osso da cadeia em cada distância s à emenda (linhas somam 1)."""
        partes = np.zeros((len(s), len(self.cadeia)))
        resto = np.ones(len(s))
        for k in range(1, len(self.cadeia)):
            _, fracao, meia = self.cadeia[k]
            passa = suave((s - fracao * self.s_max + meia) / (2 * meia))
            partes[:, k - 1] = resto * (1.0 - passa)
            resto = resto * passa
        partes[:, -1] = resto
        return partes

    def juntas(self):
        """Posição de cada junta e a ponta do membro. A profundidade é a do meio do volume, onde fica o contorno desenhado:
        com a junta ali, dobrar o membro estica pouco as linhas do contorno."""
        p, pontos = self.peca.p, []
        for k, (_, fracao, _) in enumerate(self.cadeia):
            na_junta = self.emenda if k == 0 else np.nonzero(np.abs(self.s - fracao * self.s_max) <= 0.04 * self.s_max)[0]
            pontos.append(p[na_junta].mean(axis=0))
        pontos.append(p[self.s >= 0.97 * self.s_max].mean(axis=0))
        return pontos


# ================================= MONTAGEM ===================================


def nomes_dos_ossos(feixes):
    nomes = ["raiz", "corpo", "cabeca", "mandibula", "crista"]
    nomes += [f"bigode_{lado}_{k}" for lado in ("esq", "dir") for k in (1, 2)]
    for membro, cadeia in CADEIAS_DOS_MEMBROS.items():
        nomes += [f"{membro}_{sufixo}" for sufixo, _, _ in cadeia]
    for feixe in feixes:
        nomes += [f"{feixe}_base", f"{feixe}_ponta"]
    return nomes


def tipo_do_osso(nome):
    if nome in FICHAS:
        return nome
    for trecho, tipo in (("bigode", "bigode"), ("ombro", "ombro"), ("cotovelo", "cotovelo"), ("garra", "garra"), ("membro_alto", "membro"), ("galhada", "galhada")):
        if trecho in nome:
            return tipo
    raise KeyError(nome)


def cadeia_fina(pontos_por_traco, raiz_xy, n_ossos, primeiro, segundo):
    """Cadeia de 2 ossos de um grupo de riscos: raio a partir da raiz, junta no meio do risco que vai mais longe."""
    todos = np.vstack(list(pontos_por_traco.values()))
    raio = np.linalg.norm(todos[:, :2] - raiz_xy, axis=1)
    r_max = float(raio.max())
    longe = todos[int(raio.argmax())]

    def extensao(risco):
        r = np.linalg.norm(risco[:, :2] - raiz_xy, axis=1)
        return float(r.max() - r.min())

    comprido = max(pontos_por_traco.values(), key=extensao)  # a junta fica no risco que mais se afasta da raiz
    r_do_comprido = np.linalg.norm(comprido[:, :2] - raiz_xy, axis=1)
    junta = comprido[int(np.abs(r_do_comprido - JUNTA_DA_CADEIA_FINA * r_max).argmin())]
    r_junta = float(np.linalg.norm(junta[:2] - raiz_xy))
    if np.linalg.norm(longe - junta) < 1e-6:
        longe = junta + (junta - todos[int(raio.argmin())])

    def pesos(xy):
        passa = suave((np.linalg.norm(xy - raiz_xy, axis=1) - r_junta + MEIA_FAIXA_DA_CADEIA_FINA * r_max) / (2 * MEIA_FAIXA_DA_CADEIA_FINA * r_max))
        w = np.zeros((len(xy), n_ossos))
        w[:, primeiro], w[:, segundo] = 1.0 - passa, passa
        return w

    return {"junta": junta, "ponta": longe, "r_max": r_max, "pesos": pesos}


def main():
    argumentos = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    variante = "a"
    if "--variante" in argumentos:
        posicao = argumentos.index("--variante")
        variante = argumentos[posicao + 1].lower()
        del argumentos[posicao : posicao + 2]
    trocados = {}
    while "--param" in argumentos:
        posicao = argumentos.index("--param")
        nome, valor = argumentos[posicao + 1].split("=", 1)
        trocados[nome] = type(globals()[nome])(valor)
        del argumentos[posicao : posicao + 2]
    globals().update(trocados)
    if len(argumentos) != 5:
        raise SystemExit(__doc__)
    caminho_do_blend, caminho_das_pecas, caminho_do_traco, caminho_da_saida, caminho_da_armacao = argumentos
    bpy.ops.wm.open_mainfile(filepath=os.path.abspath(caminho_do_blend))
    with open(caminho_das_pecas, encoding="utf-8") as arquivo:
        dados = json.load(arquivo)
    with open(caminho_do_traco, encoding="utf-8") as arquivo:
        desenho = json.load(arquivo)
    (cx, cy), alt = dados["origem"]["centroPx"], dados["origem"]["alturaPx"]

    def em_px(xy):
        xy = np.asarray(xy, dtype=np.float64).reshape(-1, 2)
        return np.column_stack([xy[:, 0] * alt + cx, cy - xy[:, 1] * alt])

    def do_px(px):
        return np.array([(px[0] - cx) / alt, (cy - px[1]) / alt])

    ficha = {p["nome"]: p for p in dados["pecas"]}
    pecas = {p["nome"]: Peca(p["nome"], bpy.data.objects[p["objeto"]]) for p in dados["pecas"]}
    tracos = dados["tracos"]
    pontos = [np.asarray(t["pontos3d"], dtype=np.float64).reshape(-1, 3) for t in tracos]
    feixes = sorted(nome for nome in pecas if nome.startswith("galhada_"))
    nomes = nomes_dos_ossos(feixes)
    osso = {nome: i for i, nome in enumerate(nomes)}
    n_ossos = len(nomes)
    camada_do_corpo, camada_da_cabeca = modelar.PECAS_GROSSAS_DO_CORPO, modelar.PECAS_GROSSAS_DA_CABECA
    regioes = dict(modelar.REGIOES_DA_CAMADA_DO_CORPO[:4])
    membros = {nome: Membro(pecas[nome], pecas["corpo"], cadeia, osso[f"{nome}_{cadeia[0][0]}"]) for nome, cadeia in CADEIAS_DOS_MEMBROS.items()}
    for membro in membros.values():
        print(f"MEMBRO {membro.nome:16s} emenda={len(membro.emenda):3d} vértices ({'corte' if membro.com_parede else 'só encosta'}), comprimento={membro.s_max:.3f}")

    # --- campo da camada do corpo: corpo + cadeias dos membros, função contínua da posição
    def dono_pela_regiao(xy):
        px, dono = em_px(xy), np.full(len(xy), None, dtype=object)
        for nome, poligono in regioes.items():
            dono[modelar.dentro_do_poligono(px, poligono)] = nome
        return dono

    def campo_do_corpo(xy, dono):
        w, resto = np.zeros((len(xy), n_ossos)), np.ones(len(xy))
        for membro in membros.values():
            d = modelar.distancia_aos_segmentos(xy, membro.a, membro.b)
            dentro = np.asarray([nome == membro.nome for nome in dono], dtype=bool)
            entra = suave((np.where(dentro, d, -d) + MEIA_FAIXA_DO_OMBRO) / (2 * MEIA_FAIXA_DO_OMBRO))
            partes = np.zeros((len(xy), len(membro.ossos)))
            partes[:, 0] = 1.0
            if dentro.any():
                partes[dentro] = membro.fracoes(interpolar(xy[dentro], membro.peca.p[:, :2], membro.s))
            w[:, membro.ossos] += entra[:, None] * partes
            resto -= entra
        w[:, osso["corpo"]] = np.clip(resto, 0.0, 1.0)
        return w

    # --- campo da cabeça: 0 na borda colada no corpo, 1 no miolo
    colados = []
    for nome in camada_da_cabeca:
        borda = pecas[nome].p[pecas[nome].sem_gemeo, :2]
        sobre_o_corpo = np.zeros(len(borda), dtype=bool)
        for da_camada in camada_do_corpo:
            sobre_o_corpo |= ~np.isnan(pecas[da_camada].frente(borda))
        colados.append(borda[sobre_o_corpo])
    colados = np.vstack(colados)
    colados = colados[menor_distancia(colados, pecas["mandibula"].p[:, :2])[0] >= FOLGA_DA_COLA_ATE_A_MANDIBULA]
    print(f"CABECA pontos de borda colados no corpo: {len(colados)}")

    def cola(xy):
        if not len(colados):
            return np.ones(len(xy))
        return suave(menor_distancia(xy, colados)[0] / RAIO_DA_COLA_DA_CABECA)

    def campo_da_cabeca(xy, nome_do_osso):
        acompanha = cola(xy)
        w = (1.0 - acompanha)[:, None] * campo_do_corpo(xy, dono_pela_regiao(xy))
        w[:, osso[nome_do_osso]] += acompanha
        return w

    def superficie(xy):
        """Pesos da superfície que está por baixo de cada ponto do desenho (cabeça por cima do corpo)."""
        w = campo_do_corpo(xy, dono_pela_regiao(xy))
        for nome in ("cabeca", "mandibula"):
            em_cima = ~np.isnan(pecas[nome].frente(xy))
            if em_cima.any():
                w[em_cima] = campo_da_cabeca(xy[em_cima], nome)
        return w

    # --- pesos das peças grossas, da boca e do olho
    densos = {}
    for nome in camada_do_corpo:
        dono = np.full(len(pecas[nome].p), nome if nome in membros else None, dtype=object)
        densos[nome] = campo_do_corpo(pecas[nome].p[:, :2], dono)
    for nome in camada_da_cabeca:
        densos[nome] = campo_da_cabeca(pecas[nome].p[:, :2], nome)
    mandibula = pecas["mandibula"]
    if "boca" in pecas:
        xy = pecas["boca"].p[:, :2]
        ate_o_corte = modelar.distancia_aos_segmentos(xy, mandibula.parede_a, mandibula.parede_b)
        embaixo = ~np.isnan(mandibula.frente(xy))
        desce = suave((np.where(embaixo, ate_o_corte, -ate_o_corte) + MEIA_FAIXA_DA_BOCA) / (2 * MEIA_FAIXA_DA_BOCA))
        densos["boca"] = desce[:, None] * campo_da_cabeca(xy, "mandibula") + (1.0 - desce)[:, None] * campo_da_cabeca(xy, "cabeca")
    olho = desenho["olho"]
    do_olho = campo_da_cabeca(np.array([[olho["x"], olho["y"]]]), "cabeca")  # o olho inteiro anda com o ponto da cabeça onde está
    if "olho" in pecas:
        densos["olho"] = np.tile(do_olho, (len(pecas["olho"].p), 1))

    # --- peças finas: grupos de riscos, raízes e cadeias
    xy_da_cabeca = do_px(modelar.PIVO_SUGERIDO_PX["cabeca"])
    quadros, pesos_do_traco, soltos = {}, {}, []

    def da_peca(nome):
        return [i for i, t in enumerate(tracos) if t["peca"] == nome]

    for feixe in feixes:
        riscos = {i: densificar(pontos[i], PASSO_DO_RISCO) for i in da_peca(feixe)}
        grupo = {i: i for i in riscos}

        def raiz_do_grupo(i, grupo=grupo):
            while grupo[i] != i:
                i = grupo[i]
            return i

        indices = sorted(riscos)
        for k, i in enumerate(indices):
            for j in indices[k + 1 :]:
                if raiz_do_grupo(i) != raiz_do_grupo(j) and menor_distancia(riscos[i][:, :2], riscos[j][:, :2])[0].min() <= TOQUE_ENTRE_RISCOS:
                    grupo[raiz_do_grupo(j)] = raiz_do_grupo(i)
        grupos = {}
        for i in indices:
            grupos.setdefault(raiz_do_grupo(i), []).append(i)
        comprimento = {g: sum(float(np.linalg.norm(np.diff(pontos[i][:, :2], axis=0), axis=1).sum()) for i in lista) for g, lista in grupos.items()}
        principal = max(sorted(grupos), key=lambda g: comprimento[g])
        do_principal = np.vstack([riscos[i] for i in grupos[principal]])
        do_feixe = {}
        for g, lista in grupos.items():
            do_grupo = np.vstack([riscos[i] for i in lista])
            ate_o_feixe = 0.0 if g == principal else float(menor_distancia(do_grupo[:, :2], do_principal[:, :2])[0].min())
            melhor = None
            for membro in membros.values():
                d, perto = menor_distancia(do_grupo[:, :2], membro.peca.p[:, :2])
                if d.min() < min(ate_o_feixe, DISTANCIA_DO_RISCO_SOLTO) and (melhor is None or d.min() < melhor[0]):
                    melhor = (float(d.min()), membro.nome, int(perto[int(d.argmin())]))
            if melhor is None:
                do_feixe.update({i: riscos[i] for i in lista})
                continue
            for i in lista:  # risco solto: anda inteiro com o ponto do membro mais próximo
                fixo = densos[melhor[1]][melhor[2]]
                pesos_do_traco[i] = np.tile(fixo, (len(pontos[i]), 1))
                soltos.append({"traco": i, "peca": feixe, "segue": melhor[1], "distancia": round(melhor[0], 4)})
        base = do_principal[int(do_principal[:, 1].argmin())]
        cadeia = cadeia_fina(do_feixe, base[:2], n_ossos, osso[f"{feixe}_base"], osso[f"{feixe}_ponta"])
        quadros[f"{feixe}_base"] = quadro(base, cadeia["junta"] - base)
        quadros[f"{feixe}_ponta"] = quadro(cadeia["junta"], cadeia["ponta"] - cadeia["junta"])
        for i in do_feixe:
            pesos_do_traco[i] = cadeia["pesos"](pontos[i][:, :2])

    for lado in ("esq", "dir"):
        riscos = {i: densificar(pontos[i], PASSO_DO_RISCO) for i in da_peca("bigodes") if (pontos[i][:, 0].mean() < xy_da_cabeca[0]) == (lado == "esq")}
        if not riscos:
            raise SystemExit(f"sem riscos de bigode do lado {lado}")
        todos = np.vstack(list(riscos.values()))
        raiz = todos[int(np.linalg.norm(todos[:, :2] - xy_da_cabeca, axis=1).argmin())]
        cadeia = cadeia_fina(riscos, raiz[:2], n_ossos, osso[f"bigode_{lado}_1"], osso[f"bigode_{lado}_2"])
        quadros[f"bigode_{lado}_1"] = quadro(raiz, cadeia["junta"] - raiz)
        quadros[f"bigode_{lado}_2"] = quadro(cadeia["junta"], cadeia["ponta"] - cadeia["junta"])
        na_raiz = superficie(raiz[None, :2])[0]  # o bigode nasce no focinho: a raiz acompanha a superfície dali
        if PAI_DOS_APENDICES_DA_CABECA == "corpo":  # ... mas só em parte: o bigode é curto e esticaria com a cabeça virada
            passa = max(0.0, float(na_raiz[osso["cabeca"]]) - TETO_DA_CABECA_NA_RAIZ_DO_BIGODE)
            na_raiz[osso["cabeca"]] -= passa
            na_raiz[osso["corpo"]] += passa
        for i in riscos:
            xy = pontos[i][:, :2]
            solto = np.clip(np.linalg.norm(xy - raiz[:2], axis=1) / (RAIZ_COLADA_DO_BIGODE * cadeia["r_max"]), 0.0, 1.0)
            pesos_do_traco[i] = (1.0 - solto)[:, None] * na_raiz[None, :] + solto[:, None] * cadeia["pesos"](xy)

    da_crista = da_peca("crista")
    todos = np.vstack([pontos[i] for i in da_crista])
    raio = np.linalg.norm(todos[:, :2] - xy_da_cabeca, axis=1)
    r_min, r_max = float(raio.min()), float(raio.max())
    pivo_da_crista = todos[raio <= r_min + 0.25 * (r_max - r_min)].mean(axis=0)
    quadros["crista"] = quadro(pivo_da_crista, todos[raio >= r_min + 0.6 * (r_max - r_min)].mean(axis=0) - pivo_da_crista)
    for i in da_crista:
        # a crista fica na borda colada da cabeça: acompanha a superfície, e o osso dela toma o lugar do osso pai
        pesos_do_traco[i] = superficie(pontos[i][:, :2])
        pesos_do_traco[i][:, osso["crista"]] += pesos_do_traco[i][:, osso[PAI_DOS_APENDICES_DA_CABECA]]
        pesos_do_traco[i][:, osso[PAI_DOS_APENDICES_DA_CABECA]] = 0.0

    # --- linhas das outras peças: os pesos da superfície onde estão assentadas
    grossas = [*camada_do_corpo, *camada_da_cabeca]

    def assentado_em(do_traco, propria):
        """Em que peça grossa cada ponto está de fato assentado: a própria, ou a mais próxima se a própria ficar longe
        (a M1 deixou alguns pontos de traço do corpo em cima do relevo da cabeça)."""
        onde = []
        for ponto in para_blender(do_traco):
            distancia = {nome: pecas[nome].arvore.find_nearest(Vector(ponto))[3] for nome in grossas}
            onde.append(propria if distancia[propria] <= FOLGA_DE_ASSENTAMENTO else min(grossas, key=distancia.get))
        return np.asarray(onde, dtype=object)

    for i, traco in enumerate(tracos):
        if i in pesos_do_traco:
            continue
        xy, peca = pontos[i][:, :2], traco["peca"]
        if peca == "presas_cima":
            pesos_do_traco[i] = campo_da_cabeca(xy, "cabeca")
        elif peca == "presas_baixo":
            pesos_do_traco[i] = campo_da_cabeca(xy, "mandibula")
        elif peca in grossas:
            onde = assentado_em(pontos[i], peca)
            pesos_do_traco[i] = campo_do_corpo(xy, dono_pela_regiao(xy))
            for nome in camada_da_cabeca:
                if (onde == nome).any():
                    pesos_do_traco[i][onde == nome] = campo_da_cabeca(xy[onde == nome], nome)
        else:
            raise SystemExit(f"traço {i}: peça sem regra de peso ({peca})")

    def por_projecao(vertices, indices):
        """Pesos de vértices de tubo: os do ponto mais próximo nas linhas dadas, interpolados ao longo do segmento."""
        a = np.vstack([pontos[i][:-1] for i in indices])
        b = np.vstack([pontos[i][1:] for i in indices])
        wa = np.vstack([pesos_do_traco[i][:-1] for i in indices])
        wb = np.vstack([pesos_do_traco[i][1:] for i in indices])
        ab = b - a
        tamanho2 = np.maximum((ab * ab).sum(axis=1), 1e-12)
        saida = np.empty((len(vertices), n_ossos))
        for inicio in range(0, len(vertices), 400):
            q = vertices[inicio : inicio + 400]
            t = np.clip(((q[:, None, :] - a[None]) * ab[None]).sum(axis=2) / tamanho2[None], 0.0, 1.0)
            d2 = ((q[:, None, :] - (a[None] + t[..., None] * ab[None])) ** 2).sum(axis=2)
            perto = d2.argmin(axis=1)
            fracao = t[np.arange(len(q)), perto][:, None]
            saida[inicio : inicio + 400] = (1.0 - fracao) * wa[perto] + fracao * wb[perto]
        return saida

    for nome, peca in pecas.items():
        if nome not in densos:
            densos[nome] = por_projecao(peca.p, da_peca(nome))
    comprimidos = {nome: comprimir(w) for nome, w in densos.items()}
    das_linhas = [comprimir(pesos_do_traco[i]) for i in range(len(tracos))]

    # --- ossos: posição, eixos e pai
    pai = {"raiz": None, "corpo": "raiz", "cabeca": "corpo", "mandibula": "cabeca", "crista": PAI_DOS_APENDICES_DA_CABECA}
    reto = [0.0, 1.0, 0.0]
    dobradica = np.asarray(dados["dobradicaDaMandibula"]["ponto"], dtype=np.float64) - [0.0, 0.0, RECUO_DA_DOBRADICA]
    quadros["raiz"] = quadro([0.0, 0.0, 0.0], reto)
    quadros["corpo"] = quadro(ficha["corpo"]["pivo"], reto)
    fundo_do_relevo = ficha["cabeca"]["pivo"][2]
    frente_do_relevo = pecas["cabeca"].frente_ou_perto(xy_da_cabeca[None])[0]
    quadros["cabeca"] = quadro([xy_da_cabeca[0], xy_da_cabeca[1], fundo_do_relevo + ALTURA_DO_PIVO_DA_CABECA * (frente_do_relevo - fundo_do_relevo)], reto)
    quadros["mandibula"] = quadro(dobradica, reto)
    for lado in ("esq", "dir"):
        pai[f"bigode_{lado}_1"], pai[f"bigode_{lado}_2"] = PAI_DOS_APENDICES_DA_CABECA, f"bigode_{lado}_1"
    for feixe in feixes:
        pai[f"{feixe}_base"], pai[f"{feixe}_ponta"] = "corpo", f"{feixe}_base"
    for membro in membros.values():
        juntas = membro.juntas()
        for k, (sufixo, _, _) in enumerate(membro.cadeia):
            nome = f"{membro.nome}_{sufixo}"
            quadros[nome] = quadro(juntas[k], juntas[k + 1] - juntas[k])
            pai[nome] = "corpo" if k == 0 else f"{membro.nome}_{membro.cadeia[k - 1][0]}"
    ossos = []
    for i, nome in enumerate(nomes):
        limites, o_que_faz = FICHAS[tipo_do_osso(nome)]
        cor = colorsys.hsv_to_rgb((i * 0.618034) % 1.0, 0.78, 1.0)
        ossos.append({
            "nome": nome, "pai": -1 if pai[nome] is None else osso[pai[nome]],
            "repouso": [round(float(v), 6) for v in quadros[nome].T.ravel()],  # 16 números, coluna por coluna (three.js)
            "eixoDeDobra": [1, 0, 0], "limites": {eixo: list(faixa) for eixo, faixa in limites.items()}, "oQueFaz": o_que_faz,
            "cor": "#" + "".join(f"{round(c * 255):02X}" for c in cor),
        })  # fmt: skip
    lidos = ler_ossos({"ossos": ossos})

    # --- o olho em 3D (anda com a cabeça)
    ossos_do_olho, pesos_do_olho = comprimir(do_olho)

    def assentado(x, y, camada):
        z = pecas["cabeca"].frente_ou_perto(np.array([[x, y]]))[0] + FOLGA_DO_OLHO * (1 + 1.2 * camada)
        return [round(float(x), 5), round(float(y), 5), round(float(z), 5)]

    toque = pecas["cabeca"].arvore.ray_cast(Vector((olho["x"], -5.0, olho["y"])), Vector((0.0, 1.0, 0.0)))
    normal = np.array([toque[1].x, toque[1].z, -toque[1].y]) if toque[1] is not None else np.array([0.0, 0.0, 1.0])
    normal = normal / np.linalg.norm(normal) * (1.0 if normal[2] >= 0 else -1.0)
    maior = np.array([math.cos(olho["esclera"]["angulo"]), math.sin(olho["esclera"]["angulo"]), 0.0])
    maior = maior - (maior @ normal) * normal
    maior = maior / np.linalg.norm(maior)
    olho_3d = {
        "osso": osso["cabeca"], "ossos": ossos_do_olho[0].tolist(), "pesos": pesos_do_olho[0].tolist(), "centro": assentado(olho["x"], olho["y"], 0),
        "normal": [round(float(v), 5) for v in normal], "eixoMaior": [round(float(v), 5) for v in maior],
        "eixoMenor": [round(float(v), 5) for v in np.cross(normal, maior)],
        "amendoa": {"centro": assentado(olho["esclera"]["x"], olho["esclera"]["y"], 0), "meioEixoMaior": olho["esclera"]["meioEixoMaior"], "meioEixoMenor": olho["esclera"]["meioEixoMenor"], "angulo": olho["esclera"]["angulo"]},
        "iris": {"centro": assentado(olho["iris"]["x"], olho["iris"]["y"], 1), "meioEixoMaior": olho["iris"]["meioEixoMaior"], "meioEixoMenor": olho["iris"]["meioEixoMenor"], "angulo": olho["iris"]["angulo"]},
        "brilho": {"centro": assentado(olho["brilho"]["x"], olho["brilho"]["y"], 2), "raio": olho["brilho"]["raio"]},
    }  # fmt: skip

    # --- armadura no Blender, grupos de vértices e cor do osso dominante
    armadura_dados = bpy.data.armatures.new("ossos_do_kirin")
    armadura = bpy.data.objects.new("ossos_do_kirin", armadura_dados)
    bpy.context.scene.collection.objects.link(armadura)
    bpy.context.view_layer.objects.active = armadura
    bpy.ops.object.mode_set(mode="EDIT")
    for lido in lidos:
        repouso = lido["repouso"]
        colunas = para_blender(repouso[:3, :].T)  # linhas: eixo x, y, z e a posição, já no espaço do Blender
        novo = armadura_dados.edit_bones.new(lido["nome"])
        novo.head = Vector(colunas[3])
        novo.tail = Vector(colunas[3] + colunas[1] * 0.12)
        matriz = Matrix.Identity(4)
        for coluna in range(4):
            for linha in range(3):
                matriz[linha][coluna] = float(colunas[coluna][linha])
        novo.matrix = matriz
        if lido["pai"] >= 0:
            novo.parent = armadura_dados.edit_bones[nomes[lido["pai"]]]
        novo.use_connect = False
    bpy.ops.object.mode_set(mode="OBJECT")
    desvio = 0.0
    for lido in lidos:
        no_blender = np.asarray(armadura_dados.bones[lido["nome"]].matrix_local)
        esperado = para_blender(lido["repouso"][:3, :].T).T
        desvio = max(desvio, float(np.abs(no_blender[:3, :] - esperado).max()))
    print(f"ARMADURA {len(lidos)} ossos; maior diferença entre o osso do Blender e a matriz de repouso: {desvio:.2e}")
    if desvio > 1e-4:
        raise SystemExit("a armadura do Blender não ficou com os eixos pedidos")
    cores = np.asarray([[int(o["cor"][k : k + 2], 16) / 255.0 for k in (1, 3, 5)] for o in ossos])

    def gravar_grupos(objeto, indices, pesos):
        grupos = {}
        for i in range(len(indices)):
            for o, w in zip(indices[i].tolist(), pesos[i].tolist()):
                if w:
                    if o not in grupos:
                        grupos[o] = objeto.vertex_groups.new(name=nomes[o])
                    grupos[o].add([i], w / 255.0, "REPLACE")
        objeto.modifiers.new("ossos", "ARMATURE").object = armadura

    for nome, peca in pecas.items():
        indices, pesos = comprimidos[nome]
        gravar_grupos(peca.objeto, indices, pesos)
        dominante = pesos[:, 0:1] / 255.0
        cor = np.column_stack([cores[indices[:, 0]] * (0.45 + 0.55 * dominante), np.ones(len(indices))])
        atributo = peca.objeto.data.attributes.new("cor_do_osso", "FLOAT_COLOR", "POINT")
        atributo.data.foreach_set("color", cor.astype(np.float32).ravel())
        objeto_das_linhas = bpy.data.objects.get(f"linhas_{nome}")
        if objeto_das_linhas is not None:
            gravar_grupos(objeto_das_linhas, *comprimir(por_projecao(ler_malha(objeto_das_linhas), da_peca(nome))))
    eixos = bpy.data.objects.get("eixos_das_linhas")
    if eixos is not None:
        gravar_grupos(eixos, np.vstack([o for o, _ in das_linhas]), np.vstack([w for _, w in das_linhas]))

    # --- gravação e um resumo rápido das poses (a prova completa é o provar.py)
    armacao = {
        "versao": 1, "variante": variante,
        "eixos": "matriz de repouso no espaço do modelo (x direita, y cima, z para quem olha), 16 números coluna por coluna. Y local ao longo do osso; X local = dobra (+ traz a ponta para a câmera; na mandíbula abre); Z local = balanço no plano do desenho (+ anti-horário de frente). Ângulos = Euler XYZ do three.js.",
        "parametros": {nome: valor for nome, valor in sorted(globals().items()) if nome.isupper() and isinstance(valor, (int, float, str))},
        "ossos": ossos,
        "malha": {nome: {"ossos": comprimidos[nome][0].ravel().tolist(), "pesos": comprimidos[nome][1].ravel().tolist()} for nome in pecas},
        "linhas": [{"ossos": o.ravel().tolist(), "pesos": w.ravel().tolist()} for o, w in das_linhas],
        "emendas": {membro.nome: {"vertices": membro.emenda.tolist(), "comCorte": membro.com_parede} for membro in membros.values()},
        "riscosSoltos": soltos,
        "olho": olho_3d,
        "poses": [{"nome": nome, "angulos": {o: list(a) for o, a in angulos.items()}} for nome, angulos in POSES_DE_TESTE],
    }  # fmt: skip
    os.makedirs(os.path.dirname(os.path.abspath(caminho_da_armacao)), exist_ok=True)
    with open(caminho_da_armacao, "w", encoding="utf-8", newline="\n") as arquivo:
        json.dump(armacao, arquivo, ensure_ascii=False, separators=(",", ":"))
        arquivo.write("\n")
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(caminho_da_saida))
    for o in ossos:
        print(f"OSSO {o['nome']:26s} pai={nomes[o['pai']] if o['pai'] >= 0 else '-':22s} em=({o['repouso'][12]:+.3f},{o['repouso'][13]:+.3f},{o['repouso'][14]:+.3f}) Y=({o['repouso'][4]:+.2f},{o['repouso'][5]:+.2f},{o['repouso'][6]:+.2f})")
    print("SOLTOS", soltos)
    for nome, angulos in POSES_DE_TESTE:
        pele = matrizes_de_pele(lidos, angulos)
        por_peca = {}
        for i, (o, w) in enumerate(das_linhas):
            maior_razao = esticamento(pontos[i], posar(pontos[i], o, w, pele))[0]
            por_peca[tracos[i]["peca"]] = max(por_peca.get(tracos[i]["peca"], 1.0), maior_razao)
        piores = sorted(por_peca.items(), key=lambda item: -item[1])[:5]
        print(f"POSE {nome:48s} esticamento de linha: " + ", ".join(f"{peca} {razao:.3f}x" for peca, razao in piores))
    print(f"ARMACAO variante={variante} ossos={len(ossos)} vértices={sum(len(p.p) for p in pecas.values())} pontos de linha={sum(len(p) for p in pontos)}")


if __name__ == "__main__":
    main()
