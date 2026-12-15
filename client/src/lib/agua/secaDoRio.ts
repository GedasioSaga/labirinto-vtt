import { cubicBezier, TROCA_REDUZIDA_MS } from './trocaDeNivel'

/** ABRIU: a água volta correndo (arranca rápido e freia ao chegar na foz). */
export const curvaDeAbrir = cubicBezier(0.2, 0.6, 0.35, 1)
/** FECHOU: a água escorre já no primeiro décimo e assenta no fim (o canal esvaziando). */
export const curvaDeFechar = cubicBezier(0.25, 0.46, 0.45, 0.94)

/**
 * O RIO SECANDO E ENCHENDO no desenho (comporta, pedido de 14/12/2026, `lib/agua/comporta.ts`). Lógica pura: o
 * shader (`pixi/aguaDoMapa.ts`) só lê, por água, o pedaço seco de agora.
 *
 * - Fechou: a água sai rio abaixo, e a ponta de trás dela anda da comporta até a foz. Abriu: a água volta, e a
 *   ponta da frente anda da comporta até a foz. As duas no tempo da comporta (`segundos`, 1 a 5; 3 por padrão), na
 *   curva das trocas de nível da água (`curvaDaTroca`, devagar-rápido-devagar: é a água se movendo na tela, a mesma
 *   língua da subida e da descida). A frente nunca volta para trás.
 * - Trocar no meio não corta a troca: o pedido novo espera a de agora acabar (a água não pula de lugar).
 * - Com "menos movimento" ou os efeitos do mapa desligados, a troca leva 200 ms.
 * - O rio que aparece pela primeira vez (mapa aberto, piso trocado) já nasce como está, sem secar na frente de ninguém.
 */

/** De onde (a medida ao longo do rio) ele seca, e em quantos segundos. `null` = cheio. */
export interface AlvoDaSeca {
  s: number
  segundos: number
}

/** A troca de agora: de onde para onde (`null` = cheio) e o avanço já com a curva (0 a 1). Parado: `de === para`, `p = 1`. */
export interface EstadoDaSeca {
  de: number | null
  para: number | null
  p: number
}

interface Troca {
  de: number | null
  para: number | null
  t0: number
  dur: number
  ativa: boolean
  p: number
  /** Os segundos da última comporta que fechou este rio (abrir leva o mesmo tempo). */
  segundos: number
  /** A troca de agora devolve a água (curva de abrir) ou a tira (curva de fechar). */
  abrindo?: boolean
  /** O pedido que chegou com a troca andando. */
  fila?: { alvo: AlvoDaSeca | null; reduzido: boolean }
}

export interface SecasDosRios {
  mirar: (id: string, alvo: AlvoDaSeca | null, agora: number, reduzido: boolean) => void
  /** Anda as trocas até `agora`. Devolve se alguma ainda mexe. */
  andar: (agora: number) => boolean
  ativo: () => boolean
  estado: (id: string) => EstadoDaSeca
  manter: (vivas: ReadonlySet<string>) => void
  limpar: () => void
}

/** Abrir sem nunca ter visto a comporta fechar (a página que chegou com o rio já seco): o padrão dela. */
const SEGUNDOS_SEM_COMPORTA = 3

/** Duas medidas que diferem menos que isto são o mesmo corte (a conta da curva não treme o rio). */
const MESMO_CORTE = 0.5

const mesmo = (a: number | null, b: number | null): boolean => (a === null || b === null ? a === b : Math.abs(a - b) < MESMO_CORTE)

export function criarSecasDosRios(): SecasDosRios {
  const trocas = new Map<string, Troca>()

  function comecar(troca: Troca, alvo: AlvoDaSeca | null, agora: number, reduzido: boolean): void {
    if (alvo !== null) troca.segundos = alvo.segundos
    const para = alvo === null ? null : alvo.s
    troca.abrindo = para === null
    troca.de = troca.para
    troca.para = para
    troca.t0 = agora
    troca.dur = reduzido ? TROCA_REDUZIDA_MS : Math.max(1, troca.segundos * 1000)
    troca.ativa = !mesmo(troca.de, para)
    troca.p = troca.ativa ? 0 : 1
    if (!troca.ativa) troca.de = para
  }

  function andarUma(troca: Troca, agora: number): boolean {
    if (!troca.ativa) return false
    const bruto = Math.min(1, Math.max(0, (agora - troca.t0) / troca.dur))
    // `max`: nunca para trás, nem com o relógio de quadro que volta um tico.
    troca.p = Math.max(troca.p, (troca.abrindo === true ? curvaDeAbrir : curvaDeFechar)(bruto))
    if (bruto < 1) return true
    troca.p = 1
    troca.ativa = false
    troca.de = troca.para
    const fila = troca.fila
    troca.fila = undefined
    if (fila !== undefined && !mesmo(fila.alvo === null ? null : fila.alvo.s, troca.para)) {
      comecar(troca, fila.alvo, agora, fila.reduzido)
      return troca.ativa
    }
    return false
  }

  return {
    mirar(id, alvo, agora, reduzido) {
      const troca = trocas.get(id)
      const para = alvo === null ? null : alvo.s
      if (troca === undefined) {
        trocas.set(id, { de: para, para, t0: agora, dur: 0, ativa: false, p: 1, segundos: alvo?.segundos ?? SEGUNDOS_SEM_COMPORTA })
        return
      }
      if (troca.ativa) {
        andarUma(troca, agora)
        if (troca.ativa) {
          // O pedido igual ao destino de agora apaga a fila (abriu e fechou de novo antes de acabar).
          troca.fila = mesmo(para, troca.para) ? undefined : { alvo, reduzido }
          return
        }
      }
      if (mesmo(para, troca.para)) return
      comecar(troca, alvo, agora, reduzido)
    },
    andar(agora) {
      let mexe = false
      for (const troca of trocas.values()) if (andarUma(troca, agora)) mexe = true
      return mexe
    },
    ativo() {
      for (const troca of trocas.values()) if (troca.ativa) return true
      return false
    },
    estado(id) {
      const troca = trocas.get(id)
      return troca === undefined ? { de: null, para: null, p: 1 } : { de: troca.de, para: troca.para, p: troca.p }
    },
    manter(vivas) {
      for (const id of [...trocas.keys()]) if (!vivas.has(id)) trocas.delete(id)
    },
    limpar() {
      trocas.clear()
    },
  }
}

/** Sem fim: o pedaço seco que vai até a foz. */
// 1e6 u e não mais: no float do shader, 1e9 - 6 e 1e9 + 6 são o mesmo número (o smoothstep da frente quebraria).
export const SEM_FIM = 1e6

/**
 * O pedaço seco do rio para o shader, a partir do corte: seco quando `lo <= d < hi` ou `d >= extra`, com `d` a
 * medida desde `corte` (no anel, dando a volta). `null` = o rio cheio. `fim`: a medida da foz; `volta`: o
 * comprimento do anel (0 = não é anel). Tudo na mesma medida do estado.
 */
export function faixaSeca(estado: EstadoDaSeca, fim: number, volta: number): { corte: number; lo: number; hi: number; extra: number } | null {
  const { de, para, p } = estado
  if (de === null && para === null) return null
  if (de !== null && para !== null && (mesmo(de, para) || volta > 0)) return { corte: para, lo: 0, hi: 0, extra: 0 }
  const ate = (c: number): number => (volta > 0 ? volta : Math.max(0, fim - c))
  // Fechou: a ponta de trás da água sai da comporta e vai até a foz.
  if (de === null && para !== null) return { corte: para, lo: 0, hi: p * ate(para), extra: SEM_FIM }
  // Abriu: a frente da água sai da comporta e vai até a foz.
  if (de !== null && para === null) return { corte: de, lo: 0, hi: 0, extra: p * ate(de) }
  if (de === null || para === null) return null
  // Fechou uma de mais acima: o trecho entre as duas esvazia, e abaixo da de baixo continua seco.
  if (para < de) return { corte: para, lo: 0, hi: p * (de - para), extra: de - para }
  // Abriu a de cima com a de baixo fechada: a água enche até a de baixo.
  return { corte: de, lo: 0, hi: 0, extra: p * (para - de) }
}

/** Onde está a ponta da água que anda (a medida absoluta), ou `null` sem troca. Para o gráfico da frente. */
export function frenteDaAgua(estado: EstadoDaSeca, fim: number): number | null {
  const faixa = faixaSeca(estado, fim, 0)
  if (faixa === null || estado.de === estado.para) return null
  return faixa.corte + (faixa.extra < SEM_FIM && faixa.hi === 0 ? faixa.extra : faixa.hi)
}
