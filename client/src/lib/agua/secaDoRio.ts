import { cubicBezier, TROCA_REDUZIDA_MS } from './trocaDeNivel'

/**
 * ABRIU: a água arranca rápido (mais do dobro da média no começo), anda quase reta pelo meio e chega à ponta do rio
 * no fim do tempo da ficha. Volta 3 do conselho (14/12/2026): a de antes freava cedo e enchia o rio em 0,9 s.
 */
export const curvaDeAbrir = cubicBezier(0.1, 0.24, 0.82, 0.68)
/**
 * FECHOU: a água já se mexe no primeiro décimo, a ponta de trás dela anda quase reta (a correnteza leva o resto) e o
 * último trecho escorre um tico mais rápido até a ponta do rio, no fim do tempo da ficha. Volta 3: a de antes fazia
 * quase tudo no primeiro segundo. Medido na cena: `e2e/prova-comporta.spec.ts`.
 */
export const curvaDeFechar = cubicBezier(0.3, 0.22, 0.78, 0.7)

/** Do fechar, a parte final do tempo (0 a 1) em que o leito ENCHARCADO atrás da água seca e some junto com ela. */
const SECA_O_ENCHARCADO_DESDE = 0.85

/**
 * O RIO SECANDO E ENCHENDO no desenho (comporta, pedido de 14/12/2026, `lib/agua/comporta.ts`). Lógica pura: o
 * shader (`pixi/aguaDoMapa.ts`) só lê, por água, o pedaço seco de agora.
 *
 * - Fechou: a água sai rio abaixo, e a ponta de trás dela anda da comporta até a ponta do rio. Abriu: a água volta,
 *   e a ponta da frente anda da comporta até a ponta do rio. As duas no tempo da comporta (`segundos`, 1 a 5; 3 por
 *   padrão), cada uma na sua curva (`curvaDeFechar`, `curvaDeAbrir`). A frente nunca volta para trás.
 * - A ponta é a do rio de verdade (`fim` de `faixaSeca`): quem desenha passa a medida da ponta mais a folga da frente
 *   torta, e nada além. O leito encharcado atrás da água que sai some no fim do fechar (`molhado`), junto com ela.
 * - Trocar no meio não corta a troca: o pedido novo espera a de agora acabar (a água não pula de lugar).
 * - Com "menos movimento" ou os efeitos do mapa desligados, a troca leva 200 ms.
 * - O rio que aparece pela primeira vez (mapa aberto, piso trocado) já nasce como está, sem secar na frente de ninguém.
 */

/** De onde (a medida ao longo do rio) ele seca, e em quantos segundos. `null` = cheio. */
export interface AlvoDaSeca {
  s: number
  segundos: number
}

/**
 * A troca de agora: de onde para onde (`null` = cheio) e o avanço já com a curva (0 a 1). Parado: `de === para`,
 * `p = 1`. `molhado`: a força do leito encharcado atrás da água que sai (1; cai a 0 no fim do fechar).
 */
export interface EstadoDaSeca {
  de: number | null
  para: number | null
  p: number
  molhado: number
}

interface Troca {
  de: number | null
  para: number | null
  t0: number
  dur: number
  ativa: boolean
  p: number
  molhado: number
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
  /**
   * Quanto falta, em ms desde `agora`, para o avanço da troca de agora (`p`, já com a curva) chegar a `alvo` (0 a 1):
   * a ficha que a água empurra espera a frente chegar a ela. Sem troca andando, ou já passou: 0.
   */
  msAte: (id: string, alvo: number, agora: number) => number
  manter: (vivas: ReadonlySet<string>) => void
  limpar: () => void
}

/** Abrir sem nunca ter visto a comporta fechar (a página que chegou com o rio já seco): o padrão dela. */
const SEGUNDOS_SEM_COMPORTA = 3

/** Passos da busca pelo meio em `msAte`: 2^-20 de 5 s é bem menos que 1 ms. */
const PASSOS_DA_BUSCA = 20

/** Duas medidas que diferem menos que isto são o mesmo corte (a conta da curva não treme o rio). */
const MESMO_CORTE = 0.5

/** O smoothstep de 0 a 1 (fora, preso nas pontas). */
function suave(x: number): number {
  const t = Math.min(1, Math.max(0, x))
  return t * t * (3 - 2 * t)
}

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
    troca.molhado = 1
    if (!troca.ativa) troca.de = para
  }

  function andarUma(troca: Troca, agora: number): boolean {
    if (!troca.ativa) return false
    const bruto = Math.min(1, Math.max(0, (agora - troca.t0) / troca.dur))
    // `max`: nunca para trás, nem com o relógio de quadro que volta um tico.
    troca.p = Math.max(troca.p, (troca.abrindo === true ? curvaDeAbrir : curvaDeFechar)(bruto))
    troca.molhado = troca.abrindo === true ? 1 : 1 - suave((bruto - SECA_O_ENCHARCADO_DESDE) / (1 - SECA_O_ENCHARCADO_DESDE))
    if (bruto < 1) return true
    troca.p = 1
    troca.molhado = 1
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
        trocas.set(id, { de: para, para, t0: agora, dur: 0, ativa: false, p: 1, molhado: 1, segundos: alvo?.segundos ?? SEGUNDOS_SEM_COMPORTA })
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
      return troca === undefined ? { de: null, para: null, p: 1, molhado: 1 } : { de: troca.de, para: troca.para, p: troca.p, molhado: troca.molhado }
    },
    msAte(id, alvo, agora) {
      const troca = trocas.get(id)
      if (troca === undefined || !troca.ativa || troca.p >= alvo) return 0
      const curva = troca.abrindo === true ? curvaDeAbrir : curvaDeFechar
      // A curva só sobe: a busca pelo meio acha o tempo (0 a 1) em que ela passa do alvo.
      let baixo = 0
      let alto = 1
      for (let i = 0; i < PASSOS_DA_BUSCA; i += 1) {
        const meio = (baixo + alto) / 2
        if (curva(meio) >= alvo) alto = meio
        else baixo = meio
      }
      return Math.max(0, troca.t0 + alto * troca.dur - agora)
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
 * medida desde `corte` (no anel, dando a volta). `null` = o rio cheio. `fim`: a medida da ponta do rio (já com a folga
 * da frente torta do desenho); `volta`: o comprimento do anel (0 = não é anel). Tudo na mesma medida do estado.
 */
export function faixaSeca(estado: EstadoDaSeca, fim: number, volta: number, sobAComporta = 0): { corte: number; lo: number; hi: number; extra: number } | null {
  const { de, para, p } = estado
  if (de === null && para === null) return null
  if (de !== null && para !== null && (mesmo(de, para) || volta > 0)) return { corte: para, lo: 0, hi: 0, extra: 0 }
  const ate = (c: number): number => (volta > 0 ? volta : Math.max(0, fim - c))
  // A frente nasce na beira de baixo da peça (`sobAComporta`: o trecho escondido embaixo dela), não no meio: o
  // primeiro décimo da troca já aparece na tela. Volta 3 do conselho (14/12/2026).
  const andou = (c: number): number => {
    const total = ate(c)
    const nasce = Math.min(sobAComporta, total)
    return nasce + p * (total - nasce)
  }
  // Fechou: a ponta de trás da água sai da comporta e vai até a ponta do rio.
  if (de === null && para !== null) return { corte: para, lo: 0, hi: andou(para), extra: SEM_FIM }
  // Abriu: a frente da água sai da comporta e vai até a ponta do rio.
  if (de !== null && para === null) return { corte: de, lo: 0, hi: 0, extra: andou(de) }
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
