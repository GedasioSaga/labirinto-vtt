"""Medidas da cutscene do cavaleiro: B1 (6 quadros parados) e B2 (animação).

B1, dentro do Blender:
    blender --background --factory-startup --python medir.py -- <pasta-dos-quadros>

  Lê quadros.json (gravado pelo cena.py) e os quadro-N.png e grava na mesma pasta:
   - medidas.json, com `passou` por medida e no geral:
       * cantos: maior luma (Rec.709, sobre o valor gravado no PNG) de um bloco 8x8 em cada canto, <= 2/255 em todo quadro;
       * olho: região = caixa projetada dos dois olhos + 3 px. luma_p95 = percentil 95 da luma na região;
         r_sobre_g = média de R / média de G nos pixels da região acima do percentil 90.
         Quadro 6: luma_p95 > 0,5 e R > 2xG. Quadro 1: luma_p95 < 0,05.
   - folha.png: os 6 quadros em 3x2 (640x360 cada) com legenda embaixo (ffmpeg).

B2, com o Python do sistema (numpy e matplotlib; o bpy não entra):
    python medir.py -- <pasta-da-b2> --animacao
    python medir.py -- <pasta> --olho-png          (só o olho, nos PNG que existirem: conferência a 1080p)

  Lê grafico.json, quadros.json e o MP4 gravados pelo animar.py e grava na pasta:
   - grafico.png: giro, distância da câmera e parâmetros da aura e do olho, a cada 0,1 s;
   - folha-16.png: 16 quadros do MP4 em 4x4 com o tempo embaixo;
   - medidas.json: cada critério com o número medido e `passou`. Sai com código 1 se algum falhar.
  Os quadros são medidos no MP4 decodificado (o que o jogador vê); o olho também nos PNG do render, para separar o
  efeito da compressão. Critérios em CRITERIOS_B2.
"""
import json
import os
import subprocess
import sys
from itertools import pairwise

import numpy as np

LIMITE_CANTO = 2.0 / 255.0
BLOCO_DO_CANTO = 8
MARGEM_DO_OLHO = 3
FONTE = "/Windows/Fonts/arial.ttf"


def ler_png(caminho):
    import bpy  # só a B1 roda dentro do Blender

    imagem = bpy.data.images.load(caminho)
    imagem.colorspace_settings.name = "Non-Color"
    largura, altura = imagem.size
    pixels = np.empty(largura * altura * 4, dtype=np.float32)
    imagem.pixels.foreach_get(pixels)
    bpy.data.images.remove(imagem)
    return pixels.reshape(altura, largura, 4)[:, :, :3]


def luma(rgb):
    return 0.2126 * rgb[..., 0] + 0.7152 * rgb[..., 1] + 0.0722 * rgb[..., 2]


def medir_cantos(rgb):
    """Os índices valem para as duas orientações (Blender lê de baixo para cima, o ffmpeg de cima para baixo)."""
    b = BLOCO_DO_CANTO
    y = luma(rgb)
    cantos = {"baixo_esq": y[:b, :b], "baixo_dir": y[:b, -b:], "cima_esq": y[-b:, :b], "cima_dir": y[-b:, -b:]}
    return {nome: round(float(bloco.max()) * 255.0, 3) for nome, bloco in cantos.items()}


def estatistica_do_olho(regiao):
    """luma_p95 da região e R/G dos pixels acima do percentil 90 (a mesma regra da B1)."""
    y = luma(regiao)
    p90 = np.percentile(y, 90)
    claros = regiao[y >= p90]
    media_g = float(claros[:, 1].mean())
    return {
        "pixels": len(regiao),
        "luma_p95": round(float(np.percentile(y, 95)), 4),
        "luma_max": round(float(y.max()), 4),
        "r_medio_claros": round(float(claros[:, 0].mean()), 4),
        "g_medio_claros": round(media_g, 4),
        "r_sobre_g": round(float(claros[:, 0].mean()) / max(media_g, 1e-4), 2),
    }


def medir_olho(rgb, caixas):
    """Região = caixas dos olhos que aparecem pela fresta (teste de raio do cena.py); se nenhum aparece
    (de costas, o elmo tapa), a região é a projeção dos dois sobre o elmo: o que se mede é que nada acende ali."""
    altura, largura, _ = rgb.shape
    mascara = np.zeros((altura, largura), dtype=bool)
    visiveis = [c for c in caixas if c.get("visivel")]
    for c in visiveis or caixas:
        if not c["na_frente"]:
            continue
        x0 = max(0, int(c["x0"]) - MARGEM_DO_OLHO)
        x1 = min(largura, int(c["x1"]) + MARGEM_DO_OLHO + 1)
        y0 = max(0, int(c["y0"]) - MARGEM_DO_OLHO)
        y1 = min(altura, int(c["y1"]) + MARGEM_DO_OLHO + 1)
        mascara[y0:y1, x0:x1] = True
    if not mascara.any():
        return None
    return {"olhos_visiveis": len(visiveis), **estatistica_do_olho(rgb[mascara])}


def legenda(q):
    return f"{q['n']}  {q['rotulo']} - giro {q['giro']} - aura {q['aura']} - olho {q['olho']}"


def montar_folha(pasta, quadros):
    entradas = []
    filtros = []
    for i, q in enumerate(quadros):
        entradas += ["-i", os.path.join(pasta, q["arquivo"])]
        texto = legenda(q).replace("'", "")
        filtros.append(
            f"[{i}:v]scale=640:360,pad=640:392:0:0:black,"
            f"drawtext=fontfile={FONTE}:text='{texto}':fontcolor=white:fontsize=18:x=10:y=366[q{i}]"
        )
    n = len(quadros)
    layout = "|".join(f"{(i % 3) * 640}_{(i // 3) * 392}" for i in range(n))
    filtros.append("".join(f"[q{i}]" for i in range(n)) + f"xstack=inputs={n}:layout={layout}:fill=black[saida]")
    saida = os.path.join(pasta, "folha.png")
    comando = ["ffmpeg", "-y", "-loglevel", "error", *entradas, "-filter_complex", ";".join(filtros), "-map", "[saida]", "-frames:v", "1", saida]
    subprocess.run(comando, check=True)
    return saida


def montar_folha_dos_olhos(pasta, quadros):
    """olhos.png: recorte 4x de 240x135 px (em 1080p; proporcional em outra escala) em volta dos olhos, 3x2."""
    entradas = []
    filtros = []
    for i, q in enumerate(quadros):
        largura, altura = q["resolucao"]
        escala = largura / 1920.0
        caixas = q["olhos_px"]
        cx = sum((c["x0"] + c["x1"]) / 2.0 for c in caixas) / len(caixas)
        cy = altura - sum((c["y0"] + c["y1"]) / 2.0 for c in caixas) / len(caixas)
        w, h = int(240 * escala), int(135 * escala)
        x0 = int(min(max(cx - w / 2, 0), largura - w))
        y0 = int(min(max(cy - h / 2, 0), altura - h))
        entradas += ["-i", os.path.join(pasta, q["arquivo"])]
        filtros.append(
            f"[{i}:v]crop={w}:{h}:{x0}:{y0},scale=640:360:flags=lanczos,pad=640:392:0:0:black,"
            f"drawtext=fontfile={FONTE}:text='olho - {legenda(q)}':fontcolor=white:fontsize=16:x=10:y=366[q{i}]"
        )
    n = len(quadros)
    layout = "|".join(f"{(i % 3) * 640}_{(i // 3) * 392}" for i in range(n))
    filtros.append("".join(f"[q{i}]" for i in range(n)) + f"xstack=inputs={n}:layout={layout}:fill=black[saida]")
    saida = os.path.join(pasta, "olhos.png")
    comando = ["ffmpeg", "-y", "-loglevel", "error", *entradas, "-filter_complex", ";".join(filtros), "-map", "[saida]", "-frames:v", "1", saida]
    subprocess.run(comando, check=True)
    return saida


def medir_b1(pasta):
    with open(os.path.join(pasta, "quadros.json"), encoding="utf-8") as arquivo:
        registro = json.load(arquivo)
    quadros = [registro["quadros"][k] for k in sorted(registro["quadros"], key=int)]
    resultado = {"criterios": {
        "cantos": "maior luma 8x8 de cada canto <= 2/255 em todos os quadros",
        "olho_quadro_6": "luma_p95 > 0.5 e r_sobre_g > 2",
        "olho_quadro_1": "luma_p95 < 0.05",
    }, "quadros": {}}
    tudo_passou = True
    for q in quadros:
        rgb = ler_png(os.path.join(pasta, q["arquivo"]))
        cantos = medir_cantos(rgb)
        olho = medir_olho(rgb, q["olhos_px"])
        passou_cantos = max(cantos.values()) <= 2.0
        item = {"cantos_x255": cantos, "passou_cantos": passou_cantos, "olho": olho,
                "segundos_de_render": q["segundos_de_render"], "resolucao": q["resolucao"]}
        tudo_passou &= passou_cantos
        if q["n"] == 6:
            item["passou_olho"] = bool(olho and olho["luma_p95"] > 0.5 and olho["r_sobre_g"] > 2.0)
            tudo_passou &= item["passou_olho"]
        if q["n"] == 1:
            item["passou_olho"] = bool(olho is None or olho["luma_p95"] < 0.05)
            tudo_passou &= item["passou_olho"]
        resultado["quadros"][str(q["n"])] = item
    resultado["passou"] = tudo_passou
    resultado["folha"] = os.path.basename(montar_folha(pasta, quadros))
    resultado["folha_dos_olhos"] = os.path.basename(montar_folha_dos_olhos(pasta, quadros))
    with open(os.path.join(pasta, "medidas.json"), "w", encoding="utf-8") as arquivo:
        json.dump(resultado, arquivo, ensure_ascii=False, indent=1)
    for n, item in resultado["quadros"].items():
        print("MEDIDA", n, "cantos", max(item["cantos_x255"].values()), "olho", item["olho"], "passou_olho", item.get("passou_olho"))
    print("PASSOU", tudo_passou)


# ================================================================ B2: animação
FPS = 60
DURACAO_ALVO = 9.5
TOLERANCIA_DURACAO = 0.1
GIRO_ALVO = 75.0
TOLERANCIA_GIRO = 5.0
GIRO_PARADO = 0.05             # graus: "0" com folga de arredondamento
LIMITE_OLHO_APAGADO = 0.05
LIMITE_OLHO_ACESO = 0.5
RAZAO_R_SOBRE_G = 2.0
OLHO_APAGADO_ATE = 7.5
OLHO_ACESO_DESDE = 8.1
LIMITE_PRETO = 1.0 / 255.0
# vermelho: R >= 0,2 e R >= 2,5x G e B (chama e recorte vermelho; o metal com luz branca não entra)
VERMELHO_R_MIN = 0.2
VERMELHO_RAZAO = 2.5
AURA_JANELA = (4.0, 8.2)
AURA_PASSO_S = 0.5             # a chama tremula de quadro a quadro; o crescimento se mede por médias de 0,5 s
# clarão: a luma média do quadro (0-1, sRGB) sobe ou desce LIMIAR_CLARAO em até 0,1 s. Mais rígido que o limiar
# de flash geral do WCAG (10% de luminância relativa em 25% da tela): aqui conta qualquer mudança da tela inteira.
LIMIAR_CLARAO = 0.02
JANELA_CLARAO = 6
MAX_CLAROES_POR_S = 3
RAIO_DO_OLHO_1080 = 3.0        # px a 1080p: disco em volta de cada ponto do olho que o raio da câmera alcança
TEMPOS_DA_FOLHA = (0.0, 1.0, 2.0, 3.0, 3.5, 4.5, 5.5, 6.0, 6.5, 7.0, 7.5, 8.0, 8.1, 8.25, 8.6, 9.2)

CRITERIOS_B2 = {
    "giro": "giro do osso da cabeça (lido da cena) = 0 até 3,5 s, nunca diminui, sobe a cada 0,1 s entre 3,5 e 7,5 s "
            "e chega a 75 +-5 em 7,5 s",
    "distancia": "distância da câmera ao centro do elmo cai a cada 0,1 s de 0 a 3,5 s",
    "p_aura": "p_aura sobe a cada 0,1 s de 4 a 8,2 s",
    "cantos": "maior luma 8x8 de cada canto <= 2/255 em todos os quadros do MP4",
    "olho_apagado": "luma_p95 do miolo do olho < 0,05 em todo quadro antes de 7,5 s em que o olho está à vista",
    "olho_aceso": "luma_p95 > 0,5 e R/G > 2 em todo quadro depois de 8,1 s e antes do corte",
    "aura_vermelha": "pixels vermelhos na caixa da aura: média de cada 0,5 s sobe de 4 a 8,2 s",
    "claroes": f"no máximo {MAX_CLAROES_POR_S} clarões em qualquer janela de 1 s",
    "corte": "luma máxima <= 1/255 em todos os quadros de 9,0 a 9,5 s",
    "duracao": "duração do MP4 (ffprobe) 9,5 +-0,1 s",
}


def carregar(pasta, nome):
    with open(os.path.join(pasta, nome), encoding="utf-8") as arquivo:
        return json.load(arquivo)


def ler_quadros(entrada, largura, altura, sequencia_png=False):
    """Quadros RGB 0-1 decodificados pelo ffmpeg, de cima para baixo. O MP4 é convertido com a matriz BT.709."""
    comando = ["ffmpeg", "-loglevel", "error"]
    if sequencia_png:
        comando += ["-framerate", str(FPS)]
    comando += ["-i", entrada]
    if not sequencia_png:
        comando += ["-vf", "scale=in_color_matrix=bt709:in_range=tv,format=rgb24"]
    comando += ["-f", "rawvideo", "-pix_fmt", "rgb24", "-"]
    tamanho = largura * altura * 3
    with subprocess.Popen(comando, stdout=subprocess.PIPE) as processo:
        while True:
            dados = processo.stdout.read(tamanho)
            if len(dados) < tamanho:
                break
            yield np.frombuffer(dados, np.uint8).reshape(altura, largura, 3).astype(np.float32) / 255.0


def mascara_do_olho(q, largura, altura):
    """Região do olho e o estado dela.

    "miolo": os pixels cujo raio central bate no olho (máscara exata do animar.py) menos a borda de 1 px, onde o
    anti-serrilhado e o bloom misturam o friso claro do visor. "raspao": o olho aparece só de raspão (1-2 px de fresta)
    e não sobra miolo. "oculto": o olho está atrás do elmo. Nos dois últimos a região são discos em volta dos pontos do
    olho projetados sobre o metal: o número vai para o relatório, mas não é o olho.
    """
    exatos = [p for o in q["olhos"] for p in o.get("pixels", [])]
    if exatos:
        mascara = np.zeros((altura, largura), dtype=bool)
        xs, ys = np.array(exatos).T
        mascara[ys, xs] = True
        miolo = mascara.copy()
        miolo[1:, :] &= mascara[:-1, :]
        miolo[:-1, :] &= mascara[1:, :]
        miolo[:, 1:] &= mascara[:, :-1]
        miolo[:, :-1] &= mascara[:, 1:]
        if miolo.any():
            return miolo, "miolo"
    estado = "raspao" if exatos else "oculto"
    pontos = [p for o in q["olhos"] for p in o["todos"]]
    raio = max(1.5, RAIO_DO_OLHO_1080 * altura / 1080.0)
    mascara = np.zeros((altura, largura), dtype=bool)
    for x, y in pontos:
        cx, cy = x * largura, (1.0 - y) * altura
        x0, x1 = max(0, int(cx - raio)), min(largura, int(cx + raio) + 1)
        y0, y1 = max(0, int(cy - raio)), min(altura, int(cy + raio) + 1)
        if x0 >= x1 or y0 >= y1:
            continue
        xs = np.arange(x0, x1) + 0.5
        ys = np.arange(y0, y1)[:, None] + 0.5
        mascara[y0:y1, x0:x1] |= (xs - cx) ** 2 + (ys - cy) ** 2 <= raio * raio
    return mascara, estado


def caixa_em_pixels(caixa, largura, altura):
    x0, y0, x1, y1 = caixa
    return (max(0, int(x0 * largura)), min(largura, int(x1 * largura) + 1),
            max(0, int((1.0 - y1) * altura)), min(altura, int((1.0 - y0) * altura) + 1))


def medir_quadro(rgb, q):
    altura, largura, _ = rgb.shape
    y = luma(rgb)
    mascara, estado = mascara_do_olho(q, largura, altura)
    x0, x1, y0, y1 = caixa_em_pixels(q["caixa_da_aura"], largura, altura)
    caixa = rgb[y0:y1, x0:x1]
    r, g, b = caixa[..., 0], caixa[..., 1], caixa[..., 2]
    vermelhos = (r >= VERMELHO_R_MIN) & (r >= VERMELHO_RAZAO * g) & (r >= VERMELHO_RAZAO * b)
    return {
        "i": q["i"], "t": q["t"],
        "cantos_x255": max(medir_cantos(rgb).values()),
        "luma_media": round(float(y.mean()), 5),
        "luma_max_x255": round(float(y.max()) * 255.0, 2),
        "olho": {"visivel": estado == "miolo", "estado": estado, **estatistica_do_olho(rgb[mascara])} if mascara.any() else None,
        "vermelhos": int(vermelhos.sum()),
    }


def avaliar_movimento(amostras):
    t = np.array([a["t"] for a in amostras])
    giro = np.array([a["giro_medido"] for a in amostras])
    dist = np.array([a["dist_camera_elmo"] for a in amostras])
    aura = np.array([a["p_aura"] for a in amostras])
    eps = 1e-6
    no_giro = (t[:-1] >= 3.5 - eps) & (t[1:] <= 7.5 + eps)
    no_dolly = t[1:] <= 3.5 + eps
    na_aura = (t[:-1] >= 4.0 - eps) & (t[1:] <= 8.2 + eps)
    giro_75 = float(giro[np.argmin(np.abs(t - 7.5))])
    dg, dd, da = np.diff(giro), np.diff(dist), np.diff(aura)
    return {
        "giro": {
            "max_abs_ate_3_5": round(float(np.abs(giro[t <= 3.5 + eps]).max()), 4),
            "menor_passo_3_5_a_7_5": round(float(dg[no_giro].min()), 4),
            "menor_passo_geral": round(float(dg.min()), 4),
            "em_7_5": round(giro_75, 3),
            "passou": bool(np.abs(giro[t <= 3.5 + eps]).max() <= GIRO_PARADO and dg.min() >= -1e-3
                           and dg[no_giro].min() > 0 and abs(giro_75 - GIRO_ALVO) <= TOLERANCIA_GIRO),
        },
        "distancia": {
            "em_0": round(float(dist[0]), 4), "em_3_5": round(float(dist[np.argmin(np.abs(t - 3.5))]), 4),
            "maior_passo_0_a_3_5": round(float(dd[no_dolly].max()), 5),
            "passou": bool(dd[no_dolly].max() < 0),
        },
        "p_aura": {
            "em_4": round(float(aura[np.argmin(np.abs(t - 4.0))]), 4), "em_8_2": round(float(aura[np.argmin(np.abs(t - 8.2))]), 4),
            "menor_passo_4_a_8_2": round(float(da[na_aura].min()), 5),
            "passou": bool(da[na_aura].min() > 0),
        },
    }


def contar_claroes(luma_media):
    """Bordas de subida da condição 'variou >= LIMIAR em até JANELA quadros' (subida ou descida)."""
    eventos = []
    antes = False
    for i in range(1, len(luma_media)):
        janela = luma_media[max(0, i - JANELA_CLARAO):i]
        agora = luma_media[i] - janela.min() >= LIMIAR_CLARAO or janela.max() - luma_media[i] >= LIMIAR_CLARAO
        if agora and not antes:
            eventos.append(i)
        antes = agora
    por_janela = max((sum(1 for e in eventos if i <= e < i + FPS) for i in range(len(luma_media))), default=0)
    return eventos, por_janela


def avaliar_quadros(medidas, corte):
    t = np.array([m["t"] for m in medidas])
    eps = 1e-6
    apagado = [m for m in medidas if m["t"] < OLHO_APAGADO_ATE - eps]
    aceso = [m for m in medidas if OLHO_ACESO_DESDE + eps < m["t"] < corte - eps]
    apagado_visivel = [m for m in apagado if m["olho"] and m["olho"]["visivel"]]
    pior_apagado = max(apagado_visivel, key=lambda m: m["olho"]["luma_p95"], default=None)
    pior_aceso_luma = min(aceso, key=lambda m: m["olho"]["luma_p95"] if m["olho"] else -1.0)
    pior_aceso_rg = min(aceso, key=lambda m: m["olho"]["r_sobre_g"] if m["olho"] else -1.0)
    vermelhos = np.array([m["vermelhos"] for m in medidas])
    bordas = np.arange(AURA_JANELA[0], AURA_JANELA[1] - eps, AURA_PASSO_S).tolist() + [AURA_JANELA[1] + eps]
    medias = [round(float(vermelhos[(t >= a - eps) & (t < b - eps)].mean()), 1) for a, b in pairwise(bordas)]
    luma_media = np.array([m["luma_media"] for m in medidas])
    eventos, por_janela = contar_claroes(luma_media)
    preto = [m for m in medidas if m["t"] >= corte - eps]

    def olho(m):
        return {"t": m["t"], **(m["olho"] or {})}

    return {
        "cantos": {"max_x255": max(m["cantos_x255"] for m in medidas),
                   "passou": max(m["cantos_x255"] for m in medidas) <= LIMITE_CANTO * 255.0 + 1e-6},
        # olho oculto (nenhum ponto alcançado pelo raio da câmera): a região projetada cai no metal do elmo, que o
        # recorte acende; o número vai no relatório, mas não é o olho e não entra no critério
        "olho_apagado": {"quadros_com_olho_visivel": len(apagado_visivel), "pior": olho(pior_apagado) if pior_apagado else None,
                         "quadros_com_olho_oculto_ou_de_raspao": len(apagado) - len(apagado_visivel),
                         "metal_sobre_olho_oculto_luma_p95_max": max(
                             (m["olho"]["luma_p95"] for m in apagado if m["olho"] and not m["olho"]["visivel"]), default=None),
                         "passou": all(m["olho"]["luma_p95"] < LIMITE_OLHO_APAGADO for m in apagado_visivel)},
        "olho_aceso": {"quadros": len(aceso), "menor_luma": olho(pior_aceso_luma), "menor_r_sobre_g": olho(pior_aceso_rg),
                       "passou": all(m["olho"] and m["olho"]["luma_p95"] > LIMITE_OLHO_ACESO
                                     and m["olho"]["r_sobre_g"] > RAZAO_R_SOBRE_G for m in aceso)},
        "aura_vermelha": {"janelas_s": [round(b, 2) for b in bordas], "medias": medias,
                          "passou": all(b > a for a, b in pairwise(medias))},
        "claroes": {"eventos_s": [round(i / FPS, 3) for i in eventos], "max_em_1_s": por_janela,
                    "maior_salto_de_luma_media": round(float(np.abs(np.diff(luma_media)).max()), 4),
                    "passou": por_janela <= MAX_CLAROES_POR_S},
        "corte": {"quadros": len(preto), "luma_max_x255": max(m["luma_max_x255"] for m in preto),
                  "passou": len(preto) > 0 and max(m["luma_max_x255"] for m in preto) <= LIMITE_PRETO * 255.0 + 1e-6},
    }


def sondar(caminho):
    comando = ["ffprobe", "-v", "error", "-select_streams", "v:0", "-count_frames", "-show_entries",
               "format=duration:stream=width,height,r_frame_rate,nb_read_frames,pix_fmt,codec_name,color_space",
               "-of", "json", caminho]
    dados = json.loads(subprocess.run(comando, check=True, capture_output=True, text=True).stdout)
    s = dados["streams"][0]
    duracao = float(dados["format"]["duration"])
    return {"duracao_s": round(duracao, 4), "quadros": int(s["nb_read_frames"]), "fps": s["r_frame_rate"],
            "tamanho": [s["width"], s["height"]], "codec": s["codec_name"], "pix_fmt": s["pix_fmt"],
            "matriz": s.get("color_space"), "passou": abs(duracao - DURACAO_ALVO) <= TOLERANCIA_DURACAO}


def desenhar_grafico(amostras, caminho, linha_do_tempo):
    """Três painéis com o mesmo eixo de tempo (uma escala por painel, nunca dois eixos y)."""
    import matplotlib

    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    superficie, tinta, tinta_fraca, grade = "#fcfcfb", "#1f1f1e", "#6b6b68", "#e4e4e0"
    serie = ("#2a78d6", "#eb6834", "#1baf7a")
    t = [a["t"] for a in amostras]
    figura, eixos = plt.subplots(3, 1, figsize=(10, 7.6), dpi=150, sharex=True, facecolor=superficie)
    paineis = (
        ("Cabeça (graus, lido do osso)", [("giro", "giro_medido"), ("inclinação para baixo", "inclinacao_medida")]),
        ("Distância da câmera ao elmo (m)", [("distância", "dist_camera_elmo")]),
        ("Aura e olho (0 a 1)", [("p_aura", "p_aura"), ("p_estouro", "p_estouro"), ("olho", "olho")]),
    )
    # os três de baixo terminam em 1,0: rótulo na ponta encavalava, fica só a legenda
    rotulo_na_ponta = {paineis[0][0]}
    batidas = ((linha_do_tempo["giro"][0], "fim do dolly"), (linha_do_tempo["giro"][1], "giro 75°"),
               (linha_do_tempo["olho"][0], "olho"), (linha_do_tempo["estouro"][0], "estouro"),
               (linha_do_tempo["corte"], "corte"))
    for eixo, (titulo, series) in zip(eixos, paineis):
        eixo.set_facecolor(superficie)
        eixo.set_title(titulo, loc="left", fontsize=10, color=tinta)
        eixo.grid(axis="y", color=grade, linewidth=0.8)
        eixo.axvspan(linha_do_tempo["corte"], 9.5, color="#d9d9d4", alpha=0.6, linewidth=0)
        for x, _ in batidas:
            eixo.axvline(x, color=tinta_fraca, linewidth=0.7, linestyle=(0, (3, 3)))
        for cor, (rotulo, chave) in zip(serie, series):
            valores = [a[chave] for a in amostras]
            eixo.plot(t, valores, color=cor, linewidth=1.6, label=rotulo)
            if titulo in rotulo_na_ponta:
                eixo.annotate(rotulo, (t[-1], valores[-1]), xytext=(4, 0), textcoords="offset points",
                              color=tinta_fraca, fontsize=8, va="center")
        if len(series) > 1:
            eixo.legend(loc="upper left", fontsize=8, frameon=False, labelcolor=tinta)
        for lado in ("top", "right"):
            eixo.spines[lado].set_visible(False)
        for lado in ("left", "bottom"):
            eixo.spines[lado].set_color(grade)
        eixo.tick_params(colors=tinta_fraca, labelsize=8)
    # 7,5, 7,97 e 8,2 s ficam a menos de 0,5 s um do outro: os rótulos descem em escada para não encavalar
    for k, (x, rotulo) in enumerate(batidas):
        eixos[0].annotate(rotulo, (x, 1.0), xycoords=("data", "axes fraction"), xytext=(2, -10 - 11 * (k % 3 if 1 <= k <= 3 else 0)),
                          textcoords="offset points", fontsize=7, color=tinta_fraca)
    eixos[-1].set_xlabel("tempo (s), amostra a cada 0,1 s", color=tinta_fraca, fontsize=9)
    eixos[-1].set_xlim(0, 10.2)
    figura.tight_layout()
    figura.savefig(caminho, facecolor=superficie)
    plt.close(figura)


def rotulo_da_folha(q):
    texto = f"{q['t']:.2f} s".replace(".", ",")
    if q["corte"]:
        return texto + " | preto"
    return texto + f" | giro {q['giro_medido']:.0f}° | aura {q['p_aura']:.2f} | olho {q['olho']:.1f}".replace(".", ",")


def montar_folha_16(pasta, mp4, quadros, largura=480, altura=270):
    """16 quadros do MP4 em 4x4. O rótulo vai por arquivo de texto (vírgula e ° quebram o text= do drawtext)."""
    os.makedirs(os.path.join(pasta, "rotulos"), exist_ok=True)
    entradas, filtros = [], []
    for k, tempo in enumerate(TEMPOS_DA_FOLHA):
        i = min(len(quadros) - 1, round(tempo * FPS))
        with open(os.path.join(pasta, "rotulos", f"{k:02d}.txt"), "w", encoding="utf-8") as arquivo:
            arquivo.write(rotulo_da_folha(quadros[i]))
        entradas += ["-ss", f"{(i - 0.5) / FPS:.4f}" if i else "0", "-i", mp4]
        filtros.append(f"[{k}:v]scale={largura}:{altura},pad={largura}:{altura + 30}:0:0:black,"
                       f"drawtext=fontfile={FONTE}:textfile=rotulos/{k:02d}.txt:fontcolor=white:fontsize=15:x=8:y={altura + 8}[q{k}]")
    layout = "|".join(f"{(k % 4) * largura}_{(k // 4) * (altura + 30)}" for k in range(16))
    filtros.append("".join(f"[q{k}]" for k in range(16)) + f"xstack=inputs=16:layout={layout}:fill=black[saida]")
    comando = ["ffmpeg", "-y", "-loglevel", "error", *entradas, "-filter_complex", ";".join(filtros),
               "-map", "[saida]", "-frames:v", "1", "folha-16.png"]
    subprocess.run(comando, check=True, cwd=pasta)


def medir_b2(pasta):
    registro = carregar(pasta, "quadros.json")
    grafico = carregar(pasta, "grafico.json")
    quadros = registro["quadros"]
    largura, altura = registro["resolucao"]
    mp4 = os.path.join(pasta, registro["mp4"])
    resultado = {"criterios": CRITERIOS_B2, "movimento": avaliar_movimento(grafico["amostras"])}
    desenhar_grafico(grafico["amostras"], os.path.join(pasta, "grafico.png"), registro["linha_do_tempo"])

    medidas = []
    pngs = ler_quadros(os.path.join(pasta, "quadros", "%04d.png"), largura, altura, sequencia_png=True)
    for q, rgb, rgb_png in zip(quadros, ler_quadros(mp4, largura, altura), pngs):
        m = medir_quadro(rgb, q)
        mascara, _ = mascara_do_olho(q, largura, altura)
        m["olho_png"] = estatistica_do_olho(rgb_png[mascara]) if mascara.any() else None
        medidas.append(m)
    if len(medidas) != len(quadros):
        raise RuntimeError(f"o MP4 tem {len(medidas)} quadros, o quadros.json tem {len(quadros)}")
    resultado["quadros"] = avaliar_quadros(medidas, registro["corte_s"])
    aceso_png = [m["olho_png"] for m in medidas if OLHO_ACESO_DESDE + 1e-6 < m["t"] < registro["corte_s"] - 1e-6]
    resultado["olho_aceso_nos_png"] = {
        "menor_luma_p95": min(o["luma_p95"] for o in aceso_png), "menor_r_sobre_g": min(o["r_sobre_g"] for o in aceso_png)}
    resultado["video"] = sondar(mp4)
    montar_folha_16(pasta, mp4, quadros)
    resultado["passou"] = all(v["passou"] for grupo in (resultado["movimento"], resultado["quadros"]) for v in grupo.values()) \
        and resultado["video"]["passou"]
    with open(os.path.join(pasta, "medidas.json"), "w", encoding="utf-8") as arquivo:
        json.dump({**resultado, "por_quadro": medidas}, arquivo, ensure_ascii=False, indent=1)
    for grupo in ("movimento", "quadros"):
        for nome, valor in resultado[grupo].items():
            print("MEDIDA", nome, json.dumps(valor, ensure_ascii=False))
    print("MEDIDA olho_aceso_nos_png", resultado["olho_aceso_nos_png"])
    print("MEDIDA video", resultado["video"])
    print("PASSOU", resultado["passou"])
    return resultado["passou"]


def medir_olho_png(pasta):
    """O olho nos PNG que existirem (render a 1080p com amostras cheias de poucos quadros)."""
    registro = carregar(pasta, "quadros.json")
    largura, altura = registro["resolucao"]
    saida = {}
    for q in registro["quadros"]:
        caminho = os.path.join(pasta, "quadros", f"{q['i']:04d}.png")
        if not os.path.exists(caminho):
            continue
        rgb = next(ler_quadros(caminho, largura, altura, sequencia_png=True))
        mascara, estado = mascara_do_olho(q, largura, altura)
        saida[str(q["i"])] = {"t": q["t"], "estado": estado, **estatistica_do_olho(rgb[mascara])}
        print("OLHO", q["i"], saida[str(q["i"])])
    with open(os.path.join(pasta, "olho-png.json"), "w", encoding="utf-8") as arquivo:
        json.dump(saida, arquivo, ensure_ascii=False, indent=1)


def main():
    argumentos = sys.argv[sys.argv.index("--") + 1:]
    pasta = argumentos[0]
    if "--animacao" in argumentos:
        sys.exit(0 if medir_b2(pasta) else 1)
    elif "--olho-png" in argumentos:
        medir_olho_png(pasta)
    else:
        medir_b1(pasta)


if __name__ == "__main__":
    main()
