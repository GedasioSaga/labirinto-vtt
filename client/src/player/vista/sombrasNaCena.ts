/**
 * AS SOMBRAS NOVAS NA TELA DO JOGADOR (22/12/2026, itens 1, 2 e 4): a do chão sob a máscara do conhecido, a das fichas
 * logo embaixo delas. As contas são do que o recorte trouxe: o secreto não chegou aqui, então não tem sombra que o
 * entregue, e o que a máscara cobre continua coberto. A do chão é a mesma do editor (`pixi/sombra/sombraDoChao.ts`).
 */
import { Container, Graphics, type Application } from 'pixi.js'
import { contextoDoJogador } from '../../lib/camadas/doJogador'
import { aImagemPinta } from '../../lib/importarMapa/paredesDaImagem'
import { visibleProps, visibleRegions, visibleWalls } from '../../lib/layers'
import { definirSolDaCena, sombrasNovasLigadas } from '../../lib/sombra'
import type { Vista } from '../../pixi/mapaDeLuz'
import { novasMedidas, publicarMedidas, type MedidasDasSombras } from '../../pixi/sombra/medidas'
import { criarLugarDeBaixo, lugaresDaCena, NO_JOGADOR, type LugaresDaCena } from '../../pixi/sombra/lugarDaPeca'
import { criarMoveisComTapete, type PintarMoveis } from '../../pixi/sombra/moveisComTapete'
import { camadaDeSombra } from '../../pixi/sombra/noEditor'
import { criarGastoDaSombra } from '../../pixi/sombra/orcamento'
import { criarSombraDoChao, type CenaDoChao } from '../../pixi/sombra/sombraDoChao'
import { telhadosDaCena, type TelhadoNaCena } from '../../pixi/sombra/telhadosDaCena'
import { solDaCena, type QuandoDoSol } from '../../regras/sombra/sol'
import type { MapData, Periodo, Prop, Wall } from '../../types/map'
import { criarParesDoJogador, entradaDoJogador } from '../pilhaDoJogador'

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
   * Sem as sombras ligadas, ou sem tapete, é a pintura de sempre. Devolve quantos desenhou. A imagem do mestre parte a lista na peça dela.
   */
  moveis(no: Graphics, itens: readonly Prop[], pintar: PintarMoveis, vistaDosMoveis?: MapData['vistaDosMoveis']): number
  /** Onde vai a imagem do mestre de uma peça: logo acima dela; `null` = no nó das imagens, por cima dos móveis. */
  lugarDaImagem(id: string): Container | null
  readonly medidas: MedidasDasSombras
  destruir(): void
}

export interface ContextoDasSombrasNaCena {
  readonly app: Application
  readonly leve: boolean
  readonly pedir: () => void
  readonly buscar: (tokenId: string) => { readonly wrapper: Container; readonly pino: unknown } | null
  /** A imagem do mestre está na tela dela? A parede que a imagem desenha não ganha sombra por cima (item 27). */
  readonly temImagem: () => boolean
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
  const gastar = criarGastoDaSombra()
  const doChao = criarSombraDoChao({ pedir: ctx.pedir, medidas, aoMedir: () => publicarMedidas(el, medidas) })
  sombrasDoChao.addChild(doChao.no)
  const comTapete = criarMoveisComTapete(doChao)
  // A das peças que o mestre pôs numa camada mais baixa entra no mundo noutra altura: leva a máscara dela junto.
  const deBaixo = new Container()
  deBaixo.label = 'sombrasDoChaoDeBaixo'
  deBaixo.eventMode = 'none'
  deBaixo.interactiveChildren = false
  const mascaraDeBaixo = new Graphics(knownMask.context)
  deBaixo.addChild(mascaraDeBaixo, doChao.deBaixo)
  deBaixo.mask = mascaraDeBaixo
  const lugarDeBaixo = criarLugarDeBaixo(sombrasDoChao)
  const paresDe = criarParesDoJogador()
  let listas: { chave: readonly unknown[]; paredes: readonly Wall[]; objetos: readonly Prop[]; telhados: readonly TelhadoNaCena[]; lugares: LugaresDaCena } | null = null

  function cenaDe(mapa: MapData, quando: QuandoDoSol): CenaDoChao | null {
    // `sombrasNovasLigadas` já traz o "Efeitos do mapa" dela e o modo leve (`redesenho.ts`).
    if (ctx.leve || !sombrasNovasLigadas() || mapa.sombras?.ligado !== true) return null
    const temImagem = ctx.temImagem()
    const chave = [mapa.walls, mapa.props, mapa.regions, mapa.predios, mapa.hiddenLayers, mapa.camadasDoJogador, temImagem]
    if (listas === null || listas.chave.some((v, i) => v !== chave[i])) {
      const camadas = contextoDoJogador(mapa)
      const paredes = visibleWalls(mapa.walls, mapa.hiddenLayers).filter((w) => camadas.alfa(camadas.camadaDe('parede', w)) > 0 && !(temImagem && aImagemPinta(w)))
      const objetos = visibleProps(mapa.props, mapa.hiddenLayers).filter((p) => camadas.alfa(camadas.camadaDe('objeto', p)) > 0)
      const telhados = telhadosDaCena(visibleRegions(mapa.regions, mapa.hiddenLayers), mapa.walls, (r) => camadas.alfa(camadas.camadaDe('telhado', r)), mapa.predios, mapa.grid)
      listas = { chave, paredes, objetos, telhados, lugares: lugaresDaCena(NO_JOGADOR, entradaDoJogador(mapa, paresDe(mapa)), camadas.camadaDe, paredes, objetos) }
    }
    return { chave: mapa.id, paredes: listas.paredes, objetos: listas.objetos, telhados: listas.telhados, lugares: listas.lugares, grid: mapa.grid, larguraDoMapa: mapa.width, alturaDoMapa: mapa.height, pe: mapa.sombras.pe, sol: solDaCena(mapa.sombras, quando) }
  }

  return {
    sombrasDoChaoMask,
    sombrasDoChao,
    sombrasDasFichas,
    sombras: {
      quadro({ mapa, periodo, hora, vista }) {
        const cena = cenaDe(mapa, { periodo, hora })
        // O carimbo, que tem a sombra dele, segue o mesmo sol.
        definirSolDaCena(cena === null ? null : cena.sol)
        doChao.definir(cena)
        sombrasDoChao.visible = cena !== null
        lugarDeBaixo.por(deBaixo, sombrasDoChao.parent, cena === null ? null : cena.lugares)
        if (cena !== null && gastar((ms) => doChao.pintar(vista, ms))) ctx.pedir()
      },
      moveis: comTapete.moveis,
      lugarDaImagem: comTapete.lugarDaImagem,
      medidas,
      destruir() {
        comTapete.destruir()
        doChao.destruir()
        if (!deBaixo.destroyed) deBaixo.destroy({ children: true })
      },
    },
  }
}
