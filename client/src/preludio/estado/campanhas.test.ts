/**
 * CRIAR E RENOMEAR CAMPANHA, com o Prelúdio aberto nas duas janelas: a campanha nova já revela nas duas, sem fechar e abrir
 * nada, e o nome novo não solta nem o que está ligado a ela nem o que já foi revelado. O disco é de mentira e os dados,
 * inventados (repositório público).
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { avisoDaSegundaCampanha } from '../../lib/preparo/campanhaESistema'
import { campanhaDaMesa } from '../../lib/preparo/preludioDaMesa'
import { alvoDoVerbete, paraDe, revelacoesPorAlvo } from '../../lib/preparo/revelado'
import type { IndiceDoPreparo, Revelado } from '../../lib/preparo/tipos'

// A loja importada duas vezes, uma por janela, numa máquina ocupada: já levou 22 s.
vi.setConfig({ testTimeout: 60_000 })

const disco = vi.hoisted(() => ({ indice: '', revelados: new Map<string, string>() }))
vi.mock('../../lib/preparo/disco', () => ({
  lerIndiceDoPreparo: async () => ({ estado: 'ok', valor: JSON.parse(disco.indice), aviso: null }),
  gravarIndiceDoPreparo: async (indice: IndiceDoPreparo) => void (disco.indice = JSON.stringify(indice)),
  listarNoPreparo: async () => [],
  lerTempo: async () => ({ estado: 'novo' }),
  lerRevelado: async (campanhaId: string) => {
    const guardado = disco.revelados.get(campanhaId)
    return guardado === undefined ? { estado: 'novo' } : { estado: 'ok', valor: JSON.parse(guardado), aviso: null }
  },
  gravarRevelado: async (campanhaId: string, revelado: Revelado) => void disco.revelados.set(campanhaId, JSON.stringify(revelado)),
}))
vi.mock('../../lib/preparo/ligacoes', () => ({ lerLigacoes: async () => ({ estado: 'novo' }), ligacoesVazias: () => ({ formato: 1, ligacoes: [] }) }))
vi.mock('../midia', () => ({ prepararMidia: async () => null }))

async function abrirJanela() {
  vi.resetModules()
  const [{ usePreludio }, { definirAvisoDeMudanca }, acoes] = [await import('./preludio'), await import('../janela/mudancas'), await import('./campanhas')]
  await usePreludio.getState().carregar()
  return { loja: usePreludio, definirAvisoDeMudanca, acoes }
}
type Janela = Awaited<ReturnType<typeof abrirJanela>>

/** O fio entre as janelas: o que uma grava, a outra relê. `assentar` espera o que está a caminho. */
let relendo: Promise<void>[] = []
const ligarAoFio = (de: Janela, para: Janela) => de.definirAvisoDeMudanca((mudanca) => void relendo.push(para.loja.getState().relerDoDisco(mudanca)))
const assentar = async () => {
  while (relendo.length > 0) await Promise.all(relendo.splice(0))
}

const quemLeONome = ({ loja }: Janela, campanhaId: string, verbeteId: string) => paraDe(revelacoesPorAlvo(loja.getState().revelados.get(campanhaId)?.revelado ?? null), alvoDoVerbete(verbeteId))
const nomes = ({ loja }: Janela) => loja.getState().campanhas.map(({ nome }) => nome)

beforeEach(() => {
  relendo = []
  disco.indice = JSON.stringify({ formato: 1, campanhas: [{ id: 'camp-ilha', nome: 'A Ilha', pastaId: 'pasta-ilha' }] })
  disco.revelados.clear()
})
afterEach(() => vi.restoreAllMocks())

it('a campanha criada numa janela já revela nas duas, e renomear guarda o id, a pasta e o revelado', async () => {
  const [livro, janela] = [await abrirJanela(), await abrirJanela()]
  ligarAoFio(livro, janela)
  ligarAoFio(janela, livro)

  const criada = await janela.acoes.criarCampanha('  O   Deserto ')
  if (!criada.ok) throw new Error(criada.motivo)
  await assentar()
  expect([nomes(livro), nomes(janela)]).toEqual([['A Ilha', 'O Deserto'], ['A Ilha', 'O Deserto']])

  // Sem o revelado dela na memória, "Mostrar" saía calado: nada no disco e nada na tela.
  for (const [qual, verbeteId] of [[janela, 'vb-guia'], [livro, 'vb-poco']] as const) {
    await qual.loja.getState().revelar(criada.id, [{ alvo: alvoDoVerbete(verbeteId), para: 'todos' }])
    await assentar()
    expect([quemLeONome(livro, criada.id, verbeteId), quemLeONome(janela, criada.id, verbeteId)]).toEqual(['todos', 'todos'])
  }

  await livro.loja.getState().revelar('camp-ilha', [{ alvo: alvoDoVerbete('vb-farol'), para: ['conta-ana'] }])
  expect(await livro.acoes.renomearCampanha('camp-ilha', 'A Ilha do Farol')).toBeNull()
  await assentar()
  for (const qual of [livro, janela]) {
    expect(qual.loja.getState().campanhas[0]).toEqual({ id: 'camp-ilha', nome: 'A Ilha do Farol', pastaId: 'pasta-ilha' })
    expect(quemLeONome(qual, 'camp-ilha', 'vb-farol')).toEqual(['conta-ana'])
  }

  // Com uma só, todo mapa é dela. A segunda tira isso, e os cartões somem da tela dos jogadores: a página avisa antes de criar.
  const [semPasta, outra] = [{ id: 'camp-ilha', nome: 'A Ilha' }, { id: 'camp-2', nome: 'O Deserto' }]
  expect([campanhaDaMesa(null, null, [semPasta]), campanhaDaMesa(null, null, [semPasta, outra])]).toEqual(['camp-ilha', null])
  expect(avisoDaSegundaCampanha([semPasta])).toMatch(/pasta de A Ilha: sem ela, os cartões somem/)
  expect(avisoDaSegundaCampanha([{ ...semPasta, pastaId: 'pasta-ilha' }])).toMatch(/só os mapas da pasta de A Ilha/)
  expect([avisoDaSegundaCampanha([]), avisoDaSegundaCampanha([semPasta, outra])]).toEqual([null, null])

  // Vazio e repetido (sem olhar caixa nem espaço) não gravam nada, e dizem por quê.
  const antes = disco.indice
  expect(await janela.acoes.criarCampanha('   ')).toEqual({ ok: false, motivo: 'A campanha precisa de um nome.' })
  expect(await janela.acoes.criarCampanha('a ilha  DO farol')).toEqual({ ok: false, motivo: 'Já existe uma campanha com esse nome.' })
  expect(await livro.acoes.renomearCampanha(criada.id, 'A Ilha do Farol')).toBe('Já existe uma campanha com esse nome.')
  expect(await livro.acoes.renomearCampanha(criada.id, '')).toBe('A campanha precisa de um nome.')
  expect(await livro.acoes.renomearCampanha(criada.id, 'o deserto')).toBeNull()
  expect(JSON.parse(disco.indice).campanhas).toEqual(JSON.parse(antes).campanhas.map((uma: { id: string }) => (uma.id === criada.id ? { ...uma, nome: 'o deserto' } : uma)))
})
