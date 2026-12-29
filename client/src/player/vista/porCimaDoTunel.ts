/**
 * A PEDRA DO TÚNEL TAPA O QUE É DESENHADO DEPOIS DELA (28/12/2026): nome de lugar, construção, telhado, casa da cidade, porta no telhado,
 * chama, luz de longe e o gás da sala ficam acima da névoa, e a pedra, embaixo. Com a passageira no túnel eles saem de onde ela enxerga, que é
 * onde a pedra está, e de cada casa que toca esse lugar (`casasNaVolta.ts`); no resto da tela continuam. Pinos, bilhetes e fichas ficam: são
 * recado e gente, e não paisagem do morro.
 */
import { Graphics, GraphicsContext, type Container } from 'pixi.js'
import type { MapData, Region, RegionPoint } from '../../types/map'
import { applyRoofCut } from '../roofCut'
import { casasNaVolta } from './casasNaVolta'
import type { Scene } from './cena'

/** O telhado não entra: ele já tem o recorte dele (`roofCut.ts`), que aqui ganha a visão. */
const FAIXAS_POR_CIMA = ['construcoes', 'farLights', 'cidadeTelhados', 'portasNoTelhado', 'fogos', 'nomesDosLugares', 'selosDasPortas'] as const

export interface PorCimaDoTunel {
  /** Há pedra na tela dela. */
  aberto: boolean
  /** A máscara inversa de cada nó recortado: o Pixi não divide uma entre dois. */
  readonly furos: Map<Container, Graphics>
  /** O desenho que todos os furos dividem. */
  readonly buraco: GraphicsContext
  readonly camada: Container
  /** A visão e o mapa do recorte de agora: sem mudar nenhum dos dois, nada se refaz. */
  feitoCom: { readonly visao: RegionPoint[][]; readonly map: MapData } | null
  /** A névoa que está na tela foi feita com a pedra (`nevoaNaCena.ts`). */
  naNevoa: boolean
}

/** `camada`: onde os furos moram. */
export function criarPorCimaDoTunel(camada: Container): PorCimaDoTunel {
  return { aberto: false, furos: new Map(), buraco: new GraphicsContext(), camada, feitoCom: null, naNevoa: false }
}

function recortarOsNos(scene: Scene): void {
  const { aberto, furos, buraco, camada } = scene.porCimaDoTunel
  const nos = new Set<Container>(aberto ? [...FAIXAS_POR_CIMA.flatMap((faixa) => scene.pilha.nosDaFaixa(faixa).map(({ no }) => no)), scene.hazards.daSala, scene.nomesNoGas.container] : [])
  for (const [no, furo] of furos) {
    if (nos.has(no)) continue
    furos.delete(no)
    if (!no.destroyed) no.mask = null
    if (!furo.destroyed) furo.destroy()
  }
  for (const no of nos) {
    if (furos.has(no) || no.destroyed) continue
    const furo = new Graphics(buraco)
    // Quem tem grupo de render próprio só acerta o lugar da máscara que mora dentro dele.
    const casa = no.isRenderGroup ? no : camada
    casa.addChild(furo)
    no.setMask({ mask: furo, inverse: true })
    furos.set(no, furo)
  }
}

/** A cada tela nova: o cone pelo vão do telhado (`glimpses`) e, no túnel, o que ela enxerga com as casas que tocam esse lugar. */
export function recortarPorCima(scene: Scene, glimpses: RegionPoint[][], map: MapData, salas: readonly Region[]): void {
  recortarOsNos(scene)
  const tunel = scene.porCimaDoTunel
  const visao = tunel.aberto ? scene.lastVision : null
  if (glimpses === scene.lastRoofCut && visao === (tunel.feitoCom?.visao ?? null) && (visao === null || tunel.feitoCom?.map === map)) return
  scene.lastRoofCut = glimpses
  tunel.feitoCom = visao === null ? null : { visao, map }
  const furo = visao === null ? [] : [...visao.filter((anel) => anel.length >= 3), ...casasNaVolta(map, salas, visao)]
  tunel.buraco.clear()
  for (const anel of furo) tunel.buraco.poly(anel, true).fill({ color: 0xffffff })
  applyRoofCut(scene.roofs, scene.roofCut, [...glimpses, ...furo])
  if (furo.length === 0 || scene.peekedRoofsCount === 0) return
  // O telhado que outra ficha dela espia pela porta tem a máscara dele: ganha o furo, e a próxima tela a refaz do zero.
  for (const anel of furo) scene.peekMask.poly(anel, true).fill({ color: 0xffffff })
  scene.lastRoofsKey = ''
}

/** A pedra apareceu ou sumiu: a tela inteira se refaz (`refazer`), porque com o trem parado não chega outra. */
export function abrirPorCimaDoTunel(scene: Scene, aberto: boolean, refazer: () => void): void {
  if (scene.porCimaDoTunel.aberto === aberto) return
  scene.porCimaDoTunel.aberto = aberto
  // A tela que se desmonta sai do túnel com as camadas já soltas.
  if (scene.world.destroyed || scene.roofs.destroyed || scene.roofCut.destroyed) return
  refazer()
}
