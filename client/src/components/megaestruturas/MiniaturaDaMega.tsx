import type { ReactNode } from 'react'
import type { TipoDeMega } from '../../types/mapa/megaestruturas'

const [TERRA, VAO, BRASA, FERRO, LAJE, CLARO, COBRE, RUA, AGUA, ROXO] = ['#8d7f69', '#1f1a1f', '#d9713a', '#6d5a4c', '#8f7f70', '#c4b39c', '#a5633c', '#a99a80', '#4d8f96', '#6b5478']
const oito = (cx: number, cy: number, r: number, cor: string) => {
  const c = r * 0.55
  return <path d={`M${cx - r + c} ${cy - r}h${2 * (r - c)}l${c} ${c}v${2 * (r - c)}l${-c} ${c}h${-2 * (r - c)}l${-c} ${-c}v${-2 * (r - c)}z`} fill={cor} />
}
const casa = (x: number, y: number, giro: number) => <path key={`${x}-${y}`} d="M-1.7-1.2h3.4v2.4h-3.4z" transform={`translate(${x} ${y}) rotate(${giro})`} fill={x % 2 === 0 ? COBRE : FERRO} />

/** O que cada uma tem de mais fácil de reconhecer, vista de cima. As cores são de mapa (terra, ferro, brasa), não da interface. */
const DESENHO: Readonly<Record<TipoDeMega, ReactNode>> = {
  torreFabrica: (
    <>
      <circle cx="24" cy="17" r="14.6" fill={RUA} />
      <circle cx="24" cy="17" r="12.4" fill={VAO} />
      <circle cx="24" cy="17" r="8.6" fill="none" stroke={BRASA} strokeWidth="1.6" opacity="0.65" />
      <path d="M22.7 4h2.6v26h-2.6zM11 15.7h26v2.6H11z" fill={LAJE} />
      {oito(24, 17, 6.4, FERRO)}
      {oito(24, 17, 4.5, LAJE)}
      {oito(24, 17, 2.4, CLARO)}
      {[[18.6, 11.6], [29.4, 11.6], [18.6, 22.4]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.5" fill={VAO} stroke={COBRE} strokeWidth="0.9" />)}
      {[casa(6, 8, 30), casa(5, 17, 90), casa(8, 27, -35), casa(41, 7, -30), casa(43, 18, 88), casa(40, 27, 32), casa(15, 2.6, 10), casa(34, 2.4, -12), casa(33, 31.6, 12)]}
    </>
  ),
  barragem: (
    <>
      <path d="M0 0h48v13H0z" fill={AGUA} />
      <path d="M3 4h9M18 7h12M35 3h8" stroke={CLARO} strokeWidth="0.9" opacity="0.6" />
      <path d="M0 18h48v7H0z" fill={LAJE} />
      <path d="M0 20.4h48M0 22.8h48" stroke={FERRO} strokeWidth="0.8" />
      <path d="M8 18h5v16H8zM35 18h5v16h-5z" fill={AGUA} />
      <path d="M0 12h48v6.4H0z" fill={CLARO} />
      <path d="M0 15.2h48" stroke={VAO} strokeWidth="2.4" />
      {[5, 24, 43].map((x) => <circle key={x} cx={x} cy="15.2" r="4.6" fill={CLARO} stroke={FERRO} strokeWidth="1" />)}
      <path d="M23 13.4h2.2v11H23zM26 13.4h2.2v11H26z" transform="translate(-1.6 0)" fill={VAO} />
      <path d="M17 27h14v7H17z" fill={COBRE} />
    </>
  ),
  casteloGigante: (
    <>
      <path d="M19.4 21.6h3.6l-.6 11.4h-3.4zM25 21.6h3.6l.4 11.4h-3.4zM13.6 13l3.2 0-2.6 7 .6 4h-3zM31.6 11.6h6.2V4.4h-3v4.2h-3.2z" fill={LAJE} stroke={VAO} strokeWidth="0.7" />
      <path d="M17.6 9.6h12.8v12.4H17.6z" fill={LAJE} stroke={VAO} strokeWidth="0.7" />
      <path d="M17.8 13.6l4 1M17.8 16.2l4 1M17.8 18.8l4 1M30.2 13.6l-4 1M30.2 16.2l-4 1M30.2 18.8l-4 1" stroke={FERRO} strokeWidth="0.8" />
      <path d="M20.6 3.4l1 -1.6 1.1 1.2 1.3-2 1.3 2 1.1-1.2 1 1.6.2 3-1.6 3h-4l-1.6-3z" fill={CLARO} />
      <path d="M21.8 5.2h1.4M24.8 5.2h1.4" stroke={BRASA} strokeWidth="1.1" />
      {oito(24, 15.2, 1.7, BRASA)}
      {oito(15.4, 11.6, 2.9, ROXO)}
      {oito(32.6, 11.6, 2.9, ROXO)}
      {oito(20.9, 26, 2.2, ROXO)}
      {oito(27.1, 26, 2.2, ROXO)}
      <path d="M11.4 24h3.8v2.6l-.9 2.2h-2l-.9-2.2zM34.5 4.4h3.6V1.8L37.2.4h-1.8l-.9 1.4z" fill={CLARO} />
      {[casa(5, 7, 24), casa(6, 27, -18), casa(42, 14, 80), casa(41, 27, 20), casa(34, 24, -30)]}
    </>
  ),
}

/** O retrato dela no cartão da escolha. O nome vem ao lado: o desenho é só para o olho. */
export const MiniaturaDaMega = ({ tipo }: { readonly tipo: TipoDeMega }) => (
  <svg className="lb-lugares__retrato" viewBox="0 0 48 34" aria-hidden="true" focusable="false">
    <rect width="48" height="34" rx="4" fill={TERRA} />
    {DESENHO[tipo]}
  </svg>
)
