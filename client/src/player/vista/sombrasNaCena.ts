/**
 * AS SOMBRAS NOVAS NA TELA DO JOGADOR (22/12/2026, itens 1, 2 e 4): a do chão sob a máscara do conhecido, a das fichas
 * logo embaixo delas. As contas são do que o recorte trouxe. VAZIA até a frente A1 encher.
 */
import { Graphics, type Application, type Container } from 'pixi.js'
import type { Vista } from '../../pixi/mapaDeLuz'
import { novasMedidas, type MedidasDasSombras } from '../../pixi/sombra/medidas'
import { camadaDeSombra } from '../../pixi/sombra/noEditor'
import type { MapData, Periodo } from '../../types/map'

export interface QuadroNoJogador {
  readonly mapa: MapData
  readonly periodo: Periodo
  /** A hora solar que veio na luz; ausente = a do período. */
  readonly hora?: number
  readonly vista: Vista
}

export interface SombrasNaCena {
  quadro(entrada: QuadroNoJogador): void
  readonly medidas: MedidasDasSombras
  destruir(): void
}

export interface ContextoDasSombrasNaCena {
  readonly app: Application
  readonly leve: boolean
  readonly pedir: () => void
  readonly buscar: (tokenId: string) => { readonly wrapper: Container; readonly pino: unknown } | null
}

export function montarSombrasNaCena(
  _el: HTMLElement,
  knownMask: Graphics,
  _ctx: ContextoDasSombrasNaCena,
): { sombrasDoChaoMask: Graphics; sombrasDoChao: Container; sombrasDasFichas: Container; sombras: SombrasNaCena } {
  const sombrasDoChaoMask = new Graphics(knownMask.context)
  const sombrasDoChao = camadaDeSombra('sombrasDoChao')
  sombrasDoChao.mask = sombrasDoChaoMask
  const sombrasDasFichas = camadaDeSombra('sombrasDasFichas')
  return {
    sombrasDoChaoMask,
    sombrasDoChao,
    sombrasDasFichas,
    // As camadas morrem com o mundo da cena; `destruir` é para o que não é filho delas.
    sombras: { quadro: () => undefined, medidas: novasMedidas(), destruir: () => undefined },
  }
}
