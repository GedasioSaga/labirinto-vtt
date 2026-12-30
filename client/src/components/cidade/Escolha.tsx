import { useId } from 'react'
import { Toggle } from '../Toggle'
import { GrupoDeEscolha } from './GrupoDeEscolha'
import { Regua } from './Regua'

/** Um nome em cima e as opções embaixo: a linha mais comum das escolhas da cidade. As opções vêm como as regras as escrevem. */
export function Escolha<T extends string | number>({ rotulo, opcoes, valor, aoEscolher }: {
  readonly rotulo: string
  readonly opcoes: readonly { readonly id: T; readonly nome: string }[]
  /** `null` = nenhuma marcada. */
  readonly valor: T | null
  readonly aoEscolher: (valor: T) => void
}) {
  return (
    <div className="lb-field">
      <p className="lb-label lb-cidade-titulo">{rotulo}</p>
      <GrupoDeEscolha rotulo={rotulo} className="lb-cidade-opcoes" opcaoClassName="lb-cidade-opcao" opcoes={opcoes.map((o) => ({ valor: o.id, nome: o.nome }))} valor={valor} aoEscolher={aoEscolher} />
    </div>
  )
}

/** Liga e desliga, com a frase que diz o que muda. */
export function Chave({ nome, ajuda, valor, aoMudar }: { readonly nome: string; readonly ajuda: string; readonly valor: boolean; readonly aoMudar: (valor: boolean) => void }) {
  const dica = useId()
  return (
    <div className="lb-field">
      <Toggle label={nome} checked={valor} describedBy={dica} onChange={aoMudar} />
      <p className="lb-field__hint lb-field__hint--fixa" id={dica}>{ajuda}</p>
    </div>
  )
}

/** A régua que também pode ficar por conta da semente: um passo antes do menor número. */
export function ReguaOuAutomatica({ id, rotulo, minimo, maximo, dizer = String, valor, aoMudar }: {
  readonly id: string
  readonly rotulo: string
  readonly minimo: number
  readonly maximo: number
  readonly dizer?: (n: number) => string
  readonly valor: number | null
  readonly aoMudar: (valor: number | null) => void
}) {
  return (
    <Regua id={id} rotulo={rotulo} limites={[minimo - 1, maximo]} passo={1} dizer={(v) => (v < minimo ? 'Automático' : dizer(v))} valor={valor ?? minimo - 1} aoMudar={(v) => aoMudar(v < minimo ? null : v)} />
  )
}

/** Quantos quadrados mede, na medida da régua. */
export const emQuadrados = (n: number): string => `${n.toLocaleString('pt-BR')} ${n === 1 ? 'quadrado' : 'quadrados'}`
