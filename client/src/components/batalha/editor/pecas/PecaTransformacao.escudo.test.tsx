/**
 * Transformações, rodada 2, Conserto 2 (docs/design/transformacoes/PLANO.md, "Rodada 2: bugs consertados", dados-4): a caixa
 * "o Escudo da forma zerar" do "Acaba quando". O leitor aceita o `escudoZerou` com o Escudo fixo OU com o `escudoDe` (D3,
 * o Escudo igual a um atributo), mas a caixa só aparecia com o fixo: trocar para "um atributo" deixava o `escudoZerou`
 * gravado sem caixa para desmarcar. O editor é renderizado de verdade (React no jsdom) e a caixa é clicada.
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { mecanicaDoModelo } from '../../../../lib/batalha/mecanica/modelos'
import { PECA_DE_PARTIDA, type PecaTransformacao as Peca } from '../../../../lib/batalha/mecanica/pecas'
import { kael } from '../../../../lib/laboratorio/personas.testkit'
import { SISTEMA_ONE_PIECE } from '../../../../lib/sistemaOnePiece'
import { PecaTransformacao } from './PecaTransformacao'

const ROTULO = 'o Escudo da forma zerar'

let raiz: Root | null = null

beforeAll(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
})

afterEach(() => {
  act(() => raiz?.unmount())
  raiz = null
  document.body.innerHTML = ''
})

/** Renderiza a peça e devolve a caixa do "o Escudo da forma zerar" (null = não está na tela) e o que o editor gravou. */
function caixaDoEscudo(peca: Peca): { caixa: HTMLInputElement | null; gravadas: Peca[] } {
  const gravadas: Peca[] = []
  const lugar = document.createElement('div')
  document.body.append(lugar)
  raiz = createRoot(lugar)
  act(() =>
    raiz?.render(
      <PecaTransformacao
        peca={peca}
        mecanica={{ ...mecanicaDoModelo('golpe', SISTEMA_ONE_PIECE), pecas: [peca] }}
        aoMudar={(nova) => gravadas.push(nova)}
        aoMudarAMecanica={() => undefined}
        arredores={{ cartao: { id: 'forma_urso', nome: 'Urso' }, personagem: kael.ficha, fichaAberta: { personagem: kael.ficha, sistema: SISTEMA_ONE_PIECE } }}
      />,
    ),
  )
  const rotulo = Array.from(document.querySelectorAll('label')).find((label) => label.textContent?.trim() === ROTULO)
  return { caixa: rotulo?.querySelector('input') ?? null, gravadas }
}

describe('Rodada 2, dados-4: a caixa "o Escudo da forma zerar" com o Escudo igual a um atributo', () => {
  it('com o escudoDe e o escudoZerou gravado, a caixa aparece marcada e o clique a desmarca', () => {
    const { caixa, gravadas } = caixaDoEscudo({ ...PECA_DE_PARTIDA.transformacao, escudoDe: 'resistencia', acabaQuando: { escudoZerou: true } })
    const marcadaAntes = caixa?.checked
    act(() => caixa?.click())
    expect([marcadaAntes, gravadas.map((peca) => peca.acabaQuando?.escudoZerou ?? null)]).toEqual([true, [null]])
  })

  it('a forma sem Escudo nenhum continua sem a caixa', () => {
    expect(caixaDoEscudo({ ...PECA_DE_PARTIDA.transformacao }).caixa).toBeNull()
  })
})

/** As opções do select "Muda: atributo" de cada linha da forma, pelo texto. */
function opcoesDoMuda(peca: Peca): string[][] {
  caixaDoEscudo(peca)
  return Array.from(document.querySelectorAll<HTMLSelectElement>('select[aria-label="Muda: atributo"]')).map((select) => Array.from(select.options).map((opcao) => opcao.text))
}

describe('Rodada 2, pendência 33: a linha "Muda" da forma só oferece o que o motor aplica', () => {
  // Item 35 (07/12): Dano e Alcance voltaram à lista (o motor os aplica no golpe); a CA ficou fora por ordem do dono.
  it('sem Escudo e CA (o cartão não os aplica; o Escudo da forma tem a linha dele); a linha gravada com CA continua com o nome', () => {
    const [novas = [], antiga = []] = opcoesDoMuda({ ...PECA_DE_PARTIDA.transformacao, mods: [{ atributo: 'forca', valor: 10 }, { atributo: 'ca', valor: 2 }] })
    expect([novas.filter((texto) => ['Escudo', 'CA'].includes(texto)), ['SP', 'Vida', 'Velocidade', 'Dano', 'Alcance'].every((texto) => novas.includes(texto)), antiga.includes('CA')]).toEqual([[], true, true])
  })
})
