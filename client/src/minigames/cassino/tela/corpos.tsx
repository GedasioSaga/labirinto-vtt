/**
 * O CORPO DE CADA MÁQUINA: a mesma peça do mapa, vista de perto (`cacaNiquelAntigo`, `cacaNiquelModerno`, `cacaNiquelPirata`,
 * `balcaoDeFichas`), com as mesmas cores. Uma tela de 760 x 720 (o balcão, 760 x 392); a janela dos rolos, a alavanca e os botões entram por cima, nas medidas de `MEDIDAS`.
 */
import type { CSSProperties, JSX } from 'react'
import type { MaquinaDoCassino } from '../../../regras/cassino/maquinas'

/** De onde a festa sai, em unidades do desenho: o vidro estoura, e as fichas assentam na bandeja. */
export interface LugarDaFesta {
  /** O vidro dos rolos, ou o globo do keno. */
  vidro: { x: number; y: number; w: number; h: number }
  /** O fundo da bandeja, onde o monte de fichas da festa assenta: o meio e a largura. */
  bandeja: { x: number; y: number; w: number }
}

interface Medida extends LugarDaFesta {
  /** O letreiro com o prêmio que cresce. */
  letreiro: { x: number; y: number; w: number; h: number }
  /** O botão vermelho de girar; o antigo tem a alavanca. */
  botao?: { x: number; y: number; r: number }
}

export const LARGURA = 760
export const ALTURA = 720

export const MEDIDAS: Readonly<Record<MaquinaDoCassino, Medida>> = {
  antigo: { vidro: { x: 152, y: 246, w: 372, h: 276 }, letreiro: { x: 222, y: 178, w: 232, h: 46 }, bandeja: { x: 338, y: 616, w: 236 } },
  moderno: { vidro: { x: 118, y: 190, w: 524, h: 300 }, letreiro: { x: 250, y: 104, w: 260, h: 44 }, botao: { x: 606, y: 562, r: 44 }, bandeja: { x: 380, y: 684, w: 348 } },
  pirata: { vidro: { x: 118, y: 208, w: 524, h: 300 }, letreiro: { x: 262, y: 150, w: 236, h: 40 }, botao: { x: 612, y: 574, r: 42 }, bandeja: { x: 380, y: 684, w: 264 } },
}

/** Lâmpadas numa curva; quando a máquina festeja, a luz corre de uma para a outra. */
export function Lampadas({ pontos, cor, r = 9 }: { pontos: readonly (readonly [number, number])[]; cor: 'ouro' | 'rosa' | 'azul'; r?: number }): JSX.Element {
  return (
    <g className={`cas-lampadas ${cor}`}>
      {pontos.map(([x, y], i) => (
        <g key={i} className={i % 2 === 0 ? 'cas-lampada par' : 'cas-lampada impar'} style={{ '--vez': i % 4 } as CSSProperties}>
          <circle cx={x} cy={y} r={r + 2.5} fill="#5b3a16" />
          <circle className="cas-lampada__apagada" cx={x} cy={y} r={r} />
          <circle className="cas-lampada__acesa" cx={x} cy={y} r={r} />
          <circle cx={x - r * 0.3} cy={y - r * 0.35} r={r * 0.28} fill="#fffbe8" opacity="0.9" />
        </g>
      ))}
    </g>
  )
}

const noArco = (cx: number, cy: number, rx: number, ry: number, quantas: number): [number, number][] =>
  Array.from({ length: quantas }, (_, i) => {
    const a = Math.PI - (Math.PI * i) / (quantas - 1)
    return [cx + rx * Math.cos(a), cy - ry * Math.sin(a)]
  })
export const naReta = (x1: number, y1: number, x2: number, y2: number, quantas: number): [number, number][] =>
  Array.from({ length: quantas }, (_, i) => [x1 + ((x2 - x1) * i) / (quantas - 1), y1 + ((y2 - y1) * i) / (quantas - 1)])

/** Fichas na bandeja: sempre as mesmas, no mesmo lugar. */
function Fichas({ x, y, w, quantas, joias = false }: { x: number; y: number; w: number; quantas: number; joias?: boolean }): JSX.Element {
  return (
    <g>
      {Array.from({ length: quantas }, (_, i) => {
        const cx = x + ((i * 0.618) % 1) * w
        const cy = y + ((i * 0.38) % 1) * 20
        const joia = joias && i % 7 === 3
        return joia ? (
          <path key={i} d={`M${cx} ${cy - 9}l9 9-9 9-9-9Z`} fill={i % 2 === 0 ? '#c8303a' : '#3f86c9'} stroke="#2b2038" strokeWidth="2" strokeLinejoin="round" />
        ) : (
          <g key={i}>
            <ellipse cx={cx} cy={cy + 3} rx="13" ry="9" fill="#7c5412" />
            <ellipse cx={cx} cy={cy} rx="13" ry="9" fill="#dba535" stroke="#8a5f14" strokeWidth="1.8" />
            <ellipse cx={cx} cy={cy} rx="7.5" ry="4.8" fill="none" stroke="#f7dc8c" strokeWidth="1.6" />
          </g>
        )
      })}
    </g>
  )
}

export function Degrades(): JSX.Element {
  return (
    <defs>
      <linearGradient id="cas-metal" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#d3d6d8" /><stop offset="0.45" stopColor="#aeb2b5" /><stop offset="1" stopColor="#84898d" /></linearGradient>
      <linearGradient id="cas-cupula" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#8e2029" /><stop offset="0.3" stopColor="#dd5058" /><stop offset="0.62" stopColor="#c43740" /><stop offset="1" stopColor="#861c25" /></linearGradient>
      <linearGradient id="cas-madeira" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#8a5236" /><stop offset="1" stopColor="#5d3323" /></linearGradient>
      <linearGradient id="cas-ouro" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f0c65c" /><stop offset="0.5" stopColor="#cf972c" /><stop offset="1" stopColor="#94661a" /></linearGradient>
      <linearGradient id="cas-vermelho" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#d8404a" /><stop offset="1" stopColor="#a02029" /></linearGradient>
      <linearGradient id="cas-osso" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#efe8d6" /><stop offset="1" stopColor="#bfb49a" /></linearGradient>
    </defs>
  )
}

const TRES_SETES = { fontFamily: "Rockwell, 'Roboto Slab', Georgia, serif", fontWeight: 800, textAnchor: 'middle' } as const

function Antigo(): JSX.Element {
  return (
    <>
      <path d="M48 612h580l22 94H26Z" fill="url(#cas-madeira)" stroke="#3a1d12" strokeWidth="4" strokeLinejoin="round" />
      <path d="M88 548h500v84H88Z" fill="#744330" stroke="#3a1d12" strokeWidth="4" strokeLinejoin="round" />
      <path d="M40 688h596" stroke="#b07a55" strokeWidth="3" opacity="0.5" />
      {/* A cúpula de gomos, por trás da frente. */}
      <path d="M84 236C84 92 190 18 338 18s254 74 254 218Z" fill="url(#cas-cupula)" stroke="#5a1018" strokeWidth="4" />
      <g fill="none" stroke="#7a1721" strokeWidth="3" opacity="0.6">
        <path d="M158 232C160 118 214 48 268 27M228 232c4-112 36-172 72-210M338 232V20M448 232c-4-112-36-172-72-210M518 232C516 118 462 48 408 27" />
      </g>
      <path d="M104 210C130 84 214 40 316 36" fill="none" stroke="#ffd2cd" strokeWidth="7" strokeLinecap="round" opacity="0.5" />
      {/* A frente em arco. */}
      <path d="M100 580V262C100 150 210 104 338 104s238 46 238 158v318Z" fill="url(#cas-ouro)" stroke="#6b4a10" strokeWidth="4" strokeLinejoin="round" />
      <path d="M166 236c18-74 92-104 172-104s154 30 172 104Z" fill="#8a5d18" stroke="#5f430f" strokeWidth="3" />
      <text x="338" y="172" fontSize="38" letterSpacing="8" fill="#fff0c4" stroke="#5f430f" strokeWidth="1.5" {...TRES_SETES}>777</text>
      <Lampadas cor="ouro" pontos={noArco(338, 238, 222, 122, 11)} />
      {/* A placa de baixo: fenda da ficha e bandeja. */}
      <path d="M116 528h444v48H116Z" fill="url(#cas-vermelho)" stroke="#6b4a10" strokeWidth="3" strokeLinejoin="round" />
      <rect x="140" y="534" width="118" height="36" rx="4" fill="#e9e1cb" stroke="#6c675a" strokeWidth="2.5" />
      <g strokeWidth="4" strokeLinecap="round"><path d="M150 546h12M150 555h12M150 564h12" stroke="#c8303a" /><path d="M168 546h12M168 555h12M168 564h12" stroke="#3f8f4a" /><path d="M188 546h60M188 555h60M188 564h44" stroke="#847c69" /></g>
      <circle cx="486" cy="554" r="19" fill="url(#cas-ouro)" stroke="#6b4a10" strokeWidth="3" /><rect x="482.5" y="543" width="7" height="22" rx="3.5" fill="#2a1d08" />
      <path d="M210 578h256l14 56H196Z" fill="url(#cas-ouro)" stroke="#6b4a10" strokeWidth="4" strokeLinejoin="round" />
      <path d="M224 588h228l8 34H216Z" fill="#3b3f45" stroke="#5f430f" strokeWidth="2" />
      <Fichas x={238} y={598} w={200} quantas={15} />
      <circle cx="338" cy="668" r="9" fill="url(#cas-ouro)" stroke="#6b4a10" strokeWidth="2.5" />
      {/* O cubo da alavanca. */}
      <rect x="576" y="352" width="42" height="64" rx="8" fill="url(#cas-ouro)" stroke="#6b4a10" strokeWidth="4" />
    </>
  )
}

function Moderno(): JSX.Element {
  return (
    <>
      <path d="M132 172C132 60 240 14 380 14s248 46 248 158Z" fill="url(#cas-ouro)" stroke="#6b4a10" strokeWidth="4" strokeLinejoin="round" />
      <path d="M170 164C174 78 262 44 380 44s206 34 210 120Z" fill="url(#cas-vermelho)" stroke="#6f121a" strokeWidth="4" strokeLinejoin="round" />
      <text x="380" y="96" fontSize="46" letterSpacing="7" fill="#fff1d0" stroke="#6f121a" strokeWidth="1.5" {...TRES_SETES}>777</text>
      <Lampadas cor="ouro" pontos={noArco(380, 160, 232, 130, 11)} r={10} />
      <rect x="62" y="160" width="636" height="350" rx="16" fill="url(#cas-vermelho)" stroke="#6f121a" strokeWidth="4" />
      <rect x="96" y="172" width="568" height="330" rx="10" fill="#2b1d4a" stroke="#160d2b" strokeWidth="4" />
      <Lampadas cor="rosa" pontos={naReta(79, 186, 79, 486, 6)} />
      <Lampadas cor="rosa" pontos={naReta(681, 186, 681, 486, 6)} />
      <path d="M50 506h660l14 112H36Z" fill="#c48a3d" stroke="#6b4a10" strokeWidth="4" strokeLinejoin="round" />
      <path d="M62 518h636" stroke="#efc684" strokeWidth="4" strokeLinecap="round" />
      <rect x="62" y="618" width="636" height="90" rx="14" fill="url(#cas-vermelho)" stroke="#6f121a" strokeWidth="4" />
      <rect x="196" y="634" width="368" height="58" rx="6" fill="#241a33" stroke="#cf972c" strokeWidth="6" />
      <path d="M380 640l6.8 14.6 16 1.900-11.9 10.9 3.2 15.800L380 675.300l-14.1 7.9 3.200-15.800-11.900-10.9 16-1.900Z" fill="#f1bb35" stroke="#8a5f14" strokeWidth="2.5" strokeLinejoin="round" />
    </>
  )
}

function Pirata(): JSX.Element {
  const espada = (
    <g>
      <path d="M96 176 326 74l8 15L108 196Z" fill="#c9d0d6" stroke="#59636c" strokeWidth="3.5" strokeLinejoin="round" />
      <path d="M104 182 328 82" stroke="#f4f7f9" strokeWidth="4" strokeLinecap="round" />
      <path d="M84 150l34 52" stroke="#6b4a10" strokeWidth="17" strokeLinecap="round" /><path d="M84 150l34 52" stroke="#d9a33a" strokeWidth="10" strokeLinecap="round" />
      <path d="M98 180 62 198" stroke="#3a1d12" strokeWidth="17" strokeLinecap="round" /><path d="M98 180 62 198" stroke="#8a5236" strokeWidth="10" strokeLinecap="round" />
    </g>
  )
  return (
    <>
      <path d="M70 196 128 128h504l58 68Z" fill="url(#cas-vermelho)" stroke="#6f121a" strokeWidth="4" strokeLinejoin="round" />
      {espada}
      <g transform="translate(760 0) scale(-1 1)">{espada}</g>
      <rect x="62" y="186" width="636" height="344" rx="10" fill="url(#cas-ouro)" stroke="#6b4a10" strokeWidth="4" />
      <rect x="98" y="200" width="564" height="316" rx="6" fill="#153445" stroke="#0b1f2b" strokeWidth="4" />
      <Lampadas cor="ouro" pontos={naReta(80, 206, 80, 510, 6)} />
      <Lampadas cor="ouro" pontos={naReta(680, 206, 680, 510, 6)} />
      <path d="M48 528h664v92H48Z" fill="url(#cas-madeira)" stroke="#3a1d12" strokeWidth="4" strokeLinejoin="round" />
      <path d="M60 556h640M60 588h640" stroke="#4d291b" strokeWidth="3" opacity="0.7" />
      <rect x="40" y="612" width="680" height="18" rx="4" fill="url(#cas-ouro)" stroke="#6b4a10" strokeWidth="3" />
      <path d="M58 630h644v78H58Z" fill="#6f4a2b" stroke="#3a1d12" strokeWidth="4" strokeLinejoin="round" />
      <path d="M170 632v74M590 632v74" stroke="#d9a33a" strokeWidth="12" />
      <rect x="224" y="628" width="312" height="78" rx="8" fill="#5d3323" stroke="#2e160c" strokeWidth="4" />
      <rect x="240" y="642" width="280" height="50" rx="4" fill="#2f353b" />
      <Fichas x={258} y={654} w={244} quantas={24} joias />
      {/* A caveira, na frente das espadas. */}
      <path d="M380 6c56 0 86 30 86 66 0 22-10 36-24 46l-4 22c-1 8-6 12-14 12h-88c-8 0-13-4-14-12l-4-22c-14-10-24-24-24-46 0-36 30-66 86-66Z" fill="url(#cas-osso)" stroke="#5e5240" strokeWidth="4" strokeLinejoin="round" />
      <path d="M452 62c24 2 40 16 52 40-20-2-34-6-46-18l14 38c-16-10-26-28-28-52Z" fill="#a8252f" stroke="#5a1018" strokeWidth="4" strokeLinejoin="round" />
      <path d="M292 66C292 26 330 4 380 4s88 22 88 62c-28-12-58-16-88-16s-60 4-88 16Z" fill="url(#cas-vermelho)" stroke="#5a1018" strokeWidth="4" strokeLinejoin="round" />
      <path d="M318 40c10-12 24-19 42-22" fill="none" stroke="#ffb9b4" strokeWidth="6" strokeLinecap="round" opacity="0.7" />
      <ellipse cx="350" cy="84" rx="18" ry="19" fill="#2b2620" /><ellipse cx="410" cy="84" rx="18" ry="19" fill="#2b2620" />
      <circle className="cas-olho" cx="350" cy="86" r="7" /><circle className="cas-olho" cx="410" cy="86" r="7" />
      <path d="M380 98l9 17h-18Z" fill="#2b2620" />
    </>
  )
}

/** As hastes da grade: param dos dois lados do vão do meio. */
const HASTES = Array.from({ length: 27 }, (_, i) => 56 + i * 25).filter((x) => x < 262 || x > 498).map((x) => `M${x} 104V216`).join('')

const CORPOS: Readonly<Record<MaquinaDoCassino, () => JSX.Element>> = { antigo: Antigo, moderno: Moderno, pirata: Pirata }

/** Uma pilha de fichas do tamanho do saldo, no traço das fichas do mapa: preta 100, verde 25, vermelha 5, branca 1. */
const CORES_DA_FICHA = [{ vale: 100, cor: '#23262d', beira: '#0f1115' }, { vale: 25, cor: '#2f7a4c', beira: '#17442a' }, { vale: 5, cor: '#c3303a', beira: '#6f121a' }, { vale: 1, cor: '#e9e2d0', beira: '#8c8168' }] as const
const PILHA_MAXIMA = 12

function pilhasDoSaldo(saldo: number): { vale: number; cor: string; beira: string; quantas: number }[] {
  let resto = saldo
  return CORES_DA_FICHA.map((ficha) => {
    const quantas = Math.min(PILHA_MAXIMA, Math.floor(resto / ficha.vale))
    resto -= quantas * ficha.vale
    return { ...ficha, quantas }
  }).filter(({ quantas }) => quantas > 0)
}

function Pilha({ x, y, cor, beira, quantas, lisa }: { x: number; y: number; cor: string; beira: string; quantas: number; lisa: boolean }): JSX.Element {
  return (
    <g transform={`translate(${x} ${y})`}>
      <ellipse cx="6" cy="8" rx="36" ry="12" fill="#6d5a35" opacity="0.35" />
      {Array.from({ length: quantas }, (_, i) => (
        <g key={i} transform={`translate(0 ${-i * 8})`}>
          <ellipse cy="6" rx="32" ry="11" fill={beira} />
          <ellipse rx="32" ry="11" fill={cor} stroke={beira} strokeWidth="1.5" />
          <ellipse rx="25" ry="8" fill="none" stroke="#f6eed9" strokeWidth="3" strokeDasharray="7 9" opacity={lisa ? 0 : 0.85} />
          <ellipse rx="15" ry="5" fill="none" stroke={lisa ? '#a89a78' : '#f6eed9'} strokeWidth="1.2" opacity="0.7" />
        </g>
      ))}
    </g>
  )
}

/** O balcão visto de quem chega: a grade de latão, o vão do meio aberto e, no tampo, as fichas dela. */
export function CorpoDoBalcao({ saldo }: { saldo: number }): JSX.Element {
  const pilhas = pilhasDoSaldo(saldo)
  return (
    <svg className="cas-guiche" viewBox="0 0 760 392" aria-hidden="true">
      <Degrades />
      <path d="M58 60h644v160H58Z" fill="#2a2230" stroke="#15101a" strokeWidth="4" />
      {/* As fichas da casa, na prateleira do fundo. */}
      {Array.from({ length: 21 }, (_, i) => (
        <rect key={i} x={76 + i * 29.4} y={150 - ((i * 7) % 4) * 9} width="22" height={56 + ((i * 7) % 4) * 9} rx="3" fill={['#c3303a', '#2f7a4c', '#3f6fb5', '#d9a33a', '#e9e2d0'][i % 5]} stroke="#15101a" strokeWidth="2" opacity="0.62" />
      ))}
      <path d="M70 148h620M70 158h620M70 168h620M70 178h620M70 188h620M70 198h620" stroke="#2a2230" strokeWidth="2.5" opacity="0.75" />
      <g stroke="#6b4a10" strokeWidth="9" strokeLinecap="round"><path d={HASTES} /></g>
      <g stroke="#e2ad42" strokeWidth="4.5" strokeLinecap="round"><path d={HASTES} /></g>
      <path d="M270 222v-44c0-40 46-66 110-66s110 26 110 66v44" fill="none" stroke="#6b4a10" strokeWidth="15" /><path d="M270 222v-44c0-40 46-66 110-66s110 26 110 66v44" fill="none" stroke="#e2ad42" strokeWidth="9" />
      <rect x="44" y="84" width="672" height="16" rx="6" fill="url(#cas-ouro)" stroke="#6b4a10" strokeWidth="3" />
      <rect x="262" y="26" width="236" height="68" rx="10" fill="url(#cas-vermelho)" stroke="#cf972c" strokeWidth="7" />
      <text x="380" y="74" fontSize="38" letterSpacing="4" fill="#fff1d0" stroke="#6f121a" strokeWidth="1" {...TRES_SETES}>FICHAS</text>
      <path d="M40 220h680l18 72H22Z" fill="#efe3c4" stroke="#6c5a38" strokeWidth="4" strokeLinejoin="round" />
      <path d="M58 232h644" stroke="#fffaf0" strokeWidth="4" strokeLinecap="round" />
      <path d="M28 292h704v88H28Z" fill="url(#cas-vermelho)" stroke="#6f121a" strokeWidth="4" strokeLinejoin="round" />
      {Array.from({ length: 6 }, (_, i) => (
        <g key={i} transform={`translate(${42 + i * 114.4} 306)`}>
          <rect width="104" height="60" rx="4" fill="#8f1d27" stroke="#d9a33a" strokeWidth="3" />
          {i % 2 === 0 ? <path d="M52 14l5 10.600 11.600 1.400-8.600 7.900 2.300 11.500L52 39.700l-10.300 5.700 2.300-11.500-8.600-7.900 11.600-1.400Z" fill="#f1bb35" /> : <><circle cx="52" cy="30" r="14" fill="#dba535" stroke="#f7dc8c" strokeWidth="2" /><circle cx="52" cy="30" r="8" fill="none" stroke="#8a5f14" strokeWidth="2" /></>}
        </g>
      ))}
      {pilhas.map(({ vale, cor, beira, quantas }, i) => <Pilha key={vale} x={380 + (i - (pilhas.length - 1) / 2) * 76} y={262} cor={cor} beira={beira} quantas={quantas} lisa={vale === 1} />)}
    </svg>
  )
}

export function Corpo({ maquina }: { maquina: MaquinaDoCassino }): JSX.Element {
  const Peca = CORPOS[maquina]
  return (
    <svg className="cas-corpo" viewBox={`0 0 ${LARGURA} ${ALTURA}`} aria-hidden="true">
      <Degrades />
      <Peca />
    </svg>
  )
}
