/**
 * O CHÃO das cidades de hoje: a base de cada bairro, a água, o parque, a rua com calçada e meio-fio, os riscos no asfalto e
 * os pisos de cada lote. Escreve na mesma folha de cor do pintor da cidade; quem tem altura vem depois.
 */
import { caixaDosPontos, comprimento, distanciaAoTrecho, entre, mistura, ruido, sorte } from '../contas.js'
import { LADO_DO_AZULEJO as S } from '../cena.js'
import { cadaPixel, suave } from '../pincel.js'
import { CHAOS_DE_HOJE } from './cenaDeHoje.js'
import { aneisDoMar, noMar } from './mar.js'
import { PISOS, risco, riscos } from './topos.js'
import { CLASSES } from './vias.js'

const LONGE = 9
/** Raio da esquina redonda, em quadrados. */
const ESQUINA = 2.2
const TINTA = [226, 219, 200]
/** Cada cerca: meia largura e cor. */
const CERCAS = { muro: [0.13, 190, 182, 166], madeira: [0.09, 158, 128, 96], tela: [0.06, 132, 134, 130], sebe: [0.3, 92, 122, 72] }
/** O que a areia de ferro faz com o que era verde e com o lago: [quintal], [sebe e canteiro], [água rasa], [água funda]. */
const NO_FERRO = { quintal: [84, 76, 78], sebe: [92, 62, 56], rasa: [142, 78, 46], funda: [92, 46, 33] }
const QUINTAL_NO_DESERTO = [212, 178, 132]

/** A água rasa e a funda. */
const AGUA_DAQUI = [[116, 156, 156], [70, 114, 128]]
const RASO = [150, 196, 184]
/** Mais longe que isto da areia, o mar é todo fundo e a terra é toda seca. */
const PERTO_DA_PRAIA = 36

/** Distância com sinal (dentro = negativa) até a beira de um contorno qualquer. */
export function longeDoContorno(p, x, y) {
  let [menor, dentro] = [Infinity, false]
  for (let i = 0, j = p.length - 1; i < p.length; j = i, i += 1) {
    const [a, b] = [p[i], p[j]]
    const d = distanciaAoTrecho(x, y, a[0], a[1], b[0], b[1])
    if (d < menor) menor = d
    if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) dentro = !dentro
  }
  return dentro ? -menor : menor
}

export function criarChaoDeHoje({ cor, pedaco, emitir }) {
  const daCalcada = new Float32Array(S * S)
  const daPista = new Float32Array(S * S)
  const desta = new Float32Array(S * S)
  const doLago = new Uint8Array(S * S)
  const P = [0, 0, 0, 1]
  /** 'deserto', 'ferro' ou nada. */
  let terreno = null
  const misturar = (q, a) => {
    if (a <= 0) return
    const c = q * 3
    cor[c] += (P[0] - cor[c]) * a
    cor[c + 1] += (P[1] - cor[c + 1]) * a
    cor[c + 2] += (P[2] - cor[c + 2]) * a
  }
  const tingir = (q, r, g, b, a) => {
    const c = q * 3
    cor[c] += (r - cor[c]) * a
    cor[c + 1] += (g - cor[c + 1]) * a
    cor[c + 2] += (b - cor[c + 2]) * a
  }
  return { trocarTerreno: (qual) => { terreno = qual }, pintarBase, pintarAguas, pintarTrilhas, pintarRuas, pintarRiscos, pintarPiso, pintarCerca }

  /** A base: grama do programa no verde, e o piso do bairro onde ele é pavimentado. A fronteira treme um pouco. `regado(x, y)`: no deserto a areia já está pintada, e a grama só pega onde há água. */
  function pintarBase(T, { L, A, m }, regado = null) {
    const grama = pedaco('grama', T.nivel, T.i, T.j)
    const terra = pedaco('terra-batida', T.nivel, T.i, T.j)
    const treme = T.passo < 0.5
    for (let py = 0, q = 0; py < S; py += 1) {
      const y = T.y0 + (py + 0.5) * T.passo
      for (let px = 0; px < S; px += 1, q += 1) {
        const x = T.x0 + (px + 0.5) * T.passo
        const largo = ruido(x * 0.19, y * 0.19)
        const sx = treme ? x + ruido(x * 1.3, y * 1.3) * 0.9 : x
        const sy = treme ? y + ruido(x * 1.3 + 50, y * 1.3) * 0.9 : y
        const codigo = sx >= 0 && sy >= 0 && sx < L && sy < A ? m[Math.floor(sy) * L + Math.floor(sx)] : 0
        const qual = CHAOS_DE_HOJE[codigo & 15]
        const o = q * 4
        const pega = !regado ? 1 : qual === 'mato' ? 0 : qual === 'gramado' ? regado(x, y) : 1
        if (pega <= 0) continue
        if (qual === 'mato' || qual === 'gramado') {
          const [r, g, b] = [grama[o], grama[o + 1], grama[o + 2]]
          const cinza = r * 0.3 + g * 0.59 + b * 0.11
          const luz = (qual === 'gramado' ? 0.93 : 0.88) + largo * 0.14
          // O gramado cortado tem as listras largas da máquina.
          const listra = qual === 'gramado' && T.passo < 0.3 ? 1 + 0.013 * Math.sign(Math.sin((x + y * 0.35) * 1.7)) : 1
          tingir(q, (mistura(r, cinza, 0.42) + 11) * luz * listra, mistura(g, cinza, 0.4) * luz * listra, mistura(b, cinza, 0.38) * luz * 0.9 * listra, pega)
        } else if (qual === 'terra') {
          const pisada = 0.93 + largo * 0.2
          cor[q * 3] = mistura(terra[o], 132, 0.36) * pisada
          cor[q * 3 + 1] = mistura(terra[o + 1], 122, 0.36) * pisada
          cor[q * 3 + 2] = mistura(terra[o + 2], 112, 0.36) * pisada
        } else {
          PISOS[qual](P, { w: 999, d: 999 }, x, y, 99, x, y, T.passo)
          // Mato nas juntas do pátio da fábrica; na calçada do centro, não.
          const folha = qual === 'concreto' && !terreno ? entre(largo * 1.6 - 0.3, 0, 0.3) : 0
          for (let k = 0; k < 3; k += 1) cor[q * 3 + k] = mistura(P[k] * (0.95 + largo * 0.1), grama[o + k], folha)
        }
      }
    }
  }

  /** Rio de cidade: cais de concreto dos dois lados e água funda no meio; lago de parque: margem macia. */
  function pintarAguas(T, aguas, segsDaRua) {
    if (!aguas.length) return
    desta.fill(LONGE)
    const mar = aguas.find((a) => a.mar)
    const [aoLargo, praia] = mar ? [6.5, 3.4] : [2.4, 0]
    // O rio que sai no mar já está na mancha dele: pintado de novo, a foz ganharia uma emenda.
    for (const a of aguas) if (!a.noMar) cadaPixel(T, a.mar ? caixaDosPontos(aneisDoMar(a).flat(), aoLargo) : a.lago ? caixaDosPontos(a.p, 2.4) : caixaDosPontos([a.a, a.b], a.r + 2.6), (q, x, y) => {
      const d = a.mar ? longeDoMar(T, a, x, y) + ruido(x * 0.16, y * 0.16) * 1.3 + ruido(x * 0.6, y * 0.6) * 0.5 : a.lago ? longeDoContorno(a.p, x, y) + ruido(x * 0.5, y * 0.5) * 0.7 + 0.001 : distanciaAoTrecho(x, y, a.a[0], a.a[1], a.b[0], a.b[1]) - a.r
      if (d >= desta[q]) return
      desta[q] = d
      // Ponto a ponto: decidido por azulejo, o lago perto do rio mudava de margem na emenda.
      doLago[q] = a.mar ? 2 : a.lago ? 1 : 0
    })
    for (let q = 0; q < S * S; q += 1) {
      const d = desta[q]
      const lago = doLago[q] > 0
      const doMar = doLago[q] === 2
      if (d > (doMar ? aoLargo : 2.4)) continue
      const x = T.x0 + ((q % S) + 0.5) * T.passo
      const y = T.y0 + (Math.floor(q / S) + 0.5) * T.passo
      if (lago) {
        if (d > 0 && doMar) {
          const grao = 1 + ruido(x * 3, y * 3) * 0.05
          // Perto da água a areia fica molhada.
          const seca = suave(0.1, 1.3, d)
          tingir(q, mistura(168, 222, seca) * grao, mistura(148, 204, seca) * grao, mistura(112, 158, seca) * grao, 1 - suave(praia, aoLargo - 1, d))
          continue
        }
        if (d > 0) {
          tingir(q, 198, 184, 148, 0.8 * (1 - suave(0.1, 0.9, d + ruido(x * 2, y * 2) * 0.4)))
          continue
        }
      } else if (d > 0) {
        if (d > 1.5) continue
        PISOS.laje(P, { w: 9, d: 9 }, x, y, 9, x, y, T.passo)
        misturar(q, entre((1.5 - d) / T.passo + 0.5, 0, 1))
        if (d < 0.3) tingir(q, 212, 204, 188, 0.85)
        continue
      }
      const fundo = suave(0, doMar ? 34 : lago ? 3.2 : 5, -d)
      const onda = ruido(x * 0.8, y * 1.9) + ruido(x * 2.2 + 7, y * 4.4) * 0.6
      const deFerrugem = lago && terreno === 'ferro'
      const luz = 1 + onda * (deFerrugem ? 0.05 : 0.12)
      const [deCima, deBaixo] = deFerrugem ? [NO_FERRO.rasa, NO_FERRO.funda] : AGUA_DAQUI
      for (let k = 0; k < 3; k += 1) P[k] = mistura(deCima[k], deBaixo[k], fundo) * luz
      if (doMar) espumar(-d, x, y)
      // O brilho em riscos curtos e a sombra do cais na água.
      const brilho = (1 - suave(0, 0.05 + T.passo * 0.6, Math.abs(onda - 0.12))) * entre(1.2 - T.passo * 2, 0, 1) * (deFerrugem ? 0.1 : 0.28)
      P[0] = mistura(P[0], 206, brilho)
      P[1] = mistura(P[1], 226, brilho)
      P[2] = mistura(P[2], 222, brilho)
      const funda = 1 - 0.3 * (1 - suave(0, lago ? 0.5 : 1.1, -d))
      let sombra = 1
      // A ponte faz sombra na água.
      for (const s of segsDaRua) if (distanciaAoTrecho(x - 0.55, y - 0.85, s.a[0], s.a[1], s.b[0], s.b[1]) < s.r) sombra = 0.62
      for (let k = 0; k < 3; k += 1) P[k] *= funda * sombra
      misturar(q, entre(-d / T.passo + 0.5, 0, 1))
    }
  }

  /** O raso claro e a linha de espuma que a onda deixa na praia. */
  function espumar(d, x, y) {
    const raso = (1 - suave(0, 9, d)) * 0.5
    const espuma = (1 - suave(0.12, 0.5, Math.abs(d - 0.5 - ruido(x * 0.3, y * 0.3) * 0.5))) * 0.75
    for (let k = 0; k < 3; k += 1) P[k] = mistura(mistura(P[k], RASO[k], raso), 238, espuma)
  }

  /** O mar tem centenas de quinas: a distância só olha as que passam por este azulejo; longe de todas, basta saber o lado. */
  function longeDoMar(T, mar, x, y) {
    if (T.mar !== mar) {
      const [x0, y0, x1, y1] = [T.x0 - PERTO_DA_PRAIA, T.y0 - PERTO_DA_PRAIA, T.x0 + S * T.passo + PERTO_DA_PRAIA, T.y0 + S * T.passo + PERTO_DA_PRAIA]
      const trechos = aneisDoMar(mar).flatMap((p) => p.map((b, i) => [p[(i + p.length - 1) % p.length], b]))
      T.mar = mar
      T.noMar = noMar(mar, T.x0, T.y0)
      T.daPraia = trechos.filter(([a, b]) => Math.min(a[0], b[0]) < x1 && Math.max(a[0], b[0]) > x0 && Math.min(a[1], b[1]) < y1 && Math.max(a[1], b[1]) > y0)
    }
    // Sem praia por perto o azulejo inteiro está do mesmo lado.
    if (!T.daPraia.length) return PERTO_DA_PRAIA * (T.noMar ? -1 : 1)
    const lado = noMar(mar, x, y) ? -1 : 1
    let d = PERTO_DA_PRAIA
    for (const [a, b] of T.daPraia) d = Math.min(d, distanciaAoTrecho(x, y, a[0], a[1], b[0], b[1]))
    return d * lado
  }

  /** O caminho do parque: a pista de correr em volta do lago e os que levam a ela. */
  function pintarTrilhas(T, trilhas) {
    if (!trilhas.length) return
    desta.fill(LONGE)
    for (const [ax, ay, bx, by, r] of trilhas) cadaPixel(T, caixaDosPontos([[ax, ay], [bx, by]], r + 0.5), (q, x, y) => {
      const d = distanciaAoTrecho(x, y, ax, ay, bx, by) - r
      if (d < desta[q]) desta[q] = d
    })
    for (let q = 0; q < S * S; q += 1) {
      const d = desta[q]
      if (d > 0.4) continue
      const x = T.x0 + ((q % S) + 0.5) * T.passo
      const y = T.y0 + (Math.floor(q / S) + 0.5) * T.passo
      const luz = 1 + ruido(x * 1.8, y * 1.8) * 0.1
      tingir(q, 200 * luz, 168 * luz, 136 * luz, entre(-(d + ruido(x * 3, y * 3) * 0.12) / T.passo + 0.5, 0, 1))
      if (d > -0.16) tingir(q, 226, 214, 188, 0.6 * entre(-d / T.passo + 0.5, 0, 1))
    }
  }

  /** `segs`: `{ a, b, r, meia, id, classe }`. A calçada de todas, depois o asfalto de todas com a esquina arredondada. */
  function pintarRuas(T, segs, scifi) {
    if (!segs.length) return
    daCalcada.fill(LONGE)
    daPista.fill(LONGE)
    const ruas = new Map()
    for (const s of segs) ruas.set(s.id, [...(ruas.get(s.id) || []), s])
    const rodas = [...new Set(segs.map((s) => s.roda).filter(Boolean))]
    // Por dentro do anel da rotatória a esquina não se arredonda: a ilha ficaria mordida.
    const naIlha = (q) => rodas.some(([x, y, r]) => comprimento(T.x0 + ((q % S) + 0.5) * T.passo - x, T.y0 + (Math.floor(q / S) + 0.5) * T.passo - y) < r)
    for (const trechos of ruas.values()) {
      desta.fill(LONGE)
      for (const { a, b, r, meia } of trechos) cadaPixel(T, caixaDosPontos([a, b], r + ESQUINA), (q, x, y) => {
        const d = distanciaAoTrecho(x, y, a[0], a[1], b[0], b[1])
        if (d - r < daCalcada[q]) daCalcada[q] = d - r
        if (d - meia < desta[q]) desta[q] = d - meia
      })
      for (let q = 0; q < S * S; q += 1) {
        const [a, b] = [daPista[q], desta[q]]
        if (b >= LONGE) continue
        const h = Math.max(ESQUINA - Math.abs(a - b), 0) / ESQUINA
        if (h > 0 && rodas.length && naIlha(q)) {
          daPista[q] = Math.min(a, b)
          continue
        }
        daPista[q] = Math.min(a, b) - (h * h * ESQUINA) / 4
      }
    }
    for (let q = 0; q < S * S; q += 1) {
      const d = daCalcada[q]
      const e = daPista[q]
      if (d > 0.4 && e > 0.4) continue
      const x = T.x0 + ((q % S) + 0.5) * T.passo
      const y = T.y0 + (Math.floor(q / S) + 0.5) * T.passo
      const passeio = entre(-Math.min(d, e - 0.5) / T.passo + 0.5, 0, 1)
      if (e > -0.02 && passeio > 0) {
        if (scifi) PISOS.placa(P, { w: 9, d: 9 }, x, y, 9, x, y, T.passo)
        else PISOS.calcada(P, { w: 9, d: 9 }, x, y, 9, x, y, T.passo)
        misturar(q, passeio)
      }
      if (e > 0.3) continue
      // Meio-fio: a pedra clara, e do lado de dentro a sarjeta mais escura.
      const guia = entre((0.2 - e) / T.passo + 0.5, 0, 1)
      if (scifi) tingir(q, 188, 196, 198, guia)
      else tingir(q, 210, 203, 188, guia)
      const pista = entre(-e / T.passo + 0.5, 0, 1)
      if (pista <= 0) continue
      const grao = 1 + ruido(x * 0.33, y * 0.33) * 0.1 + ruido(x * 1.4 + 31, y * 1.4) * 0.05 + ruido(x * 6.5, y * 6.5) * 0.08
      const sarjeta = 1 - 0.15 * (1 - suave(0, 0.5, -e))
      if (scifi) {
        P[0] = 96 * grao * sarjeta
        P[1] = 107 * grao * sarjeta
        P[2] = 118 * grao * sarjeta
        const junta = Math.max(riscos(x, 2.6, 0.04, T.passo), riscos(y, 2.6, 0.04, T.passo))
        for (let k = 0; k < 3; k += 1) P[k] *= 1 - 0.12 * junta
      } else {
        P[0] = 124 * grao * sarjeta
        P[1] = 122 * grao * sarjeta
        P[2] = 120 * grao * sarjeta
      }
      misturar(q, pista)
    }
  }

  /** Os riscos ao longo da rua, o canteiro da avenida e as faixas de pedestre. No sci-fi, canais de luz no lugar. */
  function pintarRiscos(T, faixas, zebras, segs, scifi) {
    for (const [ax, ay, bx, by, classe, de] of faixas) {
      const c = CLASSES[classe]
      const l = comprimento(bx - ax, by - ay) || 1
      const [ux, uy] = [(bx - ax) / l, (by - ay) / l]
      // Na esquina fechada o canal da beira entraria no asfalto da outra rua: ele para onde ela começa. Ângulo menor que
      // 30 graus é a curva desta mesma rua.
      const outras = scifi ? segs.filter((v) => Math.abs((v.b[0] - v.a[0]) * uy - (v.b[1] - v.a[1]) * ux) > 0.5 * comprimento(v.b[0] - v.a[0], v.b[1] - v.a[1])) : []
      cadaPixel(T, caixaDosPontos([[ax, ay], [bx, by]], c.pista), (q, x, y) => {
        const s = (x - ax) * ux + (y - ay) * uy
        if (s < 0 || s > l) return
        const t = (y - ay) * ux - (x - ax) * uy
        if (Math.abs(t) > c.pista) return
        if (scifi) {
          const canal = Math.max(risco(Math.abs(t) - c.pista + 0.5, 0.1, T.passo), c.canteiro ? risco(Math.abs(t) - c.canteiro, 0.08, T.passo) : 0)
          const seta = risco(t - (c.eixo || 0), 0.09, T.passo) * ((de + s) % 3 < 1.3 ? 1 : 0) * (c.canteiro ? 0 : 1)
          const f = Math.max(canal, seta)
          if (f <= 0 || outras.some((v) => distanciaAoTrecho(x, y, v.a[0], v.a[1], v.b[0], v.b[1]) < v.meia)) return
          const [r, g, b] = c.canteiro ? [255, 178, 84] : [92, 226, 226]
          tingir(q, r * 0.6 + 80, g * 0.6 + 80, b * 0.6 + 80, f * 0.85)
          emitir(q, r, g, b, f)
          return
        }
        if (c.canteiro) {
          if (Math.abs(t) < c.canteiro + 0.12) {
            const ponta = Math.min(s, l - s, c.canteiro - Math.abs(t) + 0.12)
            if (ponta < 0) return
            if (ponta < 0.16) tingir(q, 208, 200, 184, 1)
            else if (terreno === 'ferro') tingir(q, NO_FERRO.sebe[0] + ruido(x * 3, y * 3) * 40, NO_FERRO.sebe[1] + ruido(x * 3, y * 3) * 30, NO_FERRO.sebe[2] + ruido(x * 3, y * 3) * 24, 1)
            else tingir(q, 112 + ruido(x * 3, y * 3) * 40, 138 + ruido(x * 3, y * 3) * 40, 84, 1)
            return
          }
          // Tracejado entre as duas faixas de cada mão, contínuo na beira.
          const meio = risco(Math.abs(t) - (c.canteiro + c.pista) / 2, 0.055, T.passo) * ((de + s) % 3 < 1.35 ? 1 : 0)
          tingir(q, ...TINTA, 0.72 * Math.max(meio, 0.8 * risco(Math.abs(t) - c.pista + 0.3, 0.045, T.passo)))
          return
        }
        const eixo = risco(t - (c.eixo || 0), 0.06, T.passo) * ((de + s) % 2.8 < 1.4 ? 1 : 0)
        if (eixo > 0) tingir(q, 222, 190, 108, 0.82 * eixo)
      })
    }
    for (const [x0, y0, giro, pista] of zebras) {
      const [ux, uy] = [Math.cos(giro), Math.sin(giro)]
      const r = pista + 1
      cadaPixel(T, [x0 - r, y0 - r, x0 + r, y0 + r], (q, x, y) => {
        const s = (x - x0) * ux + (y - y0) * uy
        const t = (y - y0) * ux - (x - x0) * uy
        const dentro = Math.min(0.95 - Math.abs(s), pista - 0.3 - Math.abs(t))
        if (dentro < -T.passo) return
        const a = entre(dentro / T.passo + 0.5, 0, 1) * riscos(t, 0.92, 0.23, T.passo)
        if (scifi) {
          tingir(q, 190, 214, 216, 0.6 * a)
          emitir(q, 140, 200, 214, a * 0.4)
        } else tingir(q, ...TINTA, 0.84 * a)
      })
    }
  }

  function pintarPiso(T, c) {
    const [co, si] = [Math.cos(c.giro), Math.sin(c.giro)]
    const [mx, my] = [(Math.abs(co) * c.w + Math.abs(si) * c.d) / 2, (Math.abs(si) * c.w + Math.abs(co) * c.d) / 2]
    const pintar = PISOS[c.chao]
    cadaPixel(T, [c.x - mx, c.y - my, c.x + mx, c.y + my], (q, x, y) => {
      const [dx, dy] = [x - c.x, y - c.y]
      const [u, v] = [dx * co + dy * si, dy * co - dx * si]
      const dentro = c.redonda ? (1 - comprimento(u / (c.w / 2), v / (c.d / 2))) * (Math.min(c.w, c.d) / 2) : Math.min(c.w / 2 - Math.abs(u), c.d / 2 - Math.abs(v))
      const a = entre(dentro / T.passo + 0.5, 0, 1)
      if (a <= 0) return
      if (pintar) {
        pintar(P, c, u, v, dentro, x, y, T.passo)
        misturar(q, a)
      }
      // `gramado` e `terra` são o chão do bairro, com a beirada pisada; por cima do piso de outro, ganham a cor.
      else if (c.chao === 'terra') tingir(q, 148 + ruido(x * 1.4, y * 1.4) * 26, 128 + ruido(x * 1.4, y * 1.4) * 24, 104, a * 0.62)
      else {
        // Cada quintal tem a grama dele: uma regada, outra seca, outra por cortar.
        const [seca, viva] = [sorte(c.jeito || 1, 81), sorte(c.jeito || 1, 82)]
        const f = ruido(x * 1.1, y * 1.1) * 16 + ruido(x * 6, y * 6) * 14 + (viva - 0.5) * 16
        const [r, g, b] = terreno === 'ferro' ? NO_FERRO.quintal : QUINTAL_NO_DESERTO
        if (!terreno || (terreno === 'deserto' && (c.redonda || viva > 0.68))) tingir(q, 114 + seca * 44 + f, 142 + seca * 12 + f, 88 + seca * 14 + f * 0.6, a * (c.redonda ? 0.92 : 0.72))
        else tingir(q, r + f * 0.6 + seca * 14, g + f * 0.6 + seca * 8, b + f * 0.6, a * (c.redonda ? 0.8 : 0.5))
        if (dentro < 0.16 && c.redonda) tingir(q, 204, 197, 181, a)
      }
      if (c.chao === 'canalRedondo') emitir(q, 92, 226, 226, risco(comprimento(u, v) - c.w * 0.46, 0.12, T.passo) * a)
      if (c.chao === 'piscina' && dentro > 0.16) emitir(q, 70, 170, 190, 0.34 * a)
    })
  }

  function pintarCerca(T, { p, tipo }) {
    const [meia, r, g, b] = tipo === 'sebe' && terreno === 'ferro' ? [CERCAS.sebe[0], ...NO_FERRO.sebe] : CERCAS[tipo]
    for (let i = 1; i < p.length; i += 1) {
      const [A, B] = [p[i - 1], p[i]]
      const l = comprimento(B[0] - A[0], B[1] - A[1]) || 1
      const [ux, uy] = [(B[0] - A[0]) / l, (B[1] - A[1]) / l]
      cadaPixel(T, caixaDosPontos([A, B], meia + 0.45), (q, x, y) => {
        const s = (x - A[0]) * ux + (y - A[1]) * uy
        if (s < -meia || s > l + meia) return
        const t = (y - A[1]) * ux - (x - A[0]) * uy
        const longe = distanciaAoTrecho(x - 0.16, y - 0.25, A[0], A[1], B[0], B[1]) - meia
        if (longe < 0.1) tingir(q, 10, 28, 40, 0.3 * (1 - suave(-0.05, 0.1, longe)))
        const a = tipo === 'tela' ? risco(t, meia, T.passo) * (0.45 + 0.55 * riscos(s, 1.6, 0.16, T.passo)) : risco(t + (tipo === 'sebe' ? ruido(s * 2.4, l) * 0.16 : 0), meia, T.passo)
        if (a <= 0) return
        const luz = 1 - (t * (ux * 0.84 - uy * 0.54) * 0.2) / meia + (tipo === 'sebe' ? ruido(x * 5, y * 5) * 0.4 : 0) - (tipo === 'madeira' ? 0.2 * riscos(s, 0.6, 0.06, T.passo) : 0)
        tingir(q, r * luz, g * luz, b * luz, a)
      })
    }
  }
}
