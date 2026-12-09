import type { PecaDamas, PecaXadrez } from '../../lib/jogosDeMesa/index'

/**
 * Desenho das peças em SVG, vistas de cima (porte de `prototipo/js/pecas.js`
 * e das `<defs>` de `prototipo/index.html` do estúdio). Xadrez: ficha lisa
 * com a silhueta em marchetaria (osso no ébano, nogueira no marfim). Damas:
 * pedra com sulcos; a dama ganha coroa de latão. Dominó: osso com pontos em
 * tom escuro quente. Contorno sempre no tom escuro da própria cor.
 *
 * Os gradientes e silhuetas moram em `<DefsDasPecas>`, uma vez por tabuleiro;
 * ids com prefixo `jm-` para não colidir com o resto da página.
 */

const BASE_DA_PECA = 'M29 75h42a4 4 0 0 1 4 4v2a4 4 0 0 1-4 4H29a4 4 0 0 1-4-4v-2a4 4 0 0 1 4-4z'

export function DefsDasPecas() {
  return (
    <svg className="jm-defs" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id="jm-g-marfim" cx="38%" cy="32%" r="75%">
          <stop offset="0" stopColor="#fbf4e3" />
          <stop offset="0.55" stopColor="#eee2c4" />
          <stop offset="1" stopColor="#d6c49c" />
        </radialGradient>
        <radialGradient id="jm-g-ebano" cx="38%" cy="32%" r="75%">
          <stop offset="0" stopColor="#5e4636" />
          <stop offset="0.55" stopColor="#3d2b20" />
          <stop offset="1" stopColor="#271a11" />
        </radialGradient>
        <radialGradient id="jm-g-creme" cx="38%" cy="32%" r="75%">
          <stop offset="0" stopColor="#f8efd8" />
          <stop offset="0.55" stopColor="#eadbb7" />
          <stop offset="1" stopColor="#cdb88c" />
        </radialGradient>
        <radialGradient id="jm-g-rubi" cx="38%" cy="32%" r="75%">
          <stop offset="0" stopColor="#a5433a" />
          <stop offset="0.55" stopColor="#7d2c26" />
          <stop offset="1" stopColor="#561b16" />
        </radialGradient>
        <linearGradient id="jm-g-osso" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f7f1e3" />
          <stop offset="1" stopColor="#e6dbc4" />
        </linearGradient>
        <linearGradient id="jm-g-latao" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f3ba66" />
          <stop offset="1" stopColor="#c98a35" />
        </linearGradient>
        <marker id="jm-seta-latao" viewBox="0 0 10 10" refX="5.5" refY="5" markerWidth="3.2" markerHeight="3.2" orient="auto-start-reverse">
          <path d="M0 0L10 5L0 10z" fill="#f3ba66" />
        </marker>
        <marker id="jm-seta-pergaminho" viewBox="0 0 10 10" refX="5.5" refY="5" markerWidth="3.2" markerHeight="3.2" orient="auto-start-reverse">
          <path d="M0 0L10 5L0 10z" fill="#eceae4" />
        </marker>
        <symbol id="jm-sil-K" viewBox="0 0 100 100">
          <path d="M44 8h12v11h11v11H56v10H44V30H33V19h11z" />
          <path d="M29 44h42c0 0-2 16-7 27H36c-5-11-7-27-7-27z" />
          <path d={BASE_DA_PECA} />
        </symbol>
        <symbol id="jm-sil-Q" viewBox="0 0 100 100">
          <path d="M22 36l11 18 4-24 7 22 6-28 6 28 7-22 4 24 11-18-8 34H30z" />
          <circle cx="22" cy="32" r="4.5" />
          <circle cx="37" cy="25" r="4.5" />
          <circle cx="50" cy="19" r="5" />
          <circle cx="63" cy="25" r="4.5" />
          <circle cx="78" cy="32" r="4.5" />
          <path d={BASE_DA_PECA} />
        </symbol>
        <symbol id="jm-sil-R" viewBox="0 0 100 100">
          <path d="M28 14h10v8h7v-8h10v8h7v-8h10v18l-7 6v22l5 4v7H30v-7l5-4V38l-7-6z" />
          <path d={BASE_DA_PECA} />
        </symbol>
        <symbol id="jm-sil-B" viewBox="0 0 100 100">
          <circle cx="50" cy="14" r="5.5" />
          <path fillRule="evenodd" d="M50 21C38 31 32 41 32 51c0 10 8 17 18 17s18-7 18-17c0-10-6-20-18-30zM55 33l6 6-12 12-6-6z" />
          <path d="M37 69h26v4H37z" />
          <path d={BASE_DA_PECA} />
        </symbol>
        <symbol id="jm-sil-N" viewBox="0 0 100 100">
          <path
            fillRule="evenodd"
            d="M68 74H31c0-11 5-18 13-23-6 0-12 2-16 6l-7-6c2-10 10-20 21-24l-2-11 9 7c15 0 24 13 24 30 0 9-2 15-5 21zM44 37a3.5 3.5 0 1 0 0 7a3.5 3.5 0 1 0 0-7z"
          />
          <path d={BASE_DA_PECA} />
        </symbol>
        <symbol id="jm-sil-P" viewBox="0 0 100 100">
          <circle cx="50" cy="30" r="13" />
          <path d="M40 45h20l-2 6c5 6 9 13 9 21H33c0-8 4-15 9-21z" />
          <path d={BASE_DA_PECA} />
        </symbol>
        <symbol id="jm-sil-coroa" viewBox="0 0 100 100">
          <path d="M22 66L17 34l17 15 16-24 16 24 17-15-5 32z" />
          <circle cx="17" cy="30" r="5" />
          <circle cx="50" cy="21" r="5.5" />
          <circle cx="83" cy="30" r="5" />
          <path d="M24 71h52a3 3 0 0 1 3 3v3a3 3 0 0 1-3 3H24a3 3 0 0 1-3-3v-3a3 3 0 0 1 3-3z" />
        </symbol>
      </defs>
    </svg>
  )
}

// ------------------------------------------------------------------ xadrez

type TipoXadrez = 'K' | 'Q' | 'R' | 'B' | 'N' | 'P'

const MATERIAL_XADREZ = {
  branca: { fundo: 'url(#jm-g-marfim)', borda: '#8f7b55', sulco: '#cbb68b', incrustacao: '#5f4a2e', relevo: 'rgba(255,251,240,0.9)' },
  preta: { fundo: 'url(#jm-g-ebano)', borda: '#1a100a', sulco: '#5a4332', incrustacao: '#d2b27f', relevo: 'rgba(16,9,4,0.85)' },
} as const

/** Diâmetro da ficha em fração da casa: rei e dama maiores, peão menor. */
export const TAMANHO_XADREZ: Record<TipoXadrez, number> = { K: 0.86, Q: 0.84, R: 0.78, B: 0.78, N: 0.78, P: 0.66 }
export const NOME_XADREZ: Record<TipoXadrez, string> = { K: 'rei', Q: 'dama', R: 'torre', B: 'bispo', N: 'cavalo', P: 'peão' }

const TIPOS_XADREZ: Record<PecaXadrez, TipoXadrez> = {
  K: 'K', Q: 'Q', R: 'R', B: 'B', N: 'N', P: 'P',
  k: 'K', q: 'Q', r: 'R', b: 'B', n: 'N', p: 'P',
}

export function tipoXadrez(peca: PecaXadrez): TipoXadrez {
  return TIPOS_XADREZ[peca]
}

export function ehBranca(peca: PecaXadrez): boolean {
  return peca === TIPOS_XADREZ[peca]
}

export function FichaXadrez({ peca }: { peca: PecaXadrez }) {
  const m = ehBranca(peca) ? MATERIAL_XADREZ.branca : MATERIAL_XADREZ.preta
  const href = `#jm-sil-${tipoXadrez(peca)}`
  return (
    <svg viewBox="0 0 100 100" className="jm-ficha" aria-hidden="true">
      <circle cx="50" cy="50" r="46" fill={m.fundo} stroke={m.borda} strokeWidth="3" />
      <circle cx="50" cy="50" r="39.5" fill="none" stroke={m.sulco} strokeWidth="1.6" />
      <use href={href} x="21" y="21.4" width="58" height="58" fill={m.relevo} />
      <use href={href} x="21" y="20" width="58" height="58" fill={m.incrustacao} />
    </svg>
  )
}

// ------------------------------------------------------------------ damas

const MATERIAL_DAMAS = {
  clara: { fundo: 'url(#jm-g-creme)', borda: '#9a835c', sulco: '#c7b086', luz: 'rgba(255,250,236,0.75)' },
  escura: { fundo: 'url(#jm-g-rubi)', borda: '#3f110e', sulco: '#541a16', luz: 'rgba(222,130,114,0.4)' },
} as const

export const NOME_DAMAS: Record<PecaDamas, string> = { c: 'peça clara', C: 'dama clara', e: 'peça escura', E: 'dama escura' }

export function ehClara(peca: PecaDamas): boolean {
  return peca === 'c' || peca === 'C'
}

export function PedraDamas({ peca }: { peca: PecaDamas }) {
  const m = ehClara(peca) ? MATERIAL_DAMAS.clara : MATERIAL_DAMAS.escura
  const dama = peca === 'C' || peca === 'E'
  return (
    <svg viewBox="0 0 100 100" className="jm-ficha" aria-hidden="true">
      <circle cx="50" cy="50" r="46" fill={m.fundo} stroke={m.borda} strokeWidth="3" />
      <circle cx="50" cy="50.8" r="36" fill="none" stroke={m.luz} strokeWidth="1.4" />
      <circle cx="50" cy="50" r="36" fill="none" stroke={m.sulco} strokeWidth="2.2" />
      {dama ? (
        <>
          <circle cx="50" cy="50" r="29" fill="rgba(28,22,8,0.16)" />
          <use href="#jm-sil-coroa" x="25" y="26" width="50" height="50" fill="rgba(28,22,8,0.45)" />
          <use href="#jm-sil-coroa" x="25" y="24.5" width="50" height="50" fill="url(#jm-g-latao)" />
        </>
      ) : (
        <circle cx="50" cy="50" r="23" fill="none" stroke={m.sulco} strokeWidth="1.6" />
      )}
    </svg>
  )
}

// ------------------------------------------------------------------ dominó

type Ponto = readonly [number, number]

/** Pontos de meia peça (quadrado 100x100), no desenho de peça em pé. */
const PONTOS: readonly (readonly Ponto[])[] = [
  [],
  [[50, 50]],
  [[27, 27], [73, 73]],
  [[27, 27], [50, 50], [73, 73]],
  [[27, 27], [73, 27], [27, 73], [73, 73]],
  [[27, 27], [73, 27], [50, 50], [27, 73], [73, 73]],
  [[28, 24], [72, 24], [28, 50], [72, 50], [28, 76], [72, 76]],
]

function pontosDaMeia(valor: number, deitada: boolean, deslocX: number, deslocY: number, chave: string) {
  return (PONTOS[valor] ?? []).map(([px, py], i) => (
    <circle key={`${chave}${i}`} cx={deslocX + (deitada ? py : px)} cy={deslocY + (deitada ? px : py)} r="9.5" />
  ))
}

/** Peça de dominó: eixo 'h' = `a` à esquerda e `b` à direita; 'v' = `a` em cima e `b` embaixo. */
export function DesenhoDoDomino({ a, b, eixo }: { a: number; b: number; eixo: 'h' | 'v' }) {
  const deitada = eixo === 'h'
  const largura = deitada ? 200 : 100
  const altura = deitada ? 100 : 200
  return (
    <svg viewBox={`0 0 ${largura} ${altura}`} className="jm-domino-svg" aria-hidden="true">
      <rect x="3" y="3" width={largura - 6} height={altura - 6} rx="15" fill="url(#jm-g-osso)" stroke="#a3967c" strokeWidth="5" />
      <path d={deitada ? 'M100 16V84' : 'M16 100H84'} stroke="#b8ab90" strokeWidth="4" strokeLinecap="round" />
      <g fill="#2e2721">
        {pontosDaMeia(a, deitada, 0, 0, 'a')}
        {pontosDaMeia(b, deitada, deitada ? 100 : 0, deitada ? 0 : 100, 'b')}
      </g>
    </svg>
  )
}

export function CostasDomino() {
  return (
    <svg viewBox="0 0 50 100" className="jm-costas-svg" aria-hidden="true">
      <rect x="2.5" y="2.5" width="45" height="95" rx="8" fill="#6a4529" stroke="#3d2513" strokeWidth="4" />
      <circle cx="25" cy="50" r="5.5" fill="#c98a35" />
    </svg>
  )
}
