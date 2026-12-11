"""Som da cutscene da armadura na cela (C3): sintetiza o .wav a partir do grafico.json da C2 e mede.

Roda com o Python do sistema (numpy, scipy e matplotlib; o bpy não entra):
    python som.py -- <grafico.json> <pasta-de-saída> [--semente 7]

Nenhum instante de evento mora no código: duração, planos (nome, início, distância da câmera aos olhos), pulsos da
brasa, ignição da chama, névoa, clarão, impactos, rescaldo, preto, p_brasa, p_chama e p_aura vêm todos do
grafico.json. Se a C2 mudar (um plano a menos, cortes em outro lugar), basta rodar de novo: lê o grafico.json da C2
(chama_acende_s, brasa) e o da C2b (chama_nasce_s, brasa_pulsos, rescaldo). Os números de tempo que ficam aqui são
durações (rampas, decaimentos, o sopro de 0,9 s antes do clarão, folgas de medida) e o ritmo da goteira.

Grava na pasta de saída:
  - som.wav: 48 kHz, estéreo, PCM de 16 bits, com a duração do grafico.json (20 s = 960.000 amostras por canal),
    normalizado a -20 LUFS com teto de -1,5 dBTP. Mesma semente, mesmo arquivo (o sha256 vai no medidas-som.json).
  - medidas-som.json: LUFS, pico verdadeiro, cliques e corte medidos pela ferramenta da casa
    (docs/design/kirin/medir-som.cjs), o instante de cada evento achado no som final e os critérios desta cena, cada um
    com `passou`. Sai com código 1 se algum falhar.
  - som-envoltoria.png: RMS de cada grupo em janelas de 0,1 s, na mesma linha do tempo do grafico.json, as curvas da
    animação embaixo e um zoom da explosão (janelas de 10 ms) com o instante marcado e o medido de cada evento.
  - medir-som-kirin/: cópia do wav com o nome que o medir-som.cjs espera (kirin.wav) e o som.json que ele grava.
    Os critérios de roteiro do Kirin (pico em 10,3 s, rugido, chuva) não valem para esta cena e ficam de fora.

Camadas (agrupadas em ambiente, zumbido, chama, faísca e explosão), todas guiadas pelo grafico.json:
  tom             room tone grave: três faixas de ruído com pesos por plano (o ar do corredor some quando a câmera chega);
  gotas/corrente  goteira com eco de pedra e rangido de corrente; cada plano tem o seu reverb, mais curto e mais seco
                  quanto mais perto a câmera está, e a troca no corte é seca (5 ms): a cauda não atravessa o corte;
  respiro         a brasa respirando (C2b): um sopro grave e muito baixo (100 a 450 Hz) por pulso de p_brasa, que sobe
                  e desce em meio cosseno do vale ao pico e ao vale, mais forte a cada pulso (o nível é o pico ao
                  quadrado), sem ataque seco;
  zumbido         grave de 49 Hz com 8 harmônicos que sobe uma quinta e cresce com p_chama, da ignição até o clarão,
                  com um degrau de perto a cada corte;
  chama           crepitar frio (1,2 a 4,5 kHz) desde o primeiro corte depois da ignição, mais a névoa, um sopro fino
                  que segue p_aura;
  faisca          estalo agudo e vítreo de ignição, no nascimento da chama;
  sopro, apito    o sopro sobe até o clarão e cai num vácuo, só com um apito fino, até o primeiro impacto;
  estouro         baque grave e pesado no primeiro impacto; baixa 6 dB em cada golpe para eles saltarem;
  golpe_negativo  segundo impacto: estalo seco e agudo (tapa de mangá); golpe_linhas, terceiro: baque com anel de metal;
  brasa           a explosão sai de cena e fica só o chiado da brasa, que morre até o preto.
O corte para o preto zera tudo com um meio cosseno de 4 ms terminando no quadro do preto; depois é silêncio digital.

Medir não é ouvir: os números conferem volume, pico, cliques e o casamento com a animação. Timbre e gosto só o ouvido
decide.
"""
import argparse
import hashlib
import json
import shutil
import subprocess
import sys
from pathlib import Path

import numpy as np
from scipy import signal
from scipy.io import wavfile
from scipy.ndimage import maximum_filter1d

TAXA = 48000
DURACAO_S = 20.0  # trocado pelo duracao_s do grafico.json em ler_animacao (definir_duracao)
N = round(TAXA * DURACAO_S)
SEMENTE_PADRAO = 7
LUFS_ALVO = -20.0
TETO_DBTP = -1.5  # a meta é -1 dBTP; a folga cobre a diferença entre medidores e o AAC da montagem
FADE_INICIO_S = 0.5
TROCA_S = 0.005  # troca de ambiente no corte de plano: seca, só o bastante para não estalar
QUEDA_CLARAO_S = 0.005
QUEDA_BRASA_S = 0.008
FADE_CORTE_S = 0.004  # a meta é no máximo 5 ms
JANELA_S = 0.1
FINO_S = 0.01
TOLERANCIA_S = 1 / 60  # um quadro a 60 fps
GRUPOS = ("ambiente", "zumbido", "chama", "faisca", "explosao")
CAMADAS = {"tom": "ambiente", "gotas": "ambiente", "corrente": "ambiente", "zumbido": "zumbido", "chama": "chama",
           "faisca": "faisca", "sopro": "explosao", "apito": "explosao", "estouro": "explosao",
           "golpe_negativo": "explosao", "golpe_linhas": "explosao", "brasa": "explosao", "respiro": "faisca"}
# RMS da janela de 0,1 s mais alta de cada camada, relativo ao estouro (o momento mais alto da cena).
GANHO_DB = {"tom": -44.0, "gotas": -31.0, "corrente": -29.0, "zumbido": -12.0, "chama": -21.0, "faisca": -27.0,
            "sopro": -10.0, "apito": -30.0, "estouro": 0.0, "golpe_negativo": -9.0, "golpe_linhas": -7.0,
            "brasa": -13.0, "respiro": -33.0}
# Ambiente pela distância da câmera aos olhos (mediana do plano, em m), não pelo nome do plano: um plano novo, ou a
# falta de um, pega o ambiente da sua distância (interpolado no log da distância; fora da faixa, a âncora da ponta).
# As âncoras são os 5 planos da C2 de 20/11/2026. Colunas: pesos do room tone (dB), gotas e corrente (dB), quanto
# reverb (molhado), cauda (t60, s), zumbido e chama de perto (dB). Os ecos de pedra (atraso em s, ganho) vêm da âncora
# mais próxima. Mais perto = mais seco e mais presente.
ANCORAS_DO_AMBIENTE = (
    {"dist_m": 3.863, "grave": -5.0, "medio": -4.0, "ar": -10.0, "gotas": -6.0, "corrente": -6.0, "molhado": 0.9,
     "t60": 2.2, "zumbido": -15.0, "chama": -12.0, "ecos": ((0.037, 0.5), (0.083, 0.38), (0.141, 0.26), (0.230, 0.16))},
    {"dist_m": 2.318, "grave": 0.0, "medio": -8.0, "ar": -17.0, "gotas": -2.0, "corrente": -3.0, "molhado": 0.7,
     "t60": 1.7, "zumbido": -12.0, "chama": -10.5, "ecos": ((0.023, 0.42), (0.061, 0.3), (0.117, 0.18))},
    {"dist_m": 1.823, "grave": 0.0, "medio": -10.0, "ar": -23.0, "gotas": 0.0, "corrente": -1.0, "molhado": 0.5,
     "t60": 1.4, "zumbido": -7.0, "chama": -9.0, "ecos": ((0.017, 0.34), (0.044, 0.22), (0.090, 0.12))},
    {"dist_m": 0.612, "grave": -2.0, "medio": -12.0, "ar": -25.0, "gotas": -4.0, "corrente": 0.0, "molhado": 0.32,
     "t60": 1.0, "zumbido": -3.0, "chama": -4.0, "ecos": ((0.011, 0.25), (0.029, 0.14))},
    {"dist_m": 0.397, "grave": -4.0, "medio": -16.0, "ar": -30.0, "gotas": -9.0, "corrente": -40.0, "molhado": 0.18,
     "t60": 0.7, "zumbido": 0.0, "chama": 0.0, "ecos": ((0.007, 0.18), (0.019, 0.1))},
)
COLUNAS_DO_AMBIENTE = ("grave", "medio", "ar", "gotas", "corrente", "molhado", "t60", "zumbido", "chama")
CELA = {"t60": 1.3, "ecos": ((0.009, 0.3), (0.023, 0.2), (0.041, 0.12))}  # o reverb da explosão (câmera no close)
ZUMBIDO_HZ = 49.0
ZUMBIDO_SOBE_ST = 7  # uma quinta, de p_chama 0 a 1
SOPRO_S = 0.9
GOTEIRAS = ((0.9, 2.1, 0.3, 1350.0, 0.64), (3.4, 4.7, 0.8, 880.0, 0.3))  # (1ª depois do início, passo, ±, Hz, pan)
MODOS_DA_CORRENTE = (  # (Hz, T60 em s, ganho): elos de ferro pequenos
    (620, 0.12, 0.7), (1130, 0.10, 1.0), (1790, 0.08, 0.8), (2470, 0.06, 0.6), (3320, 0.05, 0.45), (4410, 0.04, 0.3),
)
MODOS_DA_ARMADURA = (  # os do metal do cavaleiro; no golpe com linhas o T60 cai a 40%
    (197, 0.35, 0.6), (331, 0.30, 1.0), (512, 0.26, 0.9), (743, 0.22, 0.8), (1046, 0.18, 0.7),
    (1468, 0.14, 0.55), (1987, 0.11, 0.45), (2634, 0.08, 0.35),
)
META = {"lufs": (-23.0, -18.0), "pico_dbtp": -1.0, "correlacao_min": 0.8, "faisca_sobressai_db": 6.0,
        "explosao_acima_db": 6.0, "zumbido_sobe_razao": 1.3, "golpes_centroide_razao": 1.5,
        "brasa_grave_abaixo_db": 10.0, "brasa_morre_db": 6.0, "p1_rms_max_dbfs": -40.0, "corte_nivel_min_dbfs": -60.0,
        "forca_min_db": {"ataque": 6.0, "queda": 6.0, "troca": 4.0, "pulso": 6.0}, "pulsos_crescem_db": 1.0}
RESPIRO_FAIXA_HZ = (100, 450)
RESPIRO_SOME_S = 0.12  # depois do último vale o respiro some nisso: a ignição e o zumbido assumem
RESPIRO_MOLHADO = 0.1  # pouco reverb: a cauda empurraria o pulso medido para depois do pico
PULSO_FAIXA_HZ = (120, 450)  # onde o pulso é medido: acima do grave do room tone
BUSCA_PULSO_S = 0.1
SUAVE_PULSO_S = 0.03
BUSCA_S = 0.05  # o ataque e a queda são procurados a ±50 ms do quadro marcado (os impactos ficam a 100 ms um do outro)
BUSCA_TROCA_S = 0.1
JANELA_TROCA_S = 0.15  # com 60 ms um aglomerado de estalos do crepitar ganhava do corte
BLOCO_TROCA_S = 0.02  # um período do zumbido a 49 Hz: bloco menor oscila só pela fase do seno
PASSO_BLOCO_TROCA_S = 0.005
LIMITE_DO_BLOCO_DB = 3.0
# Só abaixo de 1 kHz, onde ficam o room tone e o zumbido: acima disso, depois que a névoa começa, quem manda é o
# crepitar, textura esparsa e aleatória (um estalo perto do corte puxava a medida 13 a 20 ms).
BANDAS_DA_TROCA = ((None, 150), (150, 500), (500, 1000))
ALTURA_HZ = (30, 95)  # onde procurar a fundamental do zumbido (49 a 73,4 Hz; o 2º harmônico começa em 98 Hz)
K_WEIGHTING = np.array([  # ITU-R BS.1770 a 48 kHz: prateleira e passa-alta, em seções de 2ª ordem
    [1.53512485958697, -2.69169618940638, 1.19839281085285, 1.0, -1.69065929318241, 0.73248077421585],
    [1.0, -2.0, 1.0, 1.0, -1.99004745483398, 0.99007225036621],
])
MEDIR_SOM_DA_CASA = Path(__file__).resolve().parent.parent / "kirin" / "medir-som.cjs"


# ── Utilitários ──────────────────────────────────────────────────────────────

def definir_duracao(duracao_s):
    """A duração do som é a do grafico.json: N (amostras por canal) segue junto."""
    global DURACAO_S, N
    DURACAO_S = float(duracao_s)
    N = round(TAXA * DURACAO_S)


def chave(dic, *nomes):
    """O valor da primeira chave que existir (a C2b renomeou chama_acende_s e brasa); erro claro se nenhuma."""
    for nome in nomes:
        if nome in dic:
            return dic[nome]
    raise KeyError(f"o grafico.json não tem nenhuma das chaves {nomes}")


def seg(v):
    """Segundos com vírgula, para os rótulos (os números do texto saem do grafico.json, não do código)."""
    return f"{v:.3f}".rstrip("0").rstrip(".").replace(".", ",")


def db(v):
    return 20 * np.log10(np.maximum(v, 1e-12))


def suave(x):
    x = np.clip(x, 0.0, 1.0)
    return x * x * (3 - 2 * x)


def banda(x, f_baixa=None, f_alta=None, ordem=2):
    """Butterworth passa-alta, passa-baixa ou passa-faixa, no último eixo."""
    if f_baixa and f_alta:
        sos = signal.butter(ordem, [f_baixa, f_alta], "bandpass", fs=TAXA, output="sos")
    elif f_baixa:
        sos = signal.butter(ordem, f_baixa, "highpass", fs=TAXA, output="sos")
    else:
        sos = signal.butter(ordem, f_alta, "lowpass", fs=TAXA, output="sos")
    return signal.sosfilt(sos, x, axis=-1)


def banda_sem_atraso(x, f_baixa=None, f_alta=None):
    """Como `banda`, de ordem 4 e com fase zero (ida e volta): para medir instante sem o atraso do filtro."""
    if f_baixa and f_alta:
        sos = signal.butter(4, [f_baixa, f_alta], "bandpass", fs=TAXA, output="sos")
    elif f_baixa:
        sos = signal.butter(4, f_baixa, "highpass", fs=TAXA, output="sos")
    else:
        sos = signal.butter(4, f_alta, "lowpass", fs=TAXA, output="sos")
    return signal.sosfiltfilt(sos, x, axis=-1)


def normalizado(x):
    return x / (np.std(x) + 1e-12)


def tremor(rng, f_corte, profundidade, n=None):
    """Modulação lenta e aleatória em volta de 1 (a chama tremendo, o ar do corredor mexendo)."""
    m = banda(rng.standard_normal(N if n is None else n), f_alta=f_corte)
    return 1 + profundidade * m / (np.max(np.abs(m)) + 1e-12)


def golpe(t, t0, ataque, decaimento):
    """0 antes de t0; sobe em meio cosseno por `ataque` s e cai em exponencial de constante `decaimento` s."""
    dt = t - t0
    sobe = 0.5 - 0.5 * np.cos(np.pi * np.clip(dt / ataque, 0, 1))
    return np.where(dt < 0, 0.0, sobe * np.exp(-np.maximum(dt - ataque, 0) / decaimento))


def descida(t, t0, duracao):
    """1 até t0, meio cosseno de `duracao` s começando em t0, 0 depois."""
    return 0.5 + 0.5 * np.cos(np.pi * np.clip((t - t0) / duracao, 0, 1))


def seno_varrido(frequencia):
    """Seno de fase contínua para uma frequência que muda a cada amostra."""
    return np.sin(2 * np.pi * np.cumsum(frequencia) / TAXA)


def panear(x, pan):
    """Mono para estéreo com potência constante (pan 0 = esquerda, 1 = direita)."""
    return np.array([x * np.sqrt(1 - pan), x * np.sqrt(pan)])


def somar_em(buf, x, t0):
    i = round(t0 * TAXA)
    m = min(x.shape[1], N - i)
    buf[:, i:i + m] += x[:, :m]


def envoltoria_linear(x, janela_s=JANELA_S):
    """RMS em janelas alinhadas ao grafico.json (janela k = [k*j; (k+1)*j)), somando os canais."""
    n = round(janela_s * TAXA)
    k = x.shape[-1] // n
    return np.sqrt(np.mean(x[:, : k * n].reshape(x.shape[0], k, n) ** 2, axis=(0, 2)))


def nivel_db(acum, a, b):
    """dB da potência média entre as amostras a e b, a partir da soma acumulada dos quadrados."""
    return 10 * np.log10(np.maximum((acum[b] - acum[a]) / (b - a), 1e-20))


def acumulada(y):
    return np.concatenate([[0.0], np.cumsum(y.astype(float) ** 2)])


# ── A animação ───────────────────────────────────────────────────────────────

def ambiente_na_distancia(dist):
    """Parâmetros do ambiente para a câmera a `dist` m dos olhos: interpolados no log da distância entre as âncoras."""
    ancoras = sorted(ANCORAS_DO_AMBIENTE, key=lambda a: a["dist_m"])
    x = np.log([a["dist_m"] for a in ancoras])
    lx = float(np.log(dist))
    p = {k: float(np.interp(lx, x, [a[k] for a in ancoras])) for k in COLUNAS_DO_AMBIENTE}
    p["ecos"] = min(ancoras, key=lambda a: abs(np.log(a["dist_m"]) - lx))["ecos"]
    p["dist_m"] = float(dist)
    return p


def metodo_do_evento(nome, t, an):
    """Como achar o evento no som final: (método, passa-alta em Hz ou None), ou None se o evento não tem som.

    Pelo prefixo do nome, para valer com qualquer número de planos. Evento sem regra para o programa: um evento novo na
    C2 não passa calado."""
    if nome.startswith("inicio") or nome == "fim":
        return None
    if nome.startswith("corte para"):
        return ("troca", None)
    if nome.startswith("brasa pulso"):  # C2b: o pico de cada respiro da brasa
        return ("pulso", None)
    if nome.startswith(("brasa comeca", "brasa vale")):  # o casamento de cada pulso já mede a subida e a descida
        return None
    if nome.startswith(("faisca", "chama nasce")):  # o estalo frio de ignição
        return ("ataque", 2500)
    if nome.startswith("nevoa"):  # junto de um corte, mede-se a troca; sozinha, o primeiro estalo do crepitar
        return ("troca", None) if any(abs(t - c) <= TOLERANCIA_S for c in an["t_cortes"]) else ("ataque", 1500)
    if nome.startswith("explosao"):
        return ("queda", None)
    if nome.startswith("impacto"):
        return ("ataque", None) if abs(t - an["t_impactos"][0]) < TOLERANCIA_S / 2 else ("ataque", 1500)
    if nome.startswith(("brasa", "olhos apagando")):  # o rescaldo, só o chiado da brasa (C2: 'brasa ...'; C2b)
        return ("ataque", 3000)
    if nome == "preto":
        return ("fim", None)
    raise ValueError(f"evento do grafico.json sem regra de medida no som: {nome!r}")


def ler_animacao(caminho):
    """Lê o grafico.json da C2 e devolve as curvas amostradas a 48 kHz, os planos e os instantes dos eventos."""
    g = json.loads(Path(caminho).read_text(encoding="utf-8"))
    definir_duracao(g["duracao_s"])
    fps = float(g["fps"])
    amostras = g["amostras"]
    ta = np.array([s["t"] for s in amostras])
    coluna = {nome: np.array([s[nome] for s in amostras], dtype=float)
              for nome in ("p_chama", "p_aura", "dist_camera_olhos")}
    dist = coluna["dist_camera_olhos"]
    perto = (dist[0] - dist) / (dist[0] - dist.min())
    lt = g["linha_do_tempo"]
    if len(lt["impactos"]) != 3:
        raise ValueError(f"o som tem 3 impactos (estouro, golpe negativo, golpe com linhas); o grafico.json tem "
                         f"{len(lt['impactos'])}")
    planos = [p for p, _, _ in lt["planos"]]
    inicios = np.array([q0 / fps for _, q0, _ in lt["planos"]])
    plano_da_amostra = np.array([s["plano"] for s in amostras])
    dist_do_plano = [float(np.median(dist[plano_da_amostra == p])) if np.any(plano_da_amostra == p)
                     else float(np.interp(t0, ta, dist)) for p, t0 in zip(planos, inicios)]
    t = np.arange(N) / TAXA
    t_faisca = float(chave(lt, "chama_nasce_s", "chama_acende_s"))  # a ignição: C2b, C2
    depois_da_ignicao = [float(c) for c in inicios[1:] if c > t_faisca + 1e-9]
    p_brasa = np.array([s.get("p_brasa", 0.0) for s in amostras], dtype=float)
    pulsos = tuple((q_pico / fps, q_vale / fps) for q_pico, q_vale in lt.get("brasa_pulsos", []))

    def p_perto(t0, escolha):  # o p_brasa amostrado (a cada 0,1 s) mais alto ou mais baixo a ±0,1 s de t0
        return float(escolha(p_brasa[np.abs(ta - t0) <= 0.1 + 1e-9]))

    an = {
        "t": t,
        "ta": ta,
        "fps": fps,
        "amostrado": {"p_chama": coluna["p_chama"], "p_aura": coluna["p_aura"], "perto": perto, "p_brasa": p_brasa},
        "p_chama": np.interp(t, ta, coluna["p_chama"]),
        "p_aura": np.interp(t, ta, coluna["p_aura"]),
        "planos": planos,
        "plano": np.searchsorted(inicios, t, side="right") - 1,
        "t_planos": tuple(float(v) for v in inicios),
        "t_cortes": tuple(float(v) for v in inicios[1:]),
        "ambiente": [ambiente_na_distancia(d) for d in dist_do_plano],
        "t_faisca": t_faisca,
        "nome_ignicao": "chama nasce" if "chama_nasce_s" in lt else "faísca",
        # o crepitar entra no primeiro corte depois da ignição (na C2, o P3, junto com a névoa)
        "t_crepita": depois_da_ignicao[0] if depois_da_ignicao else t_faisca,
        "t_nevoa": float(lt["aura_s"][0]),
        "t_brasa_inicio": float(lt.get("brasa_inicio_s", pulsos[0][0] - 0.3 if pulsos else t_faisca)),
        "pulsos": pulsos,  # (pico, vale) de cada respiro da brasa, em s
        # nível do respiro no pico e no vale: p_brasa ao quadrado (do 1º ao 3º cresce mais que o próprio p_brasa)
        "niveis_pico": tuple(p_perto(tp, np.max) ** 2 for tp, _ in pulsos),
        "niveis_vale": tuple(p_perto(tv, np.min) ** 2 for _, tv in pulsos),
        "t_clarao": lt["clarao"][0] / fps,
        "t_impactos": tuple(q0 / fps for _, q0, _ in lt["impactos"]),
        "t_brasa": chave(lt, "rescaldo", "brasa")[0] / fps,  # o rescaldo: só o chiado da brasa até o preto
        "t_preto": lt["preto"] / fps,
        "linha_do_tempo": lt,
    }
    an["eventos"] = []
    for e in g["eventos"]:
        t_e = e["quadro"] / fps
        metodo = metodo_do_evento(e["evento"], t_e, an)
        if metodo:
            an["eventos"].append({"evento": e["evento"], "quadro": int(e["quadro"]), "t": t_e, "metodo": metodo[0],
                                  "f_baixa": metodo[1]})
    an["antes_do_clarao"] = descida(t, an["t_clarao"], QUEDA_CLARAO_S)
    an["corta_na_brasa"] = descida(t, an["t_brasa"], QUEDA_BRASA_S)
    an["mascara_do_corte"] = mascara_do_corte(an)
    return an


def degraus(an, niveis_db):
    """Ganho por amostra que muda de plano em plano (um valor por plano, None = mudo), com troca de TROCA_S centrada
    em cada corte."""
    nivel = np.array([0.0 if v is None else 10 ** (v / 20) for v in niveis_db])
    janela = np.hanning(round(TROCA_S * TAXA) + 2)[1:-1]
    return signal.oaconvolve(nivel[an["plano"]], janela / janela.sum(), mode="same")


def do_ambiente(an, chave):
    return [a[chave] for a in an["ambiente"]]


def mascara_do_corte(an):
    """1 até o preto menos 4 ms, meio cosseno terminando no quadro do preto, 0 depois (silêncio digital)."""
    m = descida(an["t"], an["t_preto"] - FADE_CORTE_S, FADE_CORTE_S)
    m[round(an["t_preto"] * TAXA):] = 0.0
    return m


def reservado(an, de, ate):
    """True se [de, ate] encosta perto de um corte (o medidor da troca olha ±0,25 s), da faísca ou da explosão."""
    zonas = [(c - 0.35, c + 0.35) for c in an["t_cortes"]]
    zonas += [(an["t_faisca"] - 0.6, an["t_faisca"] + 0.5), (an["t_clarao"] - 0.7, DURACAO_S)]
    if an["pulsos"]:  # a brasa respirando: nem gota nem corrente por cima dos pulsos
        zonas.append((an["t_brasa_inicio"] - 0.3, an["pulsos"][-1][1] + 0.3))
    return any(de < b and ate > a for a, b in zonas)


# ── Reverb de pedra ──────────────────────────────────────────────────────────

def resposta_da_pedra(rng, t60, ecos):
    """Ecos discretos (as paredes de pedra) e cauda difusa com queda exponencial, sem agudo acima de 5 kHz."""
    t = np.arange(round(t60 * TAXA)) / TAXA
    ir = banda(rng.standard_normal((2, t.size)) * np.exp(-6.91 * t / t60), f_alta=5000)
    ir[:, : round(ecos[0][0] * TAXA)] = 0
    ir /= np.sqrt(np.sum(ir**2, axis=1, keepdims=True))
    for atraso, ganho in ecos:
        i = round(atraso * TAXA)
        ir[0, i] += ganho
        ir[1, i + round(0.0007 * TAXA)] += 0.9 * ganho  # a parede não está no meio: o eco chega torto
    return ir / np.sqrt(np.sum(ir**2, axis=1, keepdims=True))


def respostas_da_cela(rng, an):
    return {"planos": [resposta_da_pedra(rng, a["t60"], a["ecos"]) for a in an["ambiente"]],
            "cela": resposta_da_pedra(rng, CELA["t60"], CELA["ecos"])}


def com_reverb(x, ir, molhado):
    m = signal.fftconvolve(x, ir, axes=-1)[:, :N]
    return x + molhado * m * np.std(x) / (np.std(m) + 1e-12)


def por_plano(an, eventos, irs, chave):
    """Soma cada evento no plano em que ele começa, com o reverb e o ganho daquele plano, e corta seco no corte."""
    total = np.zeros((2, N))
    for k, amb in enumerate(an["ambiente"]):
        buf = np.zeros((2, N))
        for t0, x in eventos:
            if an["plano"][round(t0 * TAXA)] == k:
                somar_em(buf, x, t0)
        if not buf.any():
            continue
        buf = com_reverb(buf, irs["planos"][k], amb["molhado"])
        total += buf * degraus(an, [amb[chave] if j == k else None for j in range(len(an["planos"]))])
    return total


# ── As camadas (cada uma devolve um array (2, N)) ────────────────────────────

def camada_tom(an, rng, irs):
    """Room tone: grave, médio e o ar do corredor, com pesos por plano trocados seco no corte."""
    x = np.zeros((2, N))
    for chave, (f_baixa, f_alta, ordem), f_tremor in (("grave", (None, 120, 4), 1.0), ("medio", (120, 700, 2), 0.8),
                                                      ("ar", (700, 4000, 2), 0.6)):
        ruido = normalizado(banda(rng.standard_normal((2, N)), f_baixa, f_alta, ordem))
        x += ruido * tremor(rng, f_tremor, 0.25) * degraus(an, do_ambiente(an, chave))
    return x * suave((an["t"] - an["t_planos"][0]) / FADE_INICIO_S) * an["antes_do_clarao"]


def gota(rng, f0, forca):
    """Gota d'água: bolha que sobe de tom (f0 a 1,6 f0 em ~12 ms) e some em ~25 ms, mais o respingo agudo."""
    n = round(0.09 * TAXA)
    tl = np.arange(n) / TAXA
    bolha = seno_varrido(f0 * (1 + 0.6 * (1 - np.exp(-tl / 0.012)))) * golpe(tl, 0, 0.0004, 0.022)
    respingo = banda(rng.standard_normal(n), 3000, 9000) * golpe(tl, 0, 0.0002, 0.003)
    return forca * (bolha + 0.25 * respingo / (np.max(np.abs(respingo)) + 1e-12))


def agenda_das_gotas(an, rng):
    """Goteira principal a cada ~2,1 s e uma segunda, mais grave, a cada ~4,7 s, fora dos trechos reservados."""
    gotas = []
    for primeira, passo, desvio, f0, pan in GOTEIRAS:
        t = an["t_planos"][0] + primeira
        while t < DURACAO_S:
            if not reservado(an, t, t + 0.12):
                gotas.append((t, f0 * rng.uniform(0.94, 1.06), pan + rng.uniform(-0.05, 0.05), rng.lognormal(0, 0.2)))
            t += passo + rng.uniform(-desvio, desvio)
    return sorted(gotas)


def camada_gotas(an, rng, irs):
    eventos = [(t0, panear(gota(rng, f0, forca), pan)) for t0, f0, pan, forca in agenda_das_gotas(an, rng)]
    return por_plano(an, eventos, irs, "gotas") * an["antes_do_clarao"]


def resposta_dos_modos(modos, duracao_s, escala_t60=1.0, desvio=1.0):
    t = np.arange(round(duracao_s * TAXA)) / TAXA
    return sum(g * np.exp(-6.91 * t / (t60 * escala_t60)) * np.sin(2 * np.pi * f * desvio * t) for f, t60, g in modos)


def rangido(rng, duracao):
    """Corrente: atrito de cola e escorrega (10 a 44 pulsos/s, em arco) e três batidas de elo nos modos do ferro."""
    n = round(duracao * TAXA)
    tl = np.arange(n) / TAXA
    arco = np.sin(np.pi * tl / duracao) ** 1.5
    fase = np.cumsum((10 + 34 * arco) * tremor(rng, 5.0, 0.3, n)) / TAXA
    pulsos = np.flatnonzero(np.diff(np.floor(fase)) > 0) + 1
    excitacao = np.zeros(n)
    excitacao[pulsos] = arco[pulsos] * rng.lognormal(0.0, 0.35, pulsos.size)
    excitacao[(rng.uniform(0.15, 0.85, 3) * n).astype(int)] += 1.6
    excitacao = np.convolve(excitacao, np.hanning(24), mode="same")  # pulso de 0,5 ms, sem degrau
    x = np.array([signal.fftconvolve(excitacao, resposta_dos_modos(MODOS_DA_CORRENTE, 0.3, 1.0, d))[:n]
                  for d in (1.0, 1.006)])
    x /= np.max(np.abs(x)) + 1e-12
    atrito = normalizado(banda(rng.standard_normal((2, n)), 1000, 4000))
    return x + 0.1 * atrito * arco * np.abs(np.cos(np.pi * fase)) ** 6


def agenda_da_corrente(an, rng):
    """Um rangido por plano, num lugar livre do plano (plano curto demais, como o close antes do clarão, fica sem)."""
    rangidos = []
    for ini, fim in zip(an["t_planos"], (*an["t_cortes"], an["t_clarao"])):
        duracao = rng.uniform(0.5, 0.8)
        if fim - ini < duracao + 0.8:
            continue
        for _ in range(200):
            t0 = rng.uniform(ini + 0.4, fim - duracao - 0.4)
            if not reservado(an, t0, t0 + duracao):
                rangidos.append((t0, duracao, rng.uniform(0.25, 0.75)))
                break
    return rangidos


def camada_corrente(an, rng, irs):
    eventos = [(t0, rangido(rng, d) * np.array([[np.sqrt(1 - pan)], [np.sqrt(pan)]]))
               for t0, d, pan in agenda_da_corrente(an, rng)]
    return por_plano(an, eventos, irs, "corrente") * an["antes_do_clarao"]


def camada_zumbido(an, rng, irs):
    """Grave de 49 Hz que sobe uma quinta com p_chama; os harmônicos abrem (fica mais áspero) conforme a chama cresce."""
    t, p, t0 = an["t"], an["p_chama"], an["t_faisca"]
    f0 = ZUMBIDO_HZ * 2 ** (ZUMBIDO_SOBE_ST / 12 * p)
    lados = []
    fase = 2 * np.pi * np.cumsum(f0) / TAXA
    for desvio in (1.0, 1.0025):
        # do 3º harmônico em diante L e R ficam levemente desafinados (o batimento lento abre o estéreo); a
        # fundamental e o 2º ficam iguais, senão em mono a fundamental some a cada ~8 s
        fase_r = 2 * np.pi * np.cumsum(f0 * desvio) / TAXA
        lados.append(sum(k ** (-2.0 + 1.1 * p) * np.sin(k * (fase if k < 3 else fase_r) + 0.7 * k)
                         for k in range(1, 9)))
    x = np.array(lados)
    x = np.tanh(1.6 * x / np.max(np.abs(x))) / np.tanh(1.6)  # harmônicos para caixa pequena ouvir o grave
    pulsa = 1 + 0.08 * np.sin(2 * np.pi * np.cumsum(0.8 + 1.2 * p) / TAXA)
    forca = (0.12 + 0.88 * p) * suave((t - t0) / 0.25) * (t >= t0)
    return x * forca * pulsa * degraus(an, do_ambiente(an, "zumbido")) * an["antes_do_clarao"]


def camada_chama(an, rng, irs):
    """Crepitar frio desde o primeiro corte depois da ignição (taxa e força seguem p_chama) sobre um chiado fino, e a
    névoa: sopro que segue p_aura. O estalo é macio (1,2 a 4,5 kHz, 1,2 ms de ataque) e o chiado fica embaixo: sobre o
    zumbido liso, um estalo seco e solto é lido como clique."""
    p = an["p_chama"]
    a_partir = an["t"] >= an["t_crepita"]
    por_segundo = np.where(a_partir, 4 + 36 * p**1.5, 0.0)
    # Grade com jitter de ±35% do intervalo, não Poisson: o crepitar de leve fica irregular mas com densidade estável
    # (com Poisson, 2 estalos em 150 ms e logo 8 nos 150 ms seguintes soavam como um corte que não existe).
    # O primeiro estalo cai 3 ms depois do corte em que o crepitar entra.
    fase = np.cumsum(por_segundo) / TAXA + (1 - 1e-9)
    grade = np.flatnonzero(np.diff(np.floor(fase)) > 0) + 1
    onde = grade + np.round(rng.uniform(-0.35, 0.35, grade.size) * TAXA / por_segundo[grade]).astype(int)
    onde[0] = round((an["t_crepita"] + 0.003) * TAXA)
    onde = np.unique(np.clip(onde, round(an["t_crepita"] * TAXA), N - 1))
    forca = (0.35 + 0.65 * p[onde]) * np.minimum(rng.lognormal(0.0, 0.4, onde.size), 2.5)  # fino, sem rajada
    forca[0] = max(forca[0], 0.35 + 0.65 * p[onde[0]])
    pan = rng.uniform(0.2, 0.8, onde.size)
    forma_t = np.arange(round(0.03 * TAXA)) / TAXA
    crepita = np.zeros((2, N))
    for k in range(4):  # quatro formas de estalo, para não soar como metralhadora
        qual = (np.arange(onde.size) % 4) == k
        exc = np.zeros((2, N))
        exc[0, onde[qual]] = forca[qual] * np.sqrt(1 - pan[qual])
        exc[1, onde[qual]] = forca[qual] * np.sqrt(pan[qual])
        # 1,2 ms de ataque e 2,5 a 5,5 ms de queda: com 0,8 ms e 1,5 ms o pico ficava 12x a vizinhança (clique)
        forma = golpe(forma_t, 0, 0.0012, 0.0025 + 0.001 * k) * rng.standard_normal(forma_t.size)
        crepita += signal.fftconvolve(exc, forma[None, :], axes=-1)[:, :N]
    crepita = banda(crepita, 1200, 4500)
    crepita /= np.std(crepita[:, a_partir]) + 1e-12
    chiado = normalizado(banda(rng.standard_normal((2, N)), 2500, 8000)) * tremor(rng, 12.0, 0.4) * p**1.2 * a_partir
    nevoa = normalizado(banda(rng.standard_normal((2, N)), 250, 1800)) * tremor(rng, 3.0, 0.5) * an["p_aura"]
    return (crepita + 0.3 * chiado + 0.35 * nevoa) * degraus(an, do_ambiente(an, "chama")) * an["antes_do_clarao"]


def camada_faisca(an, rng, irs):
    """Estalo pequeno e frio: crepitar agudo, três parciais vítreas curtas e um tsss de ignição."""
    t, t0 = an["t"], an["t_faisca"]
    estalo = banda(rng.standard_normal((2, N)), 3000, 12000) * golpe(t, t0, 0.0004, 0.006)
    estalo /= np.max(np.abs(estalo)) + 1e-12
    vidro = sum(g * np.sin(2 * np.pi * f * t) * golpe(t, t0, 0.0006, d)
                for f, d, g in ((2960, 0.09, 0.5), (4470, 0.06, 0.35), (6230, 0.04, 0.25)))
    tsss = normalizado(banda(rng.standard_normal((2, N)), 4000, 11000)) * golpe(t, t0 + 0.004, 0.01, 0.05)
    x = estalo + 0.5 * vidro + 0.25 * tsss
    return com_reverb(x, irs["planos"][an["plano"][round(t0 * TAXA)]], 0.4)


def camada_sopro(an, rng, irs):
    """Sopro que sobe até o clarão: ruído que clareia (três faixas em Bernstein) e cresce em u^2,5."""
    u = np.clip((an["t"] - (an["t_clarao"] - SOPRO_S)) / SOPRO_S, 0, 1)
    faixas = [normalizado(banda(rng.standard_normal((2, N)), lo, hi)) for lo, hi in ((250, 800), (800, 2400),
                                                                                     (2400, 7000))]
    x = ((1 - u) ** 2 * faixas[0] + 2 * u * (1 - u) * faixas[1] + u**2 * faixas[2]) * u**2.5 * tremor(rng, 8.0, 0.25)
    return com_reverb(x, irs["cela"], 0.2) * an["antes_do_clarao"]


def camada_apito(an, rng, irs):
    """O clarão: no vácuo entre o sopro e o estouro sobra só um apito fino."""
    t, t0 = an["t"], an["t_clarao"]
    x = (np.sin(2 * np.pi * 5274 * t) + 0.5 * np.sin(2 * np.pi * 7902 * t + 1.1)) * golpe(t, t0, 0.002, 0.05)
    return np.array([x, x]) * an["corta_na_brasa"]


def camada_estouro(an, rng, irs):
    """Primeiro impacto: baque de 120 para 32 Hz, surdo, rajada e labareda; abre espaço para os golpes e sai na brasa."""
    t, t0 = an["t"], an["t_impactos"][0]
    dt = t - t0
    baque = seno_varrido(32 + 88 * np.exp(-np.maximum(dt, 0) / 0.09)) * golpe(t, t0, 0.003, 0.35)
    surdo = normalizado(banda(rng.standard_normal(N), f_alta=220)) * golpe(t, t0, 0.002, 0.16)
    rajada = normalizado(banda(rng.standard_normal((2, N)), 300, 5000)) * golpe(t, t0, 0.0015, 0.07)
    labareda = normalizado(banda(rng.standard_normal((2, N)), 150, 1500)) * golpe(t, t0, 0.02, 0.35)
    x = np.tanh(1.5 * (baque + 0.3 * surdo)) + 0.35 * rajada + 0.3 * labareda
    x = com_reverb(x, irs["cela"], 0.35)
    for tg in an["t_impactos"][1:]:  # -6 dB em 2 ms em cada golpe, volta em ~50 ms
        x = x * (1 - 0.5 * golpe(t, tg, 0.002, 0.05))
    return x * an["corta_na_brasa"]


def camada_golpe_negativo(an, rng, irs):
    """Segundo impacto: tapa seco e agudo (estalo acima de 1,8 kHz e estapeado de 0,6 a 2,5 kHz), corpo curto."""
    t, t0 = an["t"], an["t_impactos"][1]
    dt = t - t0
    estalo = normalizado(banda(rng.standard_normal((2, N)), f_baixa=1800)) * golpe(t, t0, 0.0005, 0.012)
    tapa = normalizado(banda(rng.standard_normal((2, N)), 600, 2500)) * golpe(t, t0, 0.001, 0.025)
    corpo = seno_varrido(120 + 70 * np.exp(-np.maximum(dt, 0) / 0.02)) * golpe(t, t0, 0.001, 0.04)
    return (0.9 * estalo + 0.6 * tapa + 0.5 * corpo) * an["corta_na_brasa"]


def camada_golpe_linhas(an, rng, irs):
    """Terceiro impacto: baque grave e seco de 95 para 55 Hz, o anel curto da armadura e um tique agudo."""
    t, t0 = an["t"], an["t_impactos"][2]
    dt = t - t0
    baque = seno_varrido(55 + 40 * np.exp(-np.maximum(dt, 0) / 0.03)) * golpe(t, t0, 0.002, 0.07)
    anel = np.zeros((2, N))
    for canal, desvio in enumerate((1.0, 1.006)):
        r = resposta_dos_modos(MODOS_DA_ARMADURA, 0.4, 0.4, desvio)
        r *= suave(np.arange(r.size) / (0.001 * TAXA))  # 1 ms de ataque: sem quina no começo
        somar_em(anel[canal:canal + 1], r[None, :], t0)
    anel /= np.max(np.abs(anel)) + 1e-12
    tique = normalizado(banda(rng.standard_normal((2, N)), 2000, 8000)) * golpe(t, t0, 0.0005, 0.006)
    ruido = normalizado(banda(rng.standard_normal((2, N)), 200, 1200)) * golpe(t, t0, 0.001, 0.03)
    return (0.6 * np.tanh(1.3 * baque) + 0.9 * anel + 0.3 * tique + 0.6 * ruido) * an["corta_na_brasa"]


def camada_brasa(an, rng, irs):
    """Só o chiado da brasa (3 a 12 kHz), tremido, morrendo em ~45 ms de constante até o preto."""
    t, t0 = an["t"], an["t_brasa"]
    chiado = normalizado(banda(banda(rng.standard_normal((2, N)), f_baixa=3000), f_alta=12000))
    return chiado * golpe(t, t0, 0.004, 0.045) * tremor(rng, 30.0, 0.35)


def envoltoria_do_respiro(an, t):
    """Amplitude do respiro da brasa em t (s): em cada pulso sobe em meio cosseno do vale anterior (ou de zero, no
    começo da brasa) até o pico e desce até o vale, nos níveis de niveis_pico e niveis_vale. O meio cosseno começa e
    acaba com inclinação zero: sem quina, sem clique. Depois do último vale some em RESPIRO_SOME_S."""
    env = np.zeros_like(t, dtype=float)
    ini, nivel = an["t_brasa_inicio"], 0.0
    for (t_pico, t_vale), a_pico, a_vale in zip(an["pulsos"], an["niveis_pico"], an["niveis_vale"]):
        sobe = (t >= ini) & (t < t_pico)
        env[sobe] = nivel + (a_pico - nivel) * (1 - descida(t[sobe], ini, t_pico - ini))
        desce = (t >= t_pico) & (t < t_vale)
        env[desce] = a_vale + (a_pico - a_vale) * descida(t[desce], t_pico, t_vale - t_pico)
        ini, nivel = t_vale, a_vale
    some = (t >= ini) & (t < ini + RESPIRO_SOME_S)
    env[some] = nivel * descida(t[some], ini, RESPIRO_SOME_S)
    return env


def camada_respiro(an, rng, irs):
    """A brasa respirando: sopro grave e muito baixo (100 a 450 Hz), com um fio de ar (450 a 1400 Hz) que só abre perto
    do pico, subindo e descendo com cada pulso de p_brasa, mais forte a cada um. Sem pulsos (C2), fica muda."""
    if not an["pulsos"]:
        return np.zeros((2, N))
    env = envoltoria_do_respiro(an, an["t"])
    corpo = normalizado(banda(rng.standard_normal(N), *RESPIRO_FAIXA_HZ))  # quase mono: não some no alto-falante mono
    largura = normalizado(banda(rng.standard_normal((2, N)), *RESPIRO_FAIXA_HZ))
    ar = normalizado(banda(rng.standard_normal((2, N)), 450, 1400))
    x = ((0.9 * corpo + 0.3 * largura) * env + 0.2 * ar * env**1.5) * tremor(rng, 4.0, 0.12)
    k = an["plano"][round(an["pulsos"][0][0] * TAXA)]
    return com_reverb(x, irs["planos"][k], RESPIRO_MOLHADO)


SINTESE = {"tom": camada_tom, "gotas": camada_gotas, "corrente": camada_corrente, "zumbido": camada_zumbido,
           "chama": camada_chama, "faisca": camada_faisca, "sopro": camada_sopro, "apito": camada_apito,
           "estouro": camada_estouro, "golpe_negativo": camada_golpe_negativo, "golpe_linhas": camada_golpe_linhas,
           "brasa": camada_brasa, "respiro": camada_respiro}


# ── Mixagem, loudness e corte ────────────────────────────────────────────────

def lufs_integrado(x):
    """BS.1770-4: ponderação K, blocos de 400 ms com passo de 100 ms, porta absoluta -70 e relativa -10 LU."""
    y = signal.sosfilt(K_WEIGHTING, x, axis=-1)
    bloco, passo = round(0.4 * TAXA), round(0.1 * TAXA)
    inicios = np.arange(0, y.shape[1] - bloco + 1, passo)
    acum = np.concatenate([np.zeros((y.shape[0], 1)), np.cumsum(y**2, axis=1)], axis=1)
    potencia = ((acum[:, inicios + bloco] - acum[:, inicios]) / bloco).sum(axis=0)
    nivel = -0.691 + 10 * np.log10(np.maximum(potencia, 1e-20))
    relativa = -0.691 + 10 * np.log10(potencia[nivel > -70].mean()) - 10
    return float(-0.691 + 10 * np.log10(potencia[(nivel > -70) & (nivel > relativa)].mean()))


def pico_verdadeiro_dbtp(x):
    return float(db(np.abs(signal.resample_poly(x, 4, 1, axis=-1)).max()))


def ganho_do_limitador(x, teto_dbtp):
    """Ganho por amostra que segura o pico verdadeiro (4x) no teto: máximo móvel de 8 ms alisado por Hann.

    O máximo móvel de largura W seguido de média de Hann da mesma largura nunca fica abaixo da redução pedida
    em cada amostra, então o teto vale; o alisamento evita degrau de ganho (clique)."""
    pico = np.abs(signal.resample_poly(x, 4, 1, axis=-1)).max(axis=0).reshape(-1, 4).max(axis=1)
    precisa = np.maximum(1.0, pico / 10 ** (teto_dbtp / 20))
    w = round(0.008 * TAXA) | 1
    janela = np.hanning(w)
    return 1 / np.convolve(maximum_filter1d(precisa, size=w), janela / janela.sum(), mode="same")


def mixar(an, semente):
    """Sintetiza as camadas, nivela, corta e normaliza. Devolve o estéreo final e cada camada com o mesmo ganho."""
    rng = np.random.default_rng(semente)
    irs = respostas_da_cela(rng, an)
    camadas = {}
    for nome in CAMADAS:
        x = np.broadcast_to(SINTESE[nome](an, rng, irs), (2, N)).copy()
        pico = envoltoria_linear(x).max()  # camada muda (o respiro com o grafico.json da C2) continua muda
        camadas[nome] = x / max(pico, 1e-12) * 10 ** (GANHO_DB[nome] / 20) * an["mascara_do_corte"]
    total = sum(camadas.values())
    ganho = 10 ** ((LUFS_ALVO - lufs_integrado(total)) / 20)
    limitador = np.ones(N)
    for _ in range(4):  # o limitador mexe um pouco no LUFS: renormaliza até assentar
        limitador = ganho_do_limitador(total * ganho, TETO_DBTP - 0.1)
        erro = LUFS_ALVO - lufs_integrado(total * ganho * limitador)
        if abs(erro) < 0.02:
            break
        ganho *= 10 ** (erro / 20)
    final = ganho * limitador
    reducao = max(0.0, float(-db(limitador.min())))  # 0 = o limitador não precisou agir
    info = {"ganho_db": round(float(db(ganho)), 2), "limitador_reducao_max_db": round(reducao, 2),
            "limitador_reducao_max_em_s": round(float(np.argmin(limitador)) / TAXA, 4)}
    return total * final, {nome: x * final for nome, x in camadas.items()}, info


# ── Medidas ──────────────────────────────────────────────────────────────────

def medir_com_a_ferramenta_da_casa(wav, saida):
    """Roda docs/design/kirin/medir-som.cjs numa cópia chamada kirin.wav (o nome que ele espera) e lê o som.json."""
    pasta = saida / "medir-som-kirin"
    pasta.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(wav, pasta / "kirin.wav")
    (pasta / "som.json").unlink(missing_ok=True)
    comando = ["node", str(MEDIR_SOM_DA_CASA), "--pasta", str(pasta), "--sem-grafico"]
    r = subprocess.run(comando, capture_output=True, text=True, encoding="utf-8", check=False)
    if r.returncode != 0 or not (pasta / "som.json").exists():
        raise RuntimeError(f"medir-som.cjs falhou ({r.returncode}): {r.stderr[-800:]}")
    som = json.loads((pasta / "som.json").read_text(encoding="utf-8"))
    gerais = ("LUFS integrado", "pico verdadeiro", "houveCorte", "cliques")
    return {
        "comando": " ".join(comando),
        "lufs_integrado": som["ebur128"]["lufsIntegrado"],
        "pico_verdadeiro_dbtp": som["ebur128"]["truePeakDbtp"],
        "lufs_integrado_medidas_cjs": som["lufsIntegradoMedidas"],
        "pico_verdadeiro_medidas_cjs_dbtp": som["picoVerdadeiroMedidasDbtp"],
        "cliques": som["cliques"],
        "cliques_detalhe": som["cliquesDetalhe"],
        "eventos_de_ataque": som["eventosDeAtaque"],
        "eventos_de_trem": som["eventosDeTrem"],
        "houve_corte": som["houveCorte"],
        "criterios_do_kirin_fora_desta_cena": [c["nome"] for c in som["criterios"] if not c["nome"].startswith(gerais)],
    }


def instante_de_borda(mono, t_marcado, metodo, f_baixa):
    """Ataque: onde a energia dos 4 ms seguintes mais sobe sobre a dos 20 ms anteriores; queda: onde mais cai.

    Procura a ±50 ms do quadro marcado, em passos de 0,25 ms, no som final (com passa-alta de fase zero se pedido)."""
    centro, borda = round(t_marcado * TAXA), round(0.3 * TAXA)
    y = mono[centro - borda: centro + borda]
    if f_baixa:
        y = banda_sem_atraso(y, f_baixa=f_baixa)
    acum = acumulada(y)
    tau = np.arange(borda - round(BUSCA_S * TAXA), borda + round(BUSCA_S * TAXA) + 1, round(0.00025 * TAXA))
    curto, longo, folga = round(0.004 * TAXA), round(0.020 * TAXA), round(0.001 * TAXA)
    if metodo == "ataque":
        diferenca = nivel_db(acum, tau, tau + curto) - nivel_db(acum, tau - longo, tau - folga)
    else:
        diferenca = nivel_db(acum, tau - curto, tau) - nivel_db(acum, tau + folga, tau + longo)
    i = int(np.argmax(diferenca))
    return (centro - borda + tau[i]) / TAXA, float(diferenca[i])


def instante_de_troca(mono, t_marcado):
    """Onde o espectro mais muda: soma, em 3 faixas até 1 kHz, da diferença entre os 150 ms antes e os 150 ms depois.

    O nível de cada lado é a média, em dB, de blocos de 20 ms a cada 5 ms, cada bloco preso a ±3 dB da mediana do
    lado (simétrico: degrau para cima e para baixo pesam igual): um estalo solto pesa pouco (com a média de potência
    em 60 ms, ganhava do corte). Mediana pura não serve: num degrau ela fica igual por meia janela e o pico vira um
    platô de ±75 ms. O instante é o máximo da soma, nas faixas, do t de Welch (diferença ÷ dispersão dos blocos):
    faixa ruidosa pesa menos que faixa estável. A força devolvida é a soma das diferenças em dB nesse instante. Gotas
    e rangidos ficam a mais de 0,35 s dos cortes."""
    centro, borda = round(t_marcado * TAXA), round(0.5 * TAXA)
    y = mono[centro - borda: centro + borda]
    bloco, w = round(BLOCO_TROCA_S * TAXA), round(JANELA_TROCA_S * TAXA)
    desloc = np.arange(0, w - bloco + 1, round(PASSO_BLOCO_TROCA_S * TAXA))
    tau = np.arange(borda - round(BUSCA_TROCA_S * TAXA), borda + round(BUSCA_TROCA_S * TAXA) + 1, round(0.0005 * TAXA))
    antes, depois = tau[:, None] - w + desloc, tau[:, None] + desloc

    def lado(acum, inicio):
        blocos = nivel_db(acum, inicio, inicio + bloco)
        mediana = np.median(blocos, axis=1, keepdims=True)
        blocos = np.clip(blocos, mediana - LIMITE_DO_BLOCO_DB, mediana + LIMITE_DO_BLOCO_DB)
        return blocos.mean(axis=1), blocos.var(axis=1)

    soma_t, soma_db = np.zeros(tau.size), np.zeros(tau.size)
    for f_baixa, f_alta in BANDAS_DA_TROCA:
        acum = acumulada(banda_sem_atraso(y, f_baixa, f_alta))
        (m_a, v_a), (m_d, v_d) = lado(acum, antes), lado(acum, depois)
        soma_t += np.abs(m_a - m_d) / np.sqrt((v_a + v_d) / desloc.size + 1e-6)
        soma_db += np.abs(m_a - m_d)
    i = int(np.argmax(soma_t))
    return (centro - borda + tau[i]) / TAXA, float(soma_db[i])


def envoltoria_na_faixa(mono, de, ate, faixa=PULSO_FAIXA_HZ):
    """Amplitude do som entre de e ate (s) só na faixa do respiro: RMS alisado por Hann de 30 ms, tudo em fase zero."""
    i0, i1 = round(de * TAXA), round(ate * TAXA)
    y = banda_sem_atraso(mono[i0:i1], *faixa)
    janela = np.hanning(round(SUAVE_PULSO_S * TAXA))
    return np.sqrt(np.convolve(y**2, janela / janela.sum(), mode="same")), (i0 + np.arange(i1 - i0)) / TAXA


def instante_do_pulso(mono, an, t_marcado):
    """Pulso da brasa: o deslocamento que melhor casa a envoltória do som (120 a 450 Hz) com a do respiro, do vale
    anterior ao vale seguinte (correlação, passos de 0,5 ms a ±100 ms). Casa a forma inteira, subida e descida, e não
    só o máximo: o topo de um sopro de ruído é chato e o máximo dele anda dezenas de ms ao acaso. A força é o nível a
    ±50 ms do pico medido menos o do vale seguinte (dB): o respiro quase apaga entre um pulso e outro."""
    k = int(np.argmin([abs(tp - t_marcado) for tp, _ in an["pulsos"]]))
    ini = an["pulsos"][k - 1][1] if k else an["t_brasa_inicio"]
    t_vale = an["pulsos"][k][1]
    env, ts = envoltoria_na_faixa(mono, ini - BUSCA_PULSO_S - 0.05, t_vale + BUSCA_PULSO_S + 0.05)
    passo = round(0.0005 * TAXA)
    dentro = np.flatnonzero((ts >= ini) & (ts < t_vale))[::passo]
    molde = envoltoria_do_respiro(an, ts[dentro])
    desloc = np.arange(-round(BUSCA_PULSO_S * TAXA), round(BUSCA_PULSO_S * TAXA) + 1, passo)
    r = [np.corrcoef(env[dentro + d], molde)[0, 1] for d in desloc]
    t_medido = t_marcado + desloc[int(np.argmax(r))] / TAXA

    def nivel(t0):
        return float(db(np.sqrt(np.mean(env[np.abs(ts - t0) <= 0.05] ** 2))))

    return t_medido, nivel(t_medido) - nivel(t_vale)


def medir_eventos(an, pcm):
    """Acha cada evento do grafico.json no som final e compara com o quadro marcado (tolerância de 1 quadro)."""
    mono = pcm.mean(axis=0) / 32768
    medidos = []
    for ev in an["eventos"]:
        metodo, f_baixa = ev["metodo"], ev["f_baixa"]
        if metodo == "fim":
            t_medido, forca = (np.flatnonzero(np.any(pcm != 0, axis=0))[-1] + 1) / TAXA, None
        elif metodo == "pulso":
            t_medido, forca = instante_do_pulso(mono, an, ev["t"])
        elif metodo == "troca":
            t_medido, forca = instante_de_troca(mono, ev["t"])
        else:
            t_medido, forca = instante_de_borda(mono, ev["t"], metodo, f_baixa)
        desvio = t_medido - ev["t"]
        forte = forca is None or forca >= META["forca_min_db"][metodo]
        medidos.append({"evento": ev["evento"], "quadro": ev["quadro"], "t_marcado": round(ev["t"], 4),
                        "t_medido": round(float(t_medido), 4), "desvio_ms": round(float(desvio) * 1000, 1),
                        "metodo": metodo + (f" (acima de {f_baixa} Hz)" if f_baixa else ""),
                        "forca_db": None if forca is None else round(forca, 1),
                        "passou": bool(abs(desvio) <= TOLERANCIA_S and forte)})
    return medidos


def correlacao(env_db, guia, centros, de, ate):
    dentro = (centros >= de) & (centros <= ate)
    return float(np.corrcoef(10 ** (env_db[dentro] / 20), guia[dentro])[0, 1])


def altura_hz(x, de, ate):
    """Fundamental: o pico mais forte entre 30 e 95 Hz (FFT com Hann, zero-padding até 2^20)."""
    seg_ = x[:, round(de * TAXA):round(ate * TAXA)].mean(axis=0)
    espectro = np.abs(np.fft.rfft(seg_ * np.hanning(seg_.size), 2**20))
    f = np.fft.rfftfreq(2**20, 1 / TAXA)
    faixa = (f >= ALTURA_HZ[0]) & (f <= ALTURA_HZ[1])
    return float(f[faixa][np.argmax(espectro[faixa])])


def centroide_hz(x, t0, duracao=0.06):
    seg_ = x[:, round(t0 * TAXA):round((t0 + duracao) * TAXA)].mean(axis=0)
    espectro = np.abs(np.fft.rfft(seg_)) ** 2
    return float(np.sum(np.fft.rfftfreq(seg_.size, 1 / TAXA) * espectro) / np.sum(espectro))


def criterios_da_cena(an, pcm, env, camadas, casa, eventos):
    x = pcm / 32768
    centros = (np.arange(env["tudo"].size) + 0.5) * JANELA_S
    no_centro = (centros * TAXA).astype(int)
    i_preto = round(an["t_preto"] * TAXA)
    t_clarao, t_preto, t_brasa, t_f = an["t_clarao"], an["t_preto"], an["t_brasa"], an["t_faisca"]

    def rms_entre(de, ate):
        return float(db(np.sqrt(np.mean(x[:, round(de * TAXA):round(ate * TAXA)] ** 2))))

    explosao = (centros > t_clarao) & (centros < t_preto)
    antes = centros < t_clarao - JANELA_S / 2
    mais_alta = float(centros[np.argmax(env["tudo"])])
    folga_explosao = float(env["tudo"][explosao].max() - env["tudo"][antes].max())
    zumbido_de, zumbido_ate = t_f + 0.1, t_clarao - 0.1
    r_zumbido = correlacao(env["zumbido"], an["p_chama"][no_centro], centros, zumbido_de, zumbido_ate)
    alt_ini, alt_fim = (t_f + 0.3, t_f + 0.8), (t_clarao - 0.6, t_clarao - 0.1)
    f_ini, f_fim = altura_hz(camadas["zumbido"], *alt_ini), altura_hz(camadas["zumbido"], *alt_fim)
    c_neg = centroide_hz(camadas["golpe_negativo"], an["t_impactos"][1])
    c_lin = centroide_hz(camadas["golpe_linhas"], an["t_impactos"][2])
    faisca = rms_entre(t_f, t_f + JANELA_S) - rms_entre(t_f - 0.3, t_f - 0.2)
    trecho = x.mean(axis=0)[round((t_brasa - 0.2) * TAXA):i_preto]
    de, ate = round(0.2 * TAXA) + round(0.025 * TAXA), trecho.size - round(0.01 * TAXA)

    def rms_faixa(**faixa):
        return float(db(np.sqrt(np.mean(banda_sem_atraso(trecho, **faixa)[de:ate] ** 2))))

    brasa_grave = rms_faixa(f_baixa=2000) - rms_faixa(f_alta=1000)
    fim_da_brasa = (t_preto - 0.05, t_preto - FADE_CORTE_S - 0.0005)
    brasa_morre = rms_entre(t_brasa, t_brasa + 0.04) - rms_entre(*fim_da_brasa)
    quieto = (an["t_planos"][0] + FADE_INICIO_S, an["t_cortes"][0] - 0.4)
    p1 = rms_entre(*quieto)
    antes_do_corte = rms_entre(t_preto - 0.010, t_preto - 0.005)
    lo, hi = META["lufs"]

    def c(nome, valor, meta, passou):
        return {"nome": nome, "valor": valor, "meta": meta, "passou": bool(passou)}

    lista = [
        c("LUFS integrado (ebur128, medir-som.cjs)", casa["lufs_integrado"], f"{lo} a {hi}",
          lo <= casa["lufs_integrado"] <= hi),
        c("pico verdadeiro (dBTP, ebur128, medir-som.cjs)", casa["pico_verdadeiro_dbtp"], f"<= {META['pico_dbtp']}",
          casa["pico_verdadeiro_dbtp"] <= META["pico_dbtp"]),
        c("cliques (detectarCliques, medir-som.cjs)", casa["cliques"], "0", casa["cliques"] == 0),
        c("houveCorte (amostra no limite)", casa["houve_corte"], "false", not casa["houve_corte"]),
        c("amostras por canal", int(pcm.shape[1]), f"{N} ({seg(DURACAO_S)} s a 48 kHz)", pcm.shape[1] == N),
        c(f"maior amostra de {seg(t_preto)} s até o fim (silêncio digital)", int(np.abs(pcm[:, i_preto:]).max()), "0",
          not np.any(pcm[:, i_preto:])),
        c(f"rampa do corte para o preto (ms, meio cosseno terminando em {seg(t_preto)} s)", FADE_CORTE_S * 1000,
          "<= 5", FADE_CORTE_S <= 0.005),
        c("é corte, não fade: RMS de 10 a 5 ms antes do preto (dBFS)", round(antes_do_corte, 1),
          f">= {META['corte_nivel_min_dbfs']}", antes_do_corte >= META["corte_nivel_min_dbfs"]),
    ]
    for ev in eventos:
        lista.append(c(f"evento '{ev['evento']}' (quadro {ev['quadro']}, {ev['metodo']}): desvio (ms)",
                       ev["desvio_ms"], f"|desvio| <= {TOLERANCIA_S * 1000:.1f} e força >= "
                       f"{META['forca_min_db'].get(ev['metodo'].split()[0], '-')} dB (medida {ev['forca_db']})",
                       ev["passou"]))
    lista += [
        c("janela de 0,1 s mais alta da cena: centro (s)", round(mais_alta, 2),
          f"{seg(t_clarao)} a {seg(t_preto)} (explosão)", t_clarao <= mais_alta <= t_preto),
        c("resto contido: janela mais alta da explosão menos a mais alta antes do clarão (dB)",
          round(folga_explosao, 2), f">= {META['explosao_acima_db']}", folga_explosao >= META["explosao_acima_db"]),
        c(f"zumbido segue p_chama (correlação do RMS da camada, {seg(zumbido_de)} a {seg(zumbido_ate)} s)",
          round(r_zumbido, 3), f">= {META['correlacao_min']}", r_zumbido >= META["correlacao_min"]),
        c(f"zumbido sobe de altura: fundamental em {seg(alt_fim[0])}-{seg(alt_fim[1])} s ÷ em {seg(alt_ini[0])}-"
          f"{seg(alt_ini[1])} s ({f_fim:.1f} ÷ {f_ini:.1f} Hz)", round(f_fim / f_ini, 3),
          f">= {META['zumbido_sobe_razao']}", f_fim / f_ini >= META["zumbido_sobe_razao"]),
        c(f"ignição ({an['nome_ignicao']}) sobressai: RMS de {seg(t_f)} a {seg(t_f + 0.1)} s menos o de "
          f"{seg(t_f - 0.3)} a {seg(t_f - 0.2)} s (dB)", round(faisca, 2), f">= {META['faisca_sobressai_db']}",
          faisca >= META["faisca_sobressai_db"]),
        c(f"golpes diferentes: centróide do negativo ÷ o do linhas, 60 ms ({c_neg:.0f} ÷ {c_lin:.0f} Hz)",
          round(c_neg / c_lin, 2), f">= {META['golpes_centroide_razao']}",
          c_neg / c_lin >= META["golpes_centroide_razao"]),
        c(f"na brasa só o chiado: acima de 2 kHz menos abaixo de 1 kHz, {seg(t_brasa + 0.025)} a "
          f"{seg(t_preto - 0.01)} s (dB)", round(brasa_grave, 2), f">= {META['brasa_grave_abaixo_db']}",
          brasa_grave >= META["brasa_grave_abaixo_db"]),
        c(f"o chiado morre: RMS dos 40 ms da brasa menos o de {seg(fim_da_brasa[0])} a {seg(fim_da_brasa[1])} s (dB)",
          round(brasa_morre, 2), f">= {META['brasa_morre_db']}", brasa_morre >= META["brasa_morre_db"]),
        c(f"{an['planos'][0]} quase silencioso: RMS de {seg(quieto[0])} a {seg(quieto[1])} s (dBFS)", round(p1, 1),
          f"<= {META['p1_rms_max_dbfs']}", p1 <= META["p1_rms_max_dbfs"]),
    ]
    if an["pulsos"]:  # a brasa respirando: cada pulso mais forte que o anterior, medido no som final
        mono, niveis = x.mean(axis=0), []
        for t_pico, _ in an["pulsos"]:
            env, ts = envoltoria_na_faixa(mono, t_pico - 0.3, t_pico + 0.3)
            niveis.append(float(db(np.sqrt(np.mean(env[np.abs(ts - t_pico) <= 0.06] ** 2)))))
        sobe = np.diff(niveis)
        texto = " < ".join(f"{v:.1f}".replace(".", ",") for v in niveis)
        lista.append(c(f"pulsos da brasa crescem: nível de {PULSO_FAIXA_HZ[0]} a {PULSO_FAIXA_HZ[1]} Hz a ±60 ms de "
                       f"cada pico ({texto} dBFS), menor subida de um para o outro (dB)", round(float(sobe.min()), 2),
                       f">= {META['pulsos_crescem_db']}", sobe.min() >= META["pulsos_crescem_db"]))
    return lista


# ── Gráfico ──────────────────────────────────────────────────────────────────
# Paleta de referência do skill dataviz (categórica, na ordem fixa; validada com validate_palette.js), tinta neutra
# para texto, grade recuada. A cor segue a entidade: zumbido e p_chama, chama e p_aura, ambiente e a câmera.
COR = {"fundo": "#fcfcfb", "tinta": "#0b0b0b", "tinta2": "#52514e", "apagada": "#898781", "grade": "#e1e0d9",
       "eixo": "#c3c2b7", "preto": "#ecebe6"}
SERIE = {"tudo": "#2a78d6", "zumbido": "#eb6834", "chama": "#1baf7a", "ambiente": "#eda100", "faisca": "#e87ba4",
         "explosao": "#008300"}
NOME_DO_GRUPO = {"tudo": "tudo", "ambiente": "ambiente (tom, gotas, corrente)", "zumbido": "zumbido",
                 "chama": "chama (crepitar e névoa)", "faisca": "olhos (respiro da brasa, ignição)",
                 "explosao": "explosão (sopro a brasa)"}
PISO_DB = -84
ZOOM_ANTES_S = 0.3  # o zoom começa 0,3 s antes do clarão e vai até o fim


def rotulo_curto(nome):
    for prefixo, rotulo in (("explosao", "clarão"), ("brasa", "brasa"), ("olhos apagando", "brasa"),
                            ("preto", "preto")):
        if nome.startswith(prefixo):
            return rotulo
    return nome.removeprefix("impacto ")


def estilizar(ax, virgula):
    ax.set_facecolor(COR["fundo"])
    ax.grid(axis="y", color=COR["grade"], linewidth=0.8)
    ax.set_axisbelow(True)
    for lado in ("top", "right"):
        ax.spines[lado].set_visible(False)
    for lado in ("left", "bottom"):
        ax.spines[lado].set_color(COR["eixo"])
    ax.tick_params(colors=COR["apagada"], labelsize=10)
    ax.yaxis.set_major_formatter(virgula)
    ax.xaxis.set_major_formatter(virgula)


def desenhar(caminho, an, env, fino, eventos, casa):
    import matplotlib

    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    from matplotlib.lines import Line2D
    from matplotlib.ticker import FuncFormatter, MultipleLocator

    virgula = FuncFormatter(lambda v, _: f"{v:g}".replace(".", ",").replace("-", "−"))
    fig = plt.figure(figsize=(16, 12.5), dpi=100)
    fig.patch.set_facecolor(COR["fundo"])
    grade = fig.add_gridspec(3, 1, height_ratios=[3, 1.5, 2.4], hspace=0.42, left=0.06, right=0.985, top=0.885,
                             bottom=0.055)
    cima = fig.add_subplot(grade[0])
    meio = fig.add_subplot(grade[1], sharex=cima)
    zoom = fig.add_subplot(grade[2])
    centros = (np.arange(env["tudo"].size) + 0.5) * JANELA_S
    for nome in (*GRUPOS, "tudo"):
        cima.plot(centros, np.maximum(env[nome], PISO_DB), color=SERIE[nome], linewidth=2.2 if nome == "tudo" else 1.5,
                  label=NOME_DO_GRUPO[nome], zorder=4 if nome == "tudo" else 3, solid_joinstyle="round")
    for chave, cor, rotulo in (("p_chama", "zumbido", "p_chama"), ("p_aura", "chama", "p_aura (névoa)"),
                               ("perto", "ambiente", "câmera chegando perto dos olhos"),
                               ("p_brasa", "faisca", "p_brasa (olhos respirando)")):
        meio.plot(an["ta"], an["amostrado"][chave], color=SERIE[cor], linewidth=1.5, label=rotulo)
    batidas = list(zip(an["t_planos"], an["planos"]))
    junto = [i for i, (t, _) in enumerate(batidas) if abs(t - an["t_nevoa"]) <= TOLERANCIA_S]
    if junto:
        batidas[junto[0]] = (batidas[junto[0]][0], f"{batidas[junto[0]][1]} · névoa")
    else:
        batidas.append((an["t_nevoa"], "névoa"))
    batidas += [(an["t_faisca"], an["nome_ignicao"]), (an["t_clarao"], "explosão")]
    batidas += [(tp, f"pulso {k}") for k, (tp, _) in enumerate(an["pulsos"], start=1)]
    for i, (t, nome) in enumerate(sorted(batidas)):
        for ax in (cima, meio):
            ax.axvline(t, color=COR["eixo"], linewidth=1, zorder=1)
        cima.text(t + 0.06, 3.0 if i % 2 == 0 else -4.5, nome, fontsize=10, color=COR["tinta2"], va="center")
    for ax in (cima, meio, zoom):
        ax.axvspan(an["t_preto"], DURACAO_S, color=COR["preto"], zorder=0)
        estilizar(ax, virgula)
    cima.text((an["t_preto"] + DURACAO_S) / 2, PISO_DB + 5, "preto", ha="center", fontsize=10, color=COR["apagada"])
    cima.set_ylim(PISO_DB, 6)
    cima.set_yticks(range(PISO_DB, 1, 12))
    cima.set_ylabel("RMS (dBFS)", color=COR["tinta2"])
    meio.set_ylim(-0.04, 1.08)
    meio.set_ylabel("animação (0 a 1)", color=COR["tinta2"])
    meio.set_xlim(0, DURACAO_S)
    meio.xaxis.set_major_locator(MultipleLocator(1))
    meio.set_xlabel("tempo da cena (s): a mesma linha do tempo do grafico.json da C2", color=COR["tinta2"])
    legenda = {"frameon": False, "fontsize": 10, "labelcolor": COR["tinta2"], "loc": "lower left"}
    cima.legend(ncol=6, bbox_to_anchor=(0, 1.0), **legenda)
    meio.legend(ncol=4, bbox_to_anchor=(0, 1.0), **legenda)

    zoom_s = (an["t_clarao"] - ZOOM_ANTES_S, DURACAO_S)
    t_fino = (np.arange(fino.size) + 0.5) * FINO_S
    dentro = (t_fino >= zoom_s[0]) & (t_fino <= zoom_s[1])
    zoom.plot(t_fino[dentro], np.maximum(fino[dentro], PISO_DB), color=SERIE["tudo"], linewidth=2, zorder=3,
              solid_joinstyle="round")
    no_zoom = [e for e in eventos if zoom_s[0] <= e["t_marcado"] <= zoom_s[1]]
    for i, ev in enumerate(no_zoom):
        zoom.axvline(ev["t_marcado"], color=COR["eixo"], linewidth=1, zorder=1)
        zoom.plot(ev["t_medido"], 1.5, marker="v", markersize=8, color=COR["tinta"], linestyle="none", zorder=5)
        zoom.text(ev["t_marcado"] + 0.005, -54 if i % 2 == 0 else -62,  # embaixo da curva, na área vazia
                  f"{rotulo_curto(ev['evento'])} {ev['desvio_ms']:+.1f} ms".replace(".", ",").replace("-", "−"),
                  fontsize=10, color=COR["tinta2"], va="center")
    zoom.set_xlim(*zoom_s)
    zoom.set_ylim(PISO_DB, 6)
    zoom.set_yticks(range(PISO_DB, 1, 12))
    zoom.xaxis.set_major_locator(MultipleLocator(0.1))
    zoom.set_ylabel("RMS (dBFS)", color=COR["tinta2"])
    zoom.set_xlabel("zoom da explosão (s), mesma linha do tempo", color=COR["tinta2"])
    zoom.legend(handles=[Line2D([], [], color=SERIE["tudo"], linewidth=2, label="tudo, RMS em janelas de 10 ms"),
                         Line2D([], [], color=COR["eixo"], linewidth=1, label="quadro marcado no grafico.json"),
                         Line2D([], [], color=COR["tinta"], marker="v", markersize=8, linestyle="none",
                                label="instante medido no som (rótulo: desvio)")],
                ncol=3, bbox_to_anchor=(0, 1.0), **legenda)

    def num(v):
        return f"{v:.1f}".replace(".", ",").replace("-", "−")

    pior = max(eventos, key=lambda e: abs(e["desvio_ms"]))
    fig.text(0.06, 0.955, "Armadura na cela · envoltória do som (RMS em janelas de 0,1 s)", fontsize=16,
             weight="semibold", color=COR["tinta"])
    resumo = (f"{num(casa['lufs_integrado'])} LUFS integrado · pico verdadeiro {num(casa['pico_verdadeiro_dbtp'])} dBTP"
              f" · {casa['cliques']} clique(s) · maior desvio de evento {num(abs(pior['desvio_ms']))} ms"
              f" ({pior['evento']}) · medido pelo docs/design/kirin/medir-som.cjs e pelo som.py · medir não é ouvir")
    fig.text(0.06, 0.928, resumo, fontsize=11, color=COR["tinta2"])
    fig.savefig(caminho, facecolor=COR["fundo"])
    plt.close(fig)


# ── Principal ────────────────────────────────────────────────────────────────

def gravar_wav(caminho, estereo):
    pcm = np.round(np.clip(estereo, -1, 1) * 32767).astype(np.int16)
    wavfile.write(caminho, TAXA, pcm.T)
    return pcm


def main():
    argumentos = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
    p = argparse.ArgumentParser(description="Som da cutscene da armadura na cela (C3)")
    p.add_argument("grafico", type=Path, help="grafico.json gravado pelo animar.py (C2)")
    p.add_argument("saida", type=Path, help="pasta de saída")
    p.add_argument("--semente", type=int, default=SEMENTE_PADRAO)
    a = p.parse_args(argumentos)
    a.saida.mkdir(parents=True, exist_ok=True)
    sys.stdout.reconfigure(encoding="utf-8")

    an = ler_animacao(a.grafico)
    estereo, camadas, info = mixar(an, a.semente)
    wav = a.saida / "som.wav"
    pcm = gravar_wav(wav, estereo)
    casa = medir_com_a_ferramenta_da_casa(wav, a.saida)
    env = {g: db(envoltoria_linear(sum(x for n, x in camadas.items() if CAMADAS[n] == g))) for g in GRUPOS}
    env["tudo"] = db(envoltoria_linear(pcm / 32768))
    fino = db(envoltoria_linear(pcm / 32768, FINO_S))
    eventos = medir_eventos(an, pcm)
    criterios = criterios_da_cena(an, pcm, env, camadas, casa, eventos)
    i0 = round((an["t_clarao"] - ZOOM_ANTES_S) / FINO_S)
    medidas = {
        "aviso": "Medir não é ouvir: estes números conferem volume, pico, cliques e o casamento com a animação. "
                 "Timbre e gosto só o ouvido decide.",
        "wav": {"arquivo": str(wav), "taxa": TAXA, "canais": 2, "bits": 16, "amostras_por_canal": int(pcm.shape[1]),
                "duracao_s": pcm.shape[1] / TAXA, "semente": a.semente,
                "sha256": hashlib.sha256(wav.read_bytes()).hexdigest()},
        "grafico": str(a.grafico),
        "batidas_s": {"planos": dict(zip(an["planos"], an["t_planos"])), "ignicao": an["t_faisca"],
                      "nome_ignicao": an["nome_ignicao"], "crepitar": an["t_crepita"],
                      "brasa_inicio": an["t_brasa_inicio"], "pulsos_pico_vale": an["pulsos"],
                      "respiro_nivel_pico": [round(v, 4) for v in an["niveis_pico"]],
                      "nevoa": an["t_nevoa"], "clarao": an["t_clarao"], "impactos": an["t_impactos"],
                      "rescaldo": an["t_brasa"], "preto": an["t_preto"]},
        "eventos": eventos,
        "ferramenta_da_casa": casa,
        "som_py": {"lufs_integrado": round(lufs_integrado(pcm / 32768), 2),
                   "pico_verdadeiro_dbtp": round(pico_verdadeiro_dbtp(pcm / 32768), 2), **info},
        "ambiente_por_plano": {p: {k: (round(v, 3) if isinstance(v, float) else v) for k, v in amb.items()}
                               for p, amb in zip(an["planos"], an["ambiente"])},
        "criterios": criterios,
        "passou": all(c["passou"] for c in criterios),
        "envoltoria": {"janela_s": JANELA_S, "nota": "janela k = [k*0,1; (k+1)*0,1) s; null = silêncio digital",
                       "rms_dbfs": {k: [round(float(v), 1) if v > -200 else None for v in e] for k, e in env.items()},
                       "zoom_10ms": {"de_s": round(i0 * FINO_S, 2), "janela_s": FINO_S,
                                     "rms_dbfs": [round(float(v), 1) if v > -200 else None for v in fino[i0:]]}},
    }
    (a.saida / "medidas-som.json").write_text(json.dumps(medidas, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    desenhar(a.saida / "som-envoltoria.png", an, env, fino, eventos, casa)
    for c in criterios:
        print(f"{'ok   ' if c['passou'] else 'FALHA'} {c['nome']}: {c['valor']} (meta {c['meta']})")
    print(f"sha256 {medidas['wav']['sha256']} · {info} · medir não é ouvir")
    sys.exit(0 if medidas["passou"] else 1)


if __name__ == "__main__":
    main()
