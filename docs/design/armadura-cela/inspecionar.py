"""C1, passo 1: inventário da armadura sentada e as medidas que a cena usa.

Uso (sem janela):
    blender --background --factory-startup --python inspecionar.py -- <modelo.glb> <pasta-de-saida>

Abre o .glb SÓ pelo importador glTF do Blender (arquivo baixado = dado não confiável), normaliza
(altura sentada ALTURA_SENTADA, pés em z = 0, centro da caixa em x = y = 0, frente para -Y) e grava:
 - inventario.json: objetos, materiais, texturas, sobra escondida, olhos (fendas do visor por raios),
   assento (fundo das coxas, para o banco) e pulsos (ponto e eixo do antebraço, para as correntes);
 - inspecao/objetos.png: frente e lado em Workbench, uma cor por objeto (legenda no inventario.json);
 - inspecao/visor.png: profundidade do rosto do elmo vista de frente (claro = fundo), fendas achadas em cor.

As funções são importadas pelo cena.py: a cena usa os mesmos números que a inspeção grava.
"""
import json
import os
import sys

import bpy
import numpy as np
from mathutils import Vector

ALTURA_SENTADA = 1.42          # m, do chão ao topo do elmo
OBJETO_ELMO = "Object_8"
MAX_VERTICES_DA_SOBRA = 24     # o cubo 2x2x2 que veio no .glb (Object_10: 24 vértices, normais separadas)

# ---------------------------------------------------------------- visor
PASSO_DO_VISOR = 0.002         # m entre raios na grade do rosto
JANELA_DA_FRENTE = 12          # células (2,4 cm): a "frente" local é o ponto mais à frente nessa vizinhança
FAIXA_DOS_OLHOS = (0.15, 0.65) # fração da altura do elmo na grade (de baixo): acima de 0,65 ficam os sulcos do topo
ANGULOS_DO_ROSTO = (0, 10, 20, 30, 35, 40, 45)  # graus: a cabeça está curvada, o rosto olha para baixo
# acima de ~50 graus o raio vem de baixo e acha o vão do queixo e da nuca (y ~ 0,2: atrás do rosto)
FRENTE_DO_ELMO = 0.35          # fração da profundidade do elmo (de -Y): a boca da órbita tem de estar nela
RECUO_DE_FURO = 0.04           # m: mais fundo que isso o raio passou por um vão (queixo, nuca)
SEPARACAO_MINIMA = 0.012       # m do meio do rosto até a órbita (o nariz fica dentro disso)
SEPARACAO_MAXIMA = 0.06

# ---------------------------------------------------------------- assento e pulsos
PASSO_DO_ASSENTO = 0.01
LIMIAR_DA_PERNA = 0.30         # m: batida de baixo abaixo disso é canela ou pé, não coxa
FOLGA_DA_PERNA = 0.03          # m entre a panturrilha e a quina do banco
OBJETO_MANOPLAS = "Object_7"   # as duas mãos sobre os joelhos (inspecao/objetos.png, magenta)
OBJETO_BRACOS = "Object_6"     # ombreiras e antebraços (amarelo)
RAIO_DO_ANTEBRACO = 0.045

CORES_DA_LEGENDA = [(0.9, 0.2, 0.2), (0.2, 0.8, 0.2), (0.25, 0.4, 1.0), (0.95, 0.85, 0.15),
                    (0.85, 0.3, 0.9), (0.2, 0.85, 0.85), (1.0, 0.55, 0.1), (0.6, 0.6, 0.6)]


def argumentos():
    resto = sys.argv[sys.argv.index("--") + 1:]
    return resto[0], resto[1]


def vetor(v, casas=4):
    return [round(float(x), casas) for x in v]


def pontos_do_mundo(objeto):
    pontos = np.empty(len(objeto.data.vertices) * 3, dtype=np.float64)
    objeto.data.vertices.foreach_get("co", pontos)
    pontos = pontos.reshape(-1, 3)
    m = np.array(objeto.matrix_world)
    return pontos @ m[:3, :3].T + m[:3, 3]


def caixa_do_mundo(objetos):
    todos = np.vstack([pontos_do_mundo(o) for o in objetos])
    return Vector(todos.min(axis=0)), Vector(todos.max(axis=0))


def importar_normalizado(caminho):
    """Importa, esconde a sobra e põe tudo sob o empty 'armadura' com a escala e a posição da cena."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=caminho)
    malhas = [o for o in bpy.data.objects if o.type == "MESH"]
    sobras = [o for o in malhas if len(o.data.vertices) <= MAX_VERTICES_DA_SOBRA]
    for objeto in sobras:
        objeto.hide_render = True
        objeto.hide_viewport = True
    corpo = [o for o in malhas if o not in sobras]
    raiz = bpy.data.objects.new("armadura", None)
    bpy.context.scene.collection.objects.link(raiz)
    for objeto in list(bpy.data.objects):
        if objeto.parent is None and objeto is not raiz:
            objeto.parent = raiz  # raiz na origem com escala 1: o mundo do filho não muda
    bpy.context.view_layer.update()
    minimo, maximo = caixa_do_mundo(corpo)
    escala = ALTURA_SENTADA / (maximo.z - minimo.z)
    raiz.scale = (escala, escala, escala)
    raiz.location = (-(minimo.x + maximo.x) / 2.0 * escala, -(minimo.y + maximo.y) / 2.0 * escala, -minimo.z * escala)
    bpy.context.view_layer.update()
    return raiz, corpo, sobras, escala


def minimo_vizinho(a, k):
    """Mínimo numa janela (2k+1)^2, sem scipy (o Python do Blender não tem)."""
    linhas, colunas = a.shape
    borda = np.pad(a, k, mode="constant", constant_values=np.inf)
    saida = np.full_like(a, np.inf)
    for di in range(-k, k + 1):
        for dj in range(-k, k + 1):
            saida = np.minimum(saida, borda[k + di:k + di + linhas, k + dj:k + dj + colunas])
    return saida


def componentes(mascara):
    """Rótulos 4-conexos (BFS); devolve lista de listas de (i, j)."""
    vistos = np.zeros_like(mascara, dtype=bool)
    grupos = []
    linhas, colunas = mascara.shape
    for i0, j0 in zip(*np.nonzero(mascara)):
        if vistos[i0, j0]:
            continue
        fila = [(i0, j0)]
        vistos[i0, j0] = True
        grupo = []
        while fila:
            i, j = fila.pop()
            grupo.append((i, j))
            for di, dj in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                a, b = i + di, j + dj
                if 0 <= a < linhas and 0 <= b < colunas and mascara[a, b] and not vistos[a, b]:
                    vistos[a, b] = True
                    fila.append((a, b))
        grupos.append(grupo)
    return grupos


def base_do_rosto(angulo):
    """Rumo do raio (para dentro do rosto) e eixos da grade. angulo = quanto o rosto olha para baixo, em graus."""
    a = np.radians(angulo)
    rumo = Vector((0.0, float(np.cos(a)), float(np.sin(a))))
    u = Vector((1.0, 0.0, 0.0))
    v = Vector((0.0, -float(np.sin(a)), float(np.cos(a))))
    return rumo, u, v


def mapa_do_rosto(elmo, angulo):
    """Raios só contra o elmo, de fora para dentro do rosto, numa grade (u, v) perpendicular ao rumo.

    Devolve as (lateral = x do mundo), bs (para cima no rosto), profundidade ao longo do rumo (nan = furo/fora),
    os limites de profundidade, o centro e a base.
    """
    rumo, u, v = base_do_rosto(angulo)
    pontos = pontos_do_mundo(elmo)
    centro = Vector(pontos.mean(axis=0))
    rel = pontos - np.array(centro)
    pa, pb, pd = rel @ np.array(u), rel @ np.array(v), rel @ np.array(rumo)
    as_ = np.arange(pa.min(), pa.max(), PASSO_DO_VISOR)
    bs = np.arange(pb.min(), pb.max(), PASSO_DO_VISOR)
    inversa = elmo.matrix_world.inverted()
    rumo_local = (inversa.to_3x3() @ rumo).normalized()
    recuo_de_partida = float(-pd.min()) + 0.2
    prof = np.full((len(bs), len(as_)), np.nan)
    for i, b in enumerate(bs):
        for j, a in enumerate(as_):
            origem = centro + u * float(a) + v * float(b) - rumo * recuo_de_partida
            bateu, ponto, _n, _f = elmo.ray_cast(inversa @ origem, rumo_local, distance=1e5)
            if bateu:
                prof[i, j] = ((elmo.matrix_world @ ponto) - centro).dot(rumo)
    return as_, bs, prof, float(pd.min()), float(pd.max()), centro, (rumo, u, v)


def media_vizinha(a, k):
    linhas, colunas = a.shape
    borda = np.pad(a, k, mode="edge")
    soma = np.zeros_like(a)
    for di in range(-k, k + 1):
        for dj in range(-k, k + 1):
            soma += borda[k + di:k + di + linhas, k + dj:k + dj + colunas]
    return soma / float((2 * k + 1) ** 2)


def regiao_do_pico(recuo, i0, j0, fracao=0.5, raio=8):
    """Células ligadas ao pico com recuo >= fracao do pico, numa janela de +-raio células."""
    pico = recuo[i0, j0]
    janela = np.zeros_like(recuo, dtype=bool)
    janela[max(0, i0 - raio):i0 + raio + 1, max(0, j0 - raio):j0 + raio + 1] = True
    mascara = janela & (recuo >= fracao * pico)
    for grupo in componentes(mascara):
        if (i0, j0) in grupo:
            return grupo
    return [(i0, j0)]


def olhos_num_angulo(elmo, angulo):
    """Órbitas: o par simétrico (x e -x, mesma altura) mais fundo atrás da frente local do rosto.

    O elmo é low-poly e as órbitas são rasas (~1 cm sob a testa), sem fenda vazada: limiar por componente pegava
    sulco do topo ou o vão do queixo. O par simétrico separa a órbita (par) do nariz (no meio) e do relevo solto.
    """
    as_, bs, prof, _d_min, _d_max, centro, (rumo, u, v) = mapa_do_rosto(elmo, angulo)
    acertou = ~np.isnan(prof)
    frente = minimo_vizinho(np.where(acertou, prof, np.inf), JANELA_DA_FRENTE)
    recuo = np.where(acertou & np.isfinite(frente), prof - frente, 0.0)
    recuo[recuo > RECUO_DE_FURO] = 0.0  # vão do queixo e nuca: o raio passou por um buraco, não é órbita
    suave = media_vizinha(recuo, 2)
    espelho = np.array([int(np.argmin(np.abs(as_ + a))) for a in as_])
    par = np.minimum(suave, suave[:, espelho])
    altura = bs[-1] - bs[0]
    faixa = (bs >= bs[0] + FAIXA_DOS_OLHOS[0] * altura) & (bs <= bs[0] + FAIXA_DOS_OLHOS[1] * altura)
    valido = faixa[:, None] & (as_ <= -SEPARACAO_MINIMA)[None, :] & (as_ >= -SEPARACAO_MAXIMA)[None, :]
    par_valido = np.where(valido, par, -1.0)
    i0, j0 = np.unravel_index(int(np.argmax(par_valido)), par.shape)
    nota = float(par_valido[i0, j0])
    olhos = []
    marcas = []
    for lado, j_lado in ((-1, j0), (1, int(espelho[j0]))):
        # cada lado acha seu pico perto do ponto do par (o modelo não é perfeitamente simétrico)
        i_a, i_b = max(0, i0 - 4), min(len(bs), i0 + 5)
        j_a, j_b = max(0, j_lado - 4), min(len(as_), j_lado + 5)
        bloco = suave[i_a:i_b, j_a:j_b]
        di, dj = np.unravel_index(int(np.argmax(bloco)), bloco.shape)
        i, j = i_a + int(di), j_a + int(dj)
        grupo = regiao_do_pico(suave, i, j)
        ii = np.array([g[0] for g in grupo])
        jj = np.array([g[1] for g in grupo])
        a, b = float(as_[j]), float(bs[i])
        boca = centro + u * a + v * b + rumo * float(frente[i, j])
        fundo = centro + u * a + v * b + rumo * float(prof[i, j])
        olhos.append({
            "lado": lado,
            "boca": vetor(boca),
            "fundo": vetor(fundo),
            "profundidade": round(float(prof[i, j] - frente[i, j]), 4),
            "largura": round(float(as_[jj].max() - as_[jj].min() + PASSO_DO_VISOR), 4),
            "altura": round(float(bs[ii].max() - bs[ii].min() + PASSO_DO_VISOR), 4),
            "normal": vetor(-rumo),
            "acima": vetor(v),
            "celulas": len(grupo),
        })
        marcas.append({"x": a, "z": b, "lado": lado, "grupo": grupo})
    candidato = np.zeros_like(acertou)
    for m in marcas:
        for g in m["grupo"]:
            candidato[g] = True
    dados = {"xs": as_, "zs": bs, "recuo": suave, "candidato": candidato, "limiar": nota,
             "olhos": marcas, "dentro": acertou, "angulo": angulo}
    return olhos, nota, dados


def achar_olhos(elmo):
    """Testa cada ângulo de ANGULOS_DO_ROSTO e fica com o de par de órbitas mais fundo."""
    tentativas = []
    for angulo in ANGULOS_DO_ROSTO:
        olhos, nota, dados = olhos_num_angulo(elmo, angulo)
        tentativas.append((nota, angulo, olhos, dados))
        print("VISOR angulo", angulo, "par mais fundo (m)", round(nota, 4), [o["boca"] for o in olhos])
    minimo, maximo = caixa_do_mundo([elmo])
    na_frente = [t for t in tentativas
                 if all(o["boca"][1] < minimo.y + FRENTE_DO_ELMO * (maximo.y - minimo.y) for o in t[2])]
    nota, angulo, olhos, dados = max(na_frente or tentativas, key=lambda t: t[0])
    resumo = [{"angulo": t[1], "recuo_do_par_m": round(t[0], 4)} for t in tentativas]
    return olhos, dados, {"angulo_escolhido": angulo, "recuo_do_par_m": round(nota, 4), "tentativas": resumo}


def gravar_png(rgb, caminho):
    """rgb: (linhas, colunas, 3) com a linha 0 EMBAIXO (convenção do Blender)."""
    linhas, colunas, _ = rgb.shape
    imagem = bpy.data.images.new(os.path.basename(caminho), colunas, linhas, alpha=False)
    rgba = np.concatenate([rgb, np.ones((linhas, colunas, 1))], axis=2).astype(np.float32)
    imagem.pixels.foreach_set(rgba.ravel())
    imagem.filepath_raw = caminho
    imagem.file_format = "PNG"
    imagem.save()
    bpy.data.images.remove(imagem)


def desenhar_visor(dados, caminho, ampliar=4):
    recuo = dados["recuo"]
    base = np.clip(recuo / max(float(recuo.max()), 1e-6), 0.0, 1.0) ** 0.6
    rgb = np.stack([base * 0.8] * 3, axis=2)
    rgb[~dados["dentro"]] = (0.05, 0.05, 0.12)
    xs, zs = dados["xs"], dados["zs"]
    for olho in dados["olhos"]:
        j = int(np.argmin(np.abs(xs - olho["x"])))
        i = int(np.argmin(np.abs(zs - olho["z"])))
        rgb[max(0, i - 1):i + 2, max(0, j - 1):j + 2] = (1.0, 0.1, 0.1) if olho["lado"] < 0 else (0.1, 1.0, 0.2)
    rgb[dados["candidato"]] = rgb[dados["candidato"]] * 0.5 + np.array([0.45, 0.35, 0.05])
    rgb = np.repeat(np.repeat(rgb, ampliar, axis=0), ampliar, axis=1)
    gravar_png(rgb, caminho)


def mapa_de_baixo(passo=PASSO_DO_ASSENTO, largura=0.36):
    """Raio de baixo para cima (de z = 3 mm) em cada ponto x-y: z da primeira batida (nan = nada)."""
    camada = bpy.context.evaluated_depsgraph_get()
    cena = bpy.context.scene
    xs = np.arange(-largura, largura + 1e-9, passo)
    ys = np.arange(-0.45, 0.45 + 1e-9, passo)
    z = np.full((len(ys), len(xs)), np.nan)
    for i, y in enumerate(ys):
        for j, x in enumerate(xs):
            bateu, ponto, *_ = cena.ray_cast(camada, Vector((x, y, 0.003)), Vector((0.0, 0.0, 1.0)), distance=ALTURA_SENTADA)
            if bateu:
                z[i, j] = ponto.z
    return xs, ys, z


def medir_assento():
    """Onde o banco pode ficar (atrás das panturrilhas) e a altura do ponto mais baixo do corpo sobre ele."""
    _xs, ys, z = mapa_de_baixo()
    pernas = z < LIMIAR_DA_PERNA
    linhas_com_perna = np.nonzero(pernas.any(axis=1))[0]
    y_frente = float(ys[linhas_com_perna.max()] + PASSO_DO_ASSENTO + FOLGA_DA_PERNA)
    sobre = ys >= y_frente
    z_sobre = z[sobre]
    contato = float(np.nanmin(z_sobre))
    corpo = ~np.isnan(z)
    return {
        "y_frente_do_banco": round(y_frente, 4),
        "z_contato": round(contato, 4),
        "y_costas": round(float(ys[np.nonzero(corpo.any(axis=1))[0].max()]), 4),
        "celulas_sobre_o_banco": int((~np.isnan(z_sobre)).sum()),
        "celulas_a_1cm_do_contato": int((z_sobre <= contato + 0.01).sum()),
    }


def folga_com_o_banco(topo, y_frente, x_lado):
    """Medida da cena montada (banco escondido do raio): vão e interpenetração do corpo com o topo do banco."""
    xs, ys, z = mapa_de_baixo()
    sobre = (ys[:, None] >= y_frente) & (np.abs(xs)[None, :] <= x_lado) & ~np.isnan(z)
    alturas = z[sobre]
    return {
        "topo_do_banco": round(topo, 4),
        "z_mais_baixo_do_corpo_sobre_o_banco": round(float(alturas.min()), 4),
        "vao_m": round(max(0.0, float(alturas.min()) - topo), 4),
        "interpenetracao_m": round(max(0.0, topo - float(alturas.min())), 4),
        "celulas_dentro_do_banco": int((alturas < topo).sum()),
        "celulas_a_1cm": int((np.abs(alturas - topo) <= 0.01).sum()),
    }


def eixo_do_antebraco(centro):
    """Frente do antebraço em 3 alturas acima do pulso (raio de frente, +Y); eixo = do cotovelo para a mão."""
    camada = bpy.context.evaluated_depsgraph_get()
    cena = bpy.context.scene
    pontos = []
    for dz in (0.04, 0.08, 0.12):
        z = float(centro[2]) + dz
        frente = []
        for k in range(-10, 11):
            x = float(centro[0]) + k * 0.01
            bateu, ponto, *_ = cena.ray_cast(camada, Vector((x, -1.5, z)), Vector((0.0, 1.0, 0.0)), distance=3.0)
            frente.append((x, ponto.y if bateu else np.inf))
        y_min = min(y for _, y in frente)
        perto = [x for x, y in frente if y < y_min + 0.03]
        pontos.append(Vector(((min(perto) + max(perto)) / 2.0, y_min + RAIO_DO_ANTEBRACO, z)))
    return (pontos[0] - pontos[-1]).normalized()


def achar_pulsos():
    """Pulso = boca da manopla (topo do Object_7 de cada lado); eixo = linha da frente do antebraço por raio."""
    manopla = pontos_do_mundo(bpy.data.objects[OBJETO_MANOPLAS])
    pulsos = []
    for lado in (-1, 1):
        mao = manopla[np.sign(manopla[:, 0]) == lado]
        topo = mao[mao[:, 2] >= np.percentile(mao[:, 2], 85)]
        centro = topo.mean(axis=0)
        pulsos.append({"lado": lado, "centro": vetor(centro), "eixo": vetor(eixo_do_antebraco(centro))})
    return pulsos


def inventario_de_materiais():
    saida = []
    for material in bpy.data.materials:
        if not material.node_tree:
            continue
        texturas = [{"imagem": n.image.name, "tamanho": list(n.image.size),
                     "liga_em": [link.to_socket.name for link in n.outputs[0].links]}
                    for n in material.node_tree.nodes if n.type == "TEX_IMAGE" and n.image]
        principled = next((n for n in material.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
        valores = {}
        if principled:
            for nome in ("Base Color", "Metallic", "Roughness"):
                entrada = principled.inputs[nome]
                v = entrada.default_value
                valores[nome] = vetor(v) if hasattr(v, "__len__") else round(v, 4)
                valores[nome + " ligado"] = entrada.is_linked
        usuarios = [o.name for o in bpy.data.objects if o.type == "MESH"
                    and any(s.material is material for s in o.material_slots)]
        saida.append({"nome": material.name, "objetos": usuarios, "texturas": texturas, "principled": valores})
    return saida


def fotos_por_objeto(corpo, pasta):
    """Frente e lado em Workbench, cor fixa por objeto, lado a lado num PNG só."""
    cena = bpy.context.scene
    cena.render.engine = "BLENDER_WORKBENCH"
    cena.render.resolution_x = 560
    cena.render.resolution_y = 560
    cena.display.shading.light = "STUDIO"
    cena.display.shading.color_type = "OBJECT"
    cena.render.image_settings.file_format = "PNG"
    legenda = {}
    for objeto, cor in zip(corpo, CORES_DA_LEGENDA):
        objeto.color = (*cor, 1.0)
        legenda[objeto.name] = cor
    dados = bpy.data.cameras.new("cam_inspecao")
    dados.type = "ORTHO"
    dados.ortho_scale = ALTURA_SENTADA * 1.1
    camera = bpy.data.objects.new("cam_inspecao", dados)
    cena.collection.objects.link(camera)
    cena.camera = camera
    alvo = Vector((0.0, 0.0, ALTURA_SENTADA / 2.0))
    imagens = []
    for nome, rumo in (("frente", Vector((0, -1, 0))), ("lado", Vector((1, 0, 0)))):
        camera.location = alvo + rumo * 5.0
        camera.rotation_euler = (alvo - camera.location).to_track_quat("-Z", "Y").to_euler()
        caminho = os.path.join(pasta, f"_{nome}.png")
        cena.render.filepath = caminho
        bpy.ops.render.render(write_still=True)
        imagem = bpy.data.images.load(caminho)
        px = np.empty(imagem.size[0] * imagem.size[1] * 4, dtype=np.float32)
        imagem.pixels.foreach_get(px)
        imagens.append(px.reshape(imagem.size[1], imagem.size[0], 4)[:, :, :3])
        bpy.data.images.remove(imagem)
        os.remove(caminho)
    gravar_png(np.concatenate(imagens, axis=1), os.path.join(pasta, "objetos.png"))
    return legenda


def foto_do_rosto(elmo, olhos, angulo, caminho):
    """Elmo visto de frente para o rosto (contra o rumo do raio), com uma bolinha vermelha em cada fenda achada."""
    cena = bpy.context.scene
    marcas = []
    for olho in olhos:
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.004, location=olho["boca"])
        marcas.append(bpy.context.active_object)
        marcas[-1].color = (1.0, 0.0, 0.0, 1.0)
    rumo, _u, _v = base_do_rosto(angulo)
    minimo, maximo = caixa_do_mundo([elmo])
    alvo = (minimo + maximo) / 2.0
    camera = cena.camera
    camera.data.ortho_scale = max(maximo - minimo) * 1.3
    camera.location = alvo - rumo * 2.0
    camera.rotation_euler = rumo.to_track_quat("-Z", "Y").to_euler()
    cena.render.filepath = caminho
    bpy.ops.render.render(write_still=True)
    for marca in marcas:
        bpy.data.objects.remove(marca)


def main():
    modelo, pasta = argumentos()
    os.makedirs(os.path.join(pasta, "inspecao"), exist_ok=True)
    _raiz, corpo, sobras, escala = importar_normalizado(modelo)
    elmo = bpy.data.objects[OBJETO_ELMO]
    olhos, dados_do_visor, busca = achar_olhos(elmo)
    desenhar_visor(dados_do_visor, os.path.join(pasta, "inspecao", "visor.png"))
    minimo, maximo = caixa_do_mundo(corpo)
    inventario = {
        "modelo": os.path.basename(modelo),
        "escala_aplicada": round(escala, 6),
        "altura_sentada_m": ALTURA_SENTADA,
        "caixa_total_m": [vetor(minimo), vetor(maximo)],
        "objetos": [{
            "nome": o.name, "tipo": o.type, "pai": o.parent.name if o.parent else None,
            "vertices": len(o.data.vertices) if o.type == "MESH" else None,
            "materiais": [s.material.name for s in o.material_slots if s.material] if o.type == "MESH" else None,
            "caixa_m": [vetor(v) for v in caixa_do_mundo([o])] if o.type == "MESH" else None,
            "escondido": o.hide_render,
        } for o in bpy.data.objects],
        "sobras_escondidas": [o.name for o in sobras],
        "materiais": inventario_de_materiais(),
        "acoes": [a.name for a in bpy.data.actions],
        "elmo": {"objeto": OBJETO_ELMO, "caixa_m": [vetor(v) for v in caixa_do_mundo([elmo])]},
        "visor": {"limiar_de_recuo_m": round(dados_do_visor["limiar"], 4), **busca, "olhos": olhos},
        "assento": medir_assento(),
        "pulsos": achar_pulsos(),
    }
    inventario["legenda_de_cores"] = fotos_por_objeto(corpo, os.path.join(pasta, "inspecao"))
    foto_do_rosto(elmo, olhos, busca["angulo_escolhido"], os.path.join(pasta, "inspecao", "rosto.png"))
    with open(os.path.join(pasta, "inventario.json"), "w", encoding="utf-8") as arquivo:
        json.dump(inventario, arquivo, ensure_ascii=False, indent=1)
    print("OLHOS", json.dumps(olhos))
    print("ASSENTO", json.dumps(inventario["assento"]))
    print("PULSOS", json.dumps(inventario["pulsos"]))
    print("INVENTARIO OK", os.path.join(pasta, "inventario.json"))


if __name__ == "__main__":
    main()
