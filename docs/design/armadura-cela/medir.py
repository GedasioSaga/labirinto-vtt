"""Medidas da cena parada (C1) da armadura na cela.

Uso (dentro do Blender, que lê o PNG sem dependência extra):
    blender --background --factory-startup --python medir.py -- <pasta-dos-quadros>

Lê quadros.json (gravado pelo cena.py) e os quadro-N.png e grava na mesma pasta:
 - medidas.json, cada critério com o número medido e `passou`, e `passou` geral:
     * escuro: luma média (Rec.709 sobre o valor do PNG) <= 0,06 nos quadros 1 a 3 (P1 a P3);
     * olho apagado no P1: luma_p95 da região das órbitas < 0,05;
     * chama crescendo: fração de pixels azuis na região dos olhos sobe P2 < P3 < P4 < P5.
       Azul = B > 1,5 R e B > LIMIAR_AZUL. Sem o piso, o metal preto com reflexo frio da lua (B 0,01, R 0,005)
       contava como azul com a chama apagada; a fração só com B > 1,5 R também vai no json (fracao_b_maior_1_5r);
     * folga armadura-banco: vão <= 1 cm e interpenetração <= 1 cm (medida por raio na cena montada);
     * Object_10 invisível no render (hide_render em todos os quadros).
   Duas regiões por olho, as duas por raio (cena.py, regiao_do_olho: pixel cujo raio da câmera entra na caixa antes
   de bater em algo opaco), o mesmo volume 3D em todos os planos:
     - chama (olhos_px): o domínio da chama, onde a fração azul é medida;
     - órbita (orbitas_px): caixa de 4,4 x 4 cm na boca da órbita, onde o "olho apagado" é medido. O domínio da
       chama sobe 17 cm e cobre a crista do elmo, que o recorte de cima acende (luma_p95 0,12 no P1 sem chama).
 - folha.png: os 5 quadros em 3x2 (640x360 cada) com legenda; olhos.png: recorte ampliado da região dos olhos.
Sai com código 1 se algum critério falhar.

C2b, animação de 16 s (Python do sistema com numpy, matplotlib e ffmpeg; sem Blender):
    python medir.py <pasta-do-animar> --animacao
Lê quadros.json, grafico.json, quadros/NNNN.png e o MP4 do animar.py; grava medidas.json, grafico.png e folha-16.png.
Os critérios estão em CRITERIOS_C2B. Sai com código 1 se algum falhar.
"""
import itertools
import json
import math
import os
import subprocess
import sys

import numpy as np

LUMA_MAXIMA = 0.06
OLHO_APAGADO = 0.05
LIMIAR_AZUL = 0.08
FOLGA_MAXIMA = 0.01
FONTE = "/Windows/Fonts/arial.ttf"


def ler_png(caminho):
    import bpy

    imagem = bpy.data.images.load(caminho)
    imagem.colorspace_settings.name = "Non-Color"
    largura, altura = imagem.size
    pixels = np.empty(largura * altura * 4, dtype=np.float32)
    imagem.pixels.foreach_get(pixels)
    bpy.data.images.remove(imagem)
    return pixels.reshape(altura, largura, 4)[:, :, :3]  # linha 0 embaixo


def luma(rgb):
    return 0.2126 * rgb[..., 0] + 0.7152 * rgb[..., 1] + 0.0722 * rgb[..., 2]


def mascara_dos_olhos(forma, regioes):
    altura, largura = forma
    mascara = np.zeros((altura, largura), dtype=bool)
    for r in regioes:
        if not r:
            continue
        p = r["passo"]
        for x, y in r["pixels"]:
            mascara[y:min(altura, y + p), x:min(largura, x + p)] = True
    return mascara


def medir_olho(rgb, mascara):
    if not mascara.any():
        return None
    regiao = rgb[mascara]
    b_maior = regiao[:, 2] > 1.5 * regiao[:, 0]
    azul = b_maior & (regiao[:, 2] > LIMIAR_AZUL)
    return {
        "pixels": int(mascara.sum()),
        "luma_p95": round(float(np.percentile(luma(regiao), 95)), 4),
        "luma_max": round(float(luma(regiao).max()), 4),
        "b_max": round(float(regiao[:, 2].max()), 4),
        "fracao_azul": round(float(azul.mean()), 5),
        "fracao_b_maior_1_5r": round(float(b_maior.mean()), 5),
    }


def legenda(q):
    return f"P{q['n']} {q['rotulo']} - chama {q['chama']} - aura {q['aura']}"


def montar(pasta, quadros, filtros_por_quadro, nome):
    entradas, filtros = [], []
    for i, q in enumerate(quadros):
        entradas += ["-i", os.path.join(pasta, q["arquivo"])]
        filtros.append(f"[{i}:v]{filtros_por_quadro(q)},pad=640:392:0:0:black,"
                       f"drawtext=fontfile={FONTE}:text='{legenda(q)}':fontcolor=white:fontsize=18:x=10:y=366[q{i}]")
    n = len(quadros)
    layout = "|".join(f"{(i % 3) * 640}_{(i // 3) * 392}" for i in range(n))
    filtros.append("".join(f"[q{i}]" for i in range(n)) + f"xstack=inputs={n}:layout={layout}:fill=black[saida]")
    saida = os.path.join(pasta, nome)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", *entradas, "-filter_complex", ";".join(filtros),
                    "-map", "[saida]", "-frames:v", "1", saida], check=True)
    return saida


def recorte_dos_olhos(q):
    """Caixa 16:9 em volta das regiões dos dois olhos (com 20% de margem), em pixels de cima para baixo."""
    largura, altura = q["resolucao"]
    regioes = [r for r in q["olhos_px"] if r]
    x0 = min(r["x0"] for r in regioes)
    x1 = max(r["x1"] for r in regioes)
    y0 = min(r["y0"] for r in regioes)
    y1 = max(r["y1"] for r in regioes)
    w = max((x1 - x0) * 1.2, (y1 - y0) * 1.2 * 16 / 9, 64 * largura / 1920)
    w = min(w, largura)
    h = w * 9 / 16
    cx, cy = (x0 + x1) / 2, altura - (y0 + y1) / 2
    xa = int(min(max(cx - w / 2, 0), largura - w))
    ya = int(min(max(cy - h / 2, 0), altura - h))
    return f"crop={int(w)}:{int(h)}:{xa}:{ya},scale=640:360:flags=lanczos"


# ================================================================ C2b: animação (Python do sistema, sem Blender)
# A linha do tempo (planos, cortes, brasa, nascimento da chama, explosão, preto) vem do quadros.json do animar.py.
FPS = 60
TOLERANCIA_DURACAO = 0.1
LUMA_MAXIMA_ANTES_DO_P5 = 0.06
OLHO_APAGADO_ATE = 7.9
JANELA_AZUL_S = 0.5
ELMO_SOBRE_CHAMA_MAX = 0.15
LIMITE_PRETO = 1.0 / 255.0
# clarão, dois jeitos (os dois têm de passar): (1) a luma média varia >= 0,02 em até 6 quadros (borda de subida dessa
# condição); (2) estilo WCAG: transição = a luma média anda >= 0,10 contra o mínimo ou o máximo dos últimos 6 quadros;
# clarão = par de transições. Máximo de 3 em qualquer janela de 1 s
LIMIAR_CLARAO = 0.02
JANELA_CLARAO = 6
LIMIAR_TRANSICAO = 0.10
MAX_CLAROES_POR_S = 3
# brasa: 3 picos crescentes, cada vale <= 40% do pico seguinte, nenhum pixel da região do olho acima de 0,35
BRASA_PICOS = 3
BRASA_VALE_MAX = 0.40
BRASA_PIXEL_MAX = 0.35
BRASA_JANELA_DO_PICO_S = 0.25   # um pico é o maior valor em +-0,25 s (o pulso dura ~0,73 s)
BRASA_PICO_MINIMO = 0.25        # e passa de 25% do maior pico (tira ondinha de ruído)
# névoa no chão do P1
CHAO_TEMPOS = (1.0, 3.0, 5.9)
CHAO_AZUL_MIN = 0.05

CRITERIOS_C2B = {
    "video": "ffprobe: 16,0 +-0,1 s, 960 quadros a 60 fps (rascunho com --passo 2: 480 a 30 fps)",
    "cortes": "os 3 maiores saltos (diferença média de luma entre quadros seguidos) fora da explosão caem em 6, 11 e "
              "14 s (+-1 quadro) e cada corte salta >= 2x o maior salto fora dos cortes em +-0,5 s",
    "distancia": "distância câmera-elmo cai a cada 0,1 s dentro de cada plano e cada plano começa mais perto do que o "
                 "anterior terminou",
    "escuro": f"luma média <= {LUMA_MAXIMA_ANTES_DO_P5} em todo quadro antes do corte para o P5 (14 s)",
    "olho_apagado": "p_brasa = p_chama = 0 e luma_p95 da órbita < 0,05 em toda amostra até 7,9 s",
    "brasa": "de 8,0 s ao nascimento da chama: 3 picos em p_brasa e na luma média da órbita (menos a de 7-8 s), "
             "crescentes, cada vale <= 40% do pico seguinte; nenhum pixel da órbita acima de 0,35",
    "p_chama": "p_chama = 0 até o nascimento, nunca cai dali até 15,2 s e chega a 1 em 15,2 s",
    "azul_sobe": "pixels azuis (B > 1,5 R e B > 0,08) na região da chama: a média de cada janela de 0,5 s sobe dentro "
                 "de cada plano, do nascimento da chama a 15,2 s",
    "nevoa_p1": "chão da cela no P1: fração azul (B > 1,5 R e B > 0,08) >= 5% em 3,0 s e maior em 5,9 s que em 1,0 s",
    "elmo": "emissão do elmo <= 15% da chama em todo quadro com chama",
    "claroes": f"no máximo {MAX_CLAROES_POR_S} clarões em qualquer janela de 1 s (pelos dois jeitos)",
    "preto": "luma máxima <= 1/255 do início do preto (15,7 s) ao fim",
    "cena": "Object_10 invisível no render; vão e interpenetração armadura-banco <= 1 cm",
}


def linha_do_tempo(registro):
    lt = registro["linha_do_tempo"]
    planos = lt["planos"]
    return {
        "duracao": registro["duracao_s"], "cortes": [a / FPS for _n, a, _b in planos[1:]],
        "inicio_do_p5": planos[-1][1] / FPS, "explosao": lt["clarao"][0], "preto": lt["preto"] / FPS,
        "brasa": lt["brasa_inicio_s"], "nasce": lt["chama_nasce_s"], "cheia": lt["chama_cheia_s"],
        "pulsos": lt["brasa_pulsos"],
    }


def ler_rgb(caminho, largura, altura):
    """PNG de cima para baixo, RGB 0-1, decodificado pelo ffmpeg."""
    dados = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", caminho, "-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
                           check=True, capture_output=True).stdout
    return np.frombuffer(dados, np.uint8).reshape(altura, largura, 3).astype(np.float32) / 255.0


def mascara_de_cima(forma, regioes):
    """As regiões por raio têm origem embaixo; o PNG lido pelo ffmpeg vem de cima."""
    return mascara_dos_olhos(forma, regioes)[::-1]


def fracao_azul(regiao):
    return (regiao[:, 2] > 1.5 * regiao[:, 0]) & (regiao[:, 2] > LIMIAR_AZUL)


def medir_quadros(pasta, registro, lt):
    largura, altura = registro["resolucao"]
    passo = registro.get("passo", 1)
    medidas, anterior = [], None
    orbitas = chama = None
    for q in registro["quadros"]:
        # as regiões por raio são gravadas a cada 0,1 s; entre amostras vale a última
        if "orbitas_px" in q:
            orbitas = mascara_de_cima((altura, largura), q["orbitas_px"])
        if "chama_px" in q:
            chama = mascara_de_cima((altura, largura), q["chama_px"])
        if q["i"] % passo:
            continue
        caminho = os.path.join(pasta, "quadros", f"{q['i']:04d}.png")
        if not os.path.exists(caminho):
            raise FileNotFoundError(caminho)
        rgb = ler_rgb(caminho, largura, altura)
        y = luma(rgb)
        m = {"i": q["i"], "t": q["t"], "plano": q["plano"], "fase": q["fase"],
             "luma_media": round(float(y.mean()), 5), "luma_max": round(float(y.max()), 5),
             "salto": round(float(np.abs(y - anterior).mean()), 5) if anterior is not None else 0.0}
        em_plano = q["fase"].startswith("P")
        if em_plano and orbitas is not None and orbitas.any() and q["t"] < lt["nasce"] + 0.05:
            m["orbita_luma_p95"] = round(float(np.percentile(y[orbitas], 95)), 4)
            m["orbita_luma_media"] = round(float(y[orbitas].mean()), 5)
            # só a órbita: o domínio da chama sobe 9 cm e pega a crista acesa pelo recorte (0,64 sem brasa nenhuma)
            m["olho_luma_max"] = round(float(y[orbitas].max()), 4)
        if em_plano and chama is not None and chama.any():
            m["azuis"] = int(fracao_azul(rgb[chama]).sum())
        if em_plano and "chao_px" in q:
            chao = mascara_de_cima((altura, largura), q["chao_px"])
            if chao.any():
                m["chao_pixels"] = int(chao.sum())
                m["chao_fracao_azul"] = round(float(fracao_azul(rgb[chao]).mean()), 4)
        medidas.append(m)
        anterior = y
    return medidas


def avaliar_cortes(medidas, passo, lt):
    """Os maiores saltos fora da explosão caem nos cortes e cada corte salta >= 2x o maior salto fora dos cortes em
    +-0,5 s. Comparação local: a chama do P5 tremula de quadro a quadro mais do que o P1 inteiro muda num corte."""
    eps = 1e-6
    tolerancia = passo / FPS + eps
    cortes = lt["cortes"]
    fora = [m for m in medidas if 0 < m["i"] < lt["explosao"]]
    maiores = sorted(fora, key=lambda m: m["salto"], reverse=True)[:len(cortes)]
    nos_cortes = all(any(abs(m["t"] - c) <= tolerancia for m in maiores) for c in cortes)
    resto = [m for m in fora if not any(abs(m["t"] - c) <= tolerancia for c in cortes)]
    por_corte = []
    for c in cortes:
        salto = max((m["salto"] for m in fora if abs(m["t"] - c) <= tolerancia), default=0.0)
        vizinho = max((m["salto"] for m in resto if abs(m["t"] - c) <= 0.5 + eps), default=0.0)
        por_corte.append({"t": c, "salto": salto, "maior_vizinho_0_5_s": vizinho,
                          "razao": round(salto / vizinho, 2) if vizinho else None, "ok": salto >= 2.0 * vizinho})
    return {"por_corte": por_corte, "maior_salto_fora_dos_cortes": max((m["salto"] for m in resto), default=0.0),
            "passou": bool(nos_cortes and all(x["ok"] for x in por_corte))}


def avaliar_distancia(quadros):
    passos_ruins, inicios, por_plano, ultimo = [], [], {}, {}
    for q in quadros:
        if q["fase"].startswith("P"):
            ultimo[q["plano"]] = q["dist_camera_elmo"]
            if q["i"] % 6 == 0:
                por_plano.setdefault(q["plano"], []).append(q)
    planos = list(por_plano)
    for nome in planos:
        d = [q["dist_camera_elmo"] for q in por_plano[nome]]
        passos_ruins += [{"plano": nome, "t": por_plano[nome][k + 1]["t"]} for k in range(len(d) - 1) if d[k + 1] >= d[k]]
    for a, b in itertools.pairwise(planos):
        primeiro_b = next(q["dist_camera_elmo"] for q in quadros if q["plano"] == b and q["fase"].startswith("P"))
        inicios.append({"de": a, "para": b, "fim_de_a": ultimo[a], "inicio_de_b": primeiro_b, "ok": primeiro_b < ultimo[a]})
    return {"por_plano": {n: [por_plano[n][0]["dist_camera_elmo"], por_plano[n][-1]["dist_camera_elmo"]] for n in planos},
            "passos_que_nao_caem": passos_ruins[:10], "cortes": inicios,
            "passou": not passos_ruins and all(x["ok"] for x in inicios)}


def picos_e_vales(tempos, valores):
    """Picos: o maior valor em +-BRASA_JANELA_DO_PICO_S e acima de BRASA_PICO_MINIMO do maior. Vale k: o menor valor
    entre o pico k e o pico k+1 (o último vai até o fim da série)."""
    t, v = np.array(tempos), np.array(valores)
    if not len(v) or v.max() <= 0:
        return [], []
    picos = []
    for k in range(len(v)):
        janela = np.abs(t - t[k]) <= BRASA_JANELA_DO_PICO_S + 1e-6
        if v[k] >= v[janela].max() and v[k] >= BRASA_PICO_MINIMO * v.max() and (not picos or t[k] - t[picos[-1]] > BRASA_JANELA_DO_PICO_S):
            picos.append(k)
    vales = [int(np.argmin(v[a:b + 1])) + a for a, b in zip(picos, [*picos[1:], len(v) - 1])]
    return ([{"t": round(float(t[k]), 4), "valor": round(float(v[k]), 5)} for k in picos],
            [{"t": round(float(t[k]), 4), "valor": round(float(v[k]), 5)} for k in vales])


def respiracao_ok(picos, vales):
    return (len(picos) == BRASA_PICOS and all(b["valor"] > a["valor"] for a, b in itertools.pairwise(picos))
            and all(vales[k]["valor"] <= BRASA_VALE_MAX * picos[k + 1]["valor"] for k in range(len(picos) - 1)))


def avaliar_olho_apagado(medidas, quadros):
    eps = 1e-6
    orbitas = [m for m in medidas if "orbita_luma_p95" in m and m["t"] <= OLHO_APAGADO_ATE + eps]
    parametros = [q for q in quadros if q["t"] <= OLHO_APAGADO_ATE + eps]
    zerados = all(q["p_brasa"] == 0.0 and q["p_chama"] == 0.0 for q in parametros)
    pior = max((m["orbita_luma_p95"] for m in orbitas), default=None)
    return {"amostras": len(orbitas), "maior_luma_p95": pior, "brasa_e_chama_zeradas": zerados,
            "passou": zerados and bool(orbitas) and pior < OLHO_APAGADO}


def avaliar_brasa(medidas, quadros, lt):
    eps = 1e-6
    na_fase = [q for q in quadros if lt["brasa"] - eps <= q["t"] < lt["nasce"] - eps]
    picos_p, vales_p = picos_e_vales([q["t"] for q in na_fase], [q["p_brasa"] for q in na_fase])
    base = [m["orbita_luma_media"] for m in medidas if lt["brasa"] - 1.0 <= m["t"] < lt["brasa"] - eps and "orbita_luma_media" in m]
    linha_de_base = float(np.mean(base)) if base else 0.0
    medidas_fase = [m for m in medidas if lt["brasa"] - eps <= m["t"] < lt["nasce"] - eps and "orbita_luma_media" in m]
    bruto = np.array([m["orbita_luma_media"] - linha_de_base for m in medidas_fase])
    # média móvel de 3 amostras: o tremor da poeira no feixe não pode virar pico
    suave = np.convolve(np.pad(bruto, 1, mode="edge"), np.ones(3) / 3.0, mode="valid") if len(bruto) else bruto
    picos_l, vales_l = picos_e_vales([m["t"] for m in medidas_fase], suave.tolist())
    pixel_max = max((m["olho_luma_max"] for m in medidas_fase), default=None)
    return {"linha_de_base_da_orbita": round(linha_de_base, 5),
            "p_brasa": {"picos": picos_p, "vales": vales_p, "ok": respiracao_ok(picos_p, vales_p)},
            "luma_da_orbita": {"picos": picos_l, "vales": vales_l, "ok": respiracao_ok(picos_l, vales_l)},
            "maior_pixel_do_olho": pixel_max,
            "passou": respiracao_ok(picos_p, vales_p) and respiracao_ok(picos_l, vales_l)
            and pixel_max is not None and pixel_max <= BRASA_PIXEL_MAX}


def avaliar_chama(quadros, lt):
    eps = 1e-6
    antes = [q["p_chama"] for q in quadros if q["t"] < lt["nasce"] - eps]
    durante = [q["p_chama"] for q in quadros if lt["nasce"] - eps <= q["t"] <= lt["cheia"] + eps]
    quedas = [b - a for a, b in itertools.pairwise(durante) if b < a - 1e-9]
    return {"max_antes_do_nascimento": max(antes), "no_nascimento": durante[0], "em_15_2": durante[-1],
            "quedas": len(quedas), "passou": max(antes) == 0.0 and not quedas and abs(durante[-1] - 1.0) < 1e-3}


def avaliar_azul(medidas, lt):
    eps = 1e-6
    janelas = {}
    for m in medidas:
        if "azuis" not in m or not (lt["nasce"] - eps <= m["t"] < lt["cheia"] - eps):
            continue
        k = math.floor((m["t"] - lt["nasce"] + eps) / JANELA_AZUL_S)
        janelas.setdefault((m["plano"], k), []).append(m["azuis"])
    por_plano = {}
    for (plano, k), valores in sorted(janelas.items()):
        por_plano.setdefault(plano, []).append((round(lt["nasce"] + k * JANELA_AZUL_S, 2), round(float(np.mean(valores)), 1)))
    quedas = [{"plano": p, "t": b[0], "de": a[1], "para": b[1]}
              for p, lista in por_plano.items() for a, b in itertools.pairwise(lista) if b[1] <= a[1]]
    return {"medias_por_plano": por_plano, "janelas_que_nao_sobem": quedas, "passou": not quedas and bool(por_plano)}


def avaliar_nevoa_p1(medidas):
    no_chao = [m for m in medidas if "chao_fracao_azul" in m]
    em = {}
    for alvo in CHAO_TEMPOS:
        perto = min(no_chao, key=lambda m: abs(m["t"] - alvo), default=None)
        em[str(alvo)] = perto["chao_fracao_azul"] if perto and abs(perto["t"] - alvo) <= 0.05 else None
    p1 = [m["luma_media"] for m in medidas if m["plano"] == "P1" and m["fase"] == "P1"]
    ok = (None not in em.values() and em["3.0"] >= CHAO_AZUL_MIN and em["5.9"] > em["1.0"]
          and max(p1) <= LUMA_MAXIMA_ANTES_DO_P5)
    return {"fracao_azul_no_chao": em, "amostras_do_chao": [(m["t"], m["chao_fracao_azul"]) for m in no_chao],
            "pixels_do_chao_em_5_9": next((m["chao_pixels"] for m in no_chao if abs(m["t"] - 5.9) <= 0.05), None),
            "maior_luma_do_p1": max(p1), "passou": bool(ok)}


def contar_claroes(medidas, fps_efetivo):
    serie = np.array([m["luma_media"] for m in medidas])
    janela = max(1, round(JANELA_CLARAO * fps_efetivo / FPS))
    bordas, antes = [], False
    for k in range(1, len(serie)):
        trecho = serie[max(0, k - janela):k]
        agora = serie[k] - trecho.min() >= LIMIAR_CLARAO or trecho.max() - serie[k] >= LIMIAR_CLARAO
        if agora and not antes:
            bordas.append(medidas[k]["t"])
        antes = agora
    # transição: quadros seguidos com o mesmo sentido são a mesma transição
    transicoes, ultimo = [], (None, 0)
    for k in range(1, len(serie)):
        trecho = serie[max(0, k - janela):k]
        sentido = 1 if serie[k] - trecho.min() >= LIMIAR_TRANSICAO else -1 if trecho.max() - serie[k] >= LIMIAR_TRANSICAO else 0
        if sentido and not (ultimo[0] == k - 1 and ultimo[1] == sentido):
            transicoes.append(medidas[k]["t"])
        if sentido:
            ultimo = (k, sentido)

    def max_em_1s(tempos, divisor):
        return max((sum(1 for x in tempos if t0 <= x < t0 + 1.0) // divisor for t0 in tempos), default=0)

    por_borda, por_par = max_em_1s(bordas, 1), max_em_1s(transicoes, 2)
    return {"bordas_s": bordas, "transicoes_s": transicoes, "max_bordas_em_1_s": por_borda,
            "max_pares_em_1_s": por_par, "passou": por_borda <= MAX_CLAROES_POR_S and por_par <= MAX_CLAROES_POR_S}


def sondar_video(caminho, passo, duracao_alvo):
    comando = ["ffprobe", "-v", "error", "-select_streams", "v:0", "-count_frames", "-show_entries",
               "format=duration:stream=width,height,r_frame_rate,nb_read_frames", "-of", "json", caminho]
    dados = json.loads(subprocess.run(comando, check=True, capture_output=True, text=True).stdout)
    s = dados["streams"][0]
    duracao = float(dados["format"]["duration"])
    num, den = (int(x) for x in s["r_frame_rate"].split("/"))
    esperado = round(duracao_alvo * FPS / passo)
    return {"duracao_s": round(duracao, 4), "quadros": int(s["nb_read_frames"]), "fps": round(num / den, 3),
            "tamanho": [s["width"], s["height"]], "quadros_esperados": esperado,
            "passou": abs(duracao - duracao_alvo) <= TOLERANCIA_DURACAO and int(s["nb_read_frames"]) == esperado
            and abs(num / den - FPS / passo) < 1e-3}


def desenhar_grafico_c2(amostras, medidas, eventos, caminho, lt):
    """Quatro painéis com o mesmo eixo de tempo, uma escala por painel (nunca dois eixos y)."""
    import matplotlib

    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    superficie, tinta, tinta_fraca, grade = "#fcfcfb", "#1f1f1e", "#6b6b68", "#e4e4e0"
    serie = ("#2a78d6", "#eb6834", "#1baf7a")
    t = [a["t"] for a in amostras]
    figura, eixos = plt.subplots(4, 1, figsize=(11, 9), dpi=150, sharex=True, facecolor=superficie)
    orbita = [m for m in medidas if "orbita_luma_media" in m]
    paineis = (
        ("Distância da câmera ao elmo (m)", [("distância", [a["dist_camera_elmo"] for a in amostras], t)]),
        ("Brasa, chama e névoa (0 a 1)", [("p_chama", [a["p_chama"] for a in amostras], t),
                                          ("p_aura", [a["p_aura"] for a in amostras], t),
                                          ("p_brasa", [a["p_brasa"] for a in amostras], t)]),
        ("Luma média da órbita (PNG), até o nascimento da chama",
         [("órbita", [m["orbita_luma_media"] for m in orbita], [m["t"] for m in orbita])]),
        ("Luma média do quadro (PNG)", [("luma média", [m["luma_media"] for m in medidas], [m["t"] for m in medidas])]),
    )
    marcas = [e for e in eventos if e["evento"].startswith(("corte", "explosao", "preto", "chama nasce", "brasa comeca"))]
    for eixo, (titulo, series) in zip(eixos, paineis):
        eixo.set_facecolor(superficie)
        eixo.set_title(titulo, loc="left", fontsize=10, color=tinta)
        eixo.grid(axis="y", color=grade, linewidth=0.8)
        eixo.axvspan(lt["preto"], lt["duracao"], color="#d9d9d4", alpha=0.6, linewidth=0)
        eixo.axvspan(lt["explosao"] / FPS, lt["preto"], color="#e9e9e4", alpha=0.8, linewidth=0)
        for e in marcas:
            eixo.axvline(e["t"], color=tinta_fraca, linewidth=0.7, linestyle=(0, (3, 3)))
        for cor, (rotulo, valores, tempos) in zip(serie, series):
            eixo.plot(tempos, valores, color=cor, linewidth=1.6 if len(tempos) < 400 else 1.0, label=rotulo)
        if len(series) > 1:
            eixo.legend(loc="upper left", fontsize=8, frameon=False, labelcolor=tinta)
        for lado in ("top", "right"):
            eixo.spines[lado].set_visible(False)
        for lado in ("left", "bottom"):
            eixo.spines[lado].set_color(grade)
        eixo.tick_params(colors=tinta_fraca, labelsize=8)
    eixos[3].axhline(LUMA_MAXIMA_ANTES_DO_P5, xmax=lt["inicio_do_p5"] / (lt["duracao"] + 0.5), color=tinta_fraca, linewidth=0.8)
    for k, e in enumerate(marcas):
        rotulo = e["evento"].replace("corte para ", "").replace("explosao: ", "").replace("brasa comeca", "brasa")
        eixos[0].annotate(rotulo, (e["t"], 1.0), xycoords=("data", "axes fraction"), xytext=(2, -10 - 10 * (k % 2)),
                          textcoords="offset points", fontsize=7, color=tinta_fraca)
    eixos[-1].set_xlabel("tempo (s); curvas da cena a cada 0,1 s, lumas em todo quadro renderizado",
                         color=tinta_fraca, fontsize=9)
    eixos[-1].set_xlim(0, lt["duracao"] + 0.5)
    figura.tight_layout()
    figura.savefig(caminho, facecolor=superficie)
    plt.close(figura)


def quadros_da_folha(lt, passo):
    """P1 em 1, 3 e 5,9 s; os dois lados dos cortes; picos e vales da brasa; nascimento; início da explosão."""
    pulsos = [i for par in lt["pulsos"] for i in par]
    lista = [60, 180, 354, *[round(c * FPS) + d for c in lt["cortes"][:2] for d in (-1, 0)], *pulsos,
             round(lt["inicio_do_p5"] * FPS), lt["explosao"], lt["explosao"] + 10]
    return [i - i % passo for i in lista][:16]


def montar_folha_16(pasta, quadros, indices, largura=480, altura=270):
    """16 PNG em 4x4 com o tempo e a fase embaixo (texto por arquivo: vírgula quebra o text= do drawtext)."""
    os.makedirs(os.path.join(pasta, "rotulos"), exist_ok=True)
    por_i = {q["i"]: q for q in quadros}
    entradas, filtros = [], []
    for k, i in enumerate(indices):
        q = por_i[i]
        with open(os.path.join(pasta, "rotulos", f"{k:02d}.txt"), "w", encoding="utf-8") as arquivo:
            arquivo.write(f"{q['t']:.2f} s | {q['fase']} | brasa {q['p_brasa']:.2f} | chama {q['p_chama']:.2f}"
                          .replace(".", ","))
        entradas += ["-i", os.path.join("quadros", f"{i:04d}.png")]
        filtros.append(f"[{k}:v]scale={largura}:{altura},pad={largura}:{altura + 30}:0:0:black,"
                       f"drawtext=fontfile={FONTE}:textfile=rotulos/{k:02d}.txt:fontcolor=white:fontsize=14:x=8:y={altura + 8}[q{k}]")
    n = len(indices)
    layout = "|".join(f"{(k % 4) * largura}_{(k // 4) * (altura + 30)}" for k in range(n))
    filtros.append("".join(f"[q{k}]" for k in range(n)) + f"xstack=inputs={n}:layout={layout}:fill=black[saida]")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", *entradas, "-filter_complex", ";".join(filtros),
                    "-map", "[saida]", "-frames:v", "1", "folha-16.png"], check=True, cwd=pasta)


def medir_animacao(pasta):
    with open(os.path.join(pasta, "quadros.json"), encoding="utf-8") as arquivo:
        registro = json.load(arquivo)
    with open(os.path.join(pasta, "grafico.json"), encoding="utf-8") as arquivo:
        grafico = json.load(arquivo)
    quadros, passo = registro["quadros"], registro.get("passo", 1)
    lt = linha_do_tempo(registro)
    medidas = medir_quadros(pasta, registro, lt)
    eps = 1e-6
    cena = registro["cena"]
    folga = cena["folga_com_o_banco"]
    antes_do_p5 = [m for m in medidas if m["t"] < lt["inicio_do_p5"] - eps]
    preto = [m for m in medidas if m["t"] >= lt["preto"] - eps]
    com_chama = [q for q in quadros if q["p_chama"] > 0]
    criterios = {
        "cortes": avaliar_cortes(medidas, passo, lt),
        "distancia": avaliar_distancia(quadros),
        "escuro": {"maior_luma_media": max(m["luma_media"] for m in antes_do_p5),
                   "passou": max(m["luma_media"] for m in antes_do_p5) <= LUMA_MAXIMA_ANTES_DO_P5},
        "olho_apagado": avaliar_olho_apagado(medidas, quadros),
        "brasa": avaliar_brasa(medidas, quadros, lt),
        "p_chama": avaliar_chama(quadros, lt),
        "azul_sobe": avaliar_azul(medidas, lt),
        "nevoa_p1": avaliar_nevoa_p1(medidas),
        "elmo": {"maior_razao": max(q["elmo_sobre_chama"] for q in com_chama),
                 "passou": max(q["elmo_sobre_chama"] for q in com_chama) <= ELMO_SOBRE_CHAMA_MAX},
        "claroes": contar_claroes(medidas, FPS / passo),
        "preto": {"quadros": len(preto), "luma_max_x255": round(max(m["luma_max"] for m in preto) * 255.0, 2),
                  "passou": bool(preto) and max(m["luma_max"] for m in preto) <= LIMITE_PRETO + 1e-6},
        "cena": {"object_10_hide_render": cena["sobras"].get("Object_10", {}).get("hide_render"),
                 "vao_m": folga["vao_m"], "interpenetracao_m": folga["interpenetracao_m"],
                 "passou": cena["sobras"].get("Object_10", {}).get("hide_render") is True
                 and folga["vao_m"] <= FOLGA_MAXIMA and folga["interpenetracao_m"] <= FOLGA_MAXIMA},
    }
    mp4 = os.path.join(pasta, registro["mp4"])
    criterios["video"] = sondar_video(mp4, passo, lt["duracao"]) if os.path.exists(mp4) else {"passou": False, "falta": mp4}
    desenhar_grafico_c2(grafico["amostras"], medidas, registro["eventos"], os.path.join(pasta, "grafico.png"), lt)
    montar_folha_16(pasta, quadros, quadros_da_folha(lt, passo))
    passou = all(v["passou"] for v in criterios.values())
    with open(os.path.join(pasta, "medidas.json"), "w", encoding="utf-8") as arquivo:
        json.dump({"criterios": CRITERIOS_C2B, "resultado": criterios, "passou": passou, "por_quadro": medidas},
                  arquivo, ensure_ascii=False, indent=1)
    for nome, valor in criterios.items():
        print("MEDIDA", nome, json.dumps(valor, ensure_ascii=False)[:700])
    print("PASSOU", passou)
    return passou


def main():
    argumentos = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
    if "--animacao" in argumentos:
        sys.exit(0 if medir_animacao(next(a for a in argumentos if not a.startswith("--"))) else 1)
    pasta = argumentos[0]
    with open(os.path.join(pasta, "quadros.json"), encoding="utf-8") as arquivo:
        registro = json.load(arquivo)
    quadros = [registro["quadros"][k] for k in sorted(registro["quadros"], key=int)]
    resultado = {"criterios": {
        "escuro": f"luma media <= {LUMA_MAXIMA} nos quadros 1 a 3",
        "olho_apagado_p1": f"luma_p95 da regiao das orbitas < {OLHO_APAGADO} no quadro 1",
        "chama_crescendo": f"fracao_azul (B > 1.5R e B > {LIMIAR_AZUL}) sobe do quadro 2 ao 5",
        "folga_banco": f"vao <= {FOLGA_MAXIMA} m e interpenetracao <= {FOLGA_MAXIMA} m",
        "object_10": "hide_render em todos os quadros",
    }, "quadros": {}, "passou_por_criterio": {}}
    fracoes = {}
    escuro_ok, olho_ok = True, True
    for q in quadros:
        rgb = ler_png(os.path.join(pasta, q["arquivo"]))
        olho = medir_olho(rgb, mascara_dos_olhos(rgb.shape[:2], q["olhos_px"]))
        orbita = medir_olho(rgb, mascara_dos_olhos(rgb.shape[:2], q["orbitas_px"]))
        item = {"luma_media": round(float(luma(rgb).mean()), 4), "regiao_da_chama": olho, "orbitas": orbita,
                "chama": q["chama"],
                "aura": q["aura"], "segundos_de_render": q["segundos_de_render"], "resolucao": q["resolucao"],
                "amostras": q["amostras"]}
        if q["n"] <= 3:
            item["passou_escuro"] = item["luma_media"] <= LUMA_MAXIMA
            escuro_ok &= item["passou_escuro"]
        if q["n"] == 1:
            item["passou_olho_apagado"] = bool(orbita is None or orbita["luma_p95"] < OLHO_APAGADO)
            olho_ok &= item["passou_olho_apagado"]
        if olho:
            fracoes[q["n"]] = olho["fracao_azul"]
        resultado["quadros"][str(q["n"])] = item
    sequencia = [fracoes.get(n) for n in (2, 3, 4, 5)]
    crescendo = None not in sequencia and all(a < b for a, b in itertools.pairwise(sequencia))
    folga = registro["folga_com_o_banco"]
    sobras = {nome: all(q["sobras_hide_render"].get(nome, False) for q in quadros) for nome in registro["sobras"]}
    passou = {
        "escuro": escuro_ok,
        "olho_apagado_p1": olho_ok,
        "chama_crescendo": crescendo,
        "folga_banco": folga["vao_m"] <= FOLGA_MAXIMA and folga["interpenetracao_m"] <= FOLGA_MAXIMA,
        "object_10": sobras.get("Object_10", False),
    }
    resultado["fracao_azul_p2_a_p5"] = sequencia
    resultado["folga_com_o_banco"] = folga
    resultado["sobras_invisiveis"] = sobras
    resultado["passou_por_criterio"] = passou
    resultado["passou"] = all(passou.values())
    resultado["folha"] = os.path.basename(montar(pasta, quadros, lambda q: "scale=640:360", "folha.png"))
    resultado["folha_dos_olhos"] = os.path.basename(montar(pasta, quadros, recorte_dos_olhos, "olhos.png"))
    with open(os.path.join(pasta, "medidas.json"), "w", encoding="utf-8") as arquivo:
        json.dump(resultado, arquivo, ensure_ascii=False, indent=1)
    for n, item in resultado["quadros"].items():
        print("MEDIDA", n, "luma", item["luma_media"], "chama", item["regiao_da_chama"], "orbitas", item["orbitas"])
    print("PASSOU", json.dumps(passou), "GERAL", resultado["passou"])
    if not resultado["passou"]:
        sys.exit(1)


if __name__ == "__main__":
    main()
