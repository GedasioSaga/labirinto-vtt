"""Etapa M2 do Kirin 3D: exporta o modelo armado para a cena Three.js (modelo.json).

Uso (sem janela):
    blender --background --factory-startup --python exportar.py -- <kirin-armado.blend> <pecas.json> <armacao.json> <traco.json> <modelo.json>

Eixos do three.js: x direita, y cima, z para quem olha. Altura do Kirin = 1, origem no centro do traço.
O arquivo é determinístico: as mesmas entradas dão os mesmos bytes.

Formato (quem lê é client/src/animacoes/golpe/_modeloDoKirin3d.ts):
 - cabecalho: formato, versao, variante, eixos, contagens, caixa (min e max de tudo), larguraMaxima, partes,
   origem e caixaDoDesenho (do traco.json).
 - pecas[]: nome, tipo ('grossa', 'fina', 'boca', 'olho', 'corte'), cavidade (true = escuro: a placa da boca e as
   tampas do corte da boca), primeiroVertice, vertices, primeiroIndice, indices. As tampas do corte têm vértices
   próprios (peças `cabeca_corte` e `mandibula_corte`), para a cena pintar de escuro sem olhar face por face.
 - ossos[]: nome, pai (índice, -1 na raiz; o pai vem antes do filho), repouso (matriz 4x4 no espaço do modelo, 16
   números coluna por coluna), eixoDeDobra (local, sempre x), limites sugeridos em graus e oQueFaz.
 - malha (base64, little-endian): posicoes int16 x3 (-32768 = min da caixa, 32767 = max), normais int8 x2
   (octaedro), ossos uint8 x4, pesos uint8 x4 (somam 255), pecas uint8 x1, indices uint16 x3. O UV é a projeção
   frontal: o x e o y de repouso do próprio vértice (o leitor devolve pronto; não ocupa bytes).
 - linhas (base64): posicoes int16 x3 (mesma caixa), ossos uint8 x4, pesos uint8 x4, larguras uint16 (65535 =
   larguraMaxima), chegadas uint16 (65535 = 1); tracos[]: inicio, quantidade, peca (índice), traco (índice no
   traco.json), ordem, parte (índice em `partes`), fechado.
 - olho: osso, centro, normal, eixoMaior, eixoMenor e as três camadas (amendoa, iris, brilho).
"""
import base64
import json
import os
import sys
from collections import Counter

import bpy
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import armar

VERSAO_DO_FORMATO = 1
PECAS_COM_CORTE_ESCURO = ("cabeca", "mandibula")
MATERIAL_ESCURO = 1  # índice do material das tampas do corte da boca (modelar.py)
TIPOS_DE_CAVIDADE = ("boca", "corte")


def em_base64(valores, tipo):
    return base64.b64encode(np.ascontiguousarray(valores, dtype=tipo).tobytes()).decode("ascii")


def na_caixa(pontos, minimo, maximo):
    """int16 normalizado pela caixa: -32768 no mínimo, 32767 no máximo."""
    return np.rint((pontos - minimo) / (maximo - minimo) * 65535.0) - 32768.0


def em_octaedro(normais):
    """Normal unitária em 2 bytes (projeção no octaedro)."""
    n = normais / np.abs(normais).sum(axis=1, keepdims=True)
    xy = n[:, :2].copy()
    atras = n[:, 2] < 0
    dobrado = (1.0 - np.abs(xy[:, ::-1])) * np.where(xy >= 0, 1.0, -1.0)
    xy[atras] = dobrado[atras]
    return np.clip(np.rint(xy * 127.0), -127, 127)


def main():
    argumentos = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    if len(argumentos) != 5:
        raise SystemExit(__doc__)
    caminho_do_blend, caminho_das_pecas, caminho_da_armacao, caminho_do_traco, caminho_do_modelo = argumentos
    bpy.ops.wm.open_mainfile(filepath=os.path.abspath(caminho_do_blend))
    with open(caminho_das_pecas, encoding="utf-8") as arquivo:
        pecas = json.load(arquivo)
    with open(caminho_da_armacao, encoding="utf-8") as arquivo:
        armacao = json.load(arquivo)
    with open(caminho_do_traco, encoding="utf-8") as arquivo:
        desenho = json.load(arquivo)

    # --- malha: uma peça depois da outra; as tampas escuras do corte da boca viram peças com vértices próprios
    posicoes, ossos, pesos, da_peca, indices, tabela, total = [], [], [], [], [], [], 0
    for ficha in pecas["pecas"]:
        nome, objeto = ficha["nome"], bpy.data.objects[ficha["objeto"]]
        malha = objeto.data
        p = armar.ler_malha(objeto)
        o = np.asarray(armacao["malha"][nome]["ossos"], dtype=np.int64).reshape(-1, 4)
        w = np.asarray(armacao["malha"][nome]["pesos"], dtype=np.int64).reshape(-1, 4)
        malha.calc_loop_triangles()
        triangulos = np.asarray([tuple(t.vertices) for t in malha.loop_triangles], dtype=np.int64).reshape(-1, 3)
        escuro = np.asarray([nome in PECAS_COM_CORTE_ESCURO and malha.polygons[t.polygon_index].material_index == MATERIAL_ESCURO for t in malha.loop_triangles], dtype=bool)
        partes = [(nome, ficha["tipo"], triangulos[~escuro], np.arange(len(p)))]
        if escuro.any():
            partes.append((f"{nome}_corte", "corte", triangulos[escuro], np.unique(triangulos[escuro])))
        for nome_da_parte, tipo, da_parte, usados in partes:
            novo = np.full(len(p), -1, dtype=np.int64)
            novo[usados] = total + np.arange(len(usados))
            tabela.append({
                "nome": nome_da_parte, "tipo": tipo, "cavidade": tipo in TIPOS_DE_CAVIDADE,
                "primeiroVertice": total, "vertices": len(usados), "primeiroIndice": sum(len(i) for i in indices) * 3, "indices": int(da_parte.size),
            })  # fmt: skip
            posicoes.append(p[usados])
            ossos.append(o[usados])
            pesos.append(w[usados])
            da_peca.append(np.full(len(usados), len(tabela) - 1))
            indices.append(novo[da_parte])
            total += len(usados)
    posicoes, ossos, pesos, da_peca, indices = np.vstack(posicoes), np.vstack(ossos), np.vstack(pesos), np.concatenate(da_peca), np.vstack(indices)
    if total > 65535 or len(tabela) > 255 or len(armacao["ossos"]) > 255:
        raise SystemExit("o modelo não cabe nos índices de 16 e 8 bits")
    das_faces = np.cross(posicoes[indices[:, 1]] - posicoes[indices[:, 0]], posicoes[indices[:, 2]] - posicoes[indices[:, 0]])
    normais = np.zeros_like(posicoes)
    for canto in range(3):
        np.add.at(normais, indices[:, canto], das_faces)  # a face maior pesa mais
    tamanho = np.linalg.norm(normais, axis=1)
    normais[tamanho < 1e-12] = [0.0, 0.0, 1.0]
    normais = normais / np.linalg.norm(normais, axis=1, keepdims=True)

    # --- linhas: os pontos 3D de cada traço, com os pesos do armar.py
    indice_da_peca = {registro["nome"]: i for i, registro in enumerate(tabela)}
    vezes = Counter(t["indice"] for t in pecas["tracos"])
    pontos, ossos_das_linhas, pesos_das_linhas, larguras, chegadas, tracos = [], [], [], [], [], []
    for traco, pesado in zip(pecas["tracos"], armacao["linhas"]):
        do_desenho = desenho["tracos"][traco["indice"]]
        p = np.asarray(traco["pontos3d"], dtype=np.float64).reshape(-1, 3)
        tracos.append({
            "inicio": sum(len(q) for q in pontos), "quantidade": len(p), "peca": indice_da_peca[traco["peca"]], "traco": traco["indice"],
            "ordem": do_desenho["ordem"], "parte": desenho["partes"].index(traco["parte"]),
            "fechado": bool(do_desenho.get("fechado")) and vezes[traco["indice"]] == 1,
        })  # fmt: skip
        pontos.append(p)
        ossos_das_linhas.append(np.asarray(pesado["ossos"], dtype=np.int64).reshape(-1, 4))
        pesos_das_linhas.append(np.asarray(pesado["pesos"], dtype=np.int64).reshape(-1, 4))
        larguras.append(np.asarray(traco["larguras"], dtype=np.float64))
        chegadas.append(np.asarray(traco["chegadas"], dtype=np.float64))
    pontos, larguras, chegadas = np.vstack(pontos), np.concatenate(larguras), np.concatenate(chegadas)
    largura_maxima = round(float(larguras.max()), 5)

    tudo = np.vstack([posicoes, pontos])
    minimo, maximo = np.floor(tudo.min(axis=0) * 1e4) / 1e4, np.ceil(tudo.max(axis=0) * 1e4) / 1e4
    modelo = {
        "cabecalho": {
            "formato": "kirin-3d/modelo", "versao": VERSAO_DO_FORMATO, "variante": armacao["variante"],
            "eixos": "x direita, y cima, z para quem olha; altura do Kirin = 1; origem no centro do traço",
            "contagens": {
                "vertices": int(total), "triangulos": len(indices), "pecas": len(tabela), "ossos": len(armacao["ossos"]),
                "pontosDeLinha": len(pontos), "tracos": len(tracos),
            },
            "caixa": {"min": [round(float(v), 4) for v in minimo], "max": [round(float(v), 4) for v in maximo]},
            "larguraMaxima": largura_maxima, "partes": desenho["partes"], "origem": desenho["origem"], "caixaDoDesenho": desenho["caixa"],
        },
        "pecas": tabela,
        "ossos": [{chave: osso[chave] for chave in ("nome", "pai", "repouso", "eixoDeDobra", "limites", "oQueFaz")} for osso in armacao["ossos"]],
        "malha": {
            "posicoes": em_base64(na_caixa(posicoes, minimo, maximo), "<i2"), "normais": em_base64(em_octaedro(normais), "i1"),
            "ossos": em_base64(ossos, "u1"), "pesos": em_base64(pesos, "u1"), "pecas": em_base64(da_peca, "u1"),
            "indices": em_base64(indices, "<u2"),
        },
        "linhas": {
            "posicoes": em_base64(na_caixa(pontos, minimo, maximo), "<i2"),
            "ossos": em_base64(np.vstack(ossos_das_linhas), "u1"), "pesos": em_base64(np.vstack(pesos_das_linhas), "u1"),
            "larguras": em_base64(np.rint(larguras / largura_maxima * 65535.0), "<u2"),
            "chegadas": em_base64(np.rint(np.clip(chegadas, 0.0, 1.0) * 65535.0), "<u2"),
            "tracos": tracos,
        },
        "olho": armacao["olho"],
    }  # fmt: skip
    os.makedirs(os.path.dirname(os.path.abspath(caminho_do_modelo)), exist_ok=True)
    with open(caminho_do_modelo, "w", encoding="utf-8", newline="\n") as arquivo:
        json.dump(modelo, arquivo, ensure_ascii=False, separators=(",", ":"))
        arquivo.write("\n")
    print(f"MODELO variante={armacao['variante']} {modelo['cabecalho']['contagens']} caixa={modelo['cabecalho']['caixa']} bytes={os.path.getsize(caminho_do_modelo)} ({os.path.getsize(caminho_do_modelo) / 1024:.1f} KB)")


if __name__ == "__main__":
    main()
