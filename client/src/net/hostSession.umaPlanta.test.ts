/**
 * UMA PLANTA SÓ NO FIO: a que o mestre tira, leva ou traz, no relevo e na caverna, só muda na tela da jogadora quando ela vê o lugar. O que ele fez
 * longe, na zona oculta ou noutro piso dá, letra por letra, as mensagens de um mapa em que ninguém mexeu.
 */
import { expect, it } from 'vitest'
import { comCarimbos } from '../lib/carimbos'
import { createEmptyMap } from '../lib/mapFactory'
import { comMontanha, comSaloes, esperada, pegaveisDaCaverna, plantasDoRelevo, type Lugar } from '../pixi/soltas/soltas.testkit'
import { comoCarimbo, mexerNaNatural, semANatural, type SoltaNatural } from '../regras/soltas/noMapa'
import type { ConcealZone, MapData } from '../types/map'
import { createHostSession } from './hostSession'
import type { HostMessage } from './protocol'

const G = 50
const CAMPO: MapData = { ...createEmptyMap('m', 'Mapa', 90, 40, G), offFloor: 'free' }
type Passo = readonly [map: MapData, ana: Lugar]

function fio(passos: readonly Passo[], piso = 0): HostMessage[] {
  let n = 0
  const mesa = createHostSession({ code: 'CD12AB', visionRadius: 500, now: () => 0, randomId: () => `id-${(n += 1)}`, patchMinSnapshotLength: 1e9 })
  const mapas = passos.map(([map, [x, y]]): MapData => ({ ...map, tokens: [{ id: 'ana', characterId: null, name: 'ana', x: x * G, y: y * G, size: 1, image: null, ...(piso === 0 ? {} : { piso }) }] }))
  const entrada = mesa.handleMessage('ana', { type: 'join', code: 'CD12AB', name: 'ana' }, mapas[0]).outbound.map((o) => o.msg)
  const [welcome] = entrada
  if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
  mesa.assignToken(welcome.playerId, 'ana')
  return [...entrada, ...mapas.flatMap((m) => mesa.broadcast(m).outbound.map((o) => o.msg))]
}
function tela(passos: readonly Passo[]): MapData {
  const ultima = fio(passos).flatMap((m) => (m.type === 'snapshot' ? [m.map] : [])).at(-1)
  if (ultima === undefined) throw new Error('esperava snapshot')
  return ultima
}
const noMapa = ({ x, y }: { readonly x: number; readonly y: number }): { x: number; y: number } => ({ x: x * G, y: y * G })
const leva = (map: MapData, s: SoltaNatural, [x, y]: Lugar, piso = 0): MapData => mexerNaNatural(map, piso, s, { para: noMapa({ x, y }) }, 'mexida').map
const zonaEm = ([x, y]: Lugar, meia: number): ConcealZone => ({
  id: 'z', name: 'Zona', revealed: false, points: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([dx, dy]) => noMapa({ x: x + dx * meia, y: y + dy * meia })),
})
/** O que ela guarda das plantas: as marcas do relevo e da caverna, e os carimbos. */
const dela = ({ alturasVistas, cavernaVista, caraDaCaverna, carimbos }: MapData): unknown => ({ alturasVistas, cavernaVista, enfeites: caraDaCaverna?.enfeites, carimbos })

const montanha = comMontanha(CAMPO, [24, 20])
const mina = comSaloes(G, [[12, 9], [46, 9]])
const casos = [
  { nome: 'relevo', map: montanha, aqui: [10, 20], longe: [80, 20], lugares: plantasDoRelevo(montanha) },
  { nome: 'caverna', map: mina, aqui: [12, 9], longe: [46, 9], lugares: pegaveisDaCaverna(mina) },
] satisfies readonly { nome: string; map: MapData; aqui: Lugar; longe: Lugar; lugares: readonly { readonly x: number; readonly y: number }[] }[]

it('a planta tirada ou levada só muda quando ela vê o lugar; longe, na zona oculta e noutro piso, nada conta que o mestre mexeu', () => {
  for (const { nome, map, aqui, longe, lugares } of casos) {
    // O meio do salão é chão limpo: as plantas da caverna nascem perto da parede, ainda à vista dela.
    const a = (de: Lugar): SoltaNatural => {
      const perto = [3, 5, 7, 9].map((raio) => lugares.find((e) => Math.hypot(e.x - de[0], e.y - de[1]) < raio)).find((e) => e !== undefined)
      if (perto === undefined) throw new Error(`esperava uma planta perto de ${de.join(', ')}`)
      return esperada(map, [perto.x, perto.y])
    }
    const perto = a(nome === 'relevo' ? [16, 20] : aqui)
    const deLa = a(nome === 'relevo' ? [32, 20] : longe)
    const tirada = semANatural(map, 0, perto)
    const como = (passos: readonly Passo[]): unknown => dela(tela(passos))

    const lembra = como([[map, aqui]])
    expect(como([[map, aqui], [tirada, aqui]]), `${nome}: tirada à vista`).not.toEqual(lembra)
    const foiEmbora = como([[map, aqui], [map, longe]])
    expect(como([[map, aqui], [map, longe], [tirada, longe]]), `${nome}: tirada longe`).toEqual(foiEmbora)
    expect(como([[map, aqui], [map, longe], [tirada, longe], [tirada, aqui]]), `${nome}: ela voltou`).not.toEqual(como([[map, aqui], [map, longe], [map, aqui]]))

    // Da parte vista para a que ela não conhece: sai daqui, e nada diz para onde foi.
    const levada = leva(map, perto, longe)
    expect(como([[map, aqui], [levada, aqui]]), `${nome}: levada para longe`).toEqual(como([[map, aqui], [tirada, aqui]]))
    // Ao contrário: ela vê a que chegou, como se o mestre a tivesse posto, e nada diz de onde veio.
    const trazida = leva(map, deLa, aqui)
    const posta = comCarimbos(map, [{ ...comoCarimbo(deLa, 0, 'mexida'), ...noMapa({ x: aqui[0], y: aqui[1] }) }])
    expect(fio([[map, aqui], [trazida, aqui]]), `${nome}: trazida de longe`).toEqual(fio([[map, aqui], [posta, aqui]]))
    expect(tela([[map, aqui], [trazida, aqui]]).carimbos, nome).toHaveLength(1)

    // Longe dela e na zona oculta: o fio inteiro é o de quem não mexeu.
    expect(fio([[semANatural(map, 0, deLa), aqui]]), `${nome}: nunca viu`).toEqual(fio([[map, aqui]]))
    const zona = { concealZones: [zonaEm([perto.x, perto.y], 2.5)] }
    const fora: Lugar = nome === 'relevo' ? aqui : [perto.x > aqui[0] ? aqui[0] - 4 : aqui[0] + 4, aqui[1]]
    for (const mexido of [tirada, leva(map, perto, [perto.x + 0.5, perto.y])]) expect(fio([[{ ...mexido, ...zona }, fora]]), `${nome}: na zona oculta`).toEqual(fio([[{ ...map, ...zona }, fora]]))
  }

  // O piso de cima, com ela embaixo.
  const doisPisos = comMontanha(montanha, [24, 20], 1)
  const [deCima] = plantasDoRelevo(doisPisos, 1)
  const mexido = leva(doisPisos, esperada(doisPisos, [deCima.x, deCima.y], 1), [12, 20], 1)
  expect(mexido.carimbos?.[0]?.piso).toBe(1)
  expect(fio([[mexido, [10, 20]]])).toEqual(fio([[doisPisos, [10, 20]]]))
})
