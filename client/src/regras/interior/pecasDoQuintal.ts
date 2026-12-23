import type { TipoMobilia } from '../../types/map'
import { naFaceDa, type Ret, temParede } from './baseDaSala'
import type { Colocada } from './colocacao'
import { type Lado, LADOS, OPOSTO } from './gradeDaSala'
import { naFaixaDa } from './grupoDoQuarto'
import { marcar, voltarA } from './pecasDaAdega'
import { type ArLivre, ateAEntrada, cabeNaConta, noChaoEm, soltoEm } from './pecasDoArLivre'
import { pegadaLocal, type PontoLocal } from './salao'

/*
 * AS PEÇAS DO QUINTAL (22/12/2026, item 17) que não ficam de costas numa parede: o poço ao pé do muro, os canteiros da
 * horta num bloco só, a cerca em volta dela e os canteiros em cruz do jardim. As regras (QU-1 a QU-14) estão em
 * `docs/design/referencias-casas/quintal.md`. Quem chama: `arrumacaoQuintal.ts`.
 */

/** O canto do fundo em que o bloco se encosta. */
export type CantoDoFundo = 'oeste' | 'leste'

/** Entre um canteiro da horta e outro, e entre a horta e o muro. */
const RUA_DA_HORTA = 0.15
const HORTA_DO_MURO = 0.12
/** QU-2: o poço fica a isto do muro, com o meio a 1,5 ou mais do meio do quintal e a 2 ou mais da porta. */
const POCO_DO_MURO = 0.25
const POCO_DO_MEIO = 1.5
const POCO_DA_PORTA = 2
const PASSO_DO_POCO = 0.5
/** Quanto pesa contra o poço cada casa da grade que ele pega além de 2 ao longo do muro: torto na grade, ele toma o lugar da mesa e da lenha. */
const PENA_DA_CASA_A_MAIS = 1.5
/** QU-2: a casa livre na frente do poço. */
const FRENTE_DO_POCO = 1
/** A cerca corre a isto da horta, e deixa a passagem de 1 casa ou mais. */
const CERCA_DA_HORTA = 0.12
const PASSAGEM_DA_CERCA = 1
/** O máximo de cercas: acima disso o quintal vira um curral. */
const MAXIMO_DE_CERCAS = 3

const meioDaSala = (a: ArLivre): PontoLocal => ({ x: (a.limite.x1 + a.limite.x2) / 2, y: (a.limite.y1 + a.limite.y2) / 2 })

/** QU-2: o poço ao pé de um muro, na metade da porta, nunca no meio do quintal. */
export function pocoNoMuro(a: ArLivre): { col: Colocada; ret: Ret } | null {
  const { w, h } = pegadaLocal(a.s, 'poco', 'norte')
  const meio = meioDaSala(a)
  const lugares: { readonly lado: Lado; readonly ao: number; readonly nota: number }[] = []
  for (const lado of LADOS) {
    const [de, ate] = lado === 'norte' || lado === 'sul' ? [a.limite.x1, a.limite.x2] : [a.limite.y1, a.limite.y2]
    for (let ao = de + w / 2 + POCO_DO_MURO; ao <= ate - w / 2 - POCO_DO_MURO + 1e-6; ao += PASSO_DO_POCO) {
      if (!temParede(a, lado, ao - w / 2, ao + w / 2)) continue
      const c = naFaceDa(a, lado, ao, POCO_DO_MURO + h / 2)
      const daPorta = ateAEntrada(a, lado, ao)
      if (Math.hypot(c.x - meio.x, c.y - meio.y) < POCO_DO_MEIO || daPorta < POCO_DA_PORTA) continue
      const casas = Math.ceil(ao + w / 2 - 1e-6) - Math.floor(ao - w / 2 + 1e-6)
      lugares.push({ lado, ao, nota: -0.6 * daPorta + 1.5 * a.cena.sorte() - PENA_DA_CASA_A_MAIS * Math.max(0, casas - 2) })
    }
  }
  lugares.sort((p, q) => q.nota - p.nota)
  for (const { lado, ao } of lugares) {
    const posto = soltoEm(a, { peca: a.cena.variante.principal, tipo: 'poco', centro: naFaceDa(a, lado, ao, POCO_DO_MURO + h / 2), costas: lado, volta: 0, firme: true })
    if (posto === null) continue
    a.livres.push(naFaixaDa(a, lado, ao - w / 2, ao + w / 2, POCO_DO_MURO + h, POCO_DO_MURO + h + FRENTE_DO_POCO))
    return posto
  }
  return null
}

export interface Bloco {
  readonly rets: readonly Ret[]
  readonly caixa: Ret
  readonly canto: CantoDoFundo
}

const caixaDe = (rets: readonly Ret[]): Ret => ({
  x1: Math.min(...rets.map((r) => r.x1)),
  y1: Math.min(...rets.map((r) => r.y1)),
  x2: Math.max(...rets.map((r) => r.x2)),
  y2: Math.max(...rets.map((r) => r.y2)),
})

export interface FormaDoBloco {
  readonly colunas: number
  readonly linhas: number
}

/** As formas do bloco, da pedida para as menores: a horta é sempre um retângulo cheio, sem canteiro faltando no canto. */
function formasAte({ colunas, linhas }: FormaDoBloco): FormaDoBloco[] {
  const out: FormaDoBloco[] = []
  for (let l = linhas; l >= 1; l -= 1) for (let c = colunas; c >= 1; c -= 1) out.push({ colunas: c, linhas: l })
  return out.sort((p, q) => q.colunas * q.linhas - p.colunas * p.linhas)
}

/** QU-3: a horta num bloco só, no canto do fundo, com os canteiros costas com costas e uma rua fina entre eles. */
export function blocoDaHorta(a: ArLivre, o: FormaDoBloco & { readonly tipo: TipoMobilia; readonly peca: string; readonly canto: CantoDoFundo; readonly deLado: boolean }): Bloco | null {
  const costas: Lado = o.deLado ? 'oeste' : 'norte'
  const { w, h } = pegadaLocal(a.s, o.tipo, costas)
  const L = a.limite
  for (const forma of formasAte(o)) {
    const marca = marcar(a)
    const rets: Ret[] = []
    for (let n = 0; n < forma.colunas * forma.linhas; n += 1) {
      const dx = HORTA_DO_MURO + w / 2 + (n % forma.colunas) * (w + RUA_DA_HORTA)
      const dy = HORTA_DO_MURO + h / 2 + Math.floor(n / forma.colunas) * (h + RUA_DA_HORTA)
      const posto = noChaoEm(a, o.peca, o.tipo, { x: o.canto === 'oeste' ? L.x1 + dx : L.x2 - dx, y: L.y1 + dy }, costas)
      if (posto === null) break
      rets.push(posto.ret)
    }
    if (rets.length === forma.colunas * forma.linhas) return { rets, caixa: caixaDe(rets), canto: o.canto }
    voltarA(a, marca)
  }
  return null
}

/** QU-4: a cerca nos dois lados abertos da horta, a partir do muro, com a passagem no canto de dentro. */
export function cercar(a: ArLivre, b: Bloco): number {
  const { w: comprida, h: fina } = pegadaLocal(a.s, 'cerca', 'norte')
  const k = b.caixa
  const [L, oeste] = [a.limite, b.canto === 'oeste']
  const lugares: { readonly centro: PontoLocal; readonly costas: Lado }[] = []
  const largura = oeste ? k.x2 - L.x1 : L.x2 - k.x1
  const daFrente = Math.floor((largura + comprida / 2 - PASSAGEM_DA_CERCA) / comprida)
  for (let n = 0; n < daFrente; n += 1) {
    const dx = (n + 0.5) * comprida
    lugares.push({ centro: { x: oeste ? L.x1 + dx : L.x2 - dx, y: k.y2 + CERCA_DA_HORTA + fina / 2 }, costas: 'norte' })
  }
  const doLado = Math.floor((k.y2 - L.y1 + 0.3) / comprida)
  for (let n = 0; n < doLado; n += 1) {
    lugares.push({ centro: { x: oeste ? k.x2 + CERCA_DA_HORTA + fina / 2 : k.x1 - CERCA_DA_HORTA - fina / 2, y: L.y1 + (n + 0.5) * comprida }, costas: oeste ? 'leste' : 'oeste' })
  }
  let postas = 0
  for (const { centro, costas } of lugares) {
    if (postas >= MAXIMO_DE_CERCAS) break
    if (soltoEm(a, { peca: 'cerca', tipo: 'cerca', centro, costas, volta: 0 }) !== null) postas += 1
  }
  return postas
}

/** QU-11: os canteiros iguais em volta da peça do meio, um por quadrante, com os dois caminhos em cruz entre eles. */
export function canteirosEmCruz(a: ArLivre, meio: PontoLocal, caminho: number, deLado: boolean): Ret[] {
  const costas: Lado = deLado ? 'oeste' : 'norte'
  const { w, h } = pegadaLocal(a.s, 'canteiroDeFlores', costas)
  const L = a.limite
  // Entre o caminho e o muro: o canteiro fica no meio do que sobra, e nunca passa da metade da cruz.
  const longeDe = (metade: number, lado: number, minimo: number): number => Math.max(minimo + lado / 2, Math.min(metade - lado / 2 - HORTA_DO_MURO, minimo + lado / 2 + 0.6))
  const dx = longeDe(Math.min(meio.x - L.x1, L.x2 - meio.x), w, caminho)
  const dy = longeDe(Math.min(meio.y - L.y1, L.y2 - meio.y), h, caminho)
  const rets: Ret[] = []
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
    const posto = noChaoEm(a, 'canteiros', 'canteiroDeFlores', { x: meio.x + sx * dx, y: meio.y + sy * dy }, sy < 0 ? costas : OPOSTO[costas])
    if (posto !== null) rets.push(posto.ret)
  }
  return rets
}

/** A peça solta a `folga` de um dos 4 lados de `de` (o cepo junto da lenha, a mesa diante da churrasqueira), virada para ela. */
export function pertoDe(a: ArLivre, peca: string, tipo: TipoMobilia, de: Ret, folga: number, ate = a.alvo): Ret | null {
  if (!cabeNaConta(a, tipo, ate)) return null
  const inicio = Math.floor(a.cena.sorte() * 4)
  for (let k = 0; k < 4; k += 1) {
    const lado = LADOS[(inicio + k) % 4]
    const { w, h } = pegadaLocal(a.s, tipo, OPOSTO[lado])
    const [mx, my] = [(de.x1 + de.x2) / 2, (de.y1 + de.y2) / 2]
    const centro: PontoLocal =
      lado === 'norte' ? { x: mx, y: de.y1 - folga - h / 2 } : lado === 'sul' ? { x: mx, y: de.y2 + folga + h / 2 } : lado === 'oeste' ? { x: de.x1 - folga - w / 2, y: my } : { x: de.x2 + folga + w / 2, y: my }
    const posto = soltoEm(a, { peca, tipo, centro, costas: OPOSTO[lado], volta: 0 })
    if (posto !== null) return posto.ret
  }
  return null
}
