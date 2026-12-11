"""C2b: anima a cutscene da armadura na cela (16 s a 60 fps = 960 quadros), renderiza os PNG e monta o MP4 sem som.

Uso (sem janela):
    blender --background --factory-startup --python animar.py -- <modelo.glb> <pasta-de-saida>
        [--escala 100] [--amostras 64] [--quadros 480,912] [--de 0] [--ate 959] [--passo 1]
        [--pular-existentes] [--so-grafico] [--mp4 nome.mp4]

A cena é a do cena.py: material, luzes, névoa, chama e bloom não mudam aqui. Este script só põe tempo nela. Cada
parâmetro é função pura de t (segundos); o quadro i (0 a 959) mostra t = i / 60.

Linha do tempo (quadros entre parênteses). C2b: o P3 saiu ("do nada tá se aproximando e troca de ângulo") e o vídeo
encurtou para 16 s; os olhos acendem como brasa respirando e a névoa azul já rasteja no chão desde o P1.
  0,0 a 6,0 s     P1 corredor pela grade (0-359)    corte seco entre planos; dentro de cada plano a câmera anda
  6,0 a 11,0 s    P2 colado na grade (360-659)      devagar para frente e cada plano começa mais perto do elmo do
  11,0 a 14,0 s   P4 close no elmo (660-839)        que o anterior terminou
  14,0 a 15,2 s   P5 olhos (840-911)
  0 s em diante   p_aura (névoa) sobe de 0 a 1 em 15,2 s (potência 1,3); com 0 ela já é azul-escuro fraca
  8,0 a 10,2 s    p_brasa: 3 pulsos de ~0,73 s (seno ao quadrado, envelope de 0,5 a 1,0, vale em 15% do envelope):
                  brilho difuso no fundo da órbita (só a luz macia da órbita, sem núcleo e sem chama)
  10,2 s          a chama nasce: p_chama sai de 0 para 0,03 e sobe sem cair até 1 em 15,2 s (potência 1,8); a brasa
                  assenta em 1 em 0,6 s e o núcleo nítido entra em 0,8 s
  15,2 a 15,7 s   explosão (912-941), câmera parada no fim do P5:
                    clarão azul em 4 quadros (912-915), saindo dos olhos;
                    impacto 1, branco: fundo branco, silhueta preta (916-921);
                    impacto 2, negativo: fundo preto, contorno branco, linhas de velocidade saindo dos olhos (922-927);
                    impacto 3, linhas: fundo branco, silhueta e linhas pretas, olhos brancos (928-933);
                    rescaldo: só os olhos no preto, apagando (934-941)
  15,7 a 16,0 s   preto (942-959): cópia de um PNG preto, sem render

Os impactos saem por pós-processo numpy sobre dois renders da câmera da explosão: a máscara da armadura (alfa de um
render só com o corpo) e a base (o quadro 15,2 s sem clarão, de onde sai a máscara dos olhos). Ficam em explosao/.

Grava na pasta:
  - quadros/NNNN.png; quadros.json (estado de cada quadro lido da cena e, a cada 0,1 s, as regiões por raio que o
    medir.py usa: órbitas, domínio da chama e, no P1, o chão da cela); grafico.json (o mesmo a cada 0,1 s, sem as
    regiões, mais os eventos com tempo exato para o som); render.json (segundos de render por quadro); o MP4 (H.264
    yuv420p BT.709) quando todos os PNG existem.
--so-grafico grava só quadros.json e grafico.json. --passo 2 renderiza só os quadros pares e monta o MP4 a 30 fps com a
mesma duração (rascunho). --pular-existentes retoma um render cortado.
"""
import json
import math
import os
import shutil
import subprocess
import sys
import time

import bpy
import numpy as np
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cena as c1

# ---------------------------------------------------------------- tempo
FPS = 60
DURACAO = 16.0
N_QUADROS = round(FPS * DURACAO)
PASSO_DO_GRAFICO = 6  # quadros: 0,1 s

PLANOS = (("P1", 0, 359), ("P2", 360, 659), ("P4", 660, 839), ("P5", 840, 911))
CLARAO = (912, 915)
IMPACTOS = (("branco", 916, 921), ("negativo", 922, 927), ("linhas", 928, 933))
RESCALDO = (934, 941)
PRETO = 942
FIM_DO_P5 = 15.2

BRASA_INICIO = 8.0
BRASA_PULSOS = 3
BRASA_PULSO_S = 2.2 / 3
BRASA_ENVELOPE = (0.5, 1.0)   # altura do pulso no começo e no fim da fase: cada pulso volta um pouco mais forte
BRASA_VALE = 0.08             # o vale guarda 8% do envelope: quase apaga, sem apagar
BRASA_ENTRADA_S = 0.3         # o vale sai de 0 em 0,3 s: nada acende de uma vez em 8,0 s
BRASA_ASSENTA_S = 0.6         # depois do nascimento da chama a brasa sobe até 1 e fica
CHAMA_NASCE = round((BRASA_INICIO + BRASA_PULSOS * BRASA_PULSO_S) * FPS) / FPS  # 10,2 s, num quadro exato
CHAMA_FAISCA = 0.03
CHAMA_EXPOENTE = 1.8
NUCLEO_ENTRA_S = 0.8          # o núcleo nítido da chama entra em 0,8 s (na C2 era um ponto aceso de uma vez)
RAIO_DA_LUZ = (0.012, 0.004)  # luz da órbita: macia na brasa, a da C1 com a chama
AURA = (0.0, FIM_DO_P5)
AURA_EXPOENTE = 1.3
# tremor da luz dentro da órbita: (amplitude, Hz, fase). Fica em +-13%: a média de 0,5 s quase não sente
TREMOR = ((0.06, 7.3, 0.0), (0.04, 11.9, 1.3), (0.03, 17.1, 2.1))

# explosão
CLARAO_FORCA = (0.3, 0.6, 0.85, 1.0)
COR_DO_CLARAO = np.array((0.35, 0.6, 1.0))
LINHAS = {"n": 120, "semente": 5, "largura_rad": (0.0025, 0.010), "inicio": (0.10, 0.30), "rampa": 0.25}
CONTORNO_1080 = 2.5  # px de cada lado da borda da silhueta, a 1080p
RESCALDO_FORCA = 0.6
VERSAO_DA_EXPLOSAO = 3  # muda quando a base ou a máscara mudam: o cache em explosao/ é refeito
# chão da cela no P1: região medida a cada 0,5 s e nos tempos do critério da névoa
QUADROS_DO_CHAO = (60, 180, 354)


def argumentos():
    resto = sys.argv[sys.argv.index("--") + 1:]
    opcoes = {"escala": 100, "amostras": 64, "quadros": None, "de": 0, "ate": N_QUADROS - 1, "passo": 1,
              "pular": False, "so_grafico": False, "mp4": None}
    com_valor = {"--escala": ("escala", int), "--amostras": ("amostras", int), "--de": ("de", int),
                 "--ate": ("ate", int), "--passo": ("passo", int), "--mp4": ("mp4", str),
                 "--quadros": ("quadros", lambda s: [int(x) for x in s.split(",")])}
    sem_valor = {"--pular-existentes": "pular", "--so-grafico": "so_grafico"}
    posicionais = []
    i = 0
    while i < len(resto):
        if resto[i] in com_valor:
            chave, tipo = com_valor[resto[i]]
            opcoes[chave] = tipo(resto[i + 1])
            i += 2
        elif resto[i] in sem_valor:
            opcoes[sem_valor[resto[i]]] = True
            i += 1
        else:
            posicionais.append(resto[i])
            i += 1
    return posicionais[0], posicionais[1], opcoes


# ================================================================ curvas (funções puras de t)
def progresso(t, inicio, fim):
    return min(1.0, max(0.0, (t - inicio) / (fim - inicio)))


def seno_entra_sai(u):
    return 0.5 - 0.5 * math.cos(math.pi * u)


def fase(t):
    i = round(t * FPS)
    for nome, a, b in PLANOS:
        if a <= i <= b:
            return nome
    if CLARAO[0] <= i <= CLARAO[1]:
        return "clarao"
    for nome, a, b in IMPACTOS:
        if a <= i <= b:
            return "impacto-" + nome
    if RESCALDO[0] <= i <= RESCALDO[1]:
        return "rescaldo"
    return "preto"


def p_brasa(t):
    """Brasa respirando: 3 pulsos que quase apagam e voltam mais fortes; depois do nascimento da chama, assenta em 1."""
    if t < BRASA_INICIO - 1e-9:
        return 0.0
    if t < CHAMA_NASCE - 1e-9:
        u = (t - BRASA_INICIO) / BRASA_PULSO_S
        envelope = BRASA_ENVELOPE[0] + (BRASA_ENVELOPE[1] - BRASA_ENVELOPE[0]) * progresso(t, BRASA_INICIO, CHAMA_NASCE)
        vale = BRASA_VALE * seno_entra_sai(progresso(t, BRASA_INICIO, BRASA_INICIO + BRASA_ENTRADA_S))
        return envelope * (vale + (1.0 - vale) * math.sin(math.pi * u) ** 2)
    fim = BRASA_ENVELOPE[1] * BRASA_VALE
    return fim + (1.0 - fim) * seno_entra_sai(progresso(t, CHAMA_NASCE, CHAMA_NASCE + BRASA_ASSENTA_S))


def p_chama(t):
    if t < CHAMA_NASCE - 1e-9:
        return 0.0
    return CHAMA_FAISCA + (1.0 - CHAMA_FAISCA) * progresso(t, CHAMA_NASCE, FIM_DO_P5) ** CHAMA_EXPOENTE


def p_aura(t):
    return progresso(t, *AURA) ** AURA_EXPOENTE


def tremor(t):
    return 1.0 + sum(a * math.sin(2.0 * math.pi * f * t + fi) for a, f, fi in TREMOR)


def camera_em(t):
    """Plano e metros já andados no dolly. Na explosão a câmera fica onde o P5 terminou."""
    nome = fase(t)
    if nome not in {p[0] for p in PLANOS}:
        return "P5", c1.CAMERAS["P5"]["dolly"]
    _n, a, b = next(p for p in PLANOS if p[0] == nome)
    u = progresso(t, a / FPS, (b + 1) / FPS)
    return nome, u * c1.CAMERAS[nome]["dolly"]


def estado(t):
    plano, avanco = camera_em(t)
    nucleo = seno_entra_sai(progresso(t, CHAMA_NASCE, CHAMA_NASCE + NUCLEO_ENTRA_S))
    return {"fase": fase(t), "plano": plano, "avanco": avanco, "chama": p_chama(t), "brasa": p_brasa(t),
            "aura": p_aura(t), "tempo": t, "tremor": tremor(t), "nucleo": nucleo,
            "raio_luz": RAIO_DA_LUZ[0] + (RAIO_DA_LUZ[1] - RAIO_DA_LUZ[0]) * nucleo}


def extremos_da_brasa():
    """Quadro do pico e do vale seguinte de cada pulso, achados na própria curva."""
    lista = []
    for k in range(BRASA_PULSOS):
        a = round((BRASA_INICIO + k * BRASA_PULSO_S) * FPS)
        b = round((BRASA_INICIO + (k + 1) * BRASA_PULSO_S) * FPS)
        pico = max(range(a, b), key=lambda i: p_brasa(i / FPS))
        vale = min(range(pico, b + 1), key=lambda i: p_brasa(i / FPS))
        lista.append((pico, vale))
    return lista


def eventos():
    """Tempos exatos para o som (quadro / 60)."""
    lista = [{"t": 0.0, "quadro": 0, "evento": "inicio P1 (nevoa azul fraca ja no chao)"}]
    for nome, a, _b in PLANOS[1:]:
        lista.append({"t": round(a / FPS, 4), "quadro": a, "evento": f"corte para {nome}"})
    lista.append({"t": BRASA_INICIO, "quadro": round(BRASA_INICIO * FPS), "evento": "brasa comeca"})
    for k, (pico, vale) in enumerate(extremos_da_brasa(), start=1):
        lista.append({"t": round(pico / FPS, 4), "quadro": pico, "evento": f"brasa pulso {k} (pico {p_brasa(pico / FPS):.2f})"})
        lista.append({"t": round(vale / FPS, 4), "quadro": vale, "evento": f"brasa vale {k} ({p_brasa(vale / FPS):.2f})"})
    lista.append({"t": round(CHAMA_NASCE, 4), "quadro": round(CHAMA_NASCE * FPS), "evento": "chama nasce"})
    lista.append({"t": round(CLARAO[0] / FPS, 4), "quadro": CLARAO[0], "evento": "explosao: clarao azul"})
    for nome, a, _b in IMPACTOS:
        lista.append({"t": round(a / FPS, 4), "quadro": a, "evento": f"impacto {nome}"})
    lista.append({"t": round(RESCALDO[0] / FPS, 4), "quadro": RESCALDO[0], "evento": "olhos apagando"})
    lista.append({"t": round(PRETO / FPS, 4), "quadro": PRETO, "evento": "preto"})
    lista.append({"t": DURACAO, "quadro": N_QUADROS, "evento": "fim"})
    return sorted(lista, key=lambda e: (e["t"], e["quadro"]))


# ================================================================ cena
def aplicar(t, c):
    e = estado(t)
    c1.posicionar_camera(c["cena"], c["camera"], e["plano"], c["olhos"]["meio"], e["avanco"])
    c1.aplicar_quadro(e, c)
    return e


def caixa_normalizada(cena, camera, objetos):
    xs, ys = [], []
    for objeto in objetos:
        for canto in objeto.bound_box:
            p = world_to_camera_view(cena, camera, objeto.matrix_world @ Vector(canto))
            xs.append(p.x)
            ys.append(p.y)
    return [round(min(xs), 5), round(min(ys), 5), round(max(xs), 5), round(max(ys), 5)]


def emissoes(p):
    """Força de emissão por metro de espessura (a fórmula dos materiais): chama e brilho do elmo."""
    chama = p ** 0.6 * c1.FORCA_CHAMA * c1.ESPESSURA_TIPICA if p > 0 else 0.0
    return round(chama, 5), round(chama * c1.FRACAO_ELMO, 5)


def ler_cena(i, t, e, c, com_regioes):
    cena, camera, olhos = c["cena"], c["camera"], c["olhos"]
    local = camera.matrix_world.translation
    chama, elmo = emissoes(olhos["chama"].default_value)
    item = {
        "i": i, "t": round(t, 4), "fase": e["fase"], "plano": e["plano"],
        "camera": [round(v, 5) for v in local],
        "dist_camera_elmo": round((local - c["centro_do_elmo"]).length, 5),
        "dist_camera_olhos": round((local - olhos["meio"]).length, 5),
        "p_chama": round(olhos["chama"].default_value, 5),
        "p_aura": round(c["nevoa_aura"].default_value, 5),
        "p_brasa": round(e["brasa"], 5),
        "nucleo": round(olhos["nucleo"].default_value, 5),
        "p_tempo": round(olhos["tempo"].default_value, 4),
        "emissao_chama": chama, "emissao_elmo": elmo,
        "elmo_sobre_chama": round(elmo / chama, 4) if chama else 0.0,
        "luz_olho_w": round(olhos["luzes"][0].data.energy, 5),
        "chama_visivel": not olhos["dominios"][0].hide_render,
        "caixa_dos_olhos": caixa_normalizada(cena, camera, [*olhos["dominios"], *olhos["orbitas"]]),
    }
    if com_regioes and e["fase"].startswith("P"):
        # por raio: a órbita mede o olho apagado e a brasa; o domínio da chama mede o azul (cena.py regiao_do_olho)
        if t < CHAMA_NASCE + 0.05:
            item["orbitas_px"] = [c1.regiao_do_olho(cena, camera, o) for o in olhos["orbitas"]]
        if t >= BRASA_INICIO - 0.5:
            item["chama_px"] = [c1.regiao_do_olho(cena, camera, d) for d in olhos["dominios"]]
        if e["fase"] == "P1" and (i % 30 == 0 or i in QUADROS_DO_CHAO):
            item["chao_px"] = [regiao_do_chao(cena, camera)]
    return item


def regiao_do_chao(cena, camera):
    """Pixels cujo raio, atravessando névoa, ar e poeira, bate primeiro no chão DENTRO da cela (atrás da grade)."""
    def no_chao_da_cela(objeto, ponto):
        return objeto.name == "chao" and ponto.y > c1.Y_GRADE + 0.02

    return c1.regiao_do_olho(cena, camera, bpy.data.objects["nevoa"], aceita=no_chao_da_cela)


def avaliar_todos(c):
    registro = []
    for i in range(N_QUADROS):
        t = i / FPS
        e = aplicar(t, c)
        registro.append(ler_cena(i, t, e, c, i % PASSO_DO_GRAFICO == 0))
    return registro


# ================================================================ imagem (ffmpeg <-> numpy, de cima para baixo)
def tamanho_do_render(cena):
    return (cena.render.resolution_x * cena.render.resolution_percentage // 100,
            cena.render.resolution_y * cena.render.resolution_percentage // 100)


def ler_png(caminho, largura, altura, canais=3):
    formato = "rgb24" if canais == 3 else "rgba"
    dados = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", caminho, "-f", "rawvideo", "-pix_fmt", formato, "-"],
                           check=True, capture_output=True).stdout
    return np.frombuffer(dados, np.uint8).reshape(altura, largura, canais).astype(np.float32) / 255.0


def gravar_png(caminho, rgb):
    altura, largura, _ = rgb.shape
    dados = (np.clip(rgb, 0.0, 1.0) * 255.0 + 0.5).astype(np.uint8).tobytes()
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{largura}x{altura}",
                    "-i", "-", "-frames:v", "1", caminho], input=dados, check=True)


def luma(rgb):
    return rgb[..., 0] * 0.2126 + rgb[..., 1] * 0.7152 + rgb[..., 2] * 0.0722


def dilatar(mascara, vezes):
    for _ in range(vezes):
        p = np.pad(mascara, 1)
        mascara = p[1:-1, 1:-1] | p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:]
    return mascara


def erodir(mascara, vezes):
    return ~dilatar(~mascara, vezes)


def linhas_de_velocidade(altura, largura, centro):
    """Cunhas radiais finas que nascem a uma distância do centro e alargam para fora (traço de mangá)."""
    aleatorio = np.random.default_rng(LINHAS["semente"])
    ys, xs = np.mgrid[0:altura, 0:largura]
    dx, dy = xs + 0.5 - centro[0], ys + 0.5 - centro[1]
    raio, angulo = np.hypot(dx, dy), np.arctan2(dy, dx)
    linhas = np.zeros((altura, largura), dtype=bool)
    for _ in range(LINHAS["n"]):
        theta = aleatorio.uniform(-math.pi, math.pi)
        largura_rad = aleatorio.uniform(*LINHAS["largura_rad"])
        inicio = altura * aleatorio.uniform(*LINHAS["inicio"])
        desvio = np.abs((angulo - theta + math.pi) % (2.0 * math.pi) - math.pi)
        linhas |= desvio < largura_rad * np.clip((raio - inicio) / (LINHAS["rampa"] * altura), 0.0, 1.0)
    return linhas


# ================================================================ explosão
def renderizar_para(cena, caminho):
    cena.render.filepath = caminho
    inicio = time.time()
    bpy.ops.render.render(write_still=True)
    return time.time() - inicio


def renderizar_mascara(c, caminho):
    """Alfa de um render só com as malhas da armadura: a máscara de objeto, com borda anti-serrilhada."""
    cena = c["cena"]
    corpo = {o.name for o in c["corpo"]}
    guardado = {o.name: o.hide_render for o in bpy.data.objects}
    for objeto in bpy.data.objects:
        if objeto.type == "MESH" and objeto.name not in corpo:
            objeto.hide_render = True
    grupo = cena.compositing_node_group
    cena.compositing_node_group = None
    cena.render.film_transparent = True
    cena.render.image_settings.color_mode = "RGBA"
    # sem desfoque: o traço de mangá quer a borda seca (com f/11 a 0,4 m a silhueta saía borrada)
    dof = c["camera"].data.dof.use_dof
    c["camera"].data.dof.use_dof = False
    try:
        renderizar_para(cena, caminho)
    finally:
        c["camera"].data.dof.use_dof = dof
        cena.render.image_settings.color_mode = "RGB"
        cena.render.film_transparent = False
        cena.compositing_node_group = grupo
        for objeto in bpy.data.objects:
            objeto.hide_render = guardado[objeto.name]


def preparar_explosao(c, pasta):
    """Base (19,2 s, sem clarão), máscara da armadura e máscara dos olhos na câmera da explosão. Cacheado em explosao/."""
    if "explosao" in c:
        return c["explosao"]
    cena = c["cena"]
    largura, altura = tamanho_do_render(cena)
    dir_ = os.path.join(pasta, "explosao")
    os.makedirs(dir_, exist_ok=True)
    info_caminho = os.path.join(dir_, "info.json")
    base, mascara = os.path.join(dir_, "base.png"), os.path.join(dir_, "mascara.png")
    info = None
    if os.path.exists(info_caminho):
        with open(info_caminho, encoding="utf-8") as arquivo:
            info = json.load(arquivo)
    if not (info and info["resolucao"] == [largura, altura] and info.get("versao") == VERSAO_DA_EXPLOSAO and os.path.exists(base) and os.path.exists(mascara)):
        aplicar(FIM_DO_P5, c)
        renderizar_para(cena, base)
        renderizar_mascara(c, mascara)
    aplicar(FIM_DO_P5, c)
    p = world_to_camera_view(cena, c["camera"], c["olhos"]["meio"])
    centro = (p.x * largura, (1.0 - p.y) * altura)
    with open(info_caminho, "w", encoding="utf-8") as arquivo:
        json.dump({"versao": VERSAO_DA_EXPLOSAO, "resolucao": [largura, altura], "centro_dos_olhos_px": centro, "t_da_base": FIM_DO_P5}, arquivo)
    rgb = ler_png(base, largura, altura)
    alfa = ler_png(mascara, largura, altura, canais=4)[..., 3]
    ys, xs = np.mgrid[0:altura, 0:largura]
    perto = np.hypot(xs + 0.5 - centro[0], ys + 0.5 - centro[1]) < 0.45 * altura
    azul = (rgb[..., 2] > 1.5 * rgb[..., 0]) & perto
    y = luma(rgb)
    c["explosao"] = {
        "base": rgb, "alfa": alfa, "centro": centro, "largura": largura, "altura": altura,
        "olhos": azul & (y > 0.35),
        # só o miolo da chama: com o limiar em 0,05 a brasa trazia o rosto azulado inteiro (C2, teste)
        "brilho_dos_olhos": np.where(azul, np.clip((y - 0.3) / 0.4, 0.0, 1.0), 0.0)[..., None],
    }
    return c["explosao"]


def clarao(rgb, x, k):
    """Tela (screen) com azul, mais forte em volta dos olhos."""
    altura, largura, _ = rgb.shape
    ys, xs = np.mgrid[0:altura, 0:largura]
    raio = np.hypot(xs + 0.5 - x["centro"][0], ys + 0.5 - x["centro"][1])
    peso = (k * (0.55 + 0.45 * np.exp(-(raio / (0.35 * altura)) ** 2)))[..., None]
    return 1.0 - (1.0 - rgb) * (1.0 - peso * COR_DO_CLARAO)


def impacto(nome, x):
    alfa, altura, largura = x["alfa"], x["altura"], x["largura"]
    if nome == "branco":
        return np.repeat((1.0 - alfa)[..., None], 3, axis=2)
    silhueta = alfa > 0.5
    linhas = linhas_de_velocidade(altura, largura, x["centro"]) & ~dilatar(silhueta, 2)
    if nome == "negativo":
        k = max(1, round(CONTORNO_1080 * altura / 1080.0))
        branco = (dilatar(silhueta, k) & ~erodir(silhueta, k)) | linhas | x["olhos"]
        return np.repeat(branco.astype(np.float32)[..., None], 3, axis=2)
    preto = silhueta | linhas
    preto &= ~x["olhos"]
    return np.repeat((~preto).astype(np.float32)[..., None], 3, axis=2)


def quadro_da_explosao(c, pasta, i, caminho, tempos):
    x = preparar_explosao(c, pasta)
    nome = fase(i / FPS)
    if nome == "clarao":
        cru = os.path.join(pasta, "explosao", f"cru-{i:04d}.png")
        aplicar(i / FPS, c)
        tempos[str(i)] = round(renderizar_para(c["cena"], cru), 2)
        gravar_png(caminho, clarao(ler_png(cru, x["largura"], x["altura"]), x, CLARAO_FORCA[i - CLARAO[0]]))
    elif nome.startswith("impacto-"):
        pronto = os.path.join(pasta, "explosao", f"{nome}.png")
        if f"feito-{nome}" not in x:
            gravar_png(pronto, impacto(nome.split("-", 1)[1], x))
            x[f"feito-{nome}"] = True
        shutil.copyfile(pronto, caminho)
    else:  # rescaldo
        u = (i - RESCALDO[0]) / (RESCALDO[1] - RESCALDO[0] + 1)
        gravar_png(caminho, x["base"] * x["brilho_dos_olhos"] * RESCALDO_FORCA * (1.0 - u) ** 2)


# ================================================================ render
def gravar_preto(cena, caminho):
    largura, altura = tamanho_do_render(cena)
    imagem = bpy.data.images.new("preto", largura, altura, alpha=False)
    imagem.save_render(caminho, scene=cena)
    bpy.data.images.remove(imagem)


def gravar_tempos(caminho, cena, tempos, total):
    valores = sorted(tempos.values())
    with open(caminho, "w", encoding="utf-8") as arquivo:
        json.dump({
            "resolucao": list(tamanho_do_render(cena)), "amostras": cena.eevee.taa_render_samples,
            "quadros_renderizados": len(valores),
            "media_s": round(sum(valores) / len(valores), 2) if valores else None,
            "max_s": max(valores) if valores else None,
            "parede_desta_execucao_s": round(total, 1), "segundos_por_quadro": tempos,
        }, arquivo, ensure_ascii=False, indent=1)


def renderizar(c, pasta, indices, pular):
    cena = c["cena"]
    caminho_tempos = os.path.join(pasta, "render.json")
    tempos = {}
    if os.path.exists(caminho_tempos):
        with open(caminho_tempos, encoding="utf-8") as arquivo:
            tempos = json.load(arquivo).get("segundos_por_quadro", {})
    preto = os.path.join(pasta, "preto.png")
    gravar_preto(cena, preto)
    inicio_total = time.time()
    for n, i in enumerate(indices):
        caminho = os.path.join(pasta, "quadros", f"{i:04d}.png")
        if pular and os.path.exists(caminho):
            continue
        t = i / FPS
        nome = fase(t)
        if nome == "preto":
            shutil.copyfile(preto, caminho)
            continue
        if nome.startswith("P"):
            aplicar(t, c)
            tempos[str(i)] = round(renderizar_para(cena, caminho), 2)
        else:
            quadro_da_explosao(c, pasta, i, caminho, tempos)
        print(f"QUADRO {i:04d} t={t:.3f}s {nome} {tempos.get(str(i), 0.0):.2f}s", flush=True)
        if n % 20 == 0:
            gravar_tempos(caminho_tempos, cena, tempos, time.time() - inicio_total)
    gravar_tempos(caminho_tempos, cena, tempos, time.time() - inicio_total)


def montar_mp4(pasta, nome, passo):
    """H.264 yuv420p BT.709. Com passo > 1 os PNG existentes entram por lista (concat) com duração passo/60 cada."""
    saida = ["-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p", "-c:v", "libx264", "-preset", "slow",
             "-crf", "14", "-r", f"{FPS}/{passo}", "-frames:v", str(N_QUADROS // passo), "-colorspace", "bt709", "-color_primaries", "bt709",
             "-color_trc", "bt709", "-color_range", "tv", "-movflags", "+faststart", os.path.join(pasta, nome)]
    if passo == 1:
        entrada = ["-framerate", str(FPS), "-i", os.path.join(pasta, "quadros", "%04d.png")]
    else:
        lista = os.path.join(pasta, "lista.txt")
        with open(lista, "w", encoding="utf-8") as arquivo:
            arquivo.writelines(f"file 'quadros/{i:04d}.png'\nduration {passo / FPS:.6f}\n" for i in range(0, N_QUADROS, passo))
            arquivo.write(f"file 'quadros/{(N_QUADROS - passo) // passo * passo:04d}.png'\n")
        entrada = ["-f", "concat", "-safe", "0", "-i", lista]
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", *entrada, *saida], check=True, cwd=pasta)


def main():
    modelo, pasta, opcoes = argumentos()
    os.makedirs(os.path.join(pasta, "quadros"), exist_ok=True)
    c = c1.montar_cena(modelo, opcoes)
    cena = c["cena"]
    cena.render.fps = FPS
    cena.render.fps_base = 1.0
    largura, altura = tamanho_do_render(cena)
    fps_saida = FPS // opcoes["passo"]
    nome_mp4 = opcoes["mp4"] or f"armadura-cela-{altura}p{fps_saida}.mp4"

    inicio = time.time()
    registro = avaliar_todos(c)
    print(f"AVALIACAO {len(registro)} quadros em {time.time() - inicio:.1f}s", flush=True)
    cabecalho = {
        "fps": FPS, "n_quadros": N_QUADROS, "duracao_s": DURACAO, "mp4": nome_mp4, "passo": opcoes["passo"],
        "resolucao": [largura, altura], "amostras": opcoes["amostras"],
        "linha_do_tempo": {"planos": PLANOS, "clarao": CLARAO, "impactos": IMPACTOS, "rescaldo": RESCALDO,
                           "preto": PRETO, "brasa_inicio_s": BRASA_INICIO, "brasa_pulsos": extremos_da_brasa(),
                           "chama_nasce_s": CHAMA_NASCE, "chama_cheia_s": FIM_DO_P5, "aura_s": AURA},
        "eventos": eventos(), "cena": c["registro"],
    }
    with open(os.path.join(pasta, "quadros.json"), "w", encoding="utf-8") as arquivo:
        json.dump({**cabecalho, "quadros": registro}, arquivo, ensure_ascii=False)
    with open(os.path.join(pasta, "grafico.json"), "w", encoding="utf-8") as arquivo:
        sem = ("orbitas_px", "chama_px", "chao_px", "caixa_dos_olhos")
        amostras = [{k: v for k, v in q.items() if k not in sem} for q in registro[::PASSO_DO_GRAFICO]]
        json.dump({**{k: v for k, v in cabecalho.items() if k != "cena"}, "passo_s": PASSO_DO_GRAFICO / FPS,
                   "amostras": amostras}, arquivo, ensure_ascii=False, indent=1)
    if opcoes["so_grafico"]:
        return

    indices = opcoes["quadros"] or list(range(opcoes["de"], opcoes["ate"] + 1, opcoes["passo"]))
    renderizar(c, pasta, indices, opcoes["pular"])
    faltam = [i for i in range(0, N_QUADROS, opcoes["passo"])
              if not os.path.exists(os.path.join(pasta, "quadros", f"{i:04d}.png"))]
    if faltam:
        print(f"MP4 nao montado: faltam {len(faltam)} quadros (o primeiro e {faltam[0]})", flush=True)
        return
    montar_mp4(pasta, nome_mp4, opcoes["passo"])
    print(f"MP4 {os.path.join(pasta, nome_mp4)}", flush=True)


if __name__ == "__main__":
    main()
