/**
 * O que ela VIU entra na memória: os anéis da visão, a planta revelada e a lembrança do piso de baixo, sempre fora das áreas
 * proibidas. Saiu de `lib/exploration.ts` em 01/01/2027.
 */
import type { RegionPoint } from '../../types/map'
import { setRun } from './casas'
import { rememberRing } from './contornos'
import type { Exploration } from './formaDaMemoria'
import { cellTouchesZones, porTrechoInteiro, zoneBoxes, zonesOnRow, type ZoneBox } from './geometria'

/**
 * Marca as células de `colStart` a `colEnd` (exclusivo) da linha, pulando as
 * que tocam alguma zona oculta. Sem zona na faixa da linha, marca o trecho
 * inteiro de uma vez (caminho de sempre).
 */
export function setRunOutsideZones(exp: Exploration, row: number, colStart: number, colEnd: number, zones: readonly ZoneBox[]): void {
  const rowZones = zonesOnRow(exp, row, zones)
  if (rowZones.length === 0) {
    setRun(exp, row, colStart, colEnd)
    return
  }
  for (let col = colStart; col < colEnd; col += 1) {
    if (!cellTouchesZones(exp, col, row, rowZones)) setRun(exp, row, col, col + 1)
  }
}

/**
 * Marca só as células INTEIRAS dentro de algum anel: a borda de cima, o meio e
 * a borda de baixo da célula (logo, os 4 cantos, o centro e os pontos médios
 * das 4 arestas) precisam estar dentro do mesmo trecho do anel. Célula que só
 * encosta na visão fica de fora, então parede que corta a célula nunca deixa
 * o outro lado explorado, com célula mínima desalinhada ou célula dobrada.
 * Varredura por linha: cruza cada aresta com as 3 linhas da célula, em vez de
 * testar cada célula contra o anel inteiro (anel de visão tem ~mil vértices).
 *
 * `concealed`: o que não vira explorado (`PlayerMapView.blocked`, o veto de
 * `memoryVetoRings`). Célula que toca qualquer área dessas nunca é marcada,
 * mesmo inteira dentro da visão.
 *
 * Em cima disso, o CONTORNO de cada anel é guardado em `exp.rings`
 * (`rememberRing`): é ele que devolve ao jogador a borda que ele viu, sem a
 * faixa de uma célula que o bitset perde por só aceitar célula inteira.
 */
export function markRings(exp: Exploration, rings: readonly (readonly RegionPoint[])[], concealed: readonly RegionPoint[][] = []): void {
  const zones = zoneBoxes(concealed)
  for (const ring of rings) {
    if (ring.length < 3) continue
    rememberRing(exp, ring, zones)
    porTrechoInteiro(exp, ring, (row, colStart, colEnd) => setRunOutsideZones(exp, row, colStart, colEnd, zones))
  }
}

/**
 * SÓ AS CASAS (a lembrança do piso de baixo, vista de cima): marca cada célula inteira dentro de algum anel que `onde` aceita, no
 * explorado que ele devolve; `null` = não vira lembrança. A que toca `vetadas` nunca entra. Sem o contorno do anel: de cima ele
 * passa por baixo do chão de quem olha. A já marcada em `jaMarcadas` nem é perguntada. Devolve se marcou alguma.
 */
export function marcarSoCasas(
  jaMarcadas: readonly Exploration[],
  aneis: readonly (readonly RegionPoint[])[],
  vetadas: readonly RegionPoint[][],
  onde: (col: number, row: number) => Exploration | null,
): boolean {
  const [grade] = jaMarcadas
  if (grade === undefined) return false
  const zones = zoneBoxes(vetadas)
  let mudou = false
  for (const anel of aneis) {
    if (anel.length < 3) continue
    porTrechoInteiro(grade, anel, (row, colStart, colEnd) => {
      const naLinha = zonesOnRow(grade, row, zones)
      const base = row * grade.cols
      for (let col = colStart; col < colEnd; col += 1) {
        // Quem anda reencontra quase tudo já marcado: oito células de uma vez.
        const index = base + col
        let marcadas = 0
        for (const exp of jaMarcadas) marcadas |= exp.bits[index >> 3]
        if (marcadas === 0xff) col += 7 - (index & 7)
        if ((marcadas & (1 << (index & 7))) !== 0 || (naLinha.length > 0 && cellTouchesZones(grade, col, row, naLinha))) continue
        const exp = onde(col, row)
        if (exp === null) continue
        setRun(exp, row, col, col + 1)
        mudou = true
      }
    })
  }
  return mudou
}

/**
 * "Revelar planta" do mestre: marca o mapa inteiro, menos as células que tocam
 * as áreas vetadas de `memoryVetoRings` (mesma regra de `markRings`). A zona
 * oculta não é uma delas: o buraco na planta revelada teria o formato dela.
 */
export function markAll(exp: Exploration, concealed: readonly RegionPoint[][] = []): void {
  const zones = zoneBoxes(concealed)
  for (let row = 0; row < exp.rows; row += 1) setRunOutsideZones(exp, row, 0, exp.cols, zones)
}
