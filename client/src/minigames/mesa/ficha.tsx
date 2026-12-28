/**
 * As fichas da mesa: barro esmaltado com dentes de pergaminho na borda. O valor
 * está escrito e muda também o número de dentes, para não depender da cor.
 */

export const VALORES_DAS_FICHAS = [100, 50, 20, 10] as const
export type ValorDaFicha = (typeof VALORES_DAS_FICHAS)[number]

const NA_TELA: Readonly<Record<ValorDaFicha, { esmalte: string; fundo: string; tinta: string; dentes: number }>> = {
  10: { esmalte: '#a83224', fundo: '#741d15', tinta: '#f6ead0', dentes: 4 },
  20: { esmalte: '#2f6148', fundo: '#1b3d2c', tinta: '#f6ead0', dentes: 6 },
  50: { esmalte: '#2c2f42', fundo: '#171926', tinta: '#f6ead0', dentes: 8 },
  100: { esmalte: '#c99a48', fundo: '#7c5720', tinta: '#2a1a08', dentes: 12 },
}

const RAIO_DOS_DENTES = 42
const VOLTA = 2 * Math.PI * RAIO_DOS_DENTES

export interface PropsDoDesenhoDaFicha {
  texto: string
  esmalte: string
  fundo: string
  tinta: string
  /** Quantos dentes na borda, e a cor deles. */
  dentes: number
  corDoDente?: string
  tamanhoDoTexto: number
}

/** Uma ficha, com o valor que o jogo quiser: as do Blackjack e as do Pôquer são do mesmo barro. */
export function DesenhoDaFicha({ texto, esmalte, fundo, tinta, dentes, corDoDente = '#f1e6cb', tamanhoDoTexto }: PropsDoDesenhoDaFicha) {
  const passo = VOLTA / dentes
  return (
    <svg className="bj-ficha" viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="48" fill={esmalte} stroke={fundo} strokeWidth="3" />
      <circle cx="50" cy="50" r={RAIO_DOS_DENTES} fill="none" stroke={corDoDente} strokeWidth="11" strokeDasharray={`${passo * 0.36} ${passo * 0.64}`} />
      <circle cx="50" cy="50" r="33" fill={esmalte} stroke={fundo} strokeWidth="2.5" />
      <text x="50" y="62" fill={tinta} fontSize={tamanhoDoTexto} fontWeight="700" textAnchor="middle">
        {texto}
      </text>
    </svg>
  )
}

export function Ficha({ valor }: { valor: ValorDaFicha }) {
  return <DesenhoDaFicha texto={String(valor)} {...NA_TELA[valor]} tamanhoDoTexto={valor === 100 ? 32 : 36} />
}

/** O valor em fichas, das maiores às menores. */
export function emFichas(valor: number): ValorDaFicha[] {
  const lista: ValorDaFicha[] = []
  let falta = valor
  for (const v of VALORES_DAS_FICHAS) {
    for (; falta >= v; falta -= v) lista.push(v)
  }
  return lista
}

/** A aposta como ela fica no feltro; o número vai escrito ao lado por quem a usa. */
export function PilhaDeFichas({ valor }: { valor: number }) {
  return (
    <span className="bj-pilha" aria-hidden="true">
      {emFichas(valor).map((v, i) => (
        <Ficha key={i} valor={v} />
      ))}
    </span>
  )
}
