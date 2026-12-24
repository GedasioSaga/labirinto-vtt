import type { ReactNode } from 'react'
import { lerCartaFrancesa, type Naipe, type ValorDaCarta } from '../../lib/jogosDeMesa/frances'

/**
 * O baralho francês da casa (Truco, e depois Blackjack e Buraco), na mesma
 * linguagem do Uno: pergaminho, fio de latão e um medalhão de esmalte. O naipe
 * se distingue sem cor: cada um tem a sua forma e, em cada cor, um é cheio e o
 * outro vazado (copas e paus cheios, ouros e espadas vazados). Valete, dama e
 * rei são emblemas (elmo, rosa, coroa), e não retratos: dá para ler pequeno.
 */

interface NaipeNaTela {
  /** Com o artigo que a frase pede: "7 de copas". */
  nome: string
  esmalte: string
  /** Tom escuro da própria cor: o contorno do medalhão. */
  fundo: string
}

const VINHO = { esmalte: '#a83224', fundo: '#741d15' }
const NOITE = { esmalte: '#2c2f42', fundo: '#171926' }

export const NAIPE_NA_TELA: Readonly<Record<Naipe, NaipeNaTela>> = {
  ouros: { nome: 'ouros', ...VINHO },
  espadas: { nome: 'espadas', ...NOITE },
  copas: { nome: 'copas', ...VINHO },
  paus: { nome: 'paus', ...NOITE },
}

const PERGAMINHO = '#f1e6cb'
const LATAO = '#b98a3c'
const COURO = '#4a3118'

const NOME_DO_VALOR: Partial<Record<ValorDaCarta, string>> = { A: 'Ás', J: 'Valete', Q: 'Dama', K: 'Rei' }

export const nomeDoValor = (valor: ValorDaCarta): string => NOME_DO_VALOR[valor] ?? valor

/** "7 de copas", "Dama de paus", "Curinga". */
export function nomeDaCartaFrancesa(carta: string): string {
  const { naipe, valor } = lerCartaFrancesa(carta)
  return naipe === null ? 'Curinga' : `${nomeDoValor(valor)} de ${NAIPE_NA_TELA[naipe].nome}`
}

const PE = 'M12 13.5c.3 4 1.3 6.6 3.6 8.7H8.4c2.3-2.1 3.3-4.7 3.6-8.7z'

/** O naipe num quadro de 24. */
function TracoDoNaipe({ naipe, tinta }: { naipe: Naipe; tinta: string }) {
  if (naipe === 'copas') return <path fill={tinta} d="M12 21.8C5.2 16.4 2 12.6 2 8.5A5.2 5.2 0 0 1 12 6.6 5.2 5.2 0 0 1 22 8.5c0 4.1-3.2 7.9-10 13.3z" />
  if (naipe === 'ouros') return <path fill="none" stroke={tinta} strokeWidth="2.8" strokeLinejoin="round" d="M12 2.6 19.8 12 12 21.4 4.2 12z" />
  if (naipe === 'espadas') {
    return (
      <>
        <path fill="none" stroke={tinta} strokeWidth="2.6" strokeLinejoin="round" d="M12 2.8c5.9 5.2 8.4 8 8.4 11.1a4 4 0 0 1-7 2.6L12 15l-1.4 1.5a4 4 0 0 1-7-2.6c0-3.1 2.5-5.9 8.4-11.1z" />
        <path fill={tinta} d={PE} />
      </>
    )
  }
  return (
    <>
      <circle cx="12" cy="6.6" r="4.7" fill={tinta} />
      <circle cx="6.6" cy="13.6" r="4.7" fill={tinta} />
      <circle cx="17.4" cy="13.6" r="4.7" fill={tinta} />
      <path fill={tinta} d={PE} />
    </>
  )
}

/** O naipe sozinho, na cor do texto em volta. */
export function SimboloDoNaipe({ naipe, className }: { naipe: Naipe; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <TracoDoNaipe naipe={naipe} tinta="currentColor" />
    </svg>
  )
}

const PETALAS = [0, 72, 144, 216, 288]

/** Elmo, rosa e coroa, num quadro de -20 a 20. */
function Emblema({ valor, tinta, fundo }: { valor: 'J' | 'Q' | 'K'; tinta: string; fundo: string }) {
  if (valor === 'K') {
    return (
      <g fill={tinta}>
        <path d="M-15 8-18.5-8l9.5 6L0-15.5 9-2l9.5-6L15 8z" />
        <rect x="-15" y="11" width="30" height="5" rx="1.5" />
        <circle cx="-18.5" cy="-10" r="2.6" />
        <circle cx="0" cy="-17.5" r="2.6" />
        <circle cx="18.5" cy="-10" r="2.6" />
      </g>
    )
  }
  if (valor === 'J') {
    return (
      <>
        <path fill={tinta} d="M0-15C9.5-15 14-8.5 14 .5V10L5.5 18h-11L-14 10V.5C-14-8.5-9.5-15 0-15z" />
        <path fill={tinta} d="M-1.8-14C-1-19.5 5-21.5 12-19 8-18 4.5-16.5 1.8-13z" />
        <path fill="none" stroke={fundo} strokeWidth="3" strokeLinecap="round" d="M-9.5-1.5h19M0-1.5V14" />
        <path fill="none" stroke={fundo} strokeWidth="2" strokeLinecap="round" d="M5 6h4M5 10h3M-5 6h-4M-5 10h-3" />
      </>
    )
  }
  return (
    <>
      <path fill={tinta} d="M-4 12c-4 .5-8 3-10.5 6.5 5 .8 10-.5 12.5-4zM4 12c4 .5 8 3 10.5 6.5-5 .8-10-.5-12.5-4z" />
      {PETALAS.map((giro) => (
        <circle key={giro} cx="0" cy="-9" r="7.4" fill={tinta} stroke={fundo} strokeWidth="1.8" transform={`translate(0 -1.5) rotate(${giro})`} />
      ))}
      <circle cx="0" cy="-1.5" r="6.2" fill={tinta} stroke={fundo} strokeWidth="1.8" />
      <path fill="none" stroke={fundo} strokeWidth="1.8" strokeLinecap="round" d="M2.5-3.2A3 3 0 1 0 1.8 1" />
    </>
  )
}

function Canto({ valor, naipe, tinta }: { valor: ValorDaCarta; naipe: Naipe; tinta: string }) {
  return (
    <>
      <text x="19" y="31" fill={tinta} fontSize={valor === '10' ? 24 : 29} fontWeight="700" textAnchor="middle" letterSpacing={valor === '10' ? -2 : 0}>
        {valor}
      </text>
      <svg x="10" y="36" width="18" height="18" viewBox="0 0 24 24">
        <TracoDoNaipe naipe={naipe} tinta={tinta} />
      </svg>
    </>
  )
}

function Papel({ children }: { children: ReactNode }) {
  return (
    <svg className="un-face" viewBox="0 0 100 150" aria-hidden="true">
      <rect x="0.75" y="0.75" width="98.5" height="148.5" rx="9" fill={PERGAMINHO} stroke={COURO} strokeWidth="1.5" />
      <rect x="5" y="5" width="90" height="140" rx="6" fill="none" stroke={LATAO} strokeWidth="1.3" />
      {children}
    </svg>
  )
}

function Medalhao({ esmalte, fundo, children }: { esmalte: string; fundo: string; children: ReactNode }) {
  return (
    <>
      <circle cx="50" cy="78" r="30" fill={LATAO} />
      <circle cx="50" cy="78" r="27.5" fill={esmalte} stroke={fundo} strokeWidth="1.6" />
      <g transform="translate(50 78)">{children}</g>
    </>
  )
}

/** A frente da carta. O nome para quem usa leitor de tela fica no elemento que a contém. */
export function CartaFrancesa({ carta }: { carta: string }) {
  const { naipe, valor } = lerCartaFrancesa(carta)
  if (naipe === null) {
    return (
      <Papel>
        <Medalhao esmalte={NOITE.esmalte} fundo={NOITE.fundo}>
          {/* O labirinto das costas: o curinga é a carta da casa. */}
          <path d="M0-3V-10H8V8H-10V-16H15V15H-17V-9" fill="none" stroke={PERGAMINHO} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="0" cy="-1" r="2.6" fill={LATAO} />
        </Medalhao>
        {['', 'rotate(180 50 75)'].map((giro) => (
          <path key={giro} transform={giro} fill={VINHO.esmalte} d="M20 12l2.7 6.2 6.7.6-5.1 4.4 1.5 6.6-5.8-3.5-5.8 3.5 1.5-6.6-5.1-4.4 6.7-.6z" />
        ))}
      </Papel>
    )
  }
  const { esmalte, fundo } = NAIPE_NA_TELA[naipe]
  const figura = valor === 'J' || valor === 'Q' || valor === 'K'
  const lado = valor === 'A' ? 40 : 32
  return (
    <Papel>
      <Medalhao esmalte={esmalte} fundo={fundo}>
        {figura ? (
          <Emblema valor={valor} tinta={PERGAMINHO} fundo={esmalte} />
        ) : (
          <svg x={-lado / 2} y={-lado / 2} width={lado} height={lado} viewBox="0 0 24 24">
            <TracoDoNaipe naipe={naipe} tinta={PERGAMINHO} />
          </svg>
        )}
      </Medalhao>
      <Canto valor={valor} naipe={naipe} tinta={esmalte} />
      <g transform="rotate(180 50 75)">
        <Canto valor={valor} naipe={naipe} tinta={esmalte} />
      </g>
    </Papel>
  )
}
