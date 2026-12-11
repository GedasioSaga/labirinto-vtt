"""Extrai o traço do Kirin do quadro de referência e grava o traco.json da cena.

Uso (o venv tem cv2 com ximgproc, numpy e scipy):
    python -I extrair-traco.py <referencia.png> <traco.json> <pasta-das-provas>

Nenhum ponto é inventado à mão: tudo sai da imagem. O que este arquivo fixa são
só os parâmetros da extração (limiares, tamanhos em pixel) e as REGIÕES que dão
nome às partes (olho, crista, focinho, presas, bigode, galhada, pata).

Passos:
 1. canal vermelho -> top-hat -> limiar (o brilho ciano do corpo tem pouco
    vermelho, o miolo branco do traço tem muito);
 2. fica só o Kirin: o traço dele tem halo ciano em volta (verde bem acima do
    vermelho); o relâmpago cinza do fundo e o prédio não têm;
 3. pares paralelos muito próximos viram um traço só (o vão comprido e estreito
    entre eles é preenchido): no anime o traço é linha oca, e a linha oca é
    feita pelo shader a partir da linha central e da largura medida aqui;
 4. afina até 1 px (cv2.ximgproc.thinning), percorre o esqueleto como grafo
    (pontas e junções), poda os esporões do afinamento e emenda as arestas que
    seguem reto por uma junção;
 5. simplifica (Douglas-Peucker): os cantos ficam vivos, nada é suavizado;
 6. acha o olho (mancha vermelha + mancha escura ao lado), mede a chegada de
    cada ponto a partir do olho (caminho pelo próprio traço) e ordena os traços
    do olho para fora;
 7. normaliza (origem no centro da caixa, y para cima, altura da caixa = 1) e
    grava; relê o JSON gravado e mede a aderência contra a máscara do passo 2.

Provas (na pasta):
 - traco-sobre-referencia.png: o vetor colorido por parte sobre a referência
   escurecida, ao lado da máscara limpa do corpo (vermelho = fora da tolerância);
 - traco-sobre-referencia-cabeca.png: a cabeça ampliada 3x;
 - etapas-da-extracao.png: máscara, vãos fundidos (laranja) e esqueleto (verde);
 - ordem-do-desenho.png: a chegada de cada vértice, do olho (azul) para fora (vermelho);
 - aderencia.json: cobertura e precisão a 1280 px, tolerância de 4 px.
"""
import heapq
import itertools
import json
import math
import os
import sys

import cv2
import numpy as np
from scipy.spatial import cKDTree

# --- Parâmetros da extração (pixels da referência de 1280 px de largura) -----
LARGURA_DA_MEDIDA_PX = 1280
TAMANHO_DO_TOPHAT_PX = 19
LIMIAR_DO_TOPHAT = 34
LIMIAR_DE_BRILHO = 150
AREA_MINIMA_PX = 40
JANELA_DO_MIOLO_PX = 9
QUEDA_MAXIMA_DO_MIOLO = 45
# Halo em volta do componente: média de (verde - vermelho). Kirin >= 94, fundo e prédio <= 59 (medido).
CIANO_MINIMO_DO_HALO = 75
ANEL_DO_HALO_PX = 25
MIOLO_DO_HALO_PX = 7
# Furos e quebras pequenas do limiar: fecha sempre.
FECHA_QUEBRA_PX = 5
# Par paralelo "muito próximo": vão de até ~VAO_MAXIMO_PX entre os dois, por pelo menos COMPRIMENTO_MINIMO_DO_PAR_PX.
VAO_MAXIMO_PX = 9
COMPRIMENTO_MINIMO_DO_PAR_PX = 30
# Esqueleto: esporão (galho curto que o afinamento cria) e fragmento solto.
ESPORAO_MAXIMO_PX = 7.0
FRAGMENTO_MINIMO_PX = 9.0
# Emenda de arestas numa junção: desvio máximo da linha reta.
DESVIO_MAXIMO_DA_EMENDA_GRAUS = 50.0
PASSO_DA_DIRECAO_PX = 7
# Douglas-Peucker: pequeno o bastante para a aderência, grande o bastante para tirar o serrilhado do esqueleto.
TOLERANCIA_DA_SIMPLIFICACAO_PX = 1.35
MEIA_LARGURA_MINIMA_PX = 1.5
MEIA_LARGURA_MAXIMA_PX = 9.0
# Ordem do desenho: caminho pelo traço a partir do olho, com salto curto (mais caro) entre traços vizinhos.
PASSO_DO_CAMINHO_PX = 6.0
SALTO_MAXIMO_PX = 36.0
CUSTO_DO_SALTO = 1.6
# Aderência.
TOLERANCIA_DA_ADERENCIA_PX = 4.0
META_DA_ADERENCIA = 0.90
# Olho: vermelho da íris e escuro da esclera.
OLHO_ESPERADO_PX = (680.0, 400.0)
OLHO_DISTANCIA_MAXIMA_PX = 60.0
RAIO_DA_PARTE_OLHO_PX = 36.0

PARTES = ["olho", "crista", "focinho", "presas", "bigode", "galhada", "pata"]
# Regiões (polígonos em pixels da referência), na ordem de precedência. O que não cai em nenhuma é galhada.
REGIOES = [
    ("presas", [(606, 470), (796, 470), (796, 628), (606, 628)]),
    ("focinho", [(640, 330), (800, 330), (800, 470), (606, 470), (606, 425), (640, 405)]),
    ("bigode", [(292, 384), (440, 394), (606, 425), (606, 482), (486, 542), (286, 414)]),
    ("bigode", [(800, 330), (1012, 238), (1012, 302), (912, 412), (800, 470)]),
    ("crista", [(340, 255), (700, 225), (700, 330), (640, 330), (640, 405), (606, 425), (440, 394), (340, 388)]),
    ("pata", [(186, 400), (286, 414), (486, 542), (486, 650), (186, 650)]),
    ("pata", [(800, 470), (912, 412), (1012, 302), (1030, 302), (1030, 665), (800, 665)]),
]
COR_DA_PARTE = {
    "olho": (60, 60, 255),
    "crista": (0, 220, 255),
    "focinho": (80, 255, 120),
    "presas": (255, 120, 255),
    "bigode": (255, 200, 0),
    "galhada": (255, 255, 255),
    "pata": (0, 150, 255),
}


def ler_imagem(caminho):
    # cv2.imread falha em caminho com acento no Windows
    imagem = cv2.imdecode(np.fromfile(caminho, dtype=np.uint8), cv2.IMREAD_COLOR)
    if imagem is None:
        raise SystemExit(f"não consegui ler a imagem: {caminho}")
    return imagem


def gravar_imagem(caminho, imagem):
    cv2.imencode(".png", imagem)[1].tofile(caminho)


def elipse(tamanho):
    return cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (tamanho, tamanho))


# --- 1 e 2: máscara do traço e só o Kirin -----------------------------------


def mascara_do_traco(imagem):
    vermelho = imagem[:, :, 2]
    realce = cv2.morphologyEx(vermelho, cv2.MORPH_TOPHAT, elipse(TAMANHO_DO_TOPHAT_PX))
    # Só o miolo: o pixel fica se está perto do mais claro da vizinhança. Um limiar fixo mais alto afinaria o
    # traço forte mas apagaria o fraco; assim o traço fraco fica inteiro e o forte perde a franja do halo.
    topo = cv2.dilate(vermelho, elipse(JANELA_DO_MIOLO_PX))
    miolo = vermelho.astype(np.int32) >= topo.astype(np.int32) - QUEDA_MAXIMA_DO_MIOLO
    return ((realce > LIMIAR_DO_TOPHAT) & (vermelho > LIMIAR_DE_BRILHO) & miolo).astype(np.uint8)


def so_o_kirin(imagem, mascara):
    """Fica o componente cujo halo é ciano: descarta relâmpago cinza do fundo e o prédio."""
    altura, largura = mascara.shape
    ciano = imagem[:, :, 1].astype(np.int32) - imagem[:, :, 2].astype(np.int32)
    total, rotulos, medidas, _ = cv2.connectedComponentsWithStats(mascara, connectivity=8)
    corpo = np.zeros_like(mascara)
    folga = ANEL_DO_HALO_PX // 2 + 2
    mantidos = 0
    for i in range(1, total):
        if medidas[i, cv2.CC_STAT_AREA] < AREA_MINIMA_PX:
            continue
        x, y, w, h = (int(medidas[i, k]) for k in range(4))
        x0, y0, x1, y1 = max(0, x - folga), max(0, y - folga), min(largura, x + w + folga), min(altura, y + h + folga)
        componente = (rotulos[y0:y1, x0:x1] == i).astype(np.uint8)
        anel = (cv2.dilate(componente, elipse(ANEL_DO_HALO_PX)) > 0) & (cv2.dilate(componente, elipse(MIOLO_DO_HALO_PX)) == 0) & (mascara[y0:y1, x0:x1] == 0)
        if not anel.any():
            continue
        if ciano[y0:y1, x0:x1][anel].mean() >= CIANO_MINIMO_DO_HALO:
            corpo[rotulos == i] = 1
            mantidos += 1
    return corpo, total - 1, mantidos


# --- 3: funde pares paralelos muito próximos --------------------------------


def fundir_pares(corpo):
    base = cv2.morphologyEx(corpo, cv2.MORPH_CLOSE, elipse(FECHA_QUEBRA_PX))
    fechado = cv2.morphologyEx(base, cv2.MORPH_CLOSE, elipse(VAO_MAXIMO_PX))
    vaos = ((fechado > 0) & (base == 0)).astype(np.uint8)
    total, rotulos = cv2.connectedComponents(vaos, connectivity=8)
    fundida = base.copy()
    pares = np.zeros_like(base)
    for i in range(1, total):
        ys, xs = np.nonzero(rotulos == i)
        (_, (lado_a, lado_b), _) = cv2.minAreaRect(np.column_stack([xs, ys]).astype(np.float32))
        # Vão curto = ponta de um V ou vão entre dentes: fica aberto (o canto vivo é do desenho).
        if max(lado_a, lado_b) >= COMPRIMENTO_MINIMO_DO_PAR_PX:
            fundida[rotulos == i] = 1
            pares[rotulos == i] = 1
    return fundida, pares


# --- 4: esqueleto como grafo -------------------------------------------------

VIZINHOS = [(-1, -1), (0, -1), (1, -1), (-1, 0), (1, 0), (-1, 1), (0, 1), (1, 1)]


def afinar(mascara):
    suave = cv2.medianBlur(mascara * 255, 3)
    fino = cv2.ximgproc.thinning(suave, thinningType=cv2.ximgproc.THINNING_ZHANGSUEN)
    esqueleto = (fino > 0).astype(np.uint8)
    esqueleto[0, :] = esqueleto[-1, :] = 0
    esqueleto[:, 0] = esqueleto[:, -1] = 0
    limpar_escadas(esqueleto)
    return esqueleto


def limpar_escadas(e):
    """Tira o pixel de quina (dois vizinhos em L): sem ele cada pixel de linha tem exatamente 2 vizinhos."""
    ys, xs = np.nonzero(e)
    for y, x in zip(ys.tolist(), xs.tolist()):
        if not e[y, x]:
            continue
        n, s, les, oes = e[y - 1, x], e[y + 1, x], e[y, x + 1], e[y, x - 1]
        if n and les and not (s or oes or e[y + 1, x - 1]) or n and oes and not (s or les or e[y + 1, x + 1]) or s and les and not (n or oes or e[y - 1, x - 1]) or s and oes and not (n or les or e[y - 1, x + 1]):
            e[y, x] = 0


def comprimento(pontos):
    p = np.asarray(pontos, dtype=np.float64)
    if len(p) < 2:
        return 0.0
    return float(np.hypot(*(p[1:] - p[:-1]).T).sum())


def tracar_grafo(e):
    """Arestas do esqueleto: caminho de pixels entre dois nós (ponta ou junção) e laços soltos.

    Devolve (arestas, posicao_dos_nos, pixels_dos_nos). Aresta = dict(a, b, pontos, miolo):
    `pontos` começa e termina na posição do nó (centro do aglomerado), `miolo` são os pixels do caminho.
    """
    vizinhanca = cv2.filter2D(e, cv2.CV_16S, np.ones((3, 3), dtype=np.float32), borderType=cv2.BORDER_CONSTANT) - e
    eh_no = ((e == 1) & (vizinhanca != 2)).astype(np.uint8)
    total, rotulo_do_no = cv2.connectedComponents(eh_no, connectivity=8)
    posicao = {}
    pixels = {}
    for i in range(1, total):
        ys, xs = np.nonzero(rotulo_do_no == i)
        posicao[i] = (float(xs.mean()), float(ys.mean()))
        pixels[i] = list(zip(xs.tolist(), ys.tolist()))
    visitado = np.zeros_like(e)
    arestas = []

    def seguir(x, y, veio_x, veio_y):
        """Anda pelos pixels de 2 vizinhos a partir de (x, y) até bater num nó. Devolve (miolo, nó final ou 0)."""
        miolo = [(x, y)]
        visitado[y, x] = 1
        while True:
            # Pixel de linha tem exatamente 2 vizinhos: de onde vim e para onde vou.
            proximo = None
            for dx, dy in VIZINHOS:
                nx, ny = x + dx, y + dy
                if e[ny, nx] and not (nx == veio_x and ny == veio_y):
                    proximo = (nx, ny)
                    break
            if proximo is None:
                return miolo, 0
            if rotulo_do_no[proximo[1], proximo[0]]:
                return miolo, int(rotulo_do_no[proximo[1], proximo[0]])
            if visitado[proximo[1], proximo[0]]:
                return miolo, 0
            veio_x, veio_y = x, y
            x, y = proximo
            miolo.append((x, y))
            visitado[y, x] = 1

    for i, lista in pixels.items():
        for px, py in lista:
            for dx, dy in VIZINHOS:
                x, y = px + dx, py + dy
                if not e[y, x] or rotulo_do_no[y, x] or visitado[y, x]:
                    continue
                miolo, fim = seguir(x, y, px, py)
                if fim == 0:
                    continue
                if fim == i and len(miolo) <= 2:
                    continue
                arestas.append({"a": i, "b": fim, "pontos": [posicao[i]] + [(float(a), float(b)) for a, b in miolo] + [posicao[fim]], "miolo": miolo})
    # Laços sem nó nenhum.
    ys, xs = np.nonzero((e == 1) & (rotulo_do_no == 0) & (visitado == 0))
    for x, y in zip(xs.tolist(), ys.tolist()):
        if visitado[y, x]:
            continue
        miolo = [(x, y)]
        visitado[y, x] = 1
        while True:
            achou = False
            for dx, dy in VIZINHOS:
                nx, ny = x + dx, y + dy
                if e[ny, nx] and not visitado[ny, nx] and not rotulo_do_no[ny, nx]:
                    x, y = nx, ny
                    miolo.append((x, y))
                    visitado[y, x] = 1
                    achou = True
                    break
            if not achou:
                break
        if len(miolo) >= 8:
            pontos = [(float(a), float(b)) for a, b in miolo]
            arestas.append({"a": 0, "b": 0, "pontos": pontos + [pontos[0]], "miolo": miolo})
    return arestas, posicao, pixels


def podar(e):
    """Apaga esporões e fragmentos soltos até o grafo parar de mudar."""
    for _ in range(8):
        arestas, _, pixels = tracar_grafo(e)
        grau = {}
        for a in arestas:
            for no in (a["a"], a["b"]):
                if no:
                    grau[no] = grau.get(no, 0) + 1
        mudou = False
        for a in arestas:
            if a["a"] == 0:
                continue
            ga, gb = grau[a["a"]], grau[a["b"]]
            tamanho = comprimento(a["pontos"])
            esporao = (ga == 1) != (gb == 1) and max(ga, gb) >= 3 and tamanho < ESPORAO_MAXIMO_PX
            solto = ga == 1 and gb == 1 and a["a"] != a["b"] and tamanho < FRAGMENTO_MINIMO_PX
            if not (esporao or solto):
                continue
            for x, y in a["miolo"]:
                e[y, x] = 0
            for no in (a["a"], a["b"]):
                if grau[no] == 1:
                    for x, y in pixels[no]:
                        e[y, x] = 0
            mudou = True
        # Nó isolado (pixel sem vizinho) não vira traço.
        isolado = (cv2.filter2D(e, cv2.CV_16S, np.ones((3, 3), dtype=np.float32), borderType=cv2.BORDER_CONSTANT) - e == 0) & (e == 1)
        if isolado.any():
            e[isolado] = 0
        if not mudou:
            break
        limpar_escadas(e)
    return e


def direcao_de_saida(aresta, lado):
    pontos = aresta["pontos"] if lado == 0 else aresta["pontos"][::-1]
    alvo = pontos[min(len(pontos) - 1, PASSO_DA_DIRECAO_PX)]
    dx, dy = alvo[0] - pontos[0][0], alvo[1] - pontos[0][1]
    norma = math.hypot(dx, dy) or 1.0
    return dx / norma, dy / norma


def emendar(arestas):
    """Junta as arestas que seguem reto por uma junção: traços compridos em vez de pedaços."""
    pontas_do_no = {}
    for k, a in enumerate(arestas):
        if a["a"] == 0:
            continue
        pontas_do_no.setdefault(a["a"], []).append((k, 0))
        pontas_do_no.setdefault(a["b"], []).append((k, 1))
    elo = {}
    limite = math.cos(math.radians(DESVIO_MAXIMO_DA_EMENDA_GRAUS))
    for pontas in pontas_do_no.values():
        if len(pontas) < 2:
            continue
        candidatos = []
        for i in range(len(pontas)):
            for j in range(i + 1, len(pontas)):
                if pontas[i][0] == pontas[j][0]:
                    continue
                di = direcao_de_saida(arestas[pontas[i][0]], pontas[i][1])
                dj = direcao_de_saida(arestas[pontas[j][0]], pontas[j][1])
                reto = -(di[0] * dj[0] + di[1] * dj[1])
                if reto >= limite:
                    candidatos.append((-reto, i, j))
        usados = set()
        for _, i, j in sorted(candidatos):
            if i in usados or j in usados:
                continue
            usados.update((i, j))
            elo[pontas[i]] = pontas[j]
            elo[pontas[j]] = pontas[i]
    tracos = []
    feito = set()
    for k, a in enumerate(arestas):
        if k in feito:
            continue
        if a["a"] == 0:
            feito.add(k)
            tracos.append({"trechos": [list(a["pontos"])], "fechado": True, "laco": True})
            continue
        # Volta até o começo da corrente (ou até dar a volta inteira).
        atual = (k, 0)
        fechado = False
        while atual in elo:
            outra, lado = elo[atual]
            atual = (outra, 1 - lado)
            if outra == k:
                fechado = True
                break
        # Anda para a frente juntando os pontos.
        aresta, entrada = atual
        trechos = []
        while True:
            feito.add(aresta)
            trechos.append(arestas[aresta]["pontos"] if entrada == 0 else arestas[aresta]["pontos"][::-1])
            saida = (aresta, 1 - entrada)
            if saida not in elo:
                break
            aresta, entrada = elo[saida]
            if aresta in feito:
                break
        tracos.append({"trechos": trechos, "fechado": fechado, "laco": False})
    return tracos


# --- 5: simplificação ---------------------------------------------------------


def simplificar(traco):
    """Douglas-Peucker por trecho: as junções ficam como vértice (os traços que saem delas encostam exatamente)."""
    if traco["laco"]:
        pontos = np.asarray(traco["trechos"][0], dtype=np.float32)
        curva = cv2.approxPolyDP(pontos[:-1].reshape(-1, 1, 2), TOLERANCIA_DA_SIMPLIFICACAO_PX, True).reshape(-1, 2)
        return np.vstack([curva, curva[:1]]).astype(np.float64), True
    partes = []
    for trecho in traco["trechos"]:
        pontos = np.asarray(trecho, dtype=np.float32)
        curva = cv2.approxPolyDP(pontos.reshape(-1, 1, 2), TOLERANCIA_DA_SIMPLIFICACAO_PX, False).reshape(-1, 2)
        partes.append(curva if not partes else curva[1:])
    return np.vstack(partes).astype(np.float64), traco["fechado"]


def meia_largura(curva, distancia):
    """Meia largura do traço em cada vértice: mediana do campo de distância nos dois meios segmentos vizinhos."""
    altura, largura = distancia.shape
    n = len(curva)
    saida = []
    for i in range(n):
        amostras = []
        for j in (i - 1, i + 1):
            if j < 0 or j >= n:
                continue
            for f in (0.15, 0.3, 0.45):
                x = curva[i][0] + (curva[j][0] - curva[i][0]) * f
                y = curva[i][1] + (curva[j][1] - curva[i][1]) * f
                amostras.append(distancia[min(altura - 1, max(0, round(y))), min(largura - 1, max(0, round(x)))])
        valor = float(np.median(amostras)) if amostras else MEIA_LARGURA_MINIMA_PX
        saida.append(min(MEIA_LARGURA_MAXIMA_PX, max(MEIA_LARGURA_MINIMA_PX, valor)))
    return saida


# --- 6: olho, chegada e partes -------------------------------------------------


def eixos(pontos):
    """Centro, meios eixos e ângulo (eixo maior) de uma nuvem de pontos, por componentes principais."""
    p = np.asarray(pontos, dtype=np.float64)
    media = p.mean(axis=0)
    valores, vetores = np.linalg.eigh(np.cov((p - media).T))
    maior = vetores[:, int(np.argmax(valores))]
    if maior[1] < 0:
        maior = -maior
    menor = np.array([-maior[1], maior[0]])
    ao_longo = (p - media) @ maior
    atraves = (p - media) @ menor
    centro = media + maior * (ao_longo.max() + ao_longo.min()) / 2 + menor * (atraves.max() + atraves.min()) / 2
    return centro, (ao_longo.max() - ao_longo.min()) / 2 + 0.5, (atraves.max() - atraves.min()) / 2 + 0.5, math.atan2(maior[1], maior[0])


def achar_olho(imagem):
    """A íris é a mancha vermelha; a esclera, a mancha escura colada nela. Só UM olho aparece nessa pose."""
    azul, verde, vermelho = (imagem[:, :, k].astype(np.int32) for k in range(3))
    rubro = ((vermelho > 75) & (verde < 130) & (vermelho - verde > 25) & (vermelho - azul > 0)).astype(np.uint8)
    total, rotulos, medidas, centros = cv2.connectedComponentsWithStats(rubro, connectivity=8)
    melhor = None
    for i in range(1, total):
        longe = math.hypot(centros[i][0] - OLHO_ESPERADO_PX[0], centros[i][1] - OLHO_ESPERADO_PX[1])
        if longe > OLHO_DISTANCIA_MAXIMA_PX:
            continue
        if melhor is None or medidas[i, cv2.CC_STAT_AREA] > medidas[melhor, cv2.CC_STAT_AREA]:
            melhor = i
    if melhor is None:
        raise SystemExit(f"não achei a mancha vermelha do olho perto de {OLHO_ESPERADO_PX}")
    ys, xs = np.nonzero(rotulos == melhor)
    iris = np.column_stack([xs, ys])
    # Esclera: escuro (o corpo em volta é ciano claro) a até 40 px da íris, o maior componente.
    escuro = (np.maximum(np.maximum(vermelho, verde), azul) < 105).astype(np.uint8)
    cx, cy = iris.mean(axis=0)
    yy, xx = np.mgrid[0 : imagem.shape[0], 0 : imagem.shape[1]]
    escuro[np.hypot(xx - cx, yy - cy) > 40] = 0
    total, rotulos, medidas, _ = cv2.connectedComponentsWithStats(escuro, connectivity=8)
    if total < 2:
        raise SystemExit("não achei a esclera escura do olho")
    maior = 1 + int(np.argmax(medidas[1:, cv2.CC_STAT_AREA]))
    ys, xs = np.nonzero(rotulos == maior)
    esclera = np.column_stack([xs, ys])
    # O ponto mais claro da íris é o brilho rosa.
    soma = (vermelho + verde + azul)[iris[:, 1], iris[:, 0]]
    brilho = iris[int(np.argmax(soma))]
    return {"iris": iris, "esclera": esclera, "brilho": brilho}


def chegadas(curvas, olho_px):
    """Distância de cada vértice ao olho andando pelo traço (Dijkstra); entre pedaços soltos, salta pelo menor vão."""
    indice = {}
    posicoes = []
    vizinhos = []

    def no(p):
        chave = (round(p[0], 2), round(p[1], 2))
        if chave not in indice:
            indice[chave] = len(posicoes)
            posicoes.append((p[0], p[1]))
            vizinhos.append([])
        return indice[chave]

    def ligar(a, b):
        if a == b:
            return
        custo = math.hypot(posicoes[a][0] - posicoes[b][0], posicoes[a][1] - posicoes[b][1])
        vizinhos[a].append((b, custo))
        vizinhos[b].append((a, custo))

    ids = []
    for curva in curvas:
        linha = []
        anterior = None
        for k, p in enumerate(curva):
            if k > 0:
                # Nós no meio do segmento (só para o caminho): um traço que passa perto de outro pode saltar para ele.
                q = curva[k - 1]
                pedacos = max(1, math.ceil(math.hypot(p[0] - q[0], p[1] - q[1]) / PASSO_DO_CAMINHO_PX))
                for j in range(1, pedacos):
                    meio = no((q[0] + (p[0] - q[0]) * j / pedacos, q[1] + (p[1] - q[1]) * j / pedacos))
                    ligar(anterior, meio)
                    anterior = meio
            atual = no(p)
            if anterior is not None:
                ligar(anterior, atual)
            anterior = atual
            linha.append(atual)
        ids.append(linha)
    pos = np.asarray(posicoes)
    # Salto curto entre traços que não se tocam: custa mais que andar pelo traço, mas o desenho segue do olho para
    # fora sem dar a volta no corpo para alcançar um traço vizinho.
    for a, b in cKDTree(pos).query_pairs(SALTO_MAXIMO_PX):
        custo = math.hypot(pos[a][0] - pos[b][0], pos[a][1] - pos[b][1]) * CUSTO_DO_SALTO
        vizinhos[a].append((b, custo))
        vizinhos[b].append((a, custo))
    distancia = np.full(len(pos), np.inf)
    longe_do_olho = np.hypot(pos[:, 0] - olho_px[0], pos[:, 1] - olho_px[1])
    inicio = int(np.argmin(longe_do_olho))
    distancia[inicio] = longe_do_olho[inicio]
    fila = [(distancia[inicio], inicio)]
    while True:
        while fila:
            d, a = heapq.heappop(fila)
            if d > distancia[a]:
                continue
            for b, custo in vizinhos[a]:
                if d + custo < distancia[b]:
                    distancia[b] = d + custo
                    heapq.heappush(fila, (d + custo, b))
        fora = np.nonzero(~np.isfinite(distancia))[0]
        if len(fora) == 0:
            break
        dentro = np.nonzero(np.isfinite(distancia))[0]
        # Pedaço fora do alcance do salto curto: entra pelo ponto que chega mais cedo.
        vao, quem = cKDTree(pos[dentro]).query(pos[fora])
        chega = distancia[dentro[quem]] + vao * CUSTO_DO_SALTO
        k = int(np.argmin(chega))
        alvo = int(fora[k])
        distancia[alvo] = float(chega[k])
        fila = [(distancia[alvo], alvo)]
    return [[float(distancia[i]) for i in linha] for linha in ids]


def parte_do_traco(curva, olho_px):
    """A região onde cai a maior parte do comprimento do traço."""
    votos = {}
    for a, b in itertools.pairwise(curva):
        passos = max(1, int(math.hypot(b[0] - a[0], b[1] - a[1]) / 4))
        for k in range(passos):
            x = a[0] + (b[0] - a[0]) * (k + 0.5) / passos
            y = a[1] + (b[1] - a[1]) * (k + 0.5) / passos
            nome = "galhada"
            if math.hypot(x - olho_px[0], y - olho_px[1]) <= RAIO_DA_PARTE_OLHO_PX:
                nome = "olho"
            else:
                for regiao, poligono in REGIOES:
                    if cv2.pointPolygonTest(np.asarray(poligono, dtype=np.float32), (float(x), float(y)), False) >= 0:
                        nome = regiao
                        break
            votos[nome] = votos.get(nome, 0) + 1
    return max(votos, key=votos.get) if votos else "galhada"


# --- 7: aderência e provas ------------------------------------------------------


def medir_aderencia(caminho_do_json, corpo, escala):
    """Relê o JSON gravado (é ele que a cena usa) e mede contra a máscara limpa do corpo."""
    with open(caminho_do_json, encoding="utf-8") as arquivo:
        dados = json.load(arquivo)
    o = dados["origem"]
    cx, cy, h = o["centroPx"][0], o["centroPx"][1], o["alturaPx"]
    altura, largura = corpo.shape
    vetor = np.zeros((altura, largura), dtype=np.uint8)
    amostras = []
    for traco in dados["tracos"]:
        p = np.asarray(traco["pontos"], dtype=np.float64).reshape(-1, 2)
        px = np.column_stack([p[:, 0] * h + cx, cy - p[:, 1] * h]) * escala
        cv2.polylines(vetor, [np.round(px * 16).astype(np.int32).reshape(-1, 1, 2)], False, 255, 1, cv2.LINE_8, 4)
        for a, b in itertools.pairwise(px):
            passos = max(1, math.ceil(np.hypot(*(b - a)) * 2))
            for k in range(passos):
                amostras.append(a + (b - a) * (k + 0.5) / passos)
    ate_o_vetor = cv2.distanceTransform((vetor == 0).astype(np.uint8), cv2.DIST_L2, 5)
    ate_a_referencia = cv2.distanceTransform((corpo == 0).astype(np.uint8), cv2.DIST_L2, 5)
    cobertura = float((ate_o_vetor[corpo > 0] <= TOLERANCIA_DA_ADERENCIA_PX).mean())
    amostras = np.asarray(amostras)
    xs = np.clip(np.round(amostras[:, 0]).astype(int), 0, largura - 1)
    ys = np.clip(np.round(amostras[:, 1]).astype(int), 0, altura - 1)
    precisao = float((ate_a_referencia[ys, xs] <= TOLERANCIA_DA_ADERENCIA_PX).mean())
    return {
        "larguraDaMedidaPx": largura,
        "toleranciaPx": TOLERANCIA_DA_ADERENCIA_PX,
        "coberturaPct": round(cobertura * 100, 2),
        "precisaoPct": round(precisao * 100, 2),
        "metaPct": META_DA_ADERENCIA * 100,
        "passou": bool(cobertura >= META_DA_ADERENCIA and precisao >= META_DA_ADERENCIA),
        "pixelsDoTracoDaReferencia": int((corpo > 0).sum()),
        "comprimentoDoVetorPx": round(len(amostras) / 2, 1),
        "tracos": len(dados["tracos"]),
        "pontos": int(sum(len(t["pontos"]) // 2 for t in dados["tracos"])),
        "porParte": {nome: sum(1 for t in dados["tracos"] if t["parte"] == nome) for nome in dados["partes"]},
    }, ate_o_vetor


def pintar_provas(pasta, imagem, corpo, pares, esqueleto, caminho_do_json, ate_o_vetor, medidas):
    with open(caminho_do_json, encoding="utf-8") as arquivo:
        dados = json.load(arquivo)
    o = dados["origem"]
    cx, cy, h = o["centroPx"][0], o["centroPx"][1], o["alturaPx"]

    def em_px(x, y):
        return x * h + cx, cy - y * h

    escura = (imagem.astype(np.float32) * 0.38).astype(np.uint8)
    for traco in dados["tracos"]:
        p = np.asarray(traco["pontos"], dtype=np.float64).reshape(-1, 2)
        px = np.column_stack(em_px(p[:, 0], p[:, 1]))
        cv2.polylines(escura, [np.round(px * 16).astype(np.int32).reshape(-1, 1, 2)], False, COR_DA_PARTE[traco["parte"]], 1, cv2.LINE_AA, 4)
        for x, y in px:
            cv2.circle(escura, (round(x), round(y)), 1, (40, 40, 40), -1)
    olho = dados["olho"]
    for chave, cor in (("esclera", (0, 0, 0)), ("iris", (62, 40, 226))):
        e = olho[chave]
        ex, ey = em_px(e["x"], e["y"])
        cv2.ellipse(escura, (round(ex), round(ey)), (round(e["meioEixoMaior"] * h), round(e["meioEixoMenor"] * h)), -math.degrees(e["angulo"]), 0, 360, cor, -1, cv2.LINE_AA)
    ex, ey = em_px(olho["brilho"]["x"], olho["brilho"]["y"])
    cv2.circle(escura, (round(ex), round(ey)), 2, (154, 122, 255), -1, cv2.LINE_AA)
    y = 20
    for nome in dados["partes"]:
        cv2.putText(escura, nome, (10, y), cv2.FONT_HERSHEY_SIMPLEX, 0.5, COR_DA_PARTE[nome], 1, cv2.LINE_AA)
        y += 18
    texto = f"cobertura {medidas['coberturaPct']:.1f}%  precisao {medidas['precisaoPct']:.1f}%  (tolerancia {TOLERANCIA_DA_ADERENCIA_PX:.0f} px, {medidas['tracos']} tracos, {medidas['pontos']} pontos)"
    cv2.putText(escura, texto, (10, imagem.shape[0] - 12), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (255, 255, 255), 1, cv2.LINE_AA)
    # Ao lado: a máscara limpa do corpo; em vermelho o que o vetor não cobre.
    limpa = cv2.cvtColor(corpo * 255, cv2.COLOR_GRAY2BGR)
    limpa[(corpo > 0) & (ate_o_vetor > TOLERANCIA_DA_ADERENCIA_PX)] = (40, 40, 255)
    cv2.putText(limpa, f"mascara limpa do corpo (vermelho = fora de {TOLERANCIA_DA_ADERENCIA_PX:.0f} px do vetor)", (10, imagem.shape[0] - 12), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (255, 255, 255), 1, cv2.LINE_AA)
    gravar_imagem(os.path.join(pasta, "traco-sobre-referencia.png"), np.hstack([escura, limpa]))
    # A cabeça ampliada (o vetor por cima da referência escurecida), para conferir olho, focinho e presas.
    x0, y0, x1, y1 = 520, 230, 840, 640
    gravar_imagem(os.path.join(pasta, "traco-sobre-referencia-cabeca.png"), cv2.resize(escura[y0:y1, x0:x1], None, fx=3, fy=3, interpolation=cv2.INTER_CUBIC))
    # As etapas: máscara do corpo (branco), vãos fundidos (laranja) e esqueleto (verde).
    etapas = cv2.cvtColor(corpo * 110, cv2.COLOR_GRAY2BGR)
    etapas[pares > 0] = (0, 140, 255)
    etapas[esqueleto > 0] = (80, 255, 80)
    gravar_imagem(os.path.join(pasta, "etapas-da-extracao.png"), etapas)
    # A ordem do desenho: do olho (azul) para fora (vermelho), pela chegada de cada vértice.
    ordem = (imagem.astype(np.float32) * 0.2).astype(np.uint8)
    paleta = cv2.applyColorMap(np.arange(256, dtype=np.uint8).reshape(-1, 1), cv2.COLORMAP_JET).reshape(-1, 3)
    for traco in dados["tracos"]:
        p = np.asarray(traco["pontos"], dtype=np.float64).reshape(-1, 2)
        px = np.column_stack(em_px(p[:, 0], p[:, 1]))
        for a, b, ca, cb in zip(px[:-1], px[1:], traco["chegadas"][:-1], traco["chegadas"][1:]):
            cor = tuple(int(v) for v in paleta[round((ca + cb) / 2 * 255)])
            cv2.line(ordem, (round(a[0] * 16), round(a[1] * 16)), (round(b[0] * 16), round(b[1] * 16)), cor, 2, cv2.LINE_AA, 4)
    gravar_imagem(os.path.join(pasta, "ordem-do-desenho.png"), ordem)


def arredondar(valores, casas=4):
    return [round(float(v), casas) for v in valores]


def main():
    if len(sys.argv) != 4:
        raise SystemExit(__doc__)
    referencia, saida_json, pasta = sys.argv[1], sys.argv[2], sys.argv[3]
    os.makedirs(pasta, exist_ok=True)
    os.makedirs(os.path.dirname(os.path.abspath(saida_json)), exist_ok=True)
    imagem = ler_imagem(referencia)
    if imagem.shape[1] != LARGURA_DA_MEDIDA_PX:
        raise SystemExit(f"a referência precisa ter {LARGURA_DA_MEDIDA_PX} px de largura (veio {imagem.shape[1]}): os parâmetros são em pixels dela")

    mascara = mascara_do_traco(imagem)
    corpo, componentes, mantidos = so_o_kirin(imagem, mascara)
    fundida, pares = fundir_pares(corpo)
    esqueleto = podar(afinar(fundida))
    arestas, _, _ = tracar_grafo(esqueleto)
    correntes = emendar(arestas)
    distancia = cv2.distanceTransform(fundida, cv2.DIST_L2, 5)

    olho = achar_olho(imagem)
    olho_inteiro = np.vstack([olho["iris"], olho["esclera"]])
    centro_do_olho_px = eixos(olho_inteiro)[0]

    curvas = []
    fechados = []
    for corrente in correntes:
        curva, fechado = simplificar(corrente)
        if len(curva) < 2 or comprimento(curva) < FRAGMENTO_MINIMO_PX:
            continue
        curvas.append(curva)
        fechados.append(fechado)
    larguras = [meia_largura(curva, distancia) for curva in curvas]
    tempos = chegadas(curvas, centro_do_olho_px)
    maior_chegada = max(max(linha) for linha in tempos)

    todos = np.vstack(curvas)
    x0, y0 = todos.min(axis=0)
    x1, y1 = todos.max(axis=0)
    cx, cy, altura = (x0 + x1) / 2, (y0 + y1) / 2, y1 - y0

    def normal(p):
        p = np.asarray(p, dtype=np.float64)
        return np.column_stack([(p[:, 0] - cx) / altura, (cy - p[:, 1]) / altura])

    tracos = []
    for curva, fechado, largura, tempo in zip(curvas, fechados, larguras, tempos):
        # Do olho para fora: o traço começa na ponta que chega primeiro.
        if tempo[-1] < tempo[0]:
            curva, largura, tempo = curva[::-1], largura[::-1], tempo[::-1]
        tracos.append(
            {
                "parte": parte_do_traco(curva, centro_do_olho_px),
                "fechado": bool(fechado),
                "primeira": min(tempo),
                "pontos": arredondar(normal(curva).reshape(-1)),
                "larguras": arredondar(np.asarray(largura) / altura, 5),
                "chegadas": arredondar(np.asarray(tempo) / maior_chegada),
            }
        )
    tracos.sort(key=lambda t: t["primeira"])
    for ordem, traco in enumerate(tracos):
        traco["ordem"] = ordem
        del traco["primeira"]

    def elipse_normal(pontos_px):
        # Medida em pixels (com meio pixel de folga: o pixel tem tamanho) e só então normalizada; y vira, o ângulo troca de sinal.
        centro, maior, menor, angulo = eixos(pontos_px)
        c = normal([centro])[0]
        return {"x": round(float(c[0]), 4), "y": round(float(c[1]), 4), "meioEixoMaior": round(float(maior / altura), 4), "meioEixoMenor": round(float(menor / altura), 4), "angulo": round(float(-angulo), 4)}

    esclera = elipse_normal(olho_inteiro)
    iris = elipse_normal(olho["iris"])
    brilho = normal([olho["brilho"]])[0]
    dados = {
        "versao": 1,
        "origem": {
            "arquivo": os.path.basename(referencia),
            "larguraPx": int(imagem.shape[1]),
            "alturaDaImagemPx": int(imagem.shape[0]),
            "centroPx": [round(float(cx), 2), round(float(cy), 2)],
            "alturaPx": round(float(altura), 2),
        },
        "caixa": {"x0": round(float((x0 - cx) / altura), 4), "y0": -0.5, "x1": round(float((x1 - cx) / altura), 4), "y1": 0.5},
        "partes": PARTES,
        "olho": {
            "x": esclera["x"],
            "y": esclera["y"],
            "raio": esclera["meioEixoMaior"],
            "esclera": esclera,
            "iris": iris,
            "brilho": {"x": round(float(brilho[0]), 4), "y": round(float(brilho[1]), 4), "raio": round(1.5 / altura, 4)},
        },
        "tracos": tracos,
    }
    with open(saida_json, "w", encoding="utf-8", newline="\n") as arquivo:
        json.dump(dados, arquivo, ensure_ascii=False, separators=(",", ":"))
        arquivo.write("\n")

    escala = LARGURA_DA_MEDIDA_PX / imagem.shape[1]
    medidas, ate_o_vetor = medir_aderencia(saida_json, corpo, escala)
    medidas["componentesDoLimiar"] = componentes
    medidas["componentesDoKirin"] = mantidos
    medidas["pixelsDosParesFundidos"] = int(pares.sum())
    with open(os.path.join(pasta, "aderencia.json"), "w", encoding="utf-8", newline="\n") as arquivo:
        json.dump(medidas, arquivo, ensure_ascii=False, indent=2)
        arquivo.write("\n")
    pintar_provas(pasta, imagem, corpo, pares, esqueleto, saida_json, ate_o_vetor, medidas)
    print(json.dumps(medidas, ensure_ascii=False))
    print("olho px=({:.1f}, {:.1f}) normalizado=({:.4f}, {:.4f}) caixa px=({:.0f},{:.0f})-({:.0f},{:.0f})".format(centro_do_olho_px[0], centro_do_olho_px[1], esclera["x"], esclera["y"], x0, y0, x1, y1))
    print(
        f"íris: {len(olho['iris'])} px, meios eixos {iris['meioEixoMaior'] * altura:.1f} x {iris['meioEixoMenor'] * altura:.1f} px; "
        f"esclera+íris: {len(olho_inteiro)} px, meios eixos {esclera['meioEixoMaior'] * altura:.1f} x {esclera['meioEixoMenor'] * altura:.1f} px"
    )
    if not medidas["passou"]:
        raise SystemExit("aderência abaixo da meta: ajuste os parâmetros da extração")


if __name__ == "__main__":
    main()
