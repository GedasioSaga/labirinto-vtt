import { useId, type KeyboardEvent, type ReactNode } from 'react'
import type { ComoGuarda } from './tipos'

/** Os campos dos ajustes da loja, com a cara das peças `gr-` do programa. O texto só grava ao sair dele ou no Enter: um passo do desfazer por frase. */

const noEnter = (e: KeyboardEvent<HTMLInputElement>): void => {
  if (e.key === 'Enter') e.currentTarget.blur()
}
export function Campo({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <label className="gr-campo">
      <span className="gr-campo__rot">{rotulo}</span>
      {children}
    </label>
  )
}
/** `sugestoes`: nomes que o campo oferece; ele aceita qualquer outro. */
export function Texto({ rotulo, valor, max = 40, dica, sugestoes, aoMudar }: { rotulo: string; valor: string; max?: number; dica?: string; sugestoes?: readonly string[]; aoMudar: (texto: string) => void }) {
  const lista = useId()
  return (
    <Campo rotulo={rotulo}>
      <input key={valor} className="gr-texto" list={sugestoes === undefined ? undefined : lista} defaultValue={valor} maxLength={max} placeholder={dica} autoComplete="off" onKeyDown={noEnter} onBlur={({ currentTarget: { value } }) => value !== valor && aoMudar(value)} />
      {sugestoes !== undefined && <datalist id={lista}>{sugestoes.map((nome) => <option key={nome} value={nome} />)}</datalist>}
    </Campo>
  )
}
export function Numero({ rotulo, valor, max, dica, aoMudar }: { rotulo: string; valor: string; max: number; dica?: string; aoMudar: (texto: string) => void }) {
  return (
    <Campo rotulo={rotulo}>
      <input key={valor} type="number" className="gr-texto" defaultValue={valor} min={0} max={max} placeholder={dica} onKeyDown={noEnter} onBlur={({ currentTarget: { value } }) => value !== valor && aoMudar(value)} />
    </Campo>
  )
}
/** O preço: texto, e não número, para "1.500" valer como se escreve aqui. Ao sair, mostra sempre o que a loja tem: o que não é preço volta. */
export function Preco({ rotulo, valor, dica, aoMudar }: { rotulo: string; valor: string; dica?: string; aoMudar: (texto: string) => void }) {
  return (
    <Campo rotulo={rotulo}>
      <input key={valor} className="gr-texto" inputMode="numeric" defaultValue={valor} placeholder={dica} autoComplete="off" onKeyDown={noEnter} onBlur={({ currentTarget }) => {
        const { value } = currentTarget
        currentTarget.value = valor
        if (value !== valor) aoMudar(value)
      }} />
    </Campo>
  )
}
export function Faixa({ rotulo, valor, min, max, passo = 1, dizer = String, aoMudar }: { rotulo: string; valor: number; min: number; max: number; passo?: number; dizer?: (n: number) => string; aoMudar: (n: number) => void }) {
  return (
    <div className="gr-campo">
      <p className="gr-campo__rot">
        <span>{rotulo}</span>
        <output>{dizer(valor)}</output>
      </p>
      <input type="range" className="gr-faixa" aria-label={rotulo} min={min} max={max} step={passo} value={valor} onChange={(e) => aoMudar(Number(e.target.value))} />
    </div>
  )
}
export function Liga({ rotulo, nota, ligado, aoMudar }: { rotulo: string; nota?: string; ligado: boolean; aoMudar: (ligado: boolean) => void }) {
  return (
    <button type="button" role="switch" className="gr-liga" aria-checked={ligado} onClick={() => aoMudar(!ligado)}>
      <span>{rotulo}</span>
      <i className="gr-liga__trilho" />
      {nota !== undefined && <span className="gr-liga__ajuda">{nota}</span>}
    </button>
  )
}
export function Seg<T extends string>({ nome, opcoes, valor, quebra = false, aoMudar }: { nome: string; opcoes: readonly ComoGuarda<T>[]; valor: T; quebra?: boolean; aoMudar: (valor: T) => void }) {
  return (
    <div className={quebra ? 'gr-seg gr-seg--quebra' : 'gr-seg'} role="radiogroup" aria-label={nome}>
      {opcoes.map(({ id, texto, parado }) => (
        <button key={id} type="button" role="radio" className="gr-seg__op" aria-checked={id === valor} disabled={parado} onClick={() => aoMudar(id)}>
          {texto}
        </button>
      ))}
    </div>
  )
}
export function Bloco({ nome, children }: { nome?: string; children: ReactNode }) {
  return (
    <div className="bloco">
      {nome !== undefined && <h3 className="bloco__nome">{nome}</h3>}
      {children}
    </div>
  )
}
