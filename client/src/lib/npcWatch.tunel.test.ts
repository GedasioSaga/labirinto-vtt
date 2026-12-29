/**
 * O MORRO ENTRE O GUARDA E O TREM (28/12/2026, `regras/ferrovia/naCena.ts`): quem vai no trem por dentro do túnel e quem está em pé no
 * morro não se veem, nem no olhar do mestre, nem na suspeita, nem na tela dela. No mesmo trem, fora do túnel ou na linha oculta a céu
 * aberto, tudo como sempre. E o trem que a leva não conta como passo dela.
 */
import { describe, expect, it } from 'vitest'
import type { MapData, Token, Trilho } from '../types/map'
import { createEmptyMap } from './mapFactory'
import { guardSightings } from './npcWatch'
import { andarDosJogadores, novoCaminhoDosJogadores } from './vida/caminhoDosJogadores'
import { guardaNaTelaDela } from './vida/furtividade'
import { olhosNaCena } from './vida/olhosNaCena'

const G = 50
const ficha = (id: string, x: number, extra: Partial<Token> = {}): Token => ({ id, characterId: null, name: id, x: x * G, y: 5 * G, size: 1, image: null, ...extra })
const OLHAR: Partial<Token> = { vigia: { direcao: 0, abertura: 90, alcance: 6 }, vida: { jeito: 'guarda' } }

const MORRO: Partial<Trilho> = { trechos: [{ jeito: 'tunel', de: 0, ate: 30 }] }

/** O guarda olha para o leste, e a Ana está a três casas dele, os dois em cima da linha. `guarda` e `ana`: o trem em que cada um vai escondido. */
function cena(guarda?: string, ana?: string, linha = MORRO): MapData {
  const no = (trem: string | undefined): Partial<Token> => (trem === undefined ? {} : { noTunel: trem })
  return {
    ...createEmptyMap('m', 'M', 40, 20, G),
    trilhos: [{ id: 'l', tipo: 'carga', bitola: 1.4, pontos: Array.from({ length: 31 }, (_, i) => ({ x: i * G, y: 5 * G })), ...linha }],
    // A locomotiva vai da casa 2 à 12: os dois estão nela.
    trens: ['t', 'u'].map((id) => ({ id, trilho: 'l', pos: 10.6, sentido: 1, velocidade: 6, vagoes: [{ id: `v-${id}`, tipo: 'diesel' }] })),
    tokens: [ficha('guarda', 5, { ...OLHAR, ...no(guarda) }), ficha('ana', 8, no(ana))],
  }
}

/** A mesma cena com o guarda só de vigia: no jeito Guarda a vigia da ficha se cala (`tokenWatchOf`), e a conta dela é a de quem só vigia. */
const soDeVigia = (map: MapData): MapData => ({ ...map, tokens: map.tokens.map(({ vida: _vida, ...f }) => f) })

/** Quem se vê, pelas contas que respondem por isso. */
function seVeem(map: MapData): { doMestre: boolean; naSuspeita: boolean; naTelaDela: boolean } {
  const [guarda, ana] = map.tokens
  const olhos = olhosNaCena({
    map, fichas: new Map([['guarda', { sala: null, alvo: null, esperaAte: 0, ang: 0 }]]), suspeitas: new Map(), ouvidos: new Map(), jogadores: new Map([['ana', { andouCasas: 1, casasEm3s: 3 }]]), figurantes: [],
    agora: 1000, dtMs: 200, avisos: { marcas: [], ondas: [] },
  })
  return { doMestre: guardSightings(soDeVigia(map), new Set(['ana'])).length > 0, naSuspeita: olhos.vendo.get('guarda')?.has('ana') === true, naTelaDela: guardaNaTelaDela(map, ana, guarda) }
}

describe('o morro entre o guarda e o trem', () => {
  it('quem está no túnel e quem está no morro não se veem; no mesmo trem e fora do túnel, sim; e a viagem não conta como passo', () => {
    const veem = { doMestre: true, naSuspeita: true, naTelaDela: true }
    const nada = { doMestre: false, naSuspeita: false, naTelaDela: false }
    expect.soft(seVeem(cena()), 'os dois fora').toEqual(veem)
    expect.soft(seVeem(cena(undefined, 't')), 'ela no túnel, ele no morro').toEqual(nada)
    expect.soft(seVeem(cena('t')), 'ele no túnel, ela no morro').toEqual(nada)
    expect.soft(seVeem(cena('t', 't')), 'no mesmo trem').toEqual(veem)
    expect.soft(seVeem(cena('t', 'u')), 'em trens diferentes').toEqual(nada)
    // Na linha oculta sem morro não há pedra entre eles, com a mesma marca na ficha.
    for (const [ele, ela] of [[undefined, 't'], ['t', undefined], ['t', 'u']]) expect.soft(seVeem(cena(ele, ela, { secret: true })), `linha oculta: ${ele} e ${ela}`).toEqual(veem)
    // A marca de um trem que saiu do mapa não vale.
    expect.soft(seVeem({ ...cena(undefined, 't'), trens: [] }), 'trem apagado').toEqual(veem)

    // Levada pelo trem no túnel ela não anda; ao sair, o tanto que o trem a levou lá dentro também não vira passo.
    const caminho = novoCaminhoDosJogadores()
    const passo = (x: number, noTunel: string | undefined, t: number): number | undefined => {
      const map = cena(undefined, noTunel)
      const levada: MapData = { ...map, tokens: map.tokens.map((f) => (f.id === 'ana' ? { ...f, x: x * G } : f)) }
      return andarDosJogadores(caminho, 's', levada, new Set(['ana']), t).get('ana')?.casasEm3s
    }
    expect.soft([passo(8, undefined, 0), passo(10, undefined, 200)], 'a pé').toEqual([0, 2])
    expect.soft([passo(14, 't', 4000), passo(18, 't', 4200)], 'no túnel').toEqual([0, 0])
    expect.soft([passo(18, undefined, 4400), passo(19, undefined, 4600)], 'saiu do túnel').toEqual([0, 1])
  })
})
