/*
 * Os ícones de traço da página Sons (24x24, traço 1,6, como os do livro).
 * Saíram do `PaginaSons.tsx` (Fase 3 da arrumação).
 */

function IconeSvg({ d }: { d: string }) {
  return (
    <svg className="gr-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d={d} />
    </svg>
  )
}

export function IconeLink() {
  return <IconeSvg d="M10 13.5a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1.5 1.5 M14 10.5a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1.5-1.5" />
}

export function IconeParar() {
  return <IconeSvg d="M7 7h10v10H7z" />
}

export function IconeLapis() {
  return <IconeSvg d="M14.5 5.5l4 4 M5 19l1-4.5L15.5 5a1.4 1.4 0 0 1 2 0l1.5 1.5a1.4 1.4 0 0 1 0 2L9.5 18z" />
}

/** Música: a colcheia dupla. */
export function IconeNota() {
  return <IconeSvg d="M9 18V6.5l10-2.5V15.5 M9 18a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z M19 15.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z M9 10l10-2.5" />
}

/** Efeito sonoro: a onda curta. */
export function IconeOnda() {
  return <IconeSvg d="M3.5 12h1.5 M7.5 9v6 M11 5.5v13 M14.5 8.5v7 M18 10.5v3 M20.5 12h0" />
}

/** Abrir em janela: o quadro com a seta saindo pelo canto. */
export function IconeDestacar() {
  return <IconeSvg d="M13 4.5h6.5V11 M19.5 4.5L11.5 12.5 M17 14v4a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 5 18V9a1.5 1.5 0 0 1 1.5-1.5h4" />
}

/** Trazer de volta: a seta entrando no quadro. */
export function IconeTrazerDeVolta() {
  return <IconeSvg d="M19.5 4.5L12.5 11.5 M12.5 6v5.5H18 M17 14v4a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 5 18V9a1.5 1.5 0 0 1 1.5-1.5h4" />
}

export function IconeRepetir() {
  return <IconeSvg d="M17 4.5l2.5 2.5L17 9.5 M19.5 7H8a3.5 3.5 0 0 0-3.5 3.5v1 M7 19.5L4.5 17 7 14.5 M4.5 17H16a3.5 3.5 0 0 0 3.5-3.5v-1" />
}
