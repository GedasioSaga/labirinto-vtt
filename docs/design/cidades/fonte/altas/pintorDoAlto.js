/**
 * O PINTOR DO ALTO: o que o chão de andares acrescenta ao azulejo. Lê o campo uma vez por azulejo, entrega o chão à
 * montanha ou à caverna, e pinta o que é das duas: ladeira, escadaria, ponte, torre e a sombra que o penhasco joga por
 * cima de tudo. Só roda quando a cena tem `relevo`.
 */
import { DIRECAO_DA_SOMBRA } from '@programa/lib/sombra'
import { Blocos, caixaDosPontos, comprimento, entre, medirLinha, mistura, ruido, sorte } from '../contas.js'
import { LADO_DO_AZULEJO as S } from '../cena.js'
import { cadaPixel, suave } from '../pincel.js'
import { SERRA, aqui, larguraDaFace, lerAndar } from './andares.js'
import { criarPintorDaCaverna } from './pintorDaCaverna.js'
import { criarPintorDaMontanha, deLonge } from './pintorDaMontanha.js'

const [SX, SY] = [DIRECAO_DA_SOMBRA.x, DIRECAO_DA_SOMBRA.y]
/** Um pixel a mais de cada lado de baixo: a inclinação se mede contra o vizinho. */
export const N = S + 1
/** Quadrados de sombra por quadrado de altura, e até onde ela se procura. */
const DEITADA = 1.15
const SOMBRA_MAIS_LONGA = 17
/** Lá embaixo a luz vem de toda parte: a sombra da parede é curta. */
const SOMBRA_NA_CAVERNA = 4.6
const FORCA = 0.5
/**
 * Na cidade cheia vista inteira o penhasco tem dois pixels e some. Ali a sombra estica e a beira de cima clareia para
 * dentro do andar, até o degrau se ler de novo. O mapa comum nunca é visto de tão longe.
 */
const deMuitoLonge = (passo) => suave(0.4, 1.1, passo)
const [ESTICA, BEIRA_CLARA, FUNDO_DA_BEIRA] = [3.4, 0.27, 38]
/** O telhado já está alto: a sombra do penhasco chega nele mais curta. */
const ALTURA_DO_TELHADO = 1.6
const NENHUM = 255
const [PEDRA, TABUA, CORDA] = [[170, 163, 150], [152, 118, 82], [198, 168, 122]]

/** Onde a ponte acaba mesmo; na vista da jogadora, a cabeceira que ela não viu não tem estaca. */
const acaba = ({ medida: { total }, pontas = [true, true] }) => [0.35, total - 0.35].filter((_, k) => pontas[k])

export function criarPintorDoAlto({ cor, dono, pedaco, escurecer, desenharPeca }) {
  /** Por pixel: o andar, as duas distâncias e quem está do outro lado de cada beira. */
  const P = { nivel: new Uint8Array(N * N), desce: new Float32Array(N * N), sobe: new Float32Array(N * N), abaixo: new Uint8Array(N * N), acima: new Uint8Array(N * N) }
  const comum = { cor, dono, pedaco, escurecer, desenharPeca, P, rumo }
  const [montanha, caverna] = [criarPintorDaMontanha(comum), criarPintorDaCaverna(comum)]
  let cena = null
  let perto = null
  let campo = null

  return { trocarCena, pintarChao, pintarPassagens, vestirTelhado: (T, t) => doFeitio().vestirTelhado(T, t), pecaVestida: (e) => doFeitio().pecaVestida(e), pintarMarcos, sombrear, luz: () => (campo.feitio === 'caverna' ? caverna.luz() : null), acender: (T) => { if (campo.feitio === 'caverna') caverna.acender(T) } }

  function doFeitio() { return campo.feitio === 'caverna' ? caverna : montanha }

  function trocarCena(nova) {
    cena = nova
    campo = cena.relevo.campo
    perto = { lances: new Blocos(16), pontes: new Blocos(16), marcos: new Blocos(16), postes: new Blocos(16) }
    for (const l of cena.relevo.luzes || []) if (l.tipo === 'lampiao' || l.tipo === 'lanterna') perto.postes.por([l.x - 1, l.y - 1, l.x + 1, l.y + 1], l)
    for (const l of cena.relevo.lances) perto.lances.por(caixaDosPontos(l.linha, l.largura / 2 + 5), { ...l, medida: medirLinha(l.linha) })
    // A sombra da ponte cai lá no fundo, longe dela.
    for (const p of cena.relevo.pontes) perto.pontes.por(caixaDosPontos(p.linha, p.largura / 2 + 8), { ...p, medida: medirLinha(p.linha) })
    for (const m of cena.relevo.marcos) perto.marcos.por([m.x - 9, m.y - 9, m.x + 9, m.y + 9], m)
    doFeitio().trocarCena(cena)
  }

  function pintarChao(T) {
    for (let j = 0, q = 0; j < N; j += 1) {
      const y = T.y0 + (j + 0.5) * T.passo
      for (let i = 0; i < N; i += 1, q += 1) {
        lerAndar(campo, T.x0 + (i + 0.5) * T.passo, y)
        P.nivel[q] = aqui.nivel
        P.desce[q] = aqui.desce
        P.sobe[q] = aqui.sobe
        P.abaixo[q] = aqui.abaixo
        P.acima[q] = aqui.acima
      }
    }
    doFeitio().pintarChao(T)
  }

  /** Para onde a parede se afasta neste ponto: `t` é o andar de cima da beira. */
  function rumo(x, y, t, saida) {
    const e = 0.45
    const em = (a, b) => {
      lerAndar(campo, a, b)
      return aqui.nivel >= t ? aqui.desce : -aqui.sobe
    }
    const gx = em(x - e, y) - em(x + e, y)
    const gy = em(x, y - e) - em(x, y + e)
    const l = Math.sqrt(gx * gx + gy * gy)
    saida[0] = l > 0.05 ? gx / l : 0
    saida[1] = l > 0.05 ? gy / l : 0
  }

  // -------------------------------------------------------------- passagens

  /** Chama `f(q, s, v)` nos pixels a até `alcance` da linha: `s` ao longo dela, `v` de lado. */
  function aoLongo(T, { medida, linha }, alcance, dx, dy, f) {
    const caixa = caixaDosPontos(linha, alcance)
    cadaPixel(T, [caixa[0] + dx, caixa[1] + dy, caixa[2] + dx, caixa[3] + dy], (q, wx, wy) => {
      const [x, y] = [wx - dx, wy - dy]
      let [melhor, s, v, ate] = [Infinity, 0, 0, 0]
      for (let k = 1; k < linha.length; k += 1) {
        const [a, b] = [linha[k - 1], linha[k]]
        const l = comprimento(b[0] - a[0], b[1] - a[1]) || 1e-6
        const [ux, uy] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]
        const t = (x - a[0]) * ux + (y - a[1]) * uy
        const preso = entre(t, 0, l)
        const d = comprimento(x - a[0] - ux * preso, y - a[1] - uy * preso)
        if (d < melhor) {
          melhor = d
          // Só as pontas da linha deixam o ponto passar do fim: no meio, a quina é redonda.
          s = ate + (k === 1 && t < 0 ? t : k === linha.length - 1 && t > l ? t : preso)
          v = (y - a[1]) * ux - (x - a[0]) * uy
        }
        ate += l
      }
      if (Math.abs(v) <= alcance) f(q, s, v, wx, wy, medida.total)
    })
  }

  function pintarPassagens(T) {
    const pontes = perto.pontes.perto(T.caixa)
    for (const p of pontes) sombraNoVao(T, p)
    for (const l of perto.lances.perto(T.caixa)) pintarLance(T, l)
    for (const p of pontes) (p.tipo === 'corda' ? pontePorCima : pontePedra)(T, p)
  }

  /** A sombra da ponte só aparece lá embaixo, deslocada: é ela que diz a altura do vão. */
  function sombraNoVao(T, p) {
    const longe = 4.4
    aoLongo(T, p, p.largura / 2 + 0.7, SX * longe, SY * longe, (q, s, v, x, y, total) => {
      const k = (q / S | 0) * N + (q % S)
      if (P.nivel[k] !== 0 || s < -0.5 || s > total + 0.5) return
      escurecer(q * 3, (1 - suave(p.largura / 2 - 0.5, p.largura / 2 + 0.6, Math.abs(v))) * 0.42)
    })
  }

  function pintarLance(T, l) {
    const meia = l.largura / 2
    const { total } = l.medida
    const alturaEm = (s) => l.queda * entre(1 - (s - 0.5) / (total - 0.5), 0, 1)
    // A rampa é um corpo no chão de baixo: a parte alta dela faz sombra do lado.
    for (const t of [0.35, 0.8, 1.4, 2.1]) {
      aoLongo(T, l, meia + 0.4, SX * t, SY * t, (q, s, v) => {
        if (s < 0 || s > total || alturaEm(s) * 0.7 < t) return
        escurecer(q * 3, (1 - suave(meia + 0.1, meia + 0.4, Math.abs(v))) * 0.17)
      })
    }
    const pavimento = l.tipo === 'ladeira' ? pedaco('paralelepipedo', T.nivel, T.i, T.j) : null
    const perto1 = entre(1.5 - T.passo * 5, 0, 1)
    aoLongo(T, l, meia + 0.45, 0, 0, (q, s, v, x, y) => {
      if (s < -0.15 || s > total + 0.1) return
      const c = q * 3
      const de = Math.abs(v)
      const desce = entre(s / total, 0, 1)
      const guia = de > meia
      const cobre = (1 - suave(meia + 0.36 - T.passo * 0.6, meia + 0.36 + T.passo * 0.6, de)) * (1 - suave(total - T.passo, total + 0.1, s))
      if (cobre <= 0) return
      let [r, g, b] = PEDRA
      let luz = mistura(1.16, 0.88, desce) + ruido(x * 5, y * 5) * 0.12 + ruido(x * 0.9, y * 0.9) * 0.1
      if (guia) {
        // A guia de pedra, com o lado de lá na sombra.
        const pedra = s / 0.85
        const junta = Math.min(pedra - Math.floor(pedra), 1 - (pedra - Math.floor(pedra)))
        luz *= (1.04 + (sorte(171, Math.floor(pedra), v > 0 ? 1 : 0) - 0.5) * 0.16) * (1 - 0.32 * perto1 * (1 - suave(0.03, 0.12 + T.passo, junta))) * (1 - 0.22 * suave(meia + 0.2, meia + 0.36, de))
      } else if (pavimento) {
        const o = q * 4
        ;[r, g, b] = [pavimento[o] * 1.1 + 3, pavimento[o + 1] * 1.1, pavimento[o + 2] * 1.1 - 4]
        // Travessas de pedra seguram o calçamento na descida.
        const trava = s / 1.15 - Math.floor(s / 1.15)
        luz *= 1 - 0.24 * (suave(0.72, 0.84, trava) - suave(0.94, 1, trava)) + 0.14 * (suave(0.86, 0.96, trava) - suave(0.98, 1, trava))
        luz *= 1 - 0.3 * (1 - suave(0, 0.35, meia - de))
      } else {
        const degrau = s / 0.44
        const f = degrau - Math.floor(degrau)
        // Cada degrau: o piso claro, a quina que pega o sol e a sombra do de cima.
        luz *= 1 + (sorte(172, Math.floor(degrau), Math.floor((v + 9) / 0.9 + (Math.floor(degrau) % 2) * 0.5)) - 0.5) * 0.12
        luz *= 1 + perto1 * (0.1 * (suave(0.62, 0.8, f) - suave(0.9, 0.98, f)) - 0.42 * (1 - suave(0.02, 0.3, f)))
        luz *= 1 - 0.3 * (1 - suave(0, 0.28, meia - de))
      }
      cor[c] = mistura(cor[c], r * luz, cobre)
      cor[c + 1] = mistura(cor[c + 1], g * luz, cobre)
      cor[c + 2] = mistura(cor[c + 2], b * luz, cobre)
    })
  }

  function pontePedra(T, p) {
    const meia = p.largura / 2
    const pavimento = pedaco('paralelepipedo', T.nivel, T.i, T.j)
    const { total } = p.medida
    const perto1 = entre(1.5 - T.passo * 5, 0, 1)
    aoLongo(T, p, meia + 0.62, 0, 0, (q, s, v, x, y) => {
      if (s < 0 || s > total) return
      const c = q * 3
      const de = Math.abs(v)
      // Os pilares saem um pouco para os lados: a ponte tem arcos embaixo.
      const pilar = entre(Math.cos((s / total) * Math.PI * 2 * Math.max(2, Math.round(total / 7))) * 3 - 1.6, 0, 1) * 0.3
      const beira = meia + 0.34 + pilar
      const cobre = 1 - suave(beira - T.passo * 0.6, beira + T.passo * 0.6, de)
      if (cobre <= 0) return
      const o = q * 4
      const muro = de > meia - 0.08
      const pedra = s / 0.8
      const junta = Math.min(pedra - Math.floor(pedra), 1 - (pedra - Math.floor(pedra)))
      const lado = v > 0 ? 1 : -1
      const luz = muro
        ? (1.1 + (sorte(173, Math.floor(pedra), lado) - 0.5) * 0.18) * (1 - 0.34 * perto1 * (1 - suave(0.02, 0.1 + T.passo, junta))) * (1 - 0.25 * suave(meia + 0.24, beira, de)) + ruido(x * 5, y * 5) * 0.12
        : (1.08 + 0.05 * Math.cos((s / total - 0.5) * 3)) * (1 - 0.34 * (1 - suave(0, 0.42, meia - 0.08 - de)))
      for (let k = 0; k < 3; k += 1) cor[c + k] = mistura(cor[c + k], (muro ? PEDRA[k] : pavimento[o + k]) * luz, cobre)
    })
  }

  /** A ponte de corda: tábuas com vão entre elas, estreita no meio, e as cordas que afundam. */
  function pontePorCima(T, p) {
    const meia = Math.min(1.1, p.largura / 2)
    const { total } = p.medida
    const fina = entre(1.6 - T.passo * 6, 0, 1)
    aoLongo(T, p, meia + 0.7, 0, 0, (q, s, v) => {
      if (s < -0.1 || s > total + 0.1) return
      const c = q * 3
      const cai = Math.sin(entre(s / total, 0, 1) * Math.PI)
      const balanca = Math.sin(s * 0.33 + p.linha[0][0]) * 0.16 * cai
      const w = v - balanca
      const aberta = meia - 0.16 * cai
      const tabua = s / 0.46
      const k = Math.floor(tabua)
      const f = tabua - k
      const falta = sorte(174, k, Math.round(p.linha[0][1] * 4)) < 0.05
      const comprida = aberta - sorte(175, k) * 0.12
      const naTabua = falta ? 0 : (1 - suave(comprida - T.passo * 0.5, comprida + T.passo * 0.5, Math.abs(w))) * mistura(0.82, suave(0.06, 0.06 + T.passo, f) * (1 - suave(0.84 - T.passo, 0.84, f)), fina)
      if (naTabua > 0) {
        const luz = (0.92 + (sorte(176, k) - 0.5) * 0.34) * (1 - 0.14 * cai) + ruido(w * 1.4 + k * 3, s * 9) * 0.2
        for (let e = 0; e < 3; e += 1) cor[c + e] = mistura(cor[c + e], TABUA[e] * luz, naTabua)
      }
      for (const lado of [-1, 1]) {
        const naCorda = 1 - suave(0.055, 0.055 + Math.max(0.05, T.passo * 0.7), Math.abs(w - lado * (aberta + 0.1 + 0.18 * (1 - cai))))
        const torcida = 1 + Math.sin(s * 26) * 0.1 * fina
        if (naCorda > 0) for (let e = 0; e < 3; e += 1) cor[c + e] = mistura(cor[c + e], CORDA[e] * torcida * (lado > 0 ? 0.82 : 1), naCorda * 0.95)
        // As estacas dos dois lados, onde a corda se amarra.
        for (const onde of acaba(p)) {
          const d = comprimento(s - onde, w - lado * (aberta + 0.28))
          const estaca = 1 - suave(0.2, 0.2 + Math.max(0.05, T.passo), d)
          if (estaca > 0) for (let e = 0; e < 3; e += 1) cor[c + e] = mistura(cor[c + e], TABUA[e] * (0.98 - d * 1.6), estaca)
        }
      }
    })
  }

  // -------------------------------------------------------------- torres

  function pintarMarcos(T) {
    for (const m of perto.marcos.perto(T.caixa)) {
      if (m.tipo === 'vigia') torreRedonda(T, m)
      else if (m.tipo === 'menagem') torreQuadrada(T, m, 3.5, true)
      else if (m.tipo === 'sineira') torreQuadrada(T, m, 2.1, false)
      else doFeitio().pintarMarco(T, m)
    }
    // De longe o poste é menor que o pixel: fica só a luz dele.
    if (T.passo < 0.12) for (const l of perto.postes.perto(T.caixa)) poste(T, l)
  }

  /** O lampião de rua: a haste de ferro vista de cima, os quatro vidros e a chama no meio. A lanterna do beco é menor. */
  function poste(T, l) {
    const meia = l.tipo === 'lampiao' ? 0.24 : 0.17
    const [co, si] = [Math.cos(l.x * 7), Math.sin(l.x * 7)]
    cadaPixel(T, [l.x - 0.4, l.y - 0.4, l.x + 1, l.y + 1.3], (q, x, y) => {
      const c = q * 3
      const t = entre((x - l.x) * SX + (y - l.y) * SY, 0, 0.8)
      const sombra = 1 - suave(0.04, 0.2, comprimento(x - l.x - SX * t, y - l.y - SY * t))
      if (sombra > 0) escurecer(c, sombra * 0.3)
      const [u, v] = [(x - l.x) * co + (y - l.y) * si, (y - l.y) * co - (x - l.x) * si]
      const fora = Math.max(Math.abs(u), Math.abs(v))
      const cobre = 1 - suave(meia - T.passo * 0.5, meia + T.passo * 0.5, fora)
      if (cobre <= 0) return
      const ferro = Math.max(suave(meia - 0.075, meia - 0.045, fora), 1 - suave(0.015, 0.04, Math.min(Math.abs(Math.abs(u) - Math.abs(v)), 1)))
      const chama = 1 - suave(0, meia, comprimento(u, v))
      for (let k = 0; k < 3; k += 1) cor[c + k] = mistura(cor[c + k], mistura([226, 168, 92][k] + chama * [29, 64, 96][k], [66, 60, 62][k], ferro), cobre)
    })
  }

  function sombraDaTorre(T, m, raio, alta) {
    cadaPixel(T, [m.x - raio - 0.5, m.y - raio - 0.5, m.x + raio + SX * alta + 0.5, m.y + raio + SY * alta + 0.5], (q, x, y) => {
      const t = entre((x - m.x) * SX + (y - m.y) * SY, 0, alta)
      const d = comprimento(x - m.x - SX * t, y - m.y - SY * t)
      const f = (1 - suave(raio - 0.2, raio + 0.25, d)) * 0.42
      if (f > 0) escurecer(q * 3, f)
    })
  }

  /** A torre de vigia: base de pedra, sacada de tábua em volta e o chapéu de madeira. */
  function torreRedonda(T, m) {
    sombraDaTorre(T, m, 1.7, 4.2)
    cadaPixel(T, [m.x - 2.3, m.y - 2.3, m.x + 2.3, m.y + 2.3], (q, x, y) => {
      const [dx, dy] = [x - m.x, y - m.y]
      const d = comprimento(dx, dy)
      const a = Math.atan2(dy, dx)
      const cobre = 1 - suave(2 - T.passo * 0.6, 2 + T.passo * 0.6, d)
      if (cobre <= 0) return
      const c = q * 3
      const lados = 9
      const fatia = Math.floor((a / (Math.PI * 2)) * lados)
      const eixo = ((fatia + 0.5) / lados) * Math.PI * 2
      const plano = (d * Math.cos(a - eixo)) / Math.cos(Math.PI / lados)
      const naAgua = 1 - suave(1.42 - T.passo * 0.6, 1.42 + T.passo * 0.6, plano)
      const sol = -(Math.cos(eixo) * SX + Math.sin(eixo) * SY)
      const fiada = plano / 0.26
      const telha = (1 + sol * 0.34 + (sorte(177, Math.floor(fiada), Math.floor((a * plano) / 0.3)) - 0.5) * 0.18 - 0.2 * suave(0.72, 1, fiada - Math.floor(fiada)) * entre(1.4 - T.passo * 8, 0, 1)) * (1 + 0.25 * (1 - suave(0, 0.2, d)))
      const tabua = Math.floor((a * 1.8) / 0.34)
      const sacada = (0.96 + (sorte(178, tabua) - 0.5) * 0.24) * (1 - 0.4 * suave(1.78, 1.95, d)) * (1 - 0.45 * (1 - suave(1.4, 1.75, d + (dx * SX + dy * SY < 0 ? 0.35 : 0))))
      for (let k = 0; k < 3; k += 1) cor[c + k] = mistura(cor[c + k], mistura(TABUA[k] * sacada, [104, 88, 76][k] * telha, naAgua), cobre)
    })
  }

  /** A torre de menagem (com ameias) e o campanário (só o telhado em pirâmide). */
  function torreQuadrada(T, m, meia, ameias) {
    sombraDaTorre(T, m, meia, ameias ? 5.6 : 5)
    const giro = m.giro || 0
    const [co, si] = [Math.cos(giro), Math.sin(giro)]
    const topo = meia * (ameias ? 0.66 : 0.84)
    cadaPixel(T, [m.x - meia * 1.5, m.y - meia * 1.5, m.x + meia * 1.5, m.y + meia * 1.5], (q, x, y) => {
      const [u, v] = [(x - m.x) * co + (y - m.y) * si, (y - m.y) * co - (x - m.x) * si]
      const [au, av] = [Math.abs(u), Math.abs(v)]
      const fora = Math.max(au, av)
      const cobre = 1 - suave(meia - T.passo * 0.6, meia + T.passo * 0.6, fora)
      if (cobre <= 0) return
      const c = q * 3
      const [nu, nv] = au > av ? [Math.sign(u), 0] : [0, Math.sign(v)]
      const sol = -((nu * co - nv * si) * SX + (nu * si + nv * co) * SY)
      const corre = (au > av ? v : u) / 0.92
      const dentro = meia - fora
      let luz = 1 + ruido(x * 5, y * 5) * 0.13
      if (ameias && dentro < 0.5) {
        const f = corre - Math.floor(corre)
        luz *= mistura(0.66, 1.14 + sol * 0.12, suave(0.24, 0.24 + T.passo, f) * (1 - suave(0.92 - T.passo, 0.92, f)))
      } else luz *= 0.92 - (sol > 0 ? 0.3 * (1 - suave(0.45, 1, dentro)) : 0)
      const naTelha = 1 - suave(topo - T.passo * 0.6, topo + T.passo * 0.6, fora)
      const fiada = fora / 0.28
      const telha = (1 + sol * 0.36 + (sorte(179, Math.floor(fiada), Math.floor(corre * 2.6)) - 0.5) * 0.15 - 0.2 * suave(0.72, 1, fiada - Math.floor(fiada)) * entre(1.4 - T.passo * 8, 0, 1)) * (1 - 0.16 * (1 - suave(0, 0.12 + T.passo, Math.abs(au - av))))
      for (let k = 0; k < 3; k += 1) cor[c + k] = mistura(cor[c + k], mistura(PEDRA[k] * luz, [86, 97, 108][k] * telha, naTelha), cobre)
    })
  }

  // -------------------------------------------------------------- a sombra do penhasco

  /**
   * Quanto da luz o penhasco tira de cada ponto. Anda contra o sol, em malha grossa: há chão mais alto que o raio? A
   * segunda conta é para quem está no telhado.
   */
  function sombrear(T) {
    const naCaverna = campo.feitio === 'caverna'
    const estica = naCaverna ? 0 : deMuitoLonge(T.passo)
    const deitada = DEITADA * (1 + ESTICA * estica)
    const longe = naCaverna ? SOMBRA_NA_CAVERNA : SOMBRA_MAIS_LONGA * (1 + ESTICA * estica)
    const macia = 0.9 + 2.6 * estica
    const forca = FORCA * (naCaverna ? 1 : 1 - 0.3 * deLonge(T.passo) + 0.4 * estica)
    const telhado = ALTURA_DO_TELHADO * (1 - estica)
    const passo = Math.max(0.5, T.passo * 4)
    const n = Math.ceil((S * T.passo) / passo) + 3
    const [chao, alto] = [new Float32Array(n * n), new Float32Array(n * n)]
    const anda = Math.max(0.5, passo * 0.8)
    let algum = false
    for (let j = 0, q = 0; j < n; j += 1) {
      for (let i = 0; i < n; i += 1, q += 1) {
        const [x, y] = [T.x0 + (i - 0.5) * passo, T.y0 + (j - 0.5) * passo]
        const minha = alturaEm(x, y)
        let [a, b] = [0, 0]
        for (let t = anda; t < longe; t += anda) {
          const sobra = alturaEm(x - SX * t, y - SY * t) - minha - t / deitada
          if (sobra > a) a = sobra
          if (sobra - telhado > b) b = sobra - telhado
        }
        chao[q] = suave(0, macia, a)
        alto[q] = suave(0, macia, b)
        if (a > 0) algum = true
      }
    }
    if (estica) clarearAsBeiras(estica)
    if (!algum) return
    for (let j = 0, q = 0; j < S; j += 1) {
      const v = ((j + 0.5) * T.passo) / passo + 0.5
      const jv = Math.floor(v)
      const fv = v - jv
      for (let i = 0; i < S; i += 1, q += 1) {
        const u = ((i + 0.5) * T.passo) / passo + 0.5
        const iu = Math.floor(u)
        const fu = u - iu
        const lista = dono[q] >= 0 ? alto : chao
        const o = jv * n + iu
        const f = mistura(mistura(lista[o], lista[o + 1], fu), mistura(lista[o + n], lista[o + n + 1], fu), fv) * forca
        if (f > 0.004) escurecer(q * 3, f)
      }
    }
  }

  /** De cada andar, a faixa junto da beira de onde se cai: chão e telhado ficam mais claros quanto mais perto dela. */
  function clarearAsBeiras(quanto) {
    for (let j = 0, q = 0; j < S; j += 1) for (let i = 0; i < S; i += 1, q += 1) {
      const k = j * N + i
      if (P.nivel[k] > 0 && P.nivel[k] < SERRA && P.abaixo[k] !== NENHUM) escurecer(q * 3, -BEIRA_CLARA * quanto * (1 - suave(0, FUNDO_DA_BEIRA, P.desce[k])))
    }
  }

  /** A altura do chão com a face do penhasco descendo de cima para baixo. */
  function alturaEm(x, y) {
    lerAndar(campo, x, y)
    const base = campo.alturas[aqui.nivel]
    if (aqui.acima === NENHUM) return base
    const queda = campo.alturas[aqui.acima] - base
    const w = larguraDaFace(queda)
    return aqui.sobe < w ? base + queda * (1 - aqui.sobe / w) ** 1.4 : base
  }
}
