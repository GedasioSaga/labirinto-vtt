import type { JeitoDoPredio } from '../../types/mapa/predios'

/** O traço dos ícones do livro (`livro/icones.tsx`): caixa de 24, na cor do texto. */
const TRACOS: Readonly<Record<JeitoDoPredio, string>> = {
  casa: 'M3.5 12.5L12 6l8.5 6.5 M6 11v9.5h12V11 M10.5 20.5V16h3v4.5',
  sobrado: 'M4 8.5L12 3l8 5.5 M6 7.5v13h12v-13 M6 14h12 M9 11h1.5 M13.5 11H15 M10.5 20.5V17h3v3.5',
  apartamento: 'M5.5 3.5h13v17h-13z M8.5 7H10 M14 7h1.5 M8.5 10.5H10 M14 10.5h1.5 M8.5 14H10 M14 14h1.5 M10.5 20.5v-3h3v3',
  torre: 'M7.5 9L12 2.5 16.5 9z M8.5 9v11.5h7V9 M12 12v2 M10.8 20.5v-3h2.4v3',
  templo: 'M4 20.5v-6.5h5 M15 14h5v6.5 M9 20.5V8l3-5.5L15 8v12.5 M3 20.5h18 M12 9.5v3 M10.8 20.5V17h2.4v3.5',
}

export function IconeDoJeito({ jeito }: { jeito: JeitoDoPredio }) {
  return (
    <svg className="gr-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d={TRACOS[jeito]} />
    </svg>
  )
}
