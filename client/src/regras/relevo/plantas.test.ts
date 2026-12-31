/** AS ÁRVORES, O MATO E AS PEDRAS, cada um com a régua dele: o mapa de antes segue igual, e o que sai de um não muda os outros. */
import { expect, it } from 'vitest'
import { filterMapForPlayer } from '../../lib/fogFilter'
import { createEmptyMap } from '../../lib/mapFactory'
import { deserializeMap, serializeMap } from '../../lib/mapFile'
import { relevoDoMapa } from '../../pixi/relevo/relevoDoMapa'
import { BLOCO_DE_ENFEITES, enfeitesDoBloco, type Enfeite } from '../../texturas/relevo/enfeites'
import type { MapData } from '../../types/map'
import type { CaraDoRelevo } from '../../types/mapa/relevo'
import { porMontanha } from './gestos'
import { CARA_PADRAO } from './medidas'
import { cenaDoRelevo, comABase, comACaraDoRelevo, comOGestoNoRelevo } from './noMapa'

const LADO = 64

/** Um campo de grama com uma montanha no meio, e a ficha dela ao pé da pedra. */
function campo(): MapData {
  const vazio: MapData = { ...createEmptyMap('campo', 'Campo', LADO, LADO, 50), offFloor: 'free', tokens: [{ id: 'ana', characterId: null, name: 'Ana', x: 600, y: 600, size: 1, image: null }] }
  const comGrama = comABase(vazio, 0, 'grama')
  return comOGestoNoRelevo(comGrama, 0, porMontanha(cenaDoRelevo(comGrama, 0), { x: 32, y: 32, raio: 14, altura: 6, andares: 2, irregular: 0.3, escadas: false, semente: 3 })).map
}

function pecas(map: MapData): Enfeite[] {
  const relevo = relevoDoMapa(map, 0)
  if (relevo === null) throw new Error('o campo tem relevo')
  const blocos = Array.from({ length: LADO / BLOCO_DE_ENFEITES }, (_, k) => k)
  return blocos.flatMap((j) => blocos.flatMap((i) => enfeitesDoBloco(relevo, i, j)))
}
const de = (lista: readonly Enfeite[], familia: RegExp): string[] => lista.filter((e) => familia.test(e.nome)).map((e) => `${e.nome} ${e.x} ${e.y} ${e.tam}`).sort()
const [ARVORES, MATO, PEDRAS] = [/^(copa|pinheiro|nevado|nua)/, /^(moita|tufo|raiz)/, /^(pedra|arenito)/]
const com = (map: MapData, cara: Partial<CaraDoRelevo>): MapData => comACaraDoRelevo(map, 0, cara)

it('sem árvores não nasce nenhuma, e o mato e as pedras de antes ficam; o mapa antigo não muda, e a tela dela segue a do mestre', () => {
  const antigo = campo()
  const antes = pecas(antigo)
  expect([ARVORES, MATO, PEDRAS].map((f) => de(antes, f).length > 5)).toEqual([true, true, true])
  // As três no tanto do mato são o desenho de sempre, peça por peça.
  expect(pecas(com(antigo, { arvores: 0.5, pedras: 0.5 }))).toEqual(antes)

  const pelado = com(antigo, { arvores: 0 })
  const semArvores = pecas(pelado)
  expect(de(semArvores, ARVORES)).toEqual([])
  expect(de(semArvores, PEDRAS)).toEqual(expect.arrayContaining(de(antes, PEDRAS)))
  expect(de(semArvores, MATO)).toEqual(expect.arrayContaining(de(antes, MATO)))
  // Tirar o mato do mapa antigo solta as outras duas onde estavam; tirar as pedras não põe mato no lugar delas.
  const semMato = com(antigo, { mato: 0 })
  expect(semMato.alturas?.[0]?.cara).toMatchObject({ arvores: CARA_PADRAO.mato, mato: 0, pedras: CARA_PADRAO.mato })
  expect([ARVORES, MATO, PEDRAS].map((f) => de(pecas(semMato), f).length > 0)).toEqual([true, false, true])
  const semPedras = pecas(com(antigo, { pedras: 0 }))
  expect(de(semPedras, PEDRAS)).toEqual([])
  expect(de(semPedras, MATO)).toEqual(de(antes, MATO))
  expect(pecas(com(pelado, { mato: 0, pedras: 0 }))).toEqual([])

  // O arquivo: o antigo grava como gravava; o sem árvores volta igual e avisa o programa de antes pelo número.
  const formato = (map: MapData): unknown => JSON.parse(serializeMap(map)).versaoDoFormato
  expect([formato(antigo), formato(pelado)]).toEqual([42, 78])
  expect(deserializeMap(serializeMap(pelado)).alturas?.[0]?.cara).toEqual(pelado.alturas?.[0]?.cara)

  const dela = (map: MapData) => filterMapForPlayer(map, 'ana', { ana: ['ana'] }, 1500).map.caraDasAlturas?.cara
  expect(dela(antigo)).toEqual({ sombra: 1, beiraClara: 1, mato: 0.5, nevoa: 0 })
  expect(dela(pelado)).toEqual({ sombra: 1, beiraClara: 1, mato: 0.5, nevoa: 0, arvores: 0 })
})
