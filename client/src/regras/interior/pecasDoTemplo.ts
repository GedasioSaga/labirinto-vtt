import type { TipoMobilia } from '../../types/map'
import { epocaDoObjeto } from '../../lib/mobilia/epocaDoObjeto'
import type { Ret } from './baseDaSala'
import type { Lado } from './gradeDaSala'
import { idDaPeca } from './grupoDoQuarto'
import { marcar, voltarA } from './pecasDaAdega'
import type { ArLivre } from './pecasDoArLivre'
import { naParedeNaSala, noChaoNaSala, soltoNaSala } from './pegadaNaSala'
import { pegadaLocal } from './salao'

/*
 * AS PEÇAS DO TEMPLO (22/12/2026, item 17): o eixo da nave, o par que entra inteiro ou não entra (TE-8: o que está na
 * frente é simétrico), a peça do eixo, o par das paredes e o tapete do corredor, de
 * `docs/design/referencias-casas/templo.md` §4. Tudo no quadro local de `salao.ts` (o norte é o fundo, onde fica o
 * altar) e em posição de verdade. O estado e o laço das tentativas são os de `pecasDoArLivre.ts`. Quem chama:
 * `arrumacaoTemplo.ts`.
 */

/** Uma tentativa no templo: o eixo da nave e se o mestre deixou os enfeites. */
export interface Templo {
  readonly a: ArLivre
  /** O x local da linha do altar, do corredor e do tapete. */
  readonly eixo: number
  readonly enfeites: boolean
  readonly sorte: () => number
}

export const largura = (t: Templo): number => t.a.limite.x2 - t.a.limite.x1
/** Do eixo à parede do lado mais perto dele. */
export const meiaDo = (t: Templo): number => Math.min(t.eixo - t.a.limite.x1, t.a.limite.x2 - t.eixo)
export const fundura = (t: Templo): number => t.a.limite.y2 - t.a.limite.y1
/** O y a `d` casas da parede do fundo. */
export const doFundo = (t: Templo, d: number): number => t.a.limite.y1 + d

/** O tipo serve à época da cena. */
export function daEpoca(t: Templo, tipo: TipoMobilia): boolean {
  const e = epocaDoObjeto(tipo)
  return e === 'ambas' || e === t.a.cena.epoca
}

/** Um dos tipos, sorteado entre os da época; `null` = nenhum. */
export function sorteado(t: Templo, tipos: readonly TipoMobilia[]): TipoMobilia | null {
  const servem = tipos.filter((x) => daEpoca(t, x))
  return servem.length === 0 ? null : servem[Math.floor(t.sorte() * servem.length)]
}

/** Cabem mais `n` peças no teto da escolha do mestre. */
export const cabem = (t: Templo, n: number): boolean => t.a.s.e.colocadas.length + n <= t.a.teto

const idDe = (t: Templo, tipo: TipoMobilia): string => idDaPeca(t.a.cena.variante, tipo)

export interface NoEixo {
  readonly firme?: boolean
  readonly costas?: Lado
  readonly peca?: string
}

/** A peça com o meio no eixo e a beira de trás a `d` do fundo. */
export function noEixo(t: Templo, tipo: TipoMobilia, d: number, o: NoEixo = {}): Ret | null {
  if (!cabem(t, 1)) return null
  const costas = o.costas ?? 'norte'
  const { h } = pegadaLocal(t.a.s, tipo, costas)
  const posta = soltoNaSala(t.a, { peca: o.peca ?? idDe(t, tipo), tipo, centro: { x: t.eixo, y: doFundo(t, d) + h / 2 }, costas, volta: 0, firme: o.firme })
  return posta?.ret ?? null
}

export interface Par {
  /** Do eixo ao meio de cada uma. */
  readonly dx: number
  /** O meio delas, a partir do fundo. */
  readonly y: number
  readonly costas?: Lado
  /** As costas são da peça do oeste; a do leste fica espelhada. */
  readonly espelhado?: boolean
  readonly peca?: string
}

const ESPELHO: Readonly<Record<Lado, Lado>> = { norte: 'norte', sul: 'sul', oeste: 'leste', leste: 'oeste' }

/** TE-8: as duas peças à mesma distância do eixo, ou nenhuma. */
export function par(t: Templo, tipo: TipoMobilia, o: Par): boolean {
  return emLinha(t, tipo, [-o.dx, o.dx], o)
}

/** As peças iguais na mesma linha (a fileira de bancos, o par): todas, ou nenhuma. */
export function emLinha(t: Templo, tipo: TipoMobilia, dxs: readonly number[], o: Omit<Par, 'dx'>): boolean {
  if (!cabem(t, dxs.length)) return false
  const marca = marcar(t.a)
  for (const dx of dxs) {
    const costas = o.costas ?? 'norte'
    const c = soltoNaSala(t.a, { peca: o.peca ?? idDe(t, tipo), tipo, centro: { x: t.eixo + dx, y: doFundo(t, o.y) }, costas: o.espelhado === true && dx > 0 ? ESPELHO[costas] : costas, volta: 0 })
    if (c === null) {
      voltarA(t.a, marca)
      return false
    }
  }
  return true
}

/** Quanto o par das paredes anda para achar lugar (a passagem para trás do altar, o caminho de outra porta). */
const ANDA_NA_PAREDE: readonly number[] = [0, 0.4, 0.8, 1.2, -0.4, -0.8]

/** A peça de costas na parede do oeste e a do leste, no mesmo `y` (a partir do fundo) ou perto dele: as duas, ou nenhuma. */
export function parNasLaterais(t: Templo, tipo: TipoMobilia, y: number, frente: number): boolean {
  if (!cabem(t, 2)) return false
  const marca = marcar(t.a)
  for (const anda of ANDA_NA_PAREDE) {
    if ((['oeste', 'leste'] as const).every((lado) => naParedeNaSala(t.a, idDe(t, tipo), tipo, lado, doFundo(t, y + anda), { frente }) !== null)) return true
    voltarA(t.a, marca)
  }
  return false
}

/** As duas peças de costas no fundo (ou na parede da porta), a `daQuina` casas de cada canto: as duas, ou nenhuma. */
export function parNosCantos(t: Templo, tipo: TipoMobilia, lado: 'norte' | 'sul' = 'norte', daQuina = 0.03, frente = 0): boolean {
  if (!cabem(t, 2)) return false
  const { w } = pegadaLocal(t.a.s, tipo, lado)
  const L = t.a.limite
  const marca = marcar(t.a)
  if ([L.x1 + w / 2 + daQuina, L.x2 - w / 2 - daQuina].every((ao) => naParedeNaSala(t.a, idDe(t, tipo), tipo, lado, ao, { frente }) !== null)) return true
  voltarA(t.a, marca)
  return false
}

/** A área que os móveis de pé já tomam, em casas². */
export function areaDePe(t: Templo): number {
  let soma = 0
  for (const c of t.a.s.e.colocadas) {
    const r = t.a.pegadas.get(c)
    if (r !== undefined && !c.chao) soma += (r.x2 - r.x1) * (r.y2 - r.y1)
  }
  return soma
}

/** Uma peça de costas na parede `lado`, no meio em `ao` (quadro local). */
export function naParedeDo(t: Templo, tipo: TipoMobilia, lado: Lado, ao: number, frente: number): boolean {
  return cabem(t, 1) && naParedeNaSala(t.a, idDe(t, tipo), tipo, lado, ao, { frente }) !== null
}

/** Os tapetes do corredor: o comprido e, onde ele não cabe, o de um só lugar diante do altar. */
const COMPRIDO: TipoMobilia = 'tapeteLongo'
const DIANTE_DO_ALTAR: Readonly<Record<'medieval' | 'moderno', Readonly<Record<'pobre' | 'medio' | 'rico', TipoMobilia>>>> = {
  medieval: { pobre: 'esteiraDePalha', medio: 'tapete', rico: 'tapete' },
  moderno: { pobre: 'tapete', medio: 'tapete', rico: 'tapete' },
}

/** O tapete no eixo, de `de` a `ate` (a partir do fundo): os compridos que cabem em fila; na sala curta ou com `soUm`, um menor diante do altar. */
export function passadeira(t: Templo, de: number, ate: number, soUm: boolean): void {
  if (!t.enfeites) return
  const estende = (tipo: TipoMobilia, doMeio: number): boolean => cabem(t, 1) && noChaoNaSala(t.a, idDe(t, tipo), tipo, { x: t.eixo, y: doFundo(t, doMeio) }, 'norte') !== null
  const { h } = pegadaLocal(t.a.s, COMPRIDO, 'norte')
  const cabe = soUm ? 0 : Math.floor((ate - de + 1e-6) / h)
  const sobra = ate - de - cabe * h
  let algum = false
  for (let k = 0; k < cabe; k += 1) algum = estende(COMPRIDO, de + Math.min(sobra, 0.4) + h * (k + 0.5)) || algum
  if (algum) return
  const menor = DIANTE_DO_ALTAR[t.a.cena.epoca][t.a.padrao]
  estende(menor, de + pegadaLocal(t.a.s, menor, 'norte').h / 2)
}
