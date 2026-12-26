/**
 * O MAPA DE DENTRO, no sorteio (veículos, V1, 26/12/2026): 200 sequências de andar, atravessar, desfazer, refazer, salvar e
 * reabrir, com gente dentro, por fora e no leme. Depois de CADA gesto: 0 pessoas sem saída (a porta de lá leva para onde o
 * veículo está agora) e 0 pinos longe do veículo (a porta anda com ele, é uma só e está na cena dele).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { MapData, Pin, Token } from '../types/map'

const arquivos = new Map<string, string>()

vi.mock('@tauri-apps/plugin-fs', () => ({
  writeTextFile: vi.fn(async (path: string, data: string) => void arquivos.set(path, data)),
  rename: vi.fn(async (from: string, to: string) => {
    const conteudo = arquivos.get(from)
    if (conteudo === undefined) throw new Error(`arquivo não existe: ${from}`)
    arquivos.set(to, conteudo)
    arquivos.delete(from)
  }),
  mkdir: vi.fn(async () => undefined),
  exists: vi.fn(async (path: string) => arquivos.has(path)),
  readTextFile: vi.fn(async (path: string) => {
    const conteudo = arquivos.get(path)
    if (conteudo === undefined) throw new Error(`arquivo não existe: ${path}`)
    return conteudo
  }),
  readDir: vi.fn(async () => []),
  stat: vi.fn(async () => ({ mtime: null })),
  remove: vi.fn(async () => undefined),
  copyFile: vi.fn(async () => undefined),
}))
vi.mock('@tauri-apps/plugin-dialog', () => ({ save: vi.fn(async () => null), open: vi.fn(async () => null) }))
vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => undefined) }))
vi.mock('@tauri-apps/api/path', () => ({
  appDataDir: vi.fn(async () => 'C:/appdata'),
  join: vi.fn(async (...parts: string[]) => parts.join('/')),
  dirname: vi.fn(async (path: string) => path.slice(0, path.lastIndexOf('/'))),
}))

const { useAdventureStore, hostWorldOf, subscribeToTravelLinks } = await import('./adventureStore')
const { useMapStore } = await import('./mapStore')
const { mesaDaAventura } = await import('./mesaDaAventura')
const { subscribeToDirtyFlag } = await import('./sessionStore')
const { openMapFileFirst } = await import('../lib/mapFileIO')
const { createEmptyMap, buildPin } = await import('../lib/mapFactory')
const { arrivalSpot, resolvePinTravel } = await import('../lib/pinTravel')
const { boardVehicle, leaveVehicle } = await import('../lib/vehicle')
const { hopVehicleSeated } = await import('../lib/vehicleHop')
const { moverPatrulhas } = await import('../lib/patrulhaAndando')
const { comFichasMovidas } = await import('../lib/vida/fichas')

subscribeToDirtyFlag()
subscribeToTravelLinks()

const GRADE = 64
const LADO = 40
const NAVIO = 'navio'
const GENTE = ['bia', 'caio', 'duda', 'tome'] as const

type Sorte = () => number
/** Sorteio com semente (mulberry32): a sequência que falha se repete igual. */
function sorteDe(semente: number): Sorte {
  let a = semente >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const umDe = <T,>(sorte: Sorte, lista: readonly T[]): T => lista[Math.floor(sorte() * lista.length)] as T // a lista nunca vem vazia: o índice cai sempre dentro
const naCasa = (n: number): number => (n + 0.5) * GRADE

const ficha = (id: string, x: number, y: number, extra: Partial<Token> = {}): Token => ({ id, characterId: null, name: id, x, y, size: 1, image: null, ...extra })

interface Lugar {
  sceneId: string
  map: MapData
}
/** Todas as cenas carregadas, a aberta inclusive, como a sala as serve. */
function cenas(): Lugar[] {
  const mundo = hostWorldOf(useAdventureStore.getState(), useMapStore.getState().map)
  return [mundo.open, ...mundo.background].flatMap((c) => (c.sceneId === null ? [] : [{ sceneId: c.sceneId, map: c.map }]))
}
const ondeEsta = (tokenId: string): Lugar => {
  const achada = cenas().find((c) => c.map.tokens.some((t) => t.id === tokenId))
  if (achada === undefined) throw new Error(`${tokenId} sumiu`)
  return achada
}
const fichaDe = (lugar: Lugar, id: string): Token => {
  const achada = lugar.map.tokens.find((t) => t.id === id)
  if (achada === undefined) throw new Error(`${id} não está em ${lugar.sceneId}`)
  return achada
}

interface Montado {
  conves: string
  portaDeDentro: string
  /** Onde a porta nasceu em volta do centro do navio: é o que não pode mudar em gesto nenhum. */
  daPorta: { x: number; y: number }
}

/** Mar (com o navio e a gente), Porto e Ilha, e o convés feito pelo "Criar mapa de dentro". */
function montar(): Montado {
  useAdventureStore.getState().reset()
  const mar = createEmptyMap('map_mar', 'Mar', LADO, LADO, GRADE)
  const navio = ficha(NAVIO, naCasa(20), naCasa(20), { size: 3, veiculo: { lugares: 20 } })
  const gente = GENTE.map((id, i) => ficha(id, naCasa(17 + i * 2), naCasa(23)))
  useMapStore.getState().loadMap({ ...mar, tokens: [navio, ...gente] })
  useAdventureStore.getState().virarAventura(null)
  for (const nome of ['Porto', 'Ilha']) useAdventureStore.getState().createScene(nome, null)
  useAdventureStore.getState().switchScene('map_mar')
  const conves = useAdventureStore.getState().criarMapaDeDentro(NAVIO, 'Convés', null)
  const porta = useMapStore.getState().map.pins.find((p) => p.presoA === NAVIO)
  const portaDeDentro = conves === null ? undefined : cena(conves).map.pins[0]?.id
  if (conves === null || porta === undefined || portaDeDentro === undefined) throw new Error('não criou o convés')
  return { conves, portaDeDentro, daPorta: { x: porta.x - navio.x, y: porta.y - navio.y } }
}

/** Uma mudança de mesa na cena `sceneId`, fora do Ctrl+Z, como a do jogador e a do relógio dos NPCs. */
function mudarNaMesa(sceneId: string, transform: (map: MapData) => MapData): void {
  if (useAdventureStore.getState().activeSceneId === sceneId) useMapStore.getState().applyPlayerChange(transform)
  else useAdventureStore.getState().applyPlayerChangeToBackgroundScene(sceneId, transform)
}

async function salvarEReabrir(): Promise<void> {
  const caminho = await useAdventureStore.getState().flush([])
  useAdventureStore.getState().reset()
  await useAdventureStore.getState().open(await openMapFileFirst(caminho, true))
}

/** Um gesto sorteado. Devolve o nome dele, para a sequência que falhar se contar sozinha. */
async function gesto(sorte: Sorte, conves: string, portaDeDentro: string): Promise<string> {
  const loja = useAdventureStore.getState()
  const mar = ondeEsta(NAVIO)
  const aqui = { x: naCasa(4 + Math.floor(sorte() * 32)), y: naCasa(4 + Math.floor(sorte() * 32)) }
  const n = Math.floor(sorte() * 16)
  if (n <= 1) {
    if (loja.activeSceneId === mar.sceneId) {
      useMapStore.getState().setTokenPosition(NAVIO, aqui.x, aqui.y)
      return 'arrasta o navio'
    }
    mudarNaMesa(mar.sceneId, (map) => moverPatrulhas(map, [{ tokenId: NAVIO, ...aqui }]))
    return 'patrulha longe'
  }
  if (n === 2) {
    mudarNaMesa(mar.sceneId, (map) => moverPatrulhas(map, [{ tokenId: NAVIO, ...aqui }]))
    return 'patrulha'
  }
  if (n === 3) {
    loja.moverFichasDaRotina([{ tokenId: NAVIO, de: mar.sceneId, para: mar.sceneId, ...aqui }])
    return 'rotina'
  }
  if (n === 4) {
    mudarNaMesa(mar.sceneId, (map) => comFichasMovidas(map, [{ tokenId: NAVIO, ...aqui }]))
    return 'vida'
  }
  if (n === 5) {
    mudarNaMesa(mar.sceneId, (map) => hopVehicleSeated(map, NAVIO, aqui.x, aqui.y))
    return 'atalho na cena'
  }
  if (n <= 7) {
    const destino = umDe(sorte, cenas().filter((c) => c.sceneId !== mar.sceneId && c.sceneId !== conves))
    loja.transferToken(NAVIO, mar.sceneId, destino.sceneId, aqui.x, aqui.y)
    return 'atravessa'
  }
  if (n === 8 || n === 14) {
    const quem = umDe(sorte, GENTE)
    const onde = ondeEsta(quem)
    if (onde.sceneId === conves) {
      const saida = resolvePinTravel(pinoDe(onde.map, portaDeDentro), conves, porId())
      if (saida.status !== 'ligado') return `${quem} não acha a saída`
      const casa = arrivalSpot(cena(saida.sceneId).map, saida.partner, 1, quem)
      loja.transferToken(quem, conves, saida.sceneId, casa.x, casa.y)
      return `${quem} sai`
    }
    if (onde.sceneId !== mar.sceneId) return 'nada'
    const casa = arrivalSpot(cena(conves).map, pinoDe(cena(conves).map, portaDeDentro), 1, quem)
    loja.transferToken(quem, onde.sceneId, conves, casa.x, casa.y)
    return `${quem} entra`
  }
  if (n === 9) {
    const quem = umDe(sorte, GENTE)
    if (ondeEsta(quem).sceneId !== mar.sceneId) return 'nada'
    mudarNaMesa(mar.sceneId, (map) => {
      const navio = map.tokens.find((t) => t.id === NAVIO)
      if (navio === undefined) return map
      const subiu = boardVehicle({ ...map, tokens: map.tokens.map((t) => (t.id === quem ? { ...t, x: navio.x, y: navio.y - GRADE * 2 } : t)) }, NAVIO, quem)
      return subiu.ok ? subiu.map : leaveVehicle(map, quem)
    })
    return `${quem} sobe`
  }
  if (n === 10) {
    loja.switchScene(umDe(sorte, cenas()).sceneId)
    return 'troca a cena aberta'
  }
  if (n === 11) {
    // Um passo qualquer no Ctrl+Z da cena aberta: sem ele, desfazer e refazer quase não teriam o que andar.
    useMapStore.getState().addPin(buildPin(`nota-${Math.floor(sorte() * 1e9)}`, { x: naCasa(1), y: naCasa(1) }, 'exclamacao'))
    return 'escreve um pino'
  }
  if (n === 12) {
    useMapStore.getState().undo()
    return 'desfaz'
  }
  if (n === 13) {
    useMapStore.getState().redo()
    return 'refaz'
  }
  if (sorte() < 0.5) return 'nada'
  await salvarEReabrir()
  return 'salva e reabre'
}

const cena = (sceneId: string): Lugar => {
  const achada = cenas().find((c) => c.sceneId === sceneId)
  if (achada === undefined) throw new Error(`cena ${sceneId} sumiu`)
  return achada
}
const porId = () => {
  const todas = cenas()
  return (sceneId: string) => {
    const achada = todas.find((c) => c.sceneId === sceneId)
    return achada === undefined ? null : { name: sceneId, map: achada.map }
  }
}
const pinoDe = (map: MapData, id: string): Pin => {
  const pino = map.pins.find((p) => p.id === id)
  if (pino === undefined) throw new Error(`o pino ${id} sumiu`)
  return pino
}

interface Falhas {
  semSaida: string[]
  pinoLonge: string[]
  largados: string[]
}

/** Confere a mesa depois do gesto: quem está dentro acha a saída, a porta está no navio e quem ia a bordo está na cena dele. */
function conferir(falhas: Falhas, rotulo: string, { conves, portaDeDentro, daPorta }: Montado): void {
  const navio = ondeEsta(NAVIO)
  const daqui = fichaDe(navio, NAVIO)
  const dentro = cena(conves).map
  const saida = resolvePinTravel(pinoDe(dentro, portaDeDentro), conves, porId())
  const presos = GENTE.filter((id) => dentro.tokens.some((t) => t.id === id))
  if (saida.status !== 'ligado' || saida.sceneId !== navio.sceneId) falhas.semSaida.push(...presos.map((id) => `${rotulo}: ${id} (${saida.status})`))
  const portas = cenas().flatMap((c) => c.map.pins.filter((p) => p.presoA === NAVIO).map((p) => ({ ...p, sceneId: c.sceneId })))
  const boa = portas.length === 1 && portas[0]?.sceneId === navio.sceneId && Math.abs(portas[0].x - daqui.x - daPorta.x) < 0.01 && Math.abs(portas[0].y - daqui.y - daPorta.y) < 0.01
  if (!boa) falhas.pinoLonge.push(rotulo)
  for (const id of daqui.veiculo?.passageiros ?? []) {
    const passageiro = navio.map.tokens.find((t) => t.id === id)
    if (passageiro === undefined || Math.hypot(passageiro.x - daqui.x, passageiro.y - daqui.y) > GRADE * 6) falhas.largados.push(`${rotulo}: ${id}`)
  }
}

beforeEach(() => {
  arquivos.clear()
  useAdventureStore.getState().reset()
})

describe('o mapa de dentro do veículo', () => {
  it('200 sequências sorteadas: ninguém fica sem saída e a porta nunca se afasta do veículo', async () => {
    const falhas: Falhas = { semSaida: [], pinoLonge: [], largados: [] }
    const feitos = new Map<string, number>()
    for (let semente = 1; semente <= 200; semente++) {
      const sorte = sorteDe(semente)
      const montado = montar()
      const historia: string[] = []
      for (let passo = 0; passo < 24; passo++) {
        const nome = await gesto(sorte, montado.conves, montado.portaDeDentro)
        historia.push(nome)
        const tipo = nome.replace(/^(bia|caio|duda|tome) /, 'gente ')
        feitos.set(tipo, (feitos.get(tipo) ?? 0) + 1)
        conferir(falhas, `semente ${semente}, ${historia.slice(-3).join(' > ')}`, montado)
      }
    }
    const conta = `sem saída ${falhas.semSaida.length}, pinos longe ${falhas.pinoLonge.length}, largados ${falhas.largados.length}`
    expect(conta, [...falhas.semSaida, ...falhas.pinoLonge, ...falhas.largados].slice(0, 6).join('\n')).toBe('sem saída 0, pinos longe 0, largados 0')
    // O sorteio passou por tudo: um gesto que nunca saiu não prova nada.
    for (const nome of ['atravessa', 'desfaz', 'refaz', 'salva e reabre', 'gente entra', 'gente sai', 'gente sobe', 'patrulha', 'rotina', 'vida']) expect(feitos.get(nome) ?? 0, nome).toBeGreaterThan(50)
  }, 240_000)

  it('guardar a ficha do veículo e desfazer a invocação: quem está dentro sai para o lado, a porta vai com ele e volta com ele', () => {
    for (const deFundo of [false, true]) {
      const montado = montar()
      const { conves, portaDeDentro } = montado
      const mar = ondeEsta(NAVIO).sceneId
      const loja = () => useAdventureStore.getState()
      useMapStore.setState({ map: { ...useMapStore.getState().map, tokens: useMapStore.getState().map.tokens.map((t) => (t.id === 'bia' ? { ...t, playerCharacter: true } : t)) } })
      expect(loja().transferToken('bia', mar, conves, naCasa(5), naCasa(5))).toBe(true)
      expect(loja().transferToken('tome', mar, conves, naCasa(7), naCasa(5))).toBe(true)
      if (deFundo) loja().switchScene(cenas().map((c) => c.sceneId).find((id) => id !== mar && id !== conves) ?? conves)
      // O caminho dos dois: a batalha tira o invocado e o põe de volta no Desfazer; o "Guardar ficha" chama as mesmas duas ações.
      const { tirarInvocado, criarInvocado } = mesaDaAventura
      if (tirarInvocado === undefined || criarInvocado === undefined) throw new Error('a mesa da aventura invoca')
      const tirado = tirarInvocado(mar, 'ninguém', NAVIO)
      const la = cena(mar).map
      expect(la.tokens.some((t) => t.id === NAVIO)).toBe(false)
      expect(la.pins, 'nenhuma porta solta').toEqual([])
      expect(ondeEsta('bia').sceneId, 'a jogadora não fica presa lá dentro').toBe(mar)
      expect(ondeEsta('tome').sceneId, 'a tripulação fica, e o mestre a acha pela cena').toBe(conves)
      expect(criarInvocado(mar, null, tirado.token)).toBe(true)
      const falhas: Falhas = { semSaida: [], pinoLonge: [], largados: [] }
      conferir(falhas, deFundo ? 'cena de fundo' : 'cena aberta', { ...montado, portaDeDentro })
      expect(falhas, 'de volta, a porta está no navio e a saída de dentro leva a ele').toEqual({ semSaida: [], pinoLonge: [], largados: [] })
    }
  })

  it('duplicar a cena com o navio: a cópia vem sem mapa de dentro e sem a porta solta, e o original segue com a dele', () => {
    const { conves } = montar()
    const mar = ondeEsta(NAVIO).sceneId
    const antes = cena(mar).map.pins
    const id = useAdventureStore.getState().duplicateScene(mar, new Set())
    expect(antes.map((p) => p.presoA), 'a porta do original').toEqual([NAVIO])
    if (id === null) throw new Error('a cena não duplicou')
    expect(cena(id).map.tokens.some((t) => t.veiculo !== undefined), 'o navio veio na cópia').toBe(true)
    expect(cena(id).map.pins).toEqual([])
    expect(cena(mar).map.pins).toEqual(antes)
    expect(cena(conves).map.pins.some((p) => p.destino?.sceneId === id)).toBe(false)
  })
})
