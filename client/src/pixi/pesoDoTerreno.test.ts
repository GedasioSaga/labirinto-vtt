import { expect, it } from 'vitest'
import { Rectangle, Sprite, type Container } from 'pixi.js'
import { createEmptyMap } from '../lib/mapFactory'
import { escuroDaCaverna, mudouNoEscuro } from '../regras/caverna/escuro'
import { cavar, encherOResto } from '../regras/caverna/gestos'
import { CELULAS, CHAO, LADO_DO_BLOCO, celulaEm, ehDaCaverna, lerBlocos } from '../regras/caverna/malha'
import { aparenciaNova, cavernaDoPiso, cenaDaCaverna, comOGesto } from '../regras/caverna/noMapa'
import { rochasDoMapa } from '../regras/caverna/paredes'
import { parteNoPonto } from '../regras/caverna/partes/achar'
import { andarNaMao, mudarParte } from '../regras/caverna/partes/editar'
import { coresPorCodigo, tintaDaCaverna } from '../texturas/caverna/cores'
import { malhaDoPiso, vivosDe } from '../regras/relevo/malha'
import { passarPincel, porMontanha } from '../regras/relevo/gestos'
import { gravarBlocoVisto } from '../regras/relevo/celulas'
import { cenaDoRelevo, comOGestoNoRelevo } from '../regras/relevo/noMapa'
import { alturaDaCelula, malhaVista, restoDaCelula } from '../regras/relevo/vista'
import { comOsPedacos, empacotar } from '../texturas/relevo/cenaAoFio'
import { blocosDaCena, listasDoFio, oQueMudou } from '../texturas/relevo/cenaDaPintura'
import type { MapData } from '../types/map'
import { cavernaDoMapa } from './caverna/cavernaDoMapa'
import { cavernaLisa } from './caverna/cavernaNoPalco'
import { relevoDoMapa } from './relevo/relevoDoMapa'
import { LADO_DA_TELHA, criarManchaDeCelulas, type TintaDasCelulas } from './manchaDeCelulas'

/**
 * O PESO DO TERRENO, contado e não cronometrado: num mapa de 1.000 de lado, um traço refaz o que ele tocou, e não o mapa. A conta vale em
 * qualquer máquina. O relógio está em `desempenho/terreno/`.
 */
const LADO = 1000
const nascer = { grao: 1, aparencia: { ...aparenciaNova(), escuro: 0.5 } }
const JEITO = { casca: 3, irregular: 1 }

/** O mapa enorme todo de rocha, com um traço, e o mesmo com mais um. */
function doisTracos(): { readonly antes: MapData; readonly depois: MapData } {
  const vazio = createEmptyMap('m', 'Enorme', LADO, LADO, 50)
  const nascido = comOGesto(vazio, 0, encherOResto(cenaDaCaverna(vazio, 0, JEITO)), nascer)
  const cavado = (map: MapData, x: number): MapData => comOGesto(map, 0, cavar(cenaDaCaverna(map, 0, JEITO), [[x, 500], [x + 12, 503]], 3), nascer)
  const antes = cavado(nascido, 480)
  return { antes, depois: cavado(antes, 492) }
}
const blocosDe = (map: MapData) => cavernaDoPiso(map, 0)?.blocos ?? []
/** Quantos da segunda lista não são os mesmos objetos da primeira. */
const outros = <T>(antes: Iterable<T>, depois: Iterable<T>): number => {
  const havia = new Set(antes)
  return [...depois].filter((v) => !havia.has(v)).length
}

/** Onde as duas listas deixam de ser iguais; -1 = em lugar nenhum. */
function primeiraDiferente(a: ArrayLike<number> | null, b: ArrayLike<number> | null): number {
  if (a === null || b === null || a.length !== b.length) return 0
  for (let q = 0; q < a.length; q += 1) if (a[q] !== b[q]) return q
  return -1
}

/** A cor da célula que a mancha mostra; 0 = nada. */
function corNaMancha(no: Container, lado: number, i: number, j: number): number {
  for (const filho of no.children) {
    if (!(filho instanceof Sprite)) continue
    const quadro = filho.texture.frame
    const [u, v] = [(i + 0.5 - filho.x / lado) / (filho.scale.x / lado), (j + 0.5 - filho.y / lado) / (filho.scale.y / lado)]
    if (!new Rectangle(0, 0, quadro.width, quadro.height).contains(u, v)) continue
    const { resource, width } = filho.texture.source
    if (!(resource instanceof Uint8Array)) throw new Error('a telha não tem pixels')
    const q = (Math.floor(quadro.y + v) * width + Math.floor(quadro.x + u)) * 4
    return new DataView(resource.buffer, resource.byteOffset).getUint32(q, true)
  }
  return 0
}

it('cavar num mapa de 1.000 refaz só os blocos do traço: a caverna, a beira que segura, o escuro e a cor de longe', () => {
  const { antes, depois } = doisTracos()
  expect(blocosDe(depois).length).toBe(Math.ceil((LADO * CELULAS) / LADO_DO_BLOCO) ** 2)
  expect(outros(blocosDe(antes), blocosDe(depois))).toBeLessThanOrEqual(4)

  const [rochaDeAntes, rocha] = [rochasDoMapa(antes)[0].porBloco, rochasDoMapa(depois)[0].porBloco]
  // O traço e os vizinhos dele. E o miolo da rocha, que é quase o mapa todo, nem entra na lista.
  expect(outros(rochaDeAntes.values(), rocha.values())).toBeLessThanOrEqual(16)
  expect(rocha.size).toBeLessThan(300)

  const [escuroDeAntes, escuro] = [escuroDaCaverna(antes, 0), escuroDaCaverna(depois, 0)]
  if (escuroDeAntes === null || escuro === null) throw new Error('a caverna não escureceu')
  const pedacos = mudouNoEscuro(escuroDeAntes.celulas, escuro.celulas)
  expect(pedacos?.length).toBeLessThanOrEqual(4)
  // Refeito aos pedaços, é o mesmo que o feito do zero.
  const doZero = escuroDaCaverna({ ...depois, cavernas: depois.cavernas?.map((c) => ({ ...c, blocos: c.blocos.map(({ id, p }) => ({ id, p })) })) }, 0)
  expect(escuro.celulas.valor.findIndex((v, q) => v !== doZero?.celulas.valor[q])).toBe(-1)

  // Levar o túnel pronto para outro lugar refaz os blocos de onde ele saiu e os de chegada.
  const [andar, tunel] = [andarNaMao(depois, 0, JEITO), parteNoPonto({ blocos: blocosDe(depois) }, [486.25, 501.25])]
  if (andar === null || tunel === null || tunel === 'grande') throw new Error('não achou o túnel')
  const levado = mudarParte(andar, tunel, { como: 'mover', dx: 0, dy: 40 }).map
  expect(outros(blocosDe(depois), blocosDe(levado))).toBeGreaterThan(0)
  expect(outros(blocosDe(depois), blocosDe(levado))).toBeLessThanOrEqual(8)
})

it('a mancha lisa mostra a cor de cada célula, uma telha lisa pesa um pixel, e o traço pinta só a telha dele', () => {
  const caverna = cavernaDoMapa(doisTracos().depois, 0)
  if (caverna === null) throw new Error('não há caverna')
  const lisa = cavernaLisa(caverna)
  const [no] = lisa.nos
  const pesos = no.children.flatMap((filho) => (filho instanceof Sprite ? [filho.texture.source.width * filho.texture.source.height] : []))
  expect(pesos.length).toBe(Math.ceil((LADO * CELULAS) / LADO_DA_TELHA) ** 2)
  expect(pesos.filter((p) => p > 1).length).toBeLessThanOrEqual(4)

  const cores = coresPorCodigo(tintaDaCaverna(caverna.aparencia)).map(([r, g, b]) => (Math.floor(r) | (Math.floor(g) << 8) | (Math.floor(b) << 16) | (255 << 24)) >>> 0)
  const leitura = lerBlocos(caverna.blocos, caverna.falta)
  let abertas = 0
  for (let j = 990; j < 1014; j += 1) {
    for (let i = 950; i < 1030; i += 1) {
      const celula = celulaEm(leitura, i, j)
      if (celula === CHAO) abertas += 1
      expect(corNaMancha(no, 1 / CELULAS, i, j), `${i},${j}`).toBe(ehDaCaverna(celula) ? cores[celula] : 0)
    }
  }
  expect(abertas).toBeGreaterThan(100)

  let pintadas = 0
  const tinta: TintaDasCelulas = { umaSo: () => ((pintadas += 1), 0xff0000ff), pintar: () => undefined }
  const mancha = criarManchaDeCelulas()
  const medida = { L: 2000, A: 2000 }
  mancha.pintar(medida, 1, null, tinta)
  expect(pintadas).toBe(64)
  pintadas = 0
  mancha.pintar(medida, 1, [[1030, 1030, 1060, 1040]], tinta)
  expect(pintadas).toBe(1)
})

it('pintar altura num mapa de 1.000 lê só os blocos do relevo e manda ao pintor só os que mudaram; a jogadora só monta o que está perto do que viu', () => {
  const vazio = createEmptyMap('r', 'Enorme', LADO, LADO, 50)
  const antes = comOGestoNoRelevo(vazio, 0, porMontanha(cenaDoRelevo(vazio, 0), { x: 500, y: 500, raio: 18, semente: 7 })).map
  const depois = comOGestoNoRelevo(antes, 0, passarPincel(cenaDoRelevo(antes, 0), [[530, 500], [545, 503]], { tamanho: 4, sobe: 2 })).map
  const { piso, medida } = cenaDoRelevo(depois, 0)
  const { vivo } = vivosDe(malhaDoPiso(piso, medida))
  expect(vivo.length).toBe(3969)
  expect(vivo.filter((v) => v === 1).length).toBeLessThanOrEqual(60)

  const [velha, nova] = [relevoDoMapa(antes, 0), relevoDoMapa(depois, 0)]
  if (velha === null || nova === null) throw new Error('não há relevo')
  const mudou = oQueMudou(velha, nova)
  if (mudou === null) throw new Error('é o mesmo mapa')
  expect(mudou.blocos.length).toBeGreaterThan(0)
  expect(mudou.blocos.length).toBeLessThanOrEqual(12)
  const doPintor = comOsPedacos(comOsPedacos(null, empacotar(velha, blocosDaCena(velha))), empacotar(nova, mudou.blocos))
  for (const lista of listasDoFio(nova)) expect(primeiraDiferente(doPintor[lista], nova[lista]), lista).toBe(-1)

  // Ela viu um bloco só, no pé da montanha: a volta dele basta, e não o mapa até a outra ponta.
  const M = malhaDoPiso(piso, medida)
  const NO_BLOCO = LADO_DO_BLOCO * LADO_DO_BLOCO
  const [coluna, linha] = [30, 31]
  const celulas = Array.from({ length: NO_BLOCO }, (_, c) => (linha * LADO_DO_BLOCO + Math.floor(c / LADO_DO_BLOCO)) * medida.L + coluna * LADO_DO_BLOCO + (c % LADO_DO_BLOCO))
  const visto = gravarBlocoVisto(`${coluna},${linha}`, { alturas: Uint8Array.from(celulas, (q) => alturaDaCelula(M, q)), resto: Uint8Array.from(celulas, (q) => restoDaCelula(M, q)) })
  const dela = malhaVista([visto], { passagens: [] }, medida)
  expect(celulas.some((q) => dela.H[q] !== 0)).toBe(true)
  expect(celulas.findIndex((q) => dela.H[q] !== M.H[q])).toBe(-1)
  expect(vivosDe(dela).vivo.filter((v) => v === 1).length).toBeLessThanOrEqual(49)
})
