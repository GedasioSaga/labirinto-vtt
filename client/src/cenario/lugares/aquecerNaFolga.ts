/** Leve, para a página importar na entrada: o motor das animações só baixa aqui, e abre a placa quando a pausa não se nota. */
const FOLGA_NO_MAXIMO_MS = 2000
/** O papel ou a seção do mestre termina de abrir antes. */
const DEPOIS_DE_ABRIR_MS = 300

let marcado = false
/** Sem placa de vídeo não há o que preparar. */
const comecar = (): boolean => {
  if (marcado || typeof WebGL2RenderingContext === 'undefined') return false
  marcado = true
  return true
}
const aquecer = (): void => {
  void import('./tela/aquecer').then(({ aquecerLugares }) => aquecerLugares()).catch(() => undefined)
  void import('./tela/RevelacaoDoLugar').catch(() => undefined)
}

/** A jogadora e a TV: já, com a tela de espera ainda na frente. Depois do mapa à vista, abrir a placa seria uma parada na mão dela. */
export function aquecerNaEntrada(): void {
  if (comecar()) aquecer()
}

/** O mestre: ao abrir onde se escolhe a animação, antes de ele escolher. */
export function aquecerNaFolga(): void {
  if (!comecar()) return
  setTimeout(() => {
    if (typeof requestIdleCallback === 'function') requestIdleCallback(aquecer, { timeout: FOLGA_NO_MAXIMO_MS })
    else aquecer()
  }, DEPOIS_DE_ABRIR_MS)
}
