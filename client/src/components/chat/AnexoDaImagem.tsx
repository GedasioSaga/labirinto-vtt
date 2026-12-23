import { useRef } from 'react'
import { fraseDaRecusa } from '../../regras/imagemDoChat'
import type { Anexo } from './anexosDeImagem'
import './imagemDoChat.css'

export interface AnexoDaImagemProps {
  anexo: Anexo
  /** Para onde ela vai e quem vê, escrito antes do Enter. Ausente = o campo já diz isso ao lado. */
  destino?: string
  /** A caminho do mestre: quanto já foi, de 0 a 1. Ausente = ainda não saiu. */
  andamento?: number
  /** Sem conexão agora: ela continua sozinha na volta. */
  semConexao?: boolean
  onTirar: () => void
}

/** A prévia da imagem que espera o Enter, ou que está indo. */
export function AnexoDaImagem({ anexo, destino, andamento, semConexao = false, onTirar }: AnexoDaImagemProps) {
  const indo = andamento !== undefined
  const estado = !indo
    ? anexo.fase === 'preparando'
      ? 'Preparando a imagem…'
      : 'Enter manda. A legenda é opcional.'
    : semConexao
      ? 'Sem conexão. Ela continua sozinha quando a mesa voltar.'
      : 'Mandando…'
  return (
    <div className="ic-anexo" role="group" aria-label="Imagem para mandar">
      <span className="ic-anexo__foto">{anexo.url !== undefined && <img src={anexo.url} alt="A imagem que vai na mensagem" />}</span>
      <div className="ic-anexo__texto">
        {destino !== undefined && anexo.fase !== 'recusada' && <p className="ic-anexo__destino">{destino}</p>}
        {anexo.fase === 'recusada' && !indo ? (
          <p className="ic-anexo__recusa" role="alert">
            {fraseDaRecusa(anexo.recusa ?? 'estragada')}
          </p>
        ) : (
          <p className="ic-anexo__estado" role="status">
            {estado}
          </p>
        )}
        {indo && <progress className="ic-anexo__barra" aria-label="Quanto da imagem já foi" value={andamento} max={1} />}
      </div>
      <button type="button" className="ic-anexo__tirar" onClick={onTirar}>
        Tirar
      </button>
    </div>
  )
}

/** O botão que escolhe a imagem no aparelho. Colar e arrastar fazem o mesmo sem ele. */
export function BotaoDeImagem({ onArquivo, disabled }: { onArquivo: (arquivo: Blob) => void; disabled?: boolean }) {
  const campoRef = useRef<HTMLInputElement | null>(null)
  return (
    <>
      <button type="button" className="ic-botao" aria-label="Mandar imagem" title="Mandar imagem. Ctrl+V e arrastar também valem." disabled={disabled} onClick={() => campoRef.current?.click()}>
        <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="2.5" y="3.5" width="15" height="13" rx="2" />
          <circle cx="7" cy="8" r="1.4" />
          <path d="m3 14.5 4-3.6 3 2.6 3.4-3.7 3.6 3.7" />
        </svg>
      </button>
      <input
        ref={campoRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        hidden
        onChange={(event) => {
          const arquivo = event.target.files?.item(0) ?? null
          // Escolher o mesmo arquivo de novo também conta como escolha.
          event.target.value = ''
          if (arquivo !== null) onArquivo(arquivo)
        }}
      />
    </>
  )
}
