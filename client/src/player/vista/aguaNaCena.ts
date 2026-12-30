import { Container, Graphics } from 'pixi.js'
import { medidaNoRecorte } from '../../lib/agua/comporta'
import { larguraDoRio } from '../../lib/agua/dados'
import { curvaGuardada, pontoMaisPerto } from '../../lib/agua/forma'
import { criarAguaDoMapa, type AguaDoMapa } from '../../pixi/aguaDoMapa'
import { criarAreiaDoFundoNoMapa } from '../../pixi/areiaDoFundoNoMapa'
import { criarCachoeiras } from '../../pixi/cachoeiraDoMapa'
import type { Agua } from '../../types/map'
import type { GlidePoint } from '../tokenGlide'
import { faixaDaCaverna } from './cavernaNaCena'
import { prefersReducedMotion } from './constantes'
import type { Scene } from './cena'

/** O que a montagem da água usa do palco do `montarCena` (o mesmo `app`, elemento e desenho sob pedido). */
export interface PalcoDaAgua {
  app: Scene['app']
  el: HTMLDivElement
  desenho: Scene['desenho']
}

/** Onde a água se pendura na cena: a visão de agora (as máscaras), o contêiner do barranco e a camada do abismo. */
export interface ApoiosDaAgua {
  visionMask: Graphics
  /** O que ela conhece: a cachoeira do relevo nunca cai fora daqui. */
  knownMask: Graphics
  barrancoContainer: Container
  abismo: Container
}

/**
 * A ÁGUA E A CACHOEIRA na tela do jogador (Passo 0 do plano das mecânicas, `docs/planos/mecanicas-novas/PLANO.md`:
 * saiu do `montarCena.ts`, sem mudar o que a jogadora vê). Cria as camadas na mesma ordem de antes:
 *
 * - ÁGUA (12/11/2026): a viva só na visão de agora; a parada (o tempo congelado) em todo o resto, sob a névoa do
 *   lembrado, que a escurece. O nunca visto fica sob o preto da névoa, e o recorte nem manda a água de lá. As duas
 *   máscaras são a visão (contexto compartilhado).
 * - CACHOEIRA: logo acima do abismo, sob a mesma máscara do conhecido; só da água que ele conhece. Seca junto com o
 *   rio cortado pela comporta (`secoNoRio`, `secando`). A que desce o RELEVO (30/12/2026) tem faixa própria, acima da pedra
 *   dele (`faixasDaQueda`), com a máscara do conhecido: de baixo ela vê a água cair, e do andar de cima, nada.
 *
 * - AREIA NO MAR DO FUNDO (28/12/2026): embaixo de todo o Chão, sem máscara: o recorte já vem cortado no que ela conhece,
 *   e o mar do fundo em volta também anda no lembrado.
 *
 * Quem chama põe os quatro contêineres nas faixas (`aguaParadaMask`, `aguaParadaContainer`, `aguaVivaMask`,
 * `aguaContainer`) e a `camadaSobreAsPontes` da água na faixa `aguaSobreAsPontes`.
 */
export function montarAguaNaCena(palco: PalcoDaAgua, apoios: ApoiosDaAgua) {
  const { app, el, desenho } = palco
  const { visionMask, knownMask, barrancoContainer, abismo } = apoios
  const aguaParadaMask = new Graphics(visionMask.context)
  const aguaParadaContainer = new Container()
  aguaParadaContainer.eventMode = 'none'
  aguaParadaContainer.interactiveChildren = false
  const aguaVivaMask = new Graphics(visionMask.context)
  const aguaContainer = new Container()
  aguaContainer.eventMode = 'none'
  aguaContainer.interactiveChildren = false
  const agua = criarAguaDoMapa({
    renderer: app.renderer,
    ticker: app.ticker,
    pedir: () => desenho.pedir(),
    reducedMotion: prefersReducedMotion,
    comCopiaParada: true,
    aquecerCedo: true,
    aoMudar: (estado) => {
      el.dataset.aguas = String(estado.aguas)
      el.dataset.aguaAnimando = String(estado.animando)
    },
  })
  aguaContainer.addChild(agua.camada)
  aguaContainer.mask = aguaVivaMask
  const queda = faixaDaCaverna('cachoeiraDoRelevo', knownMask)
  const cachoeira = criarCachoeiras({
    renderer: app.renderer,
    ticker: app.ticker,
    pedir: () => desenho.pedir(),
    reducedMotion: prefersReducedMotion,
    jogador: true,
    secoNoRio: (id, s) => agua.secoNoRio(id, s),
    secando: () => agua.secando(),
    aoMudar: (estado) => {
      queda.no.visible = estado.doRelevo > 0
      el.dataset.cachoeiras = String(estado.cortinas)
      el.dataset.cachoeirasDoRelevo = String(estado.doRelevo)
      el.dataset.cachoeiraAnimando = String(estado.animando)
      el.dataset.cachoeiraMaiorTarefa = String(Math.round(estado.maiorTarefaMs))
    },
  })
  barrancoContainer.addChildAt(cachoeira.camada, barrancoContainer.getChildIndex(abismo) + 1)
  queda.no.addChild(cachoeira.camadaDoRelevo)
  const areiaDoFundo = criarAreiaDoFundoNoMapa({ renderer: app.renderer, ticker: app.ticker, pedir: () => desenho.pedir(), reducedMotion: prefersReducedMotion })
  if (agua.camadaParada !== null) aguaParadaContainer.addChild(agua.camadaParada)
  aguaParadaContainer.setMask({ mask: aguaParadaMask, inverse: true })
  return { agua, areiaDoFundo, cachoeira, faixasDaQueda: { cachoeiraDoRelevoMask: queda.mascara, cachoeiraDoRelevo: queda.no }, aguaParadaMask, aguaParadaContainer, aguaVivaMask, aguaContainer }
}

/**
 * A ÁGUA QUE VOLTA EMPURRA (comporta, conselho de 14/12/2026): quanto a ficha desenhada em `ponto` (no leito seco)
 * espera, em ms, a frente da água que volta chegar a ela antes de deslizar para a margem. Sem rio voltando ali, 0.
 * O mestre já manda a ficha na margem; aqui só se decide QUANDO ela sai (`syncGlide`, `espera`).
 */
export function esperaDaAguaQueVolta(agua: Pick<AguaDoMapa, 'secando' | 'esperaDaFrente'>, aguas: readonly Agua[] | undefined, grid: number, ponto: GlidePoint): number {
  if (!agua.secando() || !(grid > 0)) return 0
  let espera = 0
  for (const a of aguas ?? []) {
    if (a.tipo !== 'rio') continue
    // O rio do jogador chega sem os pontos (só os trechos do recorte); o da Visão de jogador, inteiro.
    const perto = a.recorte === undefined ? pontoMaisPerto(curvaGuardada(a, grid), ponto.x, ponto.y) : medidaNoRecorte(a, ponto.x, ponto.y)
    if (perto === null || perto.distancia > (larguraDoRio(a) * grid) / 2) continue
    espera = Math.max(espera, agua.esperaDaFrente(a.id, perto.s))
  }
  return espera
}
