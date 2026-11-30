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
import { catalogoDoSeletor, duracaoDoPrazo, HabilidadeDoEditor } from '../editor/pecas/condicoesNoSeletor'
import { PecasDoSelo, type SeloDaPeca } from './PecasDoSelo'
import { PedidoDaCondicaoNoBloco } from './PilhasEForca'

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

/** Uma tecla no elemento, como o navegador a manda (o React ouve o keydown que sobe). */
function teclar(alvo: Element, tecla: string): void {
  alvo.dispatchEvent(new KeyboardEvent('keydown', { key: tecla, bubbles: true, cancelable: true }))
}

/** O botão do seletor de condição (o que abre o painel). */
function botaoDaCondicao(): HTMLButtonElement {
  const achado = document.body.querySelector<HTMLButtonElement>('button.lb-cs-sel__botao')
  if (achado === null) throw new Error('o seletor de condição não está na tela')
  return achado
}

function painel(): HTMLElement | null {
  return document.body.querySelector<HTMLElement>('[role="dialog"][aria-label="Escolher a condição"]')
}

function buscaDoPainel(): HTMLInputElement {
  const achada = painel()?.querySelector<HTMLInputElement>('input[role="combobox"]')
  if (achada === null || achada === undefined) throw new Error('a busca do painel não está na tela')
  return achada
}

/** As linhas do painel pelo nome visível. */
function nomesNoPainel(): string[] {
  return Array.from(painel()?.querySelectorAll('[role="option"] .lb-cs-sel__nome-texto') ?? []).map((nome) => nome.textContent ?? '')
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

  it('o seletor de condição mostra a pastilha, abre com os grupos, a busca filtra e o Enter grava o mesmo selo do <select>; o Ajustar continua', () => {
    const registro: SeloDaPeca[] = []
    const lugar = document.createElement('div')
    document.body.append(lugar)
    const montada = createRoot(lugar)
    raiz = montada
    act(() => montada.render(<Palco registro={registro} />))

    // Fechado: a pastilha e o nome da escolhida no botão, e o Ajustar embaixo, como antes.
    const seletor = botaoDaCondicao()
    expect(seletor.textContent).toContain('Envenenado')
    expect(seletor.querySelector('svg.lb-token-condition__badge')).not.toBeNull()
    expect(botao('Ajustar só nesta habilidade')).toBeDefined()

    // Aberto: os de fábrica com a pastilha de cada um, a escolhida marcada, o "Outro nome" no pé.
    act(() => seletor.click())
    const aberto = painel()
    if (aberto === null) throw new Error('o painel não abriu')
    expect(seletor.getAttribute('aria-expanded')).toBe('true')
    expect(Array.from(aberto.querySelectorAll('.lb-cs-sel__titulo')).map((titulo) => titulo.textContent)).toEqual(['De fábrica'])
    const deFabrica = catalogoDoSeletor([]).opcoes
    expect(aberto.querySelectorAll('[role="option"] svg.lb-token-condition__badge')).toHaveLength(deFabrica.length)
    expect(aberto.querySelector('[data-escolhida] .lb-cs-sel__nome-texto')?.textContent).toBe('Envenenado')
    expect(nomesNoPainel().at(-1)).toBe('Outro nome (sem regra)')

    // A busca filtra (sem acento nem maiúscula) e a primeira que casa fica ativa.
    act(() => digitar(buscaDoPainel(), 'QUEIMANDO'))
    expect(nomesNoPainel()).toContain('Queimando')
    expect(nomesNoPainel()).not.toContain('Envenenado')
    const ativa = aberto.querySelector('[role="option"][aria-selected="true"] .lb-cs-sel__nome-texto')
    expect(ativa?.textContent).toBe('Queimando')

    // Enter: o selo é o que o <select> gravava (nome, natureza pelo tipo e o prazo dela), e o painel fecha no botão.
    act(() => teclar(buscaDoPainel(), 'Enter'))
    const queimando = deFabrica.find((opcao) => opcao.nome === 'Queimando')
    if (queimando === undefined) throw new Error('o Queimando não está no catálogo de fábrica')
    expect(registro.at(-1)).toEqual({ tipo: 'selo', nome: 'Queimando', natureza: queimando.tipo === 'positiva' ? 'buff' : 'debuff', duracao: duracaoDoPrazo(queimando.condicao.montada.prazo) })
    expect(painel()).toBeNull()
    expect(document.activeElement).toBe(botaoDaCondicao())
    expect(botaoDaCondicao().textContent).toContain('Queimando')
    expect(botao('Ajustar só nesta habilidade')).toBeDefined()
  })

  it('o Esc fecha sem trocar e o "Outro nome" usa o nome que a busca digitou', () => {
    const registro: SeloDaPeca[] = []
    const lugar = document.createElement('div')
    document.body.append(lugar)
    const montada = createRoot(lugar)
    raiz = montada
    act(() => montada.render(<Palco registro={registro} />))

    // Pela seta, o painel abre parado (sem animação depois da tecla); o Esc fecha sem gravar nada.
    act(() => teclar(botaoDaCondicao(), 'ArrowDown'))
    expect(painel()?.getAttribute('data-abertura')).toBe('teclado')
    expect(document.activeElement).toBe(buscaDoPainel())
    act(() => teclar(buscaDoPainel(), 'Escape'))
    expect(painel()).toBeNull()
    expect(registro).toHaveLength(0)
    expect(document.activeElement).toBe(botaoDaCondicao())

    // Um nome que não é de nenhuma: o painel diz que não achou e oferece usá-lo como nome, sem regra.
    act(() => botaoDaCondicao().click())
    act(() => digitar(buscaDoPainel(), 'Selo da Lua'))
    expect(painel()?.querySelector('[role="status"]')?.textContent).toContain('Nenhuma condição com “Selo da Lua”')
    expect(nomesNoPainel()).toEqual(['Usar “Selo da Lua” como nome (sem regra)'])
    act(() => teclar(buscaDoPainel(), 'Enter'))
    expect(registro.at(-1)).toEqual({ tipo: 'selo', nome: 'Selo da Lua', natureza: 'debuff', duracao: 3 })
    expect(botaoDaCondicao().textContent).toContain('Outro nome (sem regra)')
    expect(document.body.querySelector<HTMLInputElement>('input[list="lista-do-teste"]')?.value).toBe('Selo da Lua')
  })
})

/**
 * LC-3c (fila nº 7c (c)): a peça Condição do item (`PedidoDaCondicaoNoBloco` com `noItem`), Envenenado › Ajustar só neste
 * item: o editor que abre salva "só neste item", não "só nesta habilidade" (o rótulo do modo da técnica).
 */
describe('PedidoDaCondicaoNoBloco no item', () => {
  let raiz: Root | null = null

  afterEach(() => {
    act(() => raiz?.unmount())
    raiz = null
    document.body.innerHTML = ''
  })

  it('o "Ajustar só neste item" abre o editor com "Salvar só neste item"', () => {
    const lugar = document.createElement('div')
    document.body.append(lugar)
    const montada = createRoot(lugar)
    raiz = montada
    act(() =>
      montada.render(
        <HabilidadeDoEditor value={{ nome: 'Adaga Venenosa', quemEdita: 'mestre' }}>
          <PedidoDaCondicaoNoBloco condicao={{ nome: 'Envenenado', turnos: 3 }} noItem onChange={() => undefined} />
        </HabilidadeDoEditor>,
      ),
    )
    act(() => botao('Ajustar só neste item').click())
    const rotulos = Array.from(document.body.querySelectorAll('button')).map((um) => um.textContent?.trim() ?? '')
    expect([rotulos.some((rotulo) => rotulo.startsWith('Salvar só neste item')), rotulos.some((rotulo) => rotulo.startsWith('Salvar só nesta habilidade'))]).toEqual([true, false])
  })
})
