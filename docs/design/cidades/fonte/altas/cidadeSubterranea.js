/**
 * A CIDADE SUBTERRÂNEA que já vem pronta: dois ou três salões na rocha, ligados; túneis com muralha e portão; pilares com
 * casas escavadas; o patamar, a fenda com pontes, o lago (ou a lava) e a praça embaixo do buraco no teto. Feita com os
 * gestos do mestre, com semente. O mapa começa todo rocha, e cada salão é uma forma do relevo.
 */
import { comprimento, curto, entre, mistura, sorte } from '../contas.js'
import { criarEstado, porBairro, porMuralha, porPraca, porRua } from '../cidade.js'
import { linhaDaRua } from '../ruas.js'
import { ABISMO, ROCHA, andaresDoEstado, larguraDaFace, lerAndar, liquidoEm, quedaEntre, rumoDaParede } from './andares.js'
import { novoMarco, semIlhados } from './cidadeMontanhosa.js'

const [LARGURA, ALTURA] = [240, 184]
const VOLTA = Math.PI * 2
export const LUZ_DA_CAVERNA = 0.75
/** Do abismo ao teto: três andares de chão bastam para a caverna, a cidade cheia usa os mesmos. */
export const ALTURAS_DA_CAVERNA = [-9, 0, 4.4, 8.6, 12.4, 16, 19.4, 22.6, 25.6, 28.4, 30, 31, 34]
const AVENIDA = { largura: 3.4, chao: 'paralelepipedo' }
const RUA = { largura: 2.6, chao: 'paralelepipedo' }
const ESCADA = { largura: 2.2, chao: 'lajotas' }
const TRILHA = { largura: 2, chao: 'cascalho' }
/** Do meio da rua do anel até a rocha: a face, a porta e o passeio dela. */
const ANEL = 9.2

export function semCaverna(largura, altura, semente) {
  return { ...criarEstado(largura, altura, semente), tipo: 'subterranea', noite: true, luz: LUZ_DA_CAVERNA, fundo: 'agua', relevo: { feitio: 'caverna', base: ROCHA, alturas: ALTURAS_DA_CAVERNA, formas: [], liquido: { formas: [] } } }
}

/** Um contorno de caverna em volta de `(x, y)`: a parede avança e recua, sem repetir. `raio(a)` diz o tamanho em cada rumo. */
export function salao(semente, k, x, y, rx, ry, giro = 0) {
  const q = (n) => sorte(semente, 61, k, n)
  const raio = (a) => 1 + 0.1 * Math.sin(a * 2 + q(1) * 9) + 0.08 * Math.sin(a * 3 + q(2) * 9) + 0.05 * Math.sin(a * 5 + q(3) * 9) + 0.03 * Math.sin(a * 9 + q(4) * 9)
  const [co, si] = [Math.cos(giro), Math.sin(giro)]
  /** O ponto da parede no rumo `a`, `folga` quadrados para dentro. */
  const em = (a, folga = 0) => {
    const [u, v] = [Math.cos(a) * rx * raio(a), Math.sin(a) * ry * raio(a)]
    const l = comprimento(u, v)
    const f = Math.max(0.05, (l - folga) / l)
    return [x + (u * co - v * si) * f, y + (u * si + v * co) * f]
  }
  const n = Math.max(24, Math.round((rx + ry) * 0.75))
  return { x, y, rx, ry, em, contorno: (folga = 0) => Array.from({ length: n }, (_, i) => em((i / n) * VOLTA, folga)) }
}

/** Junta formas ao relevo de uma vez; `lista` é `[{ andar, p, raio? }]` ou, no líquido, `[{ faz, p, raio? }]`. */
export function comFormas(e, lista, noLiquido = false) {
  let { proximo } = e
  const novas = lista.map((f) => ({ id: proximo++, ...f, p: f.p.map((v) => v.map(curto)) }))
  const { relevo } = e
  return { ...e, proximo, relevo: noLiquido ? { ...relevo, liquido: { formas: [...relevo.liquido.formas, ...novas] } } : { ...relevo, formas: [...relevo.formas, ...novas] } }
}

/** O pilar: um contorno irregular de rocha. */
export const pilar = (semente, k, x, y, r) => Array.from({ length: 9 }, (_, i) => {
  const a = ((i + sorte(semente, 62, k, i) * 0.4) / 9) * VOLTA
  const l = r * mistura(0.84, 1.14, sorte(semente, 63, k, i))
  return [x + Math.cos(a) * l, y + Math.sin(a) * l]
})

/** Uma linha que serpenteia de `a` até `b`. */
export function serpente(semente, k, a, b, torta, n = 6) {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]]
  const l = comprimento(dx, dy) || 1
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n
    const v = Math.sin(t * Math.PI) * torta * (Math.sin(t * 5 + sorte(semente, 64, k) * 9) + (sorte(semente, 65, k, i) - 0.5) * 0.7)
    return [a[0] + dx * t - (dy / l) * v, a[1] + dy * t + (dx / l) * v]
  })
}

/** A caverna do mapa vazio: um salão, um túnel e nenhuma cidade. */
export function subterraneaVazia(largura, altura, semente) {
  const s = salao(semente, 0, largura / 2, altura / 2, largura * 0.33, altura * 0.33)
  const tunel = serpente(semente, 1, s.em(1.7, 10), [largura * 0.44, altura + 6], 5)
  return comFormas(semCaverna(largura, altura, semente), [{ andar: 1, p: s.contorno() }, { andar: 1, p: tunel, raio: 5 }])
}

export function cidadeSubterranea(semente) {
  const q = (k) => sorte(semente, 66, k)
  let e = semCaverna(LARGURA, ALTURA, semente)
  const gesto = (r) => { e = r.estado }
  const espelho = q(0) < 0.5 ? 1 : -1
  const X = (x) => (espelho > 0 ? x : LARGURA - x)

  // ------------------------------------------------ os salões, o patamar e os túneis
  const tres = q(1) < 0.6
  const A = salao(semente, 1, X(91 + q(2) * 6), 92 + (q(3) - 0.5) * 8, 66 + q(4) * 6, 60 + q(5) * 6)
  const B = salao(semente, 2, X(190 + q(6) * 4), 92 + (q(7) < 0.5 ? -1 : 1) * mistura(14, 30, q(7) * 2 % 1), 36 + q(8) * 5, 42 + q(9) * 6)
  const C = tres ? salao(semente, 3, X(178 + q(10) * 10), B.y > 92 ? 31 + q(11) * 3 : 153 - q(11) * 3, 34 + q(12) * 5, 22 + q(13) * 3) : null
  const saloes = [A, B, C].filter(Boolean)
  const rumoAte = (de, para) => Math.atan2(para[1] - de.y, para[0] - de.x)
  const garganta = (de, para, k, raio) => ({ andar: 1, p: serpente(semente, 10 + k, de.em(rumoAte(de, [para.x, para.y]), 9), para.em(rumoAte(para, [de.x, de.y]), 9), 3), raio })
  /** Os túneis que vêm de fora: cada um sai de um salão para o lado mais perto do mapa. */
  // O patamar fica do lado contrário ao do terceiro salão; o segundo túnel, do lado dele.
  const doAlto = C ? (C.y < A.y ? 1 : -1) : q(18) < 0.5 ? 1 : -1
  const portas = [[A, [X(-8), A.y - doAlto * q(14) * 26]], [A, [A.x - espelho * (8 + q(15) * 22), doAlto > 0 ? -8 : ALTURA + 8]], [B, [X(LARGURA + 8), B.y + (q(16) - 0.5) * 30]]].slice(0, q(17) < 0.55 ? 3 : 2)
  const tuneis = portas.map(([s, fora], k) => ({ s, p: serpente(semente, 20 + k, s.em(rumoAte(s, fora), 11), fora, 4), a: rumoAte(s, fora) }))
  // O patamar: um pedaço do salão grande que ficou mais alto, encostado na parede.
  const lado = doAlto * Math.PI * 0.5 + (q(19) - 0.5) * 0.5
  const [altoDe, altoAte] = [lado - 0.62 - q(20) * 0.16, lado + 0.62 + q(21) * 0.16]
  const borda = Array.from({ length: 9 }, (_, i) => mistura(altoDe, altoAte, i / 8))
  const patamar = [...borda.map((a) => A.em(a, -3)), ...borda.slice().reverse().map((a, i) => A.em(a, 25 + 3 * Math.sin(i * 1.7 + q(22) * 9)))]
  e = comFormas(e, [...saloes.map((s) => ({ andar: 1, p: s.contorno() })), garganta(A, B, 0, 8.5), ...(C ? [garganta(B, C, 1, 6.5), garganta(A, C, 2, 6)] : []), ...tuneis.map((t) => ({ andar: 1, p: t.p, raio: 5.2 })), { andar: 2, p: patamar }])

  // ------------------------------------------------ a fenda e o leito do lago
  const daFenda = rumoAte(A, [B.x, B.y])
  const corte = (a, folga) => A.em(a, folga)
  const [f0, f1] = [daFenda - 0.95 - q(23) * 0.2, daFenda + 0.95 + q(24) * 0.2]
  const fenda = serpente(semente, 30, corte(f0, -9), corte(f1, -9), 9, 8)
  const doLago = tres && C ? C : B
  const rumoDoLago = rumoAte(doLago, [A.x, A.y]) + Math.PI + (doLago === B ? (q(25) < 0.5 ? 1 : -1) * mistura(1, 1.35, q(26)) : (q(25) - 0.5) * 0.8)
  const centro = doLago.em(rumoDoLago, Math.min(doLago.rx, doLago.ry) * 0.42)
  const lago = salao(semente, 4, centro[0], centro[1], doLago.rx * 0.44, doLago.ry * 0.4, q(26) * 2)
  e = comFormas(e, [{ andar: ABISMO, p: fenda, raio: 4.7 }])
  // O riacho sai do lago, cruza o salão e cai na fenda.
  const riacho = serpente(semente, 31, centro, fenda[doLago === C ? (C.y < A.y ? 1 : 7) : 4], 6, 8)
  e = comFormas(e, [{ faz: 'agua', p: lago.contorno() }, { faz: 'agua', p: riacho, raio: 1.9 }], true)

  // ------------------------------------------------ as ruas: a avenida pela praça, o anel do salão grande, o anel do outro
  const praca = [A.x - espelho * (10 + q(27) * 6), A.y + (q(28) - 0.5) * 10]
  const portaoDe = (t) => t.p[t.p.length - 1]
  const noMapa = ([x, y]) => [entre(x, 0.5, LARGURA - 0.5), entre(y, 0.5, ALTURA - 0.5)]
  const [entrada, segunda, terceira] = tuneis
  const passagem = (de, para) => [de.em(rumoAte(de, [para.x, para.y]), 12), para.em(rumoAte(para, [de.x, de.y]), 12)]
  gesto(porRua(e, [noMapa(portaoDe(entrada)), ...entrada.p.slice(1, 5).reverse(), praca], AVENIDA))
  const [saiDeA, chegaEmB] = passagem(A, B)
  gesto(porRua(e, [praca, [mistura(praca[0], saiDeA[0], 0.55), mistura(praca[1], saiDeA[1], 0.45)], saiDeA, chegaEmB, [mistura(chegaEmB[0], B.x, 0.7), mistura(chegaEmB[1], B.y, 0.7)]], AVENIDA))
  // O anel anda junto da parede e fura o que está no caminho dele com ladeira ou ponte.
  const anel = (s, de, ate, folga, jeito) => {
    const n = Math.max(5, Math.round((Math.abs(ate - de) * (s.rx + s.ry)) / 2 / 11))
    gesto(porRua(e, Array.from({ length: n + 1 }, (_, i) => s.em(mistura(de, ate, i / n), folga)), jeito))
  }
  const sentido = Math.sin(lado - daFenda) > 0 ? 1 : -1
  const antesDoAlto = lado - sentido * 0.98
  anel(A, daFenda + sentido * 0.12, antesDoAlto, ANEL + 1, RUA)
  const depoisDoAlto = lado + sentido * 1.02
  const volta = daFenda + sentido * (VOLTA - 0.14)
  anel(A, depoisDoAlto, volta, ANEL, RUA)
  // No patamar, uma rua só dele e duas descidas: a ladeira de um lado, a escadaria do outro.
  anel(A, lado - sentido * 0.46, lado + sentido * 0.46, 14.5, { largura: 2.6, chao: 'lajotas' })
  const desce = (a, vira, jeito) => gesto(porRua(e, [A.em(a, 14.5), A.em(a + vira * 0.04, 21), A.em(a + vira * 0.08, 32), [mistura(A.em(a, 40)[0], praca[0], 0.45), mistura(A.em(a, 40)[1], praca[1], 0.45)], praca], jeito))
  desce(lado - sentido * 0.3, -sentido, { largura: 3, chao: 'paralelepipedo' })
  gesto(porRua(e, [A.em(lado + sentido * 0.36, 14.5), A.em(lado + sentido * 0.4, 22), A.em(lado + sentido * 0.52, 33), A.em(depoisDoAlto + sentido * 0.02, 24), A.em(depoisDoAlto + sentido * 0.12, ANEL)], ESCADA))
  // O anel de dentro, só onde o salão é fundo o bastante.
  anel(A, mistura(depoisDoAlto, volta, 0.1), mistura(depoisDoAlto, volta, 0.86), 25, { largura: 2.2, chao: 'paralelepipedo' })
  // Raios da praça até o anel.
  for (const [k, a] of [depoisDoAlto + sentido * 0.42, mistura(depoisDoAlto, volta, 0.62), mistura(daFenda, antesDoAlto, 0.6)].entries()) {
    gesto(porRua(e, serpente(semente, 40 + k, praca, A.em(a, ANEL), 4, 4), { largura: 2.4, chao: 'paralelepipedo' }))
  }
  if (segunda) {
    const s = segunda.s
    const chega = s === A ? A.em(segunda.a, 20) : B.em(segunda.a, ANEL)
    gesto(porRua(e, [noMapa(portaoDe(segunda)), ...segunda.p.slice(1, 5).reverse(), chega, ...(s === A ? [praca] : [])], RUA))
  }
  const viraB = rumoAte(B, [A.x, A.y])
  // Com o lago no fundo do salão, o anel para dos dois lados dele.
  const doVao = ((rumoDoLago - viraB) % VOLTA + VOLTA) % VOLTA
  const arcos = doLago === B ? [[0.16, doVao - 0.8], [doVao + 0.8, VOLTA - 0.2]] : [[0.16, VOLTA - 0.2]]
  for (const [de, ate] of arcos) if (ate - de > 0.5) anel(B, viraB + de, viraB + ate, ANEL, RUA)
  if (doLago === B) for (const [de, ate] of arcos) if (ate - de > 0.5) gesto(porRua(e, [B.em(viraB + (de + ate) / 2, ANEL), B.em(viraB + (de + ate) / 2, 22), [B.x, B.y]], { largura: 2.2, chao: 'paralelepipedo' }))
  if (terceira) gesto(porRua(e, [noMapa(portaoDe(terceira)), ...terceira.p.slice(1, 5).reverse(), B.em(terceira.a, ANEL)], RUA))
  if (C) {
    const [saiDeB, chegaEmC] = passagem(B, C)
    gesto(porRua(e, [B.em(rumoAte(B, [C.x, C.y]), ANEL), saiDeB, chegaEmC, [mistura(chegaEmC[0], C.x, 0.5), mistura(chegaEmC[1], C.y, 0.5)]], RUA))
    const viraC = rumoAte(C, [B.x, B.y])
    const [saiDeA2, chegaEmC2] = passagem(A, C)
    gesto(porRua(e, [A.em(rumoAte(A, [C.x, C.y]), ANEL), saiDeA2, chegaEmC2, [mistura(chegaEmC2[0], C.x, 0.6), mistura(chegaEmC2[1], C.y, 0.6)], C.em(viraC + 0.4, 12)], RUA))
  }

  // ------------------------------------------------ a praça do poço de luz e os pilares
  e = novoMarco(e, 'claraboia', praca)
  const lados = 8
  gesto(porPraca(e, Array.from({ length: lados }, (_, i) => [praca[0] + Math.cos((i / lados) * VOLTA + 0.3) * 9.4 * (0.92 + q(70 + i) * 0.16), praca[1] + Math.sin((i / lados) * VOLTA + 0.3) * 8.6 * (0.92 + q(80 + i) * 0.16)])))
  e = porPilares(e, 7 + Math.floor(q(29) * 4), { x0: 14, y0: 14, x1: LARGURA - 14, y1: ALTURA - 14 }, praca)

  // ------------------------------------------------ portões, mina e fornalhas
  for (const t of tuneis) {
    const [a, b] = [t.p[2], t.p[3]]
    const l = comprimento(b[0] - a[0], b[1] - a[1])
    const [nx, ny] = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]
    const m = [mistura(a[0], b[0], 0.6), mistura(a[1], b[1], 0.6)]
    gesto(porMuralha(e, [[m[0] - nx * 7.4, m[1] - ny * 7.4], m, [m[0] + nx * 7.4, m[1] + ny * 7.4]], { largura: 2, cadaTorre: 30, quina: 90 }))
  }
  e = porOficios(e, B, viraB)

  // ------------------------------------------------ os bairros, que repartem o mapa inteiro
  e = porBairros(e, saloes, patamar, { semente, praca, jeito: { aperto: 0.86, tamanho: 0.3, torto: 0.6 } })
  return semIlhados(e)
}

/** Pilares: os primeiros à beira de uma rua, para terem casas; os outros onde couber. */
export function porPilares(e, quantos, { x0, y0, x1, y1 }, praca) {
  const campo = andaresDoEstado(e)
  const linhas = e.ruas.filter((r) => !r.beco).map((r) => ({ linha: linhaDaRua(r), meia: r.largura / 2 }))
  const face = larguraDaFace(quedaEntre(campo, ROCHA, 1))
  const daRua = (x, y) => linhas.reduce((m, { linha, meia }) => linha.reduce((n, p) => Math.min(n, comprimento(p[0] - x, p[1] - y) - meia), m), Infinity)
  const cabe = (x, y, r, folga) => {
    if (praca && comprimento(praca[0] - x, praca[1] - y) < r + 17) return false
    for (let k = 0; k < 12; k += 1) {
      const [px, py] = [x + Math.cos((k / 12) * VOLTA) * (r + folga), y + Math.sin((k / 12) * VOLTA) * (r + folga)]
      const { nivel, sobe, desce, acima } = lerAndar(campo, px, py)
      if (nivel < 1 || nivel === ROCHA || desce < 2 || sobe < (acima === ROCHA ? face + 1.5 : 1.5) || liquidoEm(campo, px, py) > -1.5) return false
    }
    return lerAndar(campo, x, y).nivel === 1
  }
  const postos = []
  const formas = []
  const tentar = (x, y, r, comCasa) => {
    if (postos.some((p) => comprimento(p[0] - x, p[1] - y) < p[2] + r + 15)) return
    if (!cabe(x, y, r, comCasa ? 1.5 : 3)) return
    postos.push([x, y, r])
    formas.push({ andar: ROCHA, p: pilar(e.semente, formas.length, x, y, r) })
  }
  for (let k = 0; k < quantos * 40 && formas.length < quantos * 0.6; k += 1) {
    const { linha, meia } = linhas[Math.floor(sorte(e.semente, 71, k) * linhas.length)]
    const i = 1 + Math.floor(sorte(e.semente, 72, k) * (linha.length - 2))
    if (i >= linha.length) continue
    const r = mistura(5.2, 8, sorte(e.semente, 73, k))
    const l = comprimento(linha[i][0] - linha[i - 1][0], linha[i][1] - linha[i - 1][1]) || 1
    const longe = (sorte(e.semente, 74, k) < 0.5 ? 1 : -1) * (meia + face + 1.9 + r * 1.08)
    const [x, y] = [linha[i][0] - ((linha[i][1] - linha[i - 1][1]) / l) * longe, linha[i][1] + ((linha[i][0] - linha[i - 1][0]) / l) * longe]
    if (daRua(x, y) > r * 1.08 + face + 1) tentar(x, y, r, true)
  }
  for (let k = 0; k < quantos * 60 && formas.length < quantos; k += 1) {
    const [x, y, r] = [mistura(x0, x1, sorte(e.semente, 75, k)), mistura(y0, y1, sorte(e.semente, 76, k)), mistura(3.5, 6.5, sorte(e.semente, 77, k))]
    if (daRua(x, y) > r + face + 1.4) tentar(x, y, r, false)
  }
  return comFormas(e, formas)
}

/** A mina na parede e as fornalhas ao pé dela, no salão de trás, com a trilha até o anel. */
export function porOficios(e, s, vira) {
  let feito = e
  let [minas, fornos] = [0, 0]
  for (let k = 0; k < 40 && (minas < 1 || fornos < 2); k += 1) {
    const a = vira + 0.7 + ((k * 0.61803) % 1) * (VOLTA - 1.4)
    const campo = andaresDoEstado(feito)
    const face = larguraDaFace(quedaEntre(campo, ROCHA, 1))
    let folga = 0
    while (folga < 12 && !(lerAndar(campo, ...s.em(a, folga)).nivel === 1 && lerAndar(campo, ...s.em(a, folga)).sobe > face + 0.3)) folga += 0.25
    if (folga >= 12) continue
    const pe = s.em(a, folga)
    const n = rumoDaParede(campo, ...pe)
    if (!n || lerAndar(campo, ...pe).acima !== ROCHA) continue
    if ((feito.marcos || []).some((m) => comprimento(m.x - pe[0], m.y - pe[1]) < 16) || liquidoEm(campo, ...pe) > -5) continue
    const rua = s.em(a, ANEL)
    if (lerAndar(campo, ...rua).nivel !== 1) continue
    if (!minas) {
      feito = novoMarco(feito, 'mina', pe, Math.atan2(n[1], n[0]))
      feito = porRua(feito, [[pe[0] + n[0] * 3, pe[1] + n[1] * 3], rua], TRILHA).estado
      minas += 1
    } else if (fornos < 2 && comprimento(pe[0] - rua[0], pe[1] - rua[1]) > 4.4) {
      feito = novoMarco(feito, 'fornalha', [pe[0] + n[0] * 1.9, pe[1] + n[1] * 1.9], Math.atan2(n[1], n[0]))
      fornos += 1
    }
  }
  return feito
}

/** O mapa inteiro repartido: cada salão com a sua fatia, cortada em gomos em volta do meio dele. O patamar é um bairro à parte. */
export function porBairros(e, saloes, patamar, { semente, praca, jeito, gomos = [5, 3, 2] }) {
  let feito = e
  let vez = 0
  const { largura, altura } = e
  const por = (contorno, paleta, escolhas) => {
    vez += 1
    if (contorno.length > 2) feito = porBairro(feito, contorno, { semente: semente * 11 + vez, paleta, escolhas: { ...jeito, ...escolhas } }).estado
  }
  if (patamar) por(patamar, 'cobre', { tamanho: 0.45, aperto: 0.8 })
  for (const [i, s] of saloes.entries()) {
    let fatia = [[0, 0], [largura, 0], [largura, altura], [0, altura]]
    for (const [k, o] of saloes.entries()) {
      if (k === i) continue
      const l = comprimento(o.x - s.x, o.y - s.y)
      const meio = (l + ((s.rx + s.ry) - (o.rx + o.ry)) / 2) / 2
      fatia = cortar(fatia, [(o.x - s.x) / l, (o.y - s.y) / l], [s.x + ((o.x - s.x) / l) * meio, s.y + ((o.y - s.y) / l) * meio])
    }
    const [cx, cy] = i === 0 && praca ? praca : [s.x, s.y]
    const quantos = gomos[Math.min(i, gomos.length - 1)]
    const giro = sorte(semente, 68, i) * VOLTA
    for (let k = 0; k < quantos; k += 1) {
      const [a, b] = [giro + (k / quantos) * VOLTA, giro + ((k + 1) / quantos) * VOLTA]
      const p = cortar(cortar(fatia, [Math.sin(a), -Math.cos(a)], [cx, cy]), [-Math.sin(b), Math.cos(b)], [cx, cy])
      por(p, sorte(semente, 69, i, k) < 0.5 ? 'laje' : 'cobre', { aperto: mistura(0.84, 1, sorte(semente, 70, i, k)), tamanho: mistura(0.18, 0.45, sorte(semente, 78, i, k)) })
    }
  }
  return feito
}

/** O polígono convexo do lado de cá de uma reta: fica o que está contra a `normal`. */
export function cortar(p, [nx, ny], [x, y]) {
  const fora = ([a, b]) => (a - x) * nx + (b - y) * ny
  const saida = []
  for (let i = 0; i < p.length; i += 1) {
    const [a, b] = [p[i], p[(i + 1) % p.length]]
    const [da, db] = [fora(a), fora(b)]
    if (da <= 0) saida.push(a)
    if (da * db < 0) saida.push([mistura(a[0], b[0], da / (da - db)), mistura(a[1], b[1], da / (da - db))])
  }
  return saida
}
