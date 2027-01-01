/**
 * O QUE SAI DA MESA NUM MAPA DO MUNDO. A Ana está na cena do mundo e o Beto, numa estalagem. O mundo leva iscas em tudo o que é só do
 * mestre: o nome do lugar secreto e o do reino longe, a nota, o pino do lugar, um objeto, um texto do desenho, o nome da cena e a
 * semente. Nenhuma mensagem leva isca, nem a de sempre nem a folha. Andar um dia abre a faixa e passa o dia na agenda; o Ctrl+Z fecha a
 * faixa e devolve o dia. A TV da mesa mostra a mesma folha, e a larga quando o mestre a põe em outra cena. Mutações que deixam vermelho:
 * `semOMundo` devolver a cena como veio; `mundoNaPonte.ts` cortar com `tudo`; `quemVeOMundo` sem as telas da mesa.
 */
import { afterEach, expect, it } from 'vitest'
import { buildPin, createEmptyMap } from '../lib/mapFactory'
import { chaoDoGrupo } from '../regras/mundo/conhecido'
import { deFabrica } from '../regras/mundo/escolhas'
import { folhaDaJogadora } from '../regras/mundo/folha'
import { folhaDoFio, folhaParaOFio } from '../regras/mundo/folhaNoFio'
import { fazerMundo } from '../regras/mundo/mundo'
import type { Mundo } from '../regras/mundo/tipos'
import { andarNoMundo, type PlanoDeViagem } from '../regras/mundo/viagem'
import { useAdventureStore } from '../stores/adventureStore'
import { useMapStore } from '../stores/mapStore'
import { pedidoDaFolha } from '../stores/mundo/pedidoDaFolha'
import { useTelaDoMundo } from '../stores/mundo/telaDoMundo'
import { ligarTempoDaViagem } from '../stores/mundo/tempoDaViagem'
import type { MundoDaCena } from '../types/mapa/mundo'
import type { MapData, Token } from '../types/map'
import { createHostSession, type HostResult, type HostWorld } from './hostSession'
import { criarMundoNaPonte } from './ponte/mundoNaPonte'
import { type MundoHostMessage, parseMundoFolha } from './protocoloDoMundo'

const ISCA = 'NAO-PODE-SAIR', CODE = 'ABC234', SEMENTE = 20265
const ficha = (id: string, x: number, y: number): Token => ({ id, characterId: null, name: id, x, y, size: 1, image: null })
const erguerDireto = ({ semente, escolhas, gestos, nomes, reinos, pecas }: MundoDaCena): Mundo => fazerMundo({ semente, escolhas, gestos, ajustes: { nomes, reinos, pecas } })
const quantos = (chao: Uint8Array): number => chao.reduce((a, b) => a + b, 0)

let desligar = (): void => undefined
afterEach(() => {
  desligar()
  useMapStore.setState(useMapStore.getInitialState())
  useAdventureStore.setState(useAdventureStore.getInitialState())
  useTelaDoMundo.setState({ passeio: null })
})

it('a jogadora recebe só o que o grupo conhece, e o dia de viagem abre a faixa e passa na agenda', { timeout: 90_000 }, async () => {
  const cru = fazerMundo({ semente: SEMENTE, escolhas: deFabrica() }), perto = chaoDoGrupo(cru, {}), capital = cru.lugares.find((l) => l.tipo === 'capital')
  if (!capital) throw new Error('este mundo devia ter capital')
  const longeDela = (l: { x: number; y: number }): number => Math.hypot(l.x - capital.x, l.y - capital.y)
  const secreto = cru.lugares.filter((l) => l !== capital && l.tipo !== 'misterio').sort((a, b) => longeDela(a) - longeDela(b))[0], alvo = cru.lugares.filter((l) => longeDela(l) > 420)[0]
  const conhecidos = new Set([...perto.keys()].filter((k) => perto[k]).map((k) => cru.reinos.de[k])), reinoLonge = cru.reinos.lista.find((r) => !conhecidos.has(r.id))
  if (!reinoLonge || longeDela(secreto) > 170) throw new Error('faltam o reino longe e o lugar perto')
  const mundo: MundoDaCena = {
    semente: SEMENTE, escolhas: deFabrica(), estilo: 'ilustrado', pele: 77, ritmo: { cavalo: 300 * cru.km },
    nomes: { [secreto.id]: ISCA, [`reino-${reinoLonge.id}`]: ISCA }, segredos: { [secreto.id]: true }, notas: { [capital.id]: ISCA }, pinos: { [secreto.id]: 'pino-do-lugar' }, sementesDasCidades: { [capital.id]: 41414141 },
    transporte: { ficha: 'barco-do-mestre', modo: 'navio', arte: 'data:image/webp;base64,QkFSQ08=', frente: 90, rumo: 45 },
  }
  const cena: MapData = {
    ...createEmptyMap('m-mundo', 'Mapa do mundo', 57, 40, 36), mundo, tokens: [ficha('ana', 400, 400)], background: { type: 'color', src: '#111111' },
    pins: [{ ...buildPin('pino-do-lugar', { x: 410, y: 410 }, 'viagem'), description: ISCA }], props: [{ id: 'prop-do-mestre', src: '', x: 420, y: 400, width: 40, height: 40, linkedMapPath: ISCA, mobilia: 'barril' }],
  }
  useMapStore.setState({ map: cena })
  desligar = ligarTempoDaViagem(() => undefined)
  let oculto = false
  const world = (): HostWorld => ({
    open: { sceneId: 's-mundo', name: ISCA, map: useMapStore.getState().map },
    background: [{ sceneId: 's-porto', name: ISCA, map: { ...createEmptyMap('m-porto', ISCA, 20, 20, 40), tokens: [{ ...ficha('barco-do-mestre', 200, 200), name: ISCA, hidden: oculto, veiculo: { lugares: 4 } }] } }, { sceneId: 's-estalagem', name: 'Estalagem', map: { ...createEmptyMap('m-estalagem', 'Estalagem', 20, 20, 40), tokens: [ficha('beto', 200, 200)] } }],
  })

  const mandadas: HostResult['outbound'][number][] = [], guardar = (r: HostResult): void => { mandadas.push(...r.outbound) }
  let n = 0
  const s = createHostSession({ code: CODE, visionRadius: 700, now: () => 0, randomId: () => `id-${(n += 1)}` })
  for (const [clientId, nome] of [['c-ana', 'ana'], ['c-beto', 'beto']]) {
    const entrou = s.handleMessage(clientId, { type: 'join', code: CODE, name: nome }, world()), [{ msg }] = entrou.outbound
    if (msg.type !== 'welcome') throw new Error('esperava welcome')
    guardar(entrou)
    s.assignToken(msg.playerId, nome)
  }
  guardar(s.handleMessage('c-tv', { type: 'join', code: CODE, name: 'TV', role: 'table', tableKey: s.tableKey() }, world()))
  s.setTableScene('s-mundo')
  guardar(s.broadcast(world()))

  const naTv: MundoHostMessage[] = [], telasDaTv = () => mandadas.flatMap(({ clientId, msg }) => (clientId === 'c-tv' && msg.type === 'snapshot' ? [msg.place] : []))
  const folhas: { clientId: string; msg: MundoHostMessage }[] = []
  const { passoDoMundo } = criarMundoNaPonte(
    { lerSessao: () => s, world, reportError: (_, e) => { throw e }, dispatch: async (r) => { guardar(r); for (const { clientId, msg } of r.outbound) if (msg.type === 'mundo.folha') { if (clientId === 'c-tv') naTv.push(msg); else folhas.push({ clientId, msg }) } } },
    { erguer: async (m) => erguerDireto(m), folha: async (m) => { const { receita, conhecido, ...vai } = pedidoDaFolha(m), feito = fazerMundo(receita); return folhaParaOFio(folhaDaJogadora(feito, { ...vai, chao: chaoDoGrupo(feito, { conhecido: conhecido && [...conhecido] }) })) } },
  )
  const chegou = async (i: number) => folhaDoFio(folhas[i].msg.folha)

  await passoDoMundo()
  await passoDoMundo()
  expect(folhas.map((f) => f.clientId)).toEqual(['c-ana'])
  expect(folhas[0].msg.grupo).toEqual({ x: capital.x, y: capital.y })
  // A ficha da Ana já está no mapa do mundo: ela vai no barco.
  expect(folhas[0].msg.veiculo).toEqual({ arte: 'data:image/webp;base64,QkFSQ08=', frente: 90, rumo: 45, aBordo: [{ inicial: 'A', cor: '#5a8fd6' }] })

  const plano: PlanoDeViagem = { alvo: { x: alvo.x, y: alvo.y }, caminhos: { cavalo: { pts: new Float32Array([capital.x, capital.y, alvo.x, alvo.y]), km: 1 } }, modo: 'cavalo', feito: 0 }, andada = andarNoMundo(mundo, cru.km, plano, 1)
  if (!andada) throw new Error('o grupo devia andar')
  useTelaDoMundo.setState({ passeio: { pts: andada.pts, modo: 'cavalo', dura: 900 } })
  useMapStore.getState().mudarMundo(() => andada.cena)
  guardar(s.broadcast(world()))
  await passoDoMundo()
  expect(useAdventureStore.getState().adventure?.agenda?.agora.dia).toBe(2)
  expect([folhas.length, folhas[1].msg.andou?.pts, folhas[1].msg.grupo]).toEqual([2, andada.pts, andada.cena.grupo])
  expect(quantos((await chegou(1)).chao)).toBeGreaterThan(quantos((await chegou(0)).chao))

  useMapStore.getState().undo()
  guardar(s.broadcast(world()))
  await passoDoMundo()
  expect(useAdventureStore.getState().adventure?.agenda?.agora.dia).toBe(1)
  expect(folhas[2].msg).toEqual(folhas[0].msg)

  expect(naTv.map((m) => [m.folha, m.grupo, m.andou])).toEqual(folhas.map(({ msg: m }) => [m.folha, m.grupo, m.andou]))
  expect(naTv[0].lugar).toBe(telasDaTv().at(-1))
  s.setTableScene('s-estalagem')
  guardar(s.broadcast(world()))
  await passoDoMundo()
  expect([naTv.length, telasDaTv().at(-1)]).toEqual([3, undefined])

  oculto = true
  await passoDoMundo()
  expect(folhas.map((f) => 'veiculo' in f.msg)).toEqual([true, true, true, false])

  expect(folhas.map((f) => parseMundoFolha({ ...f.msg }))).toEqual(folhas.map((f) => f.msg))
  // As malhas ficam de fora da busca: a posição de uma casa pode ser igual à semente por acaso.
  const tudo = JSON.stringify([mandadas, await Promise.all(folhas.map((_, i) => chegou(i)))], (_, v: unknown) => (ArrayBuffer.isView(v) ? null : v))
  for (const isca of [ISCA, String(SEMENTE), '41414141', 'pino-do-lugar', 'prop-do-mestre', 'barco-do-mestre', `"${secreto.id}"`]) expect(tudo).not.toContain(isca)
  expect(tudo).toContain(capital.nome)
})
