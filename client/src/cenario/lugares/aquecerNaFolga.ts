/** Leve, para a página importar na entrada: o motor das animações só baixa e se prepara numa folga, depois do mapa na tela. */
const DEPOIS_DO_MAPA_MS = 1200
const FOLGA_NO_MAXIMO_MS = 4000

let marcado = false
export function aquecerNaFolga(): void {
  if (marcado) return
  marcado = true
  const aquecer = (): void => {
    void import('./tela/aquecer').then(({ aquecerLugares }) => aquecerLugares()).catch(() => undefined)
    void import('./tela/RevelacaoDoLugar').catch(() => undefined)
  }
  setTimeout(() => {
    if (typeof requestIdleCallback === 'function') requestIdleCallback(aquecer, { timeout: FOLGA_NO_MAXIMO_MS })
    else aquecer()
  }, DEPOIS_DO_MAPA_MS)
}
