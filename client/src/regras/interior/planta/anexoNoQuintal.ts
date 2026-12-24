import type { ComodoDoPrograma } from './programa'
import type { ComodoPosto } from './rascunho'
import { area, type Ret } from './treemap'

/*
 * O ANEXO NO FUNDO DO QUINTAL (24/12/2026, o segundo conselho dos cômodos: o quintal nunca maior que a casa). Num lote
 * grande a casa da riqueza dele não enche metade do terreno, e quarto a mais não é resposta: quem tem terreno levanta um
 * galpão. A oficina, o paiol, o depósito ou o armazém que o programa ainda não tem vão para um canto do terreno, com a
 * porta para o quintal: a oficina de preferência na rua, onde está o freguês, e os outros no fundo. Conta pura, no quadro do lote (a rua em y 0).
 */

/** O quintal nunca fica mais estreito que isto: menos é beco. */
const LARGURA_DO_QUINTAL = 3
/** Os cantos do terreno: à esquerda ou à direita, na rua ou no fundo. */
const CANTOS: readonly (readonly [aEsquerda: boolean, naRua: boolean])[] = [[true, true], [false, true], [true, false], [false, false]]
/** Os lados que o anexo pode ter. */
const LADOS = [3, 4, 5, 6, 7, 8, 9] as const
/** Quantos anexos vão ao quintal, no máximo. */
export const ANEXOS_NO_QUINTAL = 2
const SORTE_DA_MEDIDA = 0.4
const PESO_DO_LADO_ERRADO = 0.3

export interface LoteComCasa {
  readonly W: number
  readonly H: number
  readonly casa: Ret
}


/** As casas do quintal em volta da casa e dos anexos; `null` = ele fica em pedaços ou com um beco. */
function quintalEmVolta({ W, H, casa }: LoteComCasa, anexos: readonly Ret[]): Uint8Array | null {
  const livre = new Uint8Array(W * H).fill(1)
  for (const q of [casa, ...anexos]) for (let y = q.y; y < q.y + q.h; y += 1) livre.fill(0, y * W + q.x, y * W + q.x + q.w)
  const largo = new Uint8Array(W * H)
  const L = LARGURA_DO_QUINTAL
  for (let y = 0; y + L <= H; y += 1) {
    for (let x = 0; x + L <= W; x += 1) {
      let cheio = true
      for (let k = 0; k < L * L && cheio; k += 1) cheio = livre[(y + Math.floor(k / L)) * W + x + (k % L)] === 1
      if (cheio) for (let dy = 0; dy < L; dy += 1) largo.fill(1, (y + dy) * W + x, (y + dy) * W + x + L)
    }
  }
  const total = livre.reduce((s, v) => s + v, 0)
  const inicio = livre.indexOf(1)
  if (inicio < 0 || livre.some((v, i) => v === 1 && largo[i] !== 1)) return null
  const visto = new Set([inicio])
  for (const i of visto) for (const j of [i % W > 0 ? i - 1 : -1, i % W < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < W * H && livre[j] === 1) visto.add(j)
  return visto.size === total ? livre : null
}

/** Quantas casas seguidas da parede do cômodo dão para o quintal, no melhor lado dele. */
function beiraNoQuintal(q: Ret, livre: Uint8Array, W: number, H: number): number {
  const tem = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < W && y < H && livre[y * W + x] === 1
  const seguidas = (n: number, em: (k: number) => boolean): number => {
    let maior = 0
    let aqui = 0
    for (let k = 0; k < n; k += 1) {
      aqui = em(k) ? aqui + 1 : 0
      maior = Math.max(maior, aqui)
    }
    return maior
  }
  return Math.max(
    seguidas(q.w, (k) => tem(q.x + k, q.y - 1)),
    seguidas(q.w, (k) => tem(q.x + k, q.y + q.h)),
    seguidas(q.h, (k) => tem(q.x - 1, q.y + k)),
    seguidas(q.h, (k) => tem(q.x + q.w, q.y + k)),
  )
}

const seSobrepoem = (a: Ret, b: Ret): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h

/**
 * Os anexos nos cantos do terreno que levam a casa a `pede` casas construídas, no quadro do lote. `daPorta` = os cômodos que
 * dão porta para o quintal, no mesmo quadro: um deles continua com `porta` casas de parede para ele. `null` = não há onde.
 */
export function anexosNoQuintal(lote: LoteComCasa, anexos: readonly ComodoDoPrograma[], pede: number, sala: number, daPorta: readonly Ret[], porta: number, proporcao: number, sorte: () => number): ComodoPosto[] | null {
  const { W, H, casa } = lote
  const falta = pede - area(casa)
  if (falta <= 0) return []
  const postos: ComodoPosto[] = []
  const postas: Ret[] = []
  let feito = 0
  for (const [n, c] of anexos.slice(0, ANEXOS_NO_QUINTAL).entries()) {
    const teto = Math.min(c.teto, sala)
    // Com mais um anexo por vir, este leva a parte dele; o último, o que falta.
    const resto = Math.min(anexos.length, ANEXOS_NO_QUINTAL) - n - 1
    const minimo = resto > 0 && falta - feito > teto ? Math.ceil((falta - feito) / 2) : falta - feito
    const alvo = Math.max(minimo, Math.min(c.ideal, teto))
    let melhor: { q: Ret; nota: number } | null = null
    for (const [aEsquerda, naRua] of CANTOS) {
      for (const w of LADOS) {
        for (const h of LADOS) {
          const curto = Math.min(w, h)
          const longo = Math.max(w, h)
          if (w * h < minimo || w * h > teto || longo > proporcao * curto || curto < c.minimo[0] || longo < c.minimo[1]) continue
          const q: Ret = { x: aEsquerda ? 0 : W - w, y: naRua ? 0 : H - h, w, h }
          if (q.x < 0 || q.y < 0 || [casa, ...postas].some((p) => seSobrepoem(p, q))) continue
          const nota = Math.abs(w * h - alvo) / alvo + sorte() * SORTE_DA_MEDIDA + (naRua === (c.uso === 'oficina') ? 0 : PESO_DO_LADO_ERRADO)
          if (melhor !== null && nota >= melhor.nota) continue
          const livre = quintalEmVolta(lote, [...postas, q])
          if (livre === null || [...postas, q].some((p) => beiraNoQuintal(p, livre, W, H) < porta)) continue
          if (!daPorta.some((d) => beiraNoQuintal(d, livre, W, H) >= porta)) continue
          melhor = { q, nota }
        }
      }
    }
    if (melhor === null) return null
    postas.push(melhor.q)
    postos.push({ comodo: c, partes: [melhor.q] })
    feito += area(melhor.q)
    if (feito >= falta) return postos
  }
  return null
}
