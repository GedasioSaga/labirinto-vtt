import { Container, Graphics } from 'pixi.js'
import { criarAguaDoMapa } from '../../pixi/aguaDoMapa'
import { criarCachoeiraDoMapa } from '../../pixi/cachoeiraDoMapa'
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
 *   rio cortado pela comporta (`secoNoRio`, `secando`).
 *
 * Quem chama põe os quatro contêineres nas faixas (`aguaParadaMask`, `aguaParadaContainer`, `aguaVivaMask`,
 * `aguaContainer`) e a `camadaSobreAsPontes` da água na faixa `aguaSobreAsPontes`.
 */
export function montarAguaNaCena(palco: PalcoDaAgua, apoios: ApoiosDaAgua) {
  const { app, el, desenho } = palco
  const { visionMask, barrancoContainer, abismo } = apoios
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
    aoMudar: (estado) => {
      el.dataset.aguas = String(estado.aguas)
      el.dataset.aguaAnimando = String(estado.animando)
    },
  })
  aguaContainer.addChild(agua.camada)
  aguaContainer.mask = aguaVivaMask
  const cachoeira = criarCachoeiraDoMapa({
    renderer: app.renderer,
    ticker: app.ticker,
    pedir: () => desenho.pedir(),
    reducedMotion: prefersReducedMotion,
    jogador: true,
    secoNoRio: (id, s) => agua.secoNoRio(id, s),
    secando: () => agua.secando(),
    aoMudar: (estado) => {
      el.dataset.cachoeiras = String(estado.cortinas)
      el.dataset.cachoeiraAnimando = String(estado.animando)
      el.dataset.cachoeiraMaiorTarefa = String(Math.round(estado.maiorTarefaMs))
    },
  })
  barrancoContainer.addChildAt(cachoeira.camada, barrancoContainer.getChildIndex(abismo) + 1)
  if (agua.camadaParada !== null) aguaParadaContainer.addChild(agua.camadaParada)
  aguaParadaContainer.setMask({ mask: aguaParadaMask, inverse: true })
  return { agua, cachoeira, aguaParadaMask, aguaParadaContainer, aguaVivaMask, aguaContainer }
}

