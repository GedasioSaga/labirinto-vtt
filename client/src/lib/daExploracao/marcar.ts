/**
 * O que ela VIU entra na memória: os anéis da visão, a planta revelada e a lembrança do piso de baixo, sempre fora das áreas
 * proibidas.
 */
import type { RegionPoint } from '../../types/map'
import { abrirCaneta, oitoCasas, type Caneta } from './casas'
import { rememberRing } from './contornos'
import { chaveDoBloco, LADO_DO_BLOCO, type Exploration } from './formaDaMemoria'
import { cellTouchesZones, porTrechoInteiro, zoneBoxes, zonasDoBloco, zonesOnRow, type ZoneBox } from './geometria'

/**
 * Marca as células de `colStart` a `colEnd` (exclusivo) da linha, pulando as
 * que tocam alguma zona oculta. Sem zona na faixa da linha, marca o trecho
 * inteiro de uma vez (caminho de sempre).
 */
function acenderForaDasZonas(caneta: Caneta, exp: Exploration, row: number, colStart: number, colEnd: number, zones: readonly ZoneBox[]): void {
  const rowZones = zonesOnRow(exp, row, zones)
  if (rowZones.length === 0) {
    caneta.acender(row, colStart, colEnd)
    return
  }
  for (let col = colStart; col < colEnd; col += 1) {
    if (!cellTouchesZones(exp, col, row, rowZones)) caneta.acender(row, col, col + 1)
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
 * mesmo inteira dentro da visão. O bloco que só tem casas assim nem nasce.
 *
 * Em cima disso, o CONTORNO de cada anel é guardado em `exp.rings`
 * (`rememberRing`): é ele que devolve ao jogador a borda que ele viu, sem a
 * faixa de uma célula que se perde por só aceitar célula inteira.
 */
export function markRings(exp: Exploration, rings: readonly (readonly RegionPoint[])[], concealed: readonly RegionPoint[][] = []): void {
  const zones = zoneBoxes(concealed)
  const caneta = abrirCaneta(exp)
  for (const ring of rings) {
    if (ring.length < 3) continue
    rememberRing(exp, ring, zones)
    porTrechoInteiro(exp, ring, (row, colStart, colEnd) => acenderForaDasZonas(caneta, exp, row, colStart, colEnd, zones))
  }
  caneta.fechar()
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
  const canetas = new Map(jaMarcadas.map((exp) => [exp, abrirCaneta(exp)]))
  let mudou = false
  for (const anel of aneis) {
    if (anel.length < 3) continue
    porTrechoInteiro(grade, anel, (row, colStart, colEnd) => {
      const naLinha = zonesOnRow(grade, row, zones)
      for (let col = colStart; col < colEnd; col += 1) {
        // Quem anda reencontra quase tudo já marcado: oito células de uma vez.
        let marcadas = 0
        for (const exp of jaMarcadas) marcadas |= oitoCasas(exp.blocos, col >> 3, row)
        if (marcadas === 0xff) col |= 7
        if ((marcadas & (1 << (col & 7))) !== 0 || (naLinha.length > 0 && cellTouchesZones(grade, col, row, naLinha))) continue
        const exp = onde(col, row)
        if (exp === null) continue
        canetas.get(exp)?.acender(row, col, col + 1)
        mudou = true
      }
    })
  }
  for (const caneta of canetas.values()) caneta.fechar()
  return mudou
}

/**
 * "Revelar planta" do mestre: marca o mapa inteiro, menos as células que tocam
 * as áreas vetadas de `memoryVetoRings` (mesma regra de `markRings`). A zona
 * oculta não é uma delas: o buraco na planta revelada teria o formato dela.
 */
export function markAll(exp: Exploration, concealed: readonly RegionPoint[][] = []): void {
  const zones = zoneBoxes(concealed)
  const caneta = abrirCaneta(exp)
  for (let y = 0; y < exp.rows; y += LADO_DO_BLOCO) {
    for (let x = 0; x < exp.cols; x += LADO_DO_BLOCO) {
      const [bx, by] = [x / LADO_DO_BLOCO, y / LADO_DO_BLOCO]
      const daqui = zonasDoBloco(exp, bx, by, zones)
      const [fimX, fimY] = [Math.min(exp.cols, x + LADO_DO_BLOCO), Math.min(exp.rows, y + LADO_DO_BLOCO)]
      if (daqui.length === 0 && fimX - x === LADO_DO_BLOCO && fimY - y === LADO_DO_BLOCO) caneta.encher(chaveDoBloco(bx, by))
      else for (let row = y; row < fimY; row += 1) acenderForaDasZonas(caneta, exp, row, x, fimX, daqui)
    }
  }
  caneta.fechar()
}
