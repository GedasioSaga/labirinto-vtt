import type { JSX } from 'react'
import type { LugarDoGlobo } from './folhaDeBolas'

/** A GAIOLA do globo, no desenho da peça: o vidro e os braços por trás das bolas, as grades e o funil pela frente. */

const TRACO = '#3f474b'
/** As grades: em pé e deitadas, da curva mais aberta à mais fechada. */
const EM_PE = [0.36, 0.72]
const DEITADAS = [-0.62, -0.22, 0.22, 0.62]

/** Vai antes das bolas. `pe` = até onde os braços descem abaixo do meio do globo. */
export function FundoDaGaiola({ lugar: { x, y, r }, pe = 212 }: { lugar: LugarDoGlobo; pe?: number }): JSX.Element {
  return (
    <>
      <defs>
        <radialGradient id="cas-globo-vidro" cx="0.38" cy="0.32" r="0.75"><stop offset="0" stopColor="#3d4a5e" /><stop offset="0.6" stopColor="#232c3b" /><stop offset="1" stopColor="#161c27" /></radialGradient>
        <linearGradient id="cas-globo-aco" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#70797d" /><stop offset="0.5" stopColor="#a9b1b4" /><stop offset="1" stopColor="#70797d" /></linearGradient>
      </defs>
      <path d={`M${x - r - 34} ${y - 20}h30v${pe + 20}h-30ZM${x + r + 4} ${y - 20}h30v${pe + 20}h-30Z`} fill="url(#cas-globo-aco)" stroke={TRACO} strokeWidth="4" strokeLinejoin="round" />
      <circle cx={x - r - 19} cy={y} r="20" fill="url(#cas-ouro)" stroke="#6b4a10" strokeWidth="4" />
      <circle cx={x + r + 19} cy={y} r="20" fill="url(#cas-ouro)" stroke="#6b4a10" strokeWidth="4" />
      <circle cx={x} cy={y} r={r + 5} fill="url(#cas-globo-vidro)" stroke={TRACO} strokeWidth="5" />
    </>
  )
}

/** Vai por cima das bolas. */
export function FrenteDaGaiola({ lugar: { x, y, r } }: { lugar: LugarDoGlobo }): JSX.Element {
  // O brilho e o funil acompanham o tamanho do globo; o do keno, de raio 205, é a medida.
  const e = r / 205
  return (
    <>
      <g fill="none" stroke="#c4cccf" strokeOpacity="0.5" strokeWidth="3.5">
        <path d={`M${x} ${y - r}v${2 * r}`} />
        {EM_PE.map((abre) => <ellipse key={abre} cx={x} cy={y} rx={r * abre} ry={r} />)}
        {DEITADAS.map((altura) => {
          const meia = r * Math.sqrt(1 - altura * altura)
          return <path key={altura} d={`M${x - meia} ${y + r * altura}q${meia} ${r * altura * 0.36} ${2 * meia} 0`} />
        })}
      </g>
      <circle cx={x} cy={y} r={r + 2} fill="none" stroke="#9aa3a7" strokeWidth="8" />
      <circle cx={x} cy={y} r={r + 6.5} fill="none" stroke={TRACO} strokeWidth="2.5" />
      <path d={`M${x - 148 * e} ${y - 92 * e}A${174 * e} ${174 * e} 0 0 1 ${x - 58 * e} ${y - 164 * e}`} fill="none" stroke="#f4f8ff" strokeWidth={11 * e} strokeLinecap="round" opacity="0.32" />
      <path d={`M${x - 44} ${y + r - 4}h88l-18 34v14h-52v-14Z`} fill="url(#cas-ouro)" fillOpacity="0.55" stroke="#6b4a10" strokeWidth="4" strokeLinejoin="round" />
    </>
  )
}
