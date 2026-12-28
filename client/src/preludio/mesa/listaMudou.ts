/**
 * A lista "Para posicionar" de algum mapa mudou NESTA janela. Quem ouve é o
 * editor (`ParaPosicionarNoEditor.tsx`), que está no pacote principal: por isso
 * este aviso não importa nada do Prelúdio. Ligar a moldura ao mapa que já está
 * aberto, pelo painel ao lado dele, não troca de mapa nem tira o foco da
 * janela, e sem o aviso a lista só apareceria na próxima abertura.
 */

const ouvintes = new Set<() => void>()

export function avisarQueAListaMudou(): void {
  for (const ouvinte of ouvintes) ouvinte()
}

/** Devolve como parar de ouvir. */
export function ouvirALista(ouvinte: () => void): () => void {
  ouvintes.add(ouvinte)
  return () => {
    ouvintes.delete(ouvinte)
  }
}
