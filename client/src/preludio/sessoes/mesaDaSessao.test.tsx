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
import type { DadosDaSessao, Revelado, Verbete } from '../../lib/preparo/tipos'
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
  await act(async () => usePreludio.getState().revelar('mar', mudancasDeTudo(daLoja('ana'), {}, new Map(), ['conta-ana'])))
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

it('a busca mostra também quem é de fora da campanha quando os dela já enchem a lista, e diz o que não coube', async () => {
  const { verbeteNovo } = await import('../../lib/preparo/enciclopedia')
  const marujo = (qual: number, campanha: string): Verbete => ({ ...verbeteNovo('personagem', `Marujo ${campanha} ${qual}`, { campanhas: [campanha] }), id: `marujo-${campanha}-${qual}` })
  const comMarujos = async (daqui: readonly number[], deFora: number) => {
    // O que o teste de cima ainda não gravou (a sessão em duas campanhas) não volta por cima do disco.
    await usePreludio.getState().salvarPendentes()
    disco.verbetes = new Map([{ ...daLoja('sessao'), campanhas: ['mar'] }, ...daqui.map((qual) => marujo(qual, 'mar')), marujo(deFora, 'serra')].map((um) => [um.id, um]))
    await act(async () => usePreludio.getState().carregar())
  }
  const achados = () => [...document.querySelectorAll('[role="option"]')].map((um) => um.querySelector('span span')?.textContent)
  const procurar = async () => {
    act(() => document.querySelector<HTMLInputElement>('input[aria-label="Pôr um verbete na lista"]')?.focus())
    await escrever('marujo')
  }
  // O jsdom não tem o `scrollIntoView`, que traz à vista o achado marcado.
  Element.prototype.scrollIntoView = () => undefined
  await clicar('Revelar hoje')

  await comMarujos([1, 2, 3, 4, 5, 6, 7, 8, 9], 1)
  await procurar()
  expect(achados()).toEqual([...[1, 2, 3, 4, 5, 6, 7, 8].map((qual) => `Marujo mar ${qual}`), 'Marujo serra 1'])
  expect(document.querySelector('.pr-hoje__achados [role="status"]')?.textContent).toBe('1 de fora de Campanha mar, no fim da lista. Mais 1: escreva mais do nome.')
  // Quem é de fora continua com o botão que resolve.
  await clicar('Marcar e revelar')
  await vi.waitFor(() => expect(elaRecebe()).toContain('Marujo serra 1'))

  await comMarujos([1, 2, 3], 2)
  await procurar()
  expect(achados()).toEqual(['Marujo mar 1', 'Marujo mar 2', 'Marujo mar 3', 'Marujo serra 2'])
  expect(document.querySelector('.pr-hoje__achados [role="status"]')?.textContent).toBe('1 de fora de Campanha mar, no fim da lista.')
})

it('"Ler" abre as partes do cartão no lugar, com o segredo marcado e sem botão; "Mostrar esta parte" leva só o nome e ela; e com mais de três na lista cada um é uma linha, que abre um por vez', async () => {
  const { verbeteNovo } = await import('../../lib/preparo/enciclopedia')
  const secao = (titulo: string, escrito: string, segredo = false) => ({ id: titulo, titulo, segredo, texto: { type: 'doc' as const, content: [{ type: 'paragraph', content: [{ type: 'text', text: escrito }] }] } })
  const farol = verbeteNovo('lugar', 'Farol inventado', { campanhas: ['mar'] })
  const secoes = [secao('Descrição', 'Uma torre torta.'), secao('Eventos', 'A luz apaga.'), secao('Anotações', 'O faroleiro mente.', true)]
  await usePreludio.getState().salvarPendentes()
  disco.verbetes.set('farol', { ...farol, id: 'farol', formas: farol.formas.map((forma) => ({ ...forma, resumo: 'resumo do farol', secoes })) })
  await act(async () => usePreludio.getState().carregar())
  // O jsdom não tem o `scrollIntoView`, que traz à vista a leitura que abriu. No navegador novo ele devolve uma promessa: o
  // efeito que a devolvesse ao React derrubava a tela inteira ao fechar.
  Element.prototype.scrollIntoView = () => Promise.resolve()

  await clicar('Revelar hoje')
  await escolherNoQuadro('farol')
  await clicar('Ler', topo() ?? undefined)
  const partes = () => [...document.querySelectorAll('.pr-ler__parte')]
  const parte = (nome: string) => partes().find((uma) => uma.querySelector('h4')?.textContent === nome)
  expect(partes().map((uma) => uma.querySelector('h4')?.textContent)).toEqual(['Resumo', 'Descrição', 'Eventos', 'Anotações'])
  expect(topo()?.textContent).toMatch(/Uma torre torta\..*A luz apaga\..*O faroleiro mente\./)
  expect(parte('Anotações')?.textContent).toContain('Segredo: só você lê')
  expect(partes().map((uma) => uma.querySelectorAll('button').length)).toEqual([1, 1, 1, 0])
  expect(parte('Descrição')?.textContent).toContain('Vai: nome, Descrição')

  await clicar('Mostrar esta parte', parte('Descrição'))
  await vi.waitFor(() => expect(elaRecebe()).toContain('Uma torre torta.'))
  expect(elaRecebe()).toContain('Farol inventado')
  expect(elaRecebe()).not.toMatch(/resumo do farol|Eventos|A luz apaga|Anotações|O faroleiro mente/)
  // A leitura segue aberta, na parte que acabou de ir.
  expect(document.activeElement).toBe(parte('Descrição'))
  expect(partes().map((uma) => uma.querySelectorAll('button').length)).toEqual([1, 0, 1, 0])
  expect(topo()?.textContent).toMatch(/Revelar o restoVai: resumo, Eventos(?!,)/)

  // Agora só para uma jogadora, com o nome já à vista de todos: o resumo iria junto aos outros, e o botão dele para e diz a
  // saída, que é um botão da tela. A outra parte segue podendo ir só a ela.
  const hoje = (revelarHoje: DadosDaSessao['revelarHoje']) => act(async () => usePreludio.getState().mudarVerbete('sessao', (atual) => ({ ...atual, sessao: { ...dadosDaSessao(atual), revelarHoje } })))
  await hoje([{ verbeteId: 'farol', para: ['conta-ana'] }])
  expect(partes().map((uma) => [...uma.querySelectorAll('button')].map((um) => um.disabled))).toEqual([[true], [], [false], []])
  expect(parte('Resumo')?.textContent).toMatch(/quem já vê este cartão leria isto também\. Use antes "Revelar só a 1 jogador"/)
  expect(botao('Revelar só a 1 jogador', topo() ?? undefined)?.disabled).toBe(false)
  await clicar('Fechar', topo() ?? undefined)
  expect(partes()).toEqual([])
  expect(topo()?.textContent).toContain('Farol inventado')

  // A lista comprida: os quatro nomes à vista, e os botões só no que se abre.
  disco.verbetes.set('caio', { ...daLoja('ana'), id: 'caio', titulo: 'Inventado caio' })
  await act(async () => usePreludio.getState().carregar())
  await hoje(['ana', 'beto', 'farol', 'caio'].map((verbeteId) => ({ verbeteId, para: 'todos' as const })))
  const lista = () => document.querySelector<HTMLElement>('.pr-hoje__lista:not(.pr-hoje__escolhido)') ?? document.body
  const linhas = () => [...lista().querySelectorAll('li')].map((linha) => [linha.querySelector('.pr-hoje__nome')?.textContent, /Mostrar|Marcar|Revelar o resto/.test(linha.textContent ?? '')])
  const abrir = (qual: number) =>
    act(async () => {
      const seta = lista().querySelectorAll<HTMLElement>('.pr-hoje__dobra')[qual]
      seta?.focus()
      seta?.click()
    })
  expect(linhas()).toEqual([['Inventado ana', false], ['Inventado beto', false], ['Farol inventado', false], ['Inventado caio', false]])
  await abrir(0)
  expect(linhas().map(([, aberta]) => aberta)).toEqual([true, false, false, false])
  await abrir(2)
  expect(linhas().map(([, aberta]) => aberta)).toEqual([false, false, true, false])
  // A seta é o mesmo botão, aberta e fechada: o teclado segue de onde estava.
  expect(document.activeElement).toBe(lista().querySelectorAll('.pr-hoje__dobra')[2])
})
