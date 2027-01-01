import type { ReactNode } from 'react'
import { ehCena, ehDoDieselpunk, ehDoFrostpunk, type TipoDeCena, type TipoDeLugar } from '../../types/mapa/lugares'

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
  fabricaDeMotores: (
    <>
      <path d="M5 11h29v18H5z" fill="#7a4a3a" />
      {[6.5, 13.4, 20.3, 27.2].map((x) => <path key={x} d={`M${x} 12.5h2.4v15h-2.4z`} fill="#b9c6c4" />)}
      {[9.6, 16.5, 23.4, 30.3].map((x) => <path key={x} d={`M${x - 0.7} 12.5h3v15h-3z`} fill="#4d5156" />)}
      <circle cx="40" cy="12" r="3.6" fill="#8a5140" />
      <circle cx="40" cy="12" r="1.7" fill="#241f1c" />
      <circle cx="40" cy="22" r="3.6" fill="#8a5140" />
      <circle cx="40" cy="22" r="1.7" fill="#241f1c" />
    </>
  ),
  usina: (
    <>
      <circle cx="12" cy="11" r="7.6" fill="#a7a498" />
      <circle cx="12" cy="11" r="5" fill="#e6e8e2" />
      <circle cx="29" cy="9.6" r="6.4" fill="#a7a498" />
      <circle cx="29" cy="9.6" r="4.1" fill="#e6e8e2" />
      <path d="M8 21h32v10H8z" fill="#6f757a" />
      <path d="M8 25h32v2.2H8z" fill="#848f94" />
      {[13, 23, 33].map((x) => <path key={x} d={`M${x} 23.4h3.4v5.4h-3.4z`} fill="#e3c45a" />)}
    </>
  ),
  refinaria: (
    <>
      <path d="M0 2c8 3 14-1 24 1s16 1 24-1v6c-8 3-14 0-24 1S8 9 0 11z" fill="#8a9a35" />
      {[[11, 19], [25, 17], [38, 20]].map(([x, y]) => <g key={x}><circle cx={x} cy={y} r="5.4" fill="#7a5242" /><circle cx={x} cy={y} r="3.6" fill="#94695a" /><circle cx={x} cy={y} r="0.9" fill="#3c2f2a" /></g>)}
      <path d="M11 19v9h27v-8M25 17v11" fill="none" stroke="#b5883f" strokeWidth="1.8" />
    </>
  ),
  estacaoDeManobra: (
    <>
      {[7, 14].map((y) => <g key={y}><path d={`M0 ${y}h48`} stroke="#5b4636" strokeWidth="5.4" strokeDasharray="1.6 1.8" /><path d={`M0 ${y - 1.6}h48M0 ${y + 1.6}h48`} stroke="#b4b8b6" strokeWidth="0.9" /></g>)}
      <path d="M8 4.6h11v4.8H8zM20.4 4.6h9v4.8h-9z" fill="#3d454a" />
      <path d="M9 5.6h3.4v2.8H9z" fill="#d6a63a" />
      <path d="M12 21h24v9H12z" fill="#7a4a3a" />
      <path d="M12 21h24v3.4H12z" fill="#565b5f" />
    </>
  ),
  arranhaCeu: (
    <>
      <path d="M11 4h26v27H11z" fill="#8f8775" />
      <path d="M14 7h20v21H14z" fill="#a89d85" />
      <path d="M18 11h12v13H18z" fill="#c3b592" />
      <path d="M24 12.5v10M19.6 17.5h8.8M20.8 14.2l6.4 6.6M27.2 14.2l-6.4 6.6" stroke="#c8963c" strokeWidth="1.2" />
    </>
  ),
  bunker: (
    <>
      <path d="M12 9h24l4 7-4 8H12l-4-8z" fill="#8d8b80" />
      <path d="M16 12h16v8H16z" fill="#a5a295" />
      <path d="M22.6 2h2.8v11h-2.8z" fill="#3a3d3b" />
      <path d="M20 17h8v3.6h-8z" fill="#23211d" />
      {[6, 15, 24, 33, 42].map((x) => <path key={x} d={`M${x - 2} 31l2-4 2 4z`} fill="#c0bcab" />)}
    </>
  ),
  mirante: (
    <>
      <path d="M9 5h30v20H9z" fill="#c9b48c" stroke="#8a7a60" strokeWidth="1.6" />
      <path d="M20 25h8v7h-8zM20 27.3h8M20 29.6h8" fill="#e2d3b0" stroke="#8a7a60" strokeWidth="0.8" />
      <path d="M15 6.5h18v17H15z" fill="#8f5a34" />
      <circle cx="24" cy="15" r="6.6" fill="#f6ecd2" stroke="#d9a441" strokeWidth="1.5" />
      <path d="M24 15V10.4M24 15l3.4 2" stroke="#3b2f22" strokeWidth="1.3" strokeLinecap="round" />
    </>
  ),
  termas: (
    <>
      <path d="M5 3h38v28H5z" fill="#d8cbb0" stroke="#9a8a6c" strokeWidth="1.6" />
      <circle cx="24" cy="15" r="8.6" fill="#f3ead3" />
      <circle cx="24" cy="15" r="6.6" fill="#4ba3b5" />
      <path d="M8.5 7h6.5v17H8.5zM33 7h6.5v17H33z" fill="#4ba3b5" stroke="#f3ead3" strokeWidth="1.5" />
      <path d="M21.5 17q1.5-1.8 0-3.6t0-3.6M26 17q1.5-1.8 0-3.6t0-3.6" fill="none" stroke="#fff" strokeWidth="1.2" strokeLinecap="round" />
    </>
  ),
  praia: (
    <>
      <rect width="48" height="34" rx="4" fill="#ecd9a6" />
      <path d="M4 0h40a4 4 0 0 1 4 4v7q-6 3-12 0t-12 0-12 0-12 0V4a4 4 0 0 1 4-4z" fill="#3f9db8" />
      <path d="M0 11q6 3 12 0t12 0 12 0 12 0" fill="none" stroke="#fff" strokeWidth="1.3" />
      {[[11, 21, '#b23b3b'], [24, 25, '#d99a35'], [37, 20, '#b23b3b']].map(([x, y, cor]) => (
        <g key={x} transform={`translate(${x} ${y})`}>
          <circle r="5" fill="#f6ecd2" />
          <path d="M0 0V-5A5 5 0 0 1 5 0zM0 0V5A5 5 0 0 1-5 0z" fill={String(cor)} />
        </g>
      ))}
    </>
  ),
  zoologico: (
    <>
      <path d="M24 34V17M8 17h32" stroke="#d8b87a" strokeWidth="4" strokeLinecap="round" />
      <ellipse cx="12" cy="8" rx="9" ry="5.5" fill="#4c96ad" stroke="#8a7a60" strokeWidth="1.5" />
      <path d="M27 3h16l2 9H29z" fill="#d9b980" stroke="#8a7a60" strokeWidth="1.5" />
      <path d="M4 22h14v9H7z" fill="#5f8f45" stroke="#8a7a60" strokeWidth="1.5" />
      <circle cx="37" cy="26" r="6" fill="#c9a06a" stroke="#8a7a60" strokeWidth="1.5" />
      <ellipse cx="36" cy="7.5" rx="3.6" ry="1.9" fill="#b5782f" />
      <circle cx="39.8" cy="7" r="1.4" fill="#7a4a1c" />
      <ellipse cx="11" cy="26.5" rx="3" ry="1.7" fill="#6d6a66" />
    </>
  ),
  museu: (
    <>
      <path d="M5 4h38v22H5z" fill="#e6dcc3" stroke="#8a7a60" strokeWidth="1.8" />
      <path d="M17 26h14v5H17z" fill="#cbbd9b" />
      <path d="M12 15q12-7 24 0" fill="none" stroke="#7a6a52" strokeWidth="1.8" strokeLinecap="round" />
      {[16, 20, 24, 28, 32].map((x) => <path key={x} d={`M${x} 9.5v8.5`} stroke="#7a6a52" strokeWidth="1.2" strokeLinecap="round" />)}
      <circle cx="11.5" cy="15.5" r="2.6" fill="#7a6a52" />
      <path d="M9 21.5h5v2.5H9zM34 21.5h5v2.5h-5z" fill="#5f9fb0" />
    </>
  ),
  feiraNoturna: (
    <>
      <rect width="48" height="34" rx="4" fill="#3c4a52" />
      <path d="M4 26q12-3 18-9T44 8" fill="none" stroke="#a88a5c" strokeWidth="6" strokeLinecap="round" />
      {[[10, 12, '#b23b3b'], [22, 6, '#d99a35'], [20, 27, '#2f7f86'], [34, 21, '#b23b3b']].map(([x, y, cor]) => (
        <path key={`${x}-${y}`} d={`M${Number(x) - 4} ${Number(y) - 3}h8v6h-8z`} fill={String(cor)} stroke="#f1e3c2" strokeWidth="0.9" />
      ))}
      {[[14, 21], [28, 14], [40, 12], [8, 29]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="1.9" fill="#ffd27a" />)}
    </>
  ),
  estadio: (
    <>
      <rect x="3" y="2.5" width="42" height="29" rx="9" fill="#8d8a84" />
      <rect x="6" y="5" width="36" height="24" rx="7" fill="none" stroke="#c9793f" strokeWidth="3" />
      <path d="M11 9h26v16H11z" fill="#4d8f3e" />
      <path d="M12.5 10.5h23v13h-23zM24 10.5v13" fill="none" stroke="#f4f1e6" strokeWidth="1" />
      <circle cx="24" cy="17" r="3" fill="none" stroke="#f4f1e6" strokeWidth="1" />
    </>
  ),
  pistaDeCorrida: (
    <>
      <rect x="3" y="4" width="42" height="26" rx="13" fill="#d3a469" stroke="#f1e3c2" strokeWidth="1.3" />
      <rect x="12" y="12" width="24" height="10" rx="5" fill="#5f8f45" stroke="#f1e3c2" strokeWidth="1.3" />
      <path d="M29 22.5v7M31.5 22.5v7" stroke="#fff" strokeWidth="1.3" strokeDasharray="1.7 1.3" />
      {[[17, 25, '#7a4a1c'], [21, 27.5, '#3b2f22'], [13, 27.5, '#b98a52']].map(([x, y, cor]) => <ellipse key={x} cx={x} cy={y} rx="2.5" ry="1.2" fill={String(cor)} />)}
    </>
  ),
  pracaDoGerador: (
    <>
      <circle cx="24" cy="17" r="9.4" fill="#aebccb" />
      <circle cx="24" cy="17" r="6.6" fill="#35373c" />
      <circle cx="24" cy="17" r="4.6" fill="none" stroke="#b06a3a" strokeWidth="1" />
      <circle cx="24" cy="17" r="2.2" fill="#e88a3c" />
      {[[6, 13, -14], [8, 25, 20], [16, 3, -32], [34, 4, 28], [42, 13, 12], [40, 25, -22]].map(([x, y, g]) => <path key={`${x}-${y}`} d="M-3.4-2.8h6.8v5.6h-6.8z" fill={x % 4 === 0 ? '#6d4f45' : '#5c6067'} transform={`translate(${x} ${y}) rotate(${g})`} />)}
    </>
  ),
  minaDeCarvao: (
    <>
      <path d="M4 7h16v14H4z" fill="#6f7982" />
      <path d="M4 7h16v3.4H4z" fill="#eef3f7" />
      <circle cx="33" cy="9" r="5" fill="#4b4f55" />
      <circle cx="33" cy="9" r="3.6" fill="none" stroke="#a2403c" strokeWidth="1.2" />
      <path d="M22 30c2-9 17-10 21 0z" fill="#26272b" />
      <path d="M2 26h20M2 29.4h20M5 24.6v6M10 24.6v6M15 24.6v6" fill="none" stroke="#7a6148" strokeWidth="1.2" />
    </>
  ),
  estufaERefeitorio: (
    <>
      <path d="M4 5h19v23H4z" fill="#a9c1c8" />
      <path d="M8 8.4h4.6v7H8zM14.6 8.4h4.6v7h-4.6zM8 18h4.6v7H8zM14.6 18h4.6v7h-4.6z" fill="#5f8a4c" />
      <path d="M23 5h21v23H23z" fill="#5c6067" />
      <path d="M23 5h21v3.6H23zM39.6 8.6H44V28h-4.4z" fill="#eef3f7" />
      <circle cx="31" cy="18" r="4.2" fill="#2f3136" />
      <circle cx="31" cy="18" r="2.8" fill="#d98a3a" />
    </>
  ),
  casaDasCaldeiras: (
    <>
      <path d="M5 11h29v19H5z" fill="#6f7982" />
      <path d="M5 11h29v3.4H5z" fill="#eef3f7" />
      <circle cx="13" cy="22" r="4.6" fill="#4a3438" />
      <circle cx="26" cy="22" r="4.6" fill="#4a3438" />
      <path d="M11 25h4v1.8h-4zM24 25h4v1.8h-4z" fill="#e88a3c" />
      <path d="M14 3h29v4.4H14z" fill="#3d4147" />
      <circle cx="41" cy="16" r="4.6" fill="#4b4f55" />
      <circle cx="41" cy="16" r="3.2" fill="none" stroke="#a2403c" strokeWidth="1.2" />
    </>
  ),
  postoNaNevasca: (
    <>
      <path d="M4 5h14v9H4z" fill="#5c6067" />
      <path d="M4 5h14v3H4z" fill="#eef3f7" />
      <circle cx="35" cy="21" r="7.6" fill="#e6d9bd" />
      <path d="M35 21 31.6 14.2a7.6 7.6 0 0 1 6.8 0zM35 21l3.4 6.8a7.6 7.6 0 0 1-6.8 0zM35 21l-7.6 1.2a7.6 7.6 0 0 1 .4-3.6zM35 21l7.4-2.4a7.6 7.6 0 0 1 .2 3.6z" fill="#9c3f3c" />
      <path d="M9 22h9l-3 7H6z" fill="#6f7f52" />
      <path d="M26 3v9M22.4 5h7.2M23.4 8h5.2" stroke="#4b4f55" strokeWidth="1.2" />
    </>
  ),
  portaoDaCidade: (
    <>
      <path d="M0 13h48v7H0z" fill="#7fa9c2" />
      <path d="M0 13h48v2H0z" fill="#e6f1f7" />
      <path d="M15 9h6v15h-6zM27 9h6v15h-6z" fill="#35373c" />
      <path d="M21 14h6v5h-6z" fill="#5c6067" />
      <circle cx="18" cy="16.5" r="2.3" fill="#b06a3a" />
      <circle cx="30" cy="16.5" r="2.3" fill="#b06a3a" />
      <path d="M21.6 24h4.8L28 34h-8zM22 0h4v9h-4z" fill="#aebccb" />
    </>
  ),
  baseNoCeu: (
    <>
      <path d="M4 27h10M31 6h12M36 29h9" stroke="#f4f8fb" strokeWidth="4.4" strokeLinecap="round" />
      <path d="M13 12l9 4M28 17l9-6M20 20l-6 7" stroke="#8a5a3a" strokeWidth="2.2" />
      <circle cx="24" cy="17" r="7.4" fill="#5c6067" />
      <circle cx="24" cy="17" r="3.4" fill="#b0743a" />
      <path d="M5 7h10v8H5zM35 6h9v9h-9z" fill="#6d7178" />
      <circle cx="13" cy="28" r="4.6" fill="#55803f" />
    </>
  ),
  baseDeTransmissao: (
    <>
      <path d="M0 6c12-3 27-5 34 1s7 15 1 20-20 2-26 7H0z" fill="#8f9a6a" />
      <path d="M10 11 24 8l9 6-2 11-15 3-7-7z" fill="#c9c6ba" stroke="#8b8a82" strokeWidth="1.6" />
      <path d="M21 25V13M17.6 25h6.8" stroke="#b23b3b" strokeWidth="2.2" />
      <path d="M17 13a5.4 5.4 0 0 1 8 0M14.4 10.6a9 9 0 0 1 13.2 0" fill="none" stroke="#35373c" strokeWidth="1.3" />
    </>
  ),
  quadraDieselpunk: (
    <>
      <path d="M0 20h48M25 0v34" stroke="#3b3a36" strokeWidth="5.4" />
      <path d="M0 20h48" stroke="#c9b98a" strokeWidth="0.7" strokeDasharray="3 3" />
      <path d="M3 4h17v11H3z" fill="#7c3b34" />
      <path d="M31 3h12v12H31z" fill="#a9843f" />
      <path d="M34 6h6v6h-6z" fill="#d8b464" />
      <path d="M0 29h48" stroke="#26262a" strokeWidth="2" />
      <circle cx="6" cy="26" r="2.4" fill="#8f8c80" />
      <circle cx="13" cy="26" r="2" fill="#8f8c80" />
      <circle cx="36" cy="26" r="2.4" fill="#8f8c80" />
    </>
  ),
  bairroDoGerador: (
    <>
      <circle cx="24" cy="14" r="11.4" fill="#aebccb" stroke="#7e8fa1" strokeWidth="1.4" />
      <circle cx="24" cy="14" r="4" fill="#35373c" />
      <circle cx="24" cy="14" r="2" fill="#e08a3c" />
      {[20, 80, 140, 200, 260, 320].map((g) => <path key={g} d="M22.2 4.6h3.6v2.6h-3.6z" fill="#6b4636" transform={`rotate(${g} 24 14)`} />)}
      <path d="M2 30h17M29 30h17" stroke="#7c3b34" strokeWidth="3" />
      <path d="M20 27h8v6h-8z" fill="#5c6067" />
      <path d="M3 6h5v4H3zM40 8h5v4h-5z" fill="#6b4636" />
    </>
  ),
}

/** O que há em volta de cada cena pronta: o céu, o mar, o asfalto e a neve. */
const EM_VOLTA: Readonly<Record<TipoDeCena, string>> = { baseNoCeu: '#9cc3dd', baseDeTransmissao: '#4c86a0', quadraDieselpunk: '#57544c', bairroDoGerador: '#cfdbe5' }

/** O retrato de um lugar no cartão da escolha. O nome vem ao lado: o desenho é só para o olho. */
export const MiniaturaDoLugar = ({ tipo }: { readonly tipo: TipoDeLugar }) => (
  <svg className="lb-lugares__retrato" viewBox="0 0 48 34" aria-hidden="true" focusable="false">
    <rect width="48" height="34" rx="4" fill={ehCena(tipo) ? EM_VOLTA[tipo] : ehDoDieselpunk(tipo) ? '#57544c' : ehDoFrostpunk(tipo) ? '#cfdbe5' : '#7fa45c'} />
    {DESENHO[tipo]}
  </svg>
)
