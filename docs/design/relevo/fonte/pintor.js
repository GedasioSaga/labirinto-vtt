/**
 * O PINTOR: uma cena entra, um azulejo de 256 x 256 em RGBA sai. Tudo em bytes, sem canvas: é o mesmo na página
 * (dentro do Worker) e na folha de provas do node. O chão é o do programa (`client/src`, só leitura); as peças chegam
 * prontas em `pecas` (pintadas pelo `montar.cjs`).
 *
 * Primeiro o relevo, ponto a ponto (de cima, ou coluna por coluna na vista inclinada); depois passagens, objetos, e por
 * último a luz: sombra, hora do dia, fogueira, névoa e o que a jogadora não viu.
 */
import { pintarPedaco, sementeDoChao, torcaoDaTextura } from '@programa/texturas/meioTermo/chaoNoMundo'
import { FOLGA_DA_GRADE, N, PEDACO, RES, criarCampo } from './campo.js'
import { ALCANCE_DO_FOGO, LADO_DO_AZULEJO as S, LUZES, NIVEIS, PX, ladoEmQuadrados } from './cena.js'
import { entre, mistura, naFaixa, ruido, sorte, suave } from './contas.js'
import { MATERIAIS, perfil } from './malha.js'
import { larguraDaFace } from './montanha.js'
import { pintarAgua, pintarCachoeira } from './pintorDaAgua.js'
import { pintarPonte } from './pintorDaPonte.js'
import { blocoDaBeira, cel, celula2, claridadeDaBeira, claridadeDaFace, claridadeDoTopo, tingir } from './pintorDaRocha.js'
import { MARGEM_DE_CIMA, SUBIDA } from './vistas.js'

const GUARDA_DE_CHAO = 150
const [GRAMA, TERRA, PEDRA, , NEVE] = MATERIAIS.map((_, i) => i)
/** Quanto de cinza e quanto de luz entra em cada chão do programa: ele cobre o mapa inteiro e a pedra clara tem de saltar. */
const AJUSTE = [[0.44, 0.61], [0.04, 0.85], [0.4, 1], [0.12, 0.95], [0, 0.96], [0.25, 0.98]]

const FOGO = [1.25, 0.66, 0.22]
const OLIVA = [1.02, 0.86, 0.62]
const BRANCO = [1, 1, 1]
const sorteDoDegrau = (n) => sorte(91, n)
/** A cor do que a jogadora não viu. */
const ESCURO = [12, 12, 14]

export function criarPintor({ objetos, ladrilhos }) {
  const pecas = new Map(objetos.map((o) => [o.nome, prepararPeca(o)]))
  const chaos = new Map()
  const pedacos = new Map()
  const campo = criarCampo()
  let cena = null
  let T = null

  // Os mesmos rascunhos para todos os azulejos: alocar a cada um seria o trabalho do coletor de lixo.
  const cor = new Float32Array(S * S * 3)
  const zb = new Float32Array(S * S)
  const xb = new Float32Array(S * S)
  const yb = new Float32Array(S * S)
  const peso = new Float32Array(S * S)
  const chapado = new Uint8Array(S * S)
  const g = new Float32Array(3)
  const r = new Float32Array(3)
  const sdf = new Float32Array(32)
  /** O que `avaliar` achou no ponto. */
  const e = { h: 0, z: 0, u: -1, fundo: 0, dentro: 9, desnivel: 0, pe: 9, quedaDoPe: 0, gx: 0, gy: 0, rocha: 0, bloco: false, agua: 9, cai: 0, faixa: null, borda: 0, fr: 0, fv: 0, fl: 0, zlado: 0, p: null, q: 0, ax: 0, ay: 0 }

  function trocarCena(nova, caixas) {
    cena = nova
    campo.trocarCena(nova, caixas)
  }

  // -------------------------------------------------------------- o chão do programa

  function chaoDoPrograma(id) {
    let chao = chaos.get(id)
    if (chao) return chao
    const t = ladrilhos.find((l) => l.id === id)
    chao = { ladrilho: { lado: t.lado, pixels: t.pixels }, ladoNoMundo: t.casas ? t.casas * PX : 200, semente: sementeDoChao(id), torcao: torcaoDaTextura(t), manchas: false, vida: t.vida }
    chaos.set(id, chao)
    return chao
  }

  const ultimo = MATERIAIS.map(() => ({ i: NaN, j: NaN, nivel: -1, px: null }))
  /** A cor de um material num ponto do mapa, em `g`. */
  function chaoEm(m, x, y) {
    const k = PX / 2 ** T.nivel
    const X = Math.floor(x * k)
    const Y = Math.floor(y * k)
    const [i, j] = [Math.floor(X / 256), Math.floor(Y / 256)]
    const u = ultimo[m]
    if (u.i !== i || u.j !== j || u.nivel !== T.nivel) {
      const chave = `${m}|${T.nivel}|${i}|${j}`
      let p = pedacos.get(chave)
      if (p) pedacos.delete(chave)
      else p = pintarPedaco(chaoDoPrograma(MATERIAIS[m]), { i, j, nivel: T.nivel })
      pedacos.set(chave, p)
      if (pedacos.size > GUARDA_DE_CHAO) pedacos.delete(pedacos.keys().next().value)
      Object.assign(u, { i, j, nivel: T.nivel, px: p })
    }
    const o = ((Y - j * 256) * 256 + X - i * 256) * 4
    const [a, b, c] = [u.px[o], u.px[o + 1], u.px[o + 2]]
    const [cinza, luz] = AJUSTE[m]
    const l = a * 0.3 + b * 0.59 + c * 0.11
    const n = (1 + ruido(x * 0.19, y * 0.19) * 0.16 + ruido(x * 0.7 + 20, y * 0.7) * 0.09) * luz
    if (m === PEDRA) {
      // Laje lisa de rocha: o tom da serra do programa em cima da escada da pedra, com poucas rachaduras compridas.
      celula2((x + ruido(x * 0.4, y * 0.4) * 2.4) / 4.6, (y + ruido(x * 0.4 + 9, y * 0.4) * 2.4) / 4.6)
      const racha = (1 - suave(0.004, 0.026 + T.passo * 0.3, cel.longe)) * suave(0, 0.2, ruido(x * 0.45 + 60, y * 0.45))
      tingir(PEDRA, 62 + (l - 145) * 0.22 + (cel.sorte - 0.5) * 6 + ruido(x * 0.33, y * 0.33) * 11 + ruido(x * 1.1, y * 1.1) * 6 + ruido(x * 2.6, y * 2.6) * 5 + ruido(x * 8, y * 8) * 3 - racha * 17, g)
      return
    }
    if (m === GRAMA) {
      // Manchas de mato mais fundo: grama de uma cor só parece feltro, e o lado alto perde a escala.
      const funda = suave(-0.1, 0.5, ruido(x * 0.27 + 40 + ruido(y * 0.8, x * 0.8) * 0.9, y * 0.27 + ruido(x * 0.8 + 7, y * 0.8) * 0.9) + ruido(x * 3.7, y * 3.7 + 12) * 0.22) * 0.24
      g[0] = (mistura(a, l, cinza) * n + 9) * (1 - funda * 0.95)
      g[1] = mistura(b, l, cinza) * n * 0.95 * (1 - funda)
      g[2] = mistura(c, l, cinza) * n * 0.72 * (1 - funda)
      return
    }
    g[0] = mistura(a, l, cinza) * n
    g[1] = mistura(b, l, cinza) * n
    g[2] = mistura(c, l, cinza) * n
  }

  // -------------------------------------------------------------- o ponto do relevo

  function bilinear(v, q, ax, ay) {
    const a = v[q]
    const c = v[q + N]
    const cima = a + (v[q + 1] - a) * ax
    return cima + (c + (v[q + N + 1] - c) * ax - cima) * ay
  }

  let ultimoPedaco = null
  function pedacoEm(x, y) {
    const p = ultimoPedaco
    if (p && x >= p.x0 && y >= p.y0 && x < p.x0 + PEDACO && y < p.y0 + PEDACO) return p
    return (ultimoPedaco = campo.comSombra(Math.floor(x / PEDACO), Math.floor(y / PEDACO)))
  }

  /** Tudo o que há de relevo num ponto: andar, altura, face, beira, passagem. Põe em `e`. */
  function avaliar(x, y) {
    const p = pedacoEm(x, y)
    const fx = (x - p.x0) * RES + FOLGA_DA_GRADE
    const fy = (y - p.y0) * RES + FOLGA_DA_GRADE
    const i = Math.floor(fx)
    const j = Math.floor(fy)
    const ax = fx - i
    const ay = fy - j
    const q = j * N + i
    e.p = p
    e.q = q
    e.ax = ax
    e.ay = ay
    e.u = -1
    e.dentro = 9
    e.desnivel = 0
    e.pe = 9
    e.bloco = false
    e.faixa = null
    e.h = p.niveis[0]
    e.z = e.h
    const n = p.sdf.length
    if (n) {
      let menor = 9
      for (let k = 0; k < n; k += 1) {
        const v = bilinear(p.sdf[k], q, ax, ay)
        sdf[k] = v
        const a = v < 0 ? -v : v
        if (a < menor) menor = a
      }
      if (menor < 6.8) relevar(p, x, y, n, menor, q, ax, ay)
      else {
        let k = 0
        while (k < n && sdf[k] < 0) k += 1
        e.h = p.niveis[k]
        e.z = e.h
      }
    }
    for (const f of T.passagens) {
      const [s, v, l] = naFaixa(f.a, f.b, x, y)
      if (s < 0 || s > l || Math.abs(v) > f.largura / 2 + 0.75) continue
      const z = mistura(f.za, f.zb, s / l)
      const rente = Math.abs(e.z - z) < 0.45
      // Cada degrau tem a sua largura; a guia de pedra só existe onde há parede ou queda do lado.
      const borda = Math.abs(v) - f.largura / 2 + 0.1 + (f.tipo === 'escada' ? (sorteDoDegrau(Math.floor((s / l) * Math.max(2, Math.round(l / 0.5))) + (v > 0 ? 50 : 0)) - 0.5) * 0.1 : 0) + ruido(x * 1.3, y * 1.3) * 0.22
      if (borda > (rente ? 0 : 0.36 + ruido(x * 1.7, y * 1.7) * 0.22)) continue
      if (rente && Math.min(s, l - s) < 0.3 + ruido(x * 1.9, y * 1.9) * 0.7) continue
      e.faixa = f
      e.fr = s
      e.fv = v
      e.fl = l
      e.borda = borda
      e.zlado = e.z
      e.z = z
    }
  }

  function relevar(p, x, y, n, menor, q, ax, ay) {
    // A régua some: a beira ondula devagar, treme de perto e incha em cada bloco de pedra.
    let torto = ruido(x * 0.5, y * 0.5) * 0.85 + ruido(x * 1.6 + 40, y * 1.6) * 0.36
    if (menor < 3.2) {
      blocoDaBeira(x, y)
      e.bloco = true
      torto += (cel.f1 - 0.4) * 0.62
    }
    let k = 0
    while (k < n && sdf[k] + torto < 0) k += 1
    const h = p.niveis[k]
    e.h = h
    e.z = h
    if (k > 0) {
      e.dentro = -sdf[k - 1] - torto
      // Até onde se cai dali: o primeiro andar de baixo cuja beira não é esta mesma.
      let b = k - 1
      while (b > 0 && -sdf[b - 1] - torto < e.dentro + 0.8) b -= 1
      e.desnivel = h - p.niveis[b]
      inclinar(p.sdf[k - 1], q, ax, ay)
    }
    const beira = p.beira ? p.beira[q] : 0
    let ativa = -1
    for (let m = k; m < n; m += 1) {
      const v = sdf[m] + torto
      const queda = p.niveis[m + 1] - h
      const w = larguraDaFace(queda, beira)
      if (v >= w) {
        if (v - w < e.pe) {
          e.pe = v - w
          e.quedaDoPe = queda * (1 - suave(4.3, 6.6, v))
        }
        continue
      }
      const u = v / w
      const z = h + queda * (1 - (beira === 2 ? perfil(u, 2, queda) : 1 - (1 - u) ** T.agudo))
      if (z <= e.z && ativa >= 0) continue
      e.z = z
      e.u = u
      e.fundo = v
      ativa = m
    }
    if (ativa >= 0) inclinar(p.sdf[ativa], q, ax, ay)
    e.rocha = p.rocha[q + (ax > 0.5 ? 1 : 0) + (ay > 0.5 ? N : 0)]
  }

  /** Para onde a distância cresce (para fora da montanha), com tamanho 1. */
  function inclinar(v, q, ax, ay) {
    const [a, b, c, d] = [v[q], v[q + 1], v[q + N], v[q + N + 1]]
    const gx = (b - a) * (1 - ay) + (d - c) * ay
    const gy = (c - a) * (1 - ax) + (d - b) * ax
    const l = Math.sqrt(gx * gx + gy * gy) || 1
    e.gx = gx / l
    e.gy = gy / l
  }

  // -------------------------------------------------------------- a cor do ponto

  const pesos = new Float32Array(8)
  /** O chão plano no ponto: os materiais entram uns nos outros aos poucos, sem régua. Em `g`. */
  function chaoPlano(x, y) {
    const { p, q, ax, ay } = e
    if (p.mats.length === 1) chaoEm(p.mats[0].m, x, y)
    else {
      let soma = 0
      p.mats.forEach(({ peso: v }, k) => {
        const w = Math.max(0, bilinear(v, q, ax, ay) - 0.12 + ruido(x * 1.4 + k * 31, y * 1.4) * 0.34 + ruido(x * 5 + k * 31, y * 5) * 0.2)
        pesos[k] = w ** 5
        soma += pesos[k]
      })
      let [a, b, c] = [0, 0, 0]
      p.mats.forEach(({ m }, k) => {
        const w = pesos[k] / (soma || 1)
        if (w < 0.01) return
        chaoEm(m, x, y)
        a += g[0] * w
        b += g[1] * w
        c += g[2] * w
      })
      g[0] = a
      g[1] = b
      g[2] = c
    }
    // O alto é um pouco mais claro e quente que o fundo: mesmo longe da beira o olho separa os andares.
    const alto = 1 + entre(e.h * 0.011, -0.09, 0.15)
    g[0] *= alto
    g[1] *= alto
    g[2] *= mistura(1, alto, 0.6)
  }

  /** O pé da rocha: escuro de contato em volta toda e riscos de terra que acompanham a beira. */
  function escurecerOPe(x, y) {
    if (e.pe > 4) return
    if (e.quedaDoPe <= 0) return
    const forca = Math.min(1, e.quedaDoPe / 2.6)
    const pe = Math.max(0, e.pe + ruido(x * 1.2, y * 1.2) * 0.42)
    let f = 0.62 * Math.exp(-pe / 0.42) + 0.36 * Math.exp(-pe / 1.5)
    for (const linha of [0.5, 1.02, 1.7]) f += (1 - suave(0.02, 0.09 + T.passo, Math.abs(pe - linha))) * entre(ruido(x * 0.8 + linha * 9, y * 0.8) * 2.2, 0, 1) * 0.34 / (0.6 + linha)
    f = Math.min(0.8, f * forca)
    g[0] = mistura(g[0], 26, f)
    g[1] = mistura(g[1], 24, f)
    g[2] = mistura(g[2], 26, f)
  }

  /** `zv`: a altura que a vista inclinada achou no raio; `NaN` olhando de cima. */
  function pintarPonto(q, x, y, zv) {
    avaliar(x, y)
    const c = q * 3
    const { p } = e
    const z = zv === zv ? zv : e.z
    zb[q] = z
    xb[q] = x
    yb[q] = y
    peso[q] = 1
    chapado[q] = 1
    if (e.faixa) {
      pintarPassagem(c, q, x, y, z)
      return
    }
    // Na vista inclinada o raio pode bater no lado de um corte (a lateral de uma escada).
    if (zv === zv && e.z - zv > 0.3 && e.u < 0) {
      tingir(e.rocha, claridadeDaFace(x, y, -zv, 0.5, 0, 1, T.passo, true), cor, c)
      peso[q] = 0.3
      chapado[q] = 0
      return
    }
    const agua = p.agua ? bilinear(p.agua, e.q, e.ax, e.ay) : 9
    const cai = p.cai ? bilinear(p.cai, e.q, e.ax, e.ay) : 0
    if (e.u >= 0) {
      if (cai > 0.42) {
        pintarCachoeira(cor, c, x, y, e.u, e.gx, e.gy)
        peso[q] = 0.5
        chapado[q] = 0
        return
      }
      const L = claridadeDaFace(x, y, T.deLado ? -z : e.fundo, e.u, e.gx, e.gy, T.passo, T.deLado)
      const nevada = e.rocha === NEVE
      const neve = nevada ? suave(37, 45, L + (0.55 - e.u) * 24 + ruido(x * 3, y * 3) * 9) * 0.92 : 0
      tingir(nevada ? PEDRA : e.rocha, L, r)
      if (neve > 0) for (let k = 0; k < 3; k += 1) r[k] = mistura(r[k], [214, 224, 234][k], neve)
      else if (e.rocha === GRAMA) {
        // Limo nas lascas de cima: a grama do topo escorre pela pedra.
        const limo = suave(0.05, 0.4, ruido(x * 0.9 + 70, y * 0.9) + (0.42 - e.u) * 0.5) * suave(26, 44, L) * 0.34
        r[0] = mistura(r[0], 92, limo)
        r[1] = mistura(r[1], 104, limo)
        r[2] = mistura(r[2], 58, limo)
      }
      cor[c] = r[0]
      cor[c + 1] = r[1]
      cor[c + 2] = r[2]
      chapado[q] = 0
      // O pé não acaba em régua: o chão sobe entre as lascas.
      const some = agua < 0.3 ? 0 : suave(0.86, 1, e.u + ruido(x * 2.6, y * 2.6) * 0.24)
      if (some > 0) {
        chaoPlano(x, y)
        for (let k = 0; k < 3; k += 1) cor[c + k] = mistura(cor[c + k], mistura(g[k], 26, 0.62), some)
      }
      // Vista de lado, a parede vai entrando na névoa já no último terço.
      peso[q] = mistura(0.22, 1, Math.max(some, T.deLado ? suave(0.55, 1, e.u) * 0.75 : 0))
      return
    }
    // A beira de rocha clara do alto, com a grama entrando em línguas pelas frestas.
    const temBeira = e.dentro < 3 && e.desnivel > 0 && e.bloco && agua > 0.2
    let cobre = 1
    let borda = 0
    let L = 0
    if (temBeira) {
      const m = mistura(0.35, 1, Math.min(1, (e.desnivel - 0.4) / 4))
      const faixa = (1.75 + ruido(x * 0.33 + 5, y * 0.33) * 2.3) * m
      borda = Math.max(0.3 * m, faixa)
      const lingua = ruido(x * 1.15, y * 1.15 + 60) * 1.15 + ruido(x * 4, y * 4) * 0.36 + (1 - suave(0.02, 0.2, cel.longe)) * 0.5
      cobre = suave(-0.13 - T.passo, 0.15 + T.passo, e.dentro - borda + lingua * m)
      if (cobre < 1) L = claridadeDoTopo(x, y, e.dentro, Math.max(0.4, borda), e.gx, e.gy, T.passo, claridadeDaBeira[e.rocha])
    }
    if (cobre > 0) {
      chaoPlano(x, y)
      if (agua < 0.7) pintarAgua(g, x, y, agua, T)
      escurecerOPe(x, y)
    }
    if (cobre < 1) {
      const naRocha = 1 - 0.3 * suave(0.02, 0.6, cobre)
      tingir(e.rocha, L * naRocha + entre(e.h * 0.35, -2, 4), r)
      for (let k = 0; k < 3; k += 1) cor[c + k] = mistura(r[k], g[k], cobre)
    } else {
      cor[c] = g[0]
      cor[c + 1] = g[1]
      cor[c + 2] = g[2]
    }
  }

  /** Rampa de terra batida ou escada talhada na rocha, com pedras de guia onde há queda ou parede do lado. */
  function pintarPassagem(c, q, x, y, z) {
    const { faixa: f, fr, fv, fl, borda: beira } = e
    const meia = f.largura / 2
    const sobe = e.zlado - e.z
    if (beira > 0) {
      blocoDaBeira(x * 2.6, y * 2.6)
      const lado = Math.sign(fv)
      const [ux, uy] = [(f.b[0] - f.a[0]) / fl, (f.b[1] - f.a[1]) / fl]
      const L = claridadeDoTopo(x, y, 0.3, 1, -uy * lado, ux * lado, T.passo, sobe > 0.4 ? 50 : 62)
      tingir(e.rocha === GRAMA ? PEDRA : e.rocha, z < e.z - 0.3 ? claridadeDaFace(x, y, -z, 0.5, 0, 1, T.passo, true) : L, cor, c)
      peso[q] = 0.7
      return
    }
    // O corte escurece junto da parede que ficou do lado.
    const parede = sobe > 0.25 ? 0.5 * Math.min(1, sobe / 1.4) * (1 - suave(0, 0.6, -beira)) : 0
    if (f.tipo === 'rampa') {
      chaoPlano(x, y)
      const [a, b, d] = [g[0], g[1], g[2]]
      chaoEm(TERRA, x, y)
      // Nas duas pontas a terra some no chão; no meio ela é funda, com dois sulcos de roda.
      const ponta = Math.min(fr, fl - fr)
      const terra = suave(-0.2, 0.9, ponta + ruido(x * 1.5, y * 1.5) * 1.3) * suave(-0.05, 0.25, -beira + ruido(x * 3, y * 3) * 0.2)
      const luz = 1.05 + ruido(x * 0.9, y * 0.9) * 0.2 - 0.13 * (1 - suave(0.04, 0.3, Math.abs(Math.abs(fv) - meia * 0.45 + ruido(fr * 0.5, 3) * 0.4)))
      cor[c] = mistura(a, g[0] * luz, terra) * (1 - parede)
      cor[c + 1] = mistura(b, g[1] * luz, terra) * (1 - parede)
      cor[c + 2] = mistura(d, g[2] * luz, terra) * (1 - parede)
      peso[q] = 0.8
      chapado[q] = 0
      return
    }
    const n = Math.max(2, Math.round(fl / 0.5))
    const d = (fr / fl) * n + ruido(fv * 0.9 + 9, fr * 0.3) * 0.24 + ruido(fv * 3.1, fr * 0.8) * 0.14
    const degrau = Math.floor(d)
    const t = d - degrau
    // Lajes de pedra: cada degrau tem duas ou três, de tons diferentes. A quina é clara, o fundo fica embaixo do degrau
    // seguinte, e a escada inteira escurece para baixo, como a parede em que foi talhada.
    const [j1, j2] = [(sorteDoDegrau(degrau) - 0.75) * meia * 1.3, (sorteDoDegrau(degrau + 40) - 0.1) * meia * 1.1]
    const junta = 1 - suave(0.02, 0.07 + T.passo, Math.min(Math.abs(fv - j1), Math.abs(fv - j2)) + ruido(x * 4, y * 4) * 0.05)
    const laje = sorteDoDegrau(degrau * 3 + (fv > j1 ? 1 : 0) + (fv > j2 ? 1 : 0) + 200) - 0.5
    const L = mistura(82, 66, t) - 34 * suave(0.7, 0.95, t) - 17 * (1 - fr / fl) + 7 * suave(meia, 0, Math.abs(fv)) + laje * 17 + ruido(x * 6, y * 6) * 9 + ruido(x * 1.6, y * 1.6) * 10 - 24 * junta
    tingir(e.rocha, L * (1 - parede), cor, c)
    peso[q] = 0.62
    chapado[q] = 0
  }

  // -------------------------------------------------------------- objetos

  /** A sombra redonda de uma copa ou de uma pedra, no chão do andar dela. */
  function sombraDoObjeto(o) {
    const { dx, dy, comprida } = cena.sol
    const longe = o.alto * comprida * 0.55
    const cx = o.x + dx * longe
    const cy = o.y + dy * longe
    cadaPixel([cx - o.raio - 0.5, cy - o.raio - 0.5, cx + o.raio + 0.5, cy + o.raio + 0.5], o.z, (q) => {
      if (Math.abs(zb[q] - o.z) > 0.9) return
      const d = Math.hypot(xb[q] - cx, yb[q] - cy)
      const f = (1 - suave(o.raio * 0.72, o.raio * 1.08 + 0.12, d)) * 0.46
      if (f <= 0) return
      const c = q * 3
      cor[c] *= 1 - f
      cor[c + 1] *= 1 - f * 0.95
      cor[c + 2] *= 1 - f * 0.8
    })
  }

  /** Chama `f(índice)` nos pixels do azulejo que mostram a caixa do mapa, na altura `z`. */
  function cadaPixel([x0, y0, x1, y1], z, f) {
    const sobe = T.deLado ? z * SUBIDA : 0
    const px0 = Math.max(0, Math.floor((x0 - T.x0) / T.passo))
    const px1 = Math.min(S - 1, Math.ceil((x1 - T.x0) / T.passo))
    const py0 = Math.max(0, Math.floor((y0 - sobe - T.y0) / T.passo))
    const py1 = Math.min(S - 1, Math.ceil((y1 - sobe - T.y0) / T.passo))
    for (let py = py0; py <= py1; py += 1) for (let px = px0; px <= px1; px += 1) f(py * S + px, T.x0 + (px + 0.5) * T.passo, T.y0 + (py + 0.5) * T.passo + sobe)
  }

  function desenharObjeto(o) {
    const deLado = T.deLado
    const ehArvore = o.alto > 0.9 && !o.nome.startsWith('pedra')
    // Na vista inclinada a barraca, o barril e o mastro são os da 3/4 do programa, com a frente à mostra e o giro pintado.
    const emPe = deLado ? pecas.get(`${o.nome}|${((Math.round(o.giro / (Math.PI / 2)) % 4) + 4) % 4}`) : undefined
    const peca = emPe || pecas.get(o.nome)
    const giro = emPe ? 0 : o.giro
    const ergue = deLado && ehArvore ? 1.05 * o.tam : 0
    if (ergue) desenharTronco(o, ergue)
    // De lado a copa fica um pouco achatada, como tudo que é redondo visto assim.
    const achata = deLado && ehArvore ? 0.84 : 1
    const alcance = (Math.hypot(Math.max(-peca.x, peca.x + peca.w), Math.max(-peca.y, peca.y + peca.h)) / PX) * o.tam
    const co = Math.cos(giro) / o.tam
    const si = Math.sin(giro) / o.tam
    const m = entre(Math.round(Math.log2((2 ** T.nivel / o.tam) * 0.9)), 0, peca.mips.length - 1)
    const { L, A, px } = peca.mips[m]
    const k = 1 / 2 ** m
    cadaPixel([o.x - alcance, o.y - ergue - alcance, o.x + alcance, o.y - ergue + alcance], o.z, (q, wx, wy) => {
      if (deLado && yb[q] > o.y + 0.3 && zb[q] > o.z + 0.4) return
      const dx = (wx - o.x) * PX
      const dy = ((wy - o.y + ergue) * PX) / achata
      const u = (dx * co + dy * si - peca.x) * k - 0.5
      const v = (dy * co - dx * si - peca.y) * k - 0.5
      if (u < -1 || v < -1 || u >= L || v >= A) return
      const iu = Math.floor(u)
      const iv = Math.floor(v)
      const [fu, fv] = [u - iu, v - iv]
      let [a, b, c, alfa] = [0, 0, 0, 0]
      for (let n = 0; n < 4; n += 1) {
        const [xx, yy] = [iu + (n & 1), iv + (n >> 1)]
        if (xx < 0 || yy < 0 || xx >= L || yy >= A) continue
        const w = (n & 1 ? fu : 1 - fu) * (n >> 1 ? fv : 1 - fv)
        const s = (yy * L + xx) * 4
        a += px[s] * w
        b += px[s + 1] * w
        c += px[s + 2] * w
        alfa += px[s + 3] * w
      }
      if (alfa <= 0.003) return
      const s = q * 3
      // As copas do programa puxam para o azul; um pouco de cinza e de amarelo as põe no mesmo ar da pedra e da grama.
      const l = o.calma ? (a * 0.3 + b * 0.59 + c * 0.11) * o.calma : 0
      const t = o.calma ? 1 - o.calma : 1
      const [r1, g1, b1] = o.calma ? OLIVA : BRANCO
      cor[s] = cor[s] * (1 - alfa) + (a * t + l) * o.luz * r1
      cor[s + 1] = cor[s + 1] * (1 - alfa) + (b * t + l) * o.luz * g1
      cor[s + 2] = cor[s + 2] * (1 - alfa) + (c * t + l) * o.luz * b1
      if (alfa > 0.5) {
        zb[q] = Math.max(zb[q], o.z)
        xb[q] = o.x
        yb[q] = o.y
        peso[q] = 0.85
        chapado[q] = 0
      }
    })
  }

  function desenharTronco(o, ergue) {
    const w = 0.13 * o.tam
    cadaPixel([o.x - w, o.y - ergue, o.x + w, o.y + 0.1], o.z, (q, wx) => {
      if (yb[q] > o.y + 0.3 && zb[q] > o.z + 0.4) return
      const luz = 1 - ((wx - o.x) / w) * 0.35
      const c = q * 3
      cor[c] = 74 * luz
      cor[c + 1] = 56 * luz
      cor[c + 2] = 42 * luz
      yb[q] = o.y
    })
  }

  // -------------------------------------------------------------- a luz

  function iluminar() {
    const { dia, sombra: naSombra, nevoa: corDaNevoa } = LUZES[cena.hora]
    const noite = cena.hora === 'noite'
    const { dx, dy, comprida } = cena.sol
    const alcance = [T.x0 - 14, T.y0 - 14, T.x0 + T.lado + 14, T.y0 + T.lado + 14 + MARGEM_DE_CIMA]
    const vaos = cena.pontes.filter((f) => Math.max(f.a[0], f.b[0]) > alcance[0] && Math.min(f.a[0], f.b[0]) < alcance[2] && Math.max(f.a[1], f.b[1]) > alcance[1] && Math.min(f.a[1], f.b[1]) < alcance[3])
    const fogos = noite ? cena.fogos.filter((f) => f.x > T.x0 - 10 && f.x < T.x0 + T.lado + 10 && f.y > T.y0 - 10 && f.y < T.y0 + T.lado + 10 + MARGEM_DE_CIMA) : []
    const nevoa = T.vista === 'andares' ? 0 : cena.nevoa
    for (let q = 0; q < S * S; q += 1) {
      const [x, y, z] = [xb[q], yb[q], zb[q]]
      const p = pedacoEm(x, y)
      const fx = (x - p.x0) * RES + FOLGA_DA_GRADE
      const fy = (y - p.y0) * RES + FOLGA_DA_GRADE
      const i = Math.floor(fx)
      const j = Math.floor(fy)
      const k = j * N + i
      let f = bilinear(p.sombra, k, fx - i, fy - j)
      for (const v of vaos) {
        const ate = comprida * (mistura(v.za, v.zb, 0.5) - z)
        if (ate < 0.4) continue
        const [s, t, l] = naFaixa(v.a, v.b, x - dx * ate, y - dy * ate)
        const mole = 0.1 + ate * 0.05
        f = Math.max(f, suave(-mole, mole, Math.min(s, l - s, v.largura / 2 - Math.abs(t))) * (v.tipo === 'corda' ? 0.55 : 0.85))
      }
      f *= peso[q]
      const tapado = 1 - bilinear(p.fundo, k, fx - i, fy - j) * 0.42 * peso[q]
      const c = q * 3
      let [a, b, d] = [dia[0] * mistura(1, naSombra[0], f) * tapado, dia[1] * mistura(1, naSombra[1], f) * tapado, dia[2] * mistura(1, naSombra[2], f) * tapado]
      for (const o of fogos) {
        const longe = Math.hypot(x - o.x, y - o.y)
        if (longe > ALCANCE_DO_FOGO || Math.abs(z - o.z) > 0.9) continue
        const luz = (1 - longe / ALCANCE_DO_FOGO) ** 1.7 * (1 + ruido(x * 1.4, y * 1.4) * 0.2)
        a += FOGO[0] * luz
        b += FOGO[1] * luz
        d += FOGO[2] * luz
      }
      cor[c] *= a
      cor[c + 1] *= b
      cor[c + 2] *= d
      if (nevoa > 0) {
        const n = nevoaEm(x, y, z, nevoa)
        // Nuvem, não chapa: a cor dela também clareia e escurece devagar.
        // A parede some no escuro e o chão some na nuvem: é o que separa um andar do outro lá embaixo.
        const nuvem = mistura(0.5, 1, suave(0.22, 0.9, peso[q])) + ruido(x * 0.07 + 30, y * 0.1) * 0.5 + ruido(x * 0.22, y * 0.3 + 4) * 0.22
        for (let m = 0; m < 3; m += 1) cor[c + m] = mistura(cor[c + m], corDaNevoa[m] * nuvem, n)
      }
      if (p.conhecido) {
        const visto = suave(0.34, 0.66, bilinear(p.conhecido, k, fx - i, fy - j) + ruido(x * 2, y * 2) * 0.16)
        for (let m = 0; m < 3; m += 1) cor[c + m] = mistura(ESCURO[m], cor[c + m], visto)
      }
    }
  }

  /** A luz da hora no piso de uma ponte, com a da fogueira que a alcança. */
  function luzDaPonte(x, y, z) {
    const { dia } = LUZES[cena.hora]
    const luz = [dia[0], dia[1], dia[2]]
    if (cena.hora === 'noite') {
      for (const o of cena.fogos) {
        const longe = Math.hypot(x - o.x, y - o.y)
        if (longe > ALCANCE_DO_FOGO || Math.abs(z - o.z) > 0.9) continue
        for (let k = 0; k < 3; k += 1) luz[k] += FOGO[k] * (1 - longe / ALCANCE_DO_FOGO) ** 1.7
      }
    }
    return luz
  }

  /** A névoa deita no fundo: some no alto, cobre o que fica longe dele. Em fiapos, não em chapa. */
  function nevoaEm(x, y, z, forca) {
    const fundo = Math.max(0, cena.alto - 2.5 - z)
    const fiapo = 1 + ruido(x * 0.11, y * 0.16) * 0.9 + ruido(x * 0.33 + 8, y * 0.42) * 0.45
    return entre(forca * (1 - Math.exp((-fundo / 6.5) * fiapo)) * 1.12, 0, 0.94)
  }

  // -------------------------------------------------------------- o azulejo

  /** Na vista inclinada cada coluna é varrida da frente para trás: o que está na frente tapa o que está atrás. */
  function projetar() {
    let [alto, baixo] = [-99, 99]
    for (let cj = Math.floor((T.y0 - 4) / PEDACO); cj <= Math.floor((T.y0 + T.lado + MARGEM_DE_CIMA + 1) / PEDACO); cj += 1) {
      for (let ci = Math.floor(T.x0 / PEDACO); ci <= Math.floor((T.x0 + T.lado - 1e-6) / PEDACO); ci += 1) {
        const p = campo.pedaco(ci, cj)
        alto = Math.max(alto, p.zmax)
        baixo = Math.min(baixo, p.zmin)
      }
    }
    const passo = Math.max(0.045, T.passo)
    const tela = new Float32Array(S)
    const alturas = new Float32Array(S)
    for (let px = 0; px < S; px += 1) {
      const x = T.x0 + (px + 0.5) * T.passo
      let linha = S - 1
      let antes = 1e9
      let y = T.y0 + T.lado + alto * SUBIDA + passo
      const fim = T.y0 + baixo * SUBIDA - 1
      while (linha >= 0 && y > fim) {
        avaliar(x, y)
        const sobe = y - e.z * SUBIDA
        while (linha >= 0) {
          const sy = T.y0 + (linha + 0.5) * T.passo
          if (sy < sobe) break
          // Entre dois passos o chão é uma reta: o ponto certo sai da conta, sem serrilhar a beira.
          const v = antes > 1e8 ? y : y + passo * Math.max(0, Math.min(1, (sy - sobe) / (antes - sobe || 1)))
          tela[linha] = v
          alturas[linha] = (v - sy) / SUBIDA
          linha -= 1
        }
        antes = sobe
        y -= passo
      }
      for (; linha >= 0; linha -= 1) {
        tela[linha] = fim
        alturas[linha] = NaN
      }
      for (let py = 0; py < S; py += 1) pintarPonto(py * S + px, x, tela[py], alturas[py])
    }
  }

  function pintarAzulejo(vista, nivel, i, j) {
    const lado = ladoEmQuadrados(nivel)
    const deLado = vista === 'inclinada'
    T = { vista, nivel, i, j, lado, passo: lado / S, x0: i * lado, y0: j * lado - (deLado ? MARGEM_DE_CIMA : 0), deLado, agudo: deLado ? 3.4 : 1.7 }
    const y1 = T.y0 + lado + (deLado ? MARGEM_DE_CIMA + 1 : 0)
    ultimoPedaco = null
    for (const u of ultimo) u.nivel = -1
    T.passagens = cena.passagens.filter((f) => Math.max(f.a[0], f.b[0]) > T.x0 - 3 && Math.min(f.a[0], f.b[0]) < T.x0 + lado + 3 && Math.max(f.a[1], f.b[1]) > T.y0 - 3 && Math.min(f.a[1], f.b[1]) < y1 + 3)
    if (deLado) projetar()
    else for (let py = 0, q = 0; py < S; py += 1) for (let px = 0; px < S; px += 1, q += 1) pintarPonto(q, T.x0 + (px + 0.5) * T.passo, T.y0 + (py + 0.5) * T.passo, NaN)
    const objetosDaqui = cena.objetos.filter((o) => o.x > T.x0 - 4 && o.x < T.x0 + lado + 4 && o.y > T.y0 - 5 && o.y < y1 + 5)
    for (const o of objetosDaqui) if (o.alto) sombraDoObjeto(o)
    for (const o of objetosDaqui) desenharObjeto(o)
    iluminar()
    return vista === 'andares' ? fatiar() : [{ z: 0, x: 0, y: 0, L: S, A: S, px: emBytes() }]
  }

  function emBytes() {
    const bytes = new Uint8ClampedArray(S * S * 4)
    for (let q = 0; q < S * S; q += 1) {
      bytes[q * 4] = cor[q * 3]
      bytes[q * 4 + 1] = cor[q * 3 + 1]
      bytes[q * 4 + 2] = cor[q * 3 + 2]
      // Atrás do mapa, na vista inclinada, não há nada.
      bytes[q * 4 + 3] = yb[q] < 0 ? 0 : 255
    }
    return bytes
  }

  /**
   * O azulejo em fatias de altura. Cada fatia leva a pintura onde a altura é dela e, embaixo da fatia de cima, um pouco
   * de rocha: quando a paralaxe abre um vão aparece a parede que continua, não o topo repetido.
   */
  function fatiar() {
    const alturaDaFatia = T.nivel > 2 ? 2 : 1
    const dela = new Int8Array(S * S)
    const quais = new Set()
    for (let q = 0; q < S * S; q += 1) {
      dela[q] = Math.floor(zb[q] / alturaDaFatia + 0.001)
      quais.add(dela[q])
    }
    const aba = Math.min(40, Math.ceil(1.1 / T.passo))
    const perto = new Uint8Array(S * S)
    // A beira de cada fatia entra na de baixo em meio tom, senão o corte sai em escadinha.
    const naFatia = (k, x, y) => {
      let n = 0
      for (let b = -1; b <= 1; b += 1) for (let a = -1; a <= 1; a += 1) n += dela[entre(y + b, 0, S - 1) * S + entre(x + a, 0, S - 1)] >= k ? 1 : 0
      return entre((n - 1.5) / 6, 0.2, 1)
    }
    return [...quais].sort((a, b) => a - b).map((k, ordem) => {
      const temAcima = ordem < quais.size - 1
      if (temAcima) alargar(dela, k, perto, aba)
      let [x0, y0, x1, y1] = [S, S, -1, -1]
      for (let y = 0, q = 0; y < S; y += 1) {
        for (let x = 0; x < S; x += 1, q += 1) {
          if (dela[q] !== k && !(temAcima && dela[q] > k && perto[q])) continue
          if (x < x0) x0 = x
          if (x > x1) x1 = x
          if (y < y0) y0 = y
          if (y > y1) y1 = y
        }
      }
      const [L, A] = [x1 - x0 + 1, y1 - y0 + 1]
      const px = new Uint8ClampedArray(L * A * 4)
      for (let y = 0; y < A; y += 1) {
        for (let x = 0; x < L; x += 1) {
          const q = (y + y0) * S + x + x0
          const o = (y * L + x) * 4
          if (dela[q] === k) {
            px[o] = cor[q * 3]
            px[o + 1] = cor[q * 3 + 1]
            px[o + 2] = cor[q * 3 + 2]
            px[o + 3] = ordem ? 255 * naFatia(k, x + x0, y + y0) : 255
          } else if (temAcima && dela[q] > k && perto[q]) {
            const luz = chapado[q] ? 0.7 : 1
            px[o] = cor[q * 3] * luz
            px[o + 1] = cor[q * 3 + 1] * luz * (chapado[q] ? 0.94 : 1)
            px[o + 2] = cor[q * 3 + 2] * luz
            px[o + 3] = 255
          }
        }
      }
      return { z: k * alturaDaFatia, x: x0, y: y0, L, A, px }
    })
  }

  /** Marca em `perto` os pixels a até `aba` da fatia `k`, em linha e depois em coluna. */
  function alargar(dela, k, perto, aba) {
    const linha = new Uint8Array(S * S)
    for (let b = 0; b < S; b += 1) {
      let ultima = -1e4
      for (let a = 0; a < S; a += 1) { const q = b * S + a; if (dela[q] === k) ultima = a; linha[q] = a - ultima <= aba ? 1 : 0 }
      ultima = 1e4
      for (let a = S - 1; a >= 0; a -= 1) { const q = b * S + a; if (dela[q] === k) ultima = a; if (ultima - a <= aba) linha[q] = 1 }
    }
    for (let a = 0; a < S; a += 1) {
      let ultima = -1e4
      for (let b = 0; b < S; b += 1) { const q = b * S + a; if (linha[q]) ultima = b; perto[q] = b - ultima <= aba ? 1 : 0 }
      ultima = 1e4
      for (let b = S - 1; b >= 0; b -= 1) { const q = b * S + a; if (linha[q]) ultima = b; if (ultima - b <= aba) perto[q] = 1 }
    }
  }

  return { trocarCena, pintarAzulejo, pintarPonte: (ponte, nivel, vista) => pintarPonte(ponte, nivel, vista === 'inclinada', luzDaPonte) }
}

/** Metade do tamanho pela média de 2 x 2. */
function metadeDaImagem(img) {
  const L = Math.ceil(img.L / 2)
  const A = Math.ceil(img.A / 2)
  const px = new Float32Array(L * A * 4)
  for (let j = 0; j < img.A; j += 1) for (let i = 0; i < img.L; i += 1) for (let k = 0; k < 4; k += 1) px[((j >> 1) * L + (i >> 1)) * 4 + k] += img.px[(j * img.L + i) * 4 + k] * 0.25
  return { L, A, px }
}

/** A peça com a cor vezes a opacidade e as versões menores dela, para de longe não cintilar. */
function prepararPeca(o) {
  const n = o.w * o.h
  const px = new Float32Array(n * 4)
  for (let q = 0; q < n; q += 1) {
    const a = o.pixels[q * 4 + 3] / 255
    for (let k = 0; k < 3; k += 1) px[q * 4 + k] = o.pixels[q * 4 + k] * a
    px[q * 4 + 3] = a
  }
  const mips = [{ L: o.w, A: o.h, px }]
  for (let m = 1; m <= NIVEIS && mips[m - 1].L > 3 && mips[m - 1].A > 3; m += 1) mips.push(metadeDaImagem(mips[m - 1]))
  return { x: o.x, y: o.y, w: o.w, h: o.h, mips }
}


export { LUZES, cenaDoMestre, ladoEmQuadrados } from './cena.js'
