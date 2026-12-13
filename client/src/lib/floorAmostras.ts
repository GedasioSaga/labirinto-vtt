import type { FloorPiece } from '../types/map'
import { CULL_MARGIN, comAPeca, pieceDistance, polygonDistanceFor, type Bounds, type CompiledFloor, type PecaCompilada } from './floorSdf'

/**
 * AS AMOSTRAS DO CHÃO: a distância de `floorSdf.ts` numa grade de pontos, que
 * `floorContour.ts` transforma em anéis.
 *
 * Dois jeitos, com os mesmos anéis no fim:
 * - `sampleFloorGrid`: cada amostra mede todas as peças. É a conta simples, e a
 *   única para o campo que não vem em peças (o terreno com material).
 * - POR LADRILHO (`amostrasDoChao`, F4 da 0.6.39): cada pedaço do mapa mede só
 *   as peças de perto, e o pedaço em volta do qual nada mudou reaproveita as
 *   amostras do contorno anterior. No mapa de 1321 paredes (118 peças que
 *   limitam a visão) um passo do arrasto de uma sala custava 1,7 s.
 */

/** Passo padrão da grade, em px de mundo. */
export const DEFAULT_STEP = 2

/** Uma amostra grossa a cada tantas finas (no passo padrão ou menor). */
const COARSE_FACTOR = 8

/**
 * Fator da grade grossa para o passo fino. Até o passo padrão, os 8 de
 * sempre. Acima dele (chão grande, ver `floorSampleStep`) a célula grossa
 * fica nos mesmos ~16 px de mundo: com 8 passos de 7 px ela passava do quanto
 * a distância dos blocos enxerga (2 casas, `blocosDistance`), nenhuma célula
 * grossa saía "toda dentro" e o chão inteiro era amostrado fino. O resultado
 * é o mesmo com qualquer fator; muda só quanto se amostra.
 */
function coarseFactorFor(step: number): number {
  if (step <= DEFAULT_STEP) return COARSE_FACTOR
  return Math.max(2, Math.round((COARSE_FACTOR * DEFAULT_STEP) / step))
}

/** A grade fina pedida e a grossa que sai dela. */
interface Grade {
  readonly originX: number
  readonly originY: number
  readonly cols: number
  readonly rows: number
  readonly step: number
  readonly coarseFactor: number
  readonly coarseStep: number
  readonly coarseCols: number
  readonly coarseRows: number
  /** Canto de célula grossa com módulo acima disto: a célula inteira (e 2 passos finos em volta) tem o sinal dele. */
  readonly reach: number
}

function montarGrade(lipschitz: number, originX: number, originY: number, cols: number, rows: number, step: number): Grade {
  const coarseFactor = coarseFactorFor(step)
  const coarseStep = step * coarseFactor
  return {
    originX,
    originY,
    cols,
    rows,
    step,
    coarseFactor,
    coarseStep,
    coarseCols: Math.ceil((cols - 1) / coarseFactor) + 1,
    coarseRows: Math.ceil((rows - 1) / coarseFactor) + 1,
    reach: lipschitz * (coarseStep * Math.SQRT2 + 2 * step),
  }
}

/** O sinal da célula grossa inteira, pelo canto de maior |d| (o primeiro, no empate); 0 = a borda pode passar por ela. */
function sinalDaCelula(a: number, b: number, c: number, d: number, reach: number): number {
  let strongest = a
  if (Math.abs(b) > Math.abs(strongest)) strongest = b
  if (Math.abs(c) > Math.abs(strongest)) strongest = c
  if (Math.abs(d) > Math.abs(strongest)) strongest = d
  return Math.abs(strongest) > reach ? Math.sign(strongest) : 0
}

/**
 * Amostra o campo na grade fina, mas só calcula de verdade perto da borda.
 * Primeiro amostra uma grade grossa; numa célula grossa em que algum canto tem
 * |d| maior que o quanto o campo consegue variar até qualquer ponto da célula
 * (mais 2 passos finos de folga), o sinal é o mesmo na célula inteira e nenhuma
 * aresta fina dali cruza a borda — as amostras finas recebem só esse sinal.
 * O resultado dá exatamente os mesmos anéis que amostrar tudo.
 */
export function sampleFloorGrid(
  compiled: CompiledFloor,
  originX: number,
  originY: number,
  cols: number,
  rows: number,
  step: number,
): Float32Array {
  const { sample, lipschitz } = compiled
  const { coarseFactor, coarseStep, coarseCols, coarseRows, reach } = montarGrade(lipschitz, originX, originY, cols, rows, step)
  const coarse = new Float32Array(coarseCols * coarseRows)
  for (let cj = 0; cj < coarseRows; cj += 1) {
    for (let ci = 0; ci < coarseCols; ci += 1) {
      coarse[cj * coarseCols + ci] = sample(originX + ci * coarseStep, originY + cj * coarseStep)
    }
  }

  const uniformSign = new Float32Array((coarseCols - 1) * (coarseRows - 1))
  for (let cj = 0; cj + 1 < coarseRows; cj += 1) {
    for (let ci = 0; ci + 1 < coarseCols; ci += 1) {
      const k = cj * coarseCols + ci
      uniformSign[cj * (coarseCols - 1) + ci] = sinalDaCelula(coarse[k], coarse[k + 1], coarse[k + coarseCols], coarse[k + coarseCols + 1], reach)
    }
  }

  const values = new Float32Array(cols * rows)
  const probe = step * SEAM_PROBE_FRACTION
  // A coluna grossa de cada coluna fina, contada uma vez (era a cada amostra).
  const colunaGrossa = new Int32Array(cols)
  for (let i = 0; i < cols; i += 1) colunaGrossa[i] = Math.min(Math.floor(i / coarseFactor), coarseCols - 2)
  for (let j = 0; j < rows; j += 1) {
    const cj = Math.min(Math.floor(j / coarseFactor), coarseRows - 2)
    const linhaGrossa = cj * (coarseCols - 1)
    const linha = j * cols
    for (let i = 0; i < cols; i += 1) {
      const sign = uniformSign[linhaGrossa + colunaGrossa[i]]
      values[linha + i] = sign !== 0 ? sign * coarseStep : sampleAcrossSeam(sample, originX + i * step, originY + j * step, probe)
    }
  }
  return values
}

/** Módulo abaixo do qual a amostra está EM CIMA de uma borda (e pode ser costura). */
const SEAM_ZERO = 1e-6
/** Distância das amostras de prova da costura, em fração do passo da grade. */
const SEAM_PROBE_FRACTION = 0.25

/**
 * COSTURA entre peças que se tocam. Na divisa de duas peças encostadas (o
 * balde enche exatamente o vão que o chão em volta deixa) a distância das duas
 * é 0, e 0 conta como fora: saía uma linha de contorno no meio do chão, que o
 * render desenha e a visão (`lib/visibility.ts`) usa como parede. Amostra em
 * cima de borda vira "dentro" quando há chão dos DOIS lados dela, na
 * horizontal ou na vertical, ou nas QUATRO diagonais (o canto onde duas
 * divisas se cruzam, em que as provas em cruz caem de novo em borda). Na borda
 * de verdade um dos lados é vazio, e ela fica como estava.
 */
function sampleAcrossSeam(sample: CompiledFloor['sample'], x: number, y: number, probe: number): number {
  const value = sample(x, y)
  if (Math.abs(value) > SEAM_ZERO || value < 0) return value
  const inside = (dx: number, dy: number): boolean => sample(x + dx * probe, y + dy * probe) < 0
  const across =
    (inside(-1, 0) && inside(1, 0)) || (inside(0, -1) && inside(0, 1)) || (inside(-1, -1) && inside(1, -1) && inside(1, 1) && inside(-1, 1))
  return across ? -SEAM_ZERO : value
}

// ---------------------------------------------------------------- por ladrilho

/**
 * POR QUE O RESULTADO É O MESMO. O chão é uma sequência de mínimos (soma) e
 * máximos (buraco). Cortar todos os valores em ±A antes ou depois dessa conta
 * dá no mesmo, então tirar do ladrilho a peça que está a mais de A dele não
 * muda nenhum valor de módulo menor que A, nem o sinal dos outros. A borda do
 * chão só lê valores de até um passo da grade, muito abaixo de A. O valor que
 * ainda assim passa de A é refeito com o chão inteiro (`exata`).
 */

/** Lado do ladrilho, em células grossas. */
const LADO_DO_LADRILHO = 4
/** Com menos peças que isto não há o que separar nem o que guardar (a tela contorna muita peça sozinha, uma por cor). */
const PECAS_PARA_LADRILHO = 3

/** O que a peça é para um ladrilho da caixa dela. */
const LONGE = 0
const NA_LISTA = 1
const COBRE = 2

/** Uma peça posta na grade: em quais ladrilhos ela conta, e como. Guardada enquanto a peça não muda. */
interface PecaNaGrade {
  readonly peca: PecaCompilada
  /** Ver `medidaFiel`. */
  readonly fiel: boolean
  readonly coluna: number
  readonly linha: number
  readonly colunas: number
  readonly linhas: number
  /** LONGE, NA_LISTA ou COBRE de cada ladrilho da caixa. */
  readonly cobertura: Uint8Array
}

/** As amostras finas de um pedaço do mapa e de que peças elas saíram. Nunca muda: chão novo troca o ladrilho por outro. */
interface Ladrilho {
  /** O que há antes da primeira peça da lista: `Infinity` = vazio, `-Infinity` = chão (uma peça de antes cobre tudo). */
  readonly fundo: number
  readonly pecas: readonly PecaNaGrade[]
  /** `false`: alguma amostra precisou do chão inteiro, e a mesma lista noutro chão pode não dar o mesmo. */
  readonly reaproveita: boolean
  /** `null`: o ladrilho inteiro tem o `sinal`. */
  readonly amostras: Float32Array | null
  readonly sinal: number
}

const SEM_PECAS: readonly PecaNaGrade[] = []
const LADRILHO_VAZIO: Ladrilho = { fundo: Infinity, pecas: SEM_PECAS, reaproveita: true, amostras: null, sinal: 1 }
const LADRILHO_CHEIO: Ladrilho = { fundo: -Infinity, pecas: SEM_PECAS, reaproveita: true, amostras: null, sinal: -1 }

/** Os ladrilhos de um contorno já feito, para o próximo que tiver a mesma grade. */
interface GradeGuardada {
  readonly chave: string
  readonly pecas: readonly PecaNaGrade[]
  readonly ladrilhos: readonly Ladrilho[]
  readonly amostras: number
}

/**
 * MEMÓRIA COM TETO (a sessão do mestre dura horas). Quatro chãos: o que a tela
 * pinta, o da visão do mestre, o da visão mandada ao jogador e o de um passo
 * atrás. Os ladrilhos iguais são os mesmos objetos nos quatro, e o uniforme não
 * ocupa nada. Passando de 4 chãos ou de 4 milhões de amostras somadas (16 MB),
 * o mais antigo sai: o mapa fechado some nos primeiros contornos do seguinte.
 */
const GRADES_GUARDADAS = 4
export const TETO_DE_AMOSTRAS_GUARDADAS = 4_000_000
const guardadas: GradeGuardada[] = []

/** Quanto está guardado agora (o teste do teto e a medição de memória leem). */
export function amostrasGuardadas(): { grades: number; amostras: number } {
  return { grades: guardadas.length, amostras: guardadas.reduce((soma, g) => soma + g.amostras, 0) }
}

function guardarGrade(nova: GradeGuardada): void {
  guardadas.push(nova)
  while (guardadas.length > GRADES_GUARDADAS || amostrasGuardadas().amostras > TETO_DE_AMOSTRAS_GUARDADAS) guardadas.shift()
}

function temRuido({ modifiers: { noise } }: FloorPiece): boolean {
  return noise !== undefined && noise.amplitude > 0 && noise.scale > 0
}

/**
 * O número desta peça nunca passa da distância de verdade até a borda dela, e
 * o sinal é certo. Só então dá para pular, pelo valor num canto, o que o corte
 * dos blocos e do polígono (`limite`) obrigava a amostrar. Ficam de fora a
 * elipse (aproximada: por dentro da achatada ela passa da distância real), o
 * corredor de largura variável, o ruído e a folga somada a um número cortado.
 */
function medidaFiel(piece: FloorPiece): boolean {
  const { shape, modifiers } = piece
  if (temRuido(piece)) return false
  const semFolga = (modifiers.rounding ?? 0) <= 0 && (modifiers.grow ?? 0) === 0
  switch (shape.kind) {
    case 'rect':
    case 'polygon':
      return true
    case 'poly':
      return semFolga || polygonDistanceFor(shape).limite === Infinity
    case 'blocos':
      return semFolga
    case 'corridor':
      return shape.points.every((p) => p.width === shape.points[0].width)
    case 'ellipse':
      return false
  }
}

/**
 * Dá para decidir pelo centro do ladrilho se a peça o cobre inteiro ou nem
 * chega nele? Só no retângulo e no polígono livre, e com o passo menor que as
 * folgas que a conta inteira usa (o descarte pela caixa e o `limite` do
 * polígono): assim o atalho nunca alcança um valor que a borda lê.
 */
function temAtalho(piece: FloorPiece, fiel: boolean, step: number): boolean {
  if (!fiel || step > CULL_MARGIN) return false
  return piece.shape.kind === 'rect' || (piece.shape.kind === 'poly' && polygonDistanceFor(piece.shape).limite > step)
}

/** Os ladrilhos da grade e as distâncias que decidem o que entra em cada um. */
interface Ladrilhagem {
  readonly grade: Grade
  readonly colunas: number
  readonly linhas: number
  readonly lado: number
  /** O A da prova acima: abaixo disto o valor do ladrilho é exato. */
  readonly alcance: number
  /** `alcance` mais um passo: as provas da costura saem um quarto de passo do ladrilho. */
  readonly margem: number
}

function ladrilhar(grade: Grade): Ladrilhagem {
  const alcance = Math.max(2 * grade.reach, CULL_MARGIN)
  return {
    grade,
    colunas: Math.ceil((grade.coarseCols - 1) / LADO_DO_LADRILHO),
    linhas: Math.ceil((grade.coarseRows - 1) / LADO_DO_LADRILHO),
    lado: LADO_DO_LADRILHO * grade.coarseStep,
    alcance,
    margem: alcance + grade.step,
  }
}

function porNaGrade(peca: PecaCompilada, { grade, colunas, linhas, lado, margem }: Ladrilhagem): PecaNaGrade {
  const { piece, bounds } = peca
  const { originX, originY, step } = grade
  const coluna = Math.max(0, Math.floor((bounds.minX - margem - originX) / lado))
  const linha = Math.max(0, Math.floor((bounds.minY - margem - originY) / lado))
  const largura = Math.max(0, Math.min(colunas - 1, Math.floor((bounds.maxX + margem - originX) / lado)) - coluna + 1)
  const altura = Math.max(0, Math.min(linhas - 1, Math.floor((bounds.maxY + margem - originY) / lado)) - linha + 1)
  const fiel = medidaFiel(piece)
  const cobertura = new Uint8Array(largura * altura).fill(NA_LISTA)
  if (temAtalho(piece, fiel, step)) {
    // Do centro ao canto do ladrilho, mais a margem: passando disto o ladrilho inteiro está de um lado só.
    const folga = margem + lado * Math.SQRT1_2
    for (let r = 0; r < altura; r += 1) {
      for (let c = 0; c < largura; c += 1) {
        const d = pieceDistance(piece, originX + (coluna + c + 0.5) * lado, originY + (linha + r + 0.5) * lado, folga + 1)
        if (d >= folga) cobertura[r * largura + c] = LONGE
        else if (d <= -folga) cobertura[r * largura + c] = COBRE
      }
    }
  }
  return { peca, fiel, coluna, linha, colunas: largura, linhas: altura, cobertura }
}

/** A peça mede o mesmo que esta? Cor, nome e piso não contam; a forma é comparada pela referência (a store é imutável). */
function mesmaMedida(a: FloorPiece, b: FloorPiece): boolean {
  if (a === b) return true
  const [m, n] = [a.modifiers, b.modifiers]
  return (
    a.shape === b.shape &&
    a.op === b.op &&
    (a.rotation ?? 0) === (b.rotation ?? 0) &&
    (m === n ||
      ((m.rounding ?? 0) === (n.rounding ?? 0) &&
        (m.grow ?? 0) === (n.grow ?? 0) &&
        m.noise?.amplitude === n.noise?.amplitude &&
        m.noise?.scale === n.noise?.scale &&
        m.noise?.seed === n.noise?.seed))
  )
}

/** Cada peça como já estava posta nesta grade guardada (`undefined` = peça nova ou mexida). */
function jaPostas(guardada: GradeGuardada, pecas: readonly PecaCompilada[]): (PecaNaGrade | undefined)[] {
  const porForma = new Map<object, PecaNaGrade[]>()
  for (const p of guardada.pecas) {
    const { shape } = p.peca.piece
    const daForma = porForma.get(shape)
    if (daForma === undefined) porForma.set(shape, [p])
    else daForma.push(p)
  }
  return pecas.map(({ piece }) => porForma.get(piece.shape)?.find((p) => mesmaMedida(p.peca.piece, piece)))
}

/** O chão guardado, na mesma grade, que mais se parece com o de agora: o de um passo atrás, e não o do jogador. */
function maisParecida(chave: string, pecas: readonly PecaCompilada[]): { guardada: GradeGuardada; postas: (PecaNaGrade | undefined)[] } | null {
  let melhor: { guardada: GradeGuardada; postas: (PecaNaGrade | undefined)[] } | null = null
  let iguais = -1
  for (const guardada of guardadas) {
    if (guardada.chave !== chave) continue
    const postas = jaPostas(guardada, pecas)
    const n = postas.filter((p) => p !== undefined).length
    if (n < iguais) continue
    melhor = { guardada, postas }
    iguais = n
  }
  return melhor
}

/** As peças de cada ladrilho, na ordem do mapa, e o fundo delas. */
function distribuir(pecas: readonly PecaNaGrade[], { colunas, linhas }: Ladrilhagem): { listas: (PecaNaGrade[] | undefined)[]; cheio: Uint8Array } {
  // Ladrilho tocado por peça de medida infiel: nenhum atalho vale nele, nem para as outras.
  const semAtalho = new Uint8Array(colunas * linhas)
  for (const p of pecas) {
    if (p.fiel) continue
    for (let r = p.linha; r < p.linha + p.linhas; r += 1) semAtalho.fill(1, r * colunas + p.coluna, r * colunas + p.coluna + p.colunas)
  }
  const listas = new Array<PecaNaGrade[] | undefined>(colunas * linhas)
  const cheio = new Uint8Array(colunas * linhas)
  for (const p of pecas) {
    for (let r = 0; r < p.linhas; r += 1) {
      for (let c = 0; c < p.colunas; c += 1) {
        const t = (p.linha + r) * colunas + p.coluna + c
        const como = semAtalho[t] === 1 ? NA_LISTA : p.cobertura[r * p.colunas + c]
        if (como === LONGE) continue
        if (como === COBRE) {
          // Cobre o ladrilho inteiro: o que veio antes não aparece mais.
          listas[t] = undefined
          cheio[t] = p.peca.piece.op === 'add' ? 1 : 0
          continue
        }
        const lista = listas[t]
        if (lista === undefined) listas[t] = [p]
        else lista.push(p)
      }
    }
  }
  return { listas, cheio }
}

function serve(guardado: Ladrilho, fundo: number, pecas: readonly PecaNaGrade[]): boolean {
  if (!guardado.reaproveita || guardado.fundo !== fundo || guardado.pecas.length !== pecas.length) return false
  for (let i = 0; i < pecas.length; i += 1) if (guardado.pecas[i] !== pecas[i]) return false
  return true
}

/** As amostras finas (e as células grossas) que são de cada ladrilho: a última coluna e a última linha ficam com a sobra. */
function faixaDoLadrilho(indice: number, coarse: number, finas: number, fator: number): { grossa0: number; grossa1: number; fina0: number; fina1: number } {
  const grossa0 = indice * LADO_DO_LADRILHO
  const grossa1 = Math.min(coarse - 1, grossa0 + LADO_DO_LADRILHO)
  return { grossa0, grossa1, fina0: grossa0 * fator, fina1: grossa1 === coarse - 1 ? finas : grossa1 * fator }
}

/** Os cantos das células grossas de um ladrilho (só de trabalho). */
const cantos = new Float32Array((LADO_DO_LADRILHO + 1) * (LADO_DO_LADRILHO + 1))

/** A mesma conta de `sampleFloorGrid` num ladrilho só, com as peças dele. */
function amostrarLadrilho(coluna: number, linha: number, fundo: number, pecas: readonly PecaNaGrade[], ladrilhagem: Ladrilhagem, chaoInteiro: CompiledFloor['sample']): Ladrilho {
  const { grade, alcance } = ladrilhagem
  const { originX, originY, step, coarseFactor, coarseStep, reach } = grade
  const h = faixaDoLadrilho(coluna, grade.coarseCols, grade.cols, coarseFactor)
  const v = faixaDoLadrilho(linha, grade.coarseRows, grade.rows, coarseFactor)
  const medir = (x: number, y: number, ate: number): number => {
    let d = fundo
    for (const p of pecas) d = comAPeca(d, p.peca, x, y, ate)
    return d
  }
  const daqui = (x: number, y: number): number => medir(x, y, 0)
  // Só com todas fiéis o canto pode olhar mais longe que o `limite` do polígono: é o que poupa o miolo da sala grande.
  const ateOCanto = pecas.every((p) => p.fiel) ? alcance : 0
  const larguraDosCantos = LADO_DO_LADRILHO + 1
  for (let cj = v.grossa0; cj <= v.grossa1; cj += 1) {
    for (let ci = h.grossa0; ci <= h.grossa1; ci += 1) {
      cantos[(cj - v.grossa0) * larguraDosCantos + ci - h.grossa0] = medir(originX + ci * coarseStep, originY + cj * coarseStep, ateOCanto)
    }
  }

  const largura = h.fina1 - h.fina0
  const amostras = new Float32Array(largura * (v.fina1 - v.fina0))
  const probe = step * SEAM_PROBE_FRACTION
  let reaproveita = true
  let sinalDoLadrilho: number | null = null
  let uniforme = true
  for (let cj = v.grossa0; cj < v.grossa1; cj += 1) {
    const j0 = cj * coarseFactor
    const j1 = cj === grade.coarseRows - 2 ? grade.rows : j0 + coarseFactor
    for (let ci = h.grossa0; ci < h.grossa1; ci += 1) {
      const i0 = ci * coarseFactor
      const i1 = ci === grade.coarseCols - 2 ? grade.cols : i0 + coarseFactor
      const k = (cj - v.grossa0) * larguraDosCantos + ci - h.grossa0
      let [a, b, c, d] = [cantos[k], cantos[k + 1], cantos[k + larguraDosCantos], cantos[k + larguraDosCantos + 1]]
      if (Math.max(a, b, c, d) >= alcance && Math.min(a, b, c, d) <= -alcance) {
        // Dois cantos além do alcance com sinais opostos: qual é o mais forte, só o chão inteiro sabe.
        const exato = (x: number, y: number): number => Math.fround(chaoInteiro(originX + x * coarseStep, originY + y * coarseStep))
        ;[a, b, c, d] = [exato(ci, cj), exato(ci + 1, cj), exato(ci, cj + 1), exato(ci + 1, cj + 1)]
        reaproveita = false
      }
      const sinal = sinalDaCelula(a, b, c, d, reach)
      if (sinalDoLadrilho === null) sinalDoLadrilho = sinal
      uniforme = uniforme && sinal !== 0 && sinal === sinalDoLadrilho
      for (let j = j0; j < j1; j += 1) {
        const linhaFina = (j - v.fina0) * largura - h.fina0
        if (sinal !== 0) {
          amostras.fill(sinal * coarseStep, linhaFina + i0, linhaFina + i1)
          continue
        }
        const y = originY + j * step
        for (let i = i0; i < i1; i += 1) {
          const x = originX + i * step
          let valor = sampleAcrossSeam(daqui, x, y, probe)
          if (Math.abs(valor) >= alcance) {
            valor = sampleAcrossSeam(chaoInteiro, x, y, probe)
            reaproveita = false
          }
          amostras[linhaFina + i] = valor
        }
      }
    }
  }
  return uniforme ? { fundo, pecas, reaproveita, amostras: null, sinal: sinalDoLadrilho ?? 1 } : { fundo, pecas, reaproveita, amostras, sinal: 0 }
}

/** Os ladrilhos de volta numa grade só. */
function juntar(ladrilhos: readonly Ladrilho[], { grade, colunas, linhas }: Ladrilhagem): Float32Array {
  const { cols, rows, coarseFactor, coarseStep } = grade
  const values = new Float32Array(cols * rows).fill(coarseStep)
  for (let r = 0; r < linhas; r += 1) {
    const v = faixaDoLadrilho(r, grade.coarseRows, rows, coarseFactor)
    for (let c = 0; c < colunas; c += 1) {
      const { amostras, sinal } = ladrilhos[r * colunas + c]
      if (amostras === null && sinal > 0) continue
      const h = faixaDoLadrilho(c, grade.coarseCols, cols, coarseFactor)
      const largura = h.fina1 - h.fina0
      for (let j = v.fina0; j < v.fina1; j += 1) {
        const linhaFina = j * cols + h.fina0
        if (amostras === null) {
          values.fill(-coarseStep, linhaFina, linhaFina + largura)
          continue
        }
        const daqui = (j - v.fina0) * largura
        for (let i = 0; i < largura; i += 1) values[linhaFina + i] = amostras[daqui + i]
      }
    }
  }
  return values
}

function caixaFinita(b: Bounds): boolean {
  return Number.isFinite(b.minX) && Number.isFinite(b.minY) && Number.isFinite(b.maxX) && Number.isFinite(b.maxY)
}

/** As amostras do chão na grade, por ladrilho quando ele vem em peças. Dá os mesmos anéis que `sampleFloorGrid`. */
export function amostrasDoChao(compiled: CompiledFloor, originX: number, originY: number, cols: number, rows: number, step: number): Float32Array {
  const { pecas, sample, lipschitz } = compiled
  // Caixa que não é número (arquivo torto): a conta simples, que dá o que sempre deu.
  if (pecas === undefined || pecas.length < PECAS_PARA_LADRILHO || !pecas.every((p) => caixaFinita(p.bounds))) {
    return sampleFloorGrid(compiled, originX, originY, cols, rows, step)
  }
  const ladrilhagem = ladrilhar(montarGrade(lipschitz, originX, originY, cols, rows, step))
  const chave = [originX, originY, cols, rows, step, lipschitz].join('|')
  const anterior = maisParecida(chave, pecas)
  const naGrade = pecas.map((peca, i) => anterior?.postas[i] ?? porNaGrade(peca, ladrilhagem))
  const { listas, cheio } = distribuir(naGrade, ladrilhagem)
  let total = 0
  const ladrilhos = Array.from(listas, (lista, t): Ladrilho => {
    if (lista === undefined) return cheio[t] === 1 ? LADRILHO_CHEIO : LADRILHO_VAZIO
    const fundo = cheio[t] === 1 ? -Infinity : Infinity
    const guardado = anterior?.guardada.ladrilhos[t]
    const ladrilho =
      guardado !== undefined && serve(guardado, fundo, lista)
        ? guardado
        : amostrarLadrilho(t % ladrilhagem.colunas, Math.floor(t / ladrilhagem.colunas), fundo, lista, ladrilhagem, sample)
    total += ladrilho.amostras?.length ?? 0
    return ladrilho
  })
  guardarGrade({ chave, pecas: naGrade, ladrilhos, amostras: total })
  return juntar(ladrilhos, ladrilhagem)
}
