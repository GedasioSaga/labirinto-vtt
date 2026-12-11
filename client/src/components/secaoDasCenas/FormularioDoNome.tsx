import type { FormEvent, KeyboardEvent, RefObject } from 'react'
import { SCENE_PUBLIC_NAME_MAX_LENGTH } from '../../lib/adventure'

interface FormularioDoNomeProps {
  /** O rótulo do campo do nome: diz qual cena (ou "Nome da nova cena"). */
  label: string
  /** Criar pergunta só o nome; renomear pergunta também o nome para os jogadores. */
  editing: { kind: 'create' } | { kind: 'rename'; sceneId: string }
  submit(event: FormEvent<HTMLFormElement>): void
  inputRef: RefObject<HTMLInputElement | null>
  draft: string
  setDraft(value: string): void
  publicDraft: string
  setPublicDraft(value: string): void
  onInputKeyDown(event: KeyboardEvent<HTMLInputElement>): void
  close(): void
}

/** O campo de criar cena (no pé da lista) ou de renomear (na linha da cena). */
export function FormularioDoNome({ label, editing, submit, inputRef, draft, setDraft, publicDraft, setPublicDraft, onInputKeyDown, close }: FormularioDoNomeProps) {
  return (
    <form className="lb-cenas__form" onSubmit={submit}>
      <div className="lb-field">
        <label className="lb-label" htmlFor="lb-cena-nome">
          {label}
        </label>
        <input
          id="lb-cena-nome"
          ref={inputRef}
          className="lb-input"
          value={draft}
          maxLength={80}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={onInputKeyDown}
        />
      </div>
      {editing.kind === 'rename' && (
        <div className="lb-field">
          <label className="lb-label" htmlFor="lb-cena-publico">
            Nome para os jogadores (opcional)
          </label>
          <input
            id="lb-cena-publico"
            className="lb-input"
            value={publicDraft}
            maxLength={SCENE_PUBLIC_NAME_MAX_LENGTH}
            placeholder="Ex.: 1º andar"
            aria-describedby="lb-cena-publico-dica"
            onChange={(event) => setPublicDraft(event.target.value)}
            onKeyDown={onInputKeyDown}
          />
          <p id="lb-cena-publico-dica" className="lb-cenas__dica">
            Aparece no canto da tela de quem está nesta cena. Vazio: os jogadores não veem nome nenhum.
          </p>
        </div>
      )}
      <div className="lb-cenas__acoes">
        <button type="button" className="lb-btn lb-btn--ghost" onClick={close}>
          Cancelar
        </button>
        <button type="submit" className="lb-btn">
          {editing.kind === 'create' ? 'Criar' : 'Renomear'}
        </button>
      </div>
    </form>
  )
}
