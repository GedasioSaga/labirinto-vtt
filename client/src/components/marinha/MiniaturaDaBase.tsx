import type { ReactNode } from 'react'
import type { TipoDeBase } from '../../types/mapa/marinha'

const [PEDRA, BRANCO, AZUL, TELHADO, AREIA, RELVA, ROCHA] = ['#c9ccca', '#f0eee6', '#35618f', '#3f648a', '#e3cf9d', '#8fae74', '#77797c']
const casa = (x: number, y: number, w: number, h: number) => <path key={`${x}-${y}`} d={`M${x} ${y}h${w}v${h}h-${w}z`} fill={TELHADO} />
const torre = (x: number, y: number, r = 1.9) => <circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill={BRANCO} stroke={AZUL} strokeWidth="0.7" />

/** O que cada base tem de mais fácil de reconhecer, vista de cima. As cores são de mapa (mar, areia, pedra), não da interface. */
const DESENHO: Readonly<Record<TipoDeBase, ReactNode>> = {
  simples: (
    <>
      <path d="M14 8q10-5 20 0t2 15q-10 7-20 3T14 8z" fill={AREIA} />
      <path d="M17 11h14l3 8-6 6h-8l-5-6z" fill={PEDRA} stroke={BRANCO} strokeWidth="1.4" />
      {casa(24, 13, 5, 3.4)}
      <path d="M22.5 25h3v6h-3z" fill="#a98055" />
      {torre(19, 13, 2.8)}
    </>
  ),
  media: (
    <>
      <path d="M7 7q17-6 34 0t1 19q-18 6-35 0T7 7z" fill={AREIA} />
      <path d="M10 9 24 5l14 4 2 11-9 7H17l-9-7z" fill={PEDRA} stroke={BRANCO} strokeWidth="1.2" />
      <path d="M10 9 24 5l14 4" fill="none" stroke={BRANCO} strokeWidth="2.8" />
      <circle cx="24" cy="17" r="3.4" fill={BRANCO} stroke={AZUL} strokeWidth="1" />
      {[casa(13, 11, 5, 3.4), casa(30, 11, 5, 3.4), casa(12, 18, 4, 4), casa(32, 18, 4, 4)]}
      {[torre(10, 9), torre(24, 5), torre(38, 9)]}
    </>
  ),
  gigante: (
    <>
      <path d="M3 5q21-5 42 0v24q-21 5-42 0z" fill={AREIA} />
      <path d="M5 7h36v20H5z" fill={PEDRA} stroke={BRANCO} strokeWidth="1.1" />
      <path d="M10 9h14l3 7-3 7H10l-3-7z" fill={BRANCO} />
      <path d="M11 10.6h12l2.2 5.4-2.2 5.4H11L8.8 16z" fill={PEDRA} />
      <circle cx="17" cy="16" r="2.4" fill={BRANCO} stroke={AZUL} strokeWidth="0.8" />
      <path d="M33 11h13v4H33zM33 19h13v4H33z" fill="#4b87a8" />
      <path d="M35 12h8l1.6 1-1.6 1h-8z" fill={BRANCO} />
      {[casa(28.5, 9, 3, 4), casa(28.5, 20, 3, 5), casa(12, 12, 3, 2), casa(19, 12, 3, 2)]}
    </>
  ),
  fortaleza: (
    <>
      <path d="M24 1.5q14 1 16 13t-10 16H18Q6 26 8 14.5T24 1.5z" fill={ROCHA} />
      <path d="M24 4l12 6 1 11-8 7H19l-8-7 1-11z" fill={PEDRA} stroke={BRANCO} strokeWidth="2.2" />
      <path d="M24 10l6 3.4v6l-3 3h-6l-3-3v-6z" fill={PEDRA} stroke={BRANCO} strokeWidth="1.8" />
      <path d="M21.5 14h5v5h-5z" fill={TELHADO} />
      {[torre(24, 4), torre(36, 10), torre(37, 21), torre(29, 28), torre(19, 28), torre(11, 21), torre(12, 10)]}
      <path d="M22.7 29h2.6v5h-2.6z" fill="#a98055" />
    </>
  ),
  ilha: (
    <>
      <path d="M4 14Q8 3 22 4t21 8-2 17-13-4-14 5S1 26 4 14z" fill={AREIA} />
      <path d="M6.5 14.5Q10 6 22 6.5t18.5 7-2 13.5-11-4-14 4.5S4 24 6.5 14.5z" fill={RELVA} />
      <circle cx="14" cy="12.5" r="4.6" fill="#9b8a6c" />
      <circle cx="14" cy="12.5" r="2.4" fill="#b3a283" />
      <path d="M26 8.5h11l1.5 6-4 5h-7l-3-5z" fill={PEDRA} stroke={BRANCO} strokeWidth="1.3" />
      {[casa(28, 10.5, 3, 2), casa(33, 10.5, 3, 2), casa(9, 20, 2, 2), casa(12.5, 21.5, 2, 2), casa(9, 23.5, 2, 2)]}
      <circle cx="31.5" cy="15.5" r="1.4" fill={BRANCO} stroke={AZUL} strokeWidth="0.6" />
      <path d="M22.5 22h2v7h-2z" fill="#a98055" />
      {torre(39, 25, 1.5)}
    </>
  ),
}

/** O retrato de uma base no cartão da escolha. O nome vem ao lado: o desenho é só para o olho. */
export const MiniaturaDaBase = ({ tipo }: { readonly tipo: TipoDeBase }) => (
  <svg className="lb-lugares__retrato" viewBox="0 0 48 34" aria-hidden="true" focusable="false">
    <rect width="48" height="34" rx="4" fill="#4b87a8" />
    {DESENHO[tipo]}
  </svg>
)
