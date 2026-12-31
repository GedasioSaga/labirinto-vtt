/**
 * OS SÓLIDOS: as peças de que se fazem as obras grandes (barragem, torre, canhão, estátua, cidadela). Cada uma é um dado
 * simples, `{ f, x, y, g, a, b, z0, z1, m, ... }`: a forma, o lugar, o giro, as medidas, de que altura a que altura (em
 * quadrados de sombra) e o material. Aqui mora só a conta de forma; quem pinta é o `pintorDosSolidos.js`.
 *
 * Formas: `caixa` (a por b; `aguas` 2 ou 4 faz telhado), `roda` (raio a, `furo` por dentro; `topo` cone ou cúpula),
 * `cano` (deitado: comprido a, raio b atrás e `b2` na boca), `ovo` (a por b, abaulado), `faixa` (linha `p`, largura a;
 * `borda` pinta só tantos quadrados da beira para dentro: o resto está coberto por outra peça. Na faixa, `de` e `ate` contam do meio para a esquerda de quem anda nela) e `mancha` (contorno `p`).
 */
import { caixaDosPontos, comprimento } from '../contas.js'

/** O que `medir` responde: distância até a beira (negativa dentro), lugar na peça e para onde a beira mais perto olha. */
export const M = { d: 0, u: 0, v: 0, nx: 0, ny: 0, k: 0 }

const VOLTA = Math.PI * 2

const FORMAS = {
  caixa(o, x, y) {
    const [c, s] = [Math.cos(o.g || 0), Math.sin(o.g || 0)]
    const [dx, dy] = [x - o.x, y - o.y]
    const u = dx * c + dy * s
    const v = dy * c - dx * s
    const [qu, qv] = [Math.abs(u) - o.a / 2, Math.abs(v) - o.b / 2]
    const pelaPonta = o.aguas === 2 ? false : qu > qv
    M.d = qu > 0 && qv > 0 ? comprimento(qu, qv) : Math.max(qu, qv)
    M.u = u
    M.v = v
    M.nx = pelaPonta ? Math.sign(u) * c : -Math.sign(v) * s
    M.ny = pelaPonta ? Math.sign(u) * s : Math.sign(v) * c
    // Quanto se sobe da beira até a cumeeira.
    M.k = o.aguas === 2 ? -qv : -Math.max(qu, qv)
  },
  roda(o, x, y) {
    const [dx, dy] = [x - o.x, y - o.y]
    let r = comprimento(dx, dy)
    const giro = Math.atan2(dy, dx)
    let [nx, ny] = r > 0.001 ? [dx / r, dy / r] : [0, 0]
    if (o.lados) {
      const eixo = (Math.floor(((giro - (o.g || 0)) / VOLTA) * o.lados) + 0.5) * (VOLTA / o.lados) + (o.g || 0)
      r = (r * Math.cos(giro - eixo)) / Math.cos(Math.PI / o.lados)
      ;[nx, ny] = [Math.cos(eixo), Math.sin(eixo)]
    }
    const porDentro = o.furo && o.furo - r > r - o.a
    M.d = porDentro ? o.furo - r : r - o.a
    M.u = giro * o.a
    M.v = r
    M.nx = porDentro ? -nx : nx
    M.ny = porDentro ? -ny : ny
    M.k = o.a - r
  },
  cano(o, x, y) {
    const [c, s] = [Math.cos(o.g || 0), Math.sin(o.g || 0)]
    const [dx, dy] = [x - o.x, y - o.y]
    const u = dx * c + dy * s
    const v = dy * c - dx * s
    const t = Math.min(1, Math.max(0, u / o.a))
    const r = o.b + ((o.b2 ?? o.b) - o.b) * t
    M.d = u < 0 ? comprimento(u, v) - o.b : Math.max(Math.abs(v) - r, u - o.a)
    M.u = u
    M.v = v
    M.k = Math.min(1, Math.abs(v) / r)
    M.nx = -Math.sign(v) * s * M.k
    M.ny = Math.sign(v) * c * M.k
  },
  ovo(o, x, y) {
    const [c, s] = [Math.cos(o.g || 0), Math.sin(o.g || 0)]
    const [dx, dy] = [x - o.x, y - o.y]
    const u = dx * c + dy * s
    const v = dy * c - dx * s
    const k = comprimento(u / o.a, v / o.b)
    M.d = (k - 1) * Math.min(o.a, o.b)
    M.u = u
    M.v = v
    const [gu, gv] = [u / (o.a * o.a), v / (o.b * o.b)]
    const l = comprimento(gu, gv) || 1
    M.k = Math.min(1, k)
    M.nx = ((gu * c - gv * s) / l) * M.k
    M.ny = ((gu * s + gv * c) / l) * M.k
  },
  faixa(o, x, y) {
    let perto = Infinity
    const trechos = o.trechos || trechosDe(o)
    for (let i = 0; i < trechos.length; i += 1) {
      const { ax, ay, ux, uy, l, s0, primeiro, ultimo } = trechos[i]
      const [dx, dy] = [x - ax, y - ay]
      const t = dx * ux + dy * uy
      const dentro = t < 0 ? 0 : t > l ? l : t
      const [qx, qy] = [dx - ux * dentro, dy - uy * dentro]
      const d2 = qx * qx + qy * qy
      if (d2 >= perto - 1e-9) continue
      perto = d2
      const v = dy * ux - dx * uy
      // As pontas são retas: o que passa delas está fora, por mais perto que esteja da linha.
      const passa = Math.max(primeiro ? -t : 0, ultimo ? t - l : 0)
      const v2 = passa > 0 ? v : Math.sign(v || 1) * Math.sqrt(d2)
      const de = o.ate === undefined ? -o.a / 2 : o.de
      const ate = o.ate === undefined ? o.a / 2 : o.ate
      const [q0, q1] = [de - v2, v2 - ate]
      const lado = q1 > q0 ? 1 : -1
      M.d = Math.max(q0, q1, passa > 0 ? passa : -Infinity)
      M.u = s0 + t
      M.v = v2
      M.nx = -uy * lado
      M.ny = ux * lado
      M.k = (v2 - de) / (ate - de)
    }
    if (perto === Infinity) M.d = 99
  },
  mancha(o, x, y) {
    let [perto, dentro] = [Infinity, false]
    const { p } = o
    for (let i = 0, j = p.length - 1; i < p.length; j = i, i += 1) {
      const [ax, ay] = p[j]
      const [ex, ey] = [p[i][0] - ax, p[i][1] - ay]
      const l = ex * ex + ey * ey || 1e-9
      const t = Math.min(1, Math.max(0, ((x - ax) * ex + (y - ay) * ey) / l))
      const [dx, dy] = [x - ax - ex * t, y - ay - ey * t]
      const d = dx * dx + dy * dy
      if (d < perto) [perto, M.nx, M.ny] = [d, dx, dy]
      if (p[i][1] > y !== ay > y && x < ax + ((y - ay) * ex) / ey) dentro = !dentro
    }
    const d = Math.sqrt(perto)
    M.d = dentro ? -d : d
    const l = d < 1e-6 ? 1 : dentro ? -d : d
    M.nx /= l
    M.ny /= l
    M.u = x
    M.v = y
    M.k = -M.d
  },
}

/** Mede a peça `o` no ponto: a resposta fica em `M`, que é uma só para não encher a memória a cada pixel. */
export function medir(o, x, y) {
  FORMAS[o.f](o, x, y)
  return M
}

const trechosFeitos = new WeakMap()
/** Os trechos retos de uma faixa, com a direção e o começo de cada um já contados. */
function trechosDe(o) {
  let feitos = trechosFeitos.get(o)
  if (feitos) return feitos
  let s0 = 0
  // A volta fechada não tem ponta: cortada reta ali, ela abriria uma falha na emenda.
  const [a, z] = [o.p[0], o.p.at(-1)]
  const fechada = o.p.length > 3 && a[0] === z[0] && a[1] === z[1]
  feitos = o.p.slice(1).map((b, i) => {
    const [ax, ay] = o.p[i]
    const l = comprimento(b[0] - ax, b[1] - ay) || 1e-6
    const trecho = { ax, ay, ux: (b[0] - ax) / l, uy: (b[1] - ay) / l, l, s0, primeiro: i === 0 && !fechada, ultimo: i === o.p.length - 2 && !fechada }
    s0 += l
    return trecho
  })
  trechosFeitos.set(o, feitos)
  return feitos
}
/** A mesma peça só com os trechos que chegam a esta caixa: uma muralha tem cem, e cada azulejo vê dois ou três. */
export function soDaqui(o, [x0, y0, x1, y1], folga) {
  if (o.f !== 'faixa' || o.p.length < 4) return o
  const r = folga + (o.ate === undefined ? o.a / 2 : Math.max(Math.abs(o.de), Math.abs(o.ate)))
  const trechos = trechosDe(o).filter(({ ax, ay, ux, uy, l }) => {
    const [bx, by] = [ax + ux * l, ay + uy * l]
    return Math.max(ax, bx) + r > x0 && Math.min(ax, bx) - r < x1 && Math.max(ay, by) + r > y0 && Math.min(ay, by) - r < y1
  })
  return { ...o, trechos }
}

const caixas = new WeakMap()
/** A caixa do chão da peça, em quadrados. */
export function caixaDoSolido(o) {
  let caixa = caixas.get(o)
  if (caixa) return caixa
  if (o.p) caixa = caixaDosPontos(o.p, o.f === 'mancha' ? 0 : o.ate === undefined ? o.a / 2 : Math.max(Math.abs(o.de), Math.abs(o.ate)))
  else {
    const r = o.f === 'caixa' ? comprimento(o.a, o.b) / 2 : o.f === 'cano' ? o.a + o.b : Math.max(o.a, o.b || 0)
    caixa = [o.x - r, o.y - r, o.x + r, o.y + r]
  }
  caixas.set(o, caixa)
  return caixa
}
/** A mesma caixa com a sombra que a peça joga. */
export function caixaComSombra(o, estica = 1) {
  const [x0, y0, x1, y1] = caixaDoSolido(o)
  const s = (o.z1 - (o.z0 || 0)) * estica + 0.6
  return [x0 - 0.6, y0 - 0.6, x1 + s, y1 + s]
}

/** Um lugar com giro: `em(u, v)` devolve o ponto do mapa a `u` para a frente e `v` para a direita. */
export function daqui(x, y, g, tam = 1) {
  const [c, s] = [Math.cos(g), Math.sin(g)]
  return (u, v) => [x + (u * c - v * s) * tam, y + (u * s + v * c) * tam]
}
