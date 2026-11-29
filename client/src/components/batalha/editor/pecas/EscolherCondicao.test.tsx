/**
 * A CONDIÇÃO DA PEÇA PELO SELETOR COM AS PASTILHAS (pedido de 29/11): as peças "Se acertar" (Gatilho, Imbuir,
 * Pergunta) escolhiam num `<select>` sem ícone. Agora `EscolherCondicao` usa o mesmo seletor do selo da técnica: o
 * botão com a pastilha e o nome, o painel com a pastilha de cada condição e, no alto, o "Nenhuma condição" (sem o
 * "Outro nome" do selo). Escolher pelo clique grava o mesmo que o `<select>` gravava: o nome e o prazo dela em turnos.
 */
import { act, useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { TURNOS_DA_PECA_MAX, type CondicaoDaPeca } from '../../../../lib/batalha/mecanica/pecas'
import { catalogoDoSeletor, turnosDaCondicao } from './condicoesNoSeletor'
import { EscolherCondicao } from './controlesDaPeca'

const ROTULO = 'Condição no alvo'

beforeAll(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
})

/** O botão do seletor de condição (o que abre o painel). */
function botaoDaCondicao(): HTMLButtonElement {
  const achado = document.body.querySelector<HTMLButtonElement>('button.lb-cs-sel__botao')
  if (achado === null) throw new Error('o seletor de condição não está na tela')
  return achado
}

/** O nome do botão como o leitor de tela o lê: os textos do `aria-labelledby`, em ordem. */
function nomeDoBotao(botao: HTMLButtonElement): string {
  const ids = botao.getAttribute('aria-labelledby')
  if (ids === null) throw new Error('o botão não tem aria-labelledby')
  return ids
    .split(' ')
    .map((id) => document.getElementById(id)?.textContent ?? `(sem #${id})`)
    .join(' ')
}

function painel(): HTMLElement | null {
  return document.body.querySelector<HTMLElement>('[role="dialog"][aria-label="Escolher a condição"]')
}

/** A linha do painel com este nome visível. */
function linha(nome: string): HTMLElement {
  const achada = Array.from(painel()?.querySelectorAll<HTMLElement>('[role="option"]') ?? []).find((opcao) => opcao.querySelector('.lb-cs-sel__nome-texto')?.textContent === nome)
  if (achada === undefined) throw new Error(`a linha "${nome}" não está no painel`)
  return achada
}

/** A peça como o editor a guarda: cada mudança volta para a tela e fica registrada. */
function Palco({ registro }: { registro: (CondicaoDaPeca | undefined)[] }) {
  const [condicao, setCondicao] = useState<CondicaoDaPeca | undefined>(undefined)
  return (
    <div className="lb-pc__frase">
      <EscolherCondicao
        rotulo={ROTULO}
        valor={condicao}
        nenhuma
        onChange={(nova) => {
          registro.push(nova)
          setCondicao(nova)
        }}
      />
    </div>
  )
}

describe('EscolherCondicao', () => {
  let raiz: Root | null = null

  afterEach(() => {
    act(() => raiz?.unmount())
    raiz = null
    document.body.innerHTML = ''
  })

  it('escolhe pelo seletor com as pastilhas: Nenhuma no alto, o clique em Queimando grava o prazo dela e o Nenhuma tira', () => {
    const registro: (CondicaoDaPeca | undefined)[] = []
    const lugar = document.createElement('div')
    document.body.append(lugar)
    const montada = createRoot(lugar)
    raiz = montada
    act(() => montada.render(<Palco registro={registro} />))

    // Sem o <select> de antes: o botão veste o campo da frase e diz o rótulo e a escolhida.
    expect(document.body.querySelector('select')).toBeNull()
    const seletor = botaoDaCondicao()
    expect(seletor.classList.contains('lb-pc__sel')).toBe(true)
    expect(nomeDoBotao(seletor)).toBe(`${ROTULO} Nenhuma condição`)
    expect(seletor.querySelector('svg.lb-token-condition__badge')).toBeNull()

    // Aberto: o "Nenhuma condição" no alto e marcado, uma pastilha por condição de fábrica, sem o "Outro nome" do selo.
    act(() => seletor.click())
    const aberto = painel()
    if (aberto === null) throw new Error('o painel não abriu')
    const deFabrica = catalogoDoSeletor([]).opcoes
    const nomes = Array.from(aberto.querySelectorAll('[role="option"] .lb-cs-sel__nome-texto')).map((nome) => nome.textContent)
    expect(nomes[0]).toBe('Nenhuma condição')
    expect(nomes).toHaveLength(deFabrica.length + 1)
    expect(nomes).not.toContain('Outro nome (sem regra)')
    expect(linha('Nenhuma condição').hasAttribute('data-escolhida')).toBe(true)
    expect(aberto.querySelectorAll('[role="option"] svg.lb-token-condition__badge')).toHaveLength(deFabrica.length)

    // O clique em Queimando: o mesmo que o <select> gravava (o nome e o prazo dela, em turnos), e o painel fecha.
    const queimando = deFabrica.find((opcao) => opcao.nome === 'Queimando')
    if (queimando === undefined) throw new Error('o Queimando não está no catálogo de fábrica')
    act(() => linha('Queimando').click())
    expect(registro.at(-1)).toEqual({ nome: 'Queimando', turnos: turnosDaCondicao(queimando.condicao.montada.prazo, TURNOS_DA_PECA_MAX) ?? 1 })
    expect(painel()).toBeNull()
    expect(nomeDoBotao(botaoDaCondicao())).toBe(`${ROTULO} Queimando`)
    expect(botaoDaCondicao().querySelector('svg.lb-token-condition__badge')).not.toBeNull()

    // De volta ao "Nenhuma condição": a peça fica sem (o `undefined` que o <select> mandava).
    act(() => botaoDaCondicao().click())
    expect(linha('Queimando').hasAttribute('data-escolhida')).toBe(true)
    act(() => linha('Nenhuma condição').click())
    expect(registro).toHaveLength(2)
    expect(registro.at(-1)).toBeUndefined()
    expect(nomeDoBotao(botaoDaCondicao())).toBe(`${ROTULO} Nenhuma condição`)
  })
})
