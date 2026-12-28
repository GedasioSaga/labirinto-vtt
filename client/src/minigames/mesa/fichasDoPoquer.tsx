import { DesenhoDaFicha, type PropsDoDesenhoDaFicha } from './ficha'

/**
 * As fichas do Pôquer: o mesmo barro das do Blackjack, com valores maiores. A pilha é só o desenho (no máximo 6), e
 * quem a usa escreve o valor ao lado: o número é que manda.
 */

const VALORES = [5000, 1000, 500, 100, 25, 5] as const
type ValorDaFichaDoPoquer = (typeof VALORES)[number]

const NO_DESENHO_MAX = 6
const PERGAMINHO = '#f6ead0'
const COURO = '#2a1a08'

const NA_TELA: Readonly<Record<ValorDaFichaDoPoquer, Omit<PropsDoDesenhoDaFicha, 'texto'>>> = {
  5: { esmalte: '#dccba6', fundo: '#8a7145', tinta: COURO, dentes: 4, corDoDente: '#8a5a2b', tamanhoDoTexto: 40 },
  25: { esmalte: '#2f6148', fundo: '#1b3d2c', tinta: PERGAMINHO, dentes: 6, tamanhoDoTexto: 36 },
  100: { esmalte: '#2c2f42', fundo: '#171926', tinta: PERGAMINHO, dentes: 8, tamanhoDoTexto: 32 },
  500: { esmalte: '#a83224', fundo: '#741d15', tinta: PERGAMINHO, dentes: 10, tamanhoDoTexto: 32 },
  1000: { esmalte: '#c99a48', fundo: '#7c5720', tinta: COURO, dentes: 12, tamanhoDoTexto: 26 },
  5000: { esmalte: '#5b2f55', fundo: '#361a32', tinta: PERGAMINHO, dentes: 16, tamanhoDoTexto: 26 },
}

/** O valor em fichas, das maiores às menores; o que passa do desenho fica só no número. */
function noDesenho(valor: number): ValorDaFichaDoPoquer[] {
  const lista: ValorDaFichaDoPoquer[] = []
  let falta = valor
  for (const v of VALORES) {
    for (; falta >= v && lista.length < NO_DESENHO_MAX; falta -= v) lista.push(v)
  }
  return lista
}

export function PilhaDoPoquer({ valor }: { valor: number }) {
  return (
    <span className="pq-pilha" aria-hidden="true">
      {noDesenho(valor).map((v, i) => (
        <DesenhoDaFicha key={i} texto={String(v)} {...NA_TELA[v]} />
      ))}
    </span>
  )
}
