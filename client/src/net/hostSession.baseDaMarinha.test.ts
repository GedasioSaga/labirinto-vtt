import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { ESCOLHAS_DE_FABRICA } from '../regras/marinha/escolhas'
import { comABase } from '../regras/marinha/montar'
import { plantaDaBase } from '../regras/marinha/planta'
import type { MapData, Token } from '../types/map'
import type { EscolhasDaBase } from '../types/mapa/marinha'
import { createHostSession, type HostWorld } from './hostSession'
import type { HostMessage } from './protocol'

/**
 * A BASE DA MARINHA pelo PACOTE REAL. Do portão a jogadora recebe a muralha e o pórtico com o nome, e nada do que está por dentro: nem móvel, nem
 * cela, nem a gente, nem o que há no pátio atrás do muro. Em cima da muralha, o pátio. Dentro da prisão, a cela. A lista das bases, as escolhas
 * e a semente nunca saem.
 */

const CODE = 'AB12CD'
const ESCOLHAS: EscolhasDaBase = { ...ESCOLHAS_DE_FABRICA, tipo: 'fortaleza', jeito: 'aneis', semente: 918273, predios: { prisao: 1 }, guarnicao: 30 }

let n = 0
const posta = comABase(createEmptyMap('cena-base', 'Base', 60, 60, 50), 0, ESCOLHAS, plantaDaBase(ESCOLHAS), { x: 1500, y: 1500 }, () => `peca-${(n += 1)}`, 'Forte do Teste')
if (posta === null) throw new Error('a base não coube')
const { map } = posta
const peca = (tipo: string): { readonly x: number; readonly y: number } => {
  const p = map.props.find((q) => q.mobilia === tipo)
  if (p === undefined) throw new Error(`a base não tem ${tipo}`)
  return p
}

/** Tudo o que sai pelo fio para uma jogadora com a ficha em `em`, e o último mapa que ela recebeu. */
function oQueSai(em: { readonly x: number; readonly y: number }): { readonly fio: string; readonly recebido: MapData | undefined } {
  const heroi: Token = { id: 'heroi', characterId: null, name: 'Heroi', x: em.x, y: em.y, size: 1, image: null }
  const mundo: HostWorld = { open: { sceneId: 'cena', name: 'Base', map: { ...map, tokens: [heroi] } }, background: [] }
  let k = 0
  const s = createHostSession({ code: CODE, visionRadius: 3000, now: () => 1_000_000, randomId: () => `id-${(k += 1)}` })
  const entrada = s.handleMessage('c1', { type: 'join', code: CODE, name: 'Ana' }, mundo).outbound
  const bemVinda = entrada[0]?.msg
  if (bemVinda?.type !== 'welcome') throw new Error('esperava welcome')
  s.assignToken(bemVinda.playerId, 'heroi')
  const saida = s.broadcast(mundo).outbound
  const comMapa = saida.map((o) => o.msg).filter((m): m is Extract<HostMessage, { type: 'snapshot' | 'delta' }> => m.type === 'snapshot' || m.type === 'delta')
  return { fio: JSON.stringify([...entrada, ...saida]), recebido: JSON.parse(JSON.stringify(comMapa[comMapa.length - 1] ?? {})).map }
}
const NO_PATIO: ReadonlySet<string> = new Set(['estatuaDoAlmirante', 'obstaculosDeTreino', 'posteDeAltoFalantes', 'sireneDeAlarme', 'holofoteDeVigia', 'pilhaDeBalasDeCanhao', 'laranjeiraEmCanteiro', 'bancoDePraca', 'sacosDeAreia', 'geradorDeFora', 'caixaDAguaElevada'])
const tipos = (m: MapData | undefined): (string | undefined)[] => (m?.props ?? []).map((p) => p.mobilia)

describe('a base da Marinha na tela da jogadora', () => {
  it('do portão chegam a muralha e o nome, e nada de dentro; do alto da muralha, o pátio; na prisão, a cela; a lista e a semente, nunca', () => {
    const portico = peca('porticoDeEntrada')
    const portao = oQueSai({ x: portico.x, y: portico.y + 80 })
    expect(tipos(portao.recebido)).toEqual(expect.arrayContaining(['muralhaTorre', 'porticoDeEntrada']))
    expect(portao.fio).toContain('Forte do Teste')
    for (const tipo of ['catreDeFerro', 'beliche', 'estatuaDoAlmirante']) expect(tipos(portao.recebido), `${tipo} visto do portão`).not.toContain(tipo)
    expect(portao.recebido?.gente ?? [], 'a gente vista do portão').toEqual([])

    const noAlto = oQueSai(map.props.filter((p) => p.mobilia === 'muralhaReta').reduce((m, p) => (Math.hypot(p.x - portico.x, p.y - portico.y) < Math.hypot(m.x - portico.x, m.y - portico.y) ? p : m)))
    // Qual peça do pátio aparece muda com a planta: o que vale é o alto mostrar bem mais do que o portão.
    const doPatio = (m: MapData | undefined): number => tipos(m).filter((t) => t !== undefined && NO_PATIO.has(t)).length
    expect(doPatio(noAlto.recebido), 'o pátio visto do alto').toBeGreaterThan(doPatio(portao.recebido) + 2)
    expect(tipos(noAlto.recebido), 'a cama da cela vista do alto').not.toContain('catreDeFerro')

    const cama = peca('catreDeFerro')
    expect(tipos(oQueSai({ x: cama.x, y: cama.y }).recebido)).toContain('catreDeFerro')

    for (const { fio } of [portao, noAlto]) for (const isca of ['918273', '"basesDaMarinha"', '"guarnicao"', '"canhoesDeQuem"', '"alturaDoAndar"']) expect(fio, isca).not.toContain(isca)
  })
})
