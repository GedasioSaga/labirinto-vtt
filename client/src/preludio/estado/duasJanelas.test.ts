/**
 * DUAS JANELAS, O MESMO VERBETE: a do Prelúdio e o Livro do mestre mudam a
 * sessão ao mesmo tempo. Cada uma guardava o verbete inteiro e gravava o seu por
 * cima: mudar o nome de uma caixa e marcar "Foi por aqui" no Livro logo depois
 * apagava o nome. O disco é de mentira, as janelas são duas cópias da loja, e os
 * dados, inventados (repositório público).
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { verbeteNovo } from '../../lib/preparo/enciclopedia'
import { alternarPasso, comCaixaMudada, comFluxo, comSeta, fluxoDaSessao, semCaixa } from '../../lib/preparo/fluxo'
import { juntarVerbetes } from '../../lib/preparo/juntarMudancas'
import { comEvento, tempoVazio } from '../../lib/preparo/sessoes'
import type { CaixaDoFluxo, Evento, Fluxo, Tempo, TextoRico, Verbete } from '../../lib/preparo/tipos'

// A primeira importação da loja, numa máquina ocupada, passa dos 5 s de costume.
vi.setConfig({ testTimeout: 30_000 })

const ID = 'vb-sessao-inventada'
const verbetes = new Map<string, string>()
let tempo: string | null = null
const demora = () => new Promise<void>((pronto) => setTimeout(pronto, 15))

vi.mock('../../lib/preparo/disco', () => ({
  lerIndiceDoPreparo: async () => ({ estado: 'novo' }),
  listarNoPreparo: async () => [...verbetes.keys()],
  lerVerbete: async (id: string) => {
    await demora()
    const guardado = verbetes.get(id)
    return guardado === undefined ? { estado: 'novo' } : { estado: 'ok', valor: JSON.parse(guardado) as Verbete, aviso: null }
  },
  gravarVerbete: async (verbete: Verbete) => {
    const texto = JSON.stringify(verbete)
    await demora()
    verbetes.set(verbete.id, texto)
  },
  apagarVerbeteDoDisco: async (id: string) => void verbetes.delete(id),
  lerTempo: async () => {
    await demora()
    return tempo === null ? { estado: 'novo' } : { estado: 'ok', valor: JSON.parse(tempo) as Tempo, aviso: null }
  },
  gravarTempo: async (novo: Tempo) => {
    const texto = JSON.stringify(novo)
    await demora()
    tempo = texto
  },
}))
vi.mock('../../lib/preparo/ligacoes', () => ({ lerLigacoes: async () => ({ estado: 'novo' }), ligacoesVazias: () => ({ formato: 1, ligacoes: [] }) }))
vi.mock('../midia', () => ({ prepararMidia: async () => null }))

const caixa = (id: string, x = 0): CaixaDoFluxo => ({ id, tipo: 'cena', texto: id, x, y: 0 })
const NOITE: Fluxo = { caixas: [caixa('cais'), caixa('barco', 300)], setas: [{ id: 'st-1', de: 'cais', para: 'barco', rotulo: '' }], caminho: ['cais'] }
const evento = (id: string): Evento => ({ id, titulo: id, resumo: '', verbetes: [], eraId: null, faixaId: null, quando: '' }) as unknown as Evento
const sessaoCom = (fluxo: Fluxo): Verbete => comFluxo(verbeteNovo('sessao', 'Noite inventada', { campanhas: [] }, () => ID), fluxo)

type Loja = (typeof import('./preludio'))['usePreludio']
/** O Desfazer da folha de cada janela: a memória dele é da janela, como a da loja. */
const folhas = new WeakMap<Loja, typeof import('./fluxo')>()
/** Cada janela tem a memória dela e avisa a outra do que gravou, com o atraso do fio. */
async function duasJanelas(): Promise<[Loja, Loja]> {
  const abrir = async () => {
    vi.resetModules()
    const [{ usePreludio }, { definirAvisoDeMudanca }] = [await import('./preludio'), await import('../janela/mudancas')]
    folhas.set(usePreludio, await import('./fluxo'))
    return { loja: usePreludio, definirAvisoDeMudanca }
  }
  const [uma, outra] = [await abrir(), await abrir()]
  const FIO_MS = 5
  uma.definirAvisoDeMudanca((mudanca) => void setTimeout(() => void outra.loja.getState().relerDoDisco(mudanca), FIO_MS))
  outra.definirAvisoDeMudanca((mudanca) => void setTimeout(() => void uma.loja.getState().relerDoDisco(mudanca), FIO_MS))
  await Promise.all([uma.loja.getState().carregar(), outra.loja.getState().carregar(), vi.advanceTimersByTimeAsync(500)])
  return [uma.loja, outra.loja]
}
const mudarFluxo = (loja: Loja, fazer: (fluxo: Fluxo) => Fluxo) => loja.getState().mudarVerbete(ID, (sessao) => comFluxo(sessao, fazer(fluxoDaSessao(sessao))))
const naMemoria = (loja: Loja): Fluxo => fluxoDaSessao(loja.getState().verbetes.get(ID) ?? sessaoCom({ caixas: [], setas: [], caminho: [] }))

beforeEach(() => {
  vi.useFakeTimers()
  verbetes.clear()
  tempo = null
  // O que o navegador dá às duas janelas: uma tarefa por vez para cada nome.
  const filas = new Map<string, Promise<unknown>>()
  vi.stubGlobal('navigator', {
    locks: {
      request: (nome: string, tarefa: () => Promise<unknown>) => {
        const minha = (filas.get(nome) ?? Promise.resolve()).then(tarefa, tarefa)
        filas.set(nome, minha)
        return minha
      },
    },
  })
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it.each([
  ['a janela, e o Livro 38 ms depois', 'janela', 38],
  ['a janela, e o Livro 555 ms depois', 'janela', 555],
  ['a janela, e o Livro com a gravação no meio', 'janela', 812],
  ['o Livro, e a janela 38 ms depois', 'livro', 38],
  ['o Livro, e a janela 555 ms depois', 'livro', 555],
  ['o Livro, e a janela com a gravação no meio', 'livro', 812],
] as const)('duas janelas na mesma sessão não perdem edição: primeiro %s', async (_nome, primeiro, espera) => {
  verbetes.set(ID, JSON.stringify(sessaoCom(NOITE)))
  const [janela, livro] = await duasJanelas()
  const escrever = () => {
    mudarFluxo(janela, (fluxo) => comCaixaMudada(fluxo, 'barco', { texto: 'O barco afunda' }))
    janela.getState().mudarVerbete(ID, (sessao) => ({ ...sessao, titulo: 'Noite longa' }))
  }
  const marcar = () => mudarFluxo(livro, (fluxo) => alternarPasso(fluxo, 'barco'))
  const [um, dois] = primeiro === 'janela' ? [escrever, marcar] : [marcar, escrever]
  um()
  await vi.advanceTimersByTimeAsync(espera)
  dois()
  await vi.advanceTimersByTimeAsync(5_000)
  const certo: Fluxo = { ...NOITE, caixas: [caixa('cais'), { ...caixa('barco', 300), texto: 'O barco afunda' }], caminho: ['cais', 'barco'] }
  const gravado = JSON.parse(verbetes.get(ID) ?? '{}') as Verbete
  expect(fluxoDaSessao(gravado)).toEqual(certo)
  expect(gravado.titulo).toBe('Noite longa')
  // E as duas telas mostram o que está no disco, sem precisar reabrir.
  expect(naMemoria(janela)).toEqual(certo)
  expect(naMemoria(livro)).toEqual(certo)
})

it('marcar "Foi por aqui" no Livro não apaga o Desfazer da folha: a caixa volta, e a marca fica', async () => {
  verbetes.set(ID, JSON.stringify(sessaoCom({ ...NOITE, caminho: [] })))
  const [janela, livro] = await duasJanelas()
  const folha = folhas.get(janela)
  if (folha === undefined) throw new Error('a janela não abriu')
  folha.mudarFluxo(ID, (fluxo) => comCaixaMudada(fluxo, 'cais', { texto: 'O cais velho' }))
  folha.mudarFluxo(ID, (fluxo) => semCaixa(fluxo, 'barco'))
  await vi.advanceTimersByTimeAsync(2_000)
  mudarFluxo(livro, (fluxo) => alternarPasso(fluxo, 'cais'))
  await vi.advanceTimersByTimeAsync(2_000)
  expect(naMemoria(janela).caminho).toEqual(['cais'])
  const passos: Fluxo[] = []
  for (const para of ['antes', 'antes', 'depois', 'depois'] as const) {
    expect(folha.andarNoHistorico(ID, para)).toBe(true)
    passos.push(naMemoria(janela))
  }
  const comMarca = (fluxo: Fluxo): Fluxo => ({ ...fluxo, caminho: ['cais'] })
  const renomeada = comCaixaMudada(NOITE, 'cais', { texto: 'O cais velho' })
  expect(passos).toEqual([renomeada, NOITE, renomeada, semCaixa(renomeada, 'barco')].map(comMarca))
  expect(folha.andarNoHistorico(ID, 'depois')).toBe(false)
  await vi.advanceTimersByTimeAsync(2_000)
  expect(naMemoria(livro)).toEqual(comMarca(semCaixa(renomeada, 'barco')))
})

it('apagado de vez numa janela some na outra, e mexer no resto não o traz de volta', async () => {
  const lino: Verbete = { ...verbeteNovo('personagem', 'Lino inventado', { campanhas: [] }, () => 'vb-lino'), lixeira: '2026-12-25T12:00:00.000Z' }
  verbetes.set(ID, JSON.stringify(sessaoCom(NOITE)))
  verbetes.set('vb-lino', JSON.stringify(lino))
  const [janela, livro] = await duasJanelas()
  // Os módulos de agora são os da última janela aberta, a do Livro.
  const { apagarDeVez } = await import('../enciclopedia/lixeiraDoPreludio')
  const [motivo] = await Promise.all([apagarDeVez('vb-lino'), vi.advanceTimersByTimeAsync(2_000)])
  expect(motivo).toBeNull()
  for (const loja of [janela, livro]) expect([...loja.getState().verbetes.keys()]).toEqual([ID])
  janela.getState().mudarVerbete('vb-lino', (verbete) => ({ ...verbete, titulo: 'Lino de novo' }))
  await vi.advanceTimersByTimeAsync(2_000)
  expect([...verbetes.keys()]).toEqual([ID])
})

it('a linha do tempo também: o evento de uma janela não apaga o da outra', async () => {
  tempo = JSON.stringify(comEvento(tempoVazio(), evento('ev-antigo')))
  const [janela, livro] = await duasJanelas()
  void janela.getState().registrarEvento(evento('ev-da-janela'))
  void livro.getState().registrarEvento(evento('ev-do-livro'))
  void livro.getState().tirarEvento('ev-antigo')
  await vi.advanceTimersByTimeAsync(2_000)
  const ids = (qual: Tempo | null | undefined) => (qual?.eventos ?? []).map(({ id }) => id).sort()
  expect(ids(JSON.parse(tempo) as Tempo)).toEqual(['ev-da-janela', 'ev-do-livro'])
  for (const loja of [janela, livro]) expect(ids(loja.getState().tempo.tempo)).toEqual(['ev-da-janela', 'ev-do-livro'])
})

it('juntar fica com o que cada uma pôs, tira o que cada uma tirou e não deixa seta solta', () => {
  const texto = (...linhas: string[]) => ({ type: 'doc', content: linhas.map((linha) => ({ type: 'paragraph', content: [{ type: 'text', text: linha }] })) }) as unknown as TextoRico
  const comTexto = (sessao: Verbete, ...linhas: string[]): Verbete => ({ ...sessao, formas: sessao.formas.map((forma) => ({ ...forma, secoes: [{ id: 'sc-1', titulo: 'Roteiro', segredo: false, texto: texto(...linhas) }] })) })
  const base = comTexto(sessaoCom({ ...NOITE, caixas: [...NOITE.caixas, caixa('farol', 600)] }), 'Começo', 'Meio', 'Fim')
  const mudar = (sessao: Verbete, fazer: (fluxo: Fluxo) => Fluxo) => comFluxo(sessao, fazer(fluxoDaSessao(sessao)))
  const minha = comTexto(mudar(base, (fluxo) => semCaixa(fluxo, 'barco')), 'Começo novo', 'Meio', 'Fim')
  const dela = comTexto(mudar(base, (fluxo) => comSeta(alternarPasso({ ...fluxo, caixas: [...fluxo.caixas, caixa('gruta', 900)] }, 'barco'), 'barco', 'gruta')), 'Começo', 'Meio', 'Fim', 'Depois do fim')
  const junto = juntarVerbetes(base, minha, dela)
  expect(fluxoDaSessao(junto)).toEqual({ caixas: [caixa('cais'), caixa('farol', 600), caixa('gruta', 900)], setas: [], caminho: ['cais'] })
  expect(junto.formas[0]?.secoes[0]?.texto).toEqual(texto('Começo novo', 'Meio', 'Fim', 'Depois do fim'))
  // Sem mudança de um lado, volta o próprio objeto do outro: a tela não redesenha e o desfazer continua valendo.
  expect(juntarVerbetes(base, minha, structuredClone(base))).toBe(minha)
  expect(juntarVerbetes(base, base, dela)).toBe(dela)
})
