/**
 * O TRÂNSITO: os carros que dão a volta no quarteirão, os que sobem no viaduto e o trem que para na estação. Cada volta
 * vira sempre à direita e fica rente ao quarteirão dela: duas voltas nunca se cruzam, então ninguém bate sem precisar de
 * conta nenhuma. A rota sai das vias; `noTransito` diz onde cada carro está num instante.
 */
import { Blocos, caixaDosPontos, comprimento, curto, distanciaAoTrecho, medirLinha, sorte } from '../contas.js'
import { CLASSES, linhaDaVia } from './vias.js'

const CARROS = {
  moderna: ['sedaCinza', 'hatchVinho', 'sedaAzul', 'onibus', 'sedaBranco', 'taxi', 'hatchMusgo', 'furgao', 'sedaCinza', 'viatura', 'sedaBranco', 'caminhao'],
  scifi: ['capsulaClara', 'capsulaAmbar', 'capsulaClara', 'capsulaMar'],
}
const VAGAO = { moderna: 'vagao', scifi: 'vagaoDeVidro' }
/** Quadrados de um vagão ao outro, vagões por trem, quadrados por segundo e segundos parado na estação. */
const [PASSO_DO_VAGAO, VAGOES, VELOCIDADE_DO_TREM, NA_ESTACAO] = [8.8, 4, 5, 6]
/** Um carro a cada tantos quadrados de volta. */
const UM_CARRO_A_CADA = 90
const VOLTA_MINIMA = 50
/** Do eixo da avenida até a faixa de dentro, que é a do viaduto. */
const FAIXA_DE_DENTRO = 1.65

const prontas = new WeakMap()
/** As rotas do estado: `{ pecas: [[nome, quadrados atrás]], linha, velocidade, fase, z, altos, tapam, paradas }`. */
export function transitoDoEstado(estado) {
  let guardado = prontas.get(estado.ruas)
  if (!guardado || guardado.elevadas !== estado.elevadas || guardado.bairros !== estado.bairros) prontas.set(estado.ruas, (guardado = { elevadas: estado.elevadas, bairros: estado.bairros, rotas: [...voltas(estado), ...noViaduto(estado), ...trens(estado)] }))
  return guardado.rotas
}

function voltas(estado) {
  const trechos = new Blocos(24)
  for (const r of estado.ruas) {
    const l = linhaDaVia(r)
    for (let i = 1; i < l.length; i += 1) trechos.por(caixaDosPontos([l[i - 1], l[i]], 6), { a: l[i - 1], b: l[i], c: CLASSES[r.classe] })
  }
  const maisPerto = (x, y) => {
    let melhor = null
    for (const t of trechos.perto([x - 1, y - 1, x + 1, y + 1])) {
      const d = distanciaAoTrecho(x, y, ...t.a, ...t.b)
      if (!melhor || d < melhor.d) melhor = { d, t }
    }
    return melhor
  }
  const rotas = []
  for (const b of estado.bairros) {
    if (b.nivel) continue
    const linha = voltaDoBairro(b.contorno, maisPerto)
    if (!linha) continue
    const { total } = medirLinha(linha)
    if (total < VOLTA_MINIMA) continue
    const quantos = Math.min(3, Math.max(1, Math.round(total / UM_CARRO_A_CADA)))
    const velocidade = curto(1.6 + sorte(b.contorno[0][0], b.contorno[0][1]) * 1.1)
    for (let k = 0; k < quantos; k += 1) {
      const lista = CARROS[estado.tema]
      const nome = lista[Math.floor(sorte(b.contorno[0][0], b.contorno[0][1], k) * lista.length)]
      rotas.push({ pecas: [[nome, 0]], linha, velocidade, fase: curto(((k + sorte(b.contorno[0][1], k) * 0.4) / quantos) * (total / velocidade)), z: 0 })
    }
  }
  return rotas
}

/** A volta por dentro da faixa mais perto do quarteirão, no sentido do relógio; `null` se um lado dele não é rua. */
function voltaDoBairro(contorno, maisPerto) {
  const area = contorno.reduce((s, a, i) => s + a[0] * contorno[(i + 1) % contorno.length][1] - contorno[(i + 1) % contorno.length][0] * a[1], 0)
  const p = area > 0 ? contorno : [...contorno].reverse()
  const lados = []
  for (let i = 0; i < p.length; i += 1) {
    const [a, b] = [p[i], p[(i + 1) % p.length]]
    const l = comprimento(b[0] - a[0], b[1] - a[1])
    if (l < 0.6) continue
    const [ux, uy] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]
    const via = maisPerto((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
    if (!via || via.d > 1.6) return null
    const { c } = via.t
    const juntos = (via.t.b[0] - via.t.a[0]) * ux + (via.t.b[1] - via.t.a[1]) * uy > 0
    const d = juntos ? c.mao : -c.contramao
    lados.push({ a: [a[0] - uy * d, a[1] + ux * d], b: [b[0] - uy * d, b[1] + ux * d], ux, uy })
  }
  if (lados.length < 3) return null
  const quinas = lados.map((s, i) => {
    const q = lados[(i + lados.length - 1) % lados.length]
    const det = q.ux * s.uy - q.uy * s.ux
    if (Math.abs(det) < 0.2) return [(q.b[0] + s.a[0]) / 2, (q.b[1] + s.a[1]) / 2]
    const t = ((s.a[0] - q.b[0]) * s.uy - (s.a[1] - q.b[1]) * s.ux) / det
    return [q.b[0] + q.ux * t, q.b[1] + q.uy * t]
  })
  const linha = []
  quinas.forEach((c, i) => {
    const [a, b] = [quinas[(i + quinas.length - 1) % quinas.length], quinas[(i + 1) % quinas.length]]
    const [la, lb] = [comprimento(a[0] - c[0], a[1] - c[1]) || 1, comprimento(b[0] - c[0], b[1] - c[1]) || 1]
    const r = Math.min(3.4, la / 2, lb / 2)
    const [de, ate] = [[c[0] + ((a[0] - c[0]) / la) * r, c[1] + ((a[1] - c[1]) / la) * r], [c[0] + ((b[0] - c[0]) / lb) * r, c[1] + ((b[1] - c[1]) / lb) * r]]
    for (const t of [0, 0.25, 0.5, 0.75, 1]) linha.push([0, 1].map((e) => curto((1 - t) ** 2 * de[e] + 2 * t * (1 - t) * c[e] + t * t * ate[e])))
  })
  linha.push(linha[0])
  // Nenhum ponto da volta pode sair do asfalto.
  const { total, em } = medirLinha(linha)
  for (let s = 0; s < total; s += 2) {
    const [x, y] = em(s)
    const via = maisPerto(x, y)
    if (!via || via.d > via.t.c.pista) return null
  }
  return linha
}

/** Quem anda pela faixa de dentro da avenida sobe e desce o viaduto que corre em cima dela. */
function noViaduto(estado) {
  const rotas = []
  for (const v of estado.elevadas) {
    if (v.classe !== 'viaduto') continue
    const pontas = linhaDaVia(v)
    const [p, q] = [pontas[0], pontas[pontas.length - 1]]
    const perto = (linha, [x, y]) => linha.slice(1).some((b, i) => distanciaAoTrecho(x, y, ...linha[i], ...b) < 1.2)
    const rua = estado.ruas.find((r) => r.classe === 'avenida' && r.p.length === 2 && perto(r.p, p) && perto(r.p, q))
    if (!rua) continue
    const [a, b] = rua.p
    const l = comprimento(b[0] - a[0], b[1] - a[1])
    const [ux, uy] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]
    const lugar = ([x, y]) => (x - a[0]) * ux + (y - a[1]) * uy
    const [s0, s1] = [lugar(p), lugar(q)].sort((m, n) => m - n)
    const tapam = estado.elevadas.filter((o) => o.z > v.z).flatMap((o) => faixaPorCima(linhaDaVia(o), o.largura, a, b))
    for (const mao of [1, -1]) {
      const d = FAIXA_DE_DENTRO * mao
      const ida = [a, b].map(([x, y]) => [curto(x - uy * d), curto(y + ux * d)])
      const altos = mao > 0 ? [[curto(s0 + 3), curto(s1 - 3)]] : [[curto(l - s1 + 3), curto(l - s0 - 3)]]
      const lista = CARROS[estado.tema]
      for (let k = 0; k < 3; k += 1) rotas.push({ pecas: [[lista[(k * 5 + (mao > 0 ? 0 : 3)) % lista.length], 0]], linha: mao > 0 ? ida : ida.reverse(), velocidade: 2.8, fase: curto(((k + sorte(k, mao, 5) * 0.4) / 3) * (l / 2.8)), z: v.z, altos, tapam, some: true })
    }
  }
  return rotas
}

/** Os pedaços da via mais alta perto de onde ela cruza a de baixo: ali o carro passa por baixo. */
function faixaPorCima(linha, largura, a, b) {
  const pedacos = []
  for (let i = 1; i < linha.length; i += 1) {
    const [p, q] = [linha[i - 1], linha[i]]
    const l = comprimento(q[0] - p[0], q[1] - p[1])
    if (!l) continue
    const [ux, uy] = [(q[0] - p[0]) / l, (q[1] - p[1]) / l]
    for (let s = 0; s <= l; s += 4) {
      const [x, y] = [p[0] + ux * s, p[1] + uy * s]
      if (distanciaAoTrecho(x, y, ...a, ...b) > 9) continue
      const [m, w] = [2.2, largura / 2]
      pedacos.push([[x - ux * m - uy * w, y - uy * m + ux * w], [x + ux * m - uy * w, y + uy * m + ux * w], [x + ux * m + uy * w, y + uy * m - ux * w], [x - ux * m + uy * w, y - uy * m - ux * w]].map((c) => c.map(curto)))
    }
  }
  return pedacos
}

function trens(estado) {
  return estado.elevadas.filter((v) => v.classe === 'trilho').flatMap((v) => {
    const linha = linhaDaVia(v)
    const { total } = medirLinha(linha)
    if (total < 60) return []
    const comprido = PASSO_DO_VAGAO * (VAGOES - 1)
    const fecha = comprimento(linha[0][0] - linha[linha.length - 1][0], linha[0][1] - linha[linha.length - 1][1]) < 0.5
    const volta = fecha ? total : total + comprido + 30
    const paradas = (v.estacoes || []).map((s) => curto((s + comprido / 2) % volta)).sort((a, b) => a - b)
    const quantos = Math.max(1, Math.round(total / 700))
    const ciclo = volta / VELOCIDADE_DO_TREM + paradas.length * NA_ESTACAO
    return Array.from({ length: quantos }, (_, k) => ({ pecas: Array.from({ length: VAGOES }, (_v, i) => [VAGAO[estado.tema], i * PASSO_DO_VAGAO]), linha, velocidade: VELOCIDADE_DO_TREM, fase: curto((k / quantos) * ciclo), z: v.z, altos: [[0, total]], paradas, volta: curto(volta), some: !fecha }))
  })
}

const medidas = new WeakMap()
const medidaDe = (rota) => {
  let m = medidas.get(rota)
  if (!m) medidas.set(rota, (m = medirLinha(rota.linha)))
  return m
}

/** Quanto o primeiro andou no segundo `t`: entre duas paradas ele sai devagar e chega devagar. */
function quantoAndou({ velocidade, fase, paradas, volta }, t, total) {
  const inteira = volta || total
  if (!paradas || !paradas.length) return ((t + fase) * velocidade) % inteira
  let resto = (t + fase) % (inteira / velocidade + paradas.length * NA_ESTACAO)
  for (let k = 0; k < paradas.length; k += 1) {
    const l = k + 1 < paradas.length ? paradas[k + 1] - paradas[k] : inteira - paradas[k] + paradas[0]
    if (resto < NA_ESTACAO) return paradas[k]
    resto -= NA_ESTACAO
    const dura = l / velocidade
    if (resto < dura) {
      const u = resto / dura
      return (paradas[k] + l * (u - (Math.sin(u * Math.PI * 2) / (Math.PI * 2)) * 0.9)) % inteira
    }
    resto -= dura
  }
  return paradas[0]
}

/** Os carros de uma rota no segundo `t`: `{ peca, x, y, giro, z, tapam }`; `z` 0 é quem está no chão. */
export function noTransito(rota, t) {
  const m = medidaDe(rota)
  const { total } = m
  const s = quantoAndou(rota, t, total)
  const lugares = []
  for (const [peca, atras] of rota.pecas) {
    let onde = s - atras
    if (!rota.some) onde = (onde + total) % total
    // Fora da beira do mapa o carro não existe.
    else if (onde < 0 || onde > total) continue
    const em = (v) => m.em(rota.some ? Math.min(total, Math.max(0, v)) : (v + total) % total)
    const [[ax, ay], [bx, by]] = [em(onde - 0.9), em(onde + 0.9)]
    const [x, y] = [(ax + bx) / 2, (ay + by) / 2]
    const alto = Boolean(rota.altos && rota.altos.some(([de, ate]) => onde > de && onde < ate))
    lugares.push({ peca, x, y, giro: Math.atan2(by - ay, bx - ax), z: alto ? rota.z : 0, tapam: alto ? rota.tapam : undefined })
  }
  return lugares
}
