/**
 * O SOM DE LUGAR QUE ESPERA O PRIMEIRO TOQUE (23/12/2026): o vídeo do YouTube de uma sala ou de um objeto não toca antes
 * de o jogador tocar na tela. Quem espera se anota aqui, e a faixinha "Toque para ouvir"
 * (`player/FaixaTocarParaOuvir.tsx`) aparece por ele como pelos sons da aba Sons. Mora no aparelho, como
 * `ouvirNoEditor.ts`: a página do mestre não mostra a faixinha.
 */

/** Quem espera, e o que fazer DENTRO do toque na faixinha (o iPhone só dá o play ali). */
const esperando = new Map<object, () => void>()
const ouvintes = new Set<() => void>()

/** `aoToque` nulo = `quem` não espera mais. */
export function esperarOToque(quem: object, aoToque: (() => void) | null): void {
  if (aoToque === null ? !esperando.delete(quem) : esperando.has(quem)) return
  if (aoToque !== null) esperando.set(quem, aoToque)
  for (const ouvinte of [...ouvintes]) ouvinte()
}

/** Quantos esperam agora; a faixinha aparece com 1 ou mais. */
export function quantosEsperamOToque(): number {
  return esperando.size
}

export function assinarAEsperaDoToque(ouvinte: () => void): () => void {
  ouvintes.add(ouvinte)
  return () => {
    ouvintes.delete(ouvinte)
  }
}

/** O toque na faixinha: SÍNCRONO, dentro do gesto. */
export function tocarOQueEsperava(): void {
  for (const aoToque of [...esperando.values()]) aoToque()
}
