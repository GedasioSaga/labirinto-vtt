/**
 * O TRÂNSITO: os carros que dão a volta no quarteirão, os que sobem no viaduto e o trem que para na estação. Cada volta
 * vira sempre à direita e fica rente ao quarteirão dela: duas voltas nunca se cruzam, então ninguém bate sem precisar de
 * conta nenhuma. A rota sai das vias; `noTransito` diz onde cada carro está num instante.
 */
import { Blocos, caixaDosPontos, comprimento, curto, distanciaAoTrecho, medirLinha, sorte } from '../contas.js'
import { faixaDaVolta, faixaDeFora, voltasDasRuas } from './malha.js'
import { CLASSES, linhaDaVia } from './vias.js'

const CARROS = {
  moderna: ['sedaCinza', 'hatchVinho', 'sedaAzul', 'onibus', 'sedaBranco', 'taxi', 'hatchMusgo', 'furgao', 'sedaCinza', 'viatura', 'sedaBranco', 'caminhao'],
  scifi: ['capsulaClara', 'capsulaAmbar', 'capsulaClara', 'capsulaMar'],
}
const VAGAO = { moderna: 'vagao', scifi: 'vagaoDeVidro' }
/** Quadrados de um vagão ao outro, vagões por trem, quadrados por segundo e segundos parado na estação. */
const [PASSO_DO_VAGAO, VAGOES, VELOCIDADE_DO_TREM, NA_ESTACAO] = [8.8, 4, 5, 6]
/** Um carro a cada tantos quadrados de volta. */
const UM_CARRO_A_CADA = 100
const VOLTA_MINIMA = 50
/** Do eixo da avenida até a faixa de dentro, que é a do viaduto. */
const FAIXA_DE_DENTRO = 1.65
/** Rua que acaba a menos disto da beira do mapa segue para fora dele: o carro sai e entra por ali. */
const NA_BEIRA = 0.8
/** Quanto a rota anda além da beira, para o carro sair inteiro em vez de sumir no meio. */
const POR_FORA = 5
/** O carro mais comprido passa isto do ponto em que a rota o põe. */
const FOLGA_DO_CARRO = 5
/** O viaduto sobe do chão: a esta distância do pé dele o carro já está em cima. */
const JA_SUBIU = 3
/** Sozinho no viaduto, o carro faz o retorno antes de chegar à rua de baixo. */
const RETORNO_NO_ALTO = 5

const prontas = new WeakMap()
/** As rotas do estado: `{ pecas: [[nome, quadrados atrás]], linha, caixa, velocidade, fase, volta, z, altos, tapam, paradas, some }`. */
export function transitoDoEstado(estado) {
  let guardado = prontas.get(estado.ruas)
  if (!guardado || guardado.elevadas !== estado.elevadas) {
    const rotas = [...voltas(estado), ...noViaduto(estado), ...trens(estado)].map((r) => ({ ...r, caixa: caixaDosPontos(r.linha, FOLGA_DO_CARRO + (r.some ? POR_FORA : 0)).map(curto) }))
    prontas.set(estado.ruas, (guardado = { elevadas: estado.elevadas, rotas }))
  }
  return guardado.rotas
}

const naBeiraDoMapa = ({ largura, altura }) => (x, y) => Math.min(x, y, largura - x, altura - y) < NA_BEIRA
const peca = (estado, ...q) => CARROS[estado.tema][Math.floor(sorte(...q) * CARROS[estado.tema].length)]

function voltas(estado) {
  const trechos = new Blocos(24)
  for (const r of estado.ruas) {
    const l = linhaDaVia(r)
    for (let i = 1; i < l.length; i += 1) trechos.por(caixaDosPontos([l[i - 1], l[i]], 6), { a: l[i - 1], b: l[i], pista: CLASSES[r.classe].pista })
  }
  const noMapa = (x, y) => x > 0 && y > 0 && x < estado.largura && y < estado.altura
  /** Nenhum ponto da volta pode sair do asfalto. */
  const naPista = (linha) => {
    const { total, em } = medirLinha(linha)
    for (let s = 0; s < total; s += 2) {
      const [x, y] = em(s)
      if (noMapa(x, y) && !trechos.perto([x, y, x, y]).some((t) => distanciaAoTrecho(x, y, ...t.a, ...t.b) <= t.pista)) return false
    }
    return true
  }
  return voltasDasRuas(estado.ruas, naBeiraDoMapa(estado)).flatMap((volta) => {
    // Em volta da ilha da rotatória o carro andaria na contramão.
    if (!volta.aberta && volta.meias.every((m) => m.rua.classe === 'rotatoria') && gira(volta.meias.flatMap((m) => m.pontos)) > 0) return []
    const linha = faixaDaVolta(volta, faixaDeFora)
    if (!linha) return []
    const { total } = medirLinha(linha)
    if (total < VOLTA_MINIMA || !naPista(linha)) return []
    const inteira = total + (volta.aberta ? POR_FORA * 2 : 0)
    const [x, y] = linha[0].map((v) => Math.round(v * 4))
    const velocidade = curto(1.6 + sorte(x, y) * 1.1)
    return carrosNaVolta(Math.max(1, Math.round(total / UM_CARRO_A_CADA)), inteira, velocidade, (k) => ({ nome: peca(estado, x, y, k), acaso: sorte(y, k) }))
      .map((r) => ({ ...r, linha, z: 0, some: volta.aberta }))
  })
}

/** `quantos` carros repartidos numa volta de `inteira` quadrados, com um pouco de acaso entre um e outro. */
function carrosNaVolta(quantos, inteira, velocidade, sortear) {
  return Array.from({ length: quantos }, (_, k) => {
    const { nome, acaso } = sortear(k)
    return { pecas: [[nome, 0]], velocidade, volta: curto(inteira), fase: curto(((k + acaso * 0.4) / quantos) * (inteira / velocidade)) }
  })
}

const gira = (p) => p.reduce((s, a, i) => s + a[0] * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * a[1], 0)

/**
 * Quem sobe o viaduto. Por cima de uma avenida reta, os carros da faixa de dentro dela sobem e descem; no que o mestre
 * puxou por outro lugar, dois carros vão e voltam lá em cima.
 */
function noViaduto(estado) {
  const naBeira = naBeiraDoMapa(estado)
  return estado.elevadas.filter((v) => v.classe === 'viaduto').flatMap((v) => {
    const pontas = linhaDaVia(v)
    const [p, q] = [pontas[0], pontas[pontas.length - 1]]
    const perto = (linha, [x, y]) => linha.slice(1).some((b, i) => distanciaAoTrecho(x, y, ...linha[i], ...b) < 1.2)
    const tapam = estado.elevadas.filter((o) => o.z > v.z).flatMap((o) => faixaPorCima(linhaDaVia(o), o.largura, pontas))
    const rua = estado.ruas.find((r) => r.classe === 'avenida' && r.p.length === 2 && r.p.every((c) => naBeira(...c)) && perto(r.p, p) && perto(r.p, q))
    if (!rua) return idaEVolta(estado, v, tapam)
    const [a, b] = rua.p
    const l = comprimento(b[0] - a[0], b[1] - a[1])
    const [ux, uy] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]
    const lugar = ([x, y]) => (x - a[0]) * ux + (y - a[1]) * uy
    const [s0, s1] = [lugar(p), lugar(q)].sort((m, n) => m - n)
    return [1, -1].flatMap((mao) => {
      const d = FAIXA_DE_DENTRO * mao
      const ida = [a, b].map(([x, y]) => [curto(x - uy * d), curto(y + ux * d)])
      const altos = [mao > 0 ? [s0, s1] : [l - s1, l - s0]].map(([de, ate]) => [curto(de + JA_SUBIU), curto(ate - JA_SUBIU)])
      return carrosNaVolta(3, l + POR_FORA * 2, 2.8, (k) => ({ nome: CARROS[estado.tema][(k * 5 + (mao > 0 ? 0 : 3)) % CARROS[estado.tema].length], acaso: sorte(k, mao, 5) }))
        .map((r) => ({ ...r, linha: mao > 0 ? ida : [...ida].reverse(), z: v.z, altos, tapam, some: true }))
    })
  })
}

function idaEVolta(estado, v, tapam) {
  const linha = linhaDaVia(v)
  const { total, em } = medirLinha(linha)
  if (total < VOLTA_MINIMA) return []
  const n = Math.max(1, Math.round(total / 6))
  const meio = Array.from({ length: n + 1 }, (_, k) => em(RETORNO_NO_ALTO + ((total - RETORNO_NO_ALTO * 2) * k) / n))
  const volta = faixaDaVolta({ aberta: false, meias: [{ rua: v, juntos: true, pontos: meio }, { rua: v, juntos: false, pontos: [...meio].reverse() }] }, faixaDeFora)
  if (!volta) return []
  const inteira = medirLinha(volta).total
  const [x, y] = volta[0].map(Math.round)
  return carrosNaVolta(2, inteira, 2.8, (k) => ({ nome: peca(estado, x, y, k, 6), acaso: sorte(x, k) })).map((r) => ({ ...r, linha: volta, z: v.z, altos: [[-1, curto(inteira) + 1]], tapam }))
}

/** Os pedaços da via mais alta perto de onde ela cruza a de baixo: ali o carro passa por baixo. */
function faixaPorCima(linha, largura, deBaixo) {
  const pedacos = []
  const longe = (x, y) => deBaixo.slice(1).reduce((m, b, i) => Math.min(m, distanciaAoTrecho(x, y, ...deBaixo[i], ...b)), Infinity)
  for (let i = 1; i < linha.length; i += 1) {
    const [p, q] = [linha[i - 1], linha[i]]
    const l = comprimento(q[0] - p[0], q[1] - p[1])
    if (!l) continue
    const [ux, uy] = [(q[0] - p[0]) / l, (q[1] - p[1]) / l]
    for (let s = 0; s <= l; s += 4) {
      const [x, y] = [p[0] + ux * s, p[1] + uy * s]
      if (longe(x, y) > 9) continue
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
    const volta = fecha ? total : total + comprido + POR_FORA * 2 + 20
    const paradas = (v.estacoes || []).map((s) => curto((s + comprido / 2 + (fecha ? 0 : POR_FORA)) % volta)).sort((a, b) => a - b)
    const quantos = Math.max(1, Math.round(total / 700))
    const ciclo = volta / VELOCIDADE_DO_TREM + paradas.length * NA_ESTACAO
    return Array.from({ length: quantos }, (_, k) => ({ pecas: Array.from({ length: VAGOES }, (_v, i) => [VAGAO[estado.tema], i * PASSO_DO_VAGAO]), linha, velocidade: VELOCIDADE_DO_TREM, fase: curto((k / quantos) * ciclo), z: v.z, altos: [[-POR_FORA - 1, total + POR_FORA + 1]], paradas, volta: curto(volta), some: !fecha }))
  })
}

const medidas = new WeakMap()
const medidaDe = (rota) => {
  let m = medidas.get(rota)
  if (!m) medidas.set(rota, (m = medirLinha(rota.linha)))
  return m
}

/** Quanto o primeiro andou no segundo `t`: entre duas paradas ele sai devagar e chega devagar. */
function quantoAndou({ velocidade, fase, paradas, volta }, t) {
  if (!paradas || !paradas.length) return ((t + fase) * velocidade) % volta
  let resto = (t + fase) % (volta / velocidade + paradas.length * NA_ESTACAO)
  for (let k = 0; k < paradas.length; k += 1) {
    const l = k + 1 < paradas.length ? paradas[k + 1] - paradas[k] : volta - paradas[k] + paradas[0]
    if (resto < NA_ESTACAO) return paradas[k]
    resto -= NA_ESTACAO
    const dura = l / velocidade
    if (resto < dura) {
      const u = resto / dura
      return (paradas[k] + l * (u - (Math.sin(u * Math.PI * 2) / (Math.PI * 2)) * 0.9)) % volta
    }
    resto -= dura
  }
  return paradas[0]
}

/** Os carros de uma rota no segundo `t`: `{ peca, x, y, giro, z, tapam }`; `z` 0 é quem está no chão. */
export function noTransito(rota, t) {
  const { total, em: naLinha } = medidaDe(rota)
  const s = quantoAndou(rota, t) - (rota.some ? POR_FORA : 0)
  /** A rota que sai do mapa segue reta para fora dele. */
  const em = (v) => {
    if (!rota.some) return naLinha((v + total) % total)
    const fora = v < 0 ? -v : v - total
    if (fora <= 0) return naLinha(v)
    const [p, q] = v < 0 ? [naLinha(0), naLinha(1)] : [naLinha(total), naLinha(total - 1)]
    return p.map((c, e) => c + (c - q[e]) * fora)
  }
  const lugares = []
  for (const [nome, atras] of rota.pecas) {
    let onde = s - atras
    if (!rota.some) onde = (onde + total) % total
    else if (onde < -POR_FORA || onde > total + POR_FORA) continue
    const [[ax, ay], [bx, by]] = [em(onde - 0.9), em(onde + 0.9)]
    const alto = Boolean(rota.altos && rota.altos.some(([de, ate]) => onde > de && onde < ate))
    lugares.push({ peca: nome, x: (ax + bx) / 2, y: (ay + by) / 2, giro: Math.atan2(by - ay, bx - ax), z: alto ? rota.z : 0, tapam: alto ? rota.tapam : undefined })
  }
  return lugares
}

/** As rotas que passam pela janela `[x0, y0, x1, y1]`: a cidade cheia tem milhares, e a tela vê poucas. */
export const rotasNaJanela = (rotas, [x0, y0, x1, y1]) => rotas.filter(({ caixa: c }) => c[0] < x1 && c[2] > x0 && c[1] < y1 && c[3] > y0)
export const carrosNaJanela = (rotas, t, janela) => rotasNaJanela(rotas, janela).flatMap((r) => noTransito(r, t))
