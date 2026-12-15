// O MAPA DA MEDIDA DA ROTINA (R0.3 de docs/planos/imersao/ROTINA-ARQUITETURA.md, 14/12/2026).
//
// Uma cena de 8 salas: o pátio grande no meio e 7 salas em volta, cada uma com a porta voltada para ele. A névoa
// por ficha ligada, 6 luzes com o ritmo da 0.6.41, 4 áreas de gente somando 80 (50 no pátio, para a jogadora medida
// ver ao menos 40), 30 fichas com vida (NPC) espalhadas pelas salas e as fichas das 5 jogadoras. Semente nenhuma:
// tudo aqui é fixo. Quem anda (gente, fichas com vida e as jogadoras) é o app e o robô do spec.
import { buildRoomFromDraft } from '../src/lib/drawingFactory'
import { serializeMap } from '../src/lib/mapFile'
import { addDoorOnWall, addRoom, addToken, createEmptyMap } from '../src/lib/mapFactory'
import type { AreaDeGente, Light, LiquidoDaPoca, MapData, Poca, RitmoDaLuz, Token } from '../src/types/map'

export const GRADE_DA_ROTINA = 64
const LARGURA = 52
const ALTURA = 40
/** A porta dupla tem uma casa de vão. */
const VAO_DA_PORTA = 64

/** Uma sala em casas: a caixa de dentro (o robô anda nela com uma casa de folga) e o lado da porta. */
interface SalaDaRotina {
  id: string
  nome: string
  x0: number
  y0: number
  x1: number
  y1: number
  porta: 'cima' | 'baixo' | 'todas'
}

const SALAS: readonly SalaDaRotina[] = [
  { id: 'sala-patio', nome: 'Patio', x0: 14, y0: 12, x1: 38, y1: 28, porta: 'todas' },
  { id: 'sala-1', nome: 'Sala 1', x0: 2, y0: 2, x1: 10, y1: 10, porta: 'baixo' },
  { id: 'sala-2', nome: 'Sala 2', x0: 15, y0: 2, x1: 23, y1: 10, porta: 'baixo' },
  { id: 'sala-3', nome: 'Sala 3', x0: 28, y0: 2, x1: 36, y1: 10, porta: 'baixo' },
  { id: 'sala-4', nome: 'Sala 4', x0: 41, y0: 2, x1: 49, y1: 10, porta: 'baixo' },
  { id: 'sala-5', nome: 'Sala 5', x0: 3, y0: 30, x1: 11, y1: 38, porta: 'cima' },
  { id: 'sala-6', nome: 'Sala 6', x0: 22, y0: 30, x1: 30, y1: 38, porta: 'cima' },
  { id: 'sala-7', nome: 'Sala 7', x0: 41, y0: 30, x1: 49, y1: 38, porta: 'cima' },
]

/** As 4 áreas de gente: 80, o teto da cena; 50 no pátio. */
const AREAS: readonly AreaDeGente[] = [
  { id: 'gente-patio-a', sala: 'sala-patio', quantidade: 25 },
  { id: 'gente-patio-b', sala: 'sala-patio', quantidade: 25 },
  { id: 'gente-sala-1', sala: 'sala-1', quantidade: 15 },
  { id: 'gente-sala-5', sala: 'sala-5', quantidade: 15 },
]

/** As fichas com vida por sala: 9 no pátio e 3 em cada uma das outras 7 = 30. */
const FICHAS_POR_SALA: Readonly<Record<string, number>> = { 'sala-patio': 9, 'sala-1': 3, 'sala-2': 3, 'sala-3': 3, 'sala-4': 3, 'sala-5': 3, 'sala-6': 3, 'sala-7': 3 }

/** 6 luzes com ritmo (os 4 tipos), raio de 4 casas. */
const LUZES: ReadonlyArray<{ sala: string; ritmo: RitmoDaLuz }> = [
  { sala: 'sala-patio', ritmo: { tipo: 'crepita' } },
  { sala: 'sala-patio', ritmo: { tipo: 'pulsa', velocidade: 'lenta' } },
  { sala: 'sala-patio', ritmo: { tipo: 'falha' } },
  { sala: 'sala-1', ritmo: { tipo: 'sirene', juntas: true } },
  { sala: 'sala-3', ritmo: { tipo: 'crepita', velocidade: 'rapida' } },
  { sala: 'sala-6', ritmo: { tipo: 'pulsa' } },
]

/** Uma jogadora da mesa de medida: onde a ficha dela nasce e em que sala o robô a faz andar. */
export interface JogadoraDaRotina {
  clientId: string
  nome: string
  ficha: string
  tokenId: string
  personagemId: string
  sceneId: string
  sala: string
  /** A tela dela é medida (1920x1080, zoom afastado, prints). */
  medida: boolean
  /** Onde a ficha nasce, em casas a partir do centro do pátio (só quem nasce no pátio). Ausente: a 1ª casa livre da sala. */
  noPatio?: { dc: number; dl: number }
  /** A caixa (em casas) onde o robô dela anda. A medida fica perto do centro do pátio: a multidão inteira cabe na tela dela. */
  caixa: { x0: number; y0: number; x1: number; y1: number }
}

export const CENA_A = 'scene_rotina_a'
export const CENA_B = 'scene_rotina_b'
export const AVENTURA_DA_ROTINA = 'Mesa da rotina'
const PASTA = 'C:/appdata/maps/map_rotina'

/** As 5 jogadoras. Com 2 cenas, a Bia (medida) e a Eva vão para a cena B. */
export function jogadorasDaRotina(cenas: 1 | 2): JogadoraDaRotina[] {
  const meio = { col: Math.floor(centroDoPatio().x / GRADE_DA_ROTINA), lin: Math.floor(centroDoPatio().y / GRADE_DA_ROTINA) }
  const pertoDoMeio = { x0: meio.col - 5, y0: meio.lin - 3, x1: meio.col + 5, y1: meio.lin + 3 }
  const base: Array<Omit<JogadoraDaRotina, 'sceneId' | 'ficha' | 'tokenId' | 'personagemId' | 'clientId'> & { cenaB: boolean }> = [
    { nome: 'Ana', sala: 'sala-patio', medida: true, cenaB: false, noPatio: { dc: -4, dl: -1 }, caixa: pertoDoMeio },
    { nome: 'Bia', sala: 'sala-patio', medida: true, cenaB: true, noPatio: { dc: 4, dl: -1 }, caixa: pertoDoMeio },
    { nome: 'Caio', sala: 'sala-patio', medida: false, cenaB: false, noPatio: { dc: 0, dl: 4 }, caixa: caixaDaSala('sala-patio') },
    { nome: 'Duda', sala: 'sala-2', medida: false, cenaB: false, caixa: caixaDaSala('sala-2') },
    { nome: 'Eva', sala: 'sala-6', medida: false, cenaB: true, caixa: caixaDaSala('sala-6') },
  ]
  return base.map(({ cenaB, ...j }) => {
    const chave = j.nome.toLowerCase()
    return { ...j, clientId: `c-${chave}`, ficha: `Ficha ${j.nome}`, tokenId: `tok-${chave}`, personagemId: `p-${chave}`, sceneId: cenas === 2 && cenaB ? CENA_B : CENA_A }
  })
}

const centroDaCasa = (col: number, lin: number): { x: number; y: number } => ({ x: col * GRADE_DA_ROTINA + GRADE_DA_ROTINA / 2, y: lin * GRADE_DA_ROTINA + GRADE_DA_ROTINA / 2 })

export function salaDaRotina(id: string): SalaDaRotina {
  const sala = SALAS.find((s) => s.id === id)
  if (sala === undefined) throw new Error(`sala desconhecida: ${id}`)
  return sala
}

/** As casas livres de uma sala, de cima para baixo, com uma casa de folga das paredes e passo `passo`. */
function casasDaSala(sala: SalaDaRotina, passo: number): Array<[number, number]> {
  const casas: Array<[number, number]> = []
  for (let lin = sala.y0 + 1; lin < sala.y1 - 1; lin += passo) for (let col = sala.x0 + 1; col < sala.x1 - 1; col += passo) casas.push([col, lin])
  return casas
}

/** O centro do pátio em px do mundo (onde o tiro cai). */
export function centroDoPatio(): { x: number; y: number } {
  const p = salaDaRotina('sala-patio')
  return { x: ((p.x0 + p.x1) / 2) * GRADE_DA_ROTINA, y: ((p.y0 + p.y1) / 2) * GRADE_DA_ROTINA }
}

/** O ponto da porta norte do pátio, a que o mestre abre e fecha (o id da parede-porta sai do mapa pronto). */
export function pontoDaPortaNorte(): { x: number; y: number } {
  const p = salaDaRotina('sala-patio')
  return { x: ((p.x0 + p.x1) / 2) * GRADE_DA_ROTINA, y: p.y0 * GRADE_DA_ROTINA }
}

/** Uma porta: o lado da sala (0 cima, 1 direita, 2 baixo, 3 esquerda, a ordem de `buildRoomFromDraft`) e o meio dele. */
interface PortaDaSala {
  lado: 0 | 1 | 2 | 3
  ponto: { x: number; y: number }
}

/** Os pontos das portas da sala (no meio de cada lado com porta), em px do mundo. */
function pontosDasPortas(sala: SalaDaRotina): PortaDaSala[] {
  const g = GRADE_DA_ROTINA
  const meioX = ((sala.x0 + sala.x1) / 2) * g
  const meioY = ((sala.y0 + sala.y1) / 2) * g
  const cima: PortaDaSala = { lado: 0, ponto: { x: meioX, y: sala.y0 * g } }
  const direita: PortaDaSala = { lado: 1, ponto: { x: sala.x1 * g, y: meioY } }
  const baixo: PortaDaSala = { lado: 2, ponto: { x: meioX, y: sala.y1 * g } }
  const esquerda: PortaDaSala = { lado: 3, ponto: { x: sala.x0 * g, y: meioY } }
  if (sala.porta === 'cima') return [cima]
  if (sala.porta === 'baixo') return [baixo]
  return [cima, direita, baixo, esquerda]
}

const LIQUIDOS_DA_ROTINA: readonly LiquidoDaPoca[] = ['agua', 'sangue', 'oleo', 'lama', 'acido', 'lava']

/**
 * POÇAS (15/12/2026): LAB_ROTINA_POCAS=N espalha N poças pelas salas (todas conhecidas da jogadora que está
 * na sala), para medir a camada das poças com a rotina ligada. Sem a variável, o mapa fica como antes.
 */
function pocasDaRotina(): Poca[] | undefined {
  const quantas = Number(process.env.LAB_ROTINA_POCAS ?? '0')
  if (!Number.isFinite(quantas) || quantas <= 0) return undefined
  const casas = SALAS.flatMap((sala) => casasDaSala(sala, 3))
  return Array.from({ length: Math.min(quantas, casas.length) }, (_, i) => {
    const [col, lin] = casas[(i * 7) % casas.length]
    return { id: `poca-${i + 1}`, ...centroDaCasa(col, lin), raio: 0.6 + (i % 4) * 0.3, liquido: LIQUIDOS_DA_ROTINA[i % LIQUIDOS_DA_ROTINA.length] }
  })
}

/** Uma cena cheia: as 8 salas, as portas, as luzes, a gente, as 30 fichas com vida e as fichas das jogadoras dela. */
export function mapaDaRotina(sceneId: string, nome: string, jogadoras: readonly JogadoraDaRotina[]): MapData {
  const g = GRADE_DA_ROTINA
  let map = createEmptyMap(`map_${sceneId}`, nome, LARGURA, ALTURA, g)
  map = {
    ...map,
    background: { type: 'color', src: '#1f1d1a' },
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: (LARGURA * g) / 2, cy: (ALTURA * g) / 2, w: LARGURA * g, h: ALTURA * g }, op: 'add', modifiers: {}, fillColor: '#4a4338' }],
    fog: { mode: 'per-token', revealed: [] },
    visionCells: 30,
    periodoFixo: 'tarde',
  }
  for (const sala of SALAS) {
    const paredes: [string, string, string, string] = [`${sala.id}-cima`, `${sala.id}-direita`, `${sala.id}-baixo`, `${sala.id}-esquerda`]
    const montada = buildRoomFromDraft(sala.id, paredes, { x: sala.x0 * g, y: sala.y0 * g }, { x: sala.x1 * g, y: sala.y1 * g }, '#8d8470', undefined, sala.nome)
    map = addRoom(map, montada.region, montada.walls)
    for (const { lado, ponto } of pontosDasPortas(sala)) map = addDoorOnWall(map, paredes[lado], ponto, VAO_DA_PORTA, 'double')
  }
  const luzes: Light[] = LUZES.map(({ sala, ritmo }, i) => {
    const casas = casasDaSala(salaDaRotina(sala), 3)
    const [col, lin] = casas[(i * 5) % casas.length]
    return { id: `luz-${i + 1}`, ...centroDaCasa(col, lin), radius: 4 * g, color: '#ffb347', intensity: 0.8, ritmo }
  })
  const pocas = pocasDaRotina()
  map = { ...map, lights: luzes, gente: AREAS.map((a) => ({ ...a })), ...(pocas === undefined ? {} : { pocas }) }
  let guarda = 0
  for (const sala of SALAS) {
    const casas = casasDaSala(sala, 2)
    const quantas = FICHAS_POR_SALA[sala.id] ?? 0
    for (let i = 0; i < quantas; i++) {
      guarda += 1
      const [col, lin] = casas[Math.floor(((i + 0.5) * casas.length) / quantas)]
      const ficha: Token = { id: `guarda-${guarda}`, characterId: null, name: `Guarda ${guarda}`, ...centroDaCasa(col, lin), size: 1, image: null, npc: true, vida: { sala: sala.id } }
      map = addToken(map, ficha)
    }
  }
  const ocupadas = new Set(map.tokens.map((t) => `${t.x},${t.y}`))
  const meio = centroDoPatio()
  for (const j of jogadoras) {
    const pedida = j.noPatio === undefined ? null : centroDaCasa(Math.floor(meio.x / g) + j.noPatio.dc, Math.floor(meio.y / g) + j.noPatio.dl)
    const candidatas = pedida === null ? casasDaSala(salaDaRotina(j.sala), 1).map(([c, l]) => centroDaCasa(c, l)) : [pedida, ...[1, 2, 3].map((d) => ({ x: pedida.x + d * g, y: pedida.y }))]
    const livre = candidatas.find((p) => !ocupadas.has(`${p.x},${p.y}`))
    if (livre === undefined) throw new Error(`sem casa livre para ${j.nome}`)
    ocupadas.add(`${livre.x},${livre.y}`)
    map = addToken(map, { id: j.tokenId, characterId: j.personagemId, name: j.ficha, ...livre, size: 1, image: null, color: '#3cff00' })
  }
  return map
}

/** O id da parede-porta no ponto (a porta nasce de `addDoorOnWall`, que parte a parede em 3). */
export function portaNoPonto(map: MapData, ponto: { x: number; y: number }): string {
  const porta = map.walls.find((w) => w.door !== null && Math.hypot((w.x1 + w.x2) / 2 - ponto.x, (w.y1 + w.y2) / 2 - ponto.y) < 2)
  if (porta === undefined) throw new Error('a porta norte do pátio não nasceu')
  return porta.id
}

/** O disco de mentira: a aventura com 1 ou 2 cenas cheias e as fichas de personagem das 5 jogadoras. */
export function discoDaRotina(cenas: 1 | 2): { arquivos: Record<string, string>; mapas: Map<string, MapData> } {
  const jogadoras = jogadorasDaRotina(cenas)
  const mapas = new Map<string, MapData>()
  mapas.set(CENA_A, mapaDaRotina(CENA_A, AVENTURA_DA_ROTINA, jogadoras.filter((j) => j.sceneId === CENA_A)))
  if (cenas === 2) mapas.set(CENA_B, mapaDaRotina(CENA_B, 'Mercado', jogadoras.filter((j) => j.sceneId === CENA_B)))
  const atributos = { forca: 30, agilidade: 30, percepcao: 20, resistencia: 30, intuicao: 10, espirito: 10, carisma: 10, determinacao: 20 }
  const personagens = jogadoras.map((j) => ({ id: j.personagemId, tipo: 'jogador', nome: j.ficha, atributos, recursos: { hp: 100, sp: 50 }, maximos: { hp: 100, sp: 50 } }))
  const cenasDaAventura = [{ id: CENA_A, name: AVENTURA_DA_ROTINA, file: 'map.json' }, ...(cenas === 2 ? [{ id: CENA_B, name: 'Mercado', file: 'mercado.json' }] : [])]
  const aventura = { version: 1, id: 'adv_rotina', name: AVENTURA_DA_ROTINA, startSceneId: CENA_A, scenes: cenasDaAventura, sistemaDeRpg: 'one-piece', personagens }
  const arquivos: Record<string, string> = {
    [`${PASTA}/adventure.json`]: JSON.stringify(aventura, null, 2),
    'C:/appdata/itens/itens.json': JSON.stringify({ version: 1, categorias: [], itens: [] }),
  }
  for (const [sceneId, map] of mapas) arquivos[`${PASTA}/${sceneId === CENA_A ? 'map.json' : 'mercado.json'}`] = serializeMap(map)
  return { arquivos, mapas }
}

/** A caixa (em casas) onde o robô anda numa sala: a sala inteira, com uma casa de folga das paredes. */
function caixaDaSala(sala: string): { x0: number; y0: number; x1: number; y1: number } {
  const s = salaDaRotina(sala)
  return { x0: s.x0 + 1, y0: s.y0 + 1, x1: s.x1 - 2, y1: s.y1 - 2 }
}
