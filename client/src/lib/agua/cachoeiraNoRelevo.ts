/**
 * A CACHOEIRA DO RELEVO (30/12/2026): onde o rio desce um andar, a mesma cortina do abismo (`cachoeira.ts`) cai no rumo da corrente. O
 * mestre anda pela linha inteira do rio; a jogadora, só pelos trechos do recorte dela e pela malha do que ela já viu. Pura.
 */
import type { RelevoDePe } from '../../regras/relevo/dePe'
import { celulaEm, type MalhaDoRelevo } from '../../regras/relevo/malha'
import { quedasNaLinha } from '../../regras/relevo/agua'
import type { Agua } from '../../types/map'
import { jeitoDaQueda, PASSO_DA_CACHOEIRA, rgb01, type ColunaDaQueda, type Cortina } from './cachoeira'
import { ehAguaDeEsgoto } from './corpos'
import { larguraDoRio } from './dados'
import { curvaGuardada } from './forma'

/** Quanto a cortina passa do pé da queda, em casas: é onde a espuma bate e a névoa sobe. */
export const DEPOIS_DO_PE = 1.1
/** A queda mais curta que ainda se vê, em casas. */
const MENOR_QUEDA = 0.9

/** Quantas colunas a névoa ganha de cada lado da queda. */
const NEVOA_DOS_LADOS = 3

const SEM_QUEDAS: readonly Cortina[] = []
const daMalha = new WeakMap<MalhaDoRelevo, { readonly aguas: readonly Agua[]; readonly quedas: readonly Cortina[] }>()

/** As quedas do andar. A mesma malha com as mesmas águas devolve a MESMA lista: o palco e o som perguntam a cada mudança do mapa. */
export function quedasDoAndar(relevo: RelevoDePe | undefined, grid: number, aguas: readonly Agua[] | undefined): readonly Cortina[] {
  if (relevo === undefined || aguas === undefined) return SEM_QUEDAS
  const pronta = daMalha.get(relevo.malha)
  if (pronta !== undefined && pronta.aguas === aguas) return pronta.quedas
  const quedas = relevo.malha.agua.includes(1) ? quedasDosRios(relevo.malha, relevo.grade, grid, aguas) : SEM_QUEDAS
  daMalha.set(relevo.malha, { aguas, quedas })
  return quedas
}

/** A célula em que o rio corre: no relevo, a que ele cavou; na caverna, a aberta (`quedasDaCena.ts`). */
export type OndeCorre = (q: number) => boolean

/** As quedas de cada rio. `grade` = px de mundo por quadrado do relevo; `grid` = a casa do mapa. */
export function quedasDosRios(M: MalhaDoRelevo, grade: number, grid: number, aguas: readonly Agua[], corre: OndeCorre = (q) => M.agua[q] === 1): Cortina[] {
  return aguas.flatMap((agua) => {
    if (agua.tipo !== 'rio') return []
    const linhas = agua.recorte === undefined ? [curvaGuardada(agua, grid)] : (agua.recorte.trechos ?? []).map((t) => t.pontos)
    return linhas.flatMap((xy) => quedasNaLinha(M, xy, grade, corre).flatMap((queda) => cortinaDaQueda(M, grade, grid, agua, corre, [queda.de[0] * grade, queda.de[1] * grade], [queda.ate[0] * grade, queda.ate[1] * grade])))
  })
}

function cortinaDaQueda(M: MalhaDoRelevo, grade: number, grid: number, agua: Agua, corre: OndeCorre, de: readonly [number, number], ate: readonly [number, number]): Cortina[] {
  const comprida = Math.hypot(ate[0] - de[0], ate[1] - de[1])
  if (comprida < 1e-6) return []
  const [ux, uy] = [(ate[0] - de[0]) / comprida, (ate[1] - de[1]) / comprida]
  // De través, à esquerda de quem olha a queda de frente. Com a corrente para baixo na tela dá o x de sempre.
  const [lx, ly] = [uy, -ux]
  const centro = de[0] * lx + de[1] * ly
  const topo = de[0] * ux + de[1] * uy
  const descida = Math.max(comprida, grid * MENOR_QUEDA)
  const meia = (larguraDoRio(agua) * grid) / 2
  const passo = grid * PASSO_DA_CACHOEIRA
  const colunas: ColunaDaQueda[] = []
  const celula = (x: number): number => {
    const y = topo + comprida / 2
    const q = celulaEm(M, (lx * x + ux * y) / grade, (ly * x + uy * y) / grade)
    return q >= 0 && (M.conhecido === undefined || M.conhecido[q] === 1) ? q : -1
  }
  const naAgua = (x: number): boolean => celula(x) >= 0 && corre(celula(x))
  const n = Math.ceil(meia / passo)
  for (let k = -n; k <= n; k += 1) {
    const x = centro + k * passo
    if (naAgua(x)) colunas.push({ x, topo, queda: descida + grid * DEPOIS_DO_PE, comAgua: true })
  }
  if (colunas.length < 2) return []
  const jeito = jeitoDaQueda(agua)
  // Na curva só uma parte da largura cai. A lava se desfaz nas beiras (`quedaDeLava`): as dela são as dessa parte.
  const [x0, x1] = [colunas[0].x, colunas[colunas.length - 1].x]
  const lugar = agua.liquido === 'lava' || jeito.viva !== undefined ? { centro: (x0 + x1) / 2, meia: (x1 - x0) / 2 } : { centro, meia }
  // A névoa passa dos lados da água, só por onde quem vê já conhece.
  if ((jeito.viva?.[1] ?? 0) > 0) {
    for (let k = 1; k <= NEVOA_DOS_LADOS && celula(x0 - k * passo) >= 0; k += 1) colunas.unshift({ x: x0 - k * passo, topo, queda: descida + grid * DEPOIS_DO_PE, comAgua: false })
    for (let k = 1; k <= NEVOA_DOS_LADOS && celula(x1 + k * passo) >= 0; k += 1) colunas.push({ x: x1 + k * passo, topo, queda: descida + grid * DEPOIS_DO_PE, comAgua: false })
  }
  return [{ tipo: 'cortina', aguaId: agua.id, cor: rgb01(agua.cor), esgoto: ehAguaDeEsgoto(agua), descida, ...lugar, colunas, rumo: [ux, uy], ...jeito }]
}

/** O lugar no mapa de um ponto da cortina: `x` de través e `y` no rumo da queda. */
export function noMapaDaCortina({ rumo = [0, 1] }: Pick<Cortina, 'rumo'>, x: number, y: number): readonly [number, number] {
  const [ux, uy] = rumo
  return [uy * x + ux * y, -ux * x + uy * y]
}

/** O lugar da queda para quem ouve: o meio dela e a largura, de través. A distância conta da beira: a cachoeira larga soa inteira em volta. */
export function lugarDoSom(c: Cortina): { readonly x: number; readonly y: number; readonly width: number; readonly height: number } {
  const [x, y] = meioDaCortina(c)
  const [ux, uy] = c.rumo ?? [0, 1]
  return { x, y, width: Math.abs(uy) * 2 * c.meia, height: Math.abs(ux) * 2 * c.meia }
}

/** O meio da queda, em px de mundo. */
export function meioDaCortina(c: Cortina): readonly [number, number] {
  return noMapaDaCortina(c, c.centro, (c.colunas[0]?.topo ?? 0) + c.descida / 2)
}
