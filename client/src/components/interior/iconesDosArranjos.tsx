/*
 * Os ícones de "Meus arranjos" (18/12/2026): a estrela de guardar, o lápis de renomear e a lixeira de apagar. Traço na
 * cor do texto (`currentColor`), 14 px, só enfeite: o nome acessível vem do botão.
 */

const TAMANHO = 14

/** A estrela de cinco pontas; `cheia` = o arranjo posto já está guardado. */
export function Estrela({ cheia = false }: { cheia?: boolean }) {
  return (
    <svg className="lb-interior__icone" width={TAMANHO} height={TAMANHO} viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      <path
        d="M8 1.6l1.9 4 4.4.5-3.3 3 .9 4.3L8 11.2l-3.9 2.2.9-4.3-3.3-3 4.4-.5z"
        fill={cheia ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function Lapis() {
  return (
    <svg className="lb-interior__icone" width={TAMANHO} height={TAMANHO} viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      <path d="M10.8 2.6l2.6 2.6-7.6 7.6-3.3.7.7-3.3z M9.4 4l2.6 2.6" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
    </svg>
  )
}

export function Lixeira() {
  return (
    <svg className="lb-interior__icone" width={TAMANHO} height={TAMANHO} viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      <path d="M2.8 4.4h10.4 M6.2 4.4V2.8h3.6v1.6 M4.2 4.4l.7 9h6.2l.7-9 M6.8 6.8v4.4 M9.2 6.8v4.4" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
