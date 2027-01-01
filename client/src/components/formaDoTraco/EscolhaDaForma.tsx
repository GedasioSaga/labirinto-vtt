import type { ReactNode } from 'react'
import { FORMAS_DO_TRACO, type FormaDoTraco } from '../../regras/formaDoTraco/formaDoTraco'
import { GrupoDeEscolha } from '../cidade/GrupoDeEscolha'
import { FORMAS } from './dicas'
import './formaDoTraco.css'

/**
 * COM QUE FORMA A MÃO TRAÇA, num seletor só para qualquer ferramenta: Pincel, Retângulo, Círculo, Polígono e À mão, e o que cada ferramenta já tinha
 * de seu por `extras` (vem primeiro, porque é o que ele já conhece) ou por `extrasNoFim`. O gesto é `pixi/formaDoTraco`; a área, `regras/formaDoTraco`.
 */

export interface FormaAMais<T extends string> {
  readonly valor: T
  readonly nome: string
  /** O desenho do ícone, numa caixa de 24. */
  readonly traco: string
  readonly dica: string
}

export function EscolhaDaForma<T extends string = never>({ rotulo = 'Fazer com', valor, aoEscolher, formas = FORMAS_DO_TRACO, extras = [], extrasNoFim = [], children }: {
  readonly rotulo?: string
  /** `null` = a mão está com outra coisa, e nenhuma forma fica marcada. */
  readonly valor: FormaDoTraco | T | null
  readonly aoEscolher: (valor: FormaDoTraco | T) => void
  /** Só estas, na ordem dada. */
  readonly formas?: readonly FormaDoTraco[]
  readonly extras?: readonly FormaAMais<T>[]
  readonly extrasNoFim?: readonly FormaAMais<T>[]
  /** O que só aparece com a forma escolhida, como o tamanho do pincel. */
  readonly children?: ReactNode
}) {
  const todas: readonly FormaAMais<FormaDoTraco | T>[] = [...extras, ...formas.map((f) => ({ valor: f, ...FORMAS[f] })), ...extrasNoFim]
  const escolhida = todas.find((f) => f.valor === valor)
  return (
    <div className="lb-field">
      <p className="lb-label lb-cidade-titulo">
        {rotulo}
        <output>{escolhida?.nome ?? ''}</output>
      </p>
      <GrupoDeEscolha
        rotulo={rotulo}
        className="lb-forma-do-traco"
        opcaoClassName="lb-forma-do-traco__opcao"
        opcoes={todas}
        valor={valor}
        aoEscolher={aoEscolher}
        desenhar={(v) => (
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d={todas.find((f) => f.valor === v)?.traco} />
          </svg>
        )}
      />
      {escolhida !== undefined && <p className="lb-field__hint">{escolhida.dica}</p>}
      {children}
    </div>
  )
}
