/**
 * O que SAI da memória: a área proibida que abriu, o prédio de teto e o que ficou fora do Chão. Só olha os blocos que existem, e o
 * que fica sem nenhuma casa some: bloco vazio diria que algo foi esquecido ali.
 */
import type { RegionPoint } from '../../types/map'
import { pointInRing } from '../floorContour'
import { NESTING_TOLERANCE, pointInPolygonInclusive, pointOnPolygonBorder } from '../roomNesting'
import { abrirCaneta } from './casas'
import { colunaDoBloco, linhaDoBloco, type Exploration } from './formaDaMemoria'
import { cellTouchesZones, ringTouchesRect, zonasDoBloco, zoneBoxes, type ZoneBox } from './geometria'
import { forEachExploredRun } from './perguntar'

/** Apaga cada casa vista que `sai`, só nos blocos que alguma das áreas alcança. */
function apagarCasas(exp: Exploration, areas: readonly ZoneBox[], sai: (col: number, row: number, daqui: readonly ZoneBox[]) => boolean): void {
  const caneta = abrirCaneta(exp)
  for (const [chave, bloco] of exp.blocos) {
    const daqui = zonasDoBloco(exp, colunaDoBloco(chave), linhaDoBloco(chave), areas)
    if (daqui.length === 0) continue
    forEachExploredRun({ blocos: new Map([[chave, bloco]]) }, (row, colStart, colEnd) => {
      for (let col = colStart; col < colEnd; col += 1) if (sai(col, row, daqui)) caneta.apagar(col, row)
    })
  }
  caneta.fechar()
}

/**
 * ÁREA QUE PRECISA SAIR DA MEMÓRIA: apaga dela toda célula que TOCA a área e
 * todo contorno lembrado que encosta nela. É a regra estrita de
 * `markRings`/`rememberRing`, não a de `forgetInside` (o teto): não sobra nem
 * a borda.
 *
 * Usada quando a sala secreta abre para o jogador: o lugar dela era lembrado
 * como chão vazio e tem de nascer preto (`esquecerSalasQueAbriram`).
 */
export function forgetBlocked(exp: Exploration, blocked: readonly RegionPoint[][]): void {
  const zones = zoneBoxes(blocked)
  if (zones.length === 0) return
  apagarCasas(exp, zones, (col, row, daqui) => cellTouchesZones(exp, col, row, daqui))
  const kept = exp.rings.filter((r) =>
    zones.every((z) => r.maxX < z.minX || r.minX > z.maxX || r.maxY < z.minY || r.minY > z.maxY || !ringTouchesRect(r.points, z.minX, z.minY, z.maxX, z.maxY)),
  )
  if (kept.length === exp.rings.length) return
  exp.rings = kept
  exp.ringVertices = kept.reduce((total, r) => total + r.points.length, 0)
}

/** Fração dos vértices de um contorno lembrado que precisa cair dentro do polígono para ele ser esquecido. */
const RING_INSIDE_MAJORITY = 0.5

/**
 * TETO DE CONSTRUÇÃO — apaga da memória o que está DENTRO destes polígonos.
 *
 * É o que faz o teto fechar de verdade. `filterMapForPlayer` já tira o interior
 * de todo snapshot, mas a memória do explorado é outra via: ela viaja no
 * `explored` do pacote (`encodeExploration`) e é a grade de células que o
 * jogador percorreu — ou seja, a planta do que ele visitou enquanto o teto
 * estava ABERTO. Sem apagar, sair do prédio deixava o desenho do caminho dele
 * na rede para sempre, contra a promessa escrita em `types/map.ts`.
 *
 * DUAS REGRAS DIFERENTES, e a diferença é o ponto:
 *
 *  - CÉLULA: só apaga a que está INTEIRA dentro do polígono (4 cantos + centro).
 *    Célula que apenas encosta no muro fica: é ela que guarda a rua colada na
 *    parede, e apagá-la fazia o jogador esquecer a calçada — e, pior, a própria
 *    silhueta do prédio sumia quando ele se afastava, porque as amostras do
 *    contorno (4 px para fora) moram justamente nessas células.
 *  - CONTORNO LEMBRADO: apaga o anel cuja MAIORIA dos vértices está dentro. Anel
 *    nascido lá dentro é quase todo interior; anel nascido na rua só raspa o
 *    muro. Descartar todo anel que TOCA o prédio é o que a área proibida faz, e
 *    era exatamente o defeito: um prédio no campo de visão apagava a borda da
 *    memória no mapa inteiro, longe dele.
 */
export function forgetInside(exp: Exploration, rings: readonly (readonly RegionPoint[])[]): void {
  const areas = zoneBoxes(rings.map((r) => r.map((p) => ({ x: p.x, y: p.y })))).map((z) => ({
    ...z,
    minX: z.minX - NESTING_TOLERANCE,
    minY: z.minY - NESTING_TOLERANCE,
    maxX: z.maxX + NESTING_TOLERANCE,
    maxY: z.maxY + NESTING_TOLERANCE,
  }))
  if (areas.length === 0) return
  // MESMO predicado inclusivo de `lib/fogFilter.ts`: vértice de anel em cima da
  // parede do predio conta como dentro, senao o anel nascido la dentro (que e
  // quase todo parede) ficava metade fora pela assimetria do raycast.
  const covers = (x: number, y: number, daqui: readonly ZoneBox[] = areas): boolean =>
    daqui.some((z) => x >= z.minX && x <= z.maxX && y >= z.minY && y <= z.maxY && pointInPolygonInclusive({ x, y }, z.ring))
  const { cell } = exp
  apagarCasas(exp, areas, (col, row, daqui) => {
    const [x0, y0] = [col * cell, row * cell]
    const [x1, y1] = [x0 + cell, y0 + cell]
    return covers(x0, y0, daqui) && covers(x1, y0, daqui) && covers(x0, y1, daqui) && covers(x1, y1, daqui) && covers((x0 + x1) / 2, (y0 + y1) / 2, daqui)
  })
  const kept = exp.rings.filter((r) => {
    const dentro = r.points.filter((p) => covers(p.x, p.y)).length
    return dentro <= r.points.length * RING_INSIDE_MAJORITY
  })
  if (kept.length === exp.rings.length) return
  exp.rings = kept
  exp.ringVertices = kept.reduce((total, r) => total + r.points.length, 0)
}

/**
 * Quanto um vértice do contorno lembrado pode passar da borda do Chão e ainda
 * contar como dentro (px do mundo): o anel da visão bloqueada para EM CIMA da
 * borda, e o contorno guardado anda até ~0,75 px (simplificado e encaixado na
 * malha de meio pixel, `memoryRingOf`).
 */
const BORDA_DO_CHAO_PX = 1

/** O ponto está no Chão: dentro pela regra par-ímpar dos anéis (fora e buracos) ou em cima de uma borda, com folga. */
function noChao(p: RegionPoint, chao: readonly ZoneBox[]): boolean {
  let dentro = false
  for (const z of chao) {
    if (p.x < z.minX - BORDA_DO_CHAO_PX || p.x > z.maxX + BORDA_DO_CHAO_PX || p.y < z.minY - BORDA_DO_CHAO_PX || p.y > z.maxY + BORDA_DO_CHAO_PX) continue
    if (pointOnPolygonBorder(p, z.ring, BORDA_DO_CHAO_PX)) return true
    if (pointInRing(p, z.ring)) dentro = !dentro
  }
  return dentro
}

/**
 * FORA DO CHÃO voltou a BLOQUEADO (caça de 12/11/2026, achado N6): apaga da
 * memória o que fica FORA do Chão que limita. Em "Livre" o jogador via e
 * lembrava além da borda; de volta a "Bloqueado", lá fora é preto sempre, e a
 * lembrança cinza de antes não pode sobrar até um "Esquecer tudo".
 *
 * `chao`: os anéis do contorno do Chão (`buildFloorOutline`: os de fora e os
 * buracos), pela regra par-ímpar de `pointInRing`.
 *
 *  - CÉLULA: apaga a que tem o CENTRO fora do Chão. A célula marcada em
 *    "Bloqueado" está inteira dentro da visão, que não passa da borda: o centro
 *    dela está dentro, e ela fica.
 *  - CONTORNO LEMBRADO: solta o que tem algum vértice fora (a borda conta como
 *    dentro, com 1 px de folga): o anel visto em "Livre" que passou da borda sai
 *    inteiro, e a memória dele volta a ser só a das células.
 *
 * Só apaga, nunca marca: não mostra nada novo. Sem anel nenhum (cena sem Chão)
 * não mexe. Devolve se a memória mudou.
 */
export function forgetOutsideFloor(exp: Exploration, chao: readonly (readonly RegionPoint[])[]): boolean {
  const aneis = zoneBoxes(chao.filter((anel) => anel.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y))).map((anel) => anel.map((p) => ({ x: p.x, y: p.y }))))
  if (aneis.length === 0) return false
  let mudou = false
  const { cell } = exp
  const caneta = abrirCaneta(exp)
  const cruzamentos: number[] = []
  const linhaDeAgora = { row: -1, k: 0 }
  const abrirLinha = (row: number): void => {
    const y = (row + 0.5) * cell
    cruzamentos.length = 0
    for (const { ring } of aneis) {
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
        const a = ring[j]
        const b = ring[i]
        if (a.y > y !== b.y > y) cruzamentos.push(a.x + ((y - a.y) * (b.x - a.x)) / (b.y - a.y))
      }
    }
    cruzamentos.sort((m, n) => m - n)
    linhaDeAgora.row = row
    linhaDeAgora.k = 0
  }
  forEachExploredRun(exp, (row, colStart, colEnd) => {
    if (row !== linhaDeAgora.row) abrirLinha(row)
    // Centro dentro = número ímpar de cruzamentos à esquerda dele (a mesma paridade de `pointInRing`).
    for (let col = colStart; col < colEnd; col += 1) {
      const x = (col + 0.5) * cell
      while (linhaDeAgora.k < cruzamentos.length && cruzamentos[linhaDeAgora.k] < x) linhaDeAgora.k += 1
      if (linhaDeAgora.k % 2 === 1) continue
      caneta.apagar(col, row)
      mudou = true
    }
  })
  caneta.fechar()
  const kept = exp.rings.filter((r) => r.points.every((p) => noChao(p, aneis)))
  if (kept.length !== exp.rings.length) {
    exp.rings = kept
    exp.ringVertices = kept.reduce((total, r) => total + r.points.length, 0)
    mudou = true
  }
  return mudou
}
