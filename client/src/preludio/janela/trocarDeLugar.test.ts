/**
 * O PRELÚDIO MUDA DE LUGAR (da janela própria para o lado do mapa, e de volta) SEM PERDER TEXTO. Quem abre só abre com
 * o que o outro acabou de gravar; e, se as duas telas mudaram o mesmo parágrafo, ficam as duas versões, com aviso. O
 * disco e o fio são de mentira, cada lado é uma cópia da loja, e os dados são inventados (repositório público).
 *
 * @vitest-environment jsdom
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { textoPlano, verbeteNovo } from '../../lib/preparo/enciclopedia'
import type { TextoRico, Verbete } from '../../lib/preparo/tipos'
import type { Canal } from '../../net/visaoDeTeste/canal'

// As duas cópias da loja, numa máquina ocupada, passam dos 5 s de costume.
vi.setConfig({ testTimeout: 60_000 })

const ID = 'vb-sessao-inventada'
const ANTES = 'O cais dorme.'
const MUDOU = { o: 'verbete', id: ID } as const
const disco = vi.hoisted(() => ({ verbetes: new Map<string, string>(), demora: 5 }))
const fio = vi.hoisted(() => ({ daMesa: null as unknown }))
const demorar = () => new Promise<void>((pronto) => setTimeout(pronto, disco.demora))

// O painel existe mesmo com a chave dele desligada: estes casos o esperam no dia em que ela ligar.
vi.mock('../../lib/preparo/preludioAoLado', () => ({ PRELUDIO_AO_LADO: true }))
vi.mock('../../lib/preparo/disco', async (importar) => ({
  ...(await importar<typeof import('../../lib/preparo/disco')>()),
  lerIndiceDoPreparo: async () => ({ estado: 'novo' }),
  listarNoPreparo: async () => [...disco.verbetes.keys()],
  lerVerbete: async (id: string) => {
    // O que se lê é o que o arquivo tinha quando a leitura começou.
    const guardado = disco.verbetes.get(id)
    await demorar()
    return guardado === undefined ? { estado: 'novo' } : { estado: 'ok', valor: JSON.parse(guardado) as Verbete, aviso: null }
  },
  gravarVerbete: async (verbete: Verbete) => {
    const texto = JSON.stringify(verbete)
    await demorar()
    disco.verbetes.set(verbete.id, texto)
  },
  lerTempo: async () => ({ estado: 'novo' }),
}))
vi.mock('../../lib/preparo/ligacoes', () => ({ lerLigacoes: async () => ({ estado: 'novo' }), ligacoesVazias: () => ({ formato: 1, ligacoes: [] }) }))
vi.mock('../midia', () => ({ prepararMidia: async () => null }))
vi.mock('../../net/visaoDeTeste/canal', async (importar) => ({
  ...(await importar<typeof import('../../net/visaoDeTeste/canal')>()),
  abrirCanalDoNavegador: () => fio.daMesa,
}))

const paragrafo = (texto: string) => ({ type: 'paragraph', content: [{ type: 'text', text: texto }] })
const documento = (...linhas: string[]): TextoRico => ({ type: 'doc', content: linhas.map(paragrafo) })
const comLinhas = (sessao: Verbete, ...linhas: string[]): Verbete => ({
  ...sessao,
  formas: sessao.formas.map((forma) => ({ ...forma, secoes: [{ id: 'sc-1', titulo: 'Roteiro', segredo: false, texto: documento(...linhas) }] })),
})
const linhasDe = (sessao: Verbete | undefined): string => textoPlano(sessao?.formas[0]?.secoes[0]?.texto).trim()
const noDisco = (): string => linhasDe(JSON.parse(disco.verbetes.get(ID) ?? '{}') as Verbete)

type Loja = (typeof import('../estado/preludio'))['usePreludio']
const naMemoria = (loja: Loja): string => linhasDe(loja.getState().verbetes.get(ID))
const escrever = (loja: Loja, ...linhas: string[]) => loja.getState().mudarVerbete(ID, (sessao) => comLinhas(sessao, ...linhas))
const andar = async (ms: number) => {
  await vi.advanceTimersByTimeAsync(ms)
  await vi.dynamicImportSettled()
  await vi.advanceTimersByTimeAsync(0)
}

let desligar: () => void = () => undefined

/** A janela principal e a janela própria do Prelúdio, já conversando. */
async function osDoisLados() {
  vi.resetModules()
  const { criarParDeCanais } = await import('../../net/visaoDeTeste/canal')
  const [daMesa, daJanela]: [Canal, Canal] = criarParDeCanais()
  fio.daMesa = daMesa
  const { usePreludio: principal } = await import('../estado/preludio')
  const { useDuasVersoes: avisoDaPrincipal } = await import('../estado/duasVersoes')
  const porta = await import('./portaDaJanela')
  const painel = await import('../aoLado/estado')
  const { mesaDoPreludio, sessaoDaMesa } = await import('./mesaDoPreludio')
  const deps = { abrirNaMesa: () => Promise.resolve({ t: 'abriu' as const }), avisar: vi.fn() }
  porta.registrarDepsDaMesa(deps)
  const mesa = mesaDoPreludio(deps)
  const sessao = sessaoDaMesa(window.sessionStorage)

  vi.resetModules()
  const { usePreludio: janela } = await import('../estado/preludio')
  const { definirAvisoDeMudanca } = await import('./mudancas')
  const { ligarFioDoPreludio } = await import('./fioDaJanela')
  const abrirAJanela = () => {
    const nada = () => undefined
    const ligado = ligarFioDoPreludio({
      sessao,
      canal: daJanela,
      aoEstado: nada,
      aoViva: nada,
      aoAviso: nada,
      aoAbrirVerbete: nada,
      aoAbrirQuadro: nada,
      aoAbrirLugar: nada,
      aoPondo: nada,
      aoNaMesa: nada,
      aoMudar: (mudanca) => void janela.getState().relerDoDisco(mudanca),
      salvarTudo: async () => ((await janela.getState().salvarPendentes()) ? null : 'não gravou'),
    })
    definirAvisoDeMudanca((mudanca) => ligado.avisarMudanca(mudanca))
    desligar = () => ligado.desligar()
  }
  await Promise.all([principal.getState().carregar(), janela.getState().carregar(), andar(500)])
  return { principal, avisoDaPrincipal, janela, porta, painel, mesa, abrirAJanela }
}

beforeEach(() => {
  vi.useFakeTimers()
  disco.demora = 5
  disco.verbetes.clear()
  disco.verbetes.set(ID, JSON.stringify(comLinhas(verbeteNovo('sessao', 'Noite inventada', { campanhas: [] }, () => ID), ANTES)))
})
afterEach(() => {
  desligar()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

it.each([
  ['na hora', 0, 5],
  ['5 ms depois', 5, 5],
  ['200 ms depois, com o disco lento', 200, 300],
  ['com a gravação no meio', 802, 40],
  ['1 s depois', 1000, 40],
  ['na hora, com o disco muito lento', 0, 1000],
] as const)('da janela para o lado do mapa, %s: o painel abre com o que a janela escreveu, e nada some', async (_nome, espera, demora) => {
  const { principal, janela, porta, mesa, abrirAJanela } = await osDoisLados()
  vi.spyOn(window, 'open').mockReturnValue({ closed: false, focus: () => undefined, close: () => undefined } as unknown as Window)
  await mesa.abrir(null)
  abrirAJanela()
  await andar(50)
  disco.demora = demora
  let noPainel = '(ainda na janela)'
  porta.useJanelaDoPreludio.subscribe(({ aberta }) => {
    if (!aberta) noPainel = naMemoria(principal)
  })
  escrever(janela, 'O barqueiro mente.')
  await andar(espera)
  const fim = mesa.fechar()
  await andar(9_000)
  expect(await fim).toBeNull()
  expect(noPainel).toBe('O barqueiro mente.')
  // O editor manda o texto inteiro que ele mostra, já com o que se digitou nele.
  escrever(principal, `${noPainel} E foge.`)
  await andar(9_000)
  expect(noDisco()).toBe('O barqueiro mente. E foge.')
})

it('do lado do mapa para a janela: o que o editor só entrega ao sair da tela já está no disco quando ela abre', async () => {
  const { principal, painel, mesa } = await osDoisLados()
  const aoAbrir: string[] = []
  vi.spyOn(window, 'open').mockImplementation(() => {
    aoAbrir.push(noDisco())
    return { closed: false, focus: () => undefined, close: () => undefined } as unknown as Window
  })
  painel.abrirAoLado()
  painel.definirGravacaoDoPainel(() => principal.getState().salvarPendentes())
  painel.usePainelAoLado.subscribe(({ montado }) => {
    if (!montado) escrever(principal, 'O barqueiro mente.')
  })
  // Os dois passos de quem põe em janela (`abrirOPreludioEmJanela`).
  const abriu = painel.darLugarAJanela().then((saiu) => (saiu ? mesa.abrir(null) : undefined))
  await andar(3_000)
  await abriu
  expect(aoAbrir).toEqual(['O barqueiro mente.'])
})

it('o aviso de mudança que chega no meio da leitura não se perde: a tela acaba com o que está no disco', async () => {
  const { janela } = await osDoisLados()
  disco.demora = 100
  void janela.getState().carregar()
  await andar(50)
  disco.verbetes.set(ID, JSON.stringify(comLinhas(JSON.parse(disco.verbetes.get(ID) ?? '{}') as Verbete, 'O barqueiro mente.')))
  void janela.getState().relerDoDisco(MUDOU)
  await andar(5_000)
  expect(naMemoria(janela)).toBe('O barqueiro mente.')
})

it('as duas telas mudaram o mesmo parágrafo: o disco e as telas ficam com as duas versões, e há aviso', async () => {
  const { principal, avisoDaPrincipal, janela } = await osDoisLados()
  escrever(janela, 'O barqueiro mente.')
  await andar(400)
  escrever(principal, 'O barqueiro foge.')
  await andar(5_000)
  expect(noDisco().split('\n')).toEqual(['O barqueiro mente.', 'O barqueiro foge.'])
  expect(naMemoria(principal).split('\n')).toEqual(['O barqueiro mente.', 'O barqueiro foge.'])
  // Quem gravou por último, e juntou as duas, foi a principal: o aviso é dela.
  expect(avisoDaPrincipal.getState().onde).toBe('Noite inventada')
})
