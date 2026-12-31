import type { ReactNode } from 'react'
import type { TipoDeLugar } from '../../types/mapa/lugares'

/** O que cada lugar tem de mais fácil de reconhecer, visto de cima. As cores são de mapa (relva, areia, lona), não da interface. */
const DESENHO: Readonly<Record<TipoDeLugar, ReactNode>> = {
  parque: (
    <>
      <circle cx="16" cy="15" r="9.5" fill="none" stroke="#f1e3c2" strokeWidth="1.6" />
      <path d="M16 5.5v19M6.5 15h19M9.3 8.3l13.4 13.4M22.7 8.3 9.3 21.7" stroke="#f1e3c2" strokeWidth="0.7" />
      {[[16, 5.5], [25.5, 15], [16, 24.5], [6.5, 15]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="2.1" fill="#b23b3b" />)}
      {[[22.7, 8.3], [22.7, 21.7], [9.3, 21.7], [9.3, 8.3]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="2.1" fill="#d99a35" />)}
      <path d="M32 24c-3-9 3-15 9-13s6 9 0 10-10-7-4-10" fill="none" stroke="#8a4a2f" strokeWidth="2.2" />
    </>
  ),
  circo: (
    <>
      <circle cx="24" cy="16" r="13" fill="#f1e3c2" />
      {[0, 45, 90, 135, 180, 225, 270, 315].map((g) => <path key={g} d="M24 16 21.5 3.2h5z" fill="#a8323a" transform={`rotate(${g} 24 16)`} />)}
      <circle cx="24" cy="16" r="2" fill="#d9a441" />
      <path d="M22 29h4v3h-4z" fill="#d8b87a" />
    </>
  ),
  jardim: (
    <>
      <path d="M24 6v24M6 20h34" stroke="#d8b87a" strokeWidth="4" strokeLinecap="round" />
      <circle cx="24" cy="18" r="6" fill="#d8cfba" />
      <circle cx="24" cy="18" r="3.8" fill="#4c96ad" />
      <path d="M31 4h12v11H31zM34 7h6M34 7v5M37 12h6" fill="none" stroke="#2f5b2a" strokeWidth="1.7" />
      <circle cx="10" cy="9" r="4.4" fill="#2f6b3c" />
      <circle cx="15" cy="7" r="2.8" fill="#3c7f49" />
      <circle cx="39" cy="26" r="4" fill="#2f6b3c" />
    </>
  ),
  teatroAberto: (
    <>
      <path d="M15 3h18v7H15z" fill="#8f5a34" />
      <path d="M15 9a9 6 0 0 1 18 0z" fill="#b23b3b" />
      {[9, 12.5, 16].map((r) => <path key={r} d={`M${24 - r} 13a${r} ${r} 0 0 0 ${2 * r} 0`} fill="none" stroke="#e2c58c" strokeWidth="2.3" />)}
    </>
  ),
  teatroFechado: (
    <>
      <path d="M12 2h24v30H12z" fill="#6f675c" />
      <path d="M14 4h20v26H14z" fill="#b88a5b" />
      <path d="M17 5h14v7H17z" fill="#d9b27a" />
      <path d="M17 5h3.5v7H17zM27.5 5H31v7h-3.5z" fill="#a8323a" />
      {[16, 19.5, 23].map((y) => <path key={y} d={`M16 ${y}q4 2.6 7 1.4M25 ${y + 1.4}q3 1.2 7-1.4`} fill="none" stroke="#8a2630" strokeWidth="1.8" />)}
    </>
  ),
  arena: (
    <>
      <circle cx="24" cy="17" r="14" fill="#7a7266" />
      <circle cx="24" cy="17" r="11" fill="none" stroke="#d9b980" strokeWidth="4" strokeDasharray="14.3 3" />
      <circle cx="24" cy="17" r="7" fill="#e6cf97" />
      <path d="M22 2.5h4v5h-4z" fill="#a8323a" />
    </>
  ),
}

/** O retrato de um lugar no cartão da escolha. O nome vem ao lado: o desenho é só para o olho. */
export const MiniaturaDoLugar = ({ tipo }: { readonly tipo: TipoDeLugar }) => (
  <svg className="lb-lugares__retrato" viewBox="0 0 48 34" aria-hidden="true" focusable="false">
    <rect width="48" height="34" rx="4" fill="#7fa45c" />
    {DESENHO[tipo]}
  </svg>
)
