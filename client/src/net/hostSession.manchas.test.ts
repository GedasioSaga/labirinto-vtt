/**
 * A MANCHA PINTADA NO FIO: a textura, a neblina, o clima, o gás, o penhasco, o abismo pintado e a parte alta do barranco que o mestre troca, clareia, leva ou apaga só mudam na tela da jogadora quando ela vê
 * o lugar. O que ele fez longe, na zona oculta, na sala secreta ou noutro piso dá, letra por letra, as mensagens de um mapa em que ninguém mexeu.
 */
import { expect, it } from 'vitest'
import { lerBloco, pecasDasBordas } from '../regras/bordas/pecas'
import { comOPasseDoMato, lugaresDoPasse, semOsTirados, type PasseDoMato } from '../regras/bordas/semMato'
import { comPincelada, type Casa } from '../regras/gas'
import { manchasEm, type Mancha, type OndeHaMancha } from '../regras/manchas/achar'
import { apagarMancha, levarMancha, mudarMancha, type MudaNaMancha } from '../regras/manchas/mexer'
import { useMapStore } from '../stores/mapStore'
import type { ConcealZone, Drawing, MapData, Region } from '../types/map'
import { createHostSession } from './hostSession'
import { caixa, ficha, G, pontos, RAIO, vazio as semRelevo, type Lugar } from './oQueElaViu.fixture'
import type { HostMessage } from './protocol'

const SEM_PRESSA_MS = 60_000
/** O penhasco da costa só aparece com o relevo ligado. */
const vazio: MapData = { ...semRelevo, relevo: true }
type Passo = readonly [map: MapData, ana: Lugar]

function fio(passos: readonly Passo[]): HostMessage[] {
  let n = 0
  const mesa = createHostSession({ code: 'CD12AB', visionRadius: RAIO, now: () => 0, randomId: () => `id-${(n += 1)}`, patchMinSnapshotLength: 1e9 })
  const mapas = passos.map(([map, onde]): MapData => ({ ...map, tokens: [ficha('ana', onde)] }))
  const entrada = mesa.handleMessage('ana', { type: 'join', code: 'CD12AB', name: 'ana' }, mapas[0]).outbound.map((o) => o.msg)
  const [welcome] = entrada
  if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
  mesa.assignToken(welcome.playerId, 'ana')
  return [...entrada, ...mapas.flatMap((m) => mesa.broadcast(m).outbound.map((o) => o.msg))]
}
/** O mapa na tela dela depois do último passo. */
function naTelaDela(...passos: readonly Passo[]) {
  const ultima = fio(passos).flatMap((m) => (m.type === 'snapshot' ? [m.map] : [])).at(-1)
  if (ultima === undefined) throw new Error('esperava snapshot')
  return ultima
}
/** O que ela tem das manchas. */
function dela(...passos: readonly Passo[]): unknown {
  const { texturas, neblinaPintada, ambientePintado, gas, penhascos, abismos, abismoPintado, barranco } = naTelaDela(...passos)
  return { texturas, neblinaPintada, ambientePintado, gas, penhascos, abismos, abismoPintado, barranco }
}

const AQUI: Lugar = [8, 9]
const LONGE: Lugar = [40, 9]
/** O meio das duas manchas: uma ao alcance do olho de quem está em AQUI, a outra de quem está em LONGE. */
const PERTO: Lugar = [7.5, 13.5]
const DE_LA: Lugar = [40.5, 13.5]

interface Caso {
  readonly onde: OndeHaMancha
  readonly muda: readonly MudaNaMancha[]
  readonly poe: (map: MapData, id: string, lugar: Lugar, piso?: number) => MapData
}
/** A zona oculta pequena, num lugar aberto em que ela está, e a sala secreta do mesmo tamanho. */
const ESCONDIDO = caixa(5, 11.5, 11, 15.5)
const ZONA: ConcealZone = { id: 'z', name: 'Zona', revealed: false, points: ESCONDIDO }
const SECRETA: Region = { id: 's', tag: 'region', fillColor: '#a8776a', fillPattern: 'solid', data: {}, points: ESCONDIDO, secret: true }
const noPiso = (piso: number) => (piso === 0 ? {} : { piso })
const risco = ([x, y]: Lugar) => ({ raio: G / 2, pontos: pontos([x - 0.5, y], [x + 0.5, y]) })
/** Os quadrados do abismo pintado e da parte alta: dois lado a lado. */
const quadradosEm = ([x, y]: Lugar, piso: number) => [-1, 0].map((d) => ({ x: Math.floor(x) + d, y: Math.floor(y), ...noPiso(piso) }))
const QUADRICULADO = { quadrado: G, origem: { x: 0, y: 0 } }
const CASOS: readonly Caso[] = [
  { onde: 'penhascos', muda: [{ alturaDoPenhasco: 'alto' }, { raio: G * 0.7 }], poe: (m, id, l, piso = 0) => ({ ...m, penhascos: [...(m.penhascos ?? []), { id, modo: 'riscar', ...risco(l), ...noPiso(piso) }] }) },
  { onde: 'abismoPintado', muda: [{ brilho: 'brasa' }], poe: (m, _id, l, piso = 0) => ({ ...m, abismoPintado: { ...QUADRICULADO, quadrados: [...(m.abismoPintado?.quadrados ?? []), ...quadradosEm(l, piso)] } }) },
  {
    onde: 'areaAlta',
    muda: [{ material: 'neve' }, { alturaDaArea: 'alto' }],
    poe: (m, _id, l, piso = 0) => ({ ...m, barranco: { ...QUADRICULADO, riscos: [], rampas: [], quadrados: [...(m.barranco?.quadrados ?? []), ...quadradosEm(l, piso).map((q) => ({ ...q, alturas: ['medio' as const] }))] } }),
  },
  { onde: 'texturas', muda: [{ textura: 'areia' }, { forca: 0.3 }], poe: (m, id, l, piso = 0) => ({ ...m, texturas: [...(m.texturas ?? []), { id, tipo: 'pincel', textura: 'grama', forca: 1, ...risco(l), ...noPiso(piso) }] }) },
  { onde: 'neblinaPintada', muda: [{ cor: '#aa3333' }, { forca: 0.3 }, { efeito: 'neve' }], poe: (m, id, l, piso = 0) => ({ ...m, neblinaPintada: [...(m.neblinaPintada ?? []), { id, tipo: 'pincel', forca: 1, ...risco(l), ...noPiso(piso) }] }) },
  { onde: 'ambientePintado', muda: [{ efeito: 'chuva' }, { forca: 0.3 }], poe: (m, id, l, piso = 0) => ({ ...m, ambientePintado: [...(m.ambientePintado ?? []), { id, tipo: 'pincel', efeito: 'neve', forca: 1, ...risco(l), ...noPiso(piso) }] }) },
  {
    onde: 'gas',
    muda: [{ cor: '#aa3333' }],
    poe: (m, id, [x, y], piso = 0) => {
      const casas = [-1, 0].map((d): Casa => [Math.floor(x) + d, Math.floor(y)])
      const gas = comPincelada(m.gas, { casas, modo: 'pincel', cor: '#8fa27a', piso }, { casa: G, largura: m.width * G, altura: m.height * G }, () => id)
      return { ...m, gas: gas ?? m.gas }
    },
  },
]

it('a mancha só muda quando ela vê o lugar; longe, na zona oculta, na sala secreta e noutro piso, nada conta que o mestre mexeu', { timeout: SEM_PRESSA_MS }, () => {
  for (const { onde, muda, poe } of CASOS) {
    const map = poe(poe(vazio, 'perto', PERTO), 'longe', DE_LA)
    const a = (m: MapData, [x, y]: Lugar, piso = 0): Mancha => {
      const [qual] = manchasEm(m, piso, { x: x * G, y: y * G }, [onde])
      if (qual === undefined) throw new Error(`esperava a mancha (${onde})`)
      return qual
    }
    const apagada = (m: MapData, lugar: Lugar, piso = 0): MapData => apagarMancha(m, piso, a(m, lugar, piso)).map
    const levada = (m: MapData, lugar: Lugar, [x, y]: Lugar, piso = 0): MapData => levarMancha(m, piso, a(m, lugar, piso), (x - lugar[0]) * G, (y - lugar[1]) * G).map
    const trocadas = (m: MapData, lugar: Lugar, piso = 0): MapData[] => muda.map((u) => mudarMancha(m, piso, a(m, lugar, piso), u, '#8fa27a', () => 'nova').map)

    // À vista, muda. Longe, ela guarda a de antes até voltar.
    const lembra = dela([map, AQUI])
    const foiEmbora = dela([map, AQUI], [map, LONGE])
    for (const [i, nova] of [...trocadas(map, PERTO), apagada(map, PERTO)].entries()) {
      expect(dela([map, AQUI], [nova, AQUI]), `${onde} ${i}: à vista`).not.toEqual(lembra)
      expect(dela([map, AQUI], [map, LONGE], [nova, LONGE]), `${onde} ${i}: longe`).toEqual(foiEmbora)
      expect(dela([map, AQUI], [map, LONGE], [nova, LONGE], [nova, AQUI]), `${onde} ${i}: ela voltou`).not.toEqual(dela([map, AQUI], [map, LONGE], [map, AQUI]))
    }
    // Da parte vista para a que ela não conhece: sai daqui, e nada diz para onde foi.
    const paraLonge: Lugar = [30.5, 20.5]
    expect(dela([map, AQUI], [levada(map, PERTO, paraLonge), AQUI]), `${onde}: levada para longe`).toEqual(dela([map, AQUI], [apagada(map, PERTO), AQUI]))
    // Ao contrário: é a mensagem de um mapa em que ela nunca esteve em outro lugar.
    const aoLado: Lugar = [9.5, 11.5]
    const soDeLa = poe(vazio, 'longe', DE_LA)
    const trazida = levada(soDeLa, DE_LA, aoLado)
    expect(fio([[soDeLa, AQUI], [trazida, AQUI]]), `${onde}: trazida de longe`).toEqual(fio([[vazio, AQUI], [trazida, AQUI]]))
    expect(dela([soDeLa, AQUI], [trazida, AQUI]), onde).not.toEqual(dela([vazio, AQUI]))

    // O que ela nunca viu, na zona oculta (também a pequena, num lugar aberto em que ela está) e na sala secreta: o fio inteiro é o de quem não mexeu.
    const mexidas = (m: MapData, lugar: Lugar, piso = 0): MapData[] => [...trocadas(m, lugar, piso), apagada(m, lugar, piso), levada(m, lugar, [lugar[0] + 1, lugar[1]], piso)]
    for (const nova of mexidas(map, DE_LA)) expect(fio([[nova, AQUI]]), `${onde}: nunca viu`).toEqual(fio([[map, AQUI]]))
    for (const nova of mexidas(map, PERTO)) {
      expect(fio([[{ ...nova, concealZones: [ZONA] }, AQUI]]), `${onde}: na zona oculta`).toEqual(fio([[{ ...map, concealZones: [ZONA] }, AQUI]]))
      expect(fio([[{ ...nova, regions: [SECRETA] }, AQUI]]), `${onde}: na sala secreta`).toEqual(fio([[{ ...map, regions: [SECRETA] }, AQUI]]))
    }
    const noDeCima = poe(map, 'de-cima', PERTO, 1)
    for (const nova of mexidas(noDeCima, PERTO, 1)) expect(fio([[nova, AQUI]]), `${onde}: noutro piso`).toEqual(fio([[noDeCima, AQUI]]))
  }
})

it('o mato tirado à mão some só no trecho, volta igual, e na tela dela só quando ela vê o lugar', { timeout: SEM_PRESSA_MS }, () => {
  // Dois dos pontos dela ficam à vista e fora do escondido: a trilha vai sempre no recorte.
  const trilha = (id: string, x: number, piso = 0): Drawing => ({ id, kind: 'path', points: pontos([x - 4.5, 13.5], [x - 3, 13.5], [x + 4, 13.5], [x + 4.5, 13.5]), color: '#8a6a45', width: G, ...noPiso(piso) })
  const campo: MapData = { ...vazio, bordas: { beira: { ligado: true, valor: 100 }, semente: 7 }, drawings: [trilha('perto', PERTO[0]), trilha('longe', DE_LA[0])] }
  const passe = (m: MapData, [x, y]: Lugar, qual: PasseDoMato, piso = 0): MapData => {
    const [de, ate] = pontos([x - 1.5, y], [x + 1.5, y])
    return comOPasseDoMato(m, lugaresDoPasse(de, ate, 2, G), qual, piso)
  }
  const mato = (m: MapData) => semOsTirados(pecasDasBordas(m), m.semMato, G).flatMap((bloco) => lerBloco(bloco, G))
  const noTrecho = ({ x }: { readonly x: number }): boolean => Math.abs(x / G - PERTO[0]) < 1.5

  // No mapa do mestre: só o trecho, e a volta é o mapa de antes.
  const limpo = passe(campo, PERTO, 'tirar')
  expect(mato(campo).some(noTrecho)).toBe(true)
  expect(mato(limpo).some(noTrecho)).toBe(false)
  expect(mato(limpo).filter((p) => Math.abs(p.x / G - PERTO[0]) > 4)).toEqual(mato(campo).filter((p) => Math.abs(p.x / G - PERTO[0]) > 4))
  expect(passe(limpo, PERTO, 'devolver')).toEqual(campo)

  // Um arrasto inteiro é um Ctrl+Z.
  useMapStore.getState().loadMap(campo)
  const passos = useMapStore.getState().past.length
  for (const x of [6, 7, 8]) useMapStore.getState().passarABorrachaDoMato([[x * 2, 27]], 'tirar', 'um-arrasto')
  expect(useMapStore.getState().map.semMato).toHaveLength(3)
  expect(useMapStore.getState().past.length).toBe(passos + 1)

  // Na tela dela: à vista, some e volta na hora; longe, só quando ela torna a ver.
  const bordas = (...ps: readonly Passo[]) => naTelaDela(...ps).bordasVistas
  const inteiro = bordas([campo, AQUI])
  expect(inteiro).toBeDefined()
  const semTrecho = bordas([campo, AQUI], [limpo, AQUI])
  expect(semTrecho).not.toEqual(inteiro)
  expect(bordas([limpo, AQUI], [campo, AQUI])).toEqual(inteiro)
  expect.soft(bordas([campo, AQUI], [campo, LONGE], [limpo, LONGE]), 'tirado longe').toEqual(bordas([campo, AQUI], [campo, LONGE]))
  expect.soft(bordas([limpo, AQUI], [limpo, LONGE], [campo, LONGE]), 'devolvido longe').toEqual(bordas([limpo, AQUI], [limpo, LONGE]))
  expect(bordas([campo, AQUI], [campo, LONGE], [limpo, LONGE], [limpo, AQUI])).toEqual(bordas([limpo, AQUI], [limpo, LONGE], [limpo, AQUI]))
  expect(JSON.stringify(fio([[limpo, AQUI]]))).not.toContain('semMato')

  // Onde ela não vê, nada conta que o mestre passou a borracha.
  expect.soft(fio([[passe(campo, DE_LA, 'tirar'), AQUI]]), 'nunca viu').toEqual(fio([[campo, AQUI]]))
  expect.soft(fio([[{ ...limpo, concealZones: [ZONA] }, AQUI]]), 'na zona oculta').toEqual(fio([[{ ...campo, concealZones: [ZONA] }, AQUI]]))
  expect.soft(fio([[{ ...limpo, regions: [SECRETA] }, AQUI]]), 'na sala secreta').toEqual(fio([[{ ...campo, regions: [SECRETA] }, AQUI]]))
  const comOutroPiso: MapData = { ...campo, drawings: [...campo.drawings, trilha('de-cima', PERTO[0], 1)] }
  expect.soft(fio([[passe(comOutroPiso, PERTO, 'tirar', 1), AQUI]]), 'noutro piso').toEqual(fio([[comOutroPiso, AQUI]]))
})
