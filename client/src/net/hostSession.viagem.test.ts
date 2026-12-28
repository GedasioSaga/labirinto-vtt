import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { vigiarViagens } from '../doApp/vigiaDaViagem'
import { ADVENTURE_VERSION } from '../lib/adventure'
import { createEmptyMap } from '../lib/mapFactory'
import { useAdventureStore } from '../stores/adventureStore'
import { useMapStore } from '../stores/mapStore'
import { mundoComAViagem, useViagemStore } from '../stores/viagemStore'
import type { MapData, Pin, Token } from '../types/map'
import { createHostSession, type HostWorld } from './hostSession'
import { criarBancada, editorSerializado, semAventura } from './visaoDeTeste/visaoDeTeste.fixture'
import { fichaParaTeste } from './visaoDeTeste/visaoDeTeste'

/**
 * A VIAGEM na sessão (27/12/2026): o navio anda no porto e quem está no convés sente. As ISCAS são o nome, o id, a cena e o
 * lugar do navio: nenhuma pode ir na mensagem, e quem está no cais não recebe nem o aviso de parada.
 */

const CODE = 'AB12CD'
const PORTO = 'isca-porto'
const CONVES = 'isca-conves'
const CASA = 50
const PARA_PARAR_MS = 7000

const ficha = (id: string, x: number, y: number, extra: Partial<Token> = {}): Token => ({ id, characterId: null, name: `isca nome de ${id}`, x, y, size: 1, image: null, ...extra })
const pino = (id: string, sceneId: string, pinId: string, extra: Partial<Pin> = {}): Pin => ({ id, x: 1105, y: 1105, kind: 'viagem', description: 'isca da porta', image: null, passagem: 'livre', destino: { sceneId, pinId }, ...extra })

const porto: MapData = {
  ...createEmptyMap('isca-mapa-porto', 'Isca do Porto', 80, 40, CASA),
  tokens: [ficha('isca-navio', 1025, 1025, { size: 6, veiculo: { lugares: 20, entrada: 'isca-porta' } }), ficha('ficha-ana', 3025, 1025)],
  pins: [pino('isca-porta', CONVES, 'isca-saida', { presoA: 'isca-navio' })],
}
const conves: MapData = {
  ...createEmptyMap('isca-mapa-conves', 'Isca do Conves', 30, 20, CASA),
  tokens: [ficha('ficha-bia', 725, 525)],
  pins: [pino('isca-saida', PORTO, 'isca-porta')],
}

/** O navio anda 3 casas para o norte: o rumo, a distância e o lugar novo não podem sair. */
function andar(): void {
  const { map } = useMapStore.getState()
  useMapStore.setState({ map: { ...map, tokens: map.tokens.map((t) => (t.id === 'isca-navio' ? { ...t, y: t.y - 3 * CASA } : t)) } })
}

const mundo = (): HostWorld =>
  mundoComAViagem({ open: { sceneId: PORTO, name: 'Isca do Porto', map: useMapStore.getState().map }, background: [{ sceneId: CONVES, name: 'Isca do Conves', map: conves }] })

let soltar: () => void = () => undefined
beforeEach(() => {
  vi.useFakeTimers({ now: 1_000_000 })
  useMapStore.setState({ map: porto })
  useAdventureStore.setState({ activeSceneId: PORTO, cache: { [CONVES]: { status: 'ok', map: conves, past: [], future: [], camera: null } } })
  soltar = vigiarViagens()
})
afterEach(() => {
  soltar()
  semAventura()
  vi.useRealTimers()
})

it('o navio anda: quem está no convés recebe uma mensagem curta e sem segredo; no cais, nada; a parada sai sozinha, e a volta da queda recebe de novo', () => {
  let n = 0
  const s = createHostSession({ code: CODE, visionRadius: 700, now: () => Date.now(), randomId: () => `id-${(n += 1)}` })
  const entrar = (clientId: string, name: string, tokenId?: string, resume?: string) => {
    const saida = s.handleMessage(clientId, { type: 'join', code: CODE, name, ...(resume === undefined ? {} : { resume }) }, mundo()).outbound
    const bemVindo = saida[0]?.msg
    if (bemVindo?.type !== 'welcome') throw new Error('esperava welcome')
    if (tokenId !== undefined) s.assignToken(bemVindo.playerId, tokenId)
    return { bilhete: bemVindo.resumeToken, saida }
  }
  const viagens = (saida: { clientId: string; msg: { type: string } }[]) => saida.filter((o) => o.msg.type === 'fundo.viagem')

  entrar('c-ana', 'Ana', 'ficha-ana')
  const { bilhete } = entrar('c-bia', 'Bia', 'ficha-bia')
  expect(viagens(s.broadcast(mundo()).outbound), 'antes da primeira andada nada diz que a sala é um veículo').toEqual([])

  andar()
  const andando = viagens(s.broadcast(mundo()).outbound)
  const sente = { type: 'fundo.viagem', viagem: { ritmo: 1, frente: 'direita', fundo: 60, balanco: 30, som: 50 } }
  expect(andando).toEqual([{ clientId: 'c-bia', msg: sente }])
  expect(JSON.stringify(andando[0]?.msg)).not.toMatch(/isca/i)
  expect(JSON.stringify(andando[0]?.msg).length).toBeLessThanOrEqual(200)
  expect(viagens(s.broadcast(mundo()).outbound), 'o que não mudou não repete').toEqual([])

  // A queda no meio da viagem: a conexão nova recebe de novo.
  s.disconnect('c-bia')
  expect(viagens(entrar('c-bia-2', 'Bia', undefined, bilhete).saida)).toEqual([{ clientId: 'c-bia-2', msg: sente }])

  // Ninguém mexe em mapa nenhum: a parada vem do relógio.
  vi.advanceTimersByTime(PARA_PARAR_MS)
  expect(viagens(s.broadcast(mundo()).outbound)).toEqual([{ clientId: 'c-bia-2', msg: { type: 'fundo.viagem' } }])
})

it('na Visão de jogador o navio pilotado no teste anda para quem está no convés, para sozinho, e a mesa de verdade não muda', async () => {
  const pilota = ficha('ficha-ana', 1025, 1025)
  useMapStore.setState({
    map: { ...porto, tokens: porto.tokens.map((t) => (t.id === pilota.id ? pilota : t.veiculo === undefined ? t : { ...t, veiculo: { ...t.veiculo, passageiros: [pilota.id] } })) },
  })
  useAdventureStore.setState({
    adventure: { version: ADVENTURE_VERSION, id: 'av-viagem', name: 'Viagem', startSceneId: PORTO, scenes: [{ id: PORTO, name: 'Porto', file: 'porto/map.json' }, { id: CONVES, name: 'Conves', file: 'conves/map.json' }] },
  })
  const { controlador, jogarCom } = criarBancada()
  try {
    const janela = await jogarCom(pilota.id)
    const mesa = editorSerializado()
    expect(janela.conexao().requestMove(pilota.id, 1025, 1025 - 3 * CASA)).toBe(true)
    await vi.waitFor(() => expect(controlador.estado().fantasma, 'andou só no teste').toMatchObject({ tokenId: pilota.id }))
    // "Ver tela" de quem está lá dentro, na mesma janela: o navio ainda anda.
    controlador.verTela(fichaParaTeste(conves.tokens[0], null))
    await vi.waitFor(() => expect(janela.conexao().getState().ownTokens).toEqual(['ficha-bia']))
    await vi.waitFor(() => expect(janela.conexao().getState().viagem).toEqual({ ritmo: 1, frente: 'direita', fundo: 60, balanco: 30, som: 50 }))
    await vi.advanceTimersByTimeAsync(PARA_PARAR_MS)
    await vi.waitFor(() => expect(janela.conexao().getState().viagem).toBeUndefined())
    expect(editorSerializado()).toBe(mesa)
    expect(useViagemStore.getState().porCena.size, 'quem está no convés da mesa de verdade não sente nada').toBe(0)
  } finally {
    controlador.fechar()
  }
})
