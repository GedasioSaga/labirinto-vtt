/**
 * O MAPA PARA ENQUANTO NÃO SE VÊ (31/12/2026): uma animação de tela cheia cobre o mapa inteiro, e desenhá-lo por baixo só tira quadros dela.
 * Quem cobre avisa aqui; cada tela de mapa para o relógio dela e volta quando a última sai.
 */
let cobrindo = 0
const ouvintes = new Set<(coberta: boolean) => void>()
const avisar = (): void => ouvintes.forEach((ouvir) => ouvir(cobrindo > 0))

export const telaEstaCoberta = (): boolean => cobrindo > 0

/** Devolve o descobrir, que só vale uma vez. */
export function cobrirATela(): () => void {
  cobrindo += 1
  if (cobrindo === 1) avisar()
  let aberta = true
  return () => {
    if (!aberta) return
    aberta = false
    cobrindo -= 1
    if (cobrindo === 0) avisar()
  }
}

/** Para o relógio de um mapa enquanto a tela estiver coberta. Devolve o parar de olhar. */
export function pausarCoberto(ticker: { start: () => void; stop: () => void }): () => void {
  const ouvir = (coberta: boolean): void => (coberta ? ticker.stop() : ticker.start())
  if (cobrindo > 0) ouvir(true)
  ouvintes.add(ouvir)
  return () => void ouvintes.delete(ouvir)
}
