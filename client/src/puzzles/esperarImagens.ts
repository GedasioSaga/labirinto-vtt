/** Depois disto o painel aparece com o que já chegou: uma imagem presa na rede não pode trancar o puzzle. */
const ESPERA_MAX_MS = 8_000

/**
 * Avisa quando todas as imagens chegaram (ou falharam), ou quando a espera
 * acabou. Devolve quem cancela. Pelo túnel cada imagem chega na sua hora, e o
 * painel pela metade não se entende: por isso a tela espera, mas não para sempre.
 */
export function esperarImagens(urls: readonly string[], aoFicarPronto: () => void): () => void {
  let acabou = false
  let faltam = urls.length
  const avisar = () => {
    if (acabou) return
    acabou = true
    window.clearTimeout(limite)
    aoFicarPronto()
  }
  const limite = window.setTimeout(avisar, ESPERA_MAX_MS)
  const respondeu = () => {
    faltam -= 1
    if (faltam === 0) avisar()
  }
  for (const url of urls) {
    const imagem = new Image()
    imagem.onload = respondeu
    imagem.onerror = respondeu
    imagem.src = url
  }
  return () => {
    acabou = true
    window.clearTimeout(limite)
  }
}
