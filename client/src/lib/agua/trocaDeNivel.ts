/**
 * A TROCA DE NÍVEL da água no desenho (pedido de 08/12/2026, protótipo aprovado
 * `docs/design/agua-niveis/prototipo.html`, "o tempo das trocas"). Lógica pura:
 * o shader (`pixi/aguaDoMapa.ts`) só lê o nível de agora e a laje molhada de
 * cada água.
 *
 * - A água sobe ou desce inteira em 1,2 s, na curva cubic-bezier(0.65, 0, 0.35, 1)
 *   (devagar-rápido-devagar: é algo que se move na tela, e a curva mais forte
 *   ficava parada nos primeiros 200 ms, o clique parecia não ter pego).
 * - Trocar no meio volta DE ONDE ESTÁ, com o tempo proporcional ao que falta.
 * - Com "menos movimento" ou os efeitos do mapa desligados, a troca leva 200 ms.
 * - A laje encharca enquanto a água sobe e, quando ela termina de descer, seca
 *   em 8 s (só a cor muda; não é movimento, vale também com menos movimento).
 * - A água que aparece pela primeira vez (mapa aberto, piso trocado) já nasce no
 *   nível dela, sem subir na frente de ninguém.
 */

export const TROCA_MS = 1200
export const TROCA_REDUZIDA_MS = 200
export const SECAGEM_S = 8

/** cubic-bezier como no CSS. */
export function cubicBezier(x1: number, y1: number, x2: number, y2: number): (x: number) => number {
  const cx = 3 * x1
  const bx = 3 * (x2 - x1) - cx
  const ax = 1 - cx - bx
  const cy = 3 * y1
  const by = 3 * (y2 - y1) - cy
  const ay = 1 - cy - by
  const xDe = (t: number): number => ((ax * t + bx) * t + cx) * t
  const yDe = (t: number): number => ((ay * t + by) * t + cy) * t
  return (x) => {
    if (x <= 0) return 0
    if (x >= 1) return 1
    let lo = 0
    let hi = 1
    let t = x
    for (let i = 0; i < 24; i += 1) {
      const v = xDe(t)
      if (Math.abs(v - x) < 1e-5) break
      if (v < x) lo = t
      else hi = t
      t = (lo + hi) / 2
    }
    return yDe(t)
  }
}

export const curvaDaTroca = cubicBezier(0.65, 0, 0.35, 1)

interface Troca {
  valor: number
  de: number
  para: number
  t0: number
  dur: number
  ativa: boolean
  /** 0 seca a 1 encharcada. */
  molhada: number
  /** O último instante andado (ms), para a secagem contar o tempo de verdade. */
  visto: number
}

export interface NiveisDasAguas {
  /**
   * O nível pedido de uma água (0 Baixa, 1 Alta). `reduzido`: menos movimento ou efeitos desligados. Água nova
   * (nunca vista) já fica no nível, sem troca.
   */
  mirar: (id: string, para: number, agora: number, reduzido: boolean) => void
  /** Anda todas as trocas e a secagem até `agora`. Devolve se alguma ainda mexe (troca ou secagem). */
  andar: (agora: number) => boolean
  /** Alguma troca ou secagem em curso. */
  ativo: () => boolean
  /** O nível de agora (0 a 1) e a laje molhada (0 a 1) da água. Sem registro: Baixa e seca. */
  estado: (id: string) => { nivel: number; molhada: number }
  /** Esquece as águas que não estão em `vivas` (apagadas, outro piso). */
  manter: (vivas: ReadonlySet<string>) => void
  /** Esquece tudo: a próxima água de cada id nasce no nível dela (cena nova). */
  limpar: () => void
}

/** Na Alta a laje encharca (a partir de 0,35 do nível, toda em 0,9). */
function encharcada(nivel: number): number {
  return Math.min(1, Math.max(0, (nivel - 0.35) / 0.55))
}

export function criarNiveisDasAguas(): NiveisDasAguas {
  const trocas = new Map<string, Troca>()

  function andarUma(troca: Troca, agora: number): boolean {
    const dt = Math.max(0, Math.min(0.25, (agora - troca.visto) / 1000))
    troca.visto = agora
    if (troca.ativa) {
      const p = Math.min(1, (agora - troca.t0) / troca.dur)
      troca.valor = troca.de + (troca.para - troca.de) * curvaDaTroca(p)
      if (p >= 1) {
        troca.valor = troca.para
        troca.ativa = false
      }
    }
    const molha = encharcada(troca.valor)
    if (molha > troca.molhada) troca.molhada = molha
    else if (troca.valor < 0.02 && troca.molhada > 0) troca.molhada = Math.max(0, troca.molhada - dt / SECAGEM_S)
    return troca.ativa || (troca.valor < 0.02 && troca.molhada > 0)
  }

  return {
    mirar(id, para, agora, reduzido) {
      const troca = trocas.get(id)
      if (troca === undefined) {
        trocas.set(id, { valor: para, de: para, para, t0: agora, dur: 0, ativa: false, molhada: encharcada(para), visto: agora })
        return
      }
      if (troca.para === para) return
      andarUma(troca, agora)
      troca.de = troca.valor
      troca.para = para
      troca.t0 = agora
      troca.dur = Math.max(1, (reduzido ? TROCA_REDUZIDA_MS : TROCA_MS) * Math.abs(para - troca.valor))
      troca.ativa = troca.valor !== para
    },
    andar(agora) {
      let mexe = false
      for (const troca of trocas.values()) if (andarUma(troca, agora)) mexe = true
      return mexe
    },
    ativo() {
      for (const troca of trocas.values()) if (troca.ativa || (troca.valor < 0.02 && troca.molhada > 0)) return true
      return false
    },
    estado(id) {
      const troca = trocas.get(id)
      return troca === undefined ? { nivel: 0, molhada: 0 } : { nivel: troca.valor, molhada: troca.molhada }
    },
    manter(vivas) {
      for (const id of [...trocas.keys()]) if (!vivas.has(id)) trocas.delete(id)
    },
    limpar() {
      trocas.clear()
    },
  }
}
