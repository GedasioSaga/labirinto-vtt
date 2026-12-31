/**
 * OS TELHADOS: cada casa traz a forma, o material e a cor dela, por isso a rua pode ter telha de barro de um lado e
 * terraço branco do outro. A telha comum é a do programa; o branco, o curvo e o pátio são os das cidades aprovadas; a
 * laje de hoje é daqui. Cada telhado é pintado já no giro final: carimbo girado leva a luz para o lado errado.
 */
import { DIRECAO_DA_SOMBRA } from '@programa/lib/sombra'
import { comecarTelhado } from '@programa/texturas/telhado'
import { caixaDosPontos, cantosDoRetangulo, comprimento, distanciaAoTrecho, entre, mistura, ruido, sorte } from '../../../cidades/fonte/contas.js'
import { cascoConvexo, distanciaAoConvexo } from '../../../cidades/fonte/contornos.js'
import { LADO_DO_AZULEJO as S, PX } from '../../../cidades/fonte/cena.js'
import { cadaPixel, suave } from '../../../cidades/fonte/pincel.js'
import { metadeDaImagem } from '../../../cidades/fonte/reduzir.js'
import { contornoDaSombra as contornoBranco, corDeLonge, pintarTelhadoBranco } from '../../../cidades/fonte/branca/pintorBranco.js'
import { pintarTelhadoDoImperio } from '../../../cidades/fonte/imperio/telhados.js'
import { TOPOS } from '../../../cidades/fonte/hoje/topos.js'

const [SX, SY] = [DIRECAO_DA_SOMBRA.x, DIRECAO_DA_SOMBRA.y]
/** O beiral que o programa põe em volta do telhado, em px do mapa: o contorno entra encolhido para ele caber no lote. */
const BEIRAL = 8
const GUARDA_DE_TELHADOS = 64 * 1024 * 1024
const PEDRA = [168, 162, 150]
const BRANCOS = { cubo: 'reto', cupula: 'cupula', cone: 'cone', abobada: 'abobada' }
/** O número que o telhado do império lê: 1 = duas águas, 2 = meia, 0 = quatro. */
const AGUAS = { quatro: 0, duas: 1, meia: 2, curvo: 1, terraco: 0, patio: 0 }

export const corDoTexto = (cor) => [1, 3, 5].map((i) => parseInt(cor.slice(i, i + 2), 16))

export function criarPintorDeTelhados({ cor, plantas, escurecer, desenharPeca }) {
  const prontos = new Map()
  const coresDeLonge = new Map()
  const dono = new Int16Array(S * S)
  let bytes = 0

  return { pintar, pintarDeLonge, contornoDaSombra }

  /** A veste do telhado branco, como o pintor dele espera. */
  function comVeste(t) {
    if (!t.veste) t.veste = { forma: BRANCOS[t.forma], alto: t.altura, h: t.h, terraco: t.forma === 'cubo' && t.h % 10 < 4, faixa: t.h % 7 < 3 }
    return t
  }
  function estiloDe(t) {
    return { parede: t.parede || [237, 232, 221], tinta: corDoTexto(t.cor) }
  }
  function contornoDaSombra(t) {
    return BRANCOS[t.forma] ? contornoBranco(comVeste(t)) : t.cantos
  }

  /** O telhado pronto num nível: `{ L, A, x, y, px }`, com x e y em pixels do nível e a cor já vezes a opacidade. */
  function noNivel(t, nivel) {
    const chave = `${t.cantos}|${t.forma}|${t.material}|${t.cor}|${t.atraves}|${t.h}|${t.parede || ''}|${t.andares}|${nivel}`
    const guardado = prontos.get(chave)
    if (guardado) {
      prontos.delete(chave)
      prontos.set(chave, guardado)
      return guardado
    }
    // De longe parte de uma pintura menor, sem passar pelos níveis de perto que ninguém pediu.
    const img = nivel <= 2 ? pintarNoNivel(t, nivel) : metadeDaImagem(noNivel(t, nivel - 1))
    prontos.set(chave, img)
    bytes += img.px.length * 4
    while (bytes > GUARDA_DE_TELHADOS) {
      const [velha, saindo] = prontos.entries().next().value
      prontos.delete(velha)
      bytes -= saindo.px.length * 4
    }
    return img
  }

  function pintarNoNivel(t, nivel) {
    if (BRANCOS[t.forma]) return pintarTelhadoBranco(comVeste(t), nivel, estiloDe(t))
    if (t.forma === 'laje') return pintarLaje(t, nivel)
    if (t.forma === 'curvo' || t.forma === 'terraco' || t.forma === 'patio') return pintarTelhadoDoImperio({ cantos: t.cantos, telha: t.forma === 'curvo' ? 'curva' : t.forma === 'terraco' ? 'terraco' : t.material, cor: t.cor, pintura: AGUAS[t.forma], patio: t.forma === 'patio' }, nivel)
    return pintarTelha(t, nivel)
  }

  /**
   * Quatro águas é o telhado do programa. As outras duas saem dele: esticado meia largura para cada ponta da cumeeira e
   * cortado no tamanho certo, sobram só as duas águas; um quarto, a meia-tacaniça.
   */
  function pintarTelha(t, nivel) {
    const u = 2 ** nivel
    const aguas = AGUAS[t.forma]
    const { atraves } = t
    const P = t.cantos.map(([x, y]) => [x * PX, y * PX])
    const [A, B, C, D] = P
    const w = comprimento(B[0] - A[0], B[1] - A[1])
    const d = comprimento(D[0] - A[0], D[1] - A[1])
    const [ux, uy, vx, vy] = [(B[0] - A[0]) / w, (B[1] - A[1]) / w, (D[0] - A[0]) / d, (D[1] - A[1]) / d]
    const estica = (aguas === 1 ? 0.5 : aguas === 2 ? 0.27 : 0) * (atraves ? w : d)
    const [eu, ev] = atraves ? [0, estica] : [estica, 0]
    const encolhe = Math.min(BEIRAL - 2, w / 4, d / 4)
    const canto = (p, su, sv) => ({ x: p[0] + ux * su * (eu - encolhe) + vx * sv * (ev - encolhe), y: p[1] + uy * su * (eu - encolhe) + vy * sv * (ev - encolhe) })
    const poligono = [canto(A, -1, -1), canto(B, 1, -1), canto(C, 1, 1), canto(D, -1, 1)]
    const comeco = comecarTelhado(poligono, t.material, t.cor, 1 / u).imagem
    // A imagem cai na grade de pixels do nível: anda menos de um pixel da tela.
    const [ax, ay] = [Math.round(comeco.origemX / u) * u - comeco.origemX, Math.round(comeco.origemY / u) * u - comeco.origemY]
    const pintura = comecarTelhado(poligono.map((p) => ({ x: p.x + ax, y: p.y + ay })), t.material, t.cor, 1 / u)
    pintura.pintarLinhas(Number.POSITIVE_INFINITY)
    const { largura, altura, origemX, origemY, pixels } = pintura.imagem
    const px = new Float32Array(largura * altura * 4)
    for (let j = 0; j < altura; j += 1) {
      const y = origemY + (j + 0.5) * u - ay
      for (let i = 0; i < largura; i += 1) {
        const o = (j * largura + i) * 4
        if (!pixels[o + 3]) continue
        const x = origemX + (i + 0.5) * u - ax
        const pu = (x - A[0]) * ux + (y - A[1]) * uy
        const pv = (x - A[0]) * vx + (y - A[1]) * vy
        const a = (pixels[o + 3] / 255) * entre((Math.min(pu, w - pu, pv, d - pv) + 1.5) / u + 0.5, 0, 1)
        if (a <= 0) continue
        // A ponta da empena leva a tábua escura que arremata a telha cortada.
        const ponta = atraves ? Math.min(pv, d - pv) : Math.min(pu, w - pu)
        const luz = aguas ? 1 - 0.3 * (1 - suave(0.5, 3.4, ponta)) : 1
        for (let k = 0; k < 3; k += 1) px[o + k] = pixels[o + k] * luz * a
        px[o + 3] = a
      }
    }
    return { L: largura, A: altura, x: Math.round(origemX / u), y: Math.round(origemY / u), px }
  }

  /** A laje de hoje: platibanda em volta, casa de máquinas, caixa de ar, caixa-d'água, placa solar ou jardim. */
  function pintarLaje(t, nivel) {
    const passo = 2 ** nivel / PX
    const [A, B, C, D] = t.cantos
    const [w, d] = [comprimento(B[0] - A[0], B[1] - A[1]), comprimento(D[0] - A[0], D[1] - A[1])]
    const [cx, cy] = [(A[0] + C[0]) / 2, (A[1] + C[1]) / 2]
    const [co, si] = [(B[0] - A[0]) / w, (B[1] - A[1]) / w]
    const tom = corDoTexto(t.cor)
    const jeito = t.h
    const pecas = daLaje(w, d, t)
    const caixa = caixaDosPontos(t.cantos, 0.05).map((v) => v / passo)
    const [ox, oy] = [Math.floor(caixa[0]), Math.floor(caixa[1])]
    const [L, H] = [Math.ceil(caixa[2]) - ox, Math.ceil(caixa[3]) - oy]
    const px = new Float32Array(L * H * 4)
    const P = new Float32Array(4)
    // O sol no lado de dentro do prédio: o desenho gira, a luz não.
    const [su, sv] = [SX * co + SY * si, SY * co - SX * si]
    for (let j = 0; j < H; j += 1) {
      for (let i = 0; i < L; i += 1) {
        const [x, y] = [(ox + i + 0.5) * passo, (oy + j + 0.5) * passo]
        const [u, v] = [(x - cx) * co + (y - cy) * si, (y - cy) * co - (x - cx) * si]
        const beira = Math.min(w / 2 - Math.abs(u), d / 2 - Math.abs(v))
        const a = entre(beira / passo + 0.5, 0, 1)
        if (a <= 0) continue
        TOPOS.laje(P, { tom, jeito, w, d }, u, v, beira, x, y, passo)
        let luz = 1
        if (beira < 0.42) {
          // A platibanda pega sol por fora e faz sombra por dentro.
          const lado = w / 2 - Math.abs(u) < d / 2 - Math.abs(v) ? Math.sign(u) * su : Math.sign(v) * sv
          for (let k = 0; k < 3; k += 1) P[k] = mistura(P[k], 236, 0.34)
          luz = 1.04 - lado * 0.16
        } else {
          const sombra = Math.min(w / 2 - 0.42 + (u - su * 0.7) * Math.sign(su || 1), d / 2 - 0.42 + (v - sv * 0.7) * Math.sign(sv || 1))
          luz *= 1 - 0.26 * (1 - suave(0, 0.18, sombra))
        }
        for (const p of pecas) {
          const [pu, pv] = [u - p.u, v - p.v]
          const naSombra = Math.min(p.w / 2 - Math.abs(pu - su * p.alto), p.d / 2 - Math.abs(pv - sv * p.alto))
          if (naSombra > -0.1) luz *= 1 - 0.3 * suave(-0.1, 0.12, naSombra)
          const dentro = p.redonda ? p.w / 2 - Math.hypot(pu, pv) : Math.min(p.w / 2 - Math.abs(pu), p.d / 2 - Math.abs(pv))
          if (dentro <= 0) continue
          TOPOS[p.topo](P, p, pu, pv, dentro, x, y, passo)
          luz = 1 + 0.12 * (1 - suave(0, 0.2, dentro)) * (pu * su + pv * sv > 0 ? -1.6 : 1)
        }
        const o = (j * L + i) * 4
        for (let k = 0; k < 3; k += 1) px[o + k] = entre(P[k] * luz, 0, 250) * a
        px[o + 3] = a
      }
    }
    return { L, A: H, x: ox, y: oy, px }
  }

  function daLaje(w, d, t) {
    const q = (k) => sorte(t.h, 91, k)
    const [mw, md] = [w / 2 - 0.9, d / 2 - 0.9]
    const o = []
    const por = (topo, largura, fundo, alto, tom, extra, k) => {
      if (largura > mw * 1.7 || fundo > md * 1.7) return
      for (let vez = 0; vez < 6; vez += 1) {
        const [u, v] = [(q(k + vez * 7) - 0.5) * 2 * (mw - largura / 2), (q(k + vez * 7 + 1) - 0.5) * 2 * (md - fundo / 2)]
        if (o.some((p) => Math.abs(p.u - u) < (p.w + largura) / 2 + 0.3 && Math.abs(p.v - v) < (p.d + fundo) / 2 + 0.3)) continue
        o.push({ topo, u, v, w: largura, d: fundo, alto, tom, jeito: Math.floor(q(k + 3) * 999), ...extra })
        return
      }
    }
    if (t.andares >= 7 && Math.min(w, d) > 8 && q(1) < 0.4) por('heliponto', Math.min(w, d) * 0.62, Math.min(w, d) * 0.62, 0.1, [128, 132, 134], { f: 1, redonda: true }, 10)
    else if (q(2) < 0.35) por('jardim', w * 0.44, d * 0.4, 0.1, [122, 146, 88], {}, 20)
    else if (q(2) < 0.7) por('solar', Math.min(4, w * 0.44), Math.min(2.4, d * 0.34), 0.2, [52, 70, 98], {}, 30)
    por('laje', 2.3, 1.8, 0.6, [198, 192, 180], {}, 40)
    por('ar', 1.1, 1.1, 0.3, [180, 180, 174], {}, 50)
    if (q(4) < 0.7) por('tanque', 1.5, 1.5, 0.5, [150, 168, 182], { redonda: true }, 60)
    if (w * d > 60) por('ar', 1.1, 1.1, 0.3, [180, 180, 174], {}, 70)
    return o
  }

  // -------------------------------------------------------------- de longe

  /** A cor média de cada metade de um telhado deste tom virado para este lado: a luz é a da pintura de verdade. */
  function coresDoTelhado(t) {
    const [A, B] = t.cantos
    const giro = Math.round((Math.atan2(B[1] - A[1], B[0] - A[0]) / Math.PI) * 8) & 15
    const chave = `${t.forma}|${t.material}|${t.cor}|${giro}|${t.atraves}`
    let cores = coresDeLonge.get(chave)
    if (cores) return cores
    const a = (giro / 8) * Math.PI
    const [co, si] = [Math.cos(a), Math.sin(a)]
    const img = pintarNoNivel({ ...t, cantos: cantosDoRetangulo(20, 20, a, 6, 6), veste: undefined, atraves: t.atraves }, 3)
    cores = [[0, 0, 0, 0], [0, 0, 0, 0]]
    const passo = 8 / PX
    for (let j = 0; j < img.A; j += 1) {
      for (let i = 0; i < img.L; i += 1) {
        const [x, y] = [(img.x + i + 0.5) * passo - 20, (img.y + j + 0.5) * passo - 20]
        const soma = cores[(t.atraves ? x * co + y * si : y * co - x * si) < 0 ? 0 : 1]
        for (let k = 0; k < 4; k += 1) soma[k] += img.px[(j * img.L + i) * 4 + k]
      }
    }
    for (const soma of cores) for (let k = 0; k < 3; k += 1) soma[k] /= soma[3] || 1
    coresDeLonge.set(chave, cores)
    return cores
  }

  /** A cidade inteira na tela: cada telhado são duas manchas de cor e uma sombra curta. */
  function pintarDeLonge(T) {
    const lista = T.telhados.filter((t) => !t.aberta).sort((a, b) => a.altura - b.altura || a.cantos[0][0] - b.cantos[0][0])
    const cobre = (P, x, y) => entre(distanciaAoConvexo(P, x, y) / T.passo + 0.5, 0, 1)
    for (const t of lista) {
      const P = t.cantos.map(([x, y]) => [x + SX * t.altura, y + SY * t.altura])
      cadaPixel(T, caixaDosPontos(P, T.passo), (q, x, y) => {
        const f = cobre(P, x, y) * 0.4
        if (f > 0) escurecer(q * 3, f)
      })
    }
    for (const t of lista) {
      const branco = BRANCOS[t.forma] ? corDeLonge(comVeste(t), estiloDe(t)) : null
      const cores = branco ? [branco.fora, branco.fora] : coresDoTelhado(t)
      const [A, B, C, D] = t.cantos
      const [mx, my] = [(A[0] + C[0]) / 2, (A[1] + C[1]) / 2]
      const [nx, ny] = t.atraves ? [B[0] - A[0], B[1] - A[1]] : [D[0] - A[0], D[1] - A[1]]
      const l = comprimento(nx, ny) * T.passo
      const r = comprimento(C[0] - A[0], C[1] - A[1]) * 0.26
      cadaPixel(T, caixaDosPontos(t.cantos, T.passo), (q, x, y) => {
        const a = cobre(t.cantos, x, y)
        if (a <= 0) return
        const lado = entre(((x - mx) * nx + (y - my) * ny) / l + 0.5, 0, 1)
        const m = branco && branco.miolo ? 1 - suave(r - T.passo * 0.5, r + T.passo * 0.5, comprimento(x - mx, y - my)) : 0
        for (let k = 0; k < 3; k += 1) cor[q * 3 + k] = mistura(cor[q * 3 + k], mistura(mistura(cores[0][k], cores[1][k], lado) * t.claro * 0.98, m ? branco.miolo[k] : 0, m), a)
      })
    }
  }

  // -------------------------------------------------------------- de perto

  function carimbar(T, t, marca) {
    const img = noNivel(t, T.nivel)
    const ox = img.x - T.i * S
    const oy = img.y - T.j * S
    const limpo = Boolean(BRANCOS[t.forma]) || t.forma === 'laje'
    const claro = limpo ? 1 + (t.claro - 1) * 0.35 : t.claro
    const [fr, fb] = limpo ? [claro, claro] : [claro * (1 + t.quente), claro * (1 - t.quente)]
    const acalma = limpo ? 0 : 0.14
    for (let j = Math.max(0, -oy); j < Math.min(img.A, S - oy); j += 1) {
      for (let i = Math.max(0, -ox); i < Math.min(img.L, S - ox); i += 1) {
        const o = (j * img.L + i) * 4
        const a = img.px[o + 3]
        if (a <= 0) continue
        const q = (j + oy) * S + i + ox
        const x = T.x0 + (i + ox) * T.passo
        const y = T.y0 + (j + oy) * T.passo
        // Fuligem e limo em manchas largas: cada telhado envelhece no seu lugar.
        const idade = limpo ? 1 + ruido(x * 0.5 + 9, y * 0.5) * 0.07 : 1 + ruido(x * 0.55 + 9, y * 0.55) * 0.13 + ruido(x * 1.9, y * 1.9 + 7) * 0.1
        const c = q * 3
        // Um pouco de cinza em todos: 300 telhas na cor cheia gritam juntas.
        const cinza = (img.px[o] * 0.3 + img.px[o + 1] * 0.59 + img.px[o + 2] * 0.11) * acalma
        cor[c] = cor[c] * (1 - a) + (img.px[o] * (1 - acalma) + cinza) * fr * idade
        cor[c + 1] = cor[c + 1] * (1 - a) + (img.px[o + 1] * (1 - acalma) + cinza) * claro * idade
        cor[c + 2] = cor[c + 2] * (1 - a) + (img.px[o + 2] * (1 - acalma) + cinza) * fb * idade
        if (a > 0.5) dono[q] = marca
      }
    }
  }

  /** O que a casa mais alta escurece no telhado do vizinho: é o que tira a cara de carimbo da fila. */
  function sombrearVizinho(T, t, lista) {
    const alcance = entre(t.altura * 0.42, 0.3, 2.4)
    const contorno = contornoDaSombra(t)
    const varrido = cascoConvexo([...contorno, ...contorno.map(([x, y]) => [x + SX * alcance, y + SY * alcance])])
    cadaPixel(T, caixaDosPontos(varrido, 0.2), (q, x, y) => {
      const baixo = dono[q]
      if (baixo < 0 || t.altura - lista[baixo].altura < 0.06) return
      const f = suave(-0.1, 0.1, distanciaAoConvexo(varrido, x, y)) * 0.38
      if (f > 0) escurecer(q * 3, f)
    })
  }

  function pintar(T) {
    dono.fill(-1)
    const lista = [...T.telhados].sort((a, b) => a.altura - b.altura || a.cantos[0][0] - b.cantos[0][0] || a.cantos[0][1] - b.cantos[0][1])
    lista.forEach((t, ordem) => {
      if (t.aberta) {
        pintarCasaAberta(T, t)
        return
      }
      sombrearVizinho(T, t, lista)
      carimbar(T, t, ordem)
      if (t.chamine) pintarChamine(T, t)
      for (const m of mansardas(t)) {
        const casco = cascoConvexo([...m.cantos, ...m.cantos.map(([x, y]) => [x + SX * 0.3, y + SY * 0.3])])
        cadaPixel(T, caixaDosPontos(casco, 0.1), (q, x, y) => {
          const f = suave(-0.08, 0.08, distanciaAoConvexo(casco, x, y)) * 0.36
          if (f > 0) escurecer(q * 3, f)
        })
        carimbar(T, { ...t, ...m, claro: t.claro * 1.03 }, ordem)
      }
    })
  }

  /** Chaminé de pedra junto da cumeeira. */
  function pintarChamine(T, t) {
    const [A, B, , D] = t.cantos
    const h = (t.h % 1000) / 1000
    const longe = (h < 0.5 ? 0.26 : 0.74) + (h - 0.5) * 0.1
    const desce = h * 7 - Math.floor(h * 7) < 0.5 ? 0.36 : 0.64
    const [u, v] = t.atraves ? [desce, longe] : [longe, desce]
    const x = A[0] + (B[0] - A[0]) * u + (D[0] - A[0]) * v
    const y = A[1] + (B[1] - A[1]) * u + (D[1] - A[1]) * v
    const giro = Math.atan2(B[1] - A[1], B[0] - A[0])
    const [co, si] = [Math.cos(giro), Math.sin(giro)]
    cadaPixel(T, [x - 0.7, y - 0.7, x + 1.1, y + 1.3], (q, px, py) => {
      const no = (dx, dy) => Math.max(Math.abs(dx * co + dy * si), Math.abs(dy * co - dx * si))
      const c = q * 3
      const d = no(px - x, py - y)
      const daSombra = Math.min(no(px - x - SX * 0.25, py - y - SY * 0.25), no(px - x - SX * 0.5, py - y - SY * 0.5))
      if (d > 0.3) {
        const f = (1 - suave(0.22, 0.36, daSombra)) * 0.36
        if (f > 0) escurecer(c, f)
      }
      const cobre = 1 - suave(0.32 - T.passo * 0.6, 0.32 + T.passo * 0.6, d)
      if (cobre <= 0) return
      const boca = 1 - suave(0.13, 0.13 + Math.max(0.05, T.passo), d)
      const luz = 1.02 - ((px - x) * SX + (py - y) * SY) * 0.5
      for (let k = 0; k < 3; k += 1) cor[c + k] = mistura(cor[c + k], mistura(PEDRA[k] * luz, 52 - k * 2, boca), cobre)
    })
  }

  /** Duas aguinhas viradas para fora, no meio da descida: a casa de andar tem janela no telhado. */
  function mansardas(t) {
    if (!t.mansarda || (t.forma !== 'duas' && t.forma !== 'meia')) return []
    const [A, B, C, D] = t.cantos
    const [cx, cy] = [(A[0] + C[0]) / 2, (A[1] + C[1]) / 2]
    const [w, d] = [comprimento(B[0] - A[0], B[1] - A[1]), comprimento(D[0] - A[0], D[1] - A[1])]
    const giro = Math.atan2(B[1] - A[1], B[0] - A[0])
    const [comprido, descida] = t.atraves ? [d, w / 2] : [w, d / 2]
    const quantas = comprido > 7 ? 2 : 1
    const fundo = Math.min(1.9, descida * 0.72)
    return (t.h % 10 < 4 ? [1, -1] : [1]).flatMap((lado) => Array.from({ length: quantas }, (_, k) => {
      const u = ((k + 0.5) / quantas - 0.5) * comprido * 0.8
      const v = lado * descida * 0.52
      const [px, py] = t.atraves ? [v, u] : [u, v]
      const [x, y] = [cx + px * Math.cos(giro) - py * Math.sin(giro), cy + px * Math.sin(giro) + py * Math.cos(giro)]
      return { cantos: t.atraves ? cantosDoRetangulo(x, y, giro, fundo, 1.35) : cantosDoRetangulo(x, y, giro, 1.35, fundo), forma: 'duas', atraves: !t.atraves }
    }))
  }

  /** A casa sem telhado: tábua ou laje no chão, paredes, portas e os poucos móveis. */
  function pintarCasaAberta(T, t) {
    const planta = plantas[t.planta]
    const [A, B, , D] = t.cantos
    const [ux, uy, vx, vy] = [(B[0] - A[0]) / planta.w, (B[1] - A[1]) / planta.w, (D[0] - A[0]) / planta.d, (D[1] - A[1]) / planta.d]
    const uso = new Array(planta.w * planta.d).fill('')
    for (const c of planta.comodos) for (const i of c.casas) uso[i] = c.uso
    const meia = planta.w % 2 ? 0 : 0.5
    const porta = [planta.w / 2 - 0.5 + meia, planta.w / 2 + 0.5 + meia]
    const longeDosRiscos = (riscos, u, v) => riscos.reduce((m, [a, b, c, d]) => Math.min(m, distanciaAoTrecho(u, v, a, b, c, d)), 9)
    cadaPixel(T, caixaDosPontos(t.cantos, 1.2), (q, x, y) => {
      const u = (x - A[0]) * ux + (y - A[1]) * uy
      const v = (x - A[0]) * vx + (y - A[1]) * vy
      const fora = Math.max(-u, u - planta.w, -v, v - planta.d)
      const c = q * 3
      if (fora > 0.05) {
        const f = (1 - suave(0.05, 0.7, fora)) * 0.3
        if (f > 0) escurecer(c, f)
        return
      }
      const aqui = uso[entre(Math.floor(v), 0, planta.d - 1) * planta.w + entre(Math.floor(u), 0, planta.w - 1)]
      const laje = /cozinha|despensa|quintal/.test(aqui)
      const tabua = Math.floor(u / 0.42)
      const pedra = [Math.floor(u / 0.8 + (Math.floor(v / 0.6) % 2) * 0.5), Math.floor(v / 0.6)]
      const tom = laje ? 0.92 + sorte(8, pedra[0], pedra[1]) * 0.16 : 0.88 + sorte(6, tabua, Math.floor(v / 2.3 + sorte(7, tabua))) * 0.2
      const junta = laje ? Math.min(...[u / 0.8 + (pedra[1] % 2) * 0.5, v / 0.6].map((k) => Math.min(k - Math.floor(k), 1 - (k - Math.floor(k))))) : Math.min(u / 0.42 - tabua, 1 - (u / 0.42 - tabua))
      const luz = tom * (1 - 0.22 * (1 - suave(0, 0.1 + T.passo, junta))) + ruido(u * 9, v * (laje ? 9 : 1.6)) * 0.12
      const base = laje ? [158, 150, 136] : [150, 112, 76]
      const parede = Math.min(Math.abs(u), Math.abs(planta.w - u), Math.abs(v), v > planta.d - 0.5 && u > porta[0] && u < porta[1] ? 9 : Math.abs(planta.d - v)) - 0.24
      const daParede = Math.min(parede, longeDosRiscos(planta.paredes, u, v) - 0.13)
      const vao = longeDosRiscos(planta.portas, u, v) - 0.08
      const naSombra = Math.min(Math.abs(u - SX * 0.5), Math.abs(v - SY * 0.5), longeDosRiscos(planta.paredes, u - 0.24, v - 0.38)) - 0.2
      const escuro = (1 - suave(0, 0.35, naSombra)) * 0.32
      const f = 1 - suave(-T.passo * 0.6, T.passo * 0.6, daParede)
      const g = (1 - suave(-T.passo * 0.6, T.passo * 0.6, vao)) * (1 - f)
      for (let k = 0; k < 3; k += 1) cor[c + k] = mistura(mistura(base[k] * luz * (1 - escuro * 0.6), [112, 74, 44][k], g), [86, 76, 66][k] * (1 + ruido(u * 4, v * 4) * 0.2), f)
    })
    const giro = Math.atan2(uy, ux)
    for (const [nome, u, v] of planta.moveis) desenharPeca(T, nome, A[0] + ux * u + vx * v, A[1] + uy * u + vy * v, giro, 0.92)
  }
}
