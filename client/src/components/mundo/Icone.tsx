/** Os ícones do mapa do mundo, no traço do programa: 24 por 24, linha de 1,6, na cor do texto. */
import type { ReactNode } from 'react'

const TRACOS = {
  mao: (<><path d="M8 11V5.5a1.5 1.5 0 0 1 3 0V10m0-5.5a1.5 1.5 0 0 1 3 0V10m0-3.5a1.5 1.5 0 0 1 3 0V14c0 4-2 6.5-5.5 6.5-3 0-4.3-1.5-5.7-4L4 13.2c-.6-1.2.9-2.3 1.9-1.3L8 14"/></>),
  terra: (<><path d="M3 17c2-1 3-4 5-5s3 1 5-1 3-4 8-4"/><path d="M3 21h18V11"/><path d="M12 3v5M9.5 5.5h5"/></>),
  mar: (<><path d="M3 9c2.2 0 2.2-2 4.5-2S9.8 9 12 9s2.3-2 4.5-2S18.8 9 21 9M3 14c2.2 0 2.2-2 4.5-2s2.3 2 4.5 2 2.3-2 4.5-2 2.3 2 4.5 2M3 19c2.2 0 2.2-2 4.5-2s2.3 2 4.5 2 2.3-2 4.5-2 2.3 2 4.5 2"/></>),
  serra: (<><path d="M2.5 19 9 7l3.5 6L15 9l6.5 10z"/><path d="m7 11 2 1.5L11 11"/></>),
  aplainar: (<><path d="M2 19h20"/><path d="M5 19 9.5 11l2 3.5"/><path d="M15 4v9m0 0-3-3m3 3 3-3"/></>),
  rio: (<><path d="M7 3c4 3-2 5 2 8s-1 5 3 10M12 3c4 3-2 5 2 8s-1 5 3 10"/></>),
  clima: (<><circle cx="8" cy="8" r="3"/><path d="M8 2v1M2 8h1M3.8 3.8l.7.7M12.2 3.8l-.7.7"/><path d="M9 20h8.5a3.5 3.5 0 0 0 .3-7A5 5 0 0 0 8.5 14 3 3 0 0 0 9 20z"/></>),
  lago: (<><path d="M4 13c0-3 3.5-5 7-6s8 .5 9 4-2 7-8 7-8-2-8-5z"/><path d="M8.5 13.5c1.2 0 1.2-1 2.5-1s1.2 1 2.5 1 1.2-1 2.5-1"/></>),
  vulcao: (<><path d="M3 20 9.5 9h5L21 20z"/><path d="M9.5 9c1 2 1.5-.5 2.5 1.5s1.5-.5 2.5-1.5M12 6V3M8.5 6 7 4M15.5 6 17 4"/></>),
  ilha: (<><path d="M4 16c2-3 5-4 8-4s6 1 8 4z"/><path d="M2 20c2 0 2-1 4-1s2 1 4 1 2-1 4-1 2 1 4 1 2-1 4-1"/><path d="M12 12c0-3-.5-5-2-7m0 0C8.5 4 6.5 4.5 6 6m4-1c1.5-1.5 4-1 4.5 .5M10 5c0 1.5-.5 2.5-1.5 3"/></>),
  lugar: (<><path d="M4 20V9l2 1.5L8 9l2 1.5V8l2-1.5L14 8v2.5L16 9l2 1.5L20 9v11z"/><path d="M10 20v-4a2 2 0 0 1 4 0v4M12 6.5V3l3 1.2"/></>),
  fronteira: (<><path d="M12 3v3m0 3v3m0 3v3m0 3v0"/><path d="M8 9 4 12l4 3M16 9l4 3-4 3"/></>),
  regua: (<><path d="m3 16 13-13 5 5L8 21z"/><path d="m7 12 2 2m1-5 3 3m0-6 2 2"/></>),
  revelar: (<><path d="M2.5 12S6 6 12 6s9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6z"/><circle cx="12" cy="12" r="2.6"/></>),
  menos: (<><path d="M5 12h14"/></>),
  mais: (<><path d="M5 12h14M12 5v14"/></>),
  inteira: (<><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></>),
  seta: (<><path d="m6 9 6 6 6-6"/></>),
  fechar: (<><path d="m6 6 12 12M18 6 6 18"/></>),
  dado: (<><rect x="4" y="4" width="16" height="16" rx="3.5"/><path d="M8.5 8.5h.01M15.5 8.5h.01M12 12h.01M8.5 15.5h.01M15.5 15.5h.01" strokeWidth="2.4"/></>),
  baixar: (<><path d="M12 4v11m0 0-4-4m4 4 4-4M5 20h14"/></>),
  copiar: (<><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></>),
  colar: (<><path d="M9 5H6a1.5 1.5 0 0 0-1.5 1.5v13A1.5 1.5 0 0 0 6 21h12a1.5 1.5 0 0 0 1.5-1.5v-13A1.5 1.5 0 0 0 18 5h-3"/><rect x="9" y="3" width="6" height="4" rx="1"/><path d="M12 10v7m0 0-2.5-2.5M12 17l2.5-2.5"/></>),
  bota: (<><path d="M8 3h6v8c0 2 6 2 6 6v3H8z"/><path d="M8 16h12M8 6h3"/></>),
  lixo: (<><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/></>),
  imagem: (<><rect x="3.5" y="5" width="17" height="14" rx="2"/><circle cx="9" cy="10" r="1.5"/><path d="m5 18 5-5 3 3 2.5-2.5L19 17"/></>),
}
export type NomeDoIcone = keyof typeof TRACOS
const DESENHOS: Record<NomeDoIcone, ReactNode> = TRACOS

export function Icone({ nome }: { nome: NomeDoIcone }) {
  return (
    <svg className="lb-mundo-ic" viewBox="0 0 24 24" aria-hidden="true">
      {DESENHOS[nome]}
    </svg>
  )
}
