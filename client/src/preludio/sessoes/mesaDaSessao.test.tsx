/**
 * MOSTRAR E ANOTAR, só com cliques e teclas, na faixa da sessão: o painel diz antes o que vai, e nada mais vai. Quem
 * manda é o disco (de mentira): é dele que sai o que a jogadora recebe. Dados inventados.
 *
 * @vitest-environment jsdom
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { montarPacoteDoJogador } from '../../lib/preparo/pacoteDoJogador'
import { mudancasDeTudo } from '../../lib/preparo/mostrarOVerbete'
import { reveladoVazio } from '../../lib/preparo/revelado'
import { dadosDaSessao } from '../../lib/preparo/sessoes'
import type { Revelado, Verbete } from '../../lib/preparo/tipos'
import { usePreludio } from '../estado/preludio'
import { rascunhoAberto, rascunhoSeguraAPagina } from '../estado/rascunhos'
import { useCampanhaDoQuadro } from '../quadro/campanhaDoQuadro'
import { NADA_ESCOLHIDO, useEscolhaNoQuadro } from '../quadro/quadroAtivo'
import { MesaDaSessao } from './MesaDaSessao'
import { OQueAconteceu } from './OQueAconteceu'

vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)

const disco = vi.hoisted(() => ({ verbetes: new Map<string, Verbete>(), revelado: null as Revelado | null }))

vi.mock('../midia', () => ({ prepararMidia: async () => null, urlDaMidia: () => null, useRaizDaMidia: () => null }))
vi.mock('../../lib/preparo/disco', async (importar) => ({
  ...(await importar<typeof import('../../lib/preparo/disco')>()),
  lerIndiceDoPreparo: async () => ({ estado: 'ok', valor: { formato: 1, campanhas: ['mar', 'serra'].map((id) => ({ id, nome: `Campanha ${id}`, cor: null })) }, aviso: null }),
  listarNoPreparo: async (onde: string) => (onde === 'verbetes' ? [...disco.verbetes.keys()] : []),
  lerVerbete: async (id: string) => ({ estado: 'ok', valor: disco.verbetes.get(id), aviso: null }),
  gravarVerbete: async (verbete: Verbete) => void disco.verbetes.set(verbete.id, verbete),
  lerRevelado: async () => (disco.revelado === null ? { estado: 'novo' } : { estado: 'ok', valor: disco.revelado, aviso: null }),
  gravarRevelado: async (_campanhaId: string, revelado: Revelado) => void (disco.revelado = revelado),
  lerTempo: async () => ({ estado: 'novo' }),
}))
vi.mock('../quadro/estadoDosQuadros', async (importar) => {
  const real = await importar<typeof import('../quadro/estadoDosQuadros')>()
  real.useQuadros.setState({ lista: { t: 'pronta', quadros: [{ id: 'quadro', nome: 'Quadro', campanhaId: null, sessaoId: 'sessao', contagem: null, leitura: null, planta: false, aviso: null, lixeira: null }] } })
  return { ...real, lerQuadroAtual: async () => ({ t: 'naoGravado', quadro: { tldraw: null } }) }
})

/** O lugar do quadro, que é de uma campanha só, e a campanha em que nasce o que se cria nele. */
function OQuadro() {
  return (
    <div className="pr-quadro" data-campanha={useCampanhaDoQuadro({ campanhaId: 'serra', sessaoId: 'sessao' })}>
      quadro
    </div>
  )
}

function NaTela() {
  const sessao = usePreludio((estado) => estado.verbetes.get('sessao'))
  return sessao === undefined ? null : (
    <div className="pr-tela">
      <MesaDaSessao sessao={sessao} editavel mencionados={[]} aoAbrirVerbete={() => undefined} />
      <OQuadro />
    </div>
  )
}

let raiz: Root
const painel = () => document.querySelector<HTMLElement>('.pr-mesa-da-sessao__painel')
const topo = () => document.querySelector<HTMLElement>('.pr-hoje__escolhido')
const botao = (nome: string, dentro: ParentNode = document) => [...dentro.querySelectorAll('button')].find((um) => um.textContent?.trim() === nome)
/** `vez` 2 = o segundo clique de um duplo clique, que cai no que estiver naquele lugar. */
const clicar = (nome: string, dentro?: ParentNode, vez = 1) =>
  act(async () => {
    const alvo = botao(nome, dentro)
    if (alvo === undefined) throw new Error(`o botão ${nome} não está na tela`)
    alvo.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: vez }))
  })
const teclar = (key: string) => act(async () => void document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })))
const escrever = (texto: string) =>
  act(async () => {
    const campo = document.activeElement
    if (!(campo instanceof HTMLInputElement)) throw new Error('o cursor não está num campo')
    // O React só vê a mudança pelo setter do próprio campo.
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(campo, texto)
    campo.dispatchEvent(new Event('input', { bubbles: true }))
  })
/** O clique no cartão: o editor conta a escolha, e o apertar acontece dentro do quadro. */
const escolherNoQuadro = (verbeteId: string) =>
  act(async () => {
    document.querySelector('.pr-quadro')?.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    useEscolhaNoQuadro.setState({ escolha: { t: 'cartao', verbeteId } })
  })
/** O que está no disco e vai à jogadora da campanha "mar". */
const elaRecebe = () => JSON.stringify(montarPacoteDoJogador({ campanhaId: 'mar', contaId: null, verbetes: [...disco.verbetes.values()], revelado: disco.revelado ?? reveladoVazio() }))
const campanhaDoQuadro = () => document.querySelector<HTMLElement>('.pr-quadro')?.dataset.campanha
const campanhaDoRevelar = () => document.querySelector<HTMLSelectElement>('.pr-revelar__escolha')
const daLoja = (id: string) => usePreludio.getState().verbetes.get(id) as Verbete // `as`: o beforeEach os pôs na loja
const anotado = () => dadosDaSessao(daLoja('sessao')).aconteceu.map(({ texto }) => texto)

beforeEach(async () => {
  const { verbeteNovo } = await import('../../lib/preparo/enciclopedia')
  const novo = (id: string, tipo: Verbete['tipo'], campanha: string): Verbete => {
    const verbete = { ...verbeteNovo(tipo, `Inventado ${id}`, { campanhas: [campanha] }), id }
    return { ...verbete, formas: verbete.formas.map((forma) => ({ ...forma, resumo: `resumo de ${id}` })) }
  }
  disco.revelado = null
  disco.verbetes = new Map([novo('sessao', 'sessao', 'mar'), novo('ana', 'personagem', 'mar'), novo('beto', 'personagem', 'serra')].map((verbete) => [verbete.id, verbete]))
  await usePreludio.getState().carregar()
  raiz = createRoot(document.body.appendChild(document.createElement('div')))
  await act(async () => raiz.render(<NaTela />))
})
afterEach(() => {
  act(() => raiz.unmount())
  document.body.replaceChildren()
  useEscolhaNoQuadro.setState({ escolha: NADA_ESCOLHIDO })
})

it('o cartão escolhido se mostra só com nome e retrato, trocar de cartão não fecha o painel, a linha diz o que vai a quem ainda não via, o quadro cria na mesma campanha, e o Anotar guarda até a linha pela metade', async () => {
  await clicar('Revelar hoje')
  await escolherNoQuadro('ana')
  expect(topo()?.textContent).toMatch(/Inventado ana.*Mostrar nome e retrato.*Vai: nome \(ainda sem retrato.*Mostrar tudo.*resumo/)
  await clicar('Mostrar nome e retrato', topo() ?? undefined)
  // O segundo clique do duplo clique cai no "Revelar o resto", que apareceu no lugar; e o Enter seguinte não cai nele.
  await clicar('Revelar o resto', topo() ?? undefined, 2)
  expect(document.activeElement?.tagName).toBe('LI')
  await vi.waitFor(() => expect(elaRecebe()).toContain('Inventado ana'))
  expect(elaRecebe()).not.toContain('resumo de ana')

  // Quem é de outra campanha diz por quê, e um clique marca e mostra só o nome.
  await escolherNoQuadro('beto')
  expect(topo()?.textContent).toMatch(/Inventado beto.*Fora de Campanha mar\./)
  await clicar('Marcar e revelar', topo() ?? undefined)
  await vi.waitFor(() => expect(elaRecebe()).toContain('Inventado beto'))
  expect(elaRecebe()).not.toContain('resumo de beto')

  await escolherNoQuadro('ana')
  await clicar('Revelar o resto', topo() ?? undefined)
  await vi.waitFor(() => expect(elaRecebe()).toContain('resumo de ana'))

  await clicar('Anotar')
  await escrever('A ponte caiu')
  await teclar('Enter')
  await escrever('  Beto fug')
  await escolherNoQuadro('beto')
  await teclar('Escape')
  expect(painel()).toBeNull()
  expect(document.activeElement).toBe(botao('Anotar'))
  expect(anotado()).toEqual(['A ponte caiu', 'Beto fug'])

  // Mostrado só a uma jogadora, e agora é para todos: a linha diz o que passa a ir aos outros.
  await act(async () => usePreludio.getState().revelar('mar', mudancasDeTudo(daLoja('ana'), {}, ['conta-ana'])))
  await escolherNoQuadro('ana')
  await clicar('Revelar hoje')
  expect(topo()?.textContent).toMatch(/Eles veem: nome, resumo.*Revelar a todos.*Vai a todos: nome, resumo/)

  // Sessão de duas campanhas: o que se cria no quadro nasce na mesma em que o painel revela, também depois de trocar.
  await act(async () => usePreludio.getState().mudarVerbete('sessao', (atual) => ({ ...atual, campanhas: ['mar', 'serra'] })))
  expect([campanhaDoRevelar()?.value, campanhaDoQuadro()]).toEqual(['mar', 'mar'])
  await act(async () => {
    const seletor = campanhaDoRevelar()
    if (seletor === null) throw new Error('a escolha da campanha não está na tela')
    seletor.value = 'serra'
    seletor.dispatchEvent(new Event('change', { bubbles: true }))
  })
  expect([campanhaDoRevelar()?.value, campanhaDoQuadro()]).toEqual(['serra', 'serra'])

  // Na aba Roteiro a linha pela metade não prende o Prelúdio, só fechar o programa pergunta, e ela entra quando a aba sai.
  const livro = createRoot(document.body.appendChild(document.createElement('div')))
  await act(async () => livro.render(<OQueAconteceu sessao={daLoja('sessao')} editavel focar noLivro />))
  await escrever('A maré subiu')
  expect([rascunhoSeguraAPagina(), rascunhoAberto()]).toEqual([false, expect.stringContaining('ainda não entrou na lista')])
  act(() => livro.unmount())
  expect([rascunhoAberto(), anotado().at(-1)]).toEqual([null, 'A maré subiu'])
})
