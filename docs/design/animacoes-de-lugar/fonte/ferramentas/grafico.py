# Desenha o gráfico do movimento a partir das folhas de quadros que o grafico.mjs mandou pintar.
import json
import sys

import matplotlib
import numpy as np
from PIL import Image

matplotlib.use("Agg")
import matplotlib.pyplot as plt

LARGO, ALTO, FOLGA, LEGENDA, COLUNAS = 240, 135, 6, 20, 10
AZUL, LARANJA, TINTA, FRACA = "#257de0", "#f47230", "#191919", "#666666"


def movimento(p):
    """Quanto a imagem mudou de um quadro para o outro, em % do branco ao preto."""
    folha = np.asarray(Image.open(p["folha"]).convert("RGB")).astype(float)
    quadros = []
    for i in range(p["n"] + 1):
        x, y = FOLGA + (i % COLUNAS) * (LARGO + FOLGA), FOLGA + (i // COLUNAS) * (ALTO + FOLGA + LEGENDA)
        quadros.append(folha[y : y + ALTO, x : x + LARGO])
    return np.array([np.abs(b - a).mean() / 2.55 for a, b in zip(quadros, quadros[1:])])


def principal():
    dados, saida = json.load(open(sys.argv[1], encoding="utf8")), sys.argv[2]
    passo, paineis = dados["passo"], dados["paineis"]
    for p in paineis:
        p["mov"] = movimento(p)
    teto_m = max(p["mov"].max() for p in paineis) * 1.05
    teto_s = max(max(p["som"]) for p in paineis) * 1.05
    plt.rcParams["font.family"] = "Segoe UI"
    fig = plt.figure(figsize=(16, 13.4), dpi=110, facecolor="#fff")
    fora = fig.add_gridspec(4, 4, left=0.045, right=0.985, top=0.905, bottom=0.05, hspace=0.42, wspace=0.14)
    for i, p in enumerate(paineis):
        dentro = fora[i // 4, i % 4].subgridspec(2, 1, hspace=0.12, height_ratios=[3, 2])
        t = (np.arange(p["n"]) + 0.5) * passo
        for j, (serie, cor, teto) in enumerate([(p["mov"], AZUL, teto_m), (np.array(p["som"]), LARANJA, teto_s)]):
            e = fig.add_subplot(dentro[j])
            e.fill_between(t, serie, color=cor, alpha=0.16, linewidth=0)
            e.plot(t, serie, color=cor, linewidth=2, solid_capstyle="round")
            e.axvline(p["forte"], color=FRACA, linewidth=1, linestyle=(0, (3, 3)))
            e.set(xlim=(0, 5), ylim=(0, teto), yticks=[], xticks=range(6))
            for lado in ("top", "right", "left"):
                e.spines[lado].set_visible(False)
            e.spines["bottom"].set_color("#d0d0d0")
            e.tick_params(length=0, labelsize=9, labelcolor=FRACA, labelbottom=j == 1)
            if j == 0:
                e.set_title(p["nome"], loc="left", fontsize=12, color=TINTA, pad=6)
                e.text(5, teto, f"{p['D']:.1f} s".replace(".", ","), ha="right", va="top", fontsize=9.5, color=FRACA)
                e.text(p["forte"] + 0.06, teto, "forte", va="top", fontsize=9, color=FRACA)
    guia = fig.add_subplot(fora[3, 2:])
    guia.axis("off")
    guia.set(xlim=(0, 1), ylim=(0, 1))
    for y, cor, nome, texto in [(0.82, AZUL, "Movimento", "quanto a imagem muda a cada 0,1 s"), (0.62, LARANJA, "Som", "o peso do som no mesmo instante")]:
        guia.plot([0.06, 0.13], [y, y], color=cor, linewidth=3, solid_capstyle="round")
        guia.text(0.16, y, f"{nome}: {texto}", va="center", fontsize=12, color=TINTA)
    guia.text(0.06, 0.40, "Risca: o instante forte. Embaixo, os segundos.\nTodos os painéis usam a mesma altura, então dá para comparar.\nMedido na imagem do vale, em 1920 x 1080.", va="top", fontsize=11, color=FRACA, linespacing=1.6)
    fig.text(0.045, 0.962, "Cada animação tem o seu ritmo, e todas param em até 5 segundos", fontsize=19, color=TINTA)
    fig.savefig(saida, pil_kwargs={"quality": 88})
    for p in paineis:
        m = p["mov"]
        print(f"{p['nome']:22s} pico {m.max():5.1f}% em {(m.argmax() + 0.5) * passo:.1f} s, forte {p['forte']:.1f} s, ultimo decimo {m[-1]:.2f}%, parado {(m < 0.05).sum() * passo:.1f} s")


principal()
