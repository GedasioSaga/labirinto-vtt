import { fundoQueVaiAoJogador, forcaDoFundo } from '../../lib/fundoDoJogador'
import { aparenciaDe } from '../../lib/fundo/aparencia'
import { chaoLivre } from '../../lib/fundo/chaoEmVolta'
import { DE_VERDADE, NADA, quartosComParede, quartosDaJogadora, REMENDO } from '../../lib/fundo/conhecido'
import { type Emenda, emendasDosRemendos } from '../../lib/fundo/emendas'
import type { Passo } from '../../lib/fundo/passoDoRemendo'
import { type GradeDeQuartos, gradeDeQuartos, QUARTOS_POR_CASA } from '../../lib/fundo/quartosDeCasa'
import { escolherRemendos } from '../../lib/fundo/remendo'
import { activeConcealZones } from '../../lib/nevoa/salaSecreta'
import { mapaDoPiso } from '../../lib/pisos'
import type { MapData, RegionPoint, Wall } from '../../types/map'
import type { HostSession } from '../contratoDaSessao'
import type { PlayerMemory } from '../memoriaNoHost'
import { CASAS_POR_FOLHA } from '../protocoloDoFundo'
import { type HostMapSource, type HostScene, type HostWorld, toWorld } from './mundoDaSessao'
import type { PlayerStatus } from './tiposDosPedidos'

/**
 * A IMAGEM DE FUNDO NA MESA (22/12/2026, item 27b): decide QUAIS quartos de casa da imagem do mestre cada jogadora pode
 * receber, pela memória da última tela dela (`lib/fundo/conhecido.ts`), e guarda o que já foi. Pura: não abre nem corta
 * imagem (`lib/fundo/cortadorDoFundo.ts`).
 */

/** Um quarto da casa que ela não pode ver, tapado com um pedaço do mesmo tamanho de chão que ela conhece. */
export interface RemendoDaCasa {
  readonly s: number
  /** O canto do pedaço copiado, em px do mapa. */
  readonly x: number
  readonly y: number
  readonly emendas: readonly Emenda[]
}

export interface CasaPedida {
  readonly c: number
  readonly l: number
  readonly m: number
  readonly remendos: readonly RemendoDaCasa[]
}

export interface PedidoDeFundo {
  readonly clientId: string
  readonly lugar: string
  /** Só do mestre, nunca vai ao fio. */
  readonly src: string
  readonly grid: number
  /** Em %. Ausente = apagar a imagem da tela dela. */
  readonly forca?: number
  /** Até `CASAS_POR_FOLHA`, as mais perto das fichas dela primeiro. Vazio com `forca` = só a força mudou. */
  readonly casas: readonly CasaPedida[]
}

export interface ContextoDoFundoNaSessao {
  byClient: Map<string, string>
  statusOf: (playerId: string) => PlayerStatus
  sceneFor: (playerId: string, world: HostWorld) => HostScene | null
  existingMemory: (playerId: string, map: MapData) => PlayerMemory | undefined
  pisoOf: (playerId: string, map: MapData) => number
  secretReveals: Map<string, Set<string>>
  ownership: Record<string, string[]>
}

/** O que uma conexão já recebeu do lugar onde está. */
interface Mandado {
  readonly lugar: string
  readonly src: string
  readonly grid: number
  readonly grade: GradeDeQuartos
  forca: number | null
  /** Por quarto: `NADA`, `DE_VERDADE` ou `REMENDO`. O que foi de verdade não volta atrás: ela já viu. */
  readonly foi: Uint8Array
  /** O que cada quarto deve ser agora. */
  quer: Uint8Array
  /** De onde vem o desenho de cada remendo: o mesmo em todo reenvio da casa. */
  readonly passos: Map<number, Passo>
  /** Como o tom de cada remendo ainda por mandar encontra o que está em volta. */
  emendas: ReadonlyMap<number, readonly Emenda[]>
  /** As dos que já foram, para sempre as mesmas: reenviar um remendo com outra cara diria que ali não é a imagem. */
  readonly emendasQueForam: Map<number, readonly Emenda[]>
  /** As casas com algo por mandar, da mais perto à mais longe. */
  fila: number[]
  /** A última tela já lida: a mesma tela não é varrida de novo. */
  visao: PlayerMemory['vision'] | null
  explorado: PlayerMemory['sentExplored']
}

const QUARTOS_DA_CASA = QUARTOS_POR_CASA * QUARTOS_POR_CASA

/** O quarto `s` (0 a 15, linha a linha) da casa. */
const quartoDaCasa = (c: number, l: number, s: number, grade: GradeDeQuartos): number =>
  (l * QUARTOS_POR_CASA + Math.floor(s / QUARTOS_POR_CASA)) * grade.colunas + c * QUARTOS_POR_CASA + (s % QUARTOS_POR_CASA)

function casaDoQuarto(quarto: number, grade: GradeDeQuartos): { c: number; l: number; s: number } {
  const [coluna, linha] = [quarto % grade.colunas, Math.floor(quarto / grade.colunas)]
  const [c, l] = [Math.floor(coluna / QUARTOS_POR_CASA), Math.floor(linha / QUARTOS_POR_CASA)]
  return { c, l, s: (linha - l * QUARTOS_POR_CASA) * QUARTOS_POR_CASA + (coluna - c * QUARTOS_POR_CASA) }
}

const temNovidade = ({ foi, quer }: Mandado, quarto: number): boolean =>
  quer[quarto] !== NADA && (foi[quarto] === NADA || (foi[quarto] === REMENDO && quer[quarto] === DE_VERDADE))

/** As casas com novidade, da mais perto das fichas dela à mais longe: a tela enche a partir de onde ela está. */
function casasPorMandar(mandado: Mandado, fichas: readonly RegionPoint[]): number[] {
  const { grade, grid } = mandado
  const colunas = grade.colunas / QUARTOS_POR_CASA
  const casas = new Set<number>()
  for (let quarto = 0; quarto < mandado.quer.length; quarto += 1) {
    if (!temNovidade(mandado, quarto)) continue
    const { c, l } = casaDoQuarto(quarto, grade)
    casas.add(l * colunas + c)
  }
  const longe = (casa: number): number => {
    const [x, y] = [((casa % colunas) + 0.5) * grid, (Math.floor(casa / colunas) + 0.5) * grid]
    return Math.min(...fichas.map((f) => Math.hypot(f.x - x, f.y - y)))
  }
  return [...casas].map((casa) => ({ casa, longe: longe(casa) })).sort((a, b) => a.longe - b.longe).map(({ casa }) => casa)
}

/** A casa inteira como ela deve ficar, já anotada como mandada: na tela dela, a casa que volta troca a de antes. */
function tirarCasa(mandado: Mandado, casa: number): CasaPedida {
  const { grade, foi, quer, passos, emendas, emendasQueForam } = mandado
  const colunas = grade.colunas / QUARTOS_POR_CASA
  const [c, l] = [casa % colunas, Math.floor(casa / colunas)]
  let m = 0
  const remendos: RemendoDaCasa[] = []
  for (let s = 0; s < QUARTOS_DA_CASA; s += 1) {
    const quarto = quartoDaCasa(c, l, s, grade)
    if (temNovidade(mandado, quarto)) foi[quarto] = quer[quarto]
    if (foi[quarto] === NADA) continue
    m |= 1 << s
    const passo = foi[quarto] === REMENDO ? passos.get(quarto) : undefined
    if (passo === undefined) continue
    const daBeira = emendasQueForam.get(quarto) ?? emendas.get(quarto) ?? []
    emendasQueForam.set(quarto, daBeira)
    remendos.push({ s, x: ((quarto % grade.colunas) + passo.dx) * grade.lado, y: (Math.floor(quarto / grade.colunas) + passo.dy) * grade.lado, emendas: daBeira })
  }
  return { c, l, m, remendos }
}

export function criarFundoNaSessao(ctx: ContextoDoFundoNaSessao): { metodosDoFundo: Pick<HostSession, 'fundoAMandar' | 'esquecerFundoDe'> } {
  const mandados = new Map<string, Mandado>()
  const paredesPorMapa = new WeakMap<readonly Wall[], Uint8Array>()

  const comParede = (map: MapData, grade: GradeDeQuartos): Uint8Array => {
    const guardada = paredesPorMapa.get(map.walls)
    if (guardada !== undefined && guardada.length === grade.colunas * grade.linhas) return guardada
    const mascara = quartosComParede(grade, map.walls)
    paredesPorMapa.set(map.walls, mascara)
    return mascara
  }

  /** Relê o que ela conhece e refaz a fila. `map` já é só o térreo. */
  const reler = (mandado: Mandado, map: MapData, memory: PlayerMemory, playerId: string): void => {
    const { quartos, emprestam } = quartosDaJogadora(mandado.grade, {
      explorado: memory.exp,
      visao: memory.vision,
      tetos: memory.covered,
      secretas: [...(memory.secretasFechadas?.values() ?? [])],
      zonas: activeConcealZones(map).filter((zona) => ctx.secretReveals.get(zona.id)?.has(playerId) !== true),
    })
    const tapados = quartos.map((quarto) => (quarto === REMENDO ? 1 : 0))
    const alvos: number[] = []
    tapados.forEach((tapado, q) => {
      if (tapado === 1 && !mandado.passos.has(q)) alvos.push(q)
    })
    const emVolta = { tapados, emprestam, paredes: comParede(map, mandado.grade) }
    const aparencia = tapados.includes(1) ? aparenciaDe(mandado.src, mandado.grade) : null
    if (aparencia !== null && alvos.length > 0) {
      for (const [alvo, passo] of escolherRemendos({ grade: mandado.grade, aparencia, quartos: emVolta, alvos, tapadosAntes: mandado.passos })) mandado.passos.set(alvo, passo)
    }
    // Sem chão conhecido de onde copiar, o quarto espera: melhor vazio agora do que contar o segredo.
    for (const alvo of alvos) if (!mandado.passos.has(alvo)) quartos[alvo] = NADA
    if (aparencia !== null) {
      mandado.emendas = emendasDosRemendos({ grade: mandado.grade, aparencia, quartos, passos: mandado.passos, jaForam: mandado.emendasQueForam, livre: (quarto) => chaoLivre(emVolta, quarto) })
    }
    mandado.quer = quartos
    const minhas = new Set(ctx.ownership[playerId] ?? [])
    const fichas = map.tokens.filter((t) => minhas.has(t.id))
    mandado.fila = casasPorMandar(mandado, fichas.length > 0 ? fichas : [{ x: 0, y: 0 }])
    mandado.visao = memory.vision
    mandado.explorado = memory.sentExplored
  }

  const pedidoDe = (clientId: string, playerId: string, world: HostWorld, pronta: (src: string) => boolean): PedidoDeFundo | null => {
    const antes = mandados.get(clientId)
    const apagar = (lugar: string): PedidoDeFundo | null => {
      if (antes === undefined) return null
      mandados.delete(clientId)
      return { clientId, lugar, src: antes.src, grid: antes.grid, casas: [] }
    }
    const scene = ctx.statusOf(playerId) === 'playing' ? ctx.sceneFor(playerId, world) : null
    if (scene === null) return null
    const memory = ctx.existingMemory(playerId, scene.map)
    // Sem tela mandada não há o que ela conheça ainda.
    if (memory === undefined || memory.sentExplored === null) return null
    const src = fundoQueVaiAoJogador(scene.map)
    // A imagem é do térreo: nos pisos de cima ela não aparece.
    if (src === null || ctx.pisoOf(playerId, scene.map) !== 0) return apagar(memory.place)
    const { grid } = scene.map
    const grade = gradeDeQuartos(scene.map)
    const mesmoMapa = antes !== undefined && antes.src === src && antes.grid === grid && antes.foi.length === grade.colunas * grade.linhas
    if (antes !== undefined && antes.lugar === memory.place && !mesmoMapa) return apagar(memory.place)
    if (!pronta(src)) return null
    const vazia = (): Uint8Array => new Uint8Array(grade.colunas * grade.linhas)
    const mandado: Mandado =
      antes !== undefined && antes.lugar === memory.place
        ? antes
        : { lugar: memory.place, src, grid, grade, forca: null, foi: vazia(), quer: vazia(), passos: new Map(), emendas: new Map(), emendasQueForam: new Map(), fila: [], visao: null, explorado: null }
    mandados.set(clientId, mandado)
    if (mandado.visao !== memory.vision || mandado.explorado !== memory.sentExplored) reler(mandado, mapaDoPiso(scene.map, 0), memory, playerId)
    const forca = forcaDoFundo(scene.map)
    const casas = mandado.fila.splice(0, CASAS_POR_FOLHA).map((casa) => tirarCasa(mandado, casa))
    if (casas.length === 0 && forca === mandado.forca) return null
    mandado.forca = forca
    return { clientId, lugar: mandado.lugar, src, grid, forca, casas }
  }

  return {
    metodosDoFundo: {
      fundoAMandar(source: HostMapSource, pronta: (src: string) => boolean): PedidoDeFundo[] {
        const world = toWorld(source)
        const pedidos: PedidoDeFundo[] = []
        for (const [clientId, playerId] of ctx.byClient) {
          const pedido = pedidoDe(clientId, playerId, world, pronta)
          if (pedido !== null) pedidos.push(pedido)
        }
        for (const clientId of mandados.keys()) if (!ctx.byClient.has(clientId)) mandados.delete(clientId)
        return pedidos
      },
      esquecerFundoDe(clientId: string): void {
        mandados.delete(clientId)
      },
    },
  }
}
