/**
 * O VISUAL NOVO NA TELA DO JOGADOR (goal de 22/12/2026): as camadas das frentes novas, montadas num lugar só, porque o
 * `montarCena.ts` está no teto de linhas. Aqui só se cria e se nomeia a faixa; o desenho é do módulo de cada frente.
 */
import { Container, type Application, type Graphics } from 'pixi.js'
import type { DesenhoSobPedido } from '../../pixi/desenhoSobPedido'
import type { ClarosDasJanelasNoMapa } from '../../pixi/luz/clarosDasJanelas'
import { criarBarrasPorCima, type BarrasPorCima } from '../../pixi/passagens/barrasPorCima'
import { tocarSomDePorta } from '../../portas/somDePorta'
import { criarAreasNaCena, criarFaixaDasAreas, type AreasNaCena } from './areasNaCena'
import { montarAlturasNaCena, type AlturasNaCena, type FaixaDasAlturas } from './alturasNaCena'
import { montarBordasNaCena, type BordasNaCena } from './bordasNaCena'
import { montarClarosDasJanelasNaCena } from './clarosDasJanelasNaCena'
import { prefersReducedMotion } from './constantes'
import { criarPorCimaDoTunel, type PorCimaDoTunel } from './porCimaDoTunel'
import { criarPrediosNaCena, type PrediosNaCena } from './prediosNaCena'
import { montarCavernaNaCena, type CavernaNaCena } from './cavernaNaCena'
import { montarCidadeNaCena, type CidadeNaCena } from './cidadeNaCena'
import { criarMoveisLembrados, type MoveisLembradosNaCena } from './moveisLembrados'
import { montarErupcaoNaCena, type ErupcaoNaCena, type FaixaDaErupcao } from './erupcaoNaCena'
import { montarTrensNaCena, type TrensNaCena } from './trensNaCena'
import { montarTrilhosNaCena, type TrilhosNaCena } from './trilhosNaCena'
import { montarSombrasNaCena, type ContextoDasSombrasNaCena, type SombrasNaCena } from './sombrasNaCena'
import { criarTetosDeDentro, type TetosDeDentro } from './tetosDeDentro'
import { criarVideosNaCena, type VideosNaCena } from './videosNaCena'

export interface PartesDoVisualNovo {
  /** SOMBRAS (itens 1, 2 e 4): o pé, o sol e as fichas. */
  readonly sombras: SombrasNaCena
  /** O CLARO DA JANELA no chão (item 13). */
  readonly clarosDasJanelas: ClarosDasJanelasNoMapa
  /** BORDAS VIVAS (itens 6 e 7): as peças da beira e do pé da parede que o recorte trouxe. */
  readonly bordas: BordasNaCena
  /** TRILHOS (28/12/2026): os blocos que o recorte trouxe. */
  readonly trilhos: TrilhosNaCena
  /** CIDADE (P30): as casas e os fundos que ela conhece. */
  readonly cidade: CidadeNaCena
  /** CAVERNA (29/12/2026): as células que ela conhece, e a face da pedra que a névoa descobre. */
  readonly caverna: CavernaNaCena
  /** RELEVO COM ALTURA (29/12/2026): as células e as passagens que ela conhece, a beira que a névoa descobre e a placa da queda. */
  readonly alturas: AlturasNaCena
  /** TREM: os vagões que ela vê, e quem vai neles. */
  readonly trens: TrensNaCena
  /** O VULCÃO VIVO (30/12/2026): a fumaça, as pedras e as marcas onde ela vê, e o clarão. */
  readonly erupcao: ErupcaoNaCena
  /** O TÚNEL do trem: o que fica por cima da névoa e a pedra não tapa sozinha. */
  readonly porCimaDoTunel: PorCimaDoTunel
  /** ÁREAS PRESAS às fichas (item 32): só casas e cor. */
  readonly areasPresas: AreasNaCena
  /** O TELHADO do que ela não vê, dentro da casa em que está (item 20). */
  readonly tetosDeDentro: TetosDeDentro
  /** OS VÍDEOS postos no mapa (item 29), divididos pelos desenhistas dos objetos. */
  readonly videos: VideosNaCena
  /** AS BARRAS DA JAULA por cima da ficha presa (27/12/2026), só com o que o recorte dela trouxe. */
  readonly barrasPorCima: BarrasPorCima
  /** AS MARCAS "?" E "!" (30/12/2026): a faixa delas, acima das fichas. Quem as põe é a camada da vida (`genteNaCena.ts`). */
  readonly marcasDaVida: Container
  /** OS MÓVEIS NA LEMBRANÇA (30/12/2026): os que ela já viu e não vê agora, sob a névoa. */
  readonly moveisLembrados: MoveisLembradosNaCena
  /** PRÉDIO POR FORA (27/12/2026): sem faixa própria, mora nas dos telhados (`roofs` e `peekedRoofs`). */
  readonly predios: PrediosNaCena
}

/** As faixas novas de `FAIXAS_JOGADOR` que nascem aqui. A das copas nasce com os carimbos (`carimbosNaCena.ts`). */
export type FaixaDoVisualNovo =
  | FaixaDasAlturas
  | 'claroDasJanelasMask'
  | 'claroDasJanelas'
  | 'sombrasDoChaoMask'
  | 'sombrasDoChao'
  | 'bordasMask'
  | 'bordasContainer'
  | 'trilhosMask'
  | 'trilhosContainer'
  | 'cavernaChaoMask'
  | 'cavernaChao'
  | 'cavernaRochaMask'
  | 'cavernaRocha'
  | 'cidadeQuintalMask'
  | 'cidadeQuintal'
  | 'cidadeTelhados'
  | 'trensMask'
  | 'trensDoMapa'
  | 'tunelMask'
  | 'tunelDoTrem'
  | 'fumacaMask'
  | 'fumacaDosTrens'
  | FaixaDaErupcao
  | 'areasPresasDoMapa'
  | 'tetosDeDentro'
  | 'sombrasDasFichas'
  | 'barrasDasJaulas'
  | 'marcasDaVida'
  | 'moveisLembrados'

export function montarVisualNovoNaCena(
  el: HTMLElement,
  mascaras: { readonly conhecido: Graphics; readonly visao: Graphics },
  ctx: { readonly app: Application; readonly desenho: DesenhoSobPedido; readonly terreno: Container; readonly terrenoDeBaixo: Container; readonly leve: boolean; readonly buscar: ContextoDasSombrasNaCena['buscar']; readonly temImagem: () => boolean; readonly escala: () => number },
): { readonly faixas: Readonly<Record<FaixaDoVisualNovo, Container>>; readonly partes: PartesDoVisualNovo } {
  const { app, desenho, terreno, terrenoDeBaixo, leve, buscar, temImagem, escala } = ctx
  const { claroDasJanelasMask, claroDasJanelas, clarosDasJanelas } = montarClarosDasJanelasNaCena(mascaras.conhecido)
  const { sombrasDoChaoMask, sombrasDoChao, sombrasDasFichas, sombras } = montarSombrasNaCena(el, mascaras.conhecido, { app, leve, pedir: () => desenho.pedir(), buscar, temImagem })
  const { bordasMask, bordasContainer, bordas } = montarBordasNaCena(el, mascaras.conhecido)
  const { trilhosMask, trilhosContainer, trilhos } = montarTrilhosNaCena(el, mascaras.conhecido)
  const { cidade, ...faixasDaCidade } = montarCidadeNaCena(el, { conhecido: mascaras.conhecido, terreno, terrenoDeBaixo }, () => desenho.pedir(), { ticker: desenho.relogio, reducedMotion: prefersReducedMotion, som: tocarSomDePorta })
  const { caverna, ...faixasDaCaverna } = montarCavernaNaCena(el, mascaras.conhecido, () => desenho.pedir())
  const { alturas, faixas: faixasDasAlturas } = montarAlturasNaCena(el, mascaras, () => desenho.pedir())
  const { trens, ...faixasDosTrens } = montarTrensNaCena(el, mascaras.visao, { relogio: desenho.relogio, buscar })
  const { erupcao, faixas: faixasDaErupcao } = montarErupcaoNaCena(el, mascaras.visao, { tela: app.canvas, relogio: desenho.relogio })
  const areasPresasDoMapa = criarFaixaDasAreas()
  const areasPresas = criarAreasNaCena({ pai: areasPresasDoMapa, ticker: app.ticker, el })
  const tetosDeDentro = criarTetosDeDentro(mascaras.visao)
  const barrasPorCima = criarBarrasPorCima()
  const marcasDaVida = new Container({ label: 'marcasDaVida', eventMode: 'none' })
  const moveisLembrados = criarMoveisLembrados()
  const predios = criarPrediosNaCena({ movimento: { ticker: desenho.relogio, reducedMotion: prefersReducedMotion, escalaDaTela: escala }, el, renderer: app.renderer })
  return {
    faixas: {
      claroDasJanelasMask,
      claroDasJanelas,
      sombrasDoChaoMask,
      sombrasDoChao,
      bordasMask,
      bordasContainer,
      trilhosMask,
      trilhosContainer,
      ...faixasDaCidade,
      ...faixasDaCaverna,
      ...faixasDasAlturas,
      ...faixasDosTrens,
      ...faixasDaErupcao,
      areasPresasDoMapa,
      tetosDeDentro: tetosDeDentro.camada,
      sombrasDasFichas,
      barrasDasJaulas: barrasPorCima.camada,
      marcasDaVida,
      moveisLembrados: moveisLembrados.camada,
    },
    partes: { barrasPorCima, marcasDaVida, moveisLembrados, predios, sombras, clarosDasJanelas, bordas, trilhos, cidade, caverna, alturas, trens, erupcao, porCimaDoTunel: criarPorCimaDoTunel(faixasDosTrens.tunelMask), areasPresas, tetosDeDentro, videos: criarVideosNaCena({ app, desenho, el }) },
  }
}
