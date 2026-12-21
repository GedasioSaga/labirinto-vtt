import type { TipoMobilia } from '../../types/map'
import { usoDoObjeto } from '../../lib/mobilia/usoDoObjeto'
import { AREA_PEQUENA, aoLongoNorteSul, FOLGA_DO_CANTO, ladoDoMenos, medidaNaParede, naFaceDa, porExato, type Ret, type Sala, sobrepoe, temParede, TOCA } from './baseDaSala'
import { type Colocada, desfazer } from './colocacao'
import { type Lado, LADOS, OPOSTO } from './gradeDaSala'
import { naFaixaDa, passagemLivre, type PortaDoQuarto } from './grupoDoQuarto'
import type { ArrumacaoDoBanheiro, VarianteDoInterior } from './modelos'
import type { PontoLocal } from './salao'

/*
 * AS PEÇAS DO BANHEIRO (20/12/2026): o vaso de costas na parede com a folga dos lados e a frente livre, e nunca de
 * frente para a porta (B-1); a pia com a frente livre e longe da parede do lado (B-2); o banho no canto com o lado
 * aberto livre (B-3, B-4, B-11); o que fica colado ou junto de outra peça (o balde na tina, o papel no vaso, a toalha
 * perto do banho, B-7); e o tapete na frente do banho (B-8), de `docs/design/referencias-casas/banheiro.md` §4. Tudo
 * no quadro LOCAL de `salao.ts` e em posição de verdade, pela pegada (`porExato`). Quem chama: `arrumacaoBanheiro.ts`.
 */

/** O estado de uma tentativa no banheiro: o das peças de parede (`ComPortas`), mais o que é só do banheiro. */
export interface Banheiro extends ComPortas {
  readonly arrumacao: ArrumacaoDoBanheiro
  readonly variante: VarianteDoInterior
}

/**
 * O que as peças de parede daqui pedem (o banheiro e, desde 20/12/2026, a loja, `pecasDaLoja.ts`): o estado da sala de
 * estar (`Sala`), as portas, os lugares firmes que já falharam e a conferência no mundo.
 */
export interface ComPortas extends Sala {
  /** O arco de cada porta e a casa depois dele, e a linha dela. */
  readonly portas: readonly PortaDoQuarto[]
  /** Os lugares do vaso, da pia e do banho que já falharam no mundo nesta tentativa do fundo (`tipo@lado@ao`). */
  readonly fora: ReadonlySet<string>
  /** Os lugares dos firmes postos nesta tentativa (se ela falhar no mundo, eles vão a `fora`). */
  readonly lugaresFirmes: string[]
  /**
   * O que está posto fica de pé no MUNDO (nenhuma peça recusada, toda porta e toda chegada alcançadas, a conta de
   * `salaNoMundo.ts`): a peça de completar que derruba isso não entra ali e tenta o lugar seguinte.
   */
  readonly deEmPe: () => boolean
}

/** Uma peça posta de costas numa parede: a parede, o meio dela ao longo da parede, o comprimento, o fundo e a pegada. */
export interface Posta {
  readonly col: Colocada
  readonly lado: Lado
  readonly ao: number
  readonly comprido: number
  readonly fundo: number
  readonly ret: Ret
}

/** Os lugares ao longo da parede andam de quarto em quarto de casa (o banheiro é pequeno: a casa inteira é grossa). */
const PASSO = 0.25
/** A folga entre peças coladas (o balde na tina, a lixeira na pia). */
export const COLA = 0.03
/** A ref a até isto da face encosta na parede (a banheira de época fica a 0,1-0,2, B-3). */
const ENCOSTA_NA_PAREDE = 0.2
/** A faixa para a frente do vaso que procura a porta (mais longa que qualquer banheiro). */
const ALCANCE_DO_OLHAR = 99

export interface EncostoDoBanheiro {
  /** A frente que fica livre (casas); 0 = nenhuma. */
  readonly frente: number
  /** A folga livre de cada lado, até a parede ou o móvel (o vaso, B-1). */
  readonly lado?: number
  /** A folga só até a parede do lado (a pia, B-2). */
  readonly ladoDaParede?: number
  /** Num canto: a ponta encosta na parede do lado (o banho, o box, o cesto). */
  readonly canto?: boolean
  /** A pegada a até `ate` de alguma destas (a toalha perto do banho, o fogo perto da tina). */
  readonly junto?: { readonly de: readonly Ret[]; readonly ate: number }
  /** A faixa da largura dela, para a frente, não cruza o vão de nenhuma porta (o vaso, B-1). */
  readonly naoOlhaAPorta?: boolean
  readonly lados?: readonly Lado[]
  /** A nota de cada lugar (maior primeiro), mais a sorte. */
  readonly nota?: (lado: Lado, ao: number) => number
  /** O vaso, a pia e o banho: o lugar que falhou no mundo não volta (`Banheiro.fora`). */
  readonly firme?: boolean
  /**
   * A frente livre só com este comprimento, na ponta longe do canto (B-3: a faixa de 0,8 x 0,5 do lado aberto da
   * banheira e da tina); o resto da frente, junto do canto, fica para o balde, o fogo e a toalha (B-11). Ausente = a frente inteira.
   */
  readonly frenteNaPonta?: number
  /** A pegada a `ate` ou mais de todas estas (o mictório longe das pias, B-10; 3ª volta, 20/12/2026). */
  readonly longe?: { readonly de: readonly Ret[]; readonly ate: number }
}

/** A menor distância entre dois retângulos do quadro local (0 = encostados ou sobrepostos). */
export const distanciaEntreRets = (a: Ret, b: Ret): number => Math.hypot(Math.max(0, a.x1 - b.x2, b.x1 - a.x2), Math.max(0, a.y1 - b.y2, b.y1 - a.y2))

/** O intervalo [a1, a2] corta o [s1, s2] (o segmento de largura 0 corta se fica dentro). */
const corta = (a1: number, a2: number, s1: number, s2: number): boolean => (Math.abs(s2 - s1) < 1e-9 ? a1 < s1 && s1 < a2 : Math.max(a1, s1) < Math.min(a2, s2) - TOCA)

/** O retângulo pisa o arco de alguma porta ou a casa depois dele. */
export const naFrenteDaPorta = (b: ComPortas, r: Ret): boolean => b.portas.some((p) => sobrepoe(r, p.frente))

/** B-1: a faixa da largura da peça, da frente dela para a frente, cruza a linha de alguma porta. */
function olhaAPorta(b: ComPortas, lado: Lado, ao: number, comprido: number, fundo: number): boolean {
  const faixa = naFaixaDa(b, lado, ao - comprido / 2 + TOCA, ao + comprido / 2 - TOCA, fundo, ALCANCE_DO_OLHAR)
  return b.portas.some((p) => corta(faixa.x1, faixa.x2, Math.min(p.de.x, p.ate.x), Math.max(p.de.x, p.ate.x)) && corta(faixa.y1, faixa.y2, Math.min(p.de.y, p.ate.y), Math.max(p.de.y, p.ate.y)))
}

/** Os lugares (o meio ao longo da parede) da peça de costas na parede `lado`, com a folga das pontas. */
function aosDaParede(b: ComPortas, tipo: TipoMobilia, lado: Lado, o: EncostoDoBanheiro): number[] {
  const { comprido, fundo } = medidaNaParede(b, tipo, lado)
  const [f0, f1] = aoLongoNorteSul(lado) ? [b.limite.x1, b.limite.x2] : [b.limite.y1, b.limite.y2]
  const margem = o.canto === true ? FOLGA_DO_CANTO : Math.max(FOLGA_DO_CANTO, o.lado ?? 0, o.ladoDaParede ?? 0)
  const de = f0 + margem + comprido / 2
  const ate = f1 - margem - comprido / 2
  if (ate < de - 1e-9) return []
  const aos: number[] = []
  if (o.canto === true) {
    // A ponta encosta na parede do lado, que tem de ser parede de verdade naquele trecho (nem porta nem vão).
    const lateral = (ponta: Lado, ao: number): boolean => {
      const r = naFaixaDa(b, lado, ao - comprido / 2, ao + comprido / 2, 0, fundo)
      return aoLongoNorteSul(ponta) ? temParede(b, ponta, r.x1, r.x2) : temParede(b, ponta, r.y1, r.y2)
    }
    if (lateral(ladoDoMenos(lado), de)) aos.push(de)
    if (ate > de + 1e-9 && lateral(OPOSTO[ladoDoMenos(lado)], ate)) aos.push(ate)
  } else {
    for (let ao = de; ao < ate - 1e-9; ao += PASSO) aos.push(ao)
    aos.push(ate)
  }
  return aos.filter((ao) => temParede(b, lado, ao - comprido / 2, ao + comprido / 2))
}

/** As faixas livres que a peça pede: a frente (inteira, ou só na ponta longe do canto) e, com `lado`, uma de cada lado. */
function livresDa(b: ComPortas, lado: Lado, ao: number, comprido: number, fundo: number, o: EncostoDoBanheiro): Ret[] {
  const out: Ret[] = []
  let [de, ate] = [ao - comprido / 2, ao + comprido / 2]
  if (o.frenteNaPonta !== undefined && o.frenteNaPonta < comprido) {
    const [f0, f1] = aoLongoNorteSul(lado) ? [b.limite.x1, b.limite.x2] : [b.limite.y1, b.limite.y2]
    // O canto é a ponta mais perto da parede do lado; a faixa vai à outra.
    if (de - f0 <= f1 - ate) de = ate - o.frenteNaPonta
    else ate = de + o.frenteNaPonta
  }
  if (o.frente > 0) out.push(naFaixaDa(b, lado, de, ate, fundo, fundo + o.frente))
  const l = o.lado ?? 0
  if (l > 0) out.push(naFaixaDa(b, lado, ao - comprido / 2 - l, ao - comprido / 2, 0, fundo), naFaixaDa(b, lado, ao + comprido / 2, ao + comprido / 2 + l, 0, fundo))
  return out
}

/** Põe a peça de costas na parede `lado` em `ao`, com as faixas livres; `null` = não cabe ali. */
function porNaParede(b: ComPortas, peca: string, tipo: TipoMobilia, lado: Lado, ao: number, o: EncostoDoBanheiro): Posta | null {
  const { comprido, fundo } = medidaNaParede(b, tipo, lado)
  const corpo = naFaixaDa(b, lado, ao - comprido / 2, ao + comprido / 2, 0, fundo)
  if (naFrenteDaPorta(b, corpo)) return null
  const junto = o.junto
  if (junto !== undefined && !junto.de.some((r) => distanciaEntreRets(r, corpo) <= junto.ate)) return null
  const longe = o.longe
  if (longe !== undefined && longe.de.some((r) => distanciaEntreRets(r, corpo) < longe.ate)) return null
  const livres = livresDa(b, lado, ao, comprido, fundo, o)
  if (!livres.every((r) => passagemLivre(b, r))) return null
  if (o.naoOlhaAPorta === true && olhaAPorta(b, lado, ao, comprido, fundo)) return null
  // A chegada pela frente; a peça pequena, a de canto e o assento também pelos lados.
  const pequena = comprido * fundo <= AREA_PEQUENA || usoDoObjeto(tipo)?.papel === 'assento'
  const chegada = o.canto === true || pequena ? LADOS.filter((l) => l !== lado) : [OPOSTO[lado]]
  const col = porExato(b, peca, tipo, naFaceDa(b, lado, ao, fundo / 2), lado, { encosta: true, chegada })
  if (col === null) return null
  if (o.firme !== true && !b.deEmPe()) {
    desfazer(b.s.e, col)
    b.pegadas.delete(col)
    return null
  }
  b.livres.push(...livres)
  return { col, lado, ao, comprido, fundo, ret: corpo }
}

/** A peça de costas numa parede, fora do arco das portas, com as faixas livres; o lugar de melhor nota primeiro. */
export function encostar(b: ComPortas, peca: string, tipo: TipoMobilia, o: EncostoDoBanheiro): Posta | null {
  const lugares: { lado: Lado; ao: number; nota: number }[] = []
  for (const lado of o.lados ?? LADOS) for (const ao of aosDaParede(b, tipo, lado, o)) lugares.push({ lado, ao, nota: (o.nota?.(lado, ao) ?? 0) + b.s.sorte() })
  lugares.sort((p, q) => q.nota - p.nota)
  for (const { lado, ao } of lugares) {
    const lugar = `${tipo}@${lado}@${ao.toFixed(2)}`
    if (o.firme === true && b.fora.has(lugar)) continue
    const posta = porNaParede(b, peca, tipo, lado, ao, o)
    if (posta === null) continue
    if (o.firme === true) b.lugaresFirmes.push(lugar)
    return posta
  }
  return null
}

/** A ref encosta na parede `lado` (a ref de canto encosta em duas). */
function encostaEm(b: ComPortas, r: Ret, lado: Lado): boolean {
  const L = b.limite
  const d = lado === 'norte' ? r.y1 - L.y1 : lado === 'sul' ? L.y2 - r.y2 : lado === 'oeste' ? r.x1 - L.x1 : L.x2 - r.x2
  return d <= ENCOSTA_NA_PAREDE
}

/**
 * A peça de costas na mesma parede de `ref`, colada numa ponta dela a `folga` (o balde na tina, o papel no vaso); se a
 * ref está num canto, também na parede do lado, logo depois dela (o balde e o fogo da tina do canto, B-11). `serve`
 * (3ª volta do banheiro, 20/12/2026) filtra os lugares pela parede, o meio e a pegada (a baia só na parede da outra, o
 * aquecedor só junto da cabeceira); ausente = todos, como antes.
 */
export function colarAoLado(b: ComPortas, peca: string, tipo: TipoMobilia, ref: Posta, folga: number, frente = 0, serve?: (lado: Lado, ao: number, corpo: Ret) => boolean): Posta | null {
  const lugares: { lado: Lado; ao: number }[] = []
  const { comprido } = medidaNaParede(b, tipo, ref.lado)
  for (const s of b.s.sorte() < 0.5 ? [-1, 1] : [1, -1]) lugares.push({ lado: ref.lado, ao: ref.ao + s * (ref.comprido / 2 + folga + comprido / 2) })
  for (const lado of LADOS) {
    if (lado === ref.lado || lado === OPOSTO[ref.lado] || !encostaEm(b, ref.ret, lado)) continue
    const c = medidaNaParede(b, tipo, lado).comprido
    const [r0, r1] = aoLongoNorteSul(lado) ? [ref.ret.x1, ref.ret.x2] : [ref.ret.y1, ref.ret.y2]
    lugares.push({ lado, ao: r0 - folga - c / 2 }, { lado, ao: r1 + folga + c / 2 })
  }
  for (const { lado, ao } of lugares) {
    const { comprido: c, fundo } = medidaNaParede(b, tipo, lado)
    if (!temParede(b, lado, ao - c / 2, ao + c / 2)) continue
    if (serve !== undefined && !serve(lado, ao, naFaixaDa(b, lado, ao - c / 2, ao + c / 2, 0, fundo))) continue
    const posta = porNaParede(b, peca, tipo, lado, ao, { frente })
    if (posta !== null) return posta
  }
  return null
}

/** O meio da frente da peça posta (a beira de onde se usa: a boca do banho, a frente da pia). */
export function frenteDa(b: ComPortas, p: Posta): PontoLocal {
  return naFaceDa(b, p.lado, p.ao, p.fundo)
}

/** B-8: o tapete na frente do banho (o comprido dele paralelo ao da peça), colado na beira; de chão, por baixo de nada. */
export function tapeteNaFrente(b: ComPortas, peca: string, tipo: TipoMobilia, p: Posta): Colocada | null {
  const { fundo } = medidaNaParede(b, tipo, p.lado)
  return porExato(b, peca, tipo, naFaceDa(b, p.lado, p.ao, p.fundo + fundo / 2 + 0.02), p.lado, { sob: () => false })
}
