/*
 * O que a biblioteca mostra enquanto lê o livro: o esqueleto da lista e o do
 * cartão da escolhida. Saíram do `PaginaItens.tsx` (Fase 3 da arrumação).
 */

export function EsqueletoDoLado() {
  return (
    <div aria-busy="true">
      <div className="mu-bib-esq" style={{ height: 220 }} />
      <div className="mu-bib-esq" style={{ height: 38, marginTop: 14 }} />
    </div>
  )
}

export function EsqueletoDaLista() {
  return (
    <div aria-busy="true">
      <p className="mu-it-sr">Lendo o livro…</p>
      {Array.from({ length: 9 }, (_, indice) => (
        <div key={indice} className="mu-bib-esq" />
      ))}
    </div>
  )
}
