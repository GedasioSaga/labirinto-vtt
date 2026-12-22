import { ateAPeca, centroDoPonto, PASSO, pontoEm, type PecaMedida, type Ponto, type SalaMedida } from './medida'

/*
 * O ESPAÇO LIVRE DA SALA (22/12/2026): o maior retângulo vazio e até onde se anda a partir da porta, na malha fina de
 * `medida.ts`.
 */

/** A área, em casas², do maior retângulo de chão sem nada em cima (nem tapete), nos eixos da sala. */
export function maiorRetanguloVazio(s: SalaMedida): number {
  const altura = new Uint16Array(s.colunas)
  let maior = 0
  for (let l = 0; l < s.linhas; l += 1) {
    // O maior retângulo que termina nesta linha: a pilha guarda as colunas de altura crescente.
    const pilha: number[] = []
    for (let c = 0; c <= s.colunas; c += 1) {
      const i = l * s.colunas + c
      const h = c === s.colunas ? 0 : s.chao[i] === 1 && s.vestido[i] === 0 ? altura[c] + 1 : 0
      while (pilha.length > 0 && altura[pilha[pilha.length - 1]] >= h) {
        const topo = altura[pilha[pilha.length - 1]]
        pilha.pop()
        const esquerda = pilha.length === 0 ? 0 : pilha[pilha.length - 1] + 1
        maior = Math.max(maior, topo * (c - esquerda))
      }
      if (c === s.colunas) continue
      altura[c] = h
      pilha.push(c)
    }
  }
  return maior * PASSO * PASSO
}

export interface Andado {
  /** Do chão alcançado até o ponto e até a peça, em casas (infinito = não se sai da porta). */
  readonly ateOPonto: (p: Ponto) => number
  readonly ateAPeca: (p: PecaMedida) => number
  /** A distância que falta até cada outra entrada que não se alcança. */
  readonly portasSemCaminho: readonly number[]
}

/**
 * Anda da primeira entrada por todo o chão em que cabe um corpo de `largura` casas. `barra` diz quais peças firmes
 * seguram o passo. `null` = a sala não tem porta nem vão.
 */
export function andarDaPorta(s: SalaMedida, largura: number, barra: (p: PecaMedida) => boolean): Andado | null {
  if (s.entradas.length === 0) return null
  const segura = s.pecas.map(barra)
  const raio = largura / 2 / PASSO
  const volta: { dc: number; dl: number }[] = []
  for (let dl = -Math.ceil(raio); dl <= Math.ceil(raio); dl += 1) for (let dc = -Math.ceil(raio); dc <= Math.ceil(raio); dc += 1) if (Math.hypot(dc, dl) < raio) volta.push({ dc, dl })
  const fechado = new Uint8Array(s.chao.length)
  for (let i = 0; i < s.chao.length; i += 1) {
    if (s.chao[i] === 1 && (s.dono[i] === 0 || !segura[s.dono[i] - 1])) continue
    const [c, l] = [i % s.colunas, Math.floor(i / s.colunas)]
    for (const { dc, dl } of volta) if (c + dc >= 0 && c + dc < s.colunas && l + dl >= 0 && l + dl < s.linhas) fechado[(l + dl) * s.colunas + c + dc] = 1
  }
  // A entrada é a casa inteira colada à porta: um móvel que a toma em parte não prende quem entra pelo resto dela.
  const daEntrada = (e: Ponto): number[] => {
    const out: number[] = []
    for (let y = e.y - 0.5 + PASSO / 2; y < e.y + 0.5; y += PASSO)
      for (let x = e.x - 0.5 + PASSO / 2; x < e.x + 0.5; x += PASSO) {
        const i = pontoEm(s, { x, y })
        if (i >= 0 && fechado[i] === 0) out.push(i)
      }
    return out
  }
  const visto = new Uint8Array(s.chao.length)
  const fila = daEntrada(s.entradas[0])
  for (const i of fila) visto[i] = 1
  for (let k = 0; k < fila.length; k += 1) {
    const i = fila[k]
    const c = i % s.colunas
    for (const j of [c > 0 ? i - 1 : -1, c < s.colunas - 1 ? i + 1 : -1, i - s.colunas, i + s.colunas]) {
      if (j < 0 || j >= visto.length || visto[j] === 1 || fechado[j] === 1) continue
      visto[j] = 1
      fila.push(j)
    }
  }
  const pisados = fila.map((i) => centroDoPonto(s, i))
  const menor = (d: (q: Ponto) => number): number => {
    let m = Number.POSITIVE_INFINITY
    for (const q of pisados) m = Math.min(m, d(q))
    return m
  }
  const ateOPonto = (p: Ponto): number => menor((q) => Math.hypot(q.x - p.x, q.y - p.y))
  return {
    ateOPonto,
    ateAPeca: (p) => menor((q) => ateAPeca(q, p)),
    portasSemCaminho: s.entradas.slice(1).filter((e) => !daEntrada(e).some((i) => visto[i] === 1)).map(ateOPonto),
  }
}
