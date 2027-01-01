/**
 * CONSULTAR O MAPA DO MUNDO DE OUTRA CENA: o que sai da mesa em cada situação. A Ana e o Beto jogam na estalagem e a TV mostra o mundo; há
 * outro mundo, com a chave ligada, em que ninguém esteve. A folha só vai ao Beto depois que a Ana passa pelo mapa de verdade: a TV e a Visão
 * de jogador não contam. O que o mestre esconde depois some da folha dele, e a chave desligada manda o fim na hora. Mutações que deixam
 * vermelho: `quemConsultaOMundo` sem olhar `visitado` ou `consulta`; marcar o mapa pela TV ou pela ponte de teste; `folhaDaJogadora` mandar
 * o título desligado; esperar os 2 s para avisar o fim.
 *
 * QUEM VAI A BORDO: a Ana vê ao lado do navio quem ela tem na tela, no porto e depois no mapa; a TV, e quem não vê ninguém, só veem o navio.
 * Mutação: `veiculoParaEla` sem a memória dela, ou sem as fichas que já estão no mapa do mundo.
 */
import { afterEach, expect, it, vi } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { chaoDoGrupo } from '../regras/mundo/conhecido'
import { deFabrica } from '../regras/mundo/escolhas'
import { folhaDaJogadora } from '../regras/mundo/folha'
import { folhaDoFio, folhaParaOFio } from '../regras/mundo/folhaNoFio'
import { fazerMundo } from '../regras/mundo/mundo'
import type { Mundo } from '../regras/mundo/tipos'
import { useAdventureStore } from '../stores/adventureStore'
import { useMapStore } from '../stores/mapStore'
import { pedidoDaFolha } from '../stores/mundo/pedidoDaFolha'
import { veiculosDeAgora, viajantesDe } from '../stores/mundo/veiculosDaCampanha'
import { useDonosDasFichasStore } from '../stores/donosDasFichasStore'
import type { MundoDaCena, VeiculoNaTela } from '../types/mapa/mundo'
import type { MapData, Token } from '../types/map'
import { createHostSession, type HostResult, type HostWorld } from './hostSession'
import { type CorteDoMundo, ESPERA_DE_QUEM_CONSULTA_MS, criarMundoNaPonte } from './ponte/mundoNaPonte'
import { type MundoConsultaHostMessage, parseMundoConsulta } from './protocoloDoMundo'

const ISCA = 'NAO-PODE-SAIR', CODE = 'ABC234', SEMENTE = 20265, OUTRA_SEMENTE = 31313131
const ficha = (id: string): Token => ({ id, characterId: null, name: id, x: 200, y: 200, size: 1, image: null })
const erguidos = new Map<unknown, Mundo>()
const erguerDireto = ({ semente, escolhas, gestos, nomes, reinos, pecas }: MundoDaCena): Mundo => {
  const pronto = erguidos.get(nomes) ?? fazerMundo({ semente, escolhas, gestos, ajustes: { nomes, reinos, pecas } })
  erguidos.set(nomes, pronto)
  return pronto
}
const CORTE: CorteDoMundo = {
  erguer: async (m) => erguerDireto(m),
  folha: async (m) => { const { conhecido, receita: _receita, ...vai } = pedidoDaFolha(m), feito = erguerDireto(m); return folhaParaOFio(folhaDaJogadora(feito, { ...vai, chao: chaoDoGrupo(feito, { conhecido: conhecido && [...conhecido] }) })) },
}

afterEach(() => {
  vi.useRealTimers()
  useMapStore.setState(useMapStore.getInitialState())
  useAdventureStore.setState(useAdventureStore.getInitialState())
  useDonosDasFichasStore.getState().clear()
})

it('a jogadora vê a bordo quem está na tela dela, no porto e depois no mapa do mundo', () => {
  const arte = 'data:image/webp;base64,AAAA', navio: Token = { ...ficha('navio'), veiculo: { lugares: 6, passageiros: ['ana', 'beto', 'marujo'] } }
  const mundo: MundoDaCena = { semente: SEMENTE, escolhas: deFabrica(), estilo: 'ilustrado', pele: 77, consulta: true, visitado: true, transporte: { ficha: 'navio', modo: 'navio', arte, frente: 90, rumo: 0 } }
  const porto = createEmptyMap('m-porto', 'Porto', 20, 20, 40), serra = createEmptyMap('m-serra', 'Serra', 20, 20, 40), doMundo = { ...createEmptyMap('m-mundo', 'Mapa', 57, 40, 36), mundo }
  const comFichas = (noPorto: readonly Token[], noMundo: readonly Token[]): HostWorld => ({
    open: { sceneId: 's-mundo', name: 'Mapa', map: { ...doMundo, tokens: [...noMundo] } },
    background: [{ sceneId: 's-porto', name: 'Porto', map: { ...porto, tokens: [...noPorto] } }, { sceneId: 's-serra', name: 'Serra', map: { ...serra, tokens: [ficha('caio')] } }],
  })
  const embarcados = comFichas([navio, ficha('ana'), ficha('beto'), ficha('marujo')], []), noMapa = comFichas([navio, ficha('marujo')], [ficha('ana'), ficha('beto'), ficha('guia')])
  let n = 0
  const s = createHostSession({ code: CODE, visionRadius: 700, now: () => 0, randomId: () => `id-${(n += 1)}` }), posse: [string, string][] = []
  for (const nome of ['ana', 'beto', 'caio']) {
    const [{ msg }] = s.handleMessage(`c-${nome}`, { type: 'join', code: CODE, name: nome }, embarcados).outbound
    if (msg.type !== 'welcome') throw new Error('esperava welcome')
    s.assignToken(msg.playerId, nome)
    posse.push([msg.playerId, nome])
  }
  s.handleMessage('c-tv', { type: 'join', code: CODE, name: 'TV', role: 'table', tableKey: s.tableKey() }, embarcados)
  s.setTableScene('s-mundo')
  s.broadcast(embarcados)
  const iniciais = (v: { veiculo?: VeiculoNaTela } | undefined): string | undefined => v?.veiculo && (v.veiculo.aBordo ?? []).map((q) => q.inicial).join('')
  const deLonge = s.quemConsultaOMundo(embarcados).map(({ clientId, mundos }) => [clientId, mundos.map(iniciais)])
  expect(deLonge).toEqual([['c-ana', ['AB']], ['c-beto', ['AB']], ['c-caio', ['']]])
  s.broadcast(noMapa)
  expect(s.quemVeOMundo(noMapa).map((q) => [q.clientId, iniciais(q)])).toEqual([['c-ana', 'AB'], ['c-beto', 'AB'], ['c-tv', '']])
  expect(s.quemConsultaOMundo(noMapa).map(({ mundos }) => mundos.map(iniciais))).toEqual([[], [], ['']])
  // A barra do mestre conta os dois do mesmo jeito, e quem ficou no navio também: o guia que ele pôs no mapa não é de ninguém.
  useDonosDasFichasStore.setState({ posse: Object.fromEntries(posse.map(([quem, dela]) => [quem, [dela]])) })
  useMapStore.setState({ map: { ...noMapa.open.map, tokens: [...noMapa.open.map.tokens, navio] } })
  expect(veiculosDeAgora().map((v) => viajantesDe(v, useMapStore.getState().map).map((t) => t.name))).toEqual([['ana', 'beto']])
})

it('quem está em outra cena só consulta o mapa em que o grupo já esteve, e só com a chave ligada', { timeout: 90_000 }, async () => {
  // O relógio das pontes fica parado: quem dá cada passo é o teste.
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] })
  const cru = fazerMundo({ semente: SEMENTE, escolhas: deFabrica() }), perto = chaoDoGrupo(cru, {}), capital = cru.lugares.find((l) => l.tipo === 'capital')
  if (!capital) throw new Error('este mundo devia ter capital')
  const conhecidos = new Set([...perto.keys()].filter((k) => perto[k]).map((k) => cru.reinos.de[k])), reinoLonge = cru.reinos.lista.find((r) => !conhecidos.has(r.id))
  if (!reinoLonge) throw new Error('falta o reino longe')
  const comum = { escolhas: deFabrica(), estilo: 'ilustrado' as const, pele: 77, consulta: true as const } // as const: o estilo e a chave são literais do tipo
  const mundo: MundoDaCena = { ...comum, semente: SEMENTE, ligas: { titulo: false }, nomes: { titulo: ISCA, [`reino-${reinoLonge.id}`]: ISCA }, notas: { [capital.id]: ISCA }, pinos: { [capital.id]: 'pino-do-lugar' } }
  const doMundo = createEmptyMap('m-mundo', ISCA, 57, 40, 36), estalagem = createEmptyMap('m-estalagem', 'Estalagem', 20, 20, 40)
  useMapStore.setState({ map: { ...doMundo, mundo } })
  const naEstalagem = (...quem: string[]): MapData => ({ ...estalagem, tokens: quem.map(ficha) })
  let fundo = naEstalagem('ana', 'beto')
  const world = (): HostWorld => ({
    open: { sceneId: 's-mundo', name: ISCA, map: useMapStore.getState().map },
    background: [
      { sceneId: 's-estalagem', name: 'Estalagem', map: fundo },
      { sceneId: 's-nunca', name: ISCA, map: { ...createEmptyMap('m-nunca', ISCA, 57, 40, 36), mundo: { ...comum, semente: OUTRA_SEMENTE, nomes: { titulo: ISCA } } } },
    ],
  })
  const visitado = (): boolean => useMapStore.getState().map.mundo?.visitado === true

  const tudo: HostResult['outbound'][number][] = [], guardar = (r: HostResult): void => { tudo.push(...r.outbound) }
  let n = 0
  const s = createHostSession({ code: CODE, visionRadius: 700, now: () => 0, randomId: () => `id-${(n += 1)}` })
  for (const nome of ['ana', 'beto']) {
    const entrou = s.handleMessage(`c-${nome}`, { type: 'join', code: CODE, name: nome }, world()), [{ msg }] = entrou.outbound
    if (msg.type !== 'welcome') throw new Error('esperava welcome')
    guardar(entrou)
    s.assignToken(msg.playerId, nome)
  }
  guardar(s.handleMessage('c-tv', { type: 'join', code: CODE, name: 'TV', role: 'table', tableKey: s.tableKey() }, world()))
  s.setTableScene('s-mundo')
  guardar(s.broadcast(world()))

  const ponte = (deTeste: boolean) => criarMundoNaPonte({ lerSessao: () => s, world, deTeste, reportError: (_, e) => { throw e }, dispatch: async (r) => guardar(r) }, CORTE)
  const doTeste = ponte(true), { passoDoMundo } = ponte(false)
  const mandadasDepois = async (passo: () => Promise<void>): Promise<string[]> => { const de = tudo.length; await passo(); return tudo.slice(de).map(({ clientId, msg }) => `${clientId} ${msg.type}${msg.type === 'mundo.consulta' ? ` ${msg.lugar} ${msg.folha === null ? 'fim' : 'folha'}` : ''}`) }
  const consultas = (): MundoConsultaHostMessage[] => tudo.flatMap(({ msg }) => (msg.type === 'mundo.consulta' ? [msg] : []))

  expect(await mandadasDepois(passoDoMundo)).toEqual(['c-tv mundo.folha'])
  expect(visitado()).toBe(false)

  useMapStore.setState((e) => ({ map: { ...e.map, tokens: [ficha('ana')] } }))
  fundo = naEstalagem('beto')
  guardar(s.broadcast(world()))
  await doTeste.passoDoMundo()
  expect(visitado()).toBe(false)
  expect(await mandadasDepois(passoDoMundo)).toEqual(['c-ana mundo.folha', 'c-beto mundo.consulta m1 folha'])
  expect(visitado()).toBe(true)
  expect(consultas()[0].nome).toBe('')

  // Esconder o que já foi visto: a folha nova chega sem ele, sem passar de uma a cada 2 s.
  const lugares = async (i: number): Promise<string[]> => { const { folha } = consultas()[i]; return folha === null ? [] : (await folhaDoFio(folha)).lugares.map((l) => l.nome) }
  expect(await lugares(0)).toContain(capital.nome)
  useMapStore.getState().mudarMundo((m) => ({ ...m, segredos: { [capital.id]: true } }))
  expect(await mandadasDepois(passoDoMundo)).toEqual(['c-ana mundo.folha', 'c-tv mundo.folha'])
  vi.setSystemTime(Date.now() + ESPERA_DE_QUEM_CONSULTA_MS)
  expect(await mandadasDepois(passoDoMundo)).toEqual(['c-beto mundo.consulta m1 folha'])
  expect(await lugares(1)).not.toContain(capital.nome)

  // A Ana sai do mapa: passa a consultar também. Voltando, o mapa de longe acaba, e o da cena toma o lugar.
  useMapStore.setState((e) => ({ map: { ...e.map, tokens: [] } }))
  fundo = naEstalagem('ana', 'beto')
  guardar(s.broadcast(world()))
  expect(await mandadasDepois(passoDoMundo)).toEqual(['c-ana mundo.consulta m1 folha'])
  useMapStore.setState((e) => ({ map: { ...e.map, tokens: [ficha('ana')] } }))
  fundo = naEstalagem('beto')
  guardar(s.broadcast(world()))
  expect(await mandadasDepois(passoDoMundo)).toEqual(['c-ana mundo.folha', 'c-ana mundo.consulta m1 fim'])

  useMapStore.getState().mudarMundo(({ consulta: _consulta, ...m }) => m)
  expect(await mandadasDepois(passoDoMundo)).toEqual(['c-beto mundo.consulta m1 fim'])
  expect(await mandadasDepois(passoDoMundo)).toEqual([])

  expect(consultas().map((m) => parseMundoConsulta({ ...m }))).toEqual(consultas())
  const folhas = await Promise.all(tudo.flatMap(({ msg }) => ((msg.type === 'mundo.folha' || msg.type === 'mundo.consulta') && msg.folha !== null ? [folhaDoFio(msg.folha)] : [])))
  // As malhas ficam de fora da busca: a posição de uma casa pode ser igual à semente por acaso.
  const escrito = JSON.stringify([tudo, folhas], (_, v: unknown) => (ArrayBuffer.isView(v) ? null : v))
  for (const isca of [ISCA, String(SEMENTE), String(OUTRA_SEMENTE), 'pino-do-lugar', 's-mundo', 's-nunca', 'm-nunca']) expect(escrito).not.toContain(isca)
})
