import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { comOTipoDeMega, MEGA_DE_FABRICA } from '../regras/megaestruturas/escolhas'
import { comAMega } from '../regras/megaestruturas/montar'
import { plantaDaMega } from '../regras/megaestruturas/planta'
import type { MapData, Token } from '../types/map'
import type { EscolhasDaMega, TipoDeMega } from '../types/mapa/megaestruturas'
import { createHostSession, type HostWorld } from './hostSession'
import type { HostMessage } from './protocol'

/**
 * AS MEGAESTRUTURAS pelo PACOTE REAL. Na ponte da torre a jogadora recebe a ponte, o poço e o que está na beira, e nada de dentro: nem a máquina
 * do salão, nem o que há nos outros andares. Dentro, só o andar dela. A lista, as escolhas, a semente e o nome longe da placa nunca saem.
 */
const CODE = 'AB12CD'
const NOME = 'Torre do Teste'

function mapaCom(tipo: TipoDeMega, muda: Partial<EscolhasDaMega>): MapData {
  let n = 0
  const escolhas: EscolhasDaMega = { ...comOTipoDeMega(MEGA_DE_FABRICA, tipo), tamanho: 'pequena', semente: 918273, hora: 'dia', ...muda }
  const posta = comAMega(createEmptyMap('cena-mega', 'Mega', 60, 60, 50), 0, escolhas, plantaDaMega(escolhas), { x: 1500, y: 1500 }, () => `peca-${(n += 1)}`, NOME)
  if (posta === null) throw new Error('a megaestrutura não coube')
  return posta.map
}

/** Tudo o que sai pelo fio para uma jogadora com a ficha em `em`, e o último mapa que ela recebeu. */
function oQueSai(map: MapData, em: { readonly x: number; readonly y: number; readonly piso?: number }): { readonly fio: string; readonly recebido: MapData | undefined } {
  const heroi: Token = { id: 'heroi', characterId: null, name: 'Heroi', x: em.x, y: em.y, size: 1, image: null, ...((em.piso ?? 0) === 0 ? {} : { piso: em.piso }) }
  const mundo: HostWorld = { open: { sceneId: 'cena', name: 'Mega', map: { ...map, tokens: [heroi] } }, background: [] }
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
const tipos = (m: MapData | undefined): (string | undefined)[] => (m?.props ?? []).map((p) => p.mobilia)
const NUNCA = ['918273', '"megaestruturas"', '"andares"', '"canhoesDeQuem"', '"chamines"', '"mexe"', '"cortaAgua"', '"automacao"']

describe('as megaestruturas na tela da jogadora', () => {
  it('na ponte da torre chegam a ponte e o poço, e nada de dentro nem dos outros andares; no salão, as máquinas dele; a lista e a semente, nunca', () => {
    const map = mapaCom('torreFabrica', {})
    const peca = (tipo: string) => {
      const p = map.props.find((q) => q.mobilia === tipo)
      if (p === undefined) throw new Error(`a torre não tem ${tipo}`)
      return p
    }
    // A ponte do norte: a placa com o nome fica na beira do sul, atrás da torre.
    const doNorte = map.props.filter((p) => p.mobilia === 'ponteDeTrelica').reduce((m, p) => (p.y < m.y ? p : m))
    const naPonte = oQueSai(map, doNorte)
    expect(tipos(naPonte.recebido)).toEqual(expect.arrayContaining(['ponteDeTrelica', 'chamineIndustrial', 'geiserDeVapor']))
    expect(naPonte.recebido?.abismos?.length ?? 0, 'o poço visto da ponte').toBeGreaterThan(0)
    for (const tipo of ['turbogerador', 'fornoDeFundicao', 'caldeiraColossal', 'consoleDeControle', 'mesaDeMapas', 'circuloDePouso', 'dirigivelPequeno']) expect(tipos(naPonte.recebido), `${tipo} visto da ponte`).not.toContain(tipo)

    const turbina = peca('turbogerador')
    const noSalao = oQueSai(map, { x: turbina.x, y: turbina.y - 75 })
    expect(tipos(noSalao.recebido)).toContain('turbogerador')
    for (const tipo of ['fornoDeFundicao', 'mesaDeMapas', 'circuloDePouso']) expect(tipos(noSalao.recebido), `${tipo} visto do salão`).not.toContain(tipo)

    for (const { fio } of [naPonte, noSalao]) for (const isca of [...NUNCA, NOME]) expect(fio, isca).not.toContain(isca)
  })

  it('na galeria da barragem chegam as turbinas do salão ao lado, e nada do alto da parede; na estrada do vale, a parede, e nada da galeria', () => {
    const map = mapaCom('barragem', { andares: 3, comportas: 2 })
    const dinamo = map.props.find((p) => p.mobilia === 'dinamoGigante')
    const placa = map.props.find((p) => p.mobilia === 'letreiroDeco')
    if (dinamo === undefined || placa === undefined) throw new Error('a barragem não tem dínamo ou placa')
    const naGaleria = oQueSai(map, { x: dinamo.x + 285, y: dinamo.y, piso: -1 })
    expect(tipos(naGaleria.recebido)).toContain('dinamoGigante')
    for (const tipo of ['barragemReta', 'canhaoDeBarragem', 'comporta', 'caminhaoAntigo', 'ventiladorGigante']) expect(tipos(naGaleria.recebido), `${tipo} visto da galeria`).not.toContain(tipo)

    const noVale = oQueSai(map, { x: placa.x, y: placa.y + 100 })
    expect(tipos(noVale.recebido)).toEqual(expect.arrayContaining(['paramentoDaBarragem', 'barragemReta']))
    for (const tipo of ['dinamoGigante', 'alavancaDeParede', 'mesaDeComando', 'ventiladorGigante']) expect(tipos(noVale.recebido), `${tipo} visto do vale`).not.toContain(tipo)
    for (const { fio } of [naGaleria, noVale]) for (const isca of [...NUNCA, '"comportas"']) expect(fio, isca).not.toContain(isca)
  })
})
