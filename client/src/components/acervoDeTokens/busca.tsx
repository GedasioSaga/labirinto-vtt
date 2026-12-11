/** A busca do acervo de tokens: as palavras, o casamento pelo nome, o atalho e o campo (Fase 3: saiu do TokenLibraryPanel.tsx). */
import { startTransition, useState, type RefObject, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { isEditableTarget } from '../../lib/keymap'
import { normalizeForSearch } from '../../lib/mapObjects'
import { CloseIcon, SearchIcon } from '../icons'

/** Nome acessível do campo de busca; a lupa e o placeholder dizem o resto a quem enxerga. */
const BUSCAR_TOKEN = 'Buscar token'

/**
 * As palavras da busca, sem acento e em minúsculas: "polvora" acha a
 * "Pólvora" e "cav neg" acha o "Cavaleiro Negro". Lista vazia = sem busca.
 */
export function palavrasDaBusca(busca: string): string[] {
  return normalizeForSearch(busca)
    .split(/\s+/)
    .filter((palavra) => palavra !== '')
}

/** O nome tem todas as palavras, cada uma em qualquer ponto dele? */
export function nomeCasa(nome: string, palavras: readonly string[]): boolean {
  const alvo = normalizeForSearch(nome)
  return palavras.every((palavra) => alvo.includes(palavra))
}

/**
 * A tecla leva à busca? Ctrl+F (Cmd+F) de qualquer ponto do painel; "/" só
 * fora de campo de texto, onde ele é texto (o nome da pasta nova). Nenhum dos
 * dois é atalho do mapa (`resolveShortcut`, lib/keymap.ts), e o painel só os
 * ouve com o foco dentro dele.
 */
export function ehAtalhoDaBusca(event: ReactKeyboardEvent<HTMLElement>): boolean {
  if (event.altKey) return false
  if (event.ctrlKey || event.metaKey) return !event.shiftKey && event.key.toLowerCase() === 'f'
  if (event.key !== '/') return false
  const alvo = event.target
  if (!(alvo instanceof HTMLElement)) return true
  return !isEditableTarget(alvo.tagName, alvo instanceof HTMLInputElement ? alvo.type : undefined, alvo.isContentEditable)
}

/** Pastas que o mestre fechou durante uma busca, e o termo em que fechou. */
export interface FechadasNaBusca {
  termo: string
  ids: ReadonlySet<string>
}

export const NENHUMA_FECHADA: FechadasNaBusca = { termo: '', ids: new Set() }

interface CampoDeBuscaProps {
  /** O painel põe o cursor aqui pelo Ctrl+F e pelo "/". */
  campoRef: RefObject<HTMLInputElement | null>
  /** O texto mudou. Chega numa transição: a lista se refaz cedendo a vez, e a tecla não espera por ela. */
  onMudar: (texto: string) => void
  /** Seta para baixo: o foco desce para o primeiro achado; `false` quando não há nenhum. */
  onDescer: () => boolean
}

/**
 * O campo da busca, dono do próprio texto. Separado do painel por medida
 * (18/11/2026, 300 tokens, servidor de desenvolvimento): com o texto no
 * painel, cada tecla refazia a estante inteira antes de a letra aparecer, 182
 * ms numa tarefa só. Aqui a tecla refaz só o campo, e a lista vem depois, numa
 * transição que o React fatia.
 */
export function CampoDeBusca({ campoRef, onMudar, onDescer }: CampoDeBuscaProps) {
  const [texto, setTexto] = useState('')

  const mudar = (novo: string) => {
    setTexto(novo)
    startTransition(() => onMudar(novo))
  }

  const limpar = () => {
    mudar('')
    // O × sai da tela junto com o texto: o foco fica no campo, não cai no body.
    campoRef.current?.focus()
  }

  const tecla = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      // Não chega ao mapa (lá o Esc larga a seleção). O primeiro apaga a
      // busca; o segundo, com o campo vazio, sai dele (o de Objetos do mapa).
      event.preventDefault()
      event.stopPropagation()
      if (texto !== '') mudar('')
      else event.currentTarget.blur()
      return
    }
    if (event.key === 'ArrowDown' && onDescer()) event.preventDefault()
  }

  return (
    <div className="lb-objetos__campo lb-acervo__campo">
      <span className="lb-objetos__lupa" aria-hidden="true">
        <SearchIcon size={14} />
      </span>
      <input
        ref={campoRef}
        type="search"
        className="lb-input lb-objetos__busca"
        aria-label={BUSCAR_TOKEN}
        aria-keyshortcuts="Control+F /"
        placeholder="Buscar pelo nome"
        title="Buscar pelo nome (Ctrl+F ou /, com o foco no acervo)"
        value={texto}
        autoComplete="off"
        spellCheck={false}
        onChange={(event) => mudar(event.target.value)}
        onKeyDown={tecla}
      />
      {texto !== '' && (
        <button type="button" className="lb-iconbtn lb-iconbtn--sm lb-objetos__limpar" aria-label="Limpar busca" title="Limpar busca (Esc)" onClick={limpar}>
          <CloseIcon size={14} />
        </button>
      )}
    </div>
  )
}
