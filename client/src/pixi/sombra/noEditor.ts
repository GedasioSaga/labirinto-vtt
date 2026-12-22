/**
 * AS SOMBRAS NOVAS NO EDITOR (22/12/2026, itens 1, 2 e 4): a do chão (o pé e o sol, embaixo de carimbo, parede e móvel)
 * e a das fichas, cada uma na sua faixa. VAZIA até a frente A1 encher: duas camadas sem filhos.
 */
import { Container, type Application } from 'pixi.js'
import type { MapData, Periodo } from '../../types/map'
import type { Vista } from '../mapaDeLuz'
import { novasMedidas, type MedidasDasSombras } from './medidas'

export interface ContextoDasSombrasNoEditor {
  readonly app: Application
  readonly el: HTMLElement
  /** Pede um quadro (`desenho.pedir`). */
  readonly pedir: () => void
}

export interface QuadroNoEditor {
  /** O do piso em edição (`doPiso`). */
  readonly mapa: MapData
  readonly piso: number
  readonly periodo: Periodo
  /** A hora solar do calendário; ausente = a do período. */
  readonly hora?: number
  readonly comoJogador: boolean
  readonly vista: Vista
}

export interface SombrasNoEditor {
  /** A faixa `sombrasDoChao`. */
  readonly chao: Container
  /** A faixa `sombrasDasFichas`. */
  readonly fichas: Container
  /** De onde vem o invólucro da ficha; ligado depois que o desenhista das fichas nasce. */
  ligarFichas(buscar: (tokenId: string) => Container | null): void
  quadro(entrada: QuadroNoEditor): void
  /** Na hora, para a imagem exportada: ela não passa pelo relógio. `null` volta à cena do mestre. */
  desenharJa(mapa: MapData | null, quadro?: { x: number; y: number; width: number; height: number }): void
  readonly medidas: MedidasDasSombras
  destruir(): void
}

/** Uma camada das sombras: sem clique, e escondida enquanto não tem nada (máscara à vista paga o stencil a cada quadro). */
export function camadaDeSombra(nome: string): Container {
  const camada = new Container()
  camada.label = nome
  camada.eventMode = 'none'
  camada.interactiveChildren = false
  camada.visible = false
  return camada
}

export function criarSombrasNoEditor(_ctx: ContextoDasSombrasNoEditor): SombrasNoEditor {
  const chao = camadaDeSombra('sombrasDoChao')
  const fichas = camadaDeSombra('sombrasDasFichas')
  return {
    chao,
    fichas,
    ligarFichas: () => undefined,
    quadro: () => undefined,
    desenharJa: () => undefined,
    medidas: novasMedidas(),
    destruir() {
      if (!chao.destroyed) chao.destroy({ children: true })
      if (!fichas.destroyed) fichas.destroy({ children: true })
    },
  }
}
