import type { JSX, ReactNode } from 'react'
import { BOLAS } from '../../../regras/cassino/keno/cartela'
import { ALTURA, Degrades, LARGURA, Lampadas, naReta, type LugarDaFesta } from '../tela/corpos'
import { GLOBO, RAIO_NA_BANDEJA, vagaDaBandeja } from './encenacao'

/**
 * O CORPO DO KENO: a moldura de aço com rebites, a faixa vermelha e as luzes azuis do painel do mapa (`painelDeKeno`), e no
 * meio a gaiola do globo de bingo. As bolas entram entre o fundo e a frente: passam por trás das grades e por dentro do funil.
 */

export const MEDIDAS_DO_KENO: LugarDaFesta = {
  vidro: { x: GLOBO.x - GLOBO.r, y: GLOBO.y - GLOBO.r, w: 2 * GLOBO.r, h: 2 * GLOBO.r },
  bandeja: { x: GLOBO.x, y: 700, w: 420 },
}

const LETRAS = ['K', 'E', 'N', 'O'] as const
const TRACO = '#3f474b'
const { x: GX, y: GY, r: GR } = GLOBO
const REBITES = [...naReta(26, 24, 26, 696, 9), ...naReta(734, 24, 734, 696, 9)]
const LUZES = [...naReta(52, 84, 52, 520, 9), ...naReta(708, 520, 708, 84, 9)]
const ESTRELAS = [100, 148, 196, 564, 612, 660]
const ESTRELA = 'M0-11l3.2 7.2 7.8.8-5.9 5.2 1.7 7.7L0 6l-6.8 3.9 1.7-7.7L-11-3l7.8-.8Z'
/** As grades da gaiola: em pé e deitadas, da curva mais aberta à mais fechada. */
const EM_PE = [0.36, 0.72]
const DEITADAS = [-0.62, -0.22, 0.22, 0.62]

function Fundo({ semNome }: { semNome: boolean }): JSX.Element {
  return (
    <svg className="cas-corpo" viewBox={`0 0 ${LARGURA} ${ALTURA}`}>
      <Degrades />
      <defs>
        <radialGradient id="kn-vidro" cx="0.38" cy="0.32" r="0.75"><stop offset="0" stopColor="#3d4a5e" /><stop offset="0.6" stopColor="#232c3b" /><stop offset="1" stopColor="#161c27" /></radialGradient>
        <linearGradient id="kn-aco" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#70797d" /><stop offset="0.5" stopColor="#a9b1b4" /><stop offset="1" stopColor="#70797d" /></linearGradient>
      </defs>
      <rect x="8" y="6" width="744" height="708" rx="16" fill="url(#cas-metal)" stroke={TRACO} strokeWidth="4" />
      <rect x="40" y="18" width="680" height="684" rx="6" fill="#1f2a40" stroke={TRACO} strokeWidth="4" />
      {REBITES.map(([x, y]) => <circle key={`${x} ${y}`} cx={x} cy={y} r="5" fill="#8c9599" stroke={TRACO} strokeWidth="2" />)}
      <path d="M42 20h676v46H42Z" fill="url(#cas-vermelho)" />
      <path d="M42 66h676" stroke="#5a1018" strokeWidth="4" />
      {ESTRELAS.map((x) => <path key={x} d={ESTRELA} transform={`translate(${x} 43)`} fill="#f1bb35" />)}
      {!semNome && LETRAS.map((letra, i) => (
        <g key={letra}>
          <circle cx={302 + i * 52} cy="43" r="21" fill="#fbe36a" stroke="#8a5f14" strokeWidth="2.5" />
          <text x={302 + i * 52} y="53" fontSize="28" fontWeight="800" textAnchor="middle" fill="#4a1216" fontFamily="Rockwell, 'Roboto Slab', Georgia, serif">{letra}</text>
        </g>
      ))}
      <Lampadas cor="azul" r={7} pontos={LUZES} />
      {/* Os braços que seguram a gaiola, e o pé dela. */}
      <path d={`M${GX - GR - 34} ${GY - 20}h30v232h-30ZM${GX + GR + 4} ${GY - 20}h30v232h-30Z`} fill="url(#kn-aco)" stroke={TRACO} strokeWidth="4" strokeLinejoin="round" />
      <circle cx={GX - GR - 19} cy={GY} r="20" fill="url(#cas-ouro)" stroke="#6b4a10" strokeWidth="4" />
      <circle cx={GX + GR + 19} cy={GY} r="20" fill="url(#cas-ouro)" stroke="#6b4a10" strokeWidth="4" />
      <circle cx={GX} cy={GY} r={GR + 5} fill="url(#kn-vidro)" stroke={TRACO} strokeWidth="5" />
      {/* A bandeja: 20 berços. */}
      <rect x="62" y="546" width="636" height="134" rx="14" fill="#161c2a" stroke="url(#cas-ouro)" strokeWidth="6" />
      {Array.from({ length: BOLAS }, (_, i) => {
        const { x, y } = vagaDaBandeja(i)
        return <circle key={i} cx={x} cy={y} r={RAIO_NA_BANDEJA + 1} fill="#0e131d" stroke="#34405a" strokeWidth="2.5" />
      })}
    </svg>
  )
}

function Frente(): JSX.Element {
  return (
    <svg className="cas-corpo kn-frente" viewBox={`0 0 ${LARGURA} ${ALTURA}`}>
      <g fill="none" stroke="#c4cccf" strokeOpacity="0.5" strokeWidth="3.5">
        <path d={`M${GX} ${GY - GR}v${2 * GR}`} />
        {EM_PE.map((abre) => <ellipse key={abre} cx={GX} cy={GY} rx={GR * abre} ry={GR} />)}
        {DEITADAS.map((altura) => {
          const meia = GR * Math.sqrt(1 - altura * altura)
          return <path key={altura} d={`M${GX - meia} ${GY + GR * altura}q${meia} ${GR * altura * 0.36} ${2 * meia} 0`} />
        })}
      </g>
      <circle cx={GX} cy={GY} r={GR + 2} fill="none" stroke="#9aa3a7" strokeWidth="8" />
      <circle cx={GX} cy={GY} r={GR + 6.5} fill="none" stroke={TRACO} strokeWidth="2.5" />
      <path d={`M${GX - 148} ${GY - 92}A174 174 0 0 1 ${GX - 58} ${GY - 164}`} fill="none" stroke="#f4f8ff" strokeWidth="11" strokeLinecap="round" opacity="0.32" />
      {/* O funil por onde ela cai. */}
      <path d={`M${GX - 44} ${GY + GR - 4}h88l-18 34v14h-52v-14Z`} fill="url(#cas-ouro)" fillOpacity="0.55" stroke="#6b4a10" strokeWidth="4" strokeLinejoin="round" />
    </svg>
  )
}

/** `children` = o globo com as bolas, entre o fundo e a frente. `semNome` = a placa do prêmio está em cima do nome. */
export function CorpoDoKeno({ semNome = false, children }: { semNome?: boolean; children?: ReactNode }): JSX.Element {
  return (
    <>
      <Fundo semNome={semNome} />
      {children}
      <Frente />
    </>
  )
}
