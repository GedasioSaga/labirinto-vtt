import type { ReactNode } from 'react'

/*
 * OS DESENHOS da ficha Conteúdo (redesign aprovado pelo mestre em 21/11/2026,
 * docs/design/bau/conteudo-do-bau.html): o que não é item do acervo nem
 * documento ganha a própria miniatura na vaga — as moedas, a ferramenta do
 * minigame de cada objeto (cadeado, pé de cabra, marreta), o bicho da
 * armadilha e o próprio objeto (o convite do vazio e o cartão de aberto).
 * Mesma grade de 48 do `IconeDoPapel`, para as vagas ficarem iguais.
 */

export type DesenhoDoConteudo = 'moedas' | 'cadeado' | 'pe-de-cabra' | 'marreta' | 'cobra' | 'aranha' | 'nada' | 'bau' | 'bau-aberto' | 'cofre' | 'cofre-aberto' | 'gaveteiro' | 'gaveteiro-aberto' | 'armario' | 'armario-aberto' | 'teclado' | 'disco' | 'caixa' | 'barril'

const DESENHOS: Record<DesenhoDoConteudo, ReactNode> = {
  moedas: (
    <>
      <g stroke="#6e4610" strokeWidth="2" strokeLinejoin="round">
        <path d="M-16 12 V16 A11 4 0 0 0 6 16 V12" fill="#c98a24" />
        <ellipse cx="-5" cy="12" rx="11" ry="4" fill="#f2c560" />
        <path d="M-16 6 V10 A11 4 0 0 0 6 10 V6" fill="#c98a24" />
        <ellipse cx="-5" cy="6" rx="11" ry="4" fill="#f2c560" />
        <path d="M-15 0 V4 A11 4 0 0 0 7 4 V0" fill="#c98a24" />
        <ellipse cx="-4" cy="0" rx="11" ry="4" fill="#f2c560" />
        <circle cx="11" cy="-9" r="9" fill="#f2c560" />
      </g>
      <circle cx="11" cy="-9" r="5.5" fill="none" stroke="#c98a24" strokeWidth="1.6" />
    </>
  ),
  cadeado: (
    <>
      <path d="M-8 -3 V-9 A8 8 0 0 1 8 -9 V-3" fill="none" stroke="#41484d" strokeWidth="6" />
      <path d="M-8 -3 V-9 A8 8 0 0 1 8 -9 V-3" fill="none" stroke="#a8b0b5" strokeWidth="3" />
      <rect x="-13" y="-4" width="26" height="22" rx="3.5" fill="#e0a44a" stroke="#6e4610" strokeWidth="2" />
      <circle cx="0" cy="5" r="3.4" fill="#2a1f0e" />
      <path d="M-1.6 7 H1.6 L2.4 12 H-2.4 Z" fill="#2a1f0e" />
    </>
  ),
  cofre: (
    <>
      <path d="M-13 16 V20 M13 16 V20" stroke="#23272a" strokeWidth="6" />
      <rect x="-18" y="-19" width="36" height="36" rx="3" fill="#5a636a" stroke="#23272a" strokeWidth="2" />
      <rect x="-13" y="-14" width="26" height="26" rx="2" fill="#6f7a82" stroke="#3a4147" strokeWidth="1.6" />
      <path d="M13 -9 V-4 M13 2 V7" stroke="#e0a44a" strokeWidth="3" />
      <circle cx="-2" cy="-1" r="6.5" fill="none" stroke="#e0a44a" strokeWidth="2.4" />
      <path d="M-2 -7.5 V5.5 M-8.5 -1 H4.5" stroke="#e0a44a" strokeWidth="2" />
      <circle cx="-2" cy="-1" r="2.2" fill="#f2c560" stroke="#6e4610" strokeWidth="1" />
    </>
  ),
  'cofre-aberto': (
    <>
      <path d="M-15 16 V20 M5 16 V20" stroke="#23272a" strokeWidth="6" />
      <rect x="-20" y="-19" width="30" height="36" rx="3" fill="#5a636a" stroke="#23272a" strokeWidth="2" />
      <rect x="-16" y="-14" width="22" height="26" rx="1.5" fill="#1c1f22" />
      <path d="M-16 -1 H6" stroke="#6f7a82" strokeWidth="2" />
      <circle cx="-9" cy="8" r="3" fill="#f2c560" />
      <circle cx="-3" cy="8" r="3" fill="#c98a24" />
      <path d="M8 -15 L20 -20 V18 L8 13 Z" fill="#6f7a82" stroke="#23272a" strokeWidth="2" strokeLinejoin="round" />
      <circle cx="15" cy="-1" r="3" fill="none" stroke="#e0a44a" strokeWidth="2" />
    </>
  ),
  gaveteiro: (
    <>
      <rect x="-13" y="-20" width="26" height="40" rx="2" fill="#5a636a" stroke="#23272a" strokeWidth="2" />
      {[-17, -4.5, 8].map((y) => (
        <g key={y}>
          <rect x="-10" y={y} width="20" height="10" rx="1" fill="#6f7a82" stroke="#3a4147" strokeWidth="1.4" />
          <rect x="-4" y={y + 5} width="8" height="2" rx="1" fill="#c9d1d6" />
        </g>
      ))}
    </>
  ),
  'gaveteiro-aberto': (
    <>
      <rect x="-13" y="-20" width="26" height="40" rx="2" fill="#5a636a" stroke="#23272a" strokeWidth="2" />
      <rect x="-10" y="-17" width="20" height="9" rx="1" fill="#1c1f22" />
      <path d="M-9 -8 V-15 H-3 L-2 -13 H4 V-8 Z M-4 -8 V-12 H8 V-8 Z" fill="#d9c08a" stroke="#7a6436" strokeWidth="1" strokeLinejoin="round" />
      <rect x="-15" y="-9" width="30" height="12" rx="1.5" fill="#7d8890" stroke="#23272a" strokeWidth="2" />
      <rect x="-5" y="-4" width="10" height="2.4" rx="1.2" fill="#c9d1d6" />
      <rect x="-10" y="7" width="20" height="10" rx="1" fill="#6f7a82" stroke="#3a4147" strokeWidth="1.4" />
      <rect x="-4" y="12" width="8" height="2" rx="1" fill="#c9d1d6" />
    </>
  ),
  armario: (
    <>
      <rect x="-19" y="-19" width="38" height="37" rx="2" fill="#5a636a" stroke="#23272a" strokeWidth="2" />
      {[-16, 1].map((x) => (
        <g key={x}>
          <rect x={x} y="-16" width="15" height="31" fill="#2b3034" stroke="#3a4147" strokeWidth="1.4" />
          <path d={`M${x} -8.5 H${x + 15} M${x} -1 H${x + 15} M${x} 6.5 H${x + 15} M${x + 5} -16 V15 M${x + 10} -16 V15`} stroke="#8c969d" strokeWidth="1" />
        </g>
      ))}
      <rect x="-3.5" y="-1" width="7" height="6" rx="1" fill="#e0a44a" stroke="#6e4610" strokeWidth="1.2" />
    </>
  ),
  'armario-aberto': (
    <>
      <rect x="-13" y="-19" width="26" height="37" rx="1" fill="#1c1f22" stroke="#23272a" strokeWidth="2" />
      <path d="M-13 -5 H13 M-13 8 H13" stroke="#6f7a82" strokeWidth="2" />
      <rect x="-9" y="-13" width="9" height="7" fill="#c9a46a" stroke="#6e4610" strokeWidth="1" />
      <rect x="-2" y="1" width="10" height="6" fill="#e6dfcc" stroke="#7a6436" strokeWidth="1" />
      <path d="M-13 -19 L-21 -22 V21 L-13 18 Z M13 -19 L21 -22 V21 L13 18 Z" fill="#6f7a82" stroke="#23272a" strokeWidth="2" strokeLinejoin="round" />
    </>
  ),
  teclado: (
    <>
      <rect x="-14" y="-20" width="28" height="40" rx="4" fill="#5a636a" stroke="#23272a" strokeWidth="2" />
      <rect x="-9.5" y="-15.5" width="19" height="8" rx="1.5" fill="#1c2a22" />
      <g fill="#7fd6a0">
        <circle cx="-5" cy="-11.5" r="1.5" />
        <circle cx="0" cy="-11.5" r="1.5" />
        <circle cx="5" cy="-11.5" r="1.5" />
      </g>
      <g fill="#c9d1d6">
        {[-3, 4, 11].map((y) => [-9.5, -2.5, 4.5].map((x) => <rect key={`${x}:${y}`} x={x} y={y} width="5" height="5" rx="1" />))}
      </g>
    </>
  ),
  disco: (
    <>
      <circle r="19" fill="#3a4147" stroke="#23272a" strokeWidth="2" />
      <circle r="15" fill="#22262a" />
      <g stroke="#c9d1d6" strokeWidth="1.6">
        {[0, 45, 90, 135, 180, 225, 270, 315].map((giro) => (
          <path key={giro} d="M0 -14 V-10.5" transform={`rotate(${giro})`} />
        ))}
      </g>
      <circle r="6.5" fill="#e0a44a" stroke="#6e4610" strokeWidth="1.6" />
      <path d="M0 -6 V-1" stroke="#6e4610" strokeWidth="2" />
      <path d="M-4 -23 H4 L0 -16 Z" fill="#c94f3d" />
    </>
  ),
  'pe-de-cabra': (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d="M-15 17 L9 -11 C12 -15 18 -15 18 -10" stroke="#3d2420" strokeWidth="7" />
      <path d="M-15 17 L9 -11 C12 -15 18 -15 18 -10" stroke="#b0473a" strokeWidth="4" />
      <path d="M-15 17 L-19 15 M-15 17 L-14 21" stroke="#41484d" strokeWidth="3" />
    </g>
  ),
  marreta: (
    <>
      <path d="M-14 18 L6 -4" stroke="#43290f" strokeWidth="7" strokeLinecap="round" />
      <path d="M-14 18 L6 -4" stroke="#a87a45" strokeWidth="4" strokeLinecap="round" />
      <g transform="rotate(-48 6 -4)">
        <rect x="-5" y="-12" width="22" height="13" rx="2.5" fill="#8f979d" stroke="#41484d" strokeWidth="2" />
      </g>
    </>
  ),
  cobra: (
    <>
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d="M-17 16 C-8 18 4 12 -2 6 C-8 0 -12 -8 0 -10 C7 -11 9 -15 7 -18" stroke="#33461a" strokeWidth="8" />
        <path d="M-17 16 C-8 18 4 12 -2 6 C-8 0 -12 -8 0 -10 C7 -11 9 -15 7 -18" stroke="#7b9a3e" strokeWidth="5" />
      </g>
      <ellipse cx="9" cy="-17" rx="6" ry="4.5" fill="#7b9a3e" stroke="#33461a" strokeWidth="2" transform="rotate(-20 9 -17)" />
      <circle cx="10.5" cy="-18.5" r="1.3" fill="#f3e27a" />
      <path d="M14.5 -19.5 L19 -21 M14.5 -19.5 L18.5 -17" stroke="#d2483b" strokeWidth="1.4" strokeLinecap="round" />
    </>
  ),
  aranha: (
    <>
      <g fill="none" stroke="#2a201d" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M-4 -2 L-12 -10 L-17 -6 M-4 1 L-14 -2 L-19 3 M-4 3 L-13 7 L-16 14 M-3 5 L-8 12 L-9 19" />
        <path d="M4 -2 L12 -10 L17 -6 M4 1 L14 -2 L19 3 M4 3 L13 7 L16 14 M3 5 L8 12 L9 19" />
      </g>
      <ellipse cx="0" cy="6" rx="7" ry="8.5" fill="#4a3a35" stroke="#2a201d" strokeWidth="2" />
      <circle cx="0" cy="-5" r="4.6" fill="#4a3a35" stroke="#2a201d" strokeWidth="2" />
      <path d="M-2 4 L0 9 L2 4" fill="none" stroke="#d2483b" strokeWidth="1.6" strokeLinejoin="round" />
      <circle cx="-1.6" cy="-6" r="1" fill="#e2645a" />
      <circle cx="1.6" cy="-6" r="1" fill="#e2645a" />
    </>
  ),
  nada: <circle cx="0" cy="0" r="11" fill="none" stroke="#858480" strokeWidth="2" strokeDasharray="3 3.4" />,
  bau: (
    <>
      <path d="M-18 -2 V-7 C-18 -14 -12 -16 0 -16 C12 -16 18 -14 18 -7 V-2 Z" fill="#8a5a2f" stroke="#43290f" strokeWidth="2" strokeLinejoin="round" />
      <rect x="-18" y="-2" width="36" height="18" rx="2" fill="#74491f" stroke="#43290f" strokeWidth="2" />
      <path d="M-11 -15.5 V16 M11 -15.5 V16" stroke="#c8963e" strokeWidth="2.4" />
      <rect x="-3.5" y="-5" width="7" height="8" rx="1.5" fill="#e0a44a" stroke="#6e4610" strokeWidth="1.6" />
    </>
  ),
  'bau-aberto': (
    <>
      <path d="M-18 -4 L-15 -19 C-6 -22 6 -22 15 -19 L18 -4 Z" fill="#5e3a19" stroke="#43290f" strokeWidth="2" strokeLinejoin="round" />
      <path d="M-15 -4 L-13 -16 C-5 -18 5 -18 13 -16 L15 -4 Z" fill="#2a1a0c" />
      <rect x="-18" y="-4" width="36" height="20" rx="2" fill="#74491f" stroke="#43290f" strokeWidth="2" />
      <path d="M-11 -4 V16 M11 -4 V16" stroke="#c8963e" strokeWidth="2.4" />
    </>
  ),
  caixa: (
    <>
      <rect x="-17" y="-15" width="34" height="31" rx="1.5" fill="#a87a45" stroke="#4e3216" strokeWidth="2" />
      <path d="M-17 -5 H17 M-17 6 H17" stroke="#7a5428" strokeWidth="1.8" />
      <path d="M-15 -13 L15 14" stroke="#7a5428" strokeWidth="3.4" strokeLinecap="round" />
    </>
  ),
  barril: (
    <>
      <path d="M-11 -18 H11 C16 -10 16 10 11 18 H-11 C-16 10 -16 -10 -11 -18 Z" fill="#8a5a2f" stroke="#43290f" strokeWidth="2" strokeLinejoin="round" />
      <path d="M-13.6 -10 H13.6 M-13.6 10 H13.6" stroke="#9aa3a8" strokeWidth="3" />
      <path d="M-4 -18 C-6 -6 -6 6 -4 18 M4 -18 C6 -6 6 6 4 18" stroke="#6b4424" strokeWidth="1.4" fill="none" />
    </>
  ),
}

/** Um desenho na grade de 48, decorativo (a linha já diz o nome). */
export function Desenho({ nome }: { nome: DesenhoDoConteudo }) {
  return (
    <svg viewBox="-24 -24 48 48" aria-hidden="true" focusable="false">
      {DESENHOS[nome]}
    </svg>
  )
}

/** Os traços finos dos botões da ficha (o "+", o "−", a lixeira, a lupa e o visto). */
export type IconeDoConteudo = 'mais' | 'menos' | 'lixo' | 'lupa' | 'certo'

const ICONES: Record<IconeDoConteudo, ReactNode> = {
  mais: <path d="M12 5v14M5 12h14" strokeWidth="2.2" />,
  menos: <path d="M5 12h14" strokeWidth="2.2" />,
  lixo: (
    <path
      d="M4 7h16M10 11v6M14 11v6M6 7l1 12.5c.1.8.7 1.5 1.6 1.5h6.8c.9 0 1.5-.7 1.6-1.5L18 7M9 7V4.5c0-.3.2-.5.5-.5h5c.3 0 .5.2.5.5V7"
      strokeWidth="1.9"
      strokeLinejoin="round"
    />
  ),
  lupa: (
    <>
      <circle cx="11" cy="11" r="6.5" strokeWidth="2" />
      <path d="m16 16 4.5 4.5" strokeWidth="2" />
    </>
  ),
  certo: <path d="m5 12.5 4.5 4.5L19 7.5" strokeWidth="2.4" strokeLinejoin="round" />,
}

export function Icone({ nome }: { nome: IconeDoConteudo }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" aria-hidden="true" focusable="false">
      {ICONES[nome]}
    </svg>
  )
}
