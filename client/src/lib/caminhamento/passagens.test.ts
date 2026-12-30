/**
 * A PONTE NO CAMINHO DE QUEM ANDA: do vale ao outro alto num pedido só, para a ficha que anda sozinha e para o clique da jogadora.
 * O alto do leste não tem escada: só se chega lá pela do oeste e pela ponte.
 */
import { describe, expect, it } from 'vitest'
import type { Point } from '../../pixi/world'
import { celula, gravarMancha } from '../../regras/relevo/celulas'
import { relevosDoMapa } from '../../regras/relevo/dePe'
import { CARA_PADRAO } from '../../regras/relevo/medidas'
import { encaixarPonte, lancesNaLinha } from '../../regras/relevo/passagens'
import { comAsPontes } from '../../regras/relevo/altura'
import { linhaDaAgua } from '../../regras/relevo/noMapa'
import type { Agua, MapData, Token } from '../../types/map'
import type { AlturasDoPiso, FormaDoRelevo } from '../../types/mapa/relevo'
import { planejarCaminhada } from '../cliqueParaAndar'
import type { KnownArea } from '../knownPath'
import { createHostSession } from '../../net/hostSession'
import { createEmptyMap } from '../mapFactory'
import { validateTokenMove } from '../moveValidation'
import { darPassoDaPatrulha, ligarPatrulha, moverPatrulhas, passosDaRota } from '../patrulhaAndando'
import type { Andarilho } from './andarilho'
import { motorImediato, TiqueDosNpcs } from './tiqueDosNpcs'

const G = 50
type Lugar = readonly [x: number, y: number]
type Caixa = readonly [x0: number, y0: number, x1: number, y1: number]

const ficha = (id: string, [x, y]: Lugar): Token => ({ id, characterId: null, name: id, x: x * G, y: y * G, size: 1, image: null })
function com(map: MapData, forma: (id: string) => FormaDoRelevo): MapData {
  const antes: AlturasDoPiso = map.alturas?.[0] ?? { grade: G, proximo: 1, formas: [], cara: { ...CARA_PADRAO, veLonge: false } }
  return { ...map, alturas: [{ ...antes, proximo: antes.proximo + 1, formas: [...antes.formas, forma(`r${antes.proximo}`)] }] }
}
function sobe(map: MapData, [x0, y0, x1, y1]: Caixa): MapData {
  const celulas = gravarMancha(Array.from({ length: (y1 - y0) * 2 }, (_, j) => Array.from({ length: (x1 - x0) * 2 }, (_v, i) => celula(x0 * 2 + i, y0 * 2 + j))).flat())
  if (celulas === null) throw new Error('mancha vazia')
  return com(map, (id) => ({ id, tipo: 'pincel', sobe: 6, celulas }))
}
const malhaDe = (map: MapData): NonNullable<ReturnType<typeof relevosDoMapa>[number]>['malha'] => {
  const malha = relevosDoMapa(map).at(0)?.malha
  if (malha === undefined) throw new Error('mapa sem relevo')
  return malha
}
function comEscada(map: MapData, a: Lugar, b: Lugar): MapData {
  const { lances } = lancesNaLinha(malhaDe(map), a, b, 2, 'escada')
  if (lances.length === 0) throw new Error('a escada não coube')
  return lances.reduce((m, lance) => com(m, (id) => ({ ...lance, id, tipo: 'passagem' })), map)
}
function comPonte(map: MapData, a: Lugar, b: Lugar): MapData {
  const ponte = encaixarPonte(malhaDe(map), a, b, 'pedra')
  if (typeof ponte === 'string') throw new Error(`ponte: ${ponte}`)
  return com(map, (id) => ({ ...ponte, id, tipo: 'ponte' }))
}

const vazio: MapData = { ...createEmptyMap('m', 'Mapa', 60, 40, G), offFloor: 'free' }
const doisAltos = comEscada(sobe(sobe(vazio, [12, 14, 24, 26]), [34, 14, 46, 26]), [6, 20], [16, 20])
const comAPonte = comPonte(doisAltos, [21, 20], [37, 20])
const NO_VALE: Lugar = [4, 26]
const NO_LESTE: Lugar = [42, 17]

/** Leva cada ficha ao destino dela, um tique por vez, e devolve o rastro. `troca` muda o destino no meio. */
function andar(map: MapData, destinos: Readonly<Record<string, Lugar>>, troca?: { readonly quando: (t: Token) => boolean; readonly para: Lugar }): { map: MapData; rastro: Token[]; chegaram: string[] } {
  const motor = motorImediato()
  const trechos = new Map<string, Andarilho>()
  const alvo = new Map<string, Point>(Object.entries(destinos).map(([id, [x, y]]) => [id, { x: x * G, y: y * G }]))
  const chegaram = new Set<string>()
  const rastro: Token[] = []
  let agora = map
  for (let n = 0; n < 900 && chegaram.size < alvo.size; n += 1) {
    const tique = new TiqueDosNpcs(motor, n * 100)
    const onde = new Map<string, Point>()
    for (const [id, destino] of alvo) {
      if (chegaram.has(id)) continue
      const passo = tique.andar(id, 'cena', agora, id, destino, trechos.get(id), G / 4)
      if (passo === null) throw new Error('sem ficha')
      trechos.set(id, passo.andarilho)
      onde.set(id, passo.para)
      if (passo.andarilho.fim?.tipo === 'desistiu') return { map: agora, rastro, chegaram: [...chegaram] }
      if (passo.andarilho.fim?.tipo === 'chegou') chegaram.add(id)
    }
    agora = comAsPontes(agora, { ...agora, tokens: agora.tokens.map((t) => ({ ...t, ...onde.get(t.id) })) })
    rastro.push(...agora.tokens)
    const quemTroca = troca === undefined ? undefined : agora.tokens.find((t) => troca.quando(t))
    if (troca !== undefined && quemTroca !== undefined) {
      alvo.set(quemTroca.id, { x: troca.para[0] * G, y: troca.para[1] * G })
      chegaram.delete(quemTroca.id)
    }
  }
  return { map: agora, rastro, chegaram: [...chegaram] }
}
const perto = (map: MapData, id: string, [x, y]: Lugar): boolean => map.tokens.some((t) => t.id === id && Math.hypot(t.x - x * G, t.y - y * G) < 2)

/** O que a jogadora tem na tela, no vale, depois de ter passado pelos dois altos e pelo vão. */
function telaDaAna(map: MapData): MapData {
  let n = 0
  const sessao = createHostSession({ code: 'CD12AB', visionRadius: 1500, now: () => 0, randomId: () => `id-${(n += 1)}` })
  const em = (lugar: Lugar): MapData => ({ ...map, tokens: [ficha('ana', lugar)] })
  const [entrada] = sessao.handleMessage('ana', { type: 'join', code: 'CD12AB', name: 'ana' }, em(NO_VALE)).outbound
  if (entrada?.msg.type !== 'welcome') throw new Error('esperava welcome')
  sessao.assignToken(entrada.msg.playerId, 'ana')
  const telas = [[18, 20], [42, 20], [29, 6], [29, 36], NO_VALE].flatMap(([x, y]) => sessao.broadcast(em([x, y])).outbound.flatMap(({ msg }) => (msg.type === 'snapshot' ? [msg.map] : [])))
  const tela = telas.at(-1)
  if (tela === undefined) throw new Error('esperava a tela')
  return tela
}
/** Ela já passou por tudo: o que decide é o mapa que a mesa mandou. */
const TUDO: KnownArea = { explored: undefined, vision: [[{ x: 0, y: 0 }, { x: 60 * G, y: 0 }, { x: 60 * G, y: 40 * G }, { x: 0, y: 40 * G }]], concealed: [] }

describe('a ponte do relevo no caminho', () => {
  it('a ficha que anda sozinha sobe a escada e atravessa a ponte, enquanto outra passa por baixo', () => {
    // Sem a ponte não há como: é ela que leva.
    expect(andar({ ...doisAltos, tokens: [ficha('a', NO_VALE)] }, { a: NO_LESTE }).chegaram).toEqual([])
    const juntas = andar({ ...comAPonte, tokens: [ficha('a', NO_VALE), ficha('b', [29, 6])] }, { a: NO_LESTE, b: [29, 36] })
    expect([perto(juntas.map, 'a', NO_LESTE), perto(juntas.map, 'b', [29, 36])]).toEqual([true, true])
    expect([juntas.rastro.some((t) => t.id === 'a' && t.naPonte !== undefined), juntas.rastro.some((t) => t.id === 'b' && t.naPonte !== undefined)]).toEqual([true, false])
    // No meio da ponte o mestre a chama de volta ao vale: ela não pula, desce pela escada.
    const chamada = andar({ ...comAPonte, tokens: [ficha('a', NO_VALE)] }, { a: NO_LESTE }, { quando: (t) => t.naPonte !== undefined && t.x > 28 * G, para: [29, 10] })
    expect(perto(chamada.map, 'a', [29, 10])).toBe(true)
    expect(chamada.map.tokens[0].naPonte).toBe(undefined)
    expect(chamada.rastro.some((t) => t.x < 12 * G && t.y !== NO_VALE[1] * G)).toBe(true)
  }, 60_000)

  it('quem está parado embaixo da ponte não segura quem passa por cima, nem o contrário', () => {
    const MEIO: Lugar = [29, 20]
    const porCima = andar({ ...comAPonte, tokens: [ficha('a', NO_VALE), ficha('b', MEIO)] }, { a: NO_LESTE })
    expect(porCima.chegaram).toEqual(['a'])
    const [id] = malhaDe(comAPonte).pontes.map((p) => p.id)
    const porBaixo = andar({ ...comAPonte, tokens: [ficha('a', [29, 10]), { ...ficha('b', MEIO), naPonte: id }] }, { a: [29, 32] })
    // Reto, sem dar a volta em ninguém.
    expect(porBaixo.rastro.filter((t) => t.id === 'a').every((t) => Math.abs(t.x - 29 * G) < G / 4)).toBe(true)
    // Os dois na mesma altura seguem se vendo: no meio da ponte, um para o outro.
    expect(andar({ ...comAPonte, tokens: [ficha('a', NO_VALE), { ...ficha('b', MEIO), naPonte: id }] }, { a: NO_LESTE }).chegaram).toEqual([])
  }, 60_000)

  it('a patrulha atravessa pela ponte, e a macro do ponto de lá só roda quando a ficha chega nele', () => {
    const guarda: Token = {
      ...ficha('a', NO_VALE),
      npc: true,
      patrulha: { atual: 0, velocidade: 6, pontos: [{ x: NO_VALE[0] * G, y: NO_VALE[1] * G, passos: [] }, { x: NO_LESTE[0] * G, y: NO_LESTE[1] * G, passos: [{ tipo: 'falar', texto: 'Cheguei' }, { tipo: 'esperarMestre' }] }] },
    }
    const motor = motorImediato()
    let map: MapData = { ...comAPonte, tokens: [guarda] }
    let andando = ligarPatrulha(new Map(), map, 'a', 0)
    let porCima = false
    for (let n = 0; n < 900 && andando.get('a')?.esperandoMestre !== true; n += 1) {
      const tique = darPassoDaPatrulha(map, andando, n * 200, new Set(), passosDaRota, motor)
      andando = tique.andando
      map = moverPatrulhas(map, tique.movimentos)
      porCima ||= map.tokens[0].naPonte !== undefined
    }
    const [{ patrulha, fala, naPonte }] = map.tokens
    expect({ la: perto(map, 'a', NO_LESTE), atual: patrulha?.atual, fala, porCima, naPonte }).toEqual({ la: true, atual: 1, fala: 'Cheguei', porCima: true, naPonte: undefined })
  }, 60_000)

  it('um clique só leva a jogadora ao outro alto, por cima da água, e a mesa aceita cada trecho', () => {
    const agua: Agua = { id: 'rio', tipo: 'rio', pontos: [[29, 0], [29, 13], [29, 26], [29, 40]].map(([x, y]) => ({ x: x * G, y: y * G })), cor: '#3a7ca5', largura: 2, barra: true }
    const comRio: MapData = { ...com(comAPonte, (id) => ({ id, tipo: 'rio', agua: agua.id, linha: linhaDaAgua(agua, G), largura: 2 })), aguas: [agua] }
    for (const map of [comAPonte, comRio]) {
      let mesa: MapData = { ...map, tokens: [ficha('ana', NO_VALE)] }
      const plano = planejarCaminhada(telaDaAna(map), mesa.tokens[0], { x: NO_LESTE[0] * G, y: NO_LESTE[1] * G }, TUDO)
      if (plano.tipo !== 'andar') throw new Error(plano.motivo)
      for (const { x, y } of plano.trechos) {
        expect(validateTokenMove(mesa, { playerId: 'p1', tokenId: 'ana', x, y }, { p1: ['ana'] }).ok, `${x / G},${y / G}`).toBe(true)
        mesa = comAsPontes(mesa, { ...mesa, tokens: mesa.tokens.map((t) => ({ ...t, x, y })) })
      }
      expect(perto(mesa, 'ana', NO_LESTE)).toBe(true)
    }
  }, 60_000)
})
