/**
 * O PRELÚDIO MUDA DE CASA SEM MUDAR DE LUGAR: "Pôr em janela" abre a janela onde o painel ao lado do mapa estava, e
 * "Trazer para cá" (ou o X da janela) abre o painel onde a janela estava. Um caso por lugar, nos dois sentidos, pelos
 * botões de verdade. Com um rascunho por salvar, a troca espera. As duas telas são cópias da loja no mesmo processo; as
 * páginas, o disco e o fio são de mentira, e os dados são inventados (repositório público).
 *
 * @vitest-environment jsdom
 */
import { createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import type { Lugar } from '../estado/preludio'

// Duas cópias do Prelúdio inteiro, numa máquina ocupada, passam dos 5 s de costume.
vi.setConfig({ testTimeout: 60_000, hookTimeout: 120_000 })

// As páginas não entram: o que se confere é a que lugar cada tela foi.
vi.mock('../Palco', () => ({ classeDoPalco: () => 'pr-palco', Palco: () => null }))
vi.mock('../Lado', () => ({ Lado: () => null }))
vi.mock('../editor/sobDemanda', () => ({ precarregarEditor: () => undefined, TextoDoPreludio: () => null, BarraDoTexto: () => null }))
vi.mock('../quadro/sobDemanda', () => ({ precarregarQuadro: () => undefined, QuadroSobDemanda: () => null }))
vi.mock('../midia', () => ({ prepararMidia: async () => null, urlDaMidia: () => null }))

const CAMPANHAS = [
  { id: 'mar', nome: 'Mar inventado', cor: null },
  { id: 'serra', nome: 'Serra inventada', cor: null },
]
vi.mock('../../lib/preparo/disco', async (importar) => {
  const { verbeteNovo } = await import('../../lib/preparo/enciclopedia')
  const verbetes = new Map(([['sessao', 'sessao-1'], ['sessao', 'sessao-2'], ['sessao', 'sessao-3'], ['personagem', 'ana'], ['pagina', 'caderno']] as const).map(([tipo, id]) => [id as string, { ...verbeteNovo(tipo, `Inventado ${id}`, { campanhas: ['mar'] }), id }]))
  const novo = async () => ({ estado: 'novo' })
  return {
    ...(await importar<typeof import('../../lib/preparo/disco')>()),
    lerIndiceDoPreparo: async () => ({ estado: 'ok', valor: { formato: 1, campanhas: CAMPANHAS }, aviso: null }),
    listarNoPreparo: async (onde: string) => (onde === 'verbetes' ? [...verbetes.keys()] : []),
    lerVerbete: async (id: string) => ({ estado: 'ok', valor: verbetes.get(id), aviso: null }),
    lerRevelado: novo,
    lerTempo: novo,
  }
})
vi.mock('../../lib/preparo/ligacoes', async (importar) => ({ ...(await importar<typeof import('../../lib/preparo/ligacoes')>()), lerLigacoes: async () => ({ estado: 'novo' }) }))

/** O canal de mentira, pelo nome, como o `BroadcastChannel`: chega depois, como cópia, e só a quem não mandou. */
const canais = vi.hoisted(() => new Set<{ nome: string; ouvintes: Set<(dado: unknown) => void> }>())
vi.mock('../../net/visaoDeTeste/canal', async (importar) => ({
  ...(await importar<typeof import('../../net/visaoDeTeste/canal')>()),
  abrirCanalDoNavegador: (nome: string) => {
    const eu = { nome, ouvintes: new Set<(dado: unknown) => void>() }
    canais.add(eu)
    return {
      enviar: (dado: unknown) => {
        const copia: unknown = structuredClone(dado)
        queueMicrotask(() => canais.forEach((um) => (um === eu || um.nome !== nome ? undefined : um.ouvintes.forEach((ouvinte) => ouvinte(copia)))))
      },
      ouvir: (ouvinte: (dado: unknown) => void) => {
        eu.ouvintes.add(ouvinte)
        return () => eu.ouvintes.delete(ouvinte)
      },
      fechar: () => canais.delete(eu),
    }
  },
}))

/** Todos os lugares do Prelúdio. Seção nova sem caso aqui não compila: ela também tem de ir e voltar. */
const LUGARES: Readonly<Record<Lugar['secao'], Readonly<Record<string, Lugar>>>> = {
  inicio: { 'o Início': { secao: 'inicio' } },
  sessoes: {
    'a lista de sessões': { secao: 'sessoes', sessaoId: null },
    'uma sessão, sem aba escolhida': { secao: 'sessoes', sessaoId: 'sessao-1' },
    'o Roteiro': { secao: 'sessoes', sessaoId: 'sessao-1', aba: 'roteiro' },
    'o Quadro da sessão': { secao: 'sessoes', sessaoId: 'sessao-1', aba: 'quadro' },
    'o Quadro da sessão, no ponto citado': { secao: 'sessoes', sessaoId: 'sessao-1', aba: 'quadro', alvo: 'shape:farol' },
    'o Fluxo': { secao: 'sessoes', sessaoId: 'sessao-1', aba: 'fluxo' },
  },
  teia: { 'a Teia': { secao: 'teia' } },
  tempo: { 'a Linha do tempo': { secao: 'tempo' } },
  quadros: {
    'a lista de quadros': { secao: 'quadros', quadroId: null },
    'um quadro solto': { secao: 'quadros', quadroId: 'quadro-1' },
    'um quadro solto, no ponto citado': { secao: 'quadros', quadroId: 'quadro-1', alvo: 'shape:farol' },
  },
  enciclopedia: {
    'a Enciclopédia': { secao: 'enciclopedia', tipo: 'todos', verbeteId: null },
    'a lista de um tipo': { secao: 'enciclopedia', tipo: 'lugar', verbeteId: null },
    'um verbete': { secao: 'enciclopedia', tipo: 'personagem', verbeteId: 'ana' },
  },
  escrita: { 'a Escrita': { secao: 'escrita', paginaId: null }, 'uma página da Escrita': { secao: 'escrita', paginaId: 'caderno' } },
  campanhas: { 'Campanhas e sistemas': { secao: 'campanhas' } },
}
const CASOS = Object.values(LUGARES).flatMap((daSecao) => Object.entries(daSecao))
const NOUTRO_LUGAR: Lugar = { secao: 'sessoes', sessaoId: 'sessao-2', aba: 'roteiro' }

type Loja = (typeof import('../estado/preludio'))['usePreludio']
type AnotarRascunho = (typeof import('../estado/rascunhos'))['anotarRascunho']
let naJanela: Loja
let noPainel: Loja
let rascunhoNaJanela: AnotarRascunho
let rascunhoNoPainel: AnotarRascunho
let ladoDoMapa: typeof import('../aoLado/estado')
let porta: typeof import('./portaDaJanela')
let casa: HTMLElement
let editor: Root
let abrirOEditor: () => void
/** A janela aberta agora, e o X dela. */
let popup: { closed: boolean; focus: () => void; close: () => void } | null = null

const ate = (conferir: () => void) => vi.waitFor(conferir, { timeout: 3_000, interval: 10 })
/** Chega ao lugar e fica: nada que venha depois (o aviso de que a janela fechou, a sessão do mapa) o tira de lá. */
const ficaEm = async (loja: Loja, esperado: object) => {
  await ate(() => expect(loja.getState()).toMatchObject(esperado))
  await new Promise((pronto) => setTimeout(pronto, 40))
  expect(loja.getState()).toMatchObject(esperado)
}
const botao = (nome: string) => {
  const achado = [...casa.querySelectorAll('button')].find((um) => um.getAttribute('aria-label') === nome || um.textContent === nome)
  if (achado === undefined) throw new Error(`sem o botão "${nome}"`)
  return achado
}
const abrirOPainel = async () => {
  ladoDoMapa.abrirAoLado()
  await ate(() => expect(botao('Pôr em janela própria').disabled).toBe(false))
}
const porEmJanela = async () => {
  botao('Pôr em janela própria').click()
  await ate(() => expect(naJanela.getState().carga.t).toBe('pronta'))
}
/** A janela está aberta noutro lugar, e o mestre reabre o painel: ele diz que o Prelúdio está lá. */
const comAJanelaAberta = async () => {
  await abrirOPainel()
  noPainel.getState().ir(NOUTRO_LUGAR)
  await porEmJanela()
  await ate(() => expect(naJanela.getState().lugar).toEqual(NOUTRO_LUGAR))
}
const reabrirOPainel = async () => {
  ladoDoMapa.abrirAoLado()
  await ate(() => expect(botao('Trazer para cá')).toBeDefined())
}

beforeAll(async () => {
  naJanela = (await import('../estado/preludio')).usePreludio
  rascunhoNaJanela = (await import('../estado/rascunhos')).anotarRascunho
  const { JanelaDoPreludio } = await import('./JanelaDoPreludio')
  vi.spyOn(window, 'open').mockImplementation((endereco) => {
    const raiz: Root = createRoot(document.body.appendChild(document.createElement('div')))
    const aberta = {
      closed: false,
      focus: () => undefined,
      close: () => {
        aberta.closed = true
        raiz.unmount()
      },
    }
    raiz.render(createElement(JanelaDoPreludio, { sessao: new URL(String(endereco), 'http://mesa/').searchParams.get('sessao') ?? '' }))
    popup = aberta
    return aberta as unknown as Window // de `Window`, a porta só usa estes três
  })

  // A principal por último: o que ela baixa sob demanda (o fio, o conteúdo do painel) vem da cópia dela.
  vi.resetModules()
  noPainel = (await import('../estado/preludio')).usePreludio
  rascunhoNoPainel = (await import('../estado/rascunhos')).anotarRascunho
  ladoDoMapa = await import('../aoLado/estado')
  porta = await import('./portaDaJanela')
  const { PreludioAoLado } = await import('../aoLado/PreludioAoLado')
  const abrirNaMesa = async () => ({ t: 'abriu' as const })
  porta.registrarDepsDaMesa({ abrirNaMesa, avisar: vi.fn() })
  casa = document.body.appendChild(document.createElement('div'))
  abrirOEditor = () => {
    editor = createRoot(casa)
    editor.render(createElement(PreludioAoLado, { aoAbrirNaMesa: abrirNaMesa, livroDaMesaAberto: false, abrirLivroDaMesa: vi.fn(), emBatalha: false }))
  }
  abrirOEditor()
})
beforeEach(() => {
  window.localStorage.clear()
  noPainel.getState().escolherCampanha(null)
})
afterEach(async () => {
  rascunhoNaJanela('teste', null)
  rascunhoNoPainel('teste', null)
  popup?.close()
  popup = null
  await ate(() => expect([porta.janelaDoPreludioAberta(), naJanela.getState().carga.t]).toEqual([false, 'fechada']))
  await ladoDoMapa.darLugarAJanela()
  noPainel.setState({ emJogo: null })
})

it.each(CASOS)('"Pôr em janela" abre a janela no mesmo lugar: %s', async (_nome, lugar) => {
  await abrirOPainel()
  noPainel.getState().ir(NOUTRO_LUGAR)
  noPainel.getState().ir(lugar)
  await porEmJanela()
  await ficaEm(naJanela, { lugar })
  expect(naJanela.getState().lugar).toEqual(lugar)
})

it.each(CASOS)('"Trazer para cá" abre o painel onde a janela estava: %s', async (_nome, lugar) => {
  await comAJanelaAberta()
  await reabrirOPainel()
  naJanela.getState().ir(lugar)
  // "Jogar esta sessão" na janela não pode levar o painel para outro lugar.
  noPainel.setState({ emJogo: 'sessao-3' })
  botao('Trazer para cá').click()
  await ate(() => expect(botao('Pôr em janela própria').disabled).toBe(false))
  await ficaEm(noPainel, { lugar })
  expect(noPainel.getState().lugar).toEqual(lugar)
})

it('o filtro "Campanha" vai e volta com o lugar: a Linha do tempo é a da mesma campanha', async () => {
  await abrirOPainel()
  noPainel.getState().ir({ secao: 'tempo' })
  noPainel.getState().escolherCampanha('mar')
  await porEmJanela()
  await ficaEm(naJanela, { lugar: { secao: 'tempo' }, campanhaId: 'mar' })
  naJanela.getState().escolherCampanha('serra')
  await reabrirOPainel()
  botao('Trazer para cá').click()
  await ficaEm(noPainel, { lugar: { secao: 'tempo' }, campanhaId: 'serra' })
})

it('o que ainda não foi salvo segura a troca de casa, nos dois sentidos, e a de página no painel, com o motivo; salvo, elas andam', async () => {
  const AVISO = 'Há um evento inventado por salvar: salve ou cancele antes.'
  await abrirOPainel()
  noPainel.getState().ir(NOUTRO_LUGAR)
  rascunhoNoPainel('teste', AVISO)
  // O painel fica onde está, com o motivo à vista até o texto ser salvo.
  const segura = async (tentar: () => void) => {
    tentar()
    await ate(() => expect(casa.textContent).toContain(AVISO))
    await ficaEm(noPainel, { lugar: NOUTRO_LUGAR })
    rascunhoNoPainel('teste', null)
    await ate(() => expect(casa.textContent).not.toContain(AVISO))
    rascunhoNoPainel('teste', AVISO)
  }
  await segura(() => botao('Pôr em janela própria').click())
  expect(popup).toBeNull()
  expect(ladoDoMapa.usePainelAoLado.getState()).toMatchObject({ aberto: true, montado: true })
  // Outra página do painel, o link do mapa e a sessão nova do mapa também tirariam o formulário da tela.
  await segura(() => botao('Teia').click())
  await segura(() => botao('Voltar').click())
  await segura(() => ladoDoMapa.abrirAoLado({ foco: { verbeteId: 'ana', aba: null } }))
  ladoDoMapa.fecharAoLado()
  await ate(() => expect(casa.querySelector('[data-aberto]')).toBeNull())
  noPainel.setState({ emJogo: 'sessao-3' })
  await segura(() => ladoDoMapa.abrirAoLado())
  noPainel.setState({ emJogo: null })
  rascunhoNoPainel('teste', null)
  botao('Teia').click()
  await ficaEm(noPainel, { lugar: { secao: 'teia' } })
  noPainel.getState().ir(NOUTRO_LUGAR)
  await porEmJanela()

  await reabrirOPainel()
  rascunhoNaJanela('teste', AVISO)
  botao('Trazer para cá').click()
  await ate(() => expect(casa.textContent).toContain(AVISO))
  expect([popup?.closed, porta.janelaDoPreludioAberta()]).toEqual([false, true])
  rascunhoNaJanela('teste', null)
  botao('Trazer para cá').click()
  await ate(() => expect(porta.janelaDoPreludioAberta()).toBe(false))
  await ficaEm(noPainel, { lugar: NOUTRO_LUGAR })
})

it('sair do editor e voltar deixa o painel onde estava: o último link do mapa não o puxa de novo', async () => {
  ladoDoMapa.abrirAoLado({ foco: { verbeteId: 'ana', aba: null } })
  await ficaEm(noPainel, { lugar: { secao: 'enciclopedia', verbeteId: 'ana' } })
  noPainel.getState().ir({ secao: 'teia' })
  editor.unmount()
  abrirOEditor()
  await ate(() => expect(botao('Pôr em janela própria').disabled).toBe(false))
  await ficaEm(noPainel, { lugar: { secao: 'teia' } })
})

it('fechada no X, a janela também deixa o painel onde ela estava, menos se a sessão do mapa mudou depois', async () => {
  const fecharNoX = async () => {
    popup?.close()
    await ate(() => expect(porta.janelaDoPreludioAberta()).toBe(false))
  }
  // Com o painel à vista, dizendo que o Prelúdio está na janela.
  await comAJanelaAberta()
  await reabrirOPainel()
  naJanela.getState().ir({ secao: 'teia' })
  await fecharNoX()
  await ficaEm(noPainel, { lugar: { secao: 'teia' } })
  // Com o painel fechado: ele abre ali da próxima vez.
  await porEmJanela()
  naJanela.getState().ir({ secao: 'tempo' })
  await fecharNoX()
  await abrirOPainel()
  await ficaEm(noPainel, { lugar: { secao: 'tempo' } })
  // O mapa agora é de outra sessão: vale a regra de sempre, e o painel abre nela.
  await porEmJanela()
  naJanela.getState().ir({ secao: 'teia' })
  await fecharNoX()
  noPainel.setState({ emJogo: 'sessao-3' })
  await abrirOPainel()
  await ficaEm(noPainel, { lugar: { secao: 'sessoes', sessaoId: 'sessao-3' } })
})
