// A forma do painel do jogador (`PlayerPanel.tsx`): coluna ou gaveta, pela janela, e o traço da aba ativa.

/**
 * Os mesmos cortes de player.css: abaixo de 700 px de largura OU de 481 de
 * altura o painel é gaveta sobre o mapa, e não coluna. O celular deitado
 * (844 x 390) é largo, mas a coluna aberta comia 40% de um mapa de 390 px de
 * altura e passava por baixo da coluna de ações da porta: lá ele também nasce
 * fechado. Duas consultas, e não uma com vírgula: quem simula a janela nos
 * testes responde a cada corte pelo texto exato.
 */
const DRAWER_QUERIES = ['(max-width: 699px)', '(max-height: 480px)'] as const

export function subscribeDrawerScreen(onChange: () => void): () => void {
  if (typeof window.matchMedia !== 'function') return () => {}
  const queries = DRAWER_QUERIES.map((text) => window.matchMedia(text))
  for (const query of queries) query.addEventListener('change', onChange)
  return () => {
    for (const query of queries) query.removeEventListener('change', onChange)
  }
}

/** Sem `matchMedia` (jsdom, navegador muito velho) vale a coluna: é o caso que nunca esconde nada. */
export function isDrawerScreen(): boolean {
  return typeof window.matchMedia === 'function' && DRAWER_QUERIES.some((text) => window.matchMedia(text).matches)
}

/**
 * A largura de desenho do traço da aba ativa (`.pp-tabs__ind` no player.css):
 * a escala leva dela à largura da aba. Escala e não `width`, para o traço
 * correr só com `transform`, sem refazer o layout a cada quadro.
 */
const TAB_INDICATOR_BASE_PX = 100

/**
 * Leva o traço até a aba. `animate` falso, ou o traço ainda sem lugar (a
 * primeira vez), vai direto: sem a transição, e ela volta depois do
 * reflow. Aba escondida (folha fechada) não tem medida, e o traço fica onde está.
 */
export function placeTabIndicator(tabEl: HTMLElement | null | undefined, indicator: HTMLElement | null, animate: boolean): void {
  if (!tabEl || indicator === null || tabEl.offsetWidth === 0) return
  const still = !animate || indicator.dataset.placed !== 'true'
  if (still) indicator.style.transition = 'none'
  indicator.style.transform = `translateX(${tabEl.offsetLeft}px) scaleX(${tabEl.offsetWidth / TAB_INDICATOR_BASE_PX})`
  if (still) {
    // Lê o estilo para o navegador assentar o salto antes de devolver a transição.
    void getComputedStyle(indicator).transform
    indicator.style.transition = ''
  }
  indicator.dataset.placed = 'true'
}
