/**
 * O PARQUE por dentro: a pista de correr, os caminhos que levam a ela, o lago e os postes. Só existe na cena, não no
 * estado. Se uma rua, o rio ou uma construção que o mestre abriu estão no meio dele, a pista para na beira deles e o lago
 * vai para o maior lugar livre, do tamanho que couber.
 */
import { amostrar, caixaDosPontos, comprimento, curto, curva, dentroDoContorno, distanciaAoTrecho, distanciaDoRetangulo, pontoMaisPerto, sorte } from '../contas.js'
import { areaDoContorno } from './bairroDeHoje.js'
import { encolher } from './gestosDeHoje.js'
import { cantosDoLote, usoDoBairro } from './lotes.js'
import { linhaDaVia } from './vias.js'

/** Da beira do parque (o eixo da rua) até a pista de correr. */
const PISTA_DO_PARQUE = 10
const MENOR_PARQUE = 900
/** Uma quina fechada encosta mais a pista na beira; menos que isto já é a calçada da rua. */
const MENOR_BEIRA = 5
/** Meia largura do menor lago, e quanto a margem dele ondula além do raio. */
const [MENOR_LAGO, ONDA_DA_MARGEM] = [3.6, 1.2]
/** Quanto de grama fica entre o lago e o que está no parque. */
const MARGEM_DO_LAGO = 1.5
/** Pedaço de pista menor que isto, cortado dos outros, é um toco no meio da grama: não se desenha. */
const MENOR_TRECHO = 14
/** De quanto em quanto se procura lugar para o lago. */
const PASSO_DA_PROCURA = 2.5

const prontos = new WeakMap()
/** O que há nos parques do estado: `{ trilhas, lagos, postes }`. O parque em que nada mudou devolve as mesmas peças. */
export function parquesDe(estado) {
  const { bairros } = estado
  const deTodos = { trilhas: [], lagos: [], postes: [] }
  for (const [vez, b] of bairros.entries()) {
    if (b.nivel || !usoDoBairro(estado, b).semCasa || areaDoContorno(b.contorno) < MENOR_PARQUE) continue
    const noMeio = oQueEstaNoMeio(estado, b, bairros.slice(vez + 1).filter((o) => !o.nivel))
    let feito = prontos.get(b)
    if (!feito || feito.noMeio.length !== noMeio.length || feito.noMeio.some((v, i) => v !== noMeio[i])) prontos.set(b, (feito = { noMeio, parque: umParque(b, noMeio) }))
    for (const k of Object.keys(deTodos)) deTodos[k].push(...feito.parque[k])
  }
  return deTodos
}

const seCruzam = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]

/** Ruas e rios que chegam até a pista de correr, construções e bairros contornados depois; a rua da beira não conta. */
function oQueEstaNoMeio(estado, b, porCima) {
  const caixa = caixaDosPontos(b.contorno)
  const entra = (via) => {
    const linha = linhaDaVia(via)
    return seCruzam(caixaDosPontos(linha, via.largura / 2), caixa) && amostrar(linha, 3).some(([x, y]) => dentroDoContorno(b.contorno, x, y) && beiraDe(b.contorno, x, y) + via.largura / 2 > PISTA_DO_PARQUE)
  }
  const altos = new Set(estado.bairros.filter((o) => o.nivel).map((o) => o.id))
  return [
    ...estado.ruas.filter(entra),
    ...estado.aguas.filter((a) => !a.lago && entra(a)),
    ...estado.casas.filter((c) => c[1] > caixa[0] - 20 && c[1] < caixa[2] + 20 && c[2] > caixa[1] - 20 && c[2] < caixa[3] + 20 && !altos.has(c[7]) && cantosDoLote(c).some(([x, y]) => dentroDoContorno(b.contorno, x, y))),
    ...porCima.filter((o) => seCruzam(caixaDosPontos(o.contorno), caixa) && cobre(o.contorno, b.contorno)),
  ]
}

/** O vizinho encosta na beira; quem cobre passa dela. */
const cobre = (o, p) => amostrar([...o, o[0]], 3).some(([x, y]) => dentroDoContorno(p, x, y) && beiraDe(p, x, y) > 1.5) || dentroDoContorno(o, ...meioDe(p))

/** `(x, y)` devolve quanto falta dali até a coisa mais perto; dentro dela, zero ou menos. */
function folgaAte(noMeio) {
  const contas = noMeio.map((v) => {
    if (Array.isArray(v)) {
      const P = cantosDoLote(v)
      return (x, y) => distanciaDoRetangulo(P, [x, y], [x + 0.01, y])
    }
    if (v.contorno) return (x, y) => (dentroDoContorno(v.contorno, x, y) ? 0 : beiraDe(v.contorno, x, y))
    const linha = linhaDaVia(v)
    return (x, y) => linha.slice(1).reduce((m, p, i) => Math.min(m, distanciaAoTrecho(x, y, ...linha[i], ...p)), Infinity) - v.largura / 2
  })
  return (x, y) => contas.reduce((m, f) => Math.min(m, f(x, y)), Infinity)
}
const meioDe = (p) => [0, 1].map((e) => p.reduce((s, q) => s + q[e], 0) / p.length)
const gira = (p) => Math.sign(p.reduce((s, a, i) => s + a[0] * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * a[1], 0))
const beiraDe = (p, x, y) => p.reduce((m, a, i) => Math.min(m, distanciaAoTrecho(x, y, ...a, ...p[(i + 1) % p.length])), Infinity)

function umParque(b, noMeio) {
  const [trilhas, postes] = [[], []]
  const volta = encolher(b.contorno, PISTA_DO_PARQUE)
  // Parque estreito demais: puxada para dentro, a volta sairia do outro lado ou viraria do avesso.
  if (!volta.every(([x, y]) => dentroDoContorno(b.contorno, x, y) && beiraDe(b.contorno, x, y) > MENOR_BEIRA) || gira(volta) !== gira(b.contorno)) return { trilhas, lagos: [], postes }
  const folga = folgaAte(noMeio)
  const livre = (p, q, r) => !noMeio.length || [0, 0.5, 1].every((t) => folga(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t) > r + 0.4)
  const risco = (p, q, r) => trilhas.push([...p, ...q].map(curto).concat(r))
  // Dois pontos por lado: com um só em cada quina a curva embarrigava por cima da calçada.
  const cantos = volta.flatMap((p, i) => [0.2, 0.8].map((t) => p.map((v, e) => v + (volta[(i + 1) % volta.length][e] - v) * t)))
  const linha = curva([...cantos, cantos[0]], 4)
  const daPista = pedacosLivres(linha, livre)
  linha.slice(1).forEach((q, i) => {
    if (!daPista[i]) return
    risco(linha[i], q, 0.95)
    if (i % 3 === 0) postes.push([curto(q[0]), curto(q[1]), sorte(b.semente, i) * 6.28, 4.4])
  })
  b.contorno.forEach((p, i) => {
    const q = b.contorno[(i + 1) % b.contorno.length]
    if (comprimento(q[0] - p[0], q[1] - p[1]) < 26) return
    const meio = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]
    const { x, y, d } = pontoMaisPerto(linha, ...meio)
    // Só o caminho que chega à pista; a ponta dele na calçada encosta na rua da beira de propósito.
    const comeco = meio.map((v, e) => v + (([x, y][e] - v) * Math.min(1, 6 / d)))
    if (linha.slice(1).some((v, k) => daPista[k] && distanciaAoTrecho(x, y, ...linha[k], ...v) < 0.1) && livre(comeco, [x, y], 0.7)) risco(meio, [x, y], 0.7)
  })
  const lago = noMeio.length ? lagoOndeCabe(b, volta, folga) : lagoNoMeio(b, volta)
  return { trilhas, lagos: lago ? [{ lago: true, p: lago }] : [], postes }
}

/** Que trechos da pista se desenham: os livres, em pedaços seguidos de tamanho que valha a pena. */
function pedacosLivres(linha, livre) {
  const sim = linha.slice(1).map((q, i) => livre(linha[i], q, 0.95))
  if (sim.every(Boolean)) return sim
  // Começa a contar num corte: a volta é fechada, e o pedaço que passa pela emenda é um só.
  const corte = sim.indexOf(false)
  let pedaco = []
  for (let k = 1; k <= sim.length; k += 1) {
    const i = (corte + k) % sim.length
    if (sim[i]) {
      pedaco.push(i)
      continue
    }
    if (pedaco.reduce((s, j) => s + comprimento(linha[j + 1][0] - linha[j][0], linha[j + 1][1] - linha[j][1]), 0) < MENOR_TRECHO) for (const j of pedaco) sim[j] = false
    pedaco = []
  }
  return sim
}

const margem = (b, [x, y], raio, ex = 1, ey = 1) => Array.from({ length: 22 }, (_, k) => {
  const a = (k / 22) * Math.PI * 2
  const r = raio * (0.9 + 0.1 * Math.sin(a * 2 + sorte(b.semente, 1) * 6) + 0.09 * Math.sin(a * 3 + sorte(b.semente, 2) * 6))
  return [curto(x + Math.cos(a) * r * ex), curto(y + Math.sin(a) * r * ey)]
})

/** O lago do parque inteiro livre: no meio, esticado para onde há mais parque. */
function lagoNoMeio(b, volta) {
  const meio = meioDe(volta)
  const raio = beiraDe(volta, ...meio) * 0.72
  if (raio < MENOR_LAGO || !dentroDoContorno(volta, ...meio)) return null
  const [x0, y0, x1, y1] = caixaDosPontos(volta)
  const estica = x1 - x0 > y1 - y0 ? [Math.min(1.7, (x1 - x0) / (y1 - y0)), 1] : [1, Math.min(1.7, (y1 - y0) / (x1 - x0))]
  // Num parque de três pontas o lago esticado passaria por cima da calçada: ele encolhe até caber na volta da pista.
  return [1, 0.8, 0.62, 0.48].map((cabe) => margem(b, meio, raio * cabe, ...estica)).find((m) => m.every((q) => dentroDoContorno(volta, ...q))) || null
}

/** O lago do parque com coisa dentro: no ponto mais longe de tudo, e só se sobra lugar para um lago. */
function lagoOndeCabe(b, volta, folga) {
  const [x0, y0, x1, y1] = caixaDosPontos(volta)
  const [mx, my] = meioDe(volta)
  let [melhor, raio, onde] = [-Infinity, 0, null]
  for (let y = y0; y <= y1; y += PASSO_DA_PROCURA) for (let x = x0; x <= x1; x += PASSO_DA_PROCURA) {
    if (!dentroDoContorno(volta, x, y)) continue
    const livre = Math.min(beiraDe(volta, x, y), folga(x, y) - MARGEM_DO_LAGO)
    // Entre dois lugares quase iguais, o mais perto do meio do parque.
    const nota = livre - comprimento(x - mx, y - my) * 0.08
    if (nota > melhor) [melhor, raio, onde] = [nota, livre / ONDA_DA_MARGEM, [x, y]]
  }
  return raio < MENOR_LAGO ? null : margem(b, onde, raio)
}
