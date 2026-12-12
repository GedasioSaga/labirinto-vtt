/**
 * Os desenhos do painel dos fios (tirados de `PainelDosFios.tsx` na Fase 3 da
 * arrumação): os gradientes de metal, o cano de cobre, cada peça (terminal,
 * gerador, lâmpada e as plaquetas), o fusível e a base fixa (`BaseDosFios`).
 */
import { memo } from 'react'
import type { FiosNaVista, FormaDoFio, MaterialDosFios } from '../../tipos'
import { CORES_DO_METAL_DOS_FIOS, urlDaBaseDosFios } from '../arte'
import { corDoFio, luzDa } from './naTela'

/** Os gradientes das peças, uma vez por painel (as peças os usam pelo id). Em coordenadas da peça: traço reto não tem caixa para `objectBoundingBox`. */
export function Gradientes({ id, material }: { id: string; material: MaterialDosFios }) {
  const metal = CORES_DO_METAL_DOS_FIOS[material]
  return (
    <svg className="qpz-fi__defs" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`${id}-placa`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="100" y2="100">
          <stop offset="0" stopColor={metal.claro} />
          <stop offset="0.55" stopColor={metal.meio} />
          <stop offset="1" stopColor={metal.escuro} />
        </linearGradient>
        <radialGradient id={`${id}-casco`} gradientUnits="userSpaceOnUse" cx="40" cy="38" r="40">
          <stop offset="0" stopColor={metal.brilho} />
          <stop offset="0.4" stopColor={metal.claro} />
          <stop offset="0.8" stopColor={metal.meio} />
          <stop offset="1" stopColor={metal.escuro} />
        </radialGradient>
        <linearGradient id={`${id}-ferro`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="100" y2="100">
          <stop offset="0" stopColor="#5b5f65" />
          <stop offset="0.6" stopColor="#35383c" />
          <stop offset="1" stopColor="#1f2124" />
        </linearGradient>
      </defs>
    </svg>
  )
}

/** O cano de cobre de um lado ao centro (o desenho é de pé; o giro é da tela). */
function Cano({ d }: { d: string }) {
  return (
    <>
      <path d={d} fill="none" stroke="#2a1208" strokeWidth="23" strokeLinecap="butt" strokeLinejoin="round" />
      <path d={d} fill="none" stroke="#9a5530" strokeWidth="16" strokeLinecap="butt" strokeLinejoin="round" />
      <path d={d} fill="none" stroke="#d98a58" strokeWidth="6" strokeLinecap="butt" strokeLinejoin="round" opacity="0.75" />
      <path d={d} fill="none" stroke="#ffd2ae" strokeWidth="1.6" strokeLinecap="butt" strokeLinejoin="round" opacity="0.6" />
    </>
  )
}

const CANOS: Readonly<Partial<Record<FormaDoFio, string>>> = {
  reta: 'M50 0V100',
  curva: 'M50 0V26A24 24 0 0 0 74 50H100',
  te: 'M50 0V100M50 50H100',
  cruz: 'M50 0V100M0 50H100',
  fonte: 'M50 0V22',
  destino: 'M50 0V24',
}

interface PropsDoDesenho {
  forma: FormaDoFio
  cor: number
  id: string
  material: MaterialDosFios
  cores: boolean
  gira: boolean
  acesa: boolean
}

/** O desenho de uma peça numa caixa de 100 x 100, de pé (o giro é da tela). */
export const DesenhoDoFio = memo(function DesenhoDoFio({ forma, cor, id, material, cores, gira, acesa }: PropsDoDesenho) {
  const metal = CORES_DO_METAL_DOS_FIOS[material]
  const fio = corDoFio(cor)
  const tinta = cores ? fio.isolante : null
  // Acesa, a lâmpada brilha da cor da corrente; sem cores (SEM_COR), da luz quente comum, nunca da primeira cor da lista.
  const brilho = luzDa(cor, false)
  const cano = CANOS[forma]
  if (forma === 'terminal') {
    // O borne: a porca sextavada de latão, a capa de baquelite da cor do par e a fenda do parafuso.
    return (
      <svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
        <polygon points="50,14 81,32 81,68 50,86 19,68 19,32" fill={`url(#${id}-casco)`} stroke={metal.escuro} strokeWidth="3" />
        <circle cx="50" cy="50" r="23" fill={fio.escuro} />
        <circle cx="50" cy="48" r="21" fill={fio.isolante} />
        <circle cx="44" cy="41" r="7" fill={fio.claro} opacity="0.55" />
        <circle cx="50" cy="48" r="7.5" fill={`url(#${id}-casco)`} stroke={metal.escuro} strokeWidth="1.5" />
        <path d="M45 48H55" stroke={metal.escuro} strokeWidth="2.4" strokeLinecap="round" />
      </svg>
    )
  }
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      {/* A plaqueta: de latão (ou de ferro) e redonda na que gira; a fixa é de ferro com rebites. */}
      {gira ? (
        <>
          <circle cx="50" cy="50" r="44" fill={`url(#${id}-placa)`} stroke={metal.escuro} strokeWidth="2.5" />
          <circle cx="50" cy="50" r="40" fill="none" stroke={metal.brilho} strokeWidth="1.2" opacity="0.35" />
          <path d="M50 9.5V15" stroke={metal.escuro} strokeWidth="3" strokeLinecap="round" opacity="0.8" />
        </>
      ) : (
        forma !== 'fonte' &&
        forma !== 'destino' && (
          <>
            <rect x="7" y="7" width="86" height="86" rx="7" fill={`url(#${id}-ferro)`} stroke="#121315" strokeWidth="2" />
            {[
              [16, 16],
              [84, 16],
              [16, 84],
              [84, 84],
            ].map(([x, y]) => (
              <circle key={`${x}-${y}`} cx={x} cy={y} r="4" fill="#8b8f94" stroke="#202225" strokeWidth="1" />
            ))}
          </>
        )
      )}
      {cano !== undefined && <Cano d={cano} />}
      {(forma === 'te' || forma === 'cruz') && <circle cx="50" cy="50" r="9" fill={`url(#${id}-casco)`} stroke={metal.escuro} strokeWidth="2" />}
      {forma === 'fonte' && (
        // O gerador: o casco de latão, a bobina de cobre enrolada e o borne positivo; com cores, o anel da cor dele.
        <>
          <circle cx="50" cy="56" r="34" fill="#000" opacity="0.35" />
          <circle cx="50" cy="54" r="32" fill={`url(#${id}-casco)`} stroke={metal.escuro} strokeWidth="2.5" />
          {tinta !== null && <circle cx="50" cy="54" r="27" fill="none" stroke={tinta} strokeWidth="5" />}
          <rect x="32" y="40" width="36" height="28" rx="5" fill="#2b170c" />
          {[0, 1, 2, 3, 4, 5].map((k) => (
            <path key={k} d={`M${35 + k * 6} 41V67`} stroke={k % 2 === 0 ? '#c97a45' : '#9a5530'} strokeWidth="4.4" strokeLinecap="round" />
          ))}
          <path d="M44 31H56M50 25V37" stroke={metal.escuro} strokeWidth="3.4" strokeLinecap="round" />
        </>
      )}
      {forma === 'destino' && (
        // A lâmpada: o soquete rosqueado de latão e o bulbo de vidro com o filamento; acesa, o vidro brilha da cor da corrente.
        <>
          <path d="M37 22H63L60 36H40Z" fill={`url(#${id}-casco)`} stroke={metal.escuro} strokeWidth="2" strokeLinejoin="round" />
          <path d="M39 27H61M40 31.5H60" stroke={metal.escuro} strokeWidth="1.6" opacity="0.7" />
          {tinta !== null && <path d="M38 24H62" stroke={tinta} strokeWidth="4" />}
          <circle cx="50" cy="60" r="27" fill={acesa ? brilho.luz : '#cfd9dc'} fillOpacity={acesa ? 0.82 : tinta === null ? 0.2 : 0.16} stroke={acesa ? brilho.miolo : '#e6eef0'} strokeWidth="2" strokeOpacity={acesa ? 0.9 : 0.45} />
          {tinta !== null && !acesa && <circle cx="50" cy="60" r="22" fill={tinta} opacity="0.22" />}
          <path d="M44 38V54L47 60L50 54L53 60L56 54V38" fill="none" stroke={acesa ? '#fffdf2' : '#5d4a36'} strokeWidth={acesa ? 2.6 : 1.8} strokeLinejoin="round" />
          {acesa && <circle cx="50" cy="58" r="10" fill={brilho.miolo} opacity="0.9" />}
          <path d="M36 50Q38 42 44 39" fill="none" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" opacity="0.55" />
        </>
      )}
    </svg>
  )
})

/**
 * O fusível, de pé numa caixa de 100 x 100 (o giro é da tela): a base de
 * baquelite com as duas presilhas, os tocos de cobre até a borda e, posto, o
 * tubo de vidro com as pontas de metal e o filamento, que acende com corrente.
 * Vazio, no lugar do tubo fica o contorno tracejado do encaixe.
 */
export function DesenhoDoFusivel({ id, material, posto, aceso }: { id: string; material: MaterialDosFios; posto: boolean; aceso: boolean }) {
  const metal = CORES_DO_METAL_DOS_FIOS[material]
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <rect x="22" y="7" width="56" height="86" rx="9" fill="#2a1d14" stroke="#120c08" strokeWidth="2" />
      <rect x="26" y="11" width="48" height="78" rx="7" fill="none" stroke="#5c4330" strokeWidth="1.2" opacity="0.7" />
      <Cano d="M50 0V16" />
      <Cano d="M50 84V100" />
      {[16, 84].map((y) => (
        <path key={y} d={`M37 ${y}H63`} stroke={metal.escuro} strokeWidth="7" strokeLinecap="round" />
      ))}
      {[16, 84].map((y) => (
        <path key={`b${y}`} d={`M38 ${y - 1.5}H62`} stroke={metal.brilho} strokeWidth="1.6" strokeLinecap="round" opacity="0.7" />
      ))}
      {posto ? (
        <>
          <rect x="38" y="24" width="24" height="52" rx="5" fill={aceso ? '#ffe7b0' : '#d9e6ea'} fillOpacity={aceso ? 0.5 : 0.22} stroke="#eef6f8" strokeOpacity="0.7" strokeWidth="1.6" />
          <path d="M50 28L46 36L54 44L46 52L54 60L46 68L50 72" fill="none" stroke={aceso ? '#fff8e6' : '#6b5844'} strokeWidth={aceso ? 2.4 : 1.6} strokeLinejoin="round" />
          {aceso && <rect x="41" y="30" width="18" height="40" rx="6" fill="#ffd27a" opacity="0.45" className="qpz-fi__filamento" />}
          <rect x="36" y="16" width="28" height="12" rx="3" fill={`url(#${id}-casco)`} stroke={metal.escuro} strokeWidth="1.8" />
          <rect x="36" y="72" width="28" height="12" rx="3" fill={`url(#${id}-casco)`} stroke={metal.escuro} strokeWidth="1.8" />
          <path d="M41 30V68" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" opacity="0.45" />
        </>
      ) : (
        <>
          <rect x="35" y="22" width="30" height="56" rx="6" className="qpz-fi__rebaixo" />
          <rect x="35" y="22" width="30" height="56" rx="6" className="qpz-fi__tracejado" />
        </>
      )}
    </svg>
  )
}

export function BaseDosFios({ fios }: { fios: Pick<FiosNaVista, 'lado' | 'modo' | 'material'> }) {
  return (
    <div className="qpz__arte qpz-fi-base">
      <img src={urlDaBaseDosFios(fios.lado, fios.modo, fios.material)} alt="" draggable={false} />
    </div>
  )
}
