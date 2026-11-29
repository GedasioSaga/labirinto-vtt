/**
 * QUEM PÕE, NA TÉCNICA (condições personalizáveis, docs/design/condicoes-personalizaveis/PLANO.md E6): no selo da
 * técnica, Envenenado › Ajustar só nesta habilidade › CD 12 para 15 › Salvar. O efeito guarda só `ajuste.saidas` (com o
 * rótulo = o nome da técnica), a pílula prevista é a mesma que a batalha põe ("Envenenado (Punho Tóxico)", cortada no
 * teto do nome do selo), e "Voltar à original" tira o ajuste.
 */
import { act, useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { jimboy, sistema } from '../../../lib/batalha/fichasDaFatiaB.testkit'
import { pedidoComACondicao } from '../../../lib/condicoes/seloResultante'
import { nomeDaVariacao } from '../../../lib/condicoes/variacao'
import { HabilidadeDoEditor } from '../editor/pecas/condicoesNoSeletor'
import { PecasDoSelo, type SeloDaPeca } from './PecasDoSelo'

const ROTULO = 'Punho Tóxico'
const ENVENENADO: SeloDaPeca = { tipo: 'selo', nome: 'Envenenado', natureza: 'debuff', duracao: 3 }

beforeAll(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  // O jsdom não tem o modal do <dialog>: o editor só precisa que abrir e fechar não quebrem.
  if (typeof HTMLDialogElement.prototype.showModal !== 'function') {
    Reflect.set(HTMLDialogElement.prototype, 'showModal', function (this: HTMLDialogElement) {
      this.setAttribute('open', '')
    })
    Reflect.set(HTMLDialogElement.prototype, 'close', function (this: HTMLDialogElement) {
      this.removeAttribute('open')
    })
  }
})

/** O botão pelo começo do texto (o Salvar do editor traz o atalho depois do rótulo). */
function botao(comeco: string): HTMLButtonElement {
  const achado = Array.from(document.body.querySelectorAll('button')).find((candidato) => candidato.textContent?.trim().startsWith(comeco) === true)
  if (achado === undefined) throw new Error(`botão "${comeco}" não está na tela`)
  return achado
}

/** Digita no campo controlado como o navegador: o setter nativo e o evento `input` (o que o React ouve no onChange). */
function digitar(campo: HTMLInputElement, valor: string): void {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
  if (setter === undefined) throw new Error('o jsdom não tem o setter do value')
  setter.call(campo, valor)
  campo.dispatchEvent(new Event('input', { bubbles: true }))
}

/** O selo como o bloco dos Efeitos o guarda: cada mudança volta para a tela e fica registrada. */
function Palco({ registro }: { registro: SeloDaPeca[] }) {
  const [selo, setSelo] = useState<SeloDaPeca>(ENVENENADO)
  return (
    <HabilidadeDoEditor value={{ nome: ROTULO, quemEdita: 'mestre' }}>
      <PecasDoSelo
        selo={selo}
        ajuda={false}
        emQuemPode={['alvo']}
        bloqueioEmQuemUsa={null}
        listaId="lista-do-teste"
        ficha={{ personagem: jimboy, sistema }}
        onChange={(novo) => {
          registro.push(novo)
          setSelo(novo)
        }}
      />
    </HabilidadeDoEditor>
  )
}

describe('PecasDoSelo', () => {
  let raiz: Root | null = null

  afterEach(() => {
    act(() => raiz?.unmount())
    raiz = null
    document.body.innerHTML = ''
  })

  it('Envenenado › Ajustar › CD 12 para 15 › Salvar guarda só ajuste.saidas e a pílula da batalha; Voltar à original tira o ajuste', () => {
    const registro: SeloDaPeca[] = []
    const lugar = document.createElement('div')
    document.body.append(lugar)
    const montada = createRoot(lugar)
    raiz = montada
    act(() => montada.render(<Palco registro={registro} />))

    act(() => botao('Ajustar só nesta habilidade').click())
    expect(document.body.querySelector('h2')?.textContent).toBe(`Envenenado (${ROTULO})`)

    const cd = Array.from(document.body.querySelectorAll<HTMLInputElement>('input[aria-label="CD"]')).find((campo) => campo.value === '12')
    if (cd === undefined) throw new Error('o CD 12 da saída do Envenenado não está no editor')
    act(() => digitar(cd, '15'))
    act(() => botao('Salvar só nesta habilidade').click())

    const ajustado = registro.at(-1)
    if (ajustado?.ajuste === undefined) throw new Error(`esperava o selo com ajuste, veio ${JSON.stringify(ajustado)}`)
    // Só a seção mexida; a natureza sai (o que a condição faz mora nela, o leitor recusa as duas juntas).
    expect(Object.keys(ajustado).sort()).toEqual(['ajuste', 'duracao', 'nome', 'tipo'])
    expect(Object.keys(ajustado.ajuste).sort()).toEqual(['rotulo', 'saidas'])
    expect(ajustado.ajuste.rotulo).toBe(ROTULO)
    expect(ajustado.ajuste.saidas).toEqual([expect.objectContaining({ tipo: 'teste', cd: 15 })])
    expect(ajustado.nome).toBe('Envenenado')

    // A pílula prevista é a que a batalha põe (o mesmo pedidoComACondicao da store), e o nome inteiro fica no title.
    const naBatalha = pedidoComACondicao({ nome: ajustado.nome, turnos: 3, ajuste: ajustado.ajuste }, [], null).nome
    const pilula = document.body.querySelector('[data-pilula-prevista]')
    expect(pilula?.textContent).toBe(`Na carta: ${naBatalha}`)
    expect(naBatalha.startsWith('Envenenado (Punho T')).toBe(true)
    expect(pilula?.getAttribute('title')).toBe(nomeDaVariacao('Envenenado', ROTULO))

    act(() => botao('Voltar à original').click())
    const original = registro.at(-1)
    expect(original?.ajuste).toBeUndefined()
    expect(original).toEqual(ENVENENADO)
    expect(document.body.querySelector('[data-pilula-prevista]')).toBeNull()
  })
})
