/**
 * A MODERNA E A SCI-FI NUM FORMATO DA CIDADE: o plano é o mesmo das outras (`formatos/planos.js`), com quadra maior, rua larga
 * e rio de largura certa. Os quarteirões saem das próprias ruas: o que sobra entre elas, medido numa malha, é um bairro.
 */
import { Blocos, amostrar, caixaDosPontos, comprimento, curto, distanciaAoTrecho, entre, enxugar, medirLinha, mistura, pontoMaisPerto } from '../contas.js'
import { areaDaVolta, cortarLinha, malhaDe, voltasDaMalha } from '../formatos/contorno.js'
import { planoDoFormato, secoNoPlano } from '../formatos/planos.js'
import { sorteioDe } from '../formatos/sorteio.js'
import { criarVias, ligarGrupos } from '../formatos/vias.js'
import { ESCOLHAS_DE_HOJE, comOJeito } from './bairroDeHoje.js'
import { PASSEIO, encolher, estadoDeHoje } from './gestosDeHoje.js'
import { USOS } from './lotes.js'
import { marDasVoltas } from './mar.js'
import { ALTURA_DO_NIVEL, CLASSES } from './vias.js'

const VOLTA = Math.PI * 2
/** Nestes a cidade toma o mapa inteiro, como na de sempre; nos outros há campo ou mar em volta. */
const MAPA_CHEIO = ['rio', 'volta']
/** Do lado do mapa, quanto é cidade em cada um que não o enche. */
const PARTE_DA_CIDADE = { circulos: 0.5, peninsula: 0.6 }
/** Da rua da margem até a água, e do limite da cidade até a rua de fora. */
const [CAIS, BEIRA] = [CLASSES.rua.largura / 2 + 2, 6]
/** A quina do quarteirão fica debaixo da calçada: assim a frente do lote cai inteira dentro dele. */
const NA_CALCADA = 2.5
const MENOR_QUADRA = 300
/** A rua em roda vira lados retos: prédio nenhum acompanha uma curva. */
const RETIFICA = 1.5
const TOCO = 60
/** Raio do meio da cidade: a rotatória da moderna, e na sci-fi o anel por fora da plataforma. Os outros círculos têm rotatória nos dois. */
const ROTATORIA = 12
const MEIO = { moderna: ROTATORIA, scifi: 44 }
const [RAIO_DA_PLATAFORMA, RAIO_DAS_OUTRAS, ATE_AS_OUTRAS] = [40, 25.5, 71]
const FABRICA_DAS_PLATAFORMAS = 4

/** Os usos de cada tema, do que fica perto do meio ao que fica longe, com o peso de cada um. */
const ONDE = {
  moderna: [[0.24, [['centro', 5], ['moradia', 1]]], [0.55, [['moradia', 4], ['comercio', 3], ['casas', 2], ['parque', 1], ['centro', 0.6]]], [9, [['casas', 6], ['moradia', 1.6], ['comercio', 1.2], ['parque', 1.2], ['fabrica', 0.9]]]],
  scifi: [[0.24, [['gasto', 3], ['torres', 3]]], [0.55, [['torres', 3], ['cupulas', 3], ['gasto', 2], ['parque', 0.8]]], [9, [['cupulas', 5], ['gasto', 1.6], ['torres', 1.6], ['parque', 1.2], ['usina', 0.5], ['porto', 0.5]]]],
}
/** Só a quadra grande recebe estes. */
const GRANDES = { fabrica: 2100, usina: 2300, porto: 2100, parque: 1000 }

/** A mesma conta lida de uma grade pronta: a distância até um rio de quinhentos trechos se pergunta um milhão de vezes. */
function naGrade(f, L, A, folga = 40) {
  const passo = Math.max(5, L / 240)
  const [n, m] = [Math.ceil((L + folga * 2) / passo) + 2, Math.ceil((A + folga * 2) / passo) + 2]
  const v = new Float32Array(n * m)
  for (let j = 0; j < m; j += 1) for (let i = 0; i < n; i += 1) v[j * n + i] = f(i * passo - folga, j * passo - folga)
  return (x, y) => {
    const [u, w] = [entre((x + folga) / passo, 0, n - 1.001), entre((y + folga) / passo, 0, m - 1.001)]
    const [i, j] = [Math.floor(u), Math.floor(w)]
    const k = j * n + i
    return mistura(mistura(v[k], v[k + 1], u - i), mistura(v[k + n], v[k + n + 1], u - i), w - j)
  }
}

export function planoDeHojeNoFormato({ tema, formato, semente, area, jeito, unicos }) {
  const { q, h } = sorteioDe(semente)
  const cheio = MAPA_CHEIO.includes(formato)
  // Do formato só entra o que vale aqui: castelo, canal em anel, lago e muralha são das outras cidades.
  const doPlano = { ...jeito, castelo: false, anel: false, lago: false, muralhas: 0, campo: 0 }
  const contas = { q, h, jeito: doPlano, deHoje: MEIO[tema] }
  const lado = Math.sqrt(area)
  const medida = planoDoFormato(formato, { R: 100, ...contas })
  // Cheio, o mapa é o miolo do plano: a volta de fora da cidade passa pelas quinas dele.
  const R = cheio ? lado * 0.79 : 100 * Math.sqrt(area / PARTE_DA_CIDADE[formato] / (medida.L * medida.A))
  const plano = planoDoFormato(formato, { R, ...contas })
  const [L, A] = cheio ? [Math.round(lado * 1.07), Math.round(lado / 1.07)] : [plano.L, plano.A]
  const [ox, oy] = [(plano.L - L) / 2, (plano.A - A) / 2]
  const daqui = (p) => p.map(([x, y]) => [x - ox, y - oy])
  const dentro = (x, y) => plano.nucleos.reduce((m, n) => Math.max(m, n.f(x + ox, y + oy)), -999)
  const seco = naGrade((x, y) => secoNoPlano(plano, x + ox, y + oy), L, A)
  const noMapa = (x, y, folga = 0) => Math.min(x, y, L - x, A - y) + folga

  let e = { ...estadoDeHoje(tema, L, A, semente), ...(jeito ? { jeito } : null) }
  const elevadas = []
  /** O número da próxima coisa; quem o pega guarda antes de refazer o estado. */
  const id = () => {
    e = { ...e, proximo: e.proximo + 1 }
    return e.proximo - 1
  }
  const guardar = (lista, coisa) => {
    const n = id()
    e = { ...e, [lista]: [...e[lista], { id: n, ...coisa }] }
    return n
  }
  aguas()
  const meios = plano.nucleos.filter((n) => n.praca && n.traca.rumo !== undefined).map((n) => daqui([n.praca])[0])
  const novasVias = () => criarVias(() => e, por, { colada: 19, liga: 20, naAgua: (p) => -seco(...p), trocar })
  let vias = novasVias()
  asRuas()
  tirarSoltas()
  ligarOQueSobrou()
  if (tema === 'scifi') plataformas()
  bairros()
  if (jeito?.trilho ?? true) trilho()
  if (tema === 'scifi' && (jeito?.escudo ?? true)) escudos()
  return { estado: { ...e, elevadas }, unicos }

  function aguas() {
    if (plano.base === 'agua') {
      // O mar é o que não é terra, com o rio que sai nele; passa por fora da moldura.
      const m = malhaDe([-30, -30, L + 30, A + 30], 4, (x, y) => -seco(x, y))
      const mar = marDasVoltas(voltasDaMalha(m))
      if (mar) guardar('aguas', mar)
    }
    for (const a of plano.aguas) if (a.eixo) for (const { p } of cortarLinha(daqui(a.eixo), (x, y) => noMapa(x, y, a.meia + 24), 6)) guardar('aguas', { p: enxugar(p, 0.4).map((v) => v.map(curto)), largura: curto(a.meia * 2), classe: 'rio', ...(plano.base === 'agua' ? { noMar: true } : null) })
  }

  function trocar(rua, pedacos) {
    e = { ...e, ruas: e.ruas.filter((r) => r !== rua) }
    for (const p of pedacos) por(rua, p)
  }

  function por({ largura, classe = largura >= 4.5 ? 'avenida' : 'rua' }, pontos) {
    guardar('ruas', { p: enxugar(pontos, RETIFICA).map((p) => p.map(curto)), largura: CLASSES[classe].largura, classe, chao: tema === 'scifi' ? 'canal' : 'asfalto', reta: true })
  }

  function asRuas() {
    const raios = meios.map((_, k) => (k ? ROTATORIA : MEIO[tema]))
    for (const [n, [x, y]] of meios.entries()) if (raios[n] === ROTATORIA) por({ classe: 'rotatoria' }, Array.from({ length: 29 }, (_, k) => [x + Math.cos((k / 28) * VOLTA) * ROTATORIA, y + Math.sin((k / 28) * VOLTA) * ROTATORIA]))
    const foraDaRoda = (x, y) => meios.reduce((m, [px, py], k) => Math.min(m, comprimento(px - x, py - y) - raios[k]), 999)
    const beira = (f) => (x, y) => Math.min(f(x, y) - BEIRA, seco(x, y) - CAIS)
    const doNucleo = (n) => (x, y) => n.f(x + ox, y + oy)
    // A marginal: corre com a água e, onde a cidade acaba dentro do mapa, com a borda dela.
    for (const f of formato === 'circulos' ? plano.nucleos.map(doNucleo) : [dentro]) {
      for (const v of voltasDaMalha(malhaDe([-8, -8, L + 8, A + 8], Math.max(3, L / 240), beira(f)))) {
        if (Math.abs(areaDaVolta(v)) > 700) for (const { p } of cortarLinha([...v, v[0]], (x, y) => noMapa(x, y), 3)) vias.por(p, { largura: 3 }, { inteira: true })
      }
    }
    const naTela = (x, y) => Math.min(noMapa(x, y), foraDaRoda(x, y))
    for (const a of plano.avenidas) vias.por(daqui(a.p), { largura: 5 }, { corte: naTela, nasAguas: true })
    const todas = plano.nucleos.flatMap((n) => n.traca.ruas.map((r) => ({ n, ...r })))
    for (const larga of [true, false]) for (const { n, p, avenida, sai, largura } of todas) {
      if (Boolean(avenida) !== larga) continue
      const daCidade = beira(doNucleo(n))
      const corte = larga ? (x, y) => Math.min(naTela(x, y), sai && n.f(x + ox, y + oy) < -8 ? 99 : n.f(x + ox, y + oy) - BEIRA) : (x, y) => Math.min(naTela(x, y), daCidade(x, y))
      vias.por(daqui(p), { largura }, { corte, nasAguas: larga })
    }
  }

  /** O toco de marginal que a quina do mapa separou do resto não leva a lugar nenhum. */
  function tirarSoltas() {
    const toca = (r, o) => amostrar(r.p, 2).some(([x, y]) => pontoMaisPerto(o.p, x, y).d < (o.largura + r.largura) / 2)
    e = { ...e, ruas: e.ruas.filter((r) => medirLinha(r.p).total > TOCO || e.ruas.some((o) => o !== r && toca(r, o))) }
  }

  /** A cunha entre dois rios e a margem que nenhuma avenida alcançou ganham a ponte ou a rua que falta. */
  function ligarOQueSobrou() {
    vias = novasVias()
    const naRoda = (x, y) => meios.some(([px, py], k) => comprimento(px - x, py - y) < (k ? ROTATORIA : MEIO[tema]) + 2)
    const molha = (a, b) => amostrar([a, b], 2).some((p) => seco(...p) < 0)
    ligarGrupos(vias, { serve: (x, y) => seco(x, y) > CAIS - 2 && noMapa(x, y) > 1, livre: (x, y) => !naRoda(x, y), rua: (a, b) => ({ classe: molha(a, b) ? 'avenida' : 'rua' }) })
    const soltas = vias.soltas()
    if (soltas.size) e = { ...e, ruas: e.ruas.filter((r) => !soltas.has(r.id)) }
  }

  /** Cada pedaço de chão entre as ruas é um quarteirão; o uso vem da distância até o meio. */
  function bairros() {
    // A rua conta 3 de largura aqui: com passo maior que isto a diagonal da malha pularia por cima dela e juntaria dois quarteirões.
    const passo = 2
    const perto = new Blocos(8)
    for (const r of e.ruas) for (let i = 1; i < r.p.length; i += 1) perto.por(caixaDosPontos([r.p[i - 1], r.p[i]], r.largura / 2 + passo * 1.5), { a: r.p[i - 1], b: r.p[i], r: r.largura / 2 - NA_CALCADA })
    const livre = (x, y) => {
      let d = Math.min(dentro(x, y) - 1, noMapa(x, y) - 0.4, seco(x, y) - 2)
      if (d > 0) for (const s of perto.perto([x, y, x, y])) d = Math.min(d, distanciaAoTrecho(x, y, ...s.a, ...s.b) - s.r)
      return d
    }
    const lajes = e.bairros.length
    for (const v of voltasDaMalha(malhaDe([-passo, -passo, L + passo, A + passo], passo, livre))) {
      const a = areaDaVolta(v)
      if (a < MENOR_QUADRA) continue
      const k = e.bairros.length
      const caixa = caixaDosPontos(v)
      const [x, y] = [(caixa[0] + caixa[2]) / 2, (caixa[1] + caixa[3]) / 2]
      const longe = Math.min(...[...(meios.length ? meios : [[L / 2, A / 2]])].map(([px, py]) => comprimento(px - x, py - y))) / (plano.raio * (meios.length > 1 ? 0.62 : 0.8))
      const uso = sortearUso(longe, a, Math.round(x * 7) + Math.round(y) * 131)
      const escolhas = comOJeito({ ...ESCOLHAS_DE_HOJE, altura: curto(USOS[tema][uso].altura + q(1300 + k) * 0.24), verde: curto(0.35 + h(1300 + k * 3) * 0.45), idade: curto(0.1 + h(1301 + k * 3) * 0.6), espaco: ['casas', 'cupulas'].includes(uso) ? 0.05 : 0 }, jeito)
      guardar('bairros', { semente: Math.floor(h(1302 + k * 3) * 1e6), uso, contorno: enxugar(v, 0.7).map((p) => p.map(curto)), vazios: [], escolhas })
    }
    // As plataformas vêm por cima: na lista elas ficam depois do chão.
    e = { ...e, bairros: [...e.bairros.slice(lajes), ...e.bairros.slice(0, lajes)] }
  }

  function sortearUso(longe, a, k) {
    const pesos = ONDE[tema].find(([ate]) => longe < ate)[1].filter(([uso]) => a > (GRANDES[uso] || 0))
    let v = h(1200 + (k % 9973)) * pesos.reduce((s, [, peso]) => s + peso, 0)
    return pesos.find(([, peso]) => (v -= peso) <= 0)?.[0] ?? pesos[0][0]
  }

  /** A plataforma do centro e as que ficam em volta dela, cada uma ligada por uma passarela. */
  function plataformas() {
    const quantas = jeito?.plataformas ?? FABRICA_DAS_PLATAFORMAS
    if (!quantas) return
    const [x, y] = meios[0] || daqui([plano.nucleos[0].praca || [plano.L / 2, plano.A / 2]])[0]
    const roda = (px, py, r, n, giro) => Array.from({ length: n }, (_, k) => [curto(px + Math.cos(giro + (k / n) * VOLTA) * r), curto(py + Math.sin(giro + (k / n) * VOLTA) * r)])
    const cabe = (p) => p.every(([px, py]) => dentro(px, py) > 6 && seco(px, py) > 6 && noMapa(px, py) > 6)
    const alto = (contorno, uso, nivel, k) => {
      const bairro = guardar('bairros', { semente: Math.floor(h(1400 + k) * 1e6), uso, contorno, vazios: [], escolhas: comOJeito({ ...ESCOLHAS_DE_HOJE, altura: USOS.scifi[uso].altura }, jeito), nivel })
      const volta = encolher(contorno, PASSEIO)
      elevadas.push({ id: id(), p: [...volta, volta[0]], largura: 2.6, classe: 'passarela', reta: true, z: ALTURA_DO_NIVEL[nivel] + 0.02, nivel, passeio: true, bairro })
    }
    const doMeio = roda(x, y, RAIO_DA_PLATAFORMA, 8, VOLTA / 16)
    if (!cabe(doMeio)) return
    alto(doMeio, 'torres', 2, 0)
    const quina = Math.cos(VOLTA / 16)
    for (let k = 0; k < quantas - 1; k += 1) {
      const giro = h(1410) * VOLTA + (k / (quantas - 1)) * VOLTA
      const em = (r) => [curto(x + Math.cos(giro) * r), curto(y + Math.sin(giro) * r)]
      const contorno = roda(...em(ATE_AS_OUTRAS), RAIO_DAS_OUTRAS, 8, giro + VOLTA / 16)
      if (!cabe(contorno)) continue
      alto(contorno, k % 3 === 1 ? 'cupulas' : 'torres', 1, k + 1)
      elevadas.push({ id: id(), p: [em(RAIO_DA_PLATAFORMA * quina - PASSEIO), em(ATE_AS_OUTRAS - RAIO_DAS_OUTRAS * quina + PASSEIO)], largura: CLASSES.passarela.largura, classe: 'passarela', reta: true, z: ALTURA_DO_NIVEL[2] + 0.05, ate: ALTURA_DO_NIVEL[1] + 0.05, niveis: [2, 1] })
    }
  }

  /** O trem passa por cima da avenida mais comprida que não cruza a roda do centro. */
  function trilho() {
    const lajes = e.bairros.filter((b) => b.nivel).map((b) => caixaDosPontos(b.contorno, 3))
    const serve = ({ p }) => !lajes.some((c) => amostrar(p, 4).some(([x, y]) => x > c[0] && x < c[2] && y > c[1] && y < c[3]))
    const [via] = e.ruas.filter((r) => r.classe === 'avenida' && serve(r)).map((r) => ({ r, total: medirLinha(r.p).total })).sort((a, b) => b.total - a.total)
    if (!via || via.total < 60) return
    const paradas = Math.max(1, Math.round(via.total / 190))
    elevadas.push({ id: id(), p: via.r.p, largura: CLASSES.trilho.largura, classe: 'trilho', reta: true, z: tema === 'scifi' ? 3.2 : CLASSES.trilho.z, estacoes: Array.from({ length: paradas }, (_, k) => curto(via.total * ((k + 0.5) / paradas))) })
  }

  /** Um escudo por cidade: nos círculos, um em cada; onde ela enche o mapa, em volta do meio. */
  function escudos() {
    const [x, y] = meios[0] || [L / 2, A / 2]
    const doMeio = (px, py) => Math.min(L, A) * 0.4 - comprimento(px - x, py - y)
    const quais = cheio ? [doMeio] : formato === 'circulos' ? plano.nucleos.map((n) => (px, py) => n.f(px + ox, py + oy) + 7) : [(px, py) => Math.min(dentro(px, py) + 5, seco(px, py) - 1.5)]
    for (const f of quais) for (const v of voltasDaMalha(malhaDe([0, 0, L, A], 5, (px, py) => Math.min(f(px, py), noMapa(px, py) - 5)))) {
      if (areaDaVolta(v) > 1500) guardar('muralhas', { p: enxugar(v, 1.6).map((p) => p.map(curto)), largura: 1.6, fechada: true })
    }
  }
}
