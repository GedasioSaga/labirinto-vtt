import type { ReactNode } from 'react'
import { FORMAS_DO_TRACO, type FormaDoTraco } from '../../regras/formaDoTraco/formaDoTraco'
import { GrupoDeEscolha } from '../cidade/GrupoDeEscolha'
import './formaDoTraco.css'

/**
 * COM QUE FORMA A MÃO TRAÇA, num seletor só para qualquer ferramenta: Pincel, Retângulo, Círculo, Polígono e À mão, e o que cada ferramenta já tinha
 * de seu por `extras` (vem primeiro, porque é o que ele já conhece). O gesto é `pixi/formaDoTraco`; a área, `regras/formaDoTraco`.
 */

export interface FormaAMais<T extends string> {
  readonly valor: T
  readonly nome: string
  /** O desenho do ícone, numa caixa de 24. */
  readonly traco: string
  readonly dica: string
}

const FORMAS: Readonly<Record<FormaDoTraco, Omit<FormaAMais<FormaDoTraco>, 'valor'>>> = {
  pincel: { nome: 'Pincel', traco: 'M4 17c0-3 4-3 4-6L16 3l5 5-8 8c-3 0-3 4-6 4-1.5 0-3-1-3-3zM13 6l5 5', dica: 'Pinte o lugar com o pincel.' },
  retangulo: { nome: 'Retângulo', traco: 'M4 6h16v12H4z', dica: 'Puxe de um canto até o outro. Com Shift, os lados ficam iguais.' },
  circulo: { nome: 'Círculo', traco: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16z', dica: 'Puxe de um canto até o outro. Com Shift, fica redondo.' },
  poligono: { nome: 'Polígono', traco: 'm12 3 9 6.8L17.6 20H6.4L3 9.8z', dica: 'Cada clique põe um canto. Enter, dois cliques ou o primeiro canto fecham; Backspace tira o último.' },
  mao: { nome: 'À mão', traco: 'M4 15c0-5 4-9 8-8s2 5 6 5 3 6-2 7-12 2-12-4z', dica: 'Contorne o lugar com o mouse apertado. Ao soltar, a linha fecha.' },
}

export function EscolhaDaForma<T extends string = never>({ rotulo = 'Fazer com', valor, aoEscolher, formas = FORMAS_DO_TRACO, extras = [], children }: {
  readonly rotulo?: string
  readonly valor: FormaDoTraco | T
  readonly aoEscolher: (valor: FormaDoTraco | T) => void
  /** Só estas, na ordem dada. */
  readonly formas?: readonly FormaDoTraco[]
  readonly extras?: readonly FormaAMais<T>[]
  /** O que só aparece com a forma escolhida, como o tamanho do pincel. */
  readonly children?: ReactNode
}) {
  const todas: readonly FormaAMais<FormaDoTraco | T>[] = [...extras, ...formas.map((f) => ({ valor: f, ...FORMAS[f] }))]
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
