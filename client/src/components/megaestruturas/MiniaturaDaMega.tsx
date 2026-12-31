import type { ReactNode } from 'react'
import type { TipoDeMega } from '../../types/mapa/megaestruturas'

const [TERRA, VAO, BRASA, FERRO, LAJE, CLARO, COBRE, RUA] = ['#8d7f69', '#1f1a1f', '#d9713a', '#6d5a4c', '#8f7f70', '#c4b39c', '#a5633c', '#a99a80']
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
}

/** O retrato dela no cartão da escolha. O nome vem ao lado: o desenho é só para o olho. */
export const MiniaturaDaMega = ({ tipo }: { readonly tipo: TipoDeMega }) => (
  <svg className="lb-lugares__retrato" viewBox="0 0 48 34" aria-hidden="true" focusable="false">
    <rect width="48" height="34" rx="4" fill={TERRA} />
    {DESENHO[tipo]}
  </svg>
)
