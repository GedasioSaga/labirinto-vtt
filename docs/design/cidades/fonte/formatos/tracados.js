/**
 * OS TRAÇADOS: como as ruas de um pedaço da cidade se arrumam (em roda, em grade, torto ou acompanhando o rio). Cada um
 * devolve as ruas inteiras, as celas onde os bairros nascem e os lugares bons para um largo; quem recorta tudo na água e na
 * muralha é o construtor (`construir.js`).
 */
import { comprimento, mistura } from '../contas.js'

const VOLTA = Math.PI * 2
/** Entre duas ruas vizinhas cabem duas fileiras de casas e um beco. */
export const [ENTRE_RUAS, ENTRE_TRAVESSAS] = [34, 50]
/** Quantas quadras de cada lado um bairro junta: dá perto de 200 casas. */
const [FUNDO_DO_BAIRRO, FRENTE_DO_BAIRRO] = [2, 120]
/** Até este raio o meio da roda é um bairro só. */
const MIOLO = 88
export const [AVENIDA, RUA, TRAVESSA] = [{ largura: 4.5 }, { largura: 3 }, { largura: 2.5, chao: 'cascalho' }]

/** A volta torta de um contorno redondo: nenhuma cidade é compasso. `q(k)` sorteia de -0,5 a 0,5. */
export function ondaDaVolta(q, quanto = 1) {
  const [a, b, c, d] = [q(301) * 0.13 * quanto, q(302) * VOLTA, q(303) * 0.09 * quanto, q(304) * VOLTA]
  return (r) => 1 + a * Math.sin(2 * r + b) + c * Math.sin(3 * r + d)
}

const passos = (n, f) => Array.from({ length: n + 1 }, (_, k) => f(k / n))

/**
 * Em roda: anéis em volta de um meio, avenidas em raio e travessas que se multiplicam para fora, onde o quarteirão
 * alargaria demais; `quadra` estica tudo isso (a capital tem monumentos para pôr entre as ruas). `angulos`: por onde as avenidas saem; `sai(k)`: a que segue estrada afora; `desde`: onde o chão dos
 * bairros começa, quando é antes do primeiro anel.
 */
export function emRoda({ x, y, de = 0, ate, q, onda = () => 1, angulos, passo = ENTRE_RUAS, alcance = ate, sai = () => false, desde = de, quadra = 1 }) {
  const em = (a, r) => [x + Math.cos(a) * r * onda(a), y + Math.sin(a) * r * onda(a)]
  const quantos = Math.max(1, Math.round((ate - de) / (passo * quadra)))
  const aneis = Array.from({ length: quantos + 1 }, (_, k) => mistura(de, ate, k / quantos))
  const ruas = []
  const celas = []
  const largos = []
  const n = angulos.length
  const ordem = [...angulos].sort((a, b) => a - b)
  const fatia = (k) => [ordem[k], k + 1 < n ? ordem[k + 1] : ordem[0] + VOLTA]
  const arco = (a0, a1, r, treme = 0) => passos(Math.max(4, Math.ceil(((a1 - a0) * r) / 9)), (t) => {
    const a = mistura(a0, a1, t)
    return em(a, r * (1 + treme * Math.sin(a * 5 + r)))
  })
  angulos.forEach((a, k) => ruas.push({ p: [em(a, de), em(a + q(330 + k) * 0.05, mistura(de, ate, 0.5)), em(a, ate), ...(sai(k) ? [em(a, alcance)] : [])], ...AVENIDA, avenida: true, sai: sai(k) }))
  aneis.forEach((r, k) => {
    if (r > 12) ruas.push({ p: arco(ordem[0], ordem[0] + VOLTA, r, k ? 0.012 : 0), ...(k % 2 ? TRAVESSA : RUA) })
  })
  for (let k = 0; k < quantos; k += 1) {
    const [r0, r1] = [aneis[k], aneis[k + 1]]
    for (let s = 0; s < n; s += 1) {
      const [a0, a1] = fatia(s)
      const partes = Math.max(1, Math.round(((a1 - a0) * (r0 + r1)) / 2 / (ENTRE_TRAVESSAS * quadra)))
      for (let i = 1; i < partes; i += 1) {
        const a = mistura(a0, a1, (i + q(340 + k * 17 + s * 5 + i) * 0.34) / partes)
        ruas.push({ p: [em(a, r0), em(a + q(341 + k * 11 + s * 3 + i) * 0.03, (r0 + r1) / 2), em(a, r1)], ...TRAVESSA })
      }
      largos.push(em(a0, r1))
    }
  }
  const beira = ate + 40
  for (let k = 0; k < quantos; k += FUNDO_DO_BAIRRO) {
    // Do último anel para fora só sobra a fileira que dá as costas para a muralha: ela fica com o bairro de dentro.
    const [r0, r1] = [k ? aneis[k] : desde, k + FUNDO_DO_BAIRRO >= quantos ? beira : aneis[k + FUNDO_DO_BAIRRO]]
    if (!k && desde < 30 && Math.min(r1, ate) < MIOLO) {
      celas.push(arco(0, VOLTA, r1).slice(0, -1))
      continue
    }
    const meio = (r0 + Math.min(r1, ate)) / 2
    const partes = Math.max(2, Math.round((VOLTA * meio) / FRENTE_DO_BAIRRO))
    const giro = ordem[0] + q(360 + k) * 0.2
    for (let i = 0; i < partes; i += 1) {
      const [a0, a1] = [giro + (i / partes) * VOLTA, giro + ((i + 1) / partes) * VOLTA]
      celas.push([...arco(a0, a1, r1), ...(r0 > 2 ? arco(a0, a1, r0).reverse() : [[x, y]])])
    }
  }
  return { ruas, celas, largos, rumo: angulos[0] }
}

/** As linhas de um quadriculado qualquer: `em(u, v)` diz onde cada ponto dele cai no mapa. */
function quadricular({ em, us, vs, avenida, sai = () => false, alcance = 0, amostra = 12 }) {
  const ruas = []
  const celas = []
  const largos = []
  const [u0, u1, v0, v1] = [us[0], us[us.length - 1], vs[0], vs[vs.length - 1]]
  const linha = (de, ate, f) => passos(Math.max(2, Math.ceil(Math.abs(ate - de) / amostra)), (t) => f(mistura(de, ate, t)))
  us.forEach((u, k) => {
    const larga = avenida('u', k)
    const longe = larga && sai('u', k) ? alcance : 0
    ruas.push({ p: linha(v0 - longe, v1 + longe, (v) => em(u, v)), ...(larga ? AVENIDA : k % 2 ? TRAVESSA : RUA), avenida: larga, sai: longe > 0 })
  })
  vs.forEach((v, k) => {
    const larga = avenida('v', k)
    const longe = larga && sai('v', k) ? alcance : 0
    ruas.push({ p: linha(u0 - longe, u1 + longe, (u) => em(u, v)), ...(larga ? AVENIDA : k % 2 ? RUA : TRAVESSA), avenida: larga, sai: longe > 0 })
  })
  for (let i = 0; i + 1 < us.length; i += 2) {
    for (let j = 0; j + 1 < vs.length; j += 3) {
      const [a, b, c, d] = [us[i], us[Math.min(us.length - 1, i + 2)], vs[j], vs[Math.min(vs.length - 1, j + 3)]]
      celas.push([...linha(a, b, (u) => em(u, c)), ...linha(c, d, (v) => em(b, v)).slice(1), ...linha(b, a, (u) => em(u, d)).slice(1), ...linha(d, c, (v) => em(a, v)).slice(1, -1)])
    }
  }
  for (let i = 1; i + 1 < us.length; i += 1) for (let j = 1; j + 1 < vs.length; j += 1) if ((i + j) % 2) largos.push(em(us[i], vs[j]))
  return { ruas, celas, largos }
}

/** De -alcance a alcance, com vãos que variam em volta de `vao`. */
function vaos(alcance, vao, q, k0) {
  const n = Math.max(2, Math.round((alcance * 2) / vao))
  return Array.from({ length: n + 1 }, (_, k) => -alcance + ((k + (k && k < n ? q(k0 + k) * 0.42 : 0)) / n) * alcance * 2)
}

/** Em grade, ou torto: a mesma grade com as linhas entortadas por ondas compridas. */
export function emGrade({ x, y, alcance, q, giro = q(370) * 1.2, torto = 0, sai = () => false, longe = 0, quadra = 1 }) {
  const [co, si] = [Math.cos(giro), Math.sin(giro)]
  const [fa, fb] = [q(371) * VOLTA, q(372) * VOLTA]
  const em = (u, v) => {
    const a = u + torto * (Math.sin(v / 46 + fa) * 11 + Math.sin(v / 19 + fb) * 3)
    const b = v + torto * (Math.sin(u / 52 + fb) * 12 + Math.sin(u / 23 + fa) * 3)
    return [x + a * co - b * si, y + a * si + b * co]
  }
  const [us, vs] = [vaos(alcance, ENTRE_TRAVESSAS * quadra, q, 380), vaos(alcance, ENTRE_RUAS * quadra, q, 420)]
  const meio = (lista) => lista.reduce((m, v, k) => (Math.abs(v) < Math.abs(lista[m]) ? k : m), 0)
  const [mu, mv] = [meio(us), meio(vs)]
  return quadricular({ em, us, vs, avenida: (qual, k) => (qual === 'u' ? (k - mu) % 4 === 0 : (k - mv) % 5 === 0), sai, alcance: longe, amostra: torto ? 9 : 30 })
}

/**
 * Acompanhando o rio: umas ruas correm com a margem, as outras a atravessam. `eixo(u)`: quanto o rio se afasta da reta dele a
 * `u` quadrados do meio; a curva se desfaz longe da água.
 */
export function aoLongoDoRio({ x, y, rumo, eixo, meiaU, meiaV, q, pontes, sai, longe, quadra = 1 }) {
  const [co, si] = [Math.cos(rumo), Math.sin(rumo)]
  const [fa, fb] = [q(373) * VOLTA, q(374) * VOLTA]
  const em = (u, v) => {
    const a = u + Math.sin(v / 70 + fa) * 6 * Math.min(1, Math.abs(v) / 40)
    const b = v + eixo(a) * Math.exp(-((v / (meiaV * 1.15)) ** 2)) + Math.sin(a / 60 + fb) * 5 * Math.min(1, Math.abs(v) / 60)
    return [x + a * co - b * si, y + a * si + b * co]
  }
  // As ruas que viram ponte se espalham pela cidade; entre elas, as que param na margem.
  const dasPontes = Array.from({ length: pontes }, (_, k) => ((k + 0.5) / pontes - 0.5) * 2 * meiaU * 0.86 + q(460 + k) * (meiaU / Math.max(2, pontes)) * 0.4)
  const [us, ehPonte] = [[], new Set()]
  const cercas = [-meiaU, ...dasPontes, meiaU]
  cercas.forEach((u, k) => {
    if (k) {
      const n = Math.max(1, Math.round((u - cercas[k - 1]) / (ENTRE_TRAVESSAS * quadra)))
      for (let i = 1; i < n; i += 1) us.push(mistura(cercas[k - 1], u, (i + q(470 + k * 7 + i) * 0.36) / n))
    }
    if (k && k + 1 < cercas.length) ehPonte.add(us.length)
    us.push(u)
  })
  const vs = vaos(meiaV, ENTRE_RUAS * quadra, q, 490)
  return { ...quadricular({ em, us, vs, avenida: (qual, k) => qual === 'u' && ehPonte.has(k), sai: (qual, k) => sai([...ehPonte].indexOf(k)), alcance: longe }), em }
}

/** Dos lugares bons, os `n` mais espalhados que servem. */
export function espalhar(lugares, n, serve, longeDe = []) {
  const escolhidos = []
  const bons = lugares.filter((p) => serve(...p))
  while (escolhidos.length < n && bons.length) {
    let [qual, melhor] = [-1, 0]
    bons.forEach((p, i) => {
      const d = [...longeDe, ...escolhidos].reduce((m, o) => Math.min(m, comprimento(o[0] - p[0], o[1] - p[1])), Infinity)
      if (d > melhor) [qual, melhor] = [i, d]
    })
    if (qual < 0 || melhor < 40) break
    escolhidos.push(bons.splice(qual, 1)[0])
  }
  return escolhidos
}
