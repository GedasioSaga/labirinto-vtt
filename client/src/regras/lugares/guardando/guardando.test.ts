/**
 * REFAZER GUARDANDO: o que o mestre mexeu num lugar pronto fica, o que ele apagou não volta, e o segundo Refazer continua sabendo o que é dele. Vale com
 * outro arranjo no mesmo terreno, com outro tamanho, e na cena pronta com os lugares que nasceram nela.
 */
import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../../../lib/mapFactory'
import { deserializeMap, serializeMap } from '../../../lib/mapFile'
import { pointInPolygonInclusive } from '../../../lib/roomNesting'
import { criarMovel } from '../../../lib/mobilia'
import type { MapData, Prop } from '../../../types/map'
import { TIPOS_DE_CENA, TIPOS_DE_LUGAR, type EscolhasDoLugar, type LugarNoMapa } from '../../../types/mapa/lugares'
import { cenaMexida, comACena, ehUmaCena } from '../../cenaPronta/cenas'
import { cenaGuardando } from '../../cenaPronta/guardando'
import { comOLugar, deNovo, pecasMexidas } from '../montar'
import { refeitoGuardando } from './lugar'

const GRADE = 64
const contador = (): (() => string) => {
  let n = 0
  return () => `p${(n += 1)}`
}
const escolhasDe = (tipo: EscolhasDoLugar['tipo'], muda: Partial<EscolhasDoLugar> = {}): EscolhasDoLugar => ({ tipo, tamanho: 'medio', cor: 'vinho', entrada: 0, gente: 'media', semente: 7, ...muda })
function feito<T extends { readonly lugar: LugarNoMapa }>(posto: T | string | null): T {
  if (posto === null || typeof posto === 'string') throw new Error(`não fez: ${posto ?? 'não coube'}`)
  return posto
}
const objeto = (map: MapData, id: string): Prop | undefined => map.props.find((p) => p.id === id)
const quantos = (map: MapData, { pecas }: LugarNoMapa, mobilia: string | undefined): number => {
  const ids = new Set(pecas.map((p) => p.id))
  return map.props.filter((p) => ids.has(p.id) && p.mobilia === mobilia).length
}

describe('refazer guardando o que o mestre mexeu', () => {
  it.each(TIPOS_DE_LUGAR)('%s: outro arranjo, e de novo outro: o puxado fica, o apagado não volta, o resto é como o botão faz', (tipo) => {
    const novoId = contador()
    const posto = feito(comOLugar(createEmptyMap('m', 'm', 160, 160, GRADE), 0, escolhasDe(tipo), { em: [40, 40] }, novoId))
    const soltos = posto.lugar.pecas.filter((p) => p.tipo === 'objeto' && p.id !== posto.lugar.placa)
    const [puxado, apagado] = [soltos[0].id, soltos[soltos.length - 1].id]
    const tipoDoApagado = objeto(posto.map, apagado)?.mobilia
    const mexido: MapData = { ...posto.map, props: posto.map.props.filter((p) => p.id !== apagado).map((p) => (p.id === puxado ? { ...p, mobiliaCor: '#123456', x: p.x + 20 } : p)) }
    let [map, lugar] = [mexido, posto.lugar]
    for (const semente of [99, 4321]) {
      const novo = feito(refeitoGuardando(map, lugar.id, { semente }, novoId))
      expect(objeto(novo.map, puxado), 'o que ele puxou continua, com a cor que ele deu').toMatchObject({ mobiliaCor: '#123456' })
      expect(objeto(novo.map, apagado), 'o que ele apagou não volta').toBeUndefined()
      const deFabrica = deNovo(novo.map, novo.lugar)
      const nasceriam = quantos(deFabrica.map, deFabrica.lugar, tipoDoApagado)
      if (tipoDoApagado !== objeto(posto.map, puxado)?.mobilia) expect(quantos(novo.map, novo.lugar, tipoDoApagado), 'um a menos do que o arranjo teria').toBe(Math.max(0, nasceriam - 1))
      expect(pecasMexidas(novo.map, novo.lugar), 'as peças novas não contam como mexidas').toBe(nasceriam === 0 ? 1 : 2)
      map = deserializeMap(serializeMap(novo.map))
      lugar = feito({ lugar: map.lugares?.[0] ?? novo.lugar }).lugar
    }
  })

  it('circo maior: a barraca levada, a mesa dentro dela, a parede pintada e a árvore apagada', () => {
    const novoId = contador()
    const posto = feito(comOLugar(createEmptyMap('m', 'm', 200, 200, GRADE), 0, escolhasDe('circo', { tamanho: 'pequeno' }), { em: [60, 60] }, novoId, { nome: 'CIRCO DELE' }))
    const salas = posto.map.regions.filter((r) => r.parentId === undefined)
    const lona = salas.find((r) => r.room?.name === 'CIRCO DELE')
    const outra = salas.find((r) => r.id !== lona?.id)
    if (lona === undefined) throw new Error('o circo nasceu sem a lona')
    const anda = (p: { readonly x: number; readonly y: number }) => ({ x: p.x + GRADE, y: p.y })
    const meio = { x: lona.points.reduce((s, p) => s + p.x, 0) / lona.points.length, y: lona.points.reduce((s, p) => s + p.y, 0) / lona.points.length }
    const mesa = { ...criarMovel('mesa', anda(meio), GRADE, 'mesa-dele') }
    const arvore = posto.map.carimbos?.[0]
    const mexido: MapData = {
      ...posto.map, carimbos: posto.map.carimbos?.filter((c) => c.id !== arvore?.id), props: [...posto.map.props, mesa], regions: posto.map.regions.map((r) => (r.id === lona.id ? { ...r, points: r.points.map(anda) } : r)),
      walls: posto.map.walls.map((w) => (w.regionId === lona.id ? { ...w, x1: w.x1 + GRADE, x2: w.x2 + GRADE } : w.regionId !== undefined && w.regionId === outra?.id ? { ...w, color: '#00ff00' } : w)),
    }
    const novo = feito(refeitoGuardando(mexido, posto.lugar.id, { tamanho: 'grande' }, novoId))
    const [ficou, dele] = [novo.map.regions.find((r) => r.id === lona.id), objeto(novo.map, 'mesa-dele')]
    if (ficou === undefined || dele === undefined) throw new Error('a lona ou a mesa dele se perdeu')
    const largura = (r: { readonly points: readonly { readonly x: number }[] }): number => Math.max(...r.points.map((p) => p.x)) - Math.min(...r.points.map((p) => p.x))
    expect(largura(ficou), 'a lona é a dele, do tamanho dela').toBeCloseTo(largura(lona), 1)
    expect(pointInPolygonInclusive(dele, ficou.points), 'a mesa continua dentro da lona').toBe(true)
    const daLona = novo.map.walls.filter((w) => w.regionId === lona.id)
    expect(daLona.length).toBe(posto.map.walls.filter((w) => w.regionId === lona.id).length)
    for (const p of ficou.points) expect(p.x >= novo.lugar.x - GRADE && p.x <= novo.lugar.x + novo.lugar.largura + GRADE && p.y >= novo.lugar.y - GRADE && p.y <= novo.lugar.y + novo.lugar.altura + GRADE, 'dentro do terreno novo').toBe(true)
    if (outra !== undefined) expect(novo.map.walls.some((w) => w.regionId === outra.id && w.color === '#00ff00'), 'a parede pintada continua pintada').toBe(true)
    expect(arvore === undefined || novo.map.carimbos?.some((c) => c.id === arvore.id) !== true).toBe(true)

    // De novo e de novo, salvando e abrindo no meio: o que o botão arrumou em volta da lona não passa a ser dele, e o arranjo não vai minguando.
    const dele1 = pecasMexidas(novo.map, novo.lugar)
    let [map, lugar] = [novo.map, novo.lugar]
    for (const muda of [{ semente: 99 }, { entrada: 1 }, { semente: 4321 }, { entrada: 2 }] as const) { // as const: entradas do lugar, e não números quaisquer
      const outro = feito(refeitoGuardando(map, lugar.id, muda, novoId))
      map = deserializeMap(serializeMap(outro.map))
      lugar = feito({ lugar: map.lugares?.[0] ?? outro.lugar }).lugar
      expect(pecasMexidas(map, lugar), `${JSON.stringify(muda)}: só o que é dele conta`).toBe(dele1)
      expect(pointInPolygonInclusive(objeto(map, 'mesa-dele') ?? { x: 0, y: 0 }, map.regions.find((r) => r.id === lona.id)?.points ?? []), 'a mesa segue na lona').toBe(true)
    }
  })

  it.each(TIPOS_DE_CENA)('%s: a cena de novo, com o que ele mexeu nela e nos lugares de dentro', (tipo) => {
    const novoId = contador()
    const posta = feito(comACena(createEmptyMap('m', 'm', 60, 60, GRADE), 0, { ...escolhasDe(tipo), tipo }, { alvo: { x: 1000, y: 1000 } }, novoId))
    const cena = posta.lugar
    if (!ehUmaCena(cena)) throw new Error('não é uma cena')
    const todas = [cena, ...(posta.map.lugares ?? []).filter((l) => cena.dentro?.includes(l.id) === true)]
    const mexer = todas.map((l) => l.pecas.filter((p) => p.tipo === 'objeto' && p.id !== l.placa)).filter((lista) => lista.length > 1)
    const [puxados, apagados] = [new Set(mexer.map((lista) => lista[0].id)), new Set(mexer.map((lista) => lista[lista.length - 1].id))]
    const mexido: MapData = { ...posta.map, props: posta.map.props.filter((p) => !apagados.has(p.id)).map((p) => (puxados.has(p.id) ? { ...p, x: p.x + 20 } : p)) }
    const eram = cenaMexida(mexido, cena)
    expect(eram).toBe(puxados.size + apagados.size)
    const nova = feito(cenaGuardando(mexido, cena, { hora: 'noite' }, novoId))
    for (const id of puxados) expect(objeto(nova.map, id)?.x).toBe(objeto(mexido, id)?.x)
    for (const id of apagados) expect(objeto(nova.map, id)).toBeUndefined()
    expect(nova.map.props.length).toBe(mexido.props.length)
    expect(nova.map.lugares?.length).toBe(mexido.lugares?.length)
    if (ehUmaCena(nova.lugar)) expect(cenaMexida(nova.map, nova.lugar), 'só o que era dele conta').toBe(eram)
  })
})
