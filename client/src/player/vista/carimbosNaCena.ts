/** OS CARIMBOS na tela do jogador, com as copas por cima (saíram do `montarCena.ts`, que está no teto de linhas; 22/12/2026). */
import { Container, Graphics } from 'pixi.js'
import type { MovimentoDasChamas } from '../../pixi/chamasDasFogueiras'
import { createCarimbosComCopas, type CarimbosComCopas } from '../../pixi/copas/carimbosComCopas'
import { LADO_DA_ARTE, TEXELS_DO_PEDACO } from '../../pixi/drawCarimbos'
import type { RegionPoint } from '../../types/map'

export interface PalcoDosCarimbos {
  readonly knownMask: Graphics
  readonly modoLeve: boolean
  readonly movimento: MovimentoDasChamas
  readonly ondeEstaAFicha: (tokenId: string) => RegionPoint | null
}

/**
 * O mesmo molde das texturas (máscara do conhecido compartilhada, contêiner escondido enquanto não há objeto). O desenho
 * de cada objeto fica na resolução cheia também no celular: o zoom de partida do jogador é perto, e a metade borrava o
 * pinheiro (conferido a 390 px). Só os desenhos usados são feitos. No modo leve (o WebGL já caiu uma vez), metade; o
 * pedaço de sombra, macio por natureza, encolhe no dedo.
 */
export function criarCarimbosNaCena(palco: PalcoDosCarimbos): {
  carimbosMask: Graphics
  carimbosContainer: Container
  carimbos: CarimbosComCopas
  /** A faixa `copasDoMapa`. */
  copasDoMapa: Container
} {
  const { knownMask, modoLeve } = palco
  const carimbosMask = new Graphics(knownMask.context)
  const carimbosContainer = new Container()
  carimbosContainer.eventMode = 'none'
  carimbosContainer.visible = false
  // As copas moram noutra faixa, por cima das paredes, e levam a mesma máscara: a copa só cobre o chão que ela conhece.
  const copasDoMapa = new Container()
  copasDoMapa.eventMode = 'none'
  copasDoMapa.visible = false
  const telaDeToque = window.matchMedia?.('(pointer: coarse)').matches ?? false
  const carimbos = createCarimbosComCopas({
    ladoDaArte: modoLeve ? LADO_DA_ARTE / 2 : LADO_DA_ARTE,
    texelsDoPedaco: telaDeToque || modoLeve ? TEXELS_DO_PEDACO / 2 : TEXELS_DO_PEDACO,
    // A brasa da rocha vulcânica pulsa no relógio das chamas, dentro da máscara do conhecido como os corpos.
    movimento: palco.movimento,
    ondeEstaAFicha: palco.ondeEstaAFicha,
    aoMudarAsCopas: (visivel) => {
      if (!copasDoMapa.destroyed) copasDoMapa.visible = visivel
    },
    aoMudarVisibilidade: (visivel) => {
      if (!carimbosContainer.destroyed) carimbosContainer.visible = visivel
    },
  })
  carimbosContainer.addChild(carimbos.camada)
  carimbosContainer.mask = carimbosMask
  const copasMask = new Graphics(knownMask.context)
  copasDoMapa.addChild(copasMask, carimbos.copas)
  copasDoMapa.mask = copasMask
  return { carimbosMask, carimbosContainer, carimbos, copasDoMapa }
}
