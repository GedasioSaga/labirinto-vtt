/**
 * AS SOMBRAS NOVAS NA TELA DO JOGADOR (22/12/2026, itens 1, 2 e 4): a do chão sob a máscara do conhecido, a das fichas
 * logo embaixo delas. As contas são do que o recorte trouxe: o secreto não chegou aqui, então não tem sombra que o
 * entregue, e o que a máscara cobre continua coberto. A do pé é a mesma do editor (`pixi/sombra/sombraDoPe.ts`).
 */
import { Graphics, type Application, type Container } from 'pixi.js'
import { contextoDoJogador } from '../../lib/camadas/doJogador'
import { visibleProps, visibleWalls } from '../../lib/layers'
import { sombrasNovasLigadas } from '../../lib/sombra'
import type { Vista } from '../../pixi/mapaDeLuz'
import { novasMedidas, publicarMedidas, type MedidasDasSombras } from '../../pixi/sombra/medidas'
import { criarMoveisComTapete, type PintarMoveis } from '../../pixi/sombra/moveisComTapete'
import { camadaDeSombra, ORCAMENTO_DO_QUADRO_MS } from '../../pixi/sombra/noEditor'
import { criarSombraDoPe, type CenaDoPe } from '../../pixi/sombra/sombraDoPe'
import type { MapData, Periodo, Prop, Wall } from '../../types/map'

export interface QuadroNoJogador {
  readonly mapa: MapData
  readonly periodo: Periodo
  /** A hora solar que veio na luz; ausente = a do período. */
  readonly hora?: number
  readonly vista: Vista
}

export interface SombrasNaCena {
  quadro(entrada: QuadroNoJogador): void
  /**
   * Pinta os móveis de um nó da faixa `props` com a sombra dos tapetes no meio: o tapete, a sombra que cai nele, o resto.
   * Sem as sombras ligadas, ou sem tapete, é a pintura de sempre. Devolve quantos desenhou.
   */
  moveis(no: Graphics, itens: readonly Prop[], pintar: PintarMoveis): number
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
  el: HTMLElement,
  knownMask: Graphics,
  ctx: ContextoDasSombrasNaCena,
): { sombrasDoChaoMask: Graphics; sombrasDoChao: Container; sombrasDasFichas: Container; sombras: SombrasNaCena } {
  const sombrasDoChaoMask = new Graphics(knownMask.context)
  const sombrasDoChao = camadaDeSombra('sombrasDoChao')
  sombrasDoChao.mask = sombrasDoChaoMask
  const sombrasDasFichas = camadaDeSombra('sombrasDasFichas')
  const medidas = novasMedidas()
  const doPe = criarSombraDoPe({ pedir: ctx.pedir, medidas, aoMedir: () => publicarMedidas(el, medidas) })
  sombrasDoChao.addChild(doPe.no)
  const comTapete = criarMoveisComTapete(doPe)
  let listas: { chave: readonly unknown[]; paredes: readonly Wall[]; objetos: readonly Prop[] } | null = null

  function cenaDe(mapa: MapData): CenaDoPe | null {
    // `sombrasNovasLigadas` já traz o "Efeitos do mapa" dela e o modo leve (`redesenho.ts`).
    if (ctx.leve || !sombrasNovasLigadas() || mapa.sombras?.ligado !== true) return null
    const chave = [mapa.walls, mapa.props, mapa.hiddenLayers, mapa.camadasDoJogador]
    if (listas === null || listas.chave.some((v, i) => v !== chave[i])) {
      const camadas = contextoDoJogador(mapa)
      listas = {
        chave,
        paredes: visibleWalls(mapa.walls, mapa.hiddenLayers).filter((w) => camadas.alfa(camadas.camadaDe('parede', w)) > 0),
        objetos: visibleProps(mapa.props, mapa.hiddenLayers).filter((p) => camadas.alfa(camadas.camadaDe('objeto', p)) > 0),
      }
    }
    const { largura, forca } = mapa.sombras.pe
    return { chave: mapa.id, paredes: listas.paredes, objetos: listas.objetos, grid: mapa.grid, larguraDoMapa: mapa.width, alturaDoMapa: mapa.height, largura, forca }
  }

  return {
    sombrasDoChaoMask,
    sombrasDoChao,
    sombrasDasFichas,
    sombras: {
      quadro({ mapa, vista }) {
        const cena = cenaDe(mapa)
        doPe.definir(cena)
        sombrasDoChao.visible = cena !== null
        if (cena !== null && doPe.pintar(vista, ORCAMENTO_DO_QUADRO_MS)) ctx.pedir()
      },
      moveis: comTapete.moveis,
      medidas,
      destruir() {
        comTapete.destruir()
        doPe.destruir()
      },
    },
  }
}
