import type { TipoMobilia } from '../../types/map'
import { usoDoObjeto } from '../../lib/mobilia/usoDoObjeto'
import { AREA_PEQUENA, aoLongoNorteSul, FOLGA_DO_CANTO, naFaceDa, ocupado, porExato, type Ret, sobrepoe, temParede } from './baseDaSala'
import { type Colocada, desfazer } from './colocacao'
import { type Lado, LADOS, OPOSTO } from './gradeDaSala'
import { naFaixaDa, passagemLivre } from './grupoDoQuarto'
import type { ArrumacaoDaAdega, VarianteDoInterior } from './modelos'
import { COLA, colarAoLado, type ComPortas, distanciaEntreRets, encostar, naFrenteDaPorta, type Posta } from './pecasDoBanheiro'
import { pegadaLocal, type PontoLocal } from './salao'

/*
 * AS PEÇAS DA ADEGA (20/12/2026): a peça de costas numa parede num lugar exato, com a boca livre (A-1, A-11); a FILEIRA
 * de peças coladas ao longo de uma parede (A-2: os barris deitados, as garrafeiras); a MESA DE PROVAR com os assentos
 * e a volta livre (A-7); e o MONTE do canto (A-12, A-15: os potes, os sacos e as caixas amontoados), de
 * `docs/design/referencias-casas/adega.md` §4. Tudo no quadro LOCAL de `salao.ts` e em posição de verdade (`porExato`).
 * Quem chama: `arrumacaoAdega.ts` e, desde 20/12/2026, `arrumacaoOficina.ts` (por isso pedem só `ComPortas`).
 */

/** O estado de uma tentativa na adega: o das peças de parede (`ComPortas`), mais o que é só da adega. */
export interface Adega extends ComPortas {
  readonly arrumacao: ArrumacaoDaAdega
  readonly variante: VarianteDoInterior
}

/** Os lugares da fileira que não servem andam de quarto em quarto de casa (a porta no meio da parede). */
const PASSO = 0.25
/** A folga das contas de limite. */
const LONGE = 1e-6
/** Entre a mesa e o assento dela (a cadeira colada, virada para a mesa). */
const DA_MESA = 0.06

/** A chave do lugar de um firme (o que falhou no mundo não volta ali nesta tentativa do fundo). */
export const lugarDe = (tipo: TipoMobilia, lado: Lado, ao: number): string => `${tipo}@${lado}@${ao.toFixed(2)}`

/** O comprimento ao longo da parede `lado` e o fundo, com as costas do desenho para `costas`. */
export function medidaDe(a: ComPortas, tipo: TipoMobilia, lado: Lado, costas: Lado = lado): { comprido: number; fundo: number } {
  const { w, h } = pegadaLocal(a.s, tipo, costas)
  return aoLongoNorteSul(lado) ? { comprido: w, fundo: h } : { comprido: h, fundo: w }
}

/** As faces das duas paredes que ladeiam a parede `lado` (o começo e o fim de `ao`). */
export function pontasDaParede(a: ComPortas, lado: Lado): readonly [number, number] {
  return aoLongoNorteSul(lado) ? [a.limite.x1, a.limite.x2] : [a.limite.y1, a.limite.y2]
}

export interface NaParedeDaAdega {
  /** A faixa livre na frente (a boca do barril, a frente da garrafeira, o corredor da fileira, o pé da escada). */
  readonly frente: number
  /** O foco: o lugar que falhou no mundo não volta, e a conferência no mundo fica para o fim da tentativa. */
  readonly firme?: boolean
  /**
   * As costas do desenho, quando não são a parede: o `barrilNoCavalete` do catálogo está de lado no desenho (o eixo é a
   * largura, adega-lote2/README), e a cabeça de trás só fica na parede girado 90°.
   */
  readonly costas?: Lado
}

/** A peça de costas na parede `lado`, com o meio em `ao`, fora do arco das portas e com a frente livre; `null` = não cabe ali. */
export function naParedeEm(a: ComPortas, peca: string, tipo: TipoMobilia, lado: Lado, ao: number, o: NaParedeDaAdega): Posta | null {
  const costas = o.costas ?? lado
  const { comprido, fundo } = medidaDe(a, tipo, lado, costas)
  const lugar = lugarDe(tipo, lado, ao)
  if (o.firme === true && a.fora.has(lugar)) return null
  const [f0, f1] = pontasDaParede(a, lado)
  if (ao - comprido / 2 < f0 - LONGE || ao + comprido / 2 > f1 + LONGE) return null
  if (!temParede(a, lado, ao - comprido / 2, ao + comprido / 2)) return null
  const corpo = naFaixaDa(a, lado, ao - comprido / 2, ao + comprido / 2, 0, fundo)
  if (naFrenteDaPorta(a, corpo)) return null
  const livre = o.frente > 0 ? naFaixaDa(a, lado, ao - comprido / 2, ao + comprido / 2, fundo, fundo + o.frente) : null
  if (livre !== null && !passagemLivre(a, livre)) return null
  // A chegada pela frente; a peça pequena também pelos lados.
  const chegada = comprido * fundo <= AREA_PEQUENA ? LADOS.filter((l) => l !== lado) : [OPOSTO[lado]]
  const col = porExato(a, peca, tipo, naFaceDa(a, lado, ao, fundo / 2), costas, { ...(costas === lado ? { encosta: true } : {}), chegada })
  if (col === null) return null
  if (o.firme !== true && !a.deEmPe()) {
    desfazer(a.s.e, col)
    a.pegadas.delete(col)
    return null
  }
  if (livre !== null) a.livres.push(livre)
  if (o.firme === true) a.lugaresFirmes.push(lugar)
  return { col, lado, ao, comprido, fundo, ret: corpo }
}

export interface PedidoDaFileira extends NaParedeDaAdega {
  /** A ponta de onde a fileira começa: -1 = a do começo de `ao` (o norte ou o oeste), 1 = a do fim. */
  readonly de: -1 | 1
  readonly quantas: number
  /** Ainda cabe mais uma peça (o alvo e o teto da régua). */
  readonly cabe: () => boolean
  /**
   * Os tipos da `k`-ésima peça posta, na ordem, com a mesma pegada de `tipo` (3ª volta, `lote2DaAdega.ts`: as 2 camadas
   * na ponta do fundo da fileira, senão o barril deitado; os módulos A-B-C da garrafeira); ausente = só `tipo`.
   */
  readonly tipoDa?: (k: number) => readonly TipoMobilia[]
}

/**
 * A-2: a fileira de peças coladas, todas no mesmo sentido, ao longo da parede `lado`, a partir de uma ponta; o lugar que
 * não serve (o arco de uma porta, a boca de outra peça) é pulado de `PASSO` em `PASSO`. Devolve as postas.
 */
export function fileira(a: ComPortas, peca: string, tipo: TipoMobilia, lado: Lado, o: PedidoDaFileira): Posta[] {
  const { comprido } = medidaDe(a, tipo, lado, o.costas ?? lado)
  const [f0, f1] = pontasDaParede(a, lado)
  const sentido = -o.de
  const out: Posta[] = []
  let ao = o.de === -1 ? f0 + FOLGA_DO_CANTO + comprido / 2 : f1 - FOLGA_DO_CANTO - comprido / 2
  while (out.length < o.quantas && o.cabe() && ao - comprido / 2 >= f0 - LONGE && ao + comprido / 2 <= f1 + LONGE) {
    let posta: Posta | null = null
    for (const t of o.tipoDa?.(out.length) ?? [tipo]) if (posta === null) posta = naParedeEm(a, peca, t, lado, ao, o)
    if (posta === null) ao += sentido * PASSO
    else {
      out.push(posta)
      ao += sentido * (comprido + COLA)
    }
  }
  return out
}

/** O ponto de volta de uma tentativa: quantas peças, faixas livres e lugares firmes havia. */
export interface MarcaDaAdega {
  readonly pecas: number
  readonly livres: number
  readonly firmes: number
}

export const marcar = (a: ComPortas): MarcaDaAdega => ({ pecas: a.s.e.colocadas.length, livres: a.livres.length, firmes: a.lugaresFirmes.length })

/** Volta a adega à marca: as peças postas depois dela saem, com as faixas livres e os lugares firmes delas. */
export function voltarA(a: ComPortas, m: MarcaDaAdega): void {
  desfazerTodas(a, a.s.e.colocadas.slice(m.pecas).reverse())
  a.livres.length = m.livres
  a.lugaresFirmes.length = m.firmes
}

/** Desfaz as peças postas. */
export function desfazerTodas(a: ComPortas, cols: readonly Colocada[]): void {
  for (const c of cols) {
    desfazer(a.s.e, c)
    a.pegadas.delete(c)
  }
}

export interface PedidoDaMesa {
  readonly peca: string
  /** Os tipos de mesa, na ordem (a de seis com os lugares desenhados não pede assento). */
  readonly tipos: readonly TipoMobilia[]
  readonly assento: { readonly peca: string; readonly tipo: TipoMobilia }
  /** Cabem os 2 assentos na régua (senão, a mesa vai sem eles). */
  readonly comAssentos: boolean
  /** Os pares de lados dos assentos, na ordem (a cave quer os bancos dos lados, com o lado do tonel livre). */
  readonly pares: readonly (readonly [Lado, Lado])[]
  /** Os centros para a mesa de `w` x `h`, na ordem da preferência. */
  readonly centros: (w: number, h: number) => readonly PontoLocal[]
  /** A volta livre de cada lado que fica na adega (A-7). */
  readonly volta: number
  /** A mesa (o retângulo dela) serve ali: perto do tonel ou da fileira. */
  readonly serve: (r: Ret) => boolean
}

/** Os pares de lados opostos: o do lado comprido da mesa primeiro. */
export const PARES_DOS_ASSENTOS: readonly (readonly [Lado, Lado])[] = [
  ['norte', 'sul'],
  ['oeste', 'leste'],
]

/** As faixas da volta da mesa, de cada lado, cortadas nas faces das paredes (o lado que sai da adega não pede volta). */
function voltaDa(a: ComPortas, r: Ret, volta: number): Ret[] {
  const L = a.limite
  const faixas: Ret[] = [
    { x1: r.x1, y1: Math.max(L.y1, r.y1 - volta), x2: r.x2, y2: r.y1 },
    { x1: r.x1, y1: r.y2, x2: r.x2, y2: Math.min(L.y2, r.y2 + volta) },
    { x1: Math.max(L.x1, r.x1 - volta), y1: r.y1, x2: r.x1, y2: r.y2 },
    { x1: r.x2, y1: r.y1, x2: Math.min(L.x2, r.x2 + volta), y2: r.y2 },
  ]
  return faixas.filter((f) => f.x2 - f.x1 > LONGE && f.y2 - f.y1 > LONGE)
}

/** Os 2 assentos em lados opostos da mesa, colados nela e virados para ela, no primeiro par que cabe; `null` = não couberam. */
function assentosDa(a: ComPortas, p: PedidoDaMesa, r: Ret): Colocada[] | null {
  for (const par of p.pares) {
    const postos: Colocada[] = []
    for (const lado of par) {
      // As costas do desenho para longe da mesa: a frente do assento (o sul do desenho na cadeira; a banqueta e o banco
      // corrido servem do sul também, `usoDoObjeto.ts`) olha a mesa.
      const { w, h } = pegadaLocal(a.s, p.assento.tipo, lado)
      const cx = (r.x1 + r.x2) / 2
      const cy = (r.y1 + r.y2) / 2
      const centro =
        lado === 'norte' ? { x: cx, y: r.y1 - DA_MESA - h / 2 } : lado === 'sul' ? { x: cx, y: r.y2 + DA_MESA + h / 2 } : lado === 'oeste' ? { x: r.x1 - DA_MESA - w / 2, y: cy } : { x: r.x2 + DA_MESA + w / 2, y: cy }
      const col = porExato(a, p.assento.peca, p.assento.tipo, centro, lado, { chegada: LADOS.filter((l) => l !== OPOSTO[lado]) })
      if (col === null) break
      postos.push(col)
    }
    if (postos.length === par.length) return postos
    desfazerTodas(a, postos)
  }
  return null
}

/**
 * A-7: a mesa de provar no primeiro centro que serve, com a volta livre (o que já está posto não pisa nela) e, se a mesa
 * não tem os lugares desenhados, 2 assentos em lados opostos; a volta fica reservada. Tudo de pé no mundo, ou nada. É
 * foco: o lugar que falhou no mundo não volta. Devolve a mesa e os assentos, ou `null`.
 */
export function mesaDeProvar(a: ComPortas, p: PedidoDaMesa): Colocada[] | null {
  for (const tipo of p.tipos) {
    const { w, h } = pegadaLocal(a.s, tipo, 'norte')
    const desenhados = (usoDoObjeto(tipo)?.lugares ?? 0) > 0
    for (const c of p.centros(w, h)) {
      const lugar = `mesa@${c.x.toFixed(2)}@${c.y.toFixed(2)}`
      if (a.fora.has(lugar)) continue
      const r: Ret = { x1: c.x - w / 2, y1: c.y - h / 2, x2: c.x + w / 2, y2: c.y + h / 2 }
      if (!p.serve(r) || a.portas.some((d) => sobrepoe(r, d.frente))) continue
      const volta = voltaDa(a, r, p.volta)
      if (volta.some((f) => ocupado(a, f))) continue
      const mesa = porExato(a, p.peca, tipo, c, 'norte', { chegada: [] })
      if (mesa === null) continue
      const assentos = desenhados || !p.comAssentos ? [] : assentosDa(a, p, r)
      if (assentos === null || !a.deEmPe()) {
        desfazerTodas(a, [mesa, ...(assentos ?? [])])
        continue
      }
      a.livres.push(...volta)
      a.lugaresFirmes.push(lugar)
      return [mesa, ...assentos]
    }
  }
  return null
}

/** A distância de um retângulo à pegada de alguma das peças postas de `tipos`. */
export function ateAlguma(a: ComPortas, r: Ret, tipos: ReadonlySet<TipoMobilia>): number {
  let menor = Number.POSITIVE_INFINITY
  for (const [c, p] of a.pegadas) if (tipos.has(c.tipo) && a.s.e.colocadas.includes(c)) menor = Math.min(menor, distanciaEntreRets(p, r))
  return menor
}

export interface PedidoDoMonte {
  readonly pecas: readonly { readonly peca: string; readonly tipo: TipoMobilia }[]
  readonly frente: number
  readonly nota?: (lado: Lado, ao: number) => number
  readonly cabe: () => boolean
}

/**
 * A-12 e A-15: o monte do canto: a primeira peça num canto (encostada nas 2 paredes) e as outras coladas na de antes, na
 * mesma parede ou dobrando o canto. Devolve quantas entraram.
 */
export function monteNoCanto(a: ComPortas, p: PedidoDoMonte): number {
  const [primeira, ...resto] = p.pecas
  if (primeira === undefined || !p.cabe()) return 0
  let ref = encostar(a, primeira.peca, primeira.tipo, { frente: p.frente, canto: true, ...(p.nota === undefined ? {} : { nota: p.nota }) })
  if (ref === null) return 0
  let postas = 1
  for (const { peca, tipo } of resto) {
    if (!p.cabe()) break
    const posta: Posta | null = colarAoLado(a, peca, tipo, ref, COLA, p.frente)
    if (posta === null) continue
    postas += 1
    ref = posta
  }
  return postas
}
