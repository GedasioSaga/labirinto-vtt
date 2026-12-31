/**
 * AS PEÇAS DO DESERTO E DA AREIA DE FERRO (P57), pintadas por relevo como as do sul: cacto, acácia, camelo, tenda e ossada; ouriço, lâmina,
 * pedra magnética, placa, espinheiro e planta de metal. A altura de cada ponto dá a luz, de cima à esquerda.
 */
import type { NomeDaPecaDoQuintal } from '../../../regras/cidade/blocoDoQuintal'
import { entre, mistura, suave } from '../../../regras/cidade/contas'
import type { Cor } from '../../../regras/cidade/estilo'
import { DIRECAO_DA_SOMBRA } from '../../../lib/sombra'
import { PX } from '../medida'
import { ruido, sorte, type PecaDeRelevo, type Planta, type PontoDoRelevo } from '../relevo'

type Em = Planta['em']
type Par = readonly [number, number]
/** De A a B, afinando do primeiro raio para o segundo. */
type Risco = readonly [ax: number, ay: number, bx: number, by: number, r0: number, r1: number]

const VOLTA = Math.PI * 2
const comprimento = Math.hypot
const NADA: PontoDoRelevo = { z: -1, d: 9, cor: null }
const vidro = (a: Cor, b: Cor, t: number): Cor => [mistura(a[0], b[0], t), mistura(a[1], b[1], t), mistura(a[2], b[2], t)]
function sujo([r, g, b]: Cor, x: number, y: number, s: number, quanto = 0.2): Cor {
  const f = 1 + ruido(x * 11, y * 11, s) * quanto + ruido(x * 2.6, y * 2.6, s + 7) * quanto * 0.8
  return [r * f, g * f, b * f]
}

/** A rocha solta, em planos. */
function pedra(s: number, tom: Cor): Planta {
  const lados = 6 + (s % 3)
  const planos = Array.from({ length: lados }, (_, k) => {
    const a = ((k + sorte(s, k, 7) * 0.6) / lados) * VOLTA
    return [Math.cos(a), Math.sin(a), 0.62 + sorte(s, k, 8) * 0.36, 0.7 + sorte(s, k, 9) * 1.2]
  })
  return peca(2.4, 2.4, (x, y) => {
    let [z, d] = [0.85 + ruido(x * 3, y * 3, s) * 0.2, -9]
    for (const [co, si, r, ingreme] of planos) {
      const longe = x * co + y * si
      d = Math.max(d, longe - r - ruido(x * 4, y * 4, s) * 0.06)
      z = Math.min(z, (r + 0.05 - longe) * ingreme * 1.6 + 0.12)
    }
    if (d > 0) return NADA
    const f = 1 + ruido(x * 11, y * 11, s) * 0.2 + ruido(x * 2, y * 2, s + 3) * 0.16
    return { z, d, cor: [tom[0] * f, tom[1] * f, tom[2] * f] }
  }, 0.06, 1.05)
}

/** Distância ao trecho e quanto dele já andou (0 a 1). */
function aoTrecho(x: number, y: number, ax: number, ay: number, bx: number, by: number): Par {
  const [dx, dy] = [bx - ax, by - ay]
  const t = entre(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1)
  return [comprimento(x - ax - dx * t, y - ay - dy * t), t]
}
/** Um galho ou osso redondo do ponto A ao B, que afina de `r0` para `r1`: quanto o ponto está dentro dele. */
function rolico(x: number, y: number, [ax, ay, bx, by, r0, r1]: Risco): readonly [number, number, number] {
  const [d, t] = aoTrecho(x, y, ax, ay, bx, by)
  return [d - mistura(r0, r1, t), t, d / mistura(r0, r1, t)]
}
/** O mais alto de uma lista de rolicos: `cor(t, k)` dá a tinta. */
function feixe(riscos: readonly Risco[], altura: (t: number, k: number) => number, tinta: (t: number, k: number, x: number, y: number) => Cor): Em {
  return (x, y) => {
    let o = NADA
    riscos.forEach((r, k) => {
      const [d, t, f] = rolico(x, y, r)
      if (d > 0) return
      const z = altura(t, k) + Math.sqrt(Math.max(0, 1 - f * f)) * mistura(r[4], r[5], t) * 1.1
      if (z > o.z) o = { z, d, cor: tinta(t, k, x, y) }
    })
    return o
  }
}
const porCima = (...pinturas: readonly Em[]): Em => (x, y) => pinturas.reduce((o, p) => { const v = p(x, y); return v.cor !== null && (o.cor === null || v.z > o.z) ? v : o }, NADA)
const peca = (lado: number, alto: number, em: Em, traco = 0.05, relevo = 1): Planta => ({ lado, alto, em, duro: { traco, relevo } })

// ---------------------------------------------------------------- deserto

/** O cacto de bracos visto de cima: colunas caneladas, cada uma com a estrela de espinhos no topo. */
function cacto(s: number, florido: boolean): Planta {
  const n = 2 + (s % 3)
  const colunas = [[0, 0, 0.44, 1.7], ...Array.from({ length: n }, (_, k) => { const a = ((k + sorte(s, k) * 0.5) / n) * VOLTA; const l = 0.56 + sorte(s, k, 1) * 0.2; return [Math.cos(a) * l, Math.sin(a) * l, 0.24 + sorte(s, k, 2) * 0.08, 1 + sorte(s, k, 3) * 0.4] })]
  const bracos = colunas.slice(1).map(([x, y, r]): Risco => [0, 0, x, y, r * 0.8, r * 0.8])
  return peca(2.4, 2.4, porCima(feixe(bracos, () => 0.4, (_t, _k, x, y) => sujo([96, 124, 88], x, y, s)), (x, y) => {
    let o = NADA
    colunas.forEach(([cx, cy, r, alto], k) => {
      const [dx, dy] = [x - cx, y - cy]
      const [d, a] = [comprimento(dx, dy), Math.atan2(dy, dx)]
      const gomo = Math.cos(a * (k > 0 ? 9 : 13) + s)
      const fora = d - r * (1 + gomo * 0.08)
      if (fora > 0) return
      const z = alto + (1 - (d / r) ** 2) * r * 0.9 + gomo * 0.05 * (d / r)
      if (z < o.z) return
      const espinho = gomo > 0.86 && d > r * 0.18 ? 0.55 : 0
      let cor = vidro([88, 118, 84], [142, 168, 112], 0.5 + gomo * 0.4 - (d / r) * 0.25)
      cor = vidro(cor, [226, 218, 184], espinho * suave(0.3, 0.9, Math.sin(d * 46) * 0.5 + 0.5))
      if (florido && d < r * 0.42) cor = vidro([214, 116, 128], [240, 206, 156], suave(0.22, 0.05, d / r))
      o = { z, d: fora, cor: sujo(cor, x, y, s, 0.1) }
    })
    return o
  }), 0.045, 0.75)
}

/** Figueira do deserto: raquetes deitadas umas nas outras. */
function raquetes(s: number): Planta {
  const lista = Array.from({ length: 11 }, (_, k) => { const a = k * 2.4 + s; const l = Math.sqrt(k / 11) * 0.95; return [Math.cos(a) * l, Math.sin(a) * l, a + (sorte(s, k) - 0.5), 0.3 + sorte(s, k, 1) * 0.12, 1.3 - l * 0.7 + sorte(s, k, 2) * 0.2] })
  return peca(2.8, 2.8, (x, y) => {
    let o = NADA
    for (const [cx, cy, a, r, alto] of lista) {
      const [dx, dy] = [x - cx, y - cy]
      const [u, v] = [(dx * Math.cos(a) + dy * Math.sin(a)) / 1.3, dy * Math.cos(a) - dx * Math.sin(a)]
      const f = comprimento(u, v) / r
      if (f > 1 || alto + (1 - f) * 0.1 < o.z) continue
      const furo = Math.sin(u * 30) * Math.sin(v * 30) > 0.72 ? 0.5 : 0
      o = { z: alto + (1 - f * f) * 0.16, d: (f - 1) * r, cor: vidro(sujo([124, 148, 98], x, y, s, 0.12), [224, 214, 170], furo) }
    }
    return o
  }, 0.045, 0.9)
}

/** A acácia: copa rala e chata em prateleiras, com os galhos à vista entre elas. */
function acacia(s: number, seca: boolean): Planta {
  const galhos: Risco[] = []
  const tufos: (readonly [x: number, y: number, r: number])[] = []
  for (let k = 0; k < 7; k += 1) {
    const a = ((k + sorte(s, k) * 0.7) / 7) * VOLTA
    const l = 0.8 + sorte(s, k, 1) * 0.35
    const [mx, my] = [Math.cos(a) * l * 0.55, Math.sin(a) * l * 0.55]
    galhos.push([0, 0, mx, my, 0.11, 0.07])
    for (const v of [-0.5, 0.05, 0.5]) {
      const [px, py] = [Math.cos(a + v) * (l + 0.55), Math.sin(a + v) * (l + 0.55)]
      galhos.push([mx, my, px, py, 0.06, 0.03])
      if (sorte(s, k, Math.round(v * 9) + 20) < (seca ? 0.35 : 0.9)) tufos.push([px, py, 0.34 + sorte(s, k, Math.round(v * 9)) * 0.22])
      if (!seca && sorte(s, k, Math.round(v * 9) + 40) < 0.7) tufos.push([(px + mx) / 2, (py + my) / 2, 0.26 + sorte(s, k, Math.round(v * 7)) * 0.16])
    }
  }
  // A copa fecha no meio: do alto quase não se vê o tronco.
  if (!seca) for (let k = 0; k < 6; k += 1) tufos.push([Math.cos(k * 2.4 + s) * 0.14 * k, Math.sin(k * 2.4 + s) * 0.14 * k, 0.3 + sorte(s, k, 70) * 0.2])
  const folha: Em = (x, y) => {
    let o = NADA
    tufos.forEach(([cx, cy, r], k) => {
      const d = comprimento(x - cx, y - cy) / r + ruido(x * 7, y * 7, s) * 0.7 + ruido(x * 17, y * 17, s + 1) * 0.5
      if (d > 1) return
      const z = 1.6 + (1 - d) * 0.22 + k * 0.004
      if (z > o.z) o = { z, d: (d - 1) * r * 0.5, cor: sujo(vidro([112, 116, 66], [168, 162, 98], sorte(s, k, 60)), x, y, s, 0.4) }
    })
    return o
  }
  return peca(4.8, 4.8, porCima(feixe(galhos, (t) => 0.7 + t * 0.5, (_t, _k, x, y) => sujo([142, 112, 84], x, y, s)), folha), 0.035, 0.8)
}

/** Um tufo de gravetos: o arbusto seco que rola, e o espinheiro da areia de ferro. */
function gravetos(s: number, quantos: number, R: number, [fundo, ponta]: readonly [Cor, Cor], farpas: boolean): Planta {
  const riscos: Risco[] = []
  for (let k = 0; k < quantos; k += 1) {
    const a = ((k + sorte(s, k) * 0.8) / quantos) * VOLTA
    const l = R * (0.6 + sorte(s, k, 1) * 0.4)
    const torce = (sorte(s, k, 2) - 0.5) * 1.3
    const m: Par = [Math.cos(a) * l * 0.5, Math.sin(a) * l * 0.5]
    const p: Par = [m[0] + Math.cos(a + torce) * l * 0.5, m[1] + Math.sin(a + torce) * l * 0.5]
    riscos.push([0, 0, ...m, 0.075, 0.05], [...m, ...p, 0.05, 0.014])
    if (farpas) for (const t of [0.25, 0.5, 0.75]) for (const v of [1, -1]) {
      const b: Par = [m[0] + (p[0] - m[0]) * t, m[1] + (p[1] - m[1]) * t]
      riscos.push([...b, b[0] + Math.cos(a + torce + v * 1.1) * 0.17, b[1] + Math.sin(a + torce + v * 1.1) * 0.17, 0.032, 0.008])
    }
  }
  return peca(R * 2 + 0.5, R * 2 + 0.5, feixe(riscos, (t, k) => 0.5 + sorte(s, k, 5) * 0.7 - t * 0.12, (_t, _k, x, y) => sujo(vidro(fundo, ponta, sorte(s, k, 6) * 0.5 + t * 0.5), x, y, s, 0.24)), 0.03, 0.9)
}

/** Espinha, costelas e caveira na areia: de osso no deserto, de ferro torcido na areia negra. */
function costelas(s: number, [L, A]: Par, tinta: Cor, comCaveira: boolean): Planta {
  const riscos: Risco[] = [[-L * 0.36, 0, L * 0.3, 0.05, A * 0.035, A * 0.03]]
  const n = 8
  for (let k = 0; k < n; k += 1) {
    const x = -L * 0.32 + (k / (n - 1)) * L * 0.5
    const abre = A * (0.24 + 0.2 * Math.sin(((k + 0.6) / n) * Math.PI))
    for (const v of [1, -1]) {
      if (sorte(s, k, v + 3) < 0.16) continue
      const m: Par = [x + L * 0.03, v * abre * 0.75]
      riscos.push([x, 0, ...m, A * 0.03, A * 0.028], [...m, x + L * 0.085, v * abre * (0.85 + sorte(s, k, v + 9) * 0.35), A * 0.028, A * 0.012])
    }
  }
  const corpo = feixe(riscos, (t, k) => (k > 0 ? 0.5 : 0.62) - (k % 2 === 1 ? 0 : 0.18) * t, (_t, _k, x, y) => sujo(tinta, x, y, s, 0.26))
  if (!comCaveira) return peca(L, A, corpo, 0.045, 0.9)
  const [cx, r] = [L * 0.4, A * 0.13]
  return peca(L, A, porCima(corpo, (x, y) => {
    const [dx, dy] = [x - cx, y - 0.05]
    const f = comprimento(dx / (r * 1.5), dy / (r * (dx > 0 ? 0.62 : 1)))
    if (f > 1) return NADA
    const olho = comprimento(dx + r * 0.2, Math.abs(dy) - r * 0.45) < r * 0.24
    return { z: 0.8 + (1 - f * f) * 0.3, d: (f - 1) * r, cor: olho ? [84, 66, 54] : sujo(tinta, x, y, s) }
  }), 0.045, 0.9)
}

const caveira = (): Planta => peca(1.6, 1.2, porCima(feixe([[-0.1, -0.12, -0.45, -0.42, 0.08, 0.05], [-0.45, -0.42, -0.3, -0.56, 0.05, 0.015], [-0.1, 0.12, -0.45, 0.42, 0.08, 0.05], [-0.45, 0.42, -0.3, 0.56, 0.05, 0.015]], () => 0.4, (_t, _k, x, y) => sujo([172, 150, 122], x, y, 4)), (x, y) => {
  const f = comprimento((x - 0.12) / 0.44, y / (x > 0.1 ? 0.15 : 0.23))
  if (f > 1) return NADA
  const olho = comprimento(x + 0.02, Math.abs(y) - 0.11) < 0.055 || (x > 0.42 && Math.abs(y) < 0.07 && Math.abs(y) > 0.02)
  return { z: 0.6 + (1 - f * f) * 0.3, d: (f - 1) * 0.2, cor: olho ? [78, 62, 52] : sujo([226, 212, 182], x, y, 3, 0.14) }
}), 0.04, 0.9)

/** O camelo com a carga: corcova, pescoço comprido e as mantas de cada lado. */
function camelo(manta: Cor): Planta {
  const pelo: Cor = [190, 148, 102]
  return peca(3, 1.5, porCima(
    feixe([[0.55, 0, 1.1, 0.05, 0.13, 0.1], [1.05, 0.05, 1.32, 0.05, 0.12, 0.07], [-0.75, 0, -1.1, 0.1, 0.04, 0.02]], (t, k) => (k === 1 ? 1.2 : 0.7), (_t, _k, x, y) => sujo(pelo, x, y, 5, 0.16)),
    feixe([[0.45, 0.22, 0.6, 0.36, 0.08, 0.06], [0.45, -0.22, 0.6, -0.36, 0.08, 0.06], [-0.55, 0.22, -0.66, 0.36, 0.08, 0.06], [-0.55, -0.22, -0.66, -0.36, 0.08, 0.06]], () => 0.2, () => [150, 112, 76]),
    (x, y) => { const f = comprimento((x + 0.05) / 0.78, y / 0.32); return f > 1 ? NADA : { z: 0.8 + (1 - f * f) * 0.3 + Math.max(0, 1 - comprimento(x + 0.05, y) / 0.3) * 0.4, d: (f - 1) * 0.3, cor: sujo(pelo, x, y, 6, 0.16) } },
    (x, y) => { if (Math.abs(x + 0.05) > 0.34 || Math.abs(y) > 0.44) return NADA; const listra = Math.abs((Math.abs(y) * 8) % 1 - 0.5) < 0.2; return { z: 1.15 - Math.abs(y) * 0.6 + (Math.abs(y) > 0.24 ? 0.16 : 0), d: Math.max(Math.abs(x + 0.05) - 0.34, Math.abs(y) - 0.44), cor: sujo(listra ? [222, 196, 150] : manta, x, y, 7, 0.14) } },
  ), 0.045, 0.8)
}

/** A tenda preta e listrada do deserto: o pano esticado em duas pontas, com as cordas presas na areia. */
function tenda(s: number, [pano, listra]: readonly [Cor, Cor]): Planta {
  const cordas = [[-1.3, -0.95], [0, -1.1], [1.3, -0.95], [-1.3, 0.95], [0, 1.1], [1.3, 0.95]].map(([x, y]): Risco => [x * 0.9, y * 0.8, x * 1.32, y * 1.36, 0.025, 0.02])
  return peca(3.8, 3.2, porCima(feixe(cordas, () => 0.1, () => [206, 184, 146]), (x, y) => {
    const barriga = 1 + 0.12 * Math.cos((x / 1.25) * Math.PI * 1.5)
    const d = Math.max(Math.abs(x) - 1.3 + Math.abs(y) * 0.08, Math.abs(y) - 0.86 * barriga)
    if (d > 0) return NADA
    const ponta = Math.max(1 - comprimento(x - 0.55, y * 1.2) / 1.1, 1 - comprimento(x + 0.55, y * 1.2) / 1.1, 0)
    const z = 0.7 + (1 - Math.abs(y)) * 0.65 + ponta * 0.4
    const u = Math.abs(((x + 4) * 2.3) % 1 - 0.5)
    return { z, d, cor: sujo(u < 0.13 ? listra : pano, x, y, s, 0.16) }
  }), 0.05, 0.75)
}

/** A estaca da trilha, com um trapo ao vento. */
const estaca = (): Planta => peca(1.2, 0.9, porCima((x, y) => {
  if (x < -0.1 || x > 0.48) return NADA
  const meio = Math.sin(x * 9) * 0.05
  const d = Math.abs(y - meio) - 0.13 * (1 - x * 1.2)
  return d > 0 ? NADA : { z: 0.7 + Math.sin(x * 9) * 0.08, d, cor: sujo([176, 74, 58], x, y, 3, 0.16) }
}, (x, y) => { const d = comprimento(x + 0.1, y) - 0.085; return d > 0 ? NADA : { z: 1, d, cor: [132, 100, 70] } }), 0.03, 0.8)

// ---------------------------------------------------------------- areia de ferro

/** O fio de luz do metal: a cor salta de quase preto para quase branco numa faixa estreita. */
const polido = (escuro: Cor, claro: Cor, l: number): Cor => vidro(vidro(escuro, claro, suave(0.1, 0.8, l)), [236, 240, 248], suave(0.8, 0.98, l) * 0.8)

/** O ouriço: cones encostados em favo, os do meio mais altos, todos abrindo para fora, como a limalha num ímã. */
function ourico(s: number, R: number, tinta: readonly [Cor, Cor] = [[30, 31, 40], [132, 138, 154]]): Planta {
  const lado = 0.3
  const cones: (readonly [bx: number, by: number, px: number, py: number, alto: number])[] = []
  for (let j = -7; j <= 7; j += 1) for (let i = -7; i <= 7; i += 1) {
    const [x, y] = [(i + (j & 1) * 0.5) * lado + (sorte(s, i, j) - 0.5) * 0.06, j * lado * 0.866 + (sorte(s, i, j, 1) - 0.5) * 0.06]
    const r = comprimento(x, y) / R
    if (r > 1) continue
    const alto = (1 - r * r * 0.72) * (0.85 + sorte(s, i, j, 2) * 0.3)
    // A ponta sai do prumo: quanto mais na beira, mais deitada.
    cones.push([x, y, x * (1 + 0.2 + r * 0.32), y * (1 + 0.2 + r * 0.32), alto])
  }
  return peca(R * 3.3, R * 3.3, (x, y) => {
    let o = NADA
    for (const [bx, by, px, py, alto] of cones) {
      const [d, t] = aoTrecho(x, y, bx, by, px, py)
      const larga = lado * 0.6 * (1 - t) + 0.012
      if (d > larga) continue
      const z = alto * (0.35 + t * 0.9) + (1 - d / larga) * 0.2
      if (z < o.z) continue
      // Cada cone tem a sua face de luz: o lado de cima à esquerda do eixo dele.
      const [ex, ey] = [x - (bx + (px - bx) * t), y - (by + (py - by) * t)]
      const l = 0.32 - ((ex * 0.54 + ey * 0.84) / larga) * 0.5 + t * 0.24
      o = { z, d: d - larga, cor: polido(...tinta, l) }
    }
    return o
  }, 0.03, 0.3)
}

/** As lâminas: estilhaços compridos de ferro que saem do chão para um lado só, puxados pelo mesmo ímã. */
function laminas(s: number, ferrugem: number): Planta {
  const n = 5 + (s % 3)
  const lista = Array.from({ length: n }, (_, k) => {
    const a = -0.5 + (sorte(s, k) - 0.5) * 0.9
    const [bx, by] = [(sorte(s, k, 1) - 0.62) * 1.7, (sorte(s, k, 2) - 0.4) * 1.5]
    return { bx, by, co: Math.cos(a), si: Math.sin(a), l: 0.9 + sorte(s, k, 3) * 1.1, r: 0.13 + sorte(s, k, 4) * 0.1, k }
  }).sort((a, b) => a.by - b.by)
  return peca(4, 3.6, (x, y) => {
    let o = NADA
    lista.forEach(({ bx, by, co, si, l, r, k }, vez) => {
      const [dx, dy] = [x - bx, y - by]
      const [u, v] = [dx * co + dy * si, dy * co - dx * si]
      const larga = r * (1 - (entre(u, 0, l) / l) ** 1.5)
      const fora = Math.max(-0.12 - u, Math.abs(v) - larga, u - l)
      if (fora > 0) return
      const z = 0.4 + vez * 0.3 + u * 0.5
      if (z < o.z) return
      const quina = 1 - suave(0.01, 0.045, Math.abs(v + r * 0.12))
      let cor = polido([34, 35, 45], [150, 156, 172], (v < -r * 0.12 ? 0.72 : 0.16) + quina * 0.4 + ruido(x * 5, y * 5, s) * 0.16)
      const gasto = suave(0.45, 0.05, u / l + ruido(x * 6, y * 6, s + k) * 0.5) * ferrugem
      cor = vidro(cor, sujo([152, 90, 56], x, y, s, 0.4), gasto * 0.8)
      o = { z, d: fora, cor }
    })
    return o
  }, 0.035, 0.25)
}

/** A pedra magnética: rocha negra em facetas, com a limalha em pé nos dois polos (o polo fica no eixo x). */
function ima(s: number): Planta {
  const rocha = pedra(s, [74, 70, 80])
  const agulhas = Array.from({ length: 74 }, (_, k): Risco => {
    const polo = k % 2 === 1 ? 1 : -1
    const a = (sorte(s, k) - 0.5) * 2.5 + (polo > 0 ? 0 : Math.PI)
    const r = 0.7 + sorte(s, k, 1) * 0.2
    const l = 0.34 + sorte(s, k, 2) * 0.42 * (1 - Math.abs(sorte(s, k) - 0.5))
    return [Math.cos(a) * r, Math.sin(a) * r, Math.cos(a) * (r + l), Math.sin(a) * (r + l), 0.055, 0.008]
  })
  return peca(3, 3, porCima(feixe(agulhas, (t) => 0.5 + t * 0.5, (t, k) => polido([28, 29, 38], [128, 134, 150], sorte(s, k, 3) * 0.55 + t * 0.35)), (x, y) => {
    const v = rocha.em(x * 1.06, y * 1.06)
    if (v.cor === null) return NADA
    const mancha = suave(0.1, 0.3, ruido(x * 2.4, y * 2.4, s + 5))
    return { ...v, z: v.z + 0.7, cor: vidro(v.cor, [142, 84, 56], mancha * 0.75) }
  }), 0.045, 0.75)
}

/** A placa: chapa rebitada, meio enterrada, com a beira comida pela ferrugem. */
function placa(s: number, L: number, A: number): Planta {
  return peca(L + 0.4, A + 0.4, (x, y) => {
    const morde = ruido(x * 1.6, y * 1.6, s) * 0.55 + ruido(x * 5, y * 5, s + 1) * 0.16
    const canto = Math.max(0, x / L + y / A - 0.45 + ruido(x, y, s + 2) * 0.4) * 1.6
    const d = Math.max(Math.abs(x) - L / 2, Math.abs(y) - A / 2) + Math.max(0, morde) * 0.6 + canto
    if (d > 0) return NADA
    const emenda = Math.min(Math.abs(x - L * 0.08), Math.abs(((y + 4) % (A * 0.52)) - A * 0.1))
    const [ru, rv] = [((x + 20) % 0.42) - 0.21, Math.min(Math.abs(Math.abs(y) - A / 2 + 0.16), Math.abs(x - L * 0.08 - 0.13))]
    const rebite = comprimento(ru, rv) < 0.055
    const gasto = entre(suave(-0.5, 0, d + ruido(x * 2.2, y * 2.2, s + 3) * 0.9) + suave(0.12, 0.4, ruido(x * 0.9, y * 2.6, s + 4)) * 0.8, 0, 1)
    const cor = vidro(sujo([116, 119, 130], x, y, s, 0.16), sujo([158, 94, 58], x, y, s + 6, 0.5), gasto * 0.9)
    return { z: 0.4 + (rebite ? 0.09 : 0) - (emenda < 0.03 ? 0.07 : 0) + ruido(x * 0.9, y * 0.9, s) * 0.16, d, cor: rebite ? vidro(cor, [190, 192, 200], 0.4) : cor }
  }, 0.06, 0.9)
}

/** A planta de metal: folhas em lâmina abrindo em roseta, com a nervura acesa. */
function roseta(s: number, R: number, [escuro, claro, ponta]: readonly [Cor, Cor, Cor]): Planta {
  const folhas: (readonly [co: number, si: number, l: number, r: number, volta: number])[] = []
  for (const [volta, n] of [[0, 9], [1, 7], [2, 4]]) for (let k = 0; k < n; k += 1) {
    const a = ((k + volta * 0.4 + (sorte(s, volta, k) - 0.5) * 0.3) / n) * VOLTA
    folhas.push([Math.cos(a), Math.sin(a), R * (1 - volta * 0.27) * (0.85 + sorte(s, volta, k, 1) * 0.3), 0.17 - volta * 0.02, volta])
  }
  return peca(R * 2.5, R * 2.5, (x, y) => {
    let o = NADA
    folhas.forEach(([co, si, l, r, volta], k) => {
      const [u, v] = [x * co + y * si, y * co - x * si]
      if (u < 0 || u > l) return
      const larga = r * Math.sin(Math.min(1, 0.25 + (u / l) * 0.9) * Math.PI) ** 0.8 * (1 - (u / l) ** 4)
      const d = Math.abs(v) - larga
      if (d > 0) return
      const z = 0.4 + volta * 0.35 + (1 - u / l) * 0.2 + k * 0.002
      if (z < o.z) return
      const lado = (v > 0 ? 1 : -1) * (-si * 0.54 + co * 0.84)
      const cor = vidro(polido(escuro, claro, 0.45 - lado * 0.4 + (Math.abs(v) < 0.022 ? 0.3 : 0)), ponta, suave(0.62, 1, u / l) * 0.8)
      o = { z, d, cor }
    })
    return o
  }, 0.03, 0.25)
}

/** A roda dentada de uma máquina que ninguém lembra, meio engolida pela areia. */
const engrenagem = (): Planta => peca(3, 3, (x, y) => {
  const [r, a] = [comprimento(x, y), Math.atan2(y, x)]
  const dente = Math.cos(a * 14) > 0 ? 1.28 : 1.08
  const raio = Math.min(...[0, 1, 2, 3, 4].map((k) => Math.abs(Math.sin(a - (k / 5) * Math.PI)) * r))
  const cheio = r < dente && (r > 0.82 || r < 0.32 || raio < 0.09) && r > 0.13
  const enterra = x * 0.5 + y * 0.8 - 0.35 + ruido(x * 2, y * 2, 3) * 0.5
  if (!cheio || enterra > 0) return NADA
  const gasto = suave(-0.2, 0.25, ruido(x * 2.4, y * 2.4, 5))
  return { z: 0.6 + (r > 0.82 ? 0.12 : 0), d: Math.max(r - dente, enterra, r > 0.82 ? 0.82 - r : -9), cor: vidro(sujo([104, 106, 116], x, y, 2), sujo([162, 98, 60], x, y, 4, 0.5), gasto * 0.85) }
}, 0.05, 1)

/** O para-raios visto do alto: o tripé, a argola de cobre e as pontas que abrem para o céu. */
const paraRaio = (): Planta => peca(3.4, 4.2, porCima(
  // A sombra comprida e fina é o que diz, visto do alto, que a haste é alta.
  feixe([[0, 0, 1.05, 1.63, 0.05, 0.03]], () => -0.6, () => [30, 26, 32]),
  feixe([0, 1, 2].map((k): Risco => { const a = (k / 3) * VOLTA + 0.5; return [0, 0, Math.cos(a) * 0.62, Math.sin(a) * 0.62, 0.075, 0.05] }), (t) => 0.7 - t * 0.6, (_t, _k, x, y) => sujo([96, 92, 98], x, y, 2)),
  (x, y) => { const f = comprimento(x, y) / 0.25; return f > 1 ? NADA : { z: 1.2 + Math.sqrt(1 - f * f) * 0.25, d: (f - 1) * 0.25, cor: sujo([196, 124, 78], x, y, 3, 0.2) } },
  feixe([0, 1, 2, 3].map((k): Risco => { const a = (k / 4) * VOLTA + 0.3; return [0, 0, Math.cos(a) * 0.4, Math.sin(a) * 0.4, 0.05, 0.01] }), (t) => 1.6 + t * 0.3, (t) => polido([60, 62, 72], [206, 210, 220], 0.4 + t * 0.6)),
), 0.03, 0.5)

const OSSO: Cor = [224, 208, 176]
const SUCATA: Cor = [136, 88, 62]
const NOITE_E_PALHA: readonly [Cor, Cor] = [[96, 78, 70], [210, 184, 140]]
const COURO_E_VINHO: readonly [Cor, Cor] = [[186, 142, 92], [142, 66, 58]]

/** A peça virada `quartos` de volta com a luz no lugar: é a peça que gira, não a imagem dela. */
function virar({ lado, alto = lado, em, duro }: Planta, quartos: 0 | 1 | 2 | 3): Planta {
  const [co, si] = [[1, 0], [0, 1], [-1, 0], [0, -1]][quartos]
  const [L, A] = quartos % 2 === 1 ? [alto, lado] : [lado, alto]
  return { lado: L, alto: A, em: (x, y) => em(x * co + y * si, y * co - x * si), ...(duro === undefined ? {} : { duro }) }
}

const ossada = (): Planta => costelas(4, [4.2, 2.6], OSSO, true)
const sucata = (): Planta => costelas(9, [5.2, 3], SUCATA, false)
const [MANTA_VERMELHA, MANTA_AZUL]: readonly [Cor, Cor] = [[168, 70, 58], [64, 104, 124]]

type NomeDaPecaDoTerreno = Extract<NomeDaPecaDoQuintal,
  | `${'cacto' | 'acacia' | 'arenito' | 'ourico' | 'lamina'}${0 | 1 | 2}` | `${'arbusto' | 'tenda' | 'escoria' | 'espinheiro' | 'metalica'}${0 | 1}`
  | `${'ossada' | 'sucata' | 'placa' | 'chapa' | 'ima0x' | 'ima1x'}${0 | 90}` | `camelo${0 | 90 | 180 | 270}` | 'caveira' | 'estaca' | 'engrenagem' | 'paraRaio'>

export const PECAS_DO_TERRENO: Readonly<Record<NomeDaPecaDoTerreno, () => Planta>> = {
  cacto0: () => cacto(3, false), cacto1: () => cacto(4, true), cacto2: () => raquetes(5),
  acacia0: () => acacia(2, false), acacia1: () => acacia(7, false), acacia2: () => acacia(11, true),
  arbusto0: () => gravetos(3, 15, 0.7, [[128, 100, 66], [194, 166, 112]], false), arbusto1: () => gravetos(8, 12, 0.6, [[120, 110, 70], [182, 172, 118]], false),
  arenito0: () => pedra(5, [196, 152, 112]), arenito1: () => pedra(6, [206, 168, 128]), arenito2: () => pedra(7, [178, 134, 102]),
  caveira, estaca, tenda0: () => tenda(3, NOITE_E_PALHA), tenda1: () => tenda(6, COURO_E_VINHO),
  camelo0: () => camelo(MANTA_VERMELHA), camelo90: () => virar(camelo(MANTA_AZUL), 1), camelo180: () => virar(camelo(MANTA_VERMELHA), 2), camelo270: () => virar(camelo(MANTA_AZUL), 3),
  ossada0: ossada, ossada90: () => virar(ossada(), 1),
  ourico0: () => ourico(3, 0.95), ourico1: () => ourico(9, 1.3), ourico2: () => ourico(5, 0.7, [[40, 32, 34], [156, 112, 92]]),
  lamina0: () => laminas(3, 0.5), lamina1: () => laminas(8, 1), lamina2: () => laminas(13, 0.3),
  escoria0: () => pedra(8, [86, 80, 86]), escoria1: () => pedra(9, [112, 80, 68]),
  espinheiro0: () => gravetos(4, 13, 1.15, [[52, 42, 48], [118, 70, 66]], true), espinheiro1: () => gravetos(9, 10, 0.85, [[46, 44, 54], [96, 84, 96]], true),
  metalica0: () => roseta(3, 0.95, [[44, 58, 66], [138, 166, 172], [196, 120, 76]]), metalica1: () => roseta(8, 0.75, [[70, 46, 40], [186, 128, 92], [112, 156, 150]]),
  ima0x0: () => ima(4), ima0x90: () => virar(ima(4), 1), ima1x0: () => ima(7), ima1x90: () => virar(ima(7), 1),
  placa0: () => placa(3, 3.4, 2.4), placa90: () => virar(placa(3, 3.4, 2.4), 1), chapa0: () => placa(8, 2.2, 1.7), chapa90: () => virar(placa(8, 2.2, 1.7), 1),
  sucata0: sucata, sucata90: () => virar(sucata(), 1), engrenagem, paraRaio,
}

/** O quanto a sombra de cada peça anda, em casas: é a altura dela vista de cima. */
const ALTURA: Readonly<Record<string, number>> = { acacia: 0.7, tenda: 0.5, ourico: 0.42, lamina: 0.5, ima: 0.45, camelo: 0.4, paraRaio: 0.1, cacto: 0.4, engrenagem: 0.12, placa: 0.12, chapa: 0.1, ossada: 0.14, sucata: 0.18, caveira: 0.14, estaca: 0.3 }
export const alturaDaPecaDoTerreno = (nome: string): number => ALTURA[nome.replace(/x?\d+$/, '')] ?? 0.25

const SOMBRA: Cor = [38, 26, 30]
const FORCA_DA_SOMBRA = 0.46

/** A imagem de `pintarPorRelevo` com a sombra dela no chão: a silhueta arrastada no rumo da luz, macia na ponta. O meio continua o meio. */
export function comSombraNoChao({ L, A, px }: PecaDeRelevo, altura: number): PecaDeRelevo {
  const alta = altura * PX
  const { x: sx, y: sy } = DIRECAO_DA_SOMBRA
  const [mx, my] = [Math.ceil(alta * sx) + 4, Math.ceil(alta * sy) + 4]
  const [w, h] = [L + mx * 2, A + my * 2]
  const massa = new Float32Array(w * h)
  const passos = Math.max(3, Math.ceil(alta / 2))
  for (let k = 0; k <= passos; k += 1) {
    const t = k / passos
    const [dx, dy, f] = [Math.round(t * alta * sx), Math.round(t * alta * sy), 1 - t * 0.35]
    for (let j = 0; j < A; j += 1) for (let i = 0; i < L; i += 1) {
      const q = (j + my + dy) * w + i + mx + dx
      massa[q] = Math.max(massa[q], px[(j * L + i) * 4 + 3] * f)
    }
  }
  const saida = new Float32Array(w * h * 4)
  for (let j = 0; j < h; j += 1) for (let i = 0; i < w; i += 1) {
    let soma = 0
    for (let v = -2; v <= 2; v += 1) for (let u = -2; u <= 2; u += 1) if (j + v >= 0 && j + v < h && i + u >= 0 && i + u < w) soma += massa[(j + v) * w + i + u]
    const [pi, pj, o] = [i - mx, j - my, (j * w + i) * 4]
    const de = pi >= 0 && pj >= 0 && pi < L && pj < A ? (pj * L + pi) * 4 : -1
    const s = (soma / 25) * FORCA_DA_SOMBRA * (1 - (de < 0 ? 0 : px[de + 3]))
    for (let k = 0; k < 3; k += 1) saida[o + k] = (de < 0 ? 0 : px[de + k]) + SOMBRA[k] * s
    saida[o + 3] = (de < 0 ? 0 : px[de + 3]) + s
  }
  return { L: w, A: h, px: saida }
}
