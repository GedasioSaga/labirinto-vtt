import { useEffect, useState, type ReactNode } from 'react'
import { ChevronDownIcon } from '../icons'
import { Icone, type NomeDoIcone } from './Icone'
import './mundo.css'

/** A dobra das escolhas a mais: o que está dentro só nasce aberto. */
export function Gaveta({ nome, children }: { nome: string; children: ReactNode }) {
  const [aberta, setAberta] = useState(false)
  return (
    <details className="gr-subgrupo lb-mundo-gaveta" onToggle={(e) => { if (e.target === e.currentTarget) setAberta(e.currentTarget.open) }}>
      <summary>
        <ChevronDownIcon />
        {nome}
      </summary>
      {aberta && <div className="gr-subgrupo__dentro">{children}</div>}
    </details>
  )
}

/** Um campo que só grava quando ele termina: Enter ou sair do campo. Vazio volta ao que era. */
export function CampoQueConfirma({ nome, valor, aoGravar, largo, maximo, podeVazio = false, dica }: { nome: string; valor: string; aoGravar: (v: string) => void; largo?: boolean; maximo?: number; podeVazio?: boolean; dica?: string }) {
  const [texto, setTexto] = useState(valor)
  useEffect(() => setTexto(valor), [valor])
  const gravar = (): void => {
    const v = texto.trim()
    if (v === valor) return
    if (v === '' && !podeVazio) setTexto(valor)
    else aoGravar(v)
  }
  const comum = { className: 'gr-entrada', 'aria-label': nome, placeholder: dica, maxLength: maximo, value: texto, onBlur: gravar }
  return largo ? <textarea {...comum} rows={3} onChange={(e) => setTexto(e.currentTarget.value)} /> : <input {...comum} type="text" autoComplete="off" onChange={(e) => setTexto(e.currentTarget.value)} onKeyDown={(e) => { if (e.key === 'Enter') gravar() }} />
}

/** Um quadro com a figura e o nome embaixo: estilo ou mundo pronto. */
export function Quadro({ foto, nome, dica, ligado, aoClicar }: { foto: string; nome: string; dica: string; ligado: boolean; aoClicar: () => void }) {
  return (
    <button type="button" className="lb-mundo-quadro" title={dica} aria-pressed={ligado} onClick={aoClicar}>
      <img src={foto} alt="" width={96} height={60} draggable={false} />
      <span>{nome}</span>
    </button>
  )
}

export function BotaoDeIcone({ icone, nome, dica = nome, aoClicar, parado }: { icone: NomeDoIcone; nome: string; dica?: string; aoClicar: () => void; parado?: boolean }) {
  return (
    <button type="button" className="lb-mundo-icone" title={dica} aria-label={nome} disabled={parado} onClick={aoClicar}>
      <Icone nome={icone} />
    </button>
  )
}
