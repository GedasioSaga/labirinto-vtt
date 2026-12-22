import { ChevronDownIcon, LockIcon, UnlockIcon } from '../icons'
import { IconeDoLivro } from '../livro/icones'
import { IconeNota, IconeOnda } from '../livro/paginaDosSons/iconesDosSons'
import type { AcaoDaBarra } from '../../lib/barraDoMestre/tipos'

/** O d20 de frente: a rolagem não tinha desenho entre os ícones do livro. */
export function IconeDado() {
  return (
    <svg className="gr-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M12 2.8l8 4.6v9.2l-8 4.6-8-4.6V7.4z M12 7.2l4.6 7.6H7.4z M12 2.8v4.4 M4 7.4l8-.2 8 .2 M4 16.6l3.4-1.8L4 7.4 M20 16.6l-3.4-1.8L20 7.4 M7.4 14.8l4.6 6.4 4.6-6.4" />
    </svg>
  )
}

/** A própria barra, para a ficha dela na página Mesa. */
export function IconeDaBarra() {
  return (
    <svg className="gr-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M3 8.5h18v7H3z M9 8.5v7 M15 8.5v7" />
    </svg>
  )
}

/** O desenho de cada tipo de atalho, na casa e na lista do "Pôr aqui". */
export function IconeDaAcao({ acao, musica = false }: { acao: AcaoDaBarra; musica?: boolean }) {
  switch (acao.tipo) {
    case 'som':
      return musica ? <IconeNota /> : <IconeOnda />
    case 'cena':
      return <IconeDoLivro nome="cena" />
    case 'personagem':
      return <IconeDoLivro nome="ficha" />
    case 'peca':
      return <IconeDoLivro nome={acao.peca === 'pino' ? 'pino' : acao.peca === 'ficha' ? 'pessoa' : 'peca'} />
    case 'automacao':
      return <IconeDoLivro nome="alavanca" />
    case 'rolagem':
      return <IconeDado />
  }
}

export { ChevronDownIcon as IconeSeta, LockIcon as IconeTravada, UnlockIcon as IconeSolta }
