"""Som da cutscene do cavaleiro (B3): sintetiza o .wav a partir do grafico.json da B2 e mede.

Roda com o Python do sistema (numpy, scipy e matplotlib; o bpy não entra):
    python som.py -- <grafico.json> <pasta-de-saída> [--semente 7]

Grava na pasta de saída:
  - som.wav: 48 kHz, estéreo, PCM de 16 bits, exatamente 9,5 s (456.000 amostras por canal), normalizado a -20 LUFS
    com teto de -1,5 dBTP. Mesma semente, mesmo arquivo (o sha256 vai no medidas-som.json).
  - medidas-som.json: LUFS, pico verdadeiro, cliques e corte medidos pela ferramenta da casa
    (docs/design/kirin/medir-som.cjs) e os critérios desta cena, cada um com `passou`. Sai com código 1 se algum falhar.
  - envoltoria.png: RMS de cada camada em janelas de 0,1 s, na mesma linha do tempo do grafico.json, com os
    parâmetros da animação embaixo.
  - medir-som-kirin/: cópia do wav com o nome que o medir-som.cjs espera (kirin.wav) e o som.json que ele grava.
    Os critérios de roteiro do Kirin (pico em 10,3 s, rugido, chuva) não valem para esta cena e ficam de fora.

Camadas, todas guiadas pelo grafico.json:
  grave    ré grave (36,7 Hz) com quinta e oitava, ruído abaixo de 90 Hz e, conforme a aura cresce, o mi bemol meio tom
           acima, que bate devagar contra o ré; sobe enquanto a câmera chega perto;
  rangido  atrito de metal: trem de pulsos (cola e escorrega) que excita 9 modos inarmônicos; a taxa e a força dos
           pulsos seguem a velocidade do giro da cabeça;
  fogo     ronco (60 a 500 Hz), chiado (2,5 a 10 kHz) e estalos de brasa, crescendo com p_aura; recua 0,1 s antes do
           olho, para o estalo ter espaço;
  olho     estalo curto e um brilho grave que desce de 98 para 65 Hz quando o olho acende;
  estouro  inspiração curta, baque de 110 para 34 Hz, rajada e labareda;
mais um reverb curto por convolução. O corte zera tudo com um micro-fade de 4 ms (sem clique); depois é silêncio digital.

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
from scipy.ndimage import maximum_filter1d, uniform_filter1d

TAXA = 48000
DURACAO_S = 9.5
N = round(TAXA * DURACAO_S)
SEMENTE_PADRAO = 7
LUFS_ALVO = -20.0
TETO_DBTP = -1.5  # a meta é -1 dBTP; a folga cobre a diferença entre medidores e o AAC da montagem
FADE_INICIO_S = 1.8
FADE_CORTE_S = 0.004
JANELA_S = 0.1
CAMADAS = ("grave", "rangido", "fogo", "olho", "estouro")
# RMS da janela de 0,1 s mais alta de cada camada, relativo ao estouro (o momento mais alto da cena).
GANHO_DB = {"grave": -13.0, "rangido": -7.0, "fogo": -4.0, "olho": -5.0, "estouro": 0.0}
REVERB = {"grave": 0.0, "rangido": 0.35, "fogo": 0.15, "olho": 0.45, "estouro": 0.35}
META = {"lufs": (-23.0, -18.0), "pico_dbtp": -1.0, "correlacao_min": 0.8, "olho_sobressai_db": 3.0}
MODOS_DO_METAL = (  # (Hz, T60 em s, ganho): inarmônicos, como uma chapa
    (197, 0.35, 0.6), (331, 0.30, 1.0), (512, 0.26, 0.9), (743, 0.22, 0.8), (1046, 0.18, 0.7),
    (1468, 0.14, 0.55), (1987, 0.11, 0.45), (2634, 0.08, 0.35), (3410, 0.06, 0.25),
)
K_WEIGHTING = np.array([  # ITU-R BS.1770 a 48 kHz: prateleira e passa-alta, em seções de 2ª ordem
    [1.53512485958697, -2.69169618940638, 1.19839281085285, 1.0, -1.69065929318241, 0.73248077421585],
    [1.0, -2.0, 1.0, 1.0, -1.99004745483398, 0.99007225036621],
])
MEDIR_SOM_DA_CASA = Path(__file__).resolve().parent.parent / "kirin" / "medir-som.cjs"


# ── Utilitários ──────────────────────────────────────────────────────────────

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


def normalizado(x):
    return x / (np.std(x) + 1e-12)


def tremor(rng, f_corte, profundidade):
    """Modulação lenta e aleatória em volta de 1 (a chama tremendo, o atrito irregular)."""
    m = banda(rng.standard_normal(N), f_alta=f_corte)
    return 1 + profundidade * m / (np.max(np.abs(m)) + 1e-12)


def golpe(t, t0, ataque, decaimento):
    """0 antes de t0; sobe em meio cosseno por `ataque` s e cai em exponencial de constante `decaimento` s."""
    dt = t - t0
    sobe = 0.5 - 0.5 * np.cos(np.pi * np.clip(dt / ataque, 0, 1))
    return np.where(dt < 0, 0.0, sobe * np.exp(-np.maximum(dt - ataque, 0) / decaimento))


def seno_varrido(frequencia):
    """Seno de fase contínua para uma frequência que muda a cada amostra."""
    return np.sin(2 * np.pi * np.cumsum(frequencia) / TAXA)


def envoltoria_linear(x):
    """RMS em janelas de 0,1 s alinhadas ao grafico.json (janela k = [k*0,1; (k+1)*0,1)), somando os canais."""
    n = round(JANELA_S * TAXA)
    k = x.shape[-1] // n
    return np.sqrt(np.mean(x[:, : k * n].reshape(x.shape[0], k, n) ** 2, axis=(0, 2)))


# ── A animação ───────────────────────────────────────────────────────────────

def ler_animacao(caminho):
    """Lê o grafico.json da B2 e devolve cada parâmetro amostrado a 48 kHz, mais os instantes das batidas."""
    g = json.loads(Path(caminho).read_text(encoding="utf-8"))
    amostras = g["amostras"]
    ta = np.array([s["t"] for s in amostras])
    coluna = {nome: np.array([s[nome] for s in amostras], dtype=float)
              for nome in ("giro_medido", "p_aura", "p_estouro", "olho", "dist_camera_elmo")}
    vel = np.maximum(np.gradient(coluna["giro_medido"], ta), 0)
    vel /= vel.max()
    dist = coluna["dist_camera_elmo"]
    perto = (dist[0] - dist) / (dist[0] - dist.min())
    t = np.arange(N) / TAXA
    lt = g["linha_do_tempo"]
    return {
        "t": t,
        "ta": ta,
        "amostrado": {"vel": vel, "perto": perto, **{k: coluna[k] for k in ("p_aura", "p_estouro", "olho")}},
        "vel": np.clip(uniform_filter1d(np.interp(t, ta, vel), round(0.06 * TAXA)), 0, 1),  # o filtro deixa -1e-17
        "perto": np.interp(t, ta, perto),
        "p_aura": np.interp(t, ta, coluna["p_aura"]),
        "p_estouro": np.interp(t, ta, coluna["p_estouro"]),
        "t_giro": tuple(lt["giro"]),
        "t_aura": tuple(lt["aura"]),
        "t_olho": float(lt["olho"][0]),
        "t_estouro": float(lt["estouro"][0]),
        "t_corte": float(g["corte_s"]),
        "linha_do_tempo": lt,
    }


# ── As camadas (cada uma devolve um array (2, N)) ────────────────────────────

def camada_grave(an, rng):
    t = an["t"]
    lados = []
    for desvio in (1.0, 1.0035):  # L e R levemente desafinados: o batimento lento abre o estéreo
        def tom(f, fase, desvio=desvio):
            return np.sin(2 * np.pi * f * desvio * t + fase)
        lados.append(tom(36.71, 0) + 0.5 * tom(55.0, 0.7) + 0.3 * tom(73.42, 1.9)
                     + an["p_aura"] * (0.45 * tom(38.89, 0.3) + 0.2 * tom(77.78, 2.4)))
    x = np.array(lados) + 0.35 * normalizado(banda(rng.standard_normal((2, N)), f_alta=90))
    x = np.tanh(1.8 * x / np.max(np.abs(x))) / np.tanh(1.8)  # harmônicos para caixa pequena ouvir o grave
    respira = 0.9 + 0.1 * np.sin(2 * np.pi * 0.21 * t)
    return x * suave(t / FADE_INICIO_S) * (0.6 + 0.4 * an["perto"]) * respira


def resposta_do_metal(desvio):
    t = np.arange(round(0.6 * TAXA)) / TAXA
    return sum(g * np.exp(-6.91 * t / t60) * np.sin(2 * np.pi * f * desvio * t) for f, t60, g in MODOS_DO_METAL)


def camada_rangido(an, rng):
    vel = an["vel"]
    taxa_pulsos = (9 + 46 * vel**0.8) * tremor(rng, 4.0, 0.35)  # cola e escorrega: 9 a 55 pulsos/s
    fase = np.cumsum(taxa_pulsos) / TAXA
    pulsos = np.flatnonzero(np.diff(np.floor(fase)) > 0) + 1
    forca = vel[pulsos] ** 1.3 * rng.lognormal(0.0, 0.35, pulsos.size)
    excitacao = np.zeros(N)
    vivos = vel[pulsos] > 0.02
    excitacao[pulsos[vivos]] = forca[vivos]
    excitacao = np.convolve(excitacao, np.hanning(32), mode="same")  # pulso de 0,7 ms, sem degrau
    ressoa = np.array([signal.fftconvolve(excitacao, resposta_do_metal(d))[:N] for d in (1.0, 1.007)])
    ressoa /= np.max(np.abs(ressoa)) + 1e-12
    atrito = normalizado(banda(rng.standard_normal((2, N)), 800, 3500))
    atrito *= 0.12 * vel**1.5 * np.abs(np.cos(np.pi * fase)) ** 6  # o arranhado acompanha cada pulso
    return ressoa + atrito


def estalos_de_brasa(an, rng):
    p = an["p_aura"]
    por_segundo = np.where(p > 0.03, 4 + 38 * p**1.5, 0.0)
    onde = np.flatnonzero(rng.random(N) < por_segundo / TAXA)
    forca = p[onde] * np.minimum(rng.exponential(1.0, onde.size), 4.0)
    pan = rng.uniform(0.15, 0.85, onde.size)
    forma_t = np.arange(round(0.012 * TAXA)) / TAXA
    x = np.zeros((2, N))
    for k in range(4):  # quatro formas de estalo, para não soar como metralhadora
        qual = (np.arange(onde.size) % 4) == k
        exc = np.zeros((2, N))
        exc[0, onde[qual]] = forca[qual] * np.sqrt(1 - pan[qual])
        exc[1, onde[qual]] = forca[qual] * np.sqrt(pan[qual])
        forma = golpe(forma_t, 0, 0.0006, 0.0008 + 0.0006 * k) * rng.standard_normal(forma_t.size)
        x += signal.fftconvolve(exc, forma[None, :], axes=-1)[:, :N]
    return banda(x, 700, 5000)


def camada_fogo(an, rng):
    p, estouro, t = an["p_aura"], an["p_estouro"], an["t"]
    meio, lado = banda(rng.standard_normal((2, N)), 60, 500)
    ronco = np.array([meio + 0.4 * lado, meio - 0.4 * lado]) / np.std(meio)
    ronco *= tremor(rng, 6.0, 0.4) * p * (1 + 0.6 * estouro)
    chiado = normalizado(banda(banda(rng.standard_normal((2, N)), f_baixa=2500), f_alta=10000))
    chiado *= 0.35 * tremor(rng, 9.0, 0.5) * p**1.3 * (1 + 0.4 * estouro)
    recua = 1 - 0.55 * np.exp(-(((t - (an["t_olho"] - 0.03)) / 0.06) ** 2))  # respiro antes do olho
    return (ronco + chiado + 0.5 * estalos_de_brasa(an, rng)) * recua


def camada_olho(an, rng):
    t, t0 = an["t"], an["t_olho"]
    estalo = banda(rng.standard_normal((2, N)), 1500, 6000) * golpe(t, t0, 0.0008, 0.018)
    estalo /= np.max(np.abs(estalo)) + 1e-12
    f = 65.41 + (98.0 - 65.41) * np.exp(-np.maximum(t - t0, 0) / 0.05)
    brilho = (seno_varrido(f) + 0.4 * seno_varrido(2 * f)) * golpe(t, t0, 0.012, 0.45)
    reluz = 0.15 * np.sin(2 * np.pi * 1760 * t) * golpe(t, t0, 0.002, 0.08)
    return 0.6 * brilho + reluz + 0.8 * estalo


def camada_estouro(an, rng):
    t, t0 = an["t"], an["t_estouro"]
    dt = t - t0
    inspira = np.where((dt > -0.15) & (dt < 0), suave((dt + 0.15) / 0.15) ** 2 * np.clip(-dt / 0.004, 0, 1), 0.0)
    inspira = 0.35 * normalizado(banda(rng.standard_normal((2, N)), 400, 2500)) * inspira
    baque = seno_varrido(34 + 76 * np.exp(-np.maximum(dt, 0) / 0.12)) * golpe(t, t0, 0.004, 0.55)
    surdo = normalizado(banda(rng.standard_normal(N), f_alta=250)) * golpe(t, t0, 0.003, 0.25)
    rajada = normalizado(banda(rng.standard_normal((2, N)), 300, 4000)) * golpe(t, t0, 0.002, 0.12)
    labareda = normalizado(banda(rng.standard_normal((2, N)), 150, 1500)) * golpe(t, t0, 0.025, 0.6)
    return np.tanh(1.4 * (baque + 0.25 * surdo)) + 0.3 * rajada + 0.3 * labareda + inspira


def resposta_do_salao(rng, t60=1.6):
    """Reverb curto: ruído estéreo com queda exponencial, sem agudo acima de 6 kHz, 12 ms de pré-atraso."""
    t = np.arange(round(t60 * TAXA)) / TAXA
    ir = banda(rng.standard_normal((2, t.size)) * np.exp(-6.91 * t / t60), f_alta=6000)
    ir[:, : round(0.012 * TAXA)] = 0
    return ir / np.sqrt(np.sum(ir**2, axis=1, keepdims=True))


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


def mascara_do_corte(an):
    """1 até o corte, meio cosseno de 4 ms terminando em t_corte, 0 depois (silêncio digital)."""
    t = an["t"]
    rampa = np.clip((an["t_corte"] - t) / FADE_CORTE_S, 0, 1)
    return 0.5 - 0.5 * np.cos(np.pi * rampa)


def mixar(an, semente):
    """Sintetiza as camadas, nivela, corta e normaliza. Devolve o estéreo final e cada camada com o mesmo ganho."""
    rng = np.random.default_rng(semente)
    sintese = {"grave": camada_grave, "rangido": camada_rangido, "fogo": camada_fogo,
               "olho": camada_olho, "estouro": camada_estouro}
    camadas = {nome: np.broadcast_to(sintese[nome](an, rng), (2, N)).copy() for nome in CAMADAS}
    salao = resposta_do_salao(rng)
    mascara = mascara_do_corte(an)
    for nome, x in camadas.items():
        if REVERB[nome]:
            molhado = signal.fftconvolve(x, salao, axes=-1)[:, :N]
            x = x + REVERB[nome] * molhado * np.std(x) / (np.std(molhado) + 1e-12)
        camadas[nome] = x / envoltoria_linear(x).max() * 10 ** (GANHO_DB[nome] / 20) * mascara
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
    info = {"ganho_db": round(float(db(ganho)), 2), "limitador_reducao_max_db": round(reducao, 2)}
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


def correlacao(env_db, guia, centros, de, ate):
    dentro = (centros >= de) & (centros <= ate)
    return float(np.corrcoef(10 ** (env_db[dentro] / 20), guia[dentro])[0, 1])


def criterios_da_cena(an, pcm, env, casa):
    centros = (np.arange(env["tudo"].size) + 0.5) * JANELA_S
    no_centro = (centros * TAXA).astype(int)
    corte = round(an["t_corte"] * TAXA)
    mais_alta = float(centros[np.argmax(env["tudo"])])
    def rms_entre(de, ate):
        return float(db(np.sqrt(np.mean((pcm[:, round(de * TAXA):round(ate * TAXA)] / 32768) ** 2))))

    t_olho = an["t_olho"]
    olho_sobressai = rms_entre(t_olho, t_olho + JANELA_S) - rms_entre(t_olho - 0.3, t_olho - 0.2)
    r_rangido = correlacao(env["rangido"], an["vel"][no_centro], centros, *an["t_giro"])
    r_fogo = correlacao(env["fogo"], an["p_aura"][no_centro], centros, an["t_aura"][0], an["t_olho"] - 0.2)
    lo, hi = META["lufs"]

    def c(nome, valor, meta, passou):
        return {"nome": nome, "valor": valor, "meta": meta, "passou": bool(passou)}

    return [
        c("LUFS integrado (ebur128, medir-som.cjs)", casa["lufs_integrado"], f"{lo} a {hi}",
          lo <= casa["lufs_integrado"] <= hi),
        c("pico verdadeiro (dBTP, ebur128, medir-som.cjs)", casa["pico_verdadeiro_dbtp"], f"<= {META['pico_dbtp']}",
          casa["pico_verdadeiro_dbtp"] <= META["pico_dbtp"]),
        c("cliques (detectarCliques, medir-som.cjs)", casa["cliques"], "0", casa["cliques"] == 0),
        c("houveCorte (amostra no limite)", casa["houve_corte"], "false", not casa["houve_corte"]),
        c("amostras por canal", int(pcm.shape[1]), f"{N} (9,5 s a 48 kHz)", pcm.shape[1] == N),
        c("maior amostra depois do corte (silêncio digital)", int(np.abs(pcm[:, corte:]).max()), "0",
          not np.any(pcm[:, corte:])),
        c("rangido segue a velocidade do giro (correlação, 3,5 a 7,5 s)", round(r_rangido, 3),
          f">= {META['correlacao_min']}", r_rangido >= META["correlacao_min"]),
        c("fogo segue p_aura (correlação, 4,0 s até 0,2 s antes do olho)", round(r_fogo, 3),
          f">= {META['correlacao_min']}", r_fogo >= META["correlacao_min"]),
        c("janela de 0,1 s mais alta: centro (s)", round(mais_alta, 2),
          f"{an['t_estouro']} a {an['t_estouro'] + 0.3:.1f} (estouro)",
          an["t_estouro"] <= mais_alta <= an["t_estouro"] + 0.3),
        c("olho sobressai: RMS de t_olho a +0,1 s menos o de 0,3 a 0,2 s antes do olho (dB)", round(olho_sobressai, 2),
          f">= {META['olho_sobressai_db']}", olho_sobressai >= META["olho_sobressai_db"]),
    ]


# ── Gráfico ──────────────────────────────────────────────────────────────────
# Paleta de referência do skill dataviz (categórica, na ordem fixa), tinta neutra para texto, grade recuada.
# A cor segue a entidade: o rangido e a velocidade do giro têm a mesma cor, o fogo e p_aura também.
COR = {"fundo": "#fcfcfb", "tinta": "#0b0b0b", "tinta2": "#52514e", "apagada": "#898781", "grade": "#e1e0d9",
       "eixo": "#c3c2b7", "preto": "#ecebe6"}
SERIE = {"tudo": "#2a78d6", "fogo": "#eb6834", "rangido": "#1baf7a", "grave": "#eda100", "olho": "#e87ba4",
         "estouro": "#008300"}
PISO_DB = -72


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


def desenhar(caminho, an, env, casa):
    import matplotlib

    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    from matplotlib.ticker import FuncFormatter, MultipleLocator

    virgula = FuncFormatter(lambda v, _: f"{v:g}".replace(".", ",").replace("-", "−"))
    fig, (cima, baixo) = plt.subplots(2, 1, figsize=(16, 9), dpi=100, sharex=True,
                                      gridspec_kw={"height_ratios": [3, 2], "hspace": 0.12})
    fig.patch.set_facecolor(COR["fundo"])
    fig.subplots_adjust(left=0.06, right=0.985, top=0.86, bottom=0.12)
    centros = (np.arange(env["tudo"].size) + 0.5) * JANELA_S
    nomes = {"tudo": "tudo", "grave": "grave", "rangido": "rangido de metal", "fogo": "fogo",
             "olho": "olho (estalo e brilho)", "estouro": "estouro"}
    for nome in ("grave", "rangido", "fogo", "olho", "estouro", "tudo"):
        cima.plot(centros, np.maximum(env[nome], PISO_DB), color=SERIE[nome], linewidth=2.2 if nome == "tudo" else 1.5,
                  label=nomes[nome], zorder=4 if nome == "tudo" else 3, solid_joinstyle="round")
    guias = (("vel", "rangido", "velocidade do giro (÷ máx.)"), ("p_aura", "fogo", "p_aura"),
             ("olho", "olho", "olho"), ("p_estouro", "estouro", "p_estouro"), ("perto", "grave", "câmera chegando perto"))
    for chave, cor, rotulo in guias:
        baixo.plot(an["ta"], an["amostrado"][chave], color=SERIE[cor], linewidth=1.5, label=rotulo)
    batidas = ((an["t_giro"][0], "giro começa"), (an["t_aura"][0], "aura começa"), (an["t_giro"][1], "giro para"),
               (an["t_olho"], "olho acende"), (an["t_estouro"], "estouro"), (an["t_corte"], "corte"))
    for i, (t, nome) in enumerate(batidas):
        for ax in (cima, baixo):
            ax.axvline(t, color=COR["eixo"], linewidth=1, zorder=1)
        cima.text(t + 0.04, 4.2 if i % 2 == 0 else 1.0, nome, fontsize=10, color=COR["tinta2"], va="center")
    for ax in (cima, baixo):
        ax.axvspan(an["t_corte"], DURACAO_S, color=COR["preto"], zorder=0)
        estilizar(ax, virgula)
    cima.text((an["t_corte"] + DURACAO_S) / 2, PISO_DB + 4, "preto", ha="center", fontsize=10, color=COR["apagada"])
    cima.set_ylim(PISO_DB, 6)
    cima.set_yticks(range(PISO_DB, 1, 12))
    cima.set_ylabel("RMS (dBFS)", color=COR["tinta2"])
    baixo.set_ylim(-0.04, 1.08)
    baixo.set_ylabel("animação (0 a 1)", color=COR["tinta2"])
    baixo.set_xlim(0, DURACAO_S)
    baixo.xaxis.set_major_locator(MultipleLocator(0.5))
    baixo.set_xlabel("tempo da cena (s): a mesma linha do tempo do grafico.json da B2", color=COR["tinta2"])
    legenda = {"frameon": False, "fontsize": 10, "labelcolor": COR["tinta2"], "loc": "lower left"}
    cima.legend(ncol=6, bbox_to_anchor=(0, 1.0), **legenda)
    baixo.legend(ncol=5, bbox_to_anchor=(0, 1.0), **legenda)
    fig.text(0.06, 0.955, "Cavaleiro · envoltória do som (RMS em janelas de 0,1 s)", fontsize=16, weight="semibold",
             color=COR["tinta"])
    def num(v):
        return f"{v:.1f}".replace(".", ",").replace("-", "−")

    resumo = (f"{num(casa['lufs_integrado'])} LUFS integrado · pico verdadeiro {num(casa['pico_verdadeiro_dbtp'])} dBTP"
              f" · {casa['cliques']} clique(s) · medido pelo docs/design/kirin/medir-som.cjs · medir não é ouvir")
    fig.text(0.06, 0.925, resumo, fontsize=11, color=COR["tinta2"])
    fig.savefig(caminho, facecolor=COR["fundo"])
    plt.close(fig)


# ── Principal ────────────────────────────────────────────────────────────────

def gravar_wav(caminho, estereo):
    pcm = np.round(np.clip(estereo, -1, 1) * 32767).astype(np.int16)
    wavfile.write(caminho, TAXA, pcm.T)
    return pcm


def main():
    argumentos = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
    p = argparse.ArgumentParser(description="Som da cutscene do cavaleiro (B3)")
    p.add_argument("grafico", type=Path, help="grafico.json gravado pelo animar.py (B2)")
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
    env = {nome: db(envoltoria_linear(x)) for nome, x in camadas.items()}
    env["tudo"] = db(envoltoria_linear(pcm / 32768))
    criterios = criterios_da_cena(an, pcm, env, casa)
    medidas = {
        "aviso": "Medir não é ouvir: estes números conferem volume, pico, cliques e o casamento com a animação. "
                 "Timbre e gosto só o ouvido decide.",
        "wav": {"arquivo": str(wav), "taxa": TAXA, "canais": 2, "bits": 16, "amostras_por_canal": int(pcm.shape[1]),
                "duracao_s": pcm.shape[1] / TAXA, "semente": a.semente,
                "sha256": hashlib.sha256(wav.read_bytes()).hexdigest()},
        "grafico": str(a.grafico),
        "batidas_s": {"giro": an["t_giro"], "aura": an["t_aura"], "olho": an["t_olho"], "estouro": an["t_estouro"],
                      "corte": an["t_corte"]},
        "ferramenta_da_casa": casa,
        "som_py": {"lufs_integrado": round(lufs_integrado(pcm / 32768), 2),
                   "pico_verdadeiro_dbtp": round(pico_verdadeiro_dbtp(pcm / 32768), 2), **info},
        "criterios": criterios,
        "passou": all(c["passou"] for c in criterios),
        "envoltoria": {"janela_s": JANELA_S, "nota": "janela k = [k*0,1; (k+1)*0,1) s; null = silêncio digital",
                       "rms_dbfs": {k: [round(float(v), 1) if v > -200 else None for v in e] for k, e in env.items()}},
    }
    (a.saida / "medidas-som.json").write_text(json.dumps(medidas, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    desenhar(a.saida / "envoltoria.png", an, env, casa)
    for c in criterios:
        print(f"{'ok   ' if c['passou'] else 'FALHA'} {c['nome']}: {c['valor']} (meta {c['meta']})")
    print(f"sha256 {medidas['wav']['sha256']} · {info} · medir não é ouvir")
    sys.exit(0 if medidas["passou"] else 1)


if __name__ == "__main__":
    main()
