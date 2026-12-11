import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { jimboy, may, QUEBRA_QUEIXO, sistema } from '../../../lib/batalha/fichasDaFatiaB.testkit'
import type { Personagem } from '../../../lib/personagem'
import { rodarBalanco } from '../../../lib/treino/balanceador'
import type { AvisoDoAchar, PropostaDoAchar } from '../../../lib/treino/balanceadorComum'
import { lutadoresDe } from '../../../lib/treino/fichasDeTreino.testkit'
import { OPCOES_DO_BALANCEADOR } from '../../../lib/treino/opcoesDoRobo'
import type { PropostaGuardada } from '../../../stores/balanceadorStore'
import { CartaoDaProposta, ResultadoDoBalanco } from '../ResultadoDoBalanco'

/**
 * CARACTERIZAÇÃO da Fase 3 (corte do `ResultadoDoBalanco.tsx`): o HTML do
 * resultado do "Testar a luta" e do cartão da proposta (confiança, avisos,
 * técnicas, "Como achei"), gravado no código de antes do corte. Mover as peças
 * para `resultadoDoBalanco/` não pode mudar um caractere.
 */

const TODOS_OS_AVISOS: readonly AvisoDoAchar[] = [
  { tipo: 'limiteTurnos', botao: 'hp' },
  { tipo: 'limiteVitoria', botao: 'dano' },
  { tipo: 'limiteVitoria', botao: 'escudo' },
  { tipo: 'semAmeaca' },
  { tipo: 'semVida' },
  { tipo: 'semBotao' },
  { tipo: 'tetoDaLuta', rodadas: 30 },
  { tipo: 'longe', meta: 'turnos', chegou: 6.44 },
  { tipo: 'longe', meta: 'vitoria', chegou: 0.37 },
  { tipo: 'semTecnicas' },
  { tipo: 'spAcaba', rodada: 3.5, mediana: 7.25, custo: 0.75 },
]

function proposta(ajuste: PropostaDoAchar['ajuste'], avisos: readonly AvisoDoAchar[], conferencia: Partial<PropostaDoAchar['conferencia']> = {}): PropostaDoAchar {
  return {
    ajuste,
    tentativas: [
      { meta: 'turnos', ajuste: { hp: 1, escudo: 0, dano: 1, atributos: 1, tecnicas: 1, custo: 1 }, mediana: 4.2, vitoria: 0.8, n: 20 },
      { meta: 'turnos', ajuste: { hp: 1.8, escudo: 0, dano: 0.7, atributos: 1, tecnicas: 1, custo: 1 }, mediana: 7.1, vitoria: 0.66, n: 20 },
      { meta: 'vitoria', ajuste, mediana: 8.05, vitoria: 0.61, n: 60 },
      { meta: 'vitoria', ajuste: { hp: 2.2, escudo: -40, dano: 1.3, atributos: 1, tecnicas: 1.5, custo: 0.8 }, mediana: 9.4, vitoria: 0.52, n: 20 },
    ],
    hoje: { mediana: 4.2, vitoria: 0.8 },
    conferencia: { n: 100, mediana: 8.04, q25: 6, q75: 10, vitoria: 0.61, vitoriaMin: 0.51, vitoriaMax: 0.7, ...conferencia },
    avisos,
    usosDasTecnicas: { [QUEBRA_QUEIXO.id]: 2.3 },
    danoDasTecnicas: { [QUEBRA_QUEIXO.id]: 340 },
  }
}

describe('ResultadoDoBalanco: o HTML do resultado e do cartão da proposta', () => {
  let host: HTMLDivElement
  let root: Root
  const porId: ReadonlyMap<string, Personagem> = new Map([jimboy, may].map((personagem) => [personagem.id, personagem]))

  beforeEach(() => {
    Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
    host = document.createElement('div')
    document.body.appendChild(host)
    root = createRoot(host)
  })

  afterEach(() => {
    act(() => root.unmount())
    host.remove()
  })

  function cartao(valor: PropostaGuardada, velha = false): string {
    act(() => root.render(<CartaoDaProposta guardada={{ valor, chave: 'c', ms: 2345 }} velha={velha} porId={porId} sistema={sistema} onAplicar={() => {}} onDescartar={() => {}} />))
    return host.innerHTML
  }

  it('o resultado de uma série de verdade, com as duas metas', () => {
    const lutadores = lutadoresDe([
      { ficha: jimboy, lado: 'a' },
      { ficha: may, lado: 'b' },
    ])
    const balanco = rodarBalanco({ sistema, lutadores, semente: 7, n: 4, opcoes: { ...OPCOES_DO_BALANCEADOR, invocacao: false } })
    const doBalanco = new Map(lutadores.personagens.map((personagem) => [personagem.id, personagem]))
    const metas: [number | null, number | null][] = [
      [8, 0.6],
      [null, null],
    ]
    for (const [turnos, vitoria] of metas) {
      act(() =>
        root.render(
          <ResultadoDoBalanco
            guardado={{ valor: balanco, chave: 'r', ms: 1500 }}
            velho={false}
            nLutas={4}
            rodando={false}
            turnosDaMeta={turnos}
            vitoriaDaMeta={vitoria}
            porId={doBalanco}
            sistema={sistema}
            podeAchar
            onTestar={() => {}}
            onAchar={() => {}}
            onOutraSemente={() => {}}
          />,
        ),
      )
      expect(host.innerHTML).toMatchSnapshot()
    }
  })

  it('a proposta de um inimigo, confiança alta, com as técnicas mudadas', () => {
    const valor: PropostaGuardada = { proposta: proposta({ hp: 1.5, escudo: 0, dano: 1, atributos: 1, tecnicas: 1.5, custo: 0.8 }, []), alvos: [may.id], turnos: 8, vitoria: 0.6 }
    expect(cartao(valor)).toMatchSnapshot()
  })

  it('a proposta de dois inimigos com todos os avisos e confiança baixa', () => {
    const valor: PropostaGuardada = { proposta: proposta({ hp: 2, escudo: 40, dano: 2, atributos: 1.2, tecnicas: 1, custo: 1 }, TODOS_OS_AVISOS, { mediana: 3, vitoria: 0.2 }), alvos: [may.id, jimboy.id], turnos: 12, vitoria: 0.6 }
    expect(cartao(valor)).toMatchSnapshot()
  })

  it('a confiança média e a outra saída com Escudo', () => {
    const valor: PropostaGuardada = { proposta: proposta({ hp: 1.6, escudo: 0, dano: 1, atributos: 1, tecnicas: 1, custo: 1 }, [{ tipo: 'spAcaba', rodada: 2, mediana: 6, custo: 0.5 }], { mediana: 9, vitoria: 0.55 }), alvos: [may.id], turnos: 8, vitoria: 0.6 }
    expect(cartao(valor)).toMatchSnapshot()
  })

  it('a proposta igual à de hoje, velha, só com a meta de turnos', () => {
    const valor: PropostaGuardada = { proposta: proposta({ hp: 1, escudo: 0, dano: 1, atributos: 1, tecnicas: 1, custo: 1 }, [{ tipo: 'longe', meta: 'turnos', chegou: 5 }]), alvos: [may.id], turnos: 8, vitoria: null }
    expect(cartao(valor, true)).toMatchSnapshot()
  })
})
