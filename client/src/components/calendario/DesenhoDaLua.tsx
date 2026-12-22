import { FASES_DA_LUA } from '../../regras/calendario/luas'

const LADO = 20
const MEIO = LADO / 2
const RAIO = 8

/** O pedaço aceso: metade do disco e, do outro lado, a sombra, que é uma elipse que abre e fecha com a volta. */
function aceso(volta: number): string {
  const crescendo = volta < 0.5
  const naBorda = crescendo ? 1 : 0
  const abre = Math.cos(2 * Math.PI * volta)
  // Antes do quarto a sombra come o lado aceso; depois dele, o aceso passa do meio.
  const naSombra = abre > 0 === crescendo ? 0 : 1
  const topo = `${MEIO} ${MEIO - RAIO}`
  return `M ${topo} A ${RAIO} ${RAIO} 0 0 ${naBorda} ${MEIO} ${MEIO + RAIO} A ${(Math.abs(abre) * RAIO).toFixed(2)} ${RAIO} 0 0 ${naSombra} ${topo} Z`
}

export interface DesenhoDaLuaProps {
  /** O nome da fase (`FASES_DA_LUA`); o que não é fase conhecida aparece cheia. */
  fase: string
  /** `#rrggbb`. */
  cor: string
  className?: string
}

/** A lua na fase dela. Só desenho: quem usa escreve o nome e a fase ao lado. */
export function DesenhoDaLua({ fase, cor, className }: DesenhoDaLuaProps) {
  const qual = FASES_DA_LUA.findIndex((nome) => nome === fase)
  const volta = (qual < 0 ? FASES_DA_LUA.indexOf('Cheia') : qual) / FASES_DA_LUA.length
  return (
    <svg className={className} viewBox={`0 0 ${LADO} ${LADO}`} aria-hidden="true" focusable="false">
      <circle cx={MEIO} cy={MEIO} r={RAIO} fill="#23222a" stroke={cor} strokeOpacity={0.55} strokeWidth={1} />
      {volta > 0 && <path d={volta === 0.5 ? `M ${MEIO - RAIO} ${MEIO} a ${RAIO} ${RAIO} 0 1 0 ${2 * RAIO} 0 a ${RAIO} ${RAIO} 0 1 0 ${-2 * RAIO} 0 Z` : aceso(volta)} fill={cor} />}
    </svg>
  )
}
