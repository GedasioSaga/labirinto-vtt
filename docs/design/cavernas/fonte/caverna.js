/**
 * A CAVERNA: o dado. Puro, sem tela, sem relógio e sem sorteio solto: vira `client/src/regras/caverna/` na próxima fatia.
 *
 * O mapa nasce cheio de rocha. Cada meio quadrado guarda um NÍVEL (o buraco, três andares de chão mais o fundo, ou a
 * rocha) e um LÍQUIDO. Quem mexe devolve um estado novo e copia só o que mudou; o estado velho serve ao desfazer.
 */
import { comprimento, entre } from './contas.js'

/** Quantas células cabem num quadrado do mapa, de lado. */
export const CELULAS = 2

export const ABISMO = 0
export const FUNDO = 1
export const CHAO = 2
export const ALTO = 3
export const MAIS_ALTO = 4
export const ROCHA = 5

export const SECO = 0
export const AGUA = 1
export const LAVA = 2

/** A altura de cada nível, em quadrados, com o chão comum no zero. É a mesma do desenho e da sombra. */
export const ALTURA = [-3.4, -0.8, 0, 0.9, 1.8, 3.9]
export const NOME_DO_NIVEL = ['o abismo', 'o fundo', 'o chão', 'o alto', 'o mais alto', 'a rocha']

export const APARENCIA_PADRAO = { rocha: 'cinza', enrugada: 0.65, pedras: 0.55, plantas: 0.45, umidade: 0.3 }

export function criarEstado(largura = 160, altura = 120, grao = 1) {
  const n = largura * altura * CELULAS * CELULAS
  return {
    largura, altura, grao,
    aparencia: { ...APARENCIA_PADRAO },
    nivel: new Uint8Array(n).fill(ROCHA),
    liquido: new Uint8Array(n),
    ligacoes: [], luzes: [], objetos: [], proximo: 1,
  }
}

/** O nível na malha; fora do mapa é rocha. */
export function nivelEm(estado, x, y) {
  const i = Math.floor(x * CELULAS)
  const j = Math.floor(y * CELULAS)
  const L = estado.largura * CELULAS
  return i < 0 || j < 0 || i >= L || j >= estado.altura * CELULAS ? ROCHA : estado.nivel[j * L + i]
}

export function liquidoEm(estado, x, y) {
  const i = Math.floor(x * CELULAS)
  const j = Math.floor(y * CELULAS)
  const L = estado.largura * CELULAS
  return i < 0 || j < 0 || i >= L || j >= estado.altura * CELULAS ? SECO : estado.liquido[j * L + i]
}

/** Chama `f(índice, x, y)` no meio de cada célula que toca a caixa (em quadrados). */
export function cadaCelula(estado, [x0, y0, x1, y1], f) {
  const L = estado.largura * CELULAS
  const A = estado.altura * CELULAS
  const i0 = entre(Math.floor(x0 * CELULAS), 0, L)
  const i1 = entre(Math.ceil(x1 * CELULAS), 0, L)
  const j1 = entre(Math.ceil(y1 * CELULAS), 0, A)
  for (let j = entre(Math.floor(y0 * CELULAS), 0, A); j < j1; j += 1) for (let i = i0; i < i1; i += 1) f(j * L + i, (i + 0.5) / CELULAS, (j + 0.5) / CELULAS)
}

/** A caixa das células que `f` mudou, ou `null`. */
export function caixaDasMudancas(estado, antes, depois, dentro) {
  const L = estado.largura * CELULAS
  let caixa = null
  cadaCelula(estado, dentro, (q) => {
    if (antes[q] === depois[q]) return
    const i = q % L
    const j = Math.floor(q / L)
    if (!caixa) caixa = [i, j, i + 1, j + 1]
    else caixa = [Math.min(caixa[0], i), Math.min(caixa[1], j), Math.max(caixa[2], i + 1), Math.max(caixa[3], j + 1)]
  })
  return caixa && caixa.map((v) => v / CELULAS)
}

/**
 * Manchas de células ligadas por lado em que `vale(q)` é verdade: `dono[q]` diz o número da mancha (0 = nenhuma) e
 * `manchas[n - 1]` guarda tamanho e uma célula dela.
 */
export function manchas(L, A, vale) {
  const dono = new Int32Array(L * A)
  const pilha = new Int32Array(L * A)
  const lista = []
  for (let comeco = 0; comeco < L * A; comeco += 1) {
    if (dono[comeco] || !vale(comeco)) continue
    const n = lista.length + 1
    let topo = 0
    let tamanho = 0
    pilha[topo++] = comeco
    dono[comeco] = n
    while (topo) {
      const q = pilha[--topo]
      tamanho += 1
      const i = q % L
      if (i > 0 && !dono[q - 1] && vale(q - 1)) { dono[q - 1] = n; pilha[topo++] = q - 1 }
      if (i < L - 1 && !dono[q + 1] && vale(q + 1)) { dono[q + 1] = n; pilha[topo++] = q + 1 }
      if (q >= L && !dono[q - L] && vale(q - L)) { dono[q - L] = n; pilha[topo++] = q - L }
      if (q < L * (A - 1) && !dono[q + L] && vale(q + L)) { dono[q + L] = n; pilha[topo++] = q + L }
    }
    lista.push({ n, tamanho, celula: comeco })
  }
  return { dono, lista }
}

/** O lugar de um ponto numa ligação: quanto andou (`t`, em quadrados) e quanto saiu do meio (`lado`). */
export function naLigacao(l, x, y) {
  const dx = l.b[0] - l.a[0]
  const dy = l.b[1] - l.a[1]
  const total = comprimento(dx, dy) || 1e-6
  const ux = dx / total
  const uy = dy / total
  return { t: (x - l.a[0]) * ux + (y - l.a[1]) * uy, lado: (y - l.a[1]) * ux - (x - l.a[0]) * uy, total, ux, uy }
}

export const caixaDaLigacao = (l, folga = 0) => {
  const f = l.largura / 2 + folga
  return [Math.min(l.a[0], l.b[0]) - f, Math.min(l.a[1], l.b[1]) - f, Math.max(l.a[0], l.b[0]) + f, Math.max(l.a[1], l.b[1]) + f]
}

/** Até onde uma luz chega, em quadrados. O facho cai de cima e a poeira dele sobe pelo rumo. */
export function caixaDaLuz(l) {
  if (l.tipo !== 'facho') return [l.x - l.raio, l.y - l.raio, l.x + l.raio, l.y + l.raio]
  const [fx, fy] = [l.x + Math.cos(l.giro) * l.comprimento, l.y + Math.sin(l.giro) * l.comprimento]
  const r = l.raio * 1.6
  return [Math.min(l.x, fx) - r, Math.min(l.y, fy) - r, Math.max(l.x, fx) + r, Math.max(l.y, fy) + r]
}
