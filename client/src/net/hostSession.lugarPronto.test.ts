import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { corridaNaTela } from '../regras/corrida/corrida'
import { comOLugar, plantaDoLugar, virarPonto } from '../regras/lugares/montar'
import type { MapData, Token } from '../types/map'
import type { EscolhasDoLugar } from '../types/mapa/lugares'
import { createHostSession, type HostWorld } from './hostSession'
import type { HostMessage } from './protocol'

/**
 * O LUGAR PRONTO pelo PACOTE REAL: a jogadora recebe as peças de sempre, e nunca a lista dos lugares, a semente, a gente de fundo nem a zona dela.
 * Do lado de fora da lona não chega nada do que está embaixo; lá dentro, chega.
 */

const CODE = 'AB12CD'
const G = 50
const ESCOLHAS: EscolhasDoLugar = { tipo: 'circo', tamanho: 'medio', cor: 'azul', entrada: 0, gente: 'cheia', semente: 918273 }
const DE_DENTRO = ['picadeiro', 'arquibancadaEmArco']

let n = 0
const posto = comOLugar(createEmptyMap('cena-circo', 'Circo', 60, 60, G), 0, ESCOLHAS, { em: [12, 12] }, () => `peca-${(n += 1)}`, { zona: 'zona-secreta-do-parque' })
if (posto === null) throw new Error('o circo não coube')
const { map, lugar } = posto
const planta = plantaDoLugar(ESCOLHAS)
const no = (p: readonly [number, number]): { x: number; y: number } => {
  const [x, y] = virarPonto(planta, ESCOLHAS.entrada, p)
  return { x: lugar.x + x * G, y: lugar.y + y * G }
}

/** Tudo o que sai pelo fio para uma jogadora com a ficha em `em`, e o último mapa que ela recebeu. */
function oQueSai(em: { x: number; y: number }, comPorta: boolean, daCena: MapData = map): { readonly fio: string; readonly recebido: MapData | undefined } {
  const heroi: Token = { id: 'heroi', characterId: null, name: 'Heroi', ...em, size: 1, image: null }
  const cena: MapData = { ...daCena, tokens: [heroi], walls: daCena.walls.map((w) => (w.door === null ? w : { ...w, door: { ...w.door, open: comPorta } })) }
  const mundo: HostWorld = { open: { sceneId: 'cena', name: 'Cidade', map: cena }, background: [] }
  let k = 0
  const s = createHostSession({ code: CODE, visionRadius: 2000, now: () => 1_000_000, randomId: () => `id-${(k += 1)}` })
  const entrada = s.handleMessage('c1', { type: 'join', code: CODE, name: 'Ana' }, mundo).outbound
  const bemVinda = entrada[0]?.msg
  if (bemVinda?.type !== 'welcome') throw new Error('esperava welcome')
  s.assignToken(bemVinda.playerId, 'heroi')
  const saida = s.broadcast(mundo).outbound
  const comMapa = saida.map((o) => o.msg).filter((m): m is Extract<HostMessage, { type: 'snapshot' | 'delta' }> => m.type === 'snapshot' || m.type === 'delta')
  return { fio: JSON.stringify([...entrada, ...saida]), recebido: JSON.parse(JSON.stringify(comMapa[comMapa.length - 1] ?? {})).map }
}

describe('o lugar pronto na tela da jogadora', () => {
  const tipos = (m: MapData | undefined): (string | undefined)[] => (m?.props ?? []).map((p) => p.mobilia)

  it('de fora chega a lona e o portal, e nada do que está embaixo; de dentro, o picadeiro; os segredos do lugar, nunca', () => {
    const fora = oQueSai(no(planta.entrada), false)
    expect(tipos(fora.recebido)).toContain('portalDoPasseio')
    expect(fora.recebido?.regions.some((r) => r.room?.modeloDoTeto === 'lona')).toBe(true)
    for (const tipo of DE_DENTRO) expect(tipos(fora.recebido), `${tipo} visto de fora`).not.toContain(tipo)

    const meio = map.props.find((p) => p.mobilia === 'picadeiro')
    if (meio === undefined) throw new Error('circo sem picadeiro')
    const dentro = oQueSai({ x: meio.x, y: meio.y }, true)
    for (const tipo of DE_DENTRO) expect(tipos(dentro.recebido), `${tipo} visto de dentro`).toContain(tipo)

    for (const { fio } of [fora, dentro]) {
      for (const isca of ['918273', '"lugares"', 'zona-secreta-do-parque', 'Porta do circo', '"gente"', '"daCidade"']) expect(fio, isca).not.toContain(isca)
    }
  })

  it('com a largada dada, chega onde cada animal está nos próximos 4 s, e nunca quem ganha, a semente nem o tempo', () => {
    const corre: EscolhasDoLugar = { tipo: 'pistaDeCorrida', tamanho: 'medio', cor: 'azul', entrada: 0, gente: 'cheia', semente: 918273 }
    const feita = comOLugar(createEmptyMap('cena-pista', 'Pista', 80, 70, G), 0, corre, { em: [12, 12] }, () => `peca-${(n += 1)}`)
    if (feita === null) throw new Error('a pista não coube')
    const corrida = { animais: 5, voltas: 3, segundos: 31, vencedor: 4, semente: 736455 }
    const largada = { n: 1, desde: 987_654_321, passo: 3, corrida }
    const cena: MapData = { ...feita.map, props: feita.map.props.map((p) => (p.mobilia === 'corridaDeAnimais' ? { ...p, corrida: { ...corrida, semente: 736456 }, largada } : p)) }
    const planta = plantaDoLugar(corre)
    const { fio, recebido } = oQueSai({ x: feita.lugar.x + planta.entrada[0] * G, y: feita.lugar.y + (planta.entrada[1] - 1) * G }, true, cena)
    const pista = recebido?.props.find((p) => p.mobilia === 'corridaDeAnimais')
    expect(pista?.corridaNaTela).toEqual(corridaNaTela(largada))
    expect(pista?.corridaNaTela?.nos.map((dele) => dele.length)).toEqual([5, 5, 5, 5, 5])
    for (const isca of ['918273', '736455', '736456', '987654321', '"vencedor"', '"corrida"', '"largada"', '"segundos":31', '"lugares"', '"gente"']) expect(fio, isca).not.toContain(isca)
  })
})
