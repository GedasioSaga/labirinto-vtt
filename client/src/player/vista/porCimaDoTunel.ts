/**
 * A PEDRA DO TÚNEL TAPA O QUE É DESENHADO DEPOIS DELA (28/12/2026): nome de lugar, construção, telhado, porta no telhado, chama, luz de longe
 * e o gás da sala ficam acima da névoa, e a pedra, embaixo. Com a passageira no túnel eles saem de onde ela enxerga, que é onde a pedra está,
 * e continuam no resto da tela. Pinos, bilhetes e fichas ficam: são recado e gente, e não paisagem do morro.
 */
import { Graphics, type Container } from 'pixi.js'
import type { RegionPoint } from '../../types/map'
import { applyRoofCut } from '../roofCut'
import type { Scene } from './cena'

/** O telhado não entra: ele já tem o recorte dele (`roofCut.ts`), que aqui ganha a visão. */
const FAIXAS_POR_CIMA = ['construcoes', 'farLights', 'portasNoTelhado', 'fogos', 'nomesDosLugares', 'selosDasPortas'] as const

export interface PorCimaDoTunel {
  /** Há pedra na tela dela. */
  aberto: boolean
  /** A máscara inversa de cada nó recortado: o Pixi não divide uma entre dois. */
  readonly furos: Map<Container, Graphics>
  readonly visao: Graphics
  readonly camada: Container
  /** A visão que o recorte do telhado já tem. */
  visaoNoTelhado: RegionPoint[][] | null
}

/** `visao`: a de agora; os furos dividem o desenho dela. `camada`: onde eles moram. */
export function criarPorCimaDoTunel(visao: Graphics, camada: Container): PorCimaDoTunel {
  return { aberto: false, furos: new Map(), visao, camada, visaoNoTelhado: null }
}

function recortarOsNos(scene: Scene): void {
  const { aberto, furos, visao, camada } = scene.porCimaDoTunel
  const nos = new Set<Container>(aberto ? [...FAIXAS_POR_CIMA.flatMap((faixa) => scene.pilha.nosDaFaixa(faixa).map(({ no }) => no)), scene.hazards.daSala, scene.nomesNoGas.container] : [])
  for (const [no, furo] of furos) {
    if (nos.has(no)) continue
    furos.delete(no)
    if (!no.destroyed) no.mask = null
    if (!furo.destroyed) furo.destroy()
  }
  for (const no of nos) {
    if (furos.has(no) || no.destroyed) continue
    const furo = new Graphics(visao.context)
    // Quem tem grupo de render próprio só acerta o lugar da máscara que mora dentro dele.
    const casa = no.isRenderGroup ? no : camada
    casa.addChild(furo)
    no.setMask({ mask: furo, inverse: true })
    furos.set(no, furo)
  }
}

/** A cada tela nova, e ao entrar e ao sair do túnel: o cone pelo vão do telhado (`glimpses`) e, no túnel, o que ela enxerga. */
export function recortarPorCima(scene: Scene, glimpses: RegionPoint[][]): void {
  recortarOsNos(scene)
  const visao = scene.porCimaDoTunel.aberto ? scene.lastVision : null
  if (glimpses === scene.lastRoofCut && visao === scene.porCimaDoTunel.visaoNoTelhado) return
  scene.lastRoofCut = glimpses
  scene.porCimaDoTunel.visaoNoTelhado = visao
  applyRoofCut(scene.roofs, scene.roofCut, visao === null ? glimpses : [...glimpses, ...visao])
}

/** A pedra apareceu ou sumiu. */
export function abrirPorCimaDoTunel(scene: Scene, aberto: boolean): void {
  if (scene.porCimaDoTunel.aberto === aberto) return
  scene.porCimaDoTunel.aberto = aberto
  // A tela que se desmonta sai do túnel com as camadas já soltas.
  if (scene.world.destroyed || scene.roofs.destroyed || scene.roofCut.destroyed) return
  recortarPorCima(scene, scene.lastRoofCut ?? [])
}
