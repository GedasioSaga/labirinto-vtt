import './avisosNoJogo.css'

/**
 * OS AVISOS COM UM JOGO DE CARTAS ABERTO (25/12/2026) — a janela larga cobre o
 * pé da tela, onde os avisos moram, e a mão da jogadora toma o pé dela. O que
 * sobra livre nas quatro mesas de cartas, em qualquer tela de PC, é o meio do
 * cabeçalho: do nome do jogo até o "Chat". Os avisos passam para lá, o primeiro
 * a chegar encostado nos botões e os outros à esquerda dele. Os tabuleiros
 * (janela estreita) resolvem no CSS: o aviso fica ao lado.
 */

/** Entre um aviso e outro, e entre o primeiro e os botões. */
const VAO_PX = 8
const ATE_OS_BOTOES_PX = 12
/** Da borda da janela até passar do nome do jogo mais comprido ("Blackjack"). A linha dos nomes de quem joga pode ficar embaixo. */
const NOME_DO_JOGO_PX = 112

/**
 * A largura de cada aviso para todos caberem na faixa: quem cabe na parte dele
 * fica como é, e o que ele não usa sobra para os compridos, que quebram linha.
 */
export function largurasNoCabecalho(naturais: readonly number[], faixa: number): number[] {
  const larguras = [...naturais]
  let resta = faixa - VAO_PX * (naturais.length - 1)
  const doMenor = naturais.map((_, i) => i).sort((a, b) => naturais[a] - naturais[b])
  doMenor.forEach((indice, posto) => {
    larguras[indice] = Math.min(naturais[indice], Math.floor(resta / (naturais.length - posto)))
    resta -= larguras[indice]
  })
  return larguras
}

/** A janela de cartas aberta (guardada na pílula ou sem partida, `null`). */
export function janelaDeCartas(doc: Document): HTMLElement | null {
  return doc.querySelector<HTMLElement>('.pp-jogo-de-mesa > .jm-janela--cartas')
}

/** O da viagem forçada já mora no alto; o da revelação, no canto dela; o dos convites, na caixa deles. */
export function vaiAoCabecalho(aviso: HTMLElement): boolean {
  return aviso.matches('.pp-notice:not(.pp-notice--por-cima):not(.pp-notice--no-cartao)') && aviso.closest('.pp-jogo-de-mesa-cartoes') === null
}

/** Põe os avisos no cabeçalho da janela, na ordem em que chegaram, da direita para a esquerda. O desenho é do CSS. */
export function porNoCabecalho(janela: HTMLElement, avisos: readonly HTMLElement[]): void {
  const [tela, topo, acoes] = [janela.parentElement, janela.querySelector('.jm-janela-topo'), janela.querySelector('.jm-janela-acoes')].map((um) => um?.getBoundingClientRect())
  if (tela === undefined || topo === undefined || acoes === undefined || avisos.length === 0) return
  const borda = acoes.left - ATE_OS_BOTOES_PX
  // A largura natural: sem a que a última arrumação deu.
  for (const aviso of avisos) aviso.style.removeProperty('--pp-jogo-largura')
  const larguras = largurasNoCabecalho(avisos.map((aviso) => aviso.offsetWidth), borda - topo.left - NOME_DO_JOGO_PX)
  let direita = tela.right - borda
  avisos.forEach((aviso, i) => {
    aviso.style.setProperty('--pp-jogo-largura', `${larguras[i]}px`)
    aviso.style.setProperty('--pp-jogo-topo', `${Math.round(topo.top - tela.top + topo.height / 2)}px`)
    aviso.style.setProperty('--pp-jogo-direita', `${Math.round(direita)}px`)
    direita += larguras[i] + VAO_PX
  })
}
