/**
 * Uma memória somada a outra: a da ficha no jogador, a do colega, a da tela da mesa.
 */
import type { RegionPoint } from '../../types/map'
import { abrirCaneta } from './casas'
import { rememberRing, ringCovers, sameRing } from './contornos'
import { colunaDoBloco, linhaDoBloco, MAX_MEMORY_VERTICES, type Exploration, type MemoryRing } from './formaDaMemoria'
import { cellTouchesZones, ringTouchesRect, zoneBoxes, zonasDoBloco, type ZoneBox } from './geometria'
import { forEachExploredRun } from './perguntar'

const mesmaGrade = (a: Exploration, b: Exploration): boolean => a.cell === b.cell && a.cols === b.cols && a.rows === b.rows

/** Soma as casas, menos as que tocam alguma zona. O bloco longe das zonas entra inteiro: as duas memórias passam a dividi-lo. */
function somarCasas(into: Exploration, from: Exploration, zones: readonly ZoneBox[]): void {
  const caneta = abrirCaneta(into)
  for (const [chave, bloco] of from.blocos) {
    const daqui = zonasDoBloco(from, colunaDoBloco(chave), linhaDoBloco(chave), zones)
    if (daqui.length === 0) {
      caneta.somar(chave, bloco)
      continue
    }
    forEachExploredRun({ blocos: new Map([[chave, bloco]]) }, (row, colStart, colEnd) => {
      for (let col = colStart; col < colEnd; col += 1) if (!cellTouchesZones(from, col, row, daqui)) caneta.acender(row, col, col + 1)
    })
  }
  caneta.fechar()
}

/**
 * "Dar o que o grupo viu": soma a `into` o que `from` lembra — células e
 * contornos —, com a MESMA regra de área proibida de `markAll`/`markRings`:
 * célula que toca `concealed` não entra, e contorno que encosta nela também
 * não. `concealed` é o de AGORA (`memoryVetoRings`), então a sala secreta que
 * abriu para quem recebe e o prédio de teto ficam de fora mesmo que o colega
 * os lembre.
 *
 * Memórias de grades diferentes (mapa redimensionado entre uma e outra) não
 * se somam: a célula de uma não é a célula da outra.
 */
export function mergeExplored(into: Exploration, from: Exploration, concealed: readonly RegionPoint[][] = []): void {
  if (!mesmaGrade(into, from)) return
  const zones = zoneBoxes(concealed)
  somarCasas(into, from, zones)
  for (const ring of from.rings) rememberRing(into, ring.points, zones)
}

/**
 * PASSAR O MAPA, TELA DA MESA e MEMÓRIA POR FICHA (o jogador herda o que a
 * ficha dele viu): soma em `into` o que `from` explorou (células
 * e contornos lembrados). É de mão única: `from` não muda.
 *
 * `concealed`: as áreas vetadas AGORA (tetos e as salas secretas que já
 * abriram para quem recebe, `memoryVetoRings` de `lib/fogFilter.ts`). Célula
 * que toca essas áreas e contorno que encosta nelas não passam — a mesma regra
 * de `markRings`, senão o interior viajaria pela memória de outro. Sem
 * `concealed` (tela da mesa), junta tudo: os contornos de `from` já passaram
 * pelo veto quando foram guardados.
 *
 * Cada contorno lembrado entra como já está (já foi simplificado e encaixado
 * na malha ao ser guardado), com o teto de vértices e sem repetir anel já
 * coberto, como em `rememberRing`.
 *
 * Grade diferente (o mapa foi redimensionado entre uma memória e outra) não
 * mistura: devolve `false` sem mexer em `into`.
 */
export function mergeExploration(into: Exploration, from: Exploration, concealed: readonly RegionPoint[][] = []): boolean {
  if (!mesmaGrade(into, from)) return false
  const zones = zoneBoxes(concealed)
  somarCasas(into, from, zones)
  const inicio = aneisJaSomados(into, from, concealed)
  for (let i = inicio; i < from.rings.length; i += 1) {
    const ring = from.rings[i]
    if (into.ringVertices + ring.points.length > MAX_MEMORY_VERTICES) continue
    const tocaZona = zones.some(
      (z) =>
        !(ring.maxX < z.minX || ring.minX > z.maxX || ring.maxY < z.minY || ring.minY > z.maxY) &&
        ringTouchesRect(ring.points, z.minX, z.minY, z.maxX, z.maxY),
    )
    if (tocaZona) continue
    if (into.rings.some((stored) => sameRing(stored, ring) || ringCovers(stored, ring))) continue
    // Cópia: a memória da ficha e a do jogador não podem dividir o mesmo anel.
    into.rings.push({ ...ring, points: ring.points.map((p) => ({ x: p.x, y: p.y })) })
    into.ringVertices += ring.points.length
  }
  anotarSoma(into, from, concealed)
  return true
}

/**
 * SOMA INCREMENTAL DOS CONTORNOS (degrau 3 do R0.4, 15/12/2026). A memória do
 * jogador herda a de cada ficha dele antes de CADA recorte (5 por segundo com a
 * vida), e comparar todo anel da ficha com todo anel do jogador crescia com o
 * quadrado do tempo de jogo: de 135 para 1.719 ms a cada 10 s em 4 min no app.
 *
 * Por que pular é igual a refazer: o anel de `from` já decidido numa soma
 * anterior teve um de quatro destinos, e nenhum muda enquanto as duas listas
 * forem as mesmas (os `forget*` trocam o array inteiro, nunca tiram no lugar)
 * e a área proibida for a mesma: entrou (a cópia segue em `into`), já estava
 * coberto (quem cobre segue em `into`), tocava a área proibida (a mesma) ou
 * não cabia no teto (`into.ringVertices` só cresce com o array igual). Qualquer
 * troca de array ou de área volta a conferir todos.
 */
interface SomaFeita {
  intoRings: MemoryRing[]
  fromRings: MemoryRing[]
  decididos: number
  concealed: RegionPoint[][]
}

const somasFeitas = new WeakMap<Exploration, WeakMap<Exploration, SomaFeita>>()

function mesmaArea(a: readonly (readonly RegionPoint[])[], b: readonly (readonly RegionPoint[])[]): boolean {
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i += 1) {
    const p = a[i]
    const q = b[i]
    if (p.length !== q.length) return false
    for (let j = 0; j < p.length; j += 1) if (p[j].x !== q[j].x || p[j].y !== q[j].y) return false
  }
  return true
}

/** Quantos anéis do começo de `from.rings` a última soma em `into` já decidiu (0 = conferir todos). */
function aneisJaSomados(into: Exploration, from: Exploration, concealed: readonly RegionPoint[][]): number {
  const feita = somasFeitas.get(into)?.get(from)
  if (feita === undefined || feita.intoRings !== into.rings || feita.fromRings !== from.rings) return 0
  if (feita.decididos > from.rings.length || !mesmaArea(feita.concealed, concealed)) return 0
  return feita.decididos
}

function anotarSoma(into: Exploration, from: Exploration, concealed: readonly RegionPoint[][]): void {
  let porFrom = somasFeitas.get(into)
  if (porFrom === undefined) {
    porFrom = new WeakMap()
    somasFeitas.set(into, porFrom)
  }
  const antes = porFrom.get(from)
  // A área é guardada por valor (cópia): quem a montou pode reaproveitar o array.
  const area = antes !== undefined && mesmaArea(antes.concealed, concealed) ? antes.concealed : concealed.map((anel) => anel.map((p) => ({ x: p.x, y: p.y })))
  porFrom.set(from, { intoRings: into.rings, fromRings: from.rings, decididos: from.rings.length, concealed: area })
}
