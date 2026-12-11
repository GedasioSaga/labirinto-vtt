"""B2: anima a cutscene do cavaleiro (9,5 s a 60 fps = 570 quadros), renderiza os PNG e monta o MP4 sem som.

Uso (sem janela):
    blender --background --factory-startup --python animar.py -- <modelo.glb> <pasta-de-saida>
        [--escala 100] [--amostras 64] [--quadros 486,500] [--de 0] [--ate 569]
        [--pular-existentes] [--so-grafico] [--mp4 nome.mp4] [--penacho]

A cena é a da B1 (cena.py, visual aprovado em 17/11): material, luzes, aura, olho e bloom não mudam aqui. Este
script só põe tempo nela. Cada parâmetro é função pura de t (segundos); o quadro i (0 a 569) mostra t = i / 60.

Linha do tempo:
  0 a 3,5 s     dolly de costas, da câmera "aberta" (corpo até a cintura) à "fechada" (nuca, ombro e elmo), com
                curva de seno que entra e sai devagar; depois só respiração (poucos mm, entra ao longo de 1 s)
  3,5 a 7,5 s   cabeça gira de 0 a 75 graus (quíntica: monotônica, sem passar do alvo), inclinação até 8 graus
  4 a 8,2 s     p_aura de 0 a 1 (potência 0,9, que casa com os pares aprovados na B1: 30 graus/0,4, 60/0,6,
                75/0,85), com luz_aura e recorte_vermelho
  7,97 s        o olho acende em 0,1 s (sai rápido e assenta)
  8,2 s         a aura estoura em 0,1 s; o ruído da chama passa a subir mais rápido
  9,0 s         corte seco: os quadros de 9,0 a 9,5 s são preto puro e não passam pelo render

Grava na pasta:
  - quadros/NNNN.png (0000 a 0569);
  - quadros.json: o estado de cada quadro lido da cena avaliada (giro do osso, câmera, parâmetros da aura e do olho,
    pontos visíveis do olho e caixa da aura em coordenadas normalizadas da câmera), que o medir.py usa;
  - grafico.json: os mesmos dados a cada 0,1 s (quadro múltiplo de 6), sem renderizar;
  - render.json: segundos de render de cada quadro;
  - <mp4> (padrão cavaleiro-<altura>p60.mp4): H.264 yuv420p BT.709, montado pelo ffmpeg quando os 570 PNG existem.

--so-grafico grava só quadros.json e grafico.json (sem render, ~20 s). --pular-existentes retoma um render cortado.
"""
import json
import math
import os
import shutil
import subprocess
import sys
import time

import bpy
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cena as b1

# ---------------------------------------------------------------- tempo
FPS = 60
DURACAO = 9.5
N_QUADROS = round(FPS * DURACAO)
PASSO_DO_GRAFICO = 6  # quadros: 0,1 s

DOLLY = (0.0, 3.5)
GIRO = (3.5, 7.5)
GIRO_FINAL = 75.0
AURA = (4.0, 8.2)
AURA_EXPOENTE = 0.9
OLHO = (7.97, 8.07)
ESTOURO = (8.2, 8.3)
# depois do estouro o ruído anda (1 + ACELERACAO) segundos por segundo: as línguas de fogo sobem mais rápido
ACELERACAO_NO_ESTOURO = 0.8
CORTE = 9.0

# respiração da câmera depois do dolly: (amplitude em metros, período em s, fase em rad, eixo da câmera).
# A 1,3 m com lente de 50 mm, 1 mm vale ~2 px em 1080p: 3-4 mm é um balanço que se sente e não se vê como movimento.
RESPIRO = ((0.003, 4.7, 0.6, "x"), (0.004, 3.6, 0.0, "z"))
RESPIRO_ENTRADA = (3.5, 4.5)
RESPIRO_NO_ALVO = 0.4  # o alvo anda 40% do que a câmera anda: sobra uma rotação mínima, como câmera na mão

# pontos do olho testados por raio (coordenadas locais da esfera achatada do olho)
U_DO_OLHO = tuple(-0.85 + 0.2125 * k for k in range(9))
W_DO_OLHO = (-0.45, 0.0, 0.45)


def argumentos():
    resto = sys.argv[sys.argv.index("--") + 1:]
    opcoes = {"escala": 100, "amostras": 64, "quadros": None, "de": 0, "ate": N_QUADROS - 1,
              "pular": False, "so_grafico": False, "mp4": None, "penacho": False}
    com_valor = {"--escala": ("escala", int), "--amostras": ("amostras", int), "--de": ("de", int),
                 "--ate": ("ate", int), "--mp4": ("mp4", str),
                 "--quadros": ("quadros", lambda s: [int(x) for x in s.split(",")])}
    sem_valor = {"--pular-existentes": "pular", "--so-grafico": "so_grafico", "--penacho": "penacho"}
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


def quintica(u):
    """smootherstep: velocidade e aceleração zero nas pontas, nunca passa de 1."""
    return u * u * u * (u * (6.0 * u - 15.0) + 10.0)


def sai_cubica(u):
    return 1.0 - (1.0 - u) ** 3


def integral_sai_cubica(u):
    return u - (1.0 - (1.0 - u) ** 4) / 4.0


def estado(t):
    u_estouro = progresso(t, *ESTOURO)
    tempo_extra = (ESTOURO[1] - ESTOURO[0]) * integral_sai_cubica(u_estouro) + max(0.0, t - ESTOURO[1])
    return {
        "giro": GIRO_FINAL * quintica(progresso(t, *GIRO)),
        "aura": progresso(t, *AURA) ** AURA_EXPOENTE,
        "estouro": sai_cubica(u_estouro),
        "olho": sai_cubica(progresso(t, *OLHO)),
        "tempo": t + ACELERACAO_NO_ESTOURO * tempo_extra,
        "corte": t >= CORTE - 1e-9,
    }


def camera_em(t):
    u = seno_entra_sai(progresso(t, *DOLLY))
    aberta, fechada = b1.CAMERAS["aberta"], b1.CAMERAS["fechada"]
    p = {k: aberta[k] + (fechada[k] - aberta[k]) * u for k in ("azimute", "elevacao", "distancia", "desvio")}
    p["alvo"] = Vector(aberta["alvo"]).lerp(Vector(fechada["alvo"]), u)
    entrada = seno_entra_sai(progresso(t, *RESPIRO_ENTRADA))
    p["respiro"] = {eixo: entrada * amp * math.sin(2.0 * math.pi * t / periodo + fase) for amp, periodo, fase, eixo in RESPIRO}
    return p


# ================================================================ cena
def posicionar_camera(camera, p):
    az = math.radians(p["azimute"])
    el = math.radians(p["elevacao"])
    base = p["alvo"] + p["distancia"] * Vector((math.sin(az) * math.cos(el), math.cos(az) * math.cos(el), math.sin(el)))
    frente = (p["alvo"] - base).normalized()
    direita = frente.cross(Vector((0, 0, 1))).normalized()
    cima = direita.cross(frente)
    desloc = direita * p["respiro"]["x"] + cima * p["respiro"]["z"]
    camera.location = base + desloc
    b1.apontar(camera, p["alvo"] - direita * p["desvio"] + desloc * RESPIRO_NO_ALVO)


def montar_cena(modelo, opcoes):
    """Mesma montagem do main() do cena.py, com a luz de frente criada uma vez e levada junto da câmera."""
    armadura = b1.limpar_e_importar(modelo, opcoes["penacho"])
    cena = bpy.context.scene
    malhas = [o for o in bpy.data.objects if o.type == "MESH"]
    minimo, maximo = b1.caixa_do_elmo(malhas)
    centro = (minimo + maximo) / 2.0
    b1.mundo_preto(cena)
    b1.escurecer_materiais()
    b1.configurar_render(cena, opcoes["escala"], opcoes["amostras"])
    camera = b1.criar_camera(cena)
    frestas = b1.achar_frestas(centro)
    pose_inicial = b1.guardar_pose(armadura)
    olhos, emissao_olho, luz_olho = b1.criar_olhos(frestas, armadura)
    aura = b1.criar_aura(centro, armadura)
    alvo_recorte = centro + Vector((0.0, 0.0, -0.12))
    for r in b1.RECORTES:
        b1.luz(r["nome"], "AREA", r["watts"], (0.85, 0.9, 1.0),
               b1.no_azimute(alvo_recorte, r["azimute"], r["elevacao"], r["distancia"]),
               alvo=alvo_recorte, tamanho=b1.TAMANHO_DO_RECORTE)
    frente = b1.luz("frente", "AREA", b1.FRENTE_W, (1, 1, 1), camera.location.copy(), alvo=centro, tamanho=1.0, sombra=False)
    cena.render.fps = FPS
    cena.render.fps_base = 1.0
    cena.frame_start = 1
    cena.frame_end = N_QUADROS
    b1.restaurar_pose(armadura, pose_inicial)
    cabeca_0 = (armadura.matrix_world @ armadura.pose.bones[b1.OSSO_CABECA].matrix).copy()
    return {
        "armadura": armadura, "camera": camera, "frente": frente, "pose_inicial": pose_inicial, "olhos": olhos,
        "emissao_olho": emissao_olho, "luz_olho": luz_olho, "aura": aura, "centro": centro.copy(),
        "cabeca_0": cabeca_0, "cabeca_0_inv": cabeca_0.inverted(), "frestas": frestas,
    }


def aplicar(t, c):
    e = estado(t)
    posicionar_camera(c["camera"], camera_em(t))
    quadro = {k: e[k] for k in ("giro", "aura", "olho", "estouro", "tempo")}
    b1.aplicar_quadro(quadro, c["armadura"], c["pose_inicial"], c["olhos"], c["emissao_olho"], c["luz_olho"], c["aura"], c["camera"])
    c["frente"].location = c["camera"].location.copy()
    b1.apontar(c["frente"], c["centro"])
    bpy.context.view_layer.update()
    return e


# ================================================================ leitura da cena avaliada
def raio_chega(cena, camada, origem, ponto, nome):
    """O raio da câmera até o ponto bate primeiro no objeto `nome`? A caixa do volume da aura é atravessada."""
    origem = origem.copy()
    for _ in range(6):
        rumo = ponto - origem
        bateu, onde, _n, _i, atingido, _m = cena.ray_cast(camada, origem, rumo.normalized(), distance=rumo.length + 0.01)
        if bateu and atingido.name == "aura":
            origem = onde + rumo.normalized() * 1e-4
            continue
        return bool(bateu and atingido.name == nome)
    return False


def pontos_do_olho(cena, camera, objeto, camada):
    visiveis, todos = [], []
    origem = camera.matrix_world.translation
    for u in U_DO_OLHO:
        for w in W_DO_OLHO:
            if u * u + w * w > 0.95:
                continue
            ponto = objeto.matrix_world @ Vector((u, 0.0, w))
            p = world_to_camera_view(cena, camera, ponto)
            xy = [round(p.x, 5), round(p.y, 5)]
            todos.append(xy)
            if p.z > 0 and raio_chega(cena, camada, origem, ponto, objeto.name):
                visiveis.append(xy)
    return visiveis, todos


def pixels_do_olho(cena, camera, objeto, camada):
    """Pixels (x, linha de cima para baixo) cujo raio central bate primeiro no olho: a máscara exata do olho, como um
    passe de ID de objeto. Os discos em volta dos pontos pegavam o friso do visor ao lado da fresta (B2, 17/11)."""
    largura = cena.render.resolution_x * cena.render.resolution_percentage // 100
    altura = cena.render.resolution_y * cena.render.resolution_percentage // 100
    us, vs = [], []
    for canto in objeto.bound_box:
        p = world_to_camera_view(cena, camera, objeto.matrix_world @ Vector(canto))
        if p.z <= 0:
            return []
        us.append(p.x)
        vs.append(p.y)
    x0, x1 = max(0, int(min(us) * largura) - 1), min(largura - 1, int(max(us) * largura) + 1)
    y0, y1 = max(0, int(min(vs) * altura) - 1), min(altura - 1, int(max(vs) * altura) + 1)
    moldura = camera.data.view_frame(scene=cena)
    xmin, xmax = min(v.x for v in moldura), max(v.x for v in moldura)
    ymin, ymax = min(v.y for v in moldura), max(v.y for v in moldura)
    rotacao = camera.matrix_world.to_3x3().normalized()
    origem = camera.matrix_world.translation
    achados = []
    for py in range(y0, y1 + 1):
        for px in range(x0, x1 + 1):
            local = Vector((xmin + (px + 0.5) / largura * (xmax - xmin), ymin + (py + 0.5) / altura * (ymax - ymin), moldura[0].z))
            rumo = (rotacao @ local).normalized()
            if raio_chega(cena, camada, origem, origem + rumo * 5.0, objeto.name):
                achados.append([px, altura - 1 - py])
    return achados


def caixa_normalizada(cena, camera, objeto):
    xs, ys = [], []
    for canto in objeto.bound_box:
        p = world_to_camera_view(cena, camera, objeto.matrix_world @ Vector(canto))
        xs.append(p.x)
        ys.append(p.y)
    return [round(min(xs), 5), round(min(ys), 5), round(max(xs), 5), round(max(ys), 5)]


def ler_cena(i, t, e, c):
    """Tudo lido de volta da cena depois de aplicar: osso posado, câmera, nós do material e energia das luzes."""
    cena = bpy.context.scene
    armadura = c["armadura"]
    cabeca = armadura.matrix_world @ armadura.pose.bones[b1.OSSO_CABECA].matrix
    delta = cabeca.to_3x3().normalized() @ c["cabeca_0"].to_3x3().normalized().inverted()
    olhar = delta @ Vector((0.0, -1.0, 0.0))  # ele olha para -Y em repouso
    elmo = cabeca @ c["cabeca_0_inv"] @ c["centro"]
    camera_em_mundo = c["camera"].matrix_world.translation
    aura = c["aura"]
    item = {
        "i": i, "t": round(t, 4),
        "giro_medido": round(math.degrees(math.atan2(olhar.x, -olhar.y)), 4),
        "inclinacao_medida": round(math.degrees(math.asin(max(-1.0, min(1.0, -olhar.z)))), 4),
        "giro_pedido": round(e["giro"], 4),
        "camera": [round(v, 5) for v in camera_em_mundo],
        "elmo": [round(v, 5) for v in elmo],
        "dist_camera_elmo": round((camera_em_mundo - elmo).length, 5),
        "p_aura": round(aura["aura"].default_value, 5),
        "p_estouro": round(aura["estouro"].default_value, 5),
        "p_tempo": round(aura["tempo"].default_value, 5),
        "p_cam": [round(aura["cam_x"].default_value, 5), round(aura["cam_y"].default_value, 5)],
        "olho": round(c["emissao_olho"].inputs["Strength"].default_value / b1.FORCA_DO_OLHO, 5),
        "luz_aura_w": round(aura["luz_aura"].data.energy, 3),
        "recorte_vermelho_w": round(aura["recorte_vermelho"].data.energy, 3),
        "aura_visivel": not aura["dominio"].hide_render,
        "corte": e["corte"],
    }
    camada = bpy.context.evaluated_depsgraph_get()
    item["olhos"] = []
    for objeto in c["olhos"]:
        visiveis, todos = pontos_do_olho(cena, c["camera"], objeto, camada)
        # a máscara exata só onde algum ponto do olho aparece (antes disso o olho está atrás do elmo)
        pixels = pixels_do_olho(cena, c["camera"], objeto, camada) if visiveis else []
        item["olhos"].append({"nome": objeto.name, "visiveis": visiveis, "todos": todos, "pixels": pixels})
    item["caixa_da_aura"] = caixa_normalizada(cena, c["camera"], aura["dominio"])
    return item


def avaliar_todos(c):
    registro = []
    for i in range(N_QUADROS):
        t = i / FPS
        e = aplicar(t, c)
        registro.append(ler_cena(i, t, e, c))
    return registro


# ================================================================ render
def gravar_preto(cena, caminho):
    largura = cena.render.resolution_x * cena.render.resolution_percentage // 100
    altura = cena.render.resolution_y * cena.render.resolution_percentage // 100
    imagem = bpy.data.images.new("preto", largura, altura, alpha=False)
    imagem.save_render(caminho, scene=cena)
    bpy.data.images.remove(imagem)


def renderizar(c, pasta, indices, pular):
    cena = bpy.context.scene
    pasta_quadros = os.path.join(pasta, "quadros")
    caminho_tempos = os.path.join(pasta, "render.json")
    tempos = {}
    if os.path.exists(caminho_tempos):
        with open(caminho_tempos, encoding="utf-8") as arquivo:
            tempos = json.load(arquivo).get("segundos_por_quadro", {})
    preto = os.path.join(pasta, "preto.png")
    gravar_preto(cena, preto)
    inicio_total = time.time()
    for n, i in enumerate(indices):
        caminho = os.path.join(pasta_quadros, f"{i:04d}.png")
        if pular and os.path.exists(caminho):
            continue
        t = i / FPS
        if estado(t)["corte"]:
            shutil.copyfile(preto, caminho)
            continue
        aplicar(t, c)
        cena.render.filepath = caminho
        inicio = time.time()
        bpy.ops.render.render(write_still=True)
        tempos[str(i)] = round(time.time() - inicio, 2)
        print(f"QUADRO {i:04d} t={t:.3f}s {tempos[str(i)]:.2f}s", flush=True)
        if n % 20 == 0:
            gravar_tempos(caminho_tempos, cena, tempos, time.time() - inicio_total)
    gravar_tempos(caminho_tempos, cena, tempos, time.time() - inicio_total)


def gravar_tempos(caminho, cena, tempos, total):
    valores = sorted(tempos.values())
    with open(caminho, "w", encoding="utf-8") as arquivo:
        json.dump({
            "resolucao": [cena.render.resolution_x * cena.render.resolution_percentage // 100,
                          cena.render.resolution_y * cena.render.resolution_percentage // 100],
            "amostras": cena.eevee.taa_render_samples,
            "quadros_renderizados": len(valores),
            "media_s": round(sum(valores) / len(valores), 2) if valores else None,
            "max_s": max(valores) if valores else None,
            "parede_desta_execucao_s": round(total, 1),
            "segundos_por_quadro": tempos,
        }, arquivo, ensure_ascii=False, indent=1)


def montar_mp4(pasta, nome):
    """H.264 yuv420p com matriz BT.709 explícita (o padrão do ffmpeg para RGB->YUV é BT.601 e puxa o vermelho)."""
    comando = [
        "ffmpeg", "-y", "-loglevel", "error", "-framerate", str(FPS), "-i", os.path.join(pasta, "quadros", "%04d.png"),
        "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p",
        "-c:v", "libx264", "-preset", "slow", "-crf", "14", "-r", str(FPS),
        "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv",
        "-movflags", "+faststart", os.path.join(pasta, nome),
    ]
    subprocess.run(comando, check=True)


def main():
    modelo, pasta, opcoes = argumentos()
    os.makedirs(os.path.join(pasta, "quadros"), exist_ok=True)
    c = montar_cena(modelo, opcoes)
    cena = bpy.context.scene
    altura = cena.render.resolution_y * cena.render.resolution_percentage // 100
    nome_mp4 = opcoes["mp4"] or f"cavaleiro-{altura}p{FPS}.mp4"

    inicio = time.time()
    registro = avaliar_todos(c)
    print(f"AVALIACAO {len(registro)} quadros em {time.time() - inicio:.1f}s", flush=True)
    cabecalho = {
        "fps": FPS, "n_quadros": N_QUADROS, "corte_s": CORTE, "mp4": nome_mp4,
        "resolucao": [cena.render.resolution_x * cena.render.resolution_percentage // 100, altura],
        "linha_do_tempo": {"dolly": DOLLY, "giro": GIRO, "giro_final": GIRO_FINAL, "aura": AURA, "olho": OLHO,
                           "estouro": ESTOURO, "corte": CORTE},
        "frestas": c["frestas"], "centro_do_elmo": list(c["centro"]),
    }
    with open(os.path.join(pasta, "quadros.json"), "w", encoding="utf-8") as arquivo:
        json.dump({**cabecalho, "quadros": registro}, arquivo, ensure_ascii=False)
    with open(os.path.join(pasta, "grafico.json"), "w", encoding="utf-8") as arquivo:
        amostras = [{k: v for k, v in q.items() if k not in ("olhos", "caixa_da_aura")} for q in registro[::PASSO_DO_GRAFICO]]
        json.dump({**cabecalho, "passo_s": PASSO_DO_GRAFICO / FPS, "amostras": amostras}, arquivo, ensure_ascii=False, indent=1)
    if opcoes["so_grafico"]:
        return

    indices = opcoes["quadros"] or list(range(opcoes["de"], opcoes["ate"] + 1))
    renderizar(c, pasta, indices, opcoes["pular"])
    faltam = [i for i in range(N_QUADROS) if not os.path.exists(os.path.join(pasta, "quadros", f"{i:04d}.png"))]
    if faltam:
        print(f"MP4 nao montado: faltam {len(faltam)} quadros (o primeiro e {faltam[0]})", flush=True)
        return
    montar_mp4(pasta, nome_mp4)
    print(f"MP4 {os.path.join(pasta, nome_mp4)}", flush=True)


if __name__ == "__main__":
    main()
