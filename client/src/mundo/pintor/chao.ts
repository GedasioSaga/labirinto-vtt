/**
 * O CHÃO E O MAR em cor: uma pintura pequena da folha inteira, que o pintor estica (a cor muda devagar e não borra), mais o
 * grão, a serra sombreada e a costa, que são feitos no tamanho certo de cada aproximação.
 */
import { ALT, FINA, GROSSA, LARG, acaso, borrar, contornos, cortarCantos, criarRuido, distancias, entre, suave } from '../../regras/mundo/base'
import type { Ruido } from '../../regras/mundo/base'
import type { Mundo, Reino } from '../../regras/mundo/tipos'
import { clarear, mistoCor, novaTela, pincelDe, rgb } from './cores'
import type { EstiloDoPintor } from './tipos'
import { VISUAL_DO_TEMA } from './estilos'

/** O que não depende do estilo. */
export interface Pronto { doMar: Float32Array; dentro: Float32Array; linhas: Float32Array[][]; bioma: Uint8Array }
interface PinturaDoReino { tela: OffscreenCanvas; x: number; y: number; w: number; h: number }
export interface Base { terra: OffscreenCanvas; mar: OffscreenCanvas; reinos: { get(id: number): PinturaDoReino | null | undefined } | null }
export type Grao = 'papel' | 'tinta'

/** O que não depende do estilo: distância da costa pelo mar, as linhas que se repetem para fora e o clima sem buraco no mar. */
export function prepararMundo(mundo: Mundo): Pronto {
  const { w, h } = FINA, terra = new Uint8Array(w * h)
  for (let i = 0; i < terra.length; i += 1) terra[i] = mundo.nota[i] > 0 ? 1 : 0
  const doMar = distancias(terra, w, h), dentro = distancias(terra.map((v) => 1 - v), w, h)
  const W2 = w / 2, H2 = h / 2, meia = new Float32Array(W2 * H2)
  for (let y = 0; y < H2; y += 1) for (let x = 0; x < W2; x += 1) meia[y * W2 + x] = -(doMar[2 * y * w + 2 * x] + doMar[2 * y * w + 2 * x + 1] + doMar[(2 * y + 1) * w + 2 * x] + doMar[(2 * y + 1) * w + 2 * x + 1]) * 0.25 * FINA.passo
  const linhas = [4.2, 8.8, 14, 20, 27, 35].map((d) => contornos(meia, W2, H2, -d, FINA.passo * 2).filter((a) => a.length > 12).map((a) => cortarCantos(a, 2, true)))
  const bioma = mundo.bioma.slice(), g = GROSSA
  for (let v = 0; v < 4; v += 1) { const a = bioma.slice(); for (let y = 1; y < g.h - 1; y += 1) for (let x = 1; x < g.w - 1; x += 1) { const k = y * g.w + x; if (!a[k]) bioma[k] = a[k - 1] || a[k + 1] || a[k - g.w] || a[k + g.w] || 0 } }
  return { doMar, dentro, linhas, bioma }
}

/** Ruído largo calculado de `salto` em `salto` e ligado por reta: a olho é o mesmo, e a troca de estilo sai na metade do tempo. */
function naGrade(w: number, h: number, salto: number, f: (x: number, y: number) => number): Float32Array {
  const W = Math.ceil(w / salto) + 2, H = Math.ceil(h / salto) + 2, n = new Float32Array(W * H), saida = new Float32Array(w * h)
  for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) n[y * W + x] = f(x * salto, y * salto)
  for (let y = 0; y < h; y += 1) {
    const b = Math.floor(y / salto), v = y / salto - b
    for (let x = 0; x < w; x += 1) { const a = Math.floor(x / salto), u = x / salto - a, k = b * W + a; saida[y * w + x] = (n[k] * (1 - u) + n[k + 1] * u) * (1 - v) + (n[k + W] * (1 - u) + n[k + W + 1] * u) * v }
  }
  return saida
}
export function pintarBase(mundo: Mundo, pronto: Pronto, estilo: EstiloDoPintor): Base {
  const { w, h, passo } = FINA, r = criarRuido(mundo.semente ^ 0x77), N = w * h, terra = novaTela(w, h), mar = novaTela(w, h)
  const papel = estilo.base === 'papel'
  // 1. Terra: a cor do clima procurada num ponto torcido (a divisa fica orgânica), depois um borrão curto que mistura.
  const canais = [new Float32Array(N), new Float32Array(N), new Float32Array(N)], cores = estilo.chao ? estilo.chao.map((c) => (c ? rgb(c) : [0, 0, 0])) : []
  if (cores.length) {
    const W4 = Math.ceil(w / 4) + 2, tx = new Float32Array(W4 * (Math.ceil(h / 4) + 2)), ty = new Float32Array(tx.length), tom = new Float32Array(tx.length)
    for (let k = 0; k < tx.length; k += 1) { const x = (k % W4) * 8, y = Math.floor(k / W4) * 8; tx[k] = r.fbm(x / 44, y / 44, 3) * 26; ty[k] = r.fbm(x / 44 + 50, y / 44, 3) * 26; tom[k] = r.fbm(x / 150, y / 150 + 9, 4) }
    for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
      const i = y * w + x, q = Math.floor(y / 4) * W4 + Math.floor(x / 4), px = x * passo + tx[q], py = y * passo + ty[q]
      const k = entre(Math.floor(py / GROSSA.passo), 0, GROSSA.h - 1) * GROSSA.w + entre(Math.floor(px / GROSSA.passo), 0, GROSSA.w - 1)
      const b = pronto.bioma[k] || pronto.bioma[Math.floor(y / 3) * GROSSA.w + Math.floor(x / 3)] || 5, c = cores[b], t = 1 + tom[q] * (papel ? 0.2 : 0.3)
      canais[0][i] = c[0] * t; canais[1][i] = c[1] * t; canais[2][i] = c[2] * (t * 0.7 + 0.3)
    }
    for (let c = 0; c < 3; c += 1) canais[c] = borrar(canais[c], w, h, papel ? 7 : 3, 2)
  }
  const gt = pincelDe(terra), it = gt.createImageData(w, h), gm = pincelDe(mar), im = gm.createImageData(w, h)
  const fundo = rgb(estilo.mar.fundo), meio = rgb(estilo.mar.meio), raso = rgb(estilo.mar.raso), beira = rgb(estilo.mar.beira), escuro = [58, 42, 24]
  const ondas = naGrade(w, h, 8, (x, y) => r.fbm(x * passo / 230, y * passo / 230, 3)), manchas = papel ? naGrade(w, h, 4, (x, y) => r.fbm(x * passo / 120, y * passo / 120 + 33, 4)) : null
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    const i = y * w + x, j = i * 4, px = x * passo, py = y * passo
    const n = ondas[i]
    // Papel velho: manchas largas, e a borda queimada que come a folha.
    let velho = 0
    if (manchas) { const b = Math.min(px, py, LARG - px, ALT - py) + n * 46; velho = suave(66, 6, b) * 0.85 + suave(0.1, 0.55, manchas[i]) * 0.1 }
    if (cores.length) {
      const d = pronto.dentro[i] * passo, beiraEscura = papel ? 0.8 + 0.2 * suave(0, 34, d) : 0.8 + 0.2 * suave(0, 26, d)
      const c = [canais[0][i] * beiraEscura, canais[1][i] * beiraEscura, canais[2][i] * beiraEscura], f = velho ? mistoCor(c, escuro, velho * 0.6) : c
      it.data[j] = f[0]; it.data[j + 1] = f[1]; it.data[j + 2] = f[2]; it.data[j + 3] = 255
    }
    const d = pronto.doMar[i] * passo * (1 + n * 0.5)
    let m = d < 13 ? mistoCor(beira, raso, suave(0, 13, d)) : d < 60 ? mistoCor(raso, meio, suave(13, 60, d)) : mistoCor(meio, fundo, suave(60, 250, d))
    m = mistoCor(m, n > 0 ? [255, 255, 255] : [0, 0, 0], Math.abs(n) * (papel ? 0.1 : 0.12))
    if (velho) m = mistoCor(m, [92, 54, 26], velho)
    im.data[j] = m[0]; im.data[j + 1] = m[1]; im.data[j + 2] = m[2]; im.data[j + 3] = 255
  }
  gt.putImageData(it, 0, 0); gm.putImageData(im, 0, 0)
  return { terra, mar, reinos: estilo.base === 'tema' ? pintarTemas(mundo, r) : null }
}

/**
 * No estilo temático cada reino é uma pintura só dele: clara no meio, onde ficam o ícone e o nome, e escura na divisa. Cada
 * uma é feita na primeira vez que um azulejo precisa dela, porque nenhum trabalhador pinta a folha inteira.
 */
function pintarTemas(mundo: Mundo, r: Ruido): Base['reinos'] {
  const { w, h, passo } = GROSSA, { de, lista } = mundo.reinos, fora = new Uint8Array(w * h)
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) { const k = y * w + x; fora[k] = !mundo.terra[k] || (x > 0 && de[k - 1] !== de[k]) || (y > 0 && de[k - w] !== de[k]) ? 1 : 0 }
  const folga = distancias(fora, w, h), feitos = new Map<number, PinturaDoReino | null>()
  const pintar = (q: Reino | undefined): PinturaDoReino | null => {
    if (!q) return null
    let x0 = w, y0 = h, x1 = 0, y1 = 0
    for (let k = 0; k < de.length; k += 1) if (de[k] === q.id && mundo.terra[k]) { const x = k % w, y = (k - x) / w; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y) }
    if (x1 < x0) return null
    x0 = Math.max(0, x0 - 4); y0 = Math.max(0, y0 - 4); x1 = Math.min(w - 1, x1 + 4); y1 = Math.min(h - 1, y1 + 4)
    const L = (x1 - x0 + 1) * 2, A = (y1 - y0 + 1) * 2, tela = novaTela(L, A), g = pincelDe(tela), img = g.createImageData(L, A), v = VISUAL_DO_TEMA[q.tema], claro = rgb(v.chao[0]), beira = rgb(v.chao[1]), R = Math.max(46, q.folga)
    for (let y = 0; y < A; y += 1) for (let x = 0; x < L; x += 1) {
      const px = (x0 + x / 2) * passo, py = (y0 + y / 2) * passo, k = Math.min(h - 1, y0 + (y >> 1)) * w + Math.min(w - 1, x0 + (x >> 1)), f = de[k] === q.id ? folga[k] * passo : 0
      const n = r.fbm(px / 52, py / 52, 4), centro = 1 - suave(R * 0.35, R * 1.5, Math.hypot(px - q.x, (py - q.y) * 1.15) + n * 40)
      const t = entre(suave(0, R * 0.8, f + n * 20) * 0.55 + centro * 0.6 + n * 0.22, 0, 1), c = mistoCor(beira, centro > 0.5 ? clarear(claro, (centro - 0.5) * 0.5) : claro, t), j = (y * L + x) * 4
      img.data[j] = c[0]; img.data[j + 1] = c[1]; img.data[j + 2] = c[2]; img.data[j + 3] = 255
    }
    g.putImageData(img, 0, 0)
    return { tela, x: x0 * passo, y: y0 * passo, w: L * passo / 2, h: A * passo / 2 }
  }
  return { get(id: number) { if (!feitos.has(id)) feitos.set(id, pintar(lista.find((q) => q.id === id))); return feitos.get(id) } }
}

/** Grão do papel e da tinta, em ladrilho: nítido em qualquer aproximação porque não estica junto com o mapa. */
export function fazerGrao(tipo: Grao): OffscreenCanvas {
  const L = 256, tela = novaTela(L, L), g = pincelDe(tela), img = g.createImageData(L, L), r = criarRuido(tipo === 'papel' ? 5 : 8)
  const dobra = (f: (x: number, y: number) => number) => (x: number, y: number): number => { const u = x / L, v = y / L; return (f(x, y) * (1 - u) + f(x - L, y) * u) * (1 - v) + (f(x, y - L) * (1 - u) + f(x - L, y - L) * u) * v }
  const n = dobra((x, y) => r.fbm(x / 13, y / 13, 3)), fibra = dobra((x, y) => r.n(x / 34 + 9, y / 2.4))
  for (let y = 0; y < L; y += 1) for (let x = 0; x < L; x += 1) {
    const p = acaso(3, x, y) - 0.5, v = tipo === 'papel' ? n(x, y) * 0.6 + fibra(x, y) * 0.35 + p * 0.55 : n(x, y) * 1.1 + p * 0.5, j = (y * L + x) * 4
    img.data[j] = v > 0 ? 255 : 20; img.data[j + 1] = v > 0 ? 246 : 14; img.data[j + 2] = v > 0 ? 224 : 10; img.data[j + 3] = Math.min(255, Math.abs(v) * (tipo === 'papel' ? 62 : 58))
  }
  g.putImageData(img, 0, 0)
  return tela
}
/** Pedra do penhasco: riscos que descem, com fendas fundas de vez em quando. */
export function fazerRiscos(): OffscreenCanvas {
  const L = 1024, A = 96, tela = novaTela(L, A), g = pincelDe(tela), img = g.createImageData(L, A), r = criarRuido(21)
  for (let y = 0; y < A; y += 1) for (let x = 0; x < L; x += 1) {
    const f = (a: number) => r.n(a / 8, y / 70) * 0.62 + r.n(a / 26 + 40, y / 90) * 0.55 + r.n(a / 3.4 + 9, y / 40) * 0.24 - Math.max(0, r.n(a / 11 + 80, y / 130) - 0.34) * 2.2, u = x / L, v = f(x) * (1 - u) + f(x - L) * u, j = (y * L + x) * 4
    img.data[j] = v > 0 ? 250 : 14; img.data[j + 1] = v > 0 ? 228 : 9; img.data[j + 2] = v > 0 ? 190 : 14; img.data[j + 3] = Math.min(255, Math.abs(v) * 230)
  }
  g.putImageData(img, 0, 0)
  return tela
}

/**
 * Serra vista de cima, sombreada: o relevo é refeito no tamanho da aproximação, com cristas que se ramificam, e a luz vem de
 * cima à esquerda. Devolve claro e escuro em transparência, para pintar por cima de qualquer chão.
 */
export function sombrear(mundo: Mundo, r: Ruido, ox: number, oy: number, L: number, A: number, escala: number, forca: number): OffscreenCanvas {
  const p = escala > 2 ? 2 : 1, w = Math.ceil(L / p) + 2, h = Math.ceil(A / p) + 2, alto = new Float32Array(w * h), { serra, terra } = mundo, G = GROSSA, oit = escala > 1.4 ? 6 : 5
  for (let y = 0; y < h; y += 1) {
    const uy = oy + (y - 1) * p / escala, fy = entre(uy / G.passo - 0.5, 0, G.h - 1.01), j = Math.floor(fy), v = fy - j
    for (let x = 0; x < w; x += 1) {
      const ux = ox + (x - 1) * p / escala, fx = entre(ux / G.passo - 0.5, 0, G.w - 1.01), i = Math.floor(fx), u = fx - i, k = j * G.w + i
      if (!terra[k] && !terra[k + 1] && !terra[k + G.w] && !terra[k + G.w + 1]) continue
      const e = (serra[k] * (1 - u) + serra[k + 1] * u) * (1 - v) + (serra[k + G.w] * (1 - u) + serra[k + G.w + 1] * u) * v
      let a = r.n(ux / 58, uy / 58) * 1.6 + r.n(ux / 23 + 5, uy / 23) * 0.55 + r.n(ux / 9, uy / 9 + 5) * 0.16
      if (e > 0.02) {
        const wx = ux + r.n(ux / 40, uy / 40) * 15 + r.n(ux / 15, uy / 15 + 9) * 4, wy = uy + r.n(ux / 40 + 21, uy / 40) * 15 + r.n(ux / 15 + 9, uy / 15) * 4
        a += e * (0.16 + r.crista(wx / 47, wy / 47, oit, 0.56)) * 46 * (0.55 + 0.45 * Math.min(1, e * 1.6))
      }
      alto[y * w + x] = a
    }
  }
  const tela = novaTela(w - 2, h - 2), g = pincelDe(tela), img = g.createImageData(w - 2, h - 2), q = forca * escala / p * 0.5
  for (let y = 1; y < h - 1; y += 1) for (let x = 1; x < w - 1; x += 1) {
    const k = y * w + x, dx = (alto[k + 1] - alto[k - 1]) * q, dy = (alto[k + w] - alto[k - w]) * q
    const n = (dx * 0.74 + dy * 0.67) / Math.sqrt(1 + (dx * dx + dy * dy) * 0.5), j = ((y - 1) * (w - 2) + x - 1) * 4
    if (n > 0) { img.data[j] = 255; img.data[j + 1] = 244; img.data[j + 2] = 214; img.data[j + 3] = Math.min(190, n * 118) } else { img.data[j] = 26; img.data[j + 1] = 18; img.data[j + 2] = 22; img.data[j + 3] = Math.min(225, -n * 190) }
  }
  g.putImageData(img, 0, 0)
  return tela
}
