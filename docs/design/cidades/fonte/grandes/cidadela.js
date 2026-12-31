/**
 * A CIDADELA NO MORRO: o morro em degraus dentro da cidade, o castelo grande em cima e a avenida larga e reta que leva até
 * ele, com arcos de través, árvores e o canal ao lado.
 */
import { aguaEm, campoDoEstado } from '../agua.js'
import { comprimento, curto, dentroDoContorno, entre, pontoMaisPerto, sorte } from '../contas.js'
import { partesDaMuralha } from '../muralha.js'
import { deFabrica, faixa, intocaveis, liga, medida, meioDasCasas, opcoes, quadrados, ruasPerto } from './controles.js'
import { anelDaCidade } from './muros.js'
import { pondoEm, torre } from './pecasDeGuerra.js'
import { daqui } from './solidos.js'

export const ESCOLHAS_DA_CIDADELA = [
  medida('raio', 'Tamanho do morro', [18, 46, 1], 28, { aVista: true, dizer: (v) => quadrados(v * 2) }),
  medida('degraus', 'Degraus', [1, 5, 1], 3, { aVista: true }),
  opcoes('topo', 'Em cima', [['castelo', 'Castelo'], ['templo', 'Templo'], ['jardim', 'Jardim']], 'castelo', { aVista: true }),
  opcoes('chao', 'O morro é de', [['grama', 'Grama'], ['laje', 'Laje'], ['rocha', 'Rocha']], 'grama'),
  opcoes('telha', 'Telhado', [['ardosia', 'Azul'], ['telha', 'Vermelho'], ['verdete', 'Verde'], ['ouro', 'Dourado']], 'ardosia'),
  liga('casas', 'Casas nos degraus', 'Em fila, viradas para fora', true),
  liga('avenida', 'Avenida reta', 'Do pé do morro até o portão', true, { aVista: true }),
  medida('larga', 'Largura da avenida', [5, 14, 1], 8, { dizer: quadrados }),
  liga('arcos', 'Arcos na avenida', 'De través, a cada quarteirão', true),
  liga('canal', 'Canal ao lado', 'Reto, com beira de pedra', true),
  faixa('onde', 'Onde na cidade', ['No meio', 'Na beira'], 0.5),
]
const DE_FABRICA = deFabrica(ESCOLHAS_DA_CIDADELA)
const [MEIO_CANAL, MAIOR_AVENIDA, ENTRE_ARCOS] = [1.6, 190, 26]
const ALTO_DO_DEGRAU = 2.6
const canalDe = (e) => e.larga / 2 + MEIO_CANAL + 1.6

export function assentar(estado, escolhas) {
  const e = { ...DE_FABRICA, ...escolhas }
  const anel = anelDaCidade(estado)
  const campo = campoDoEstado(estado, false)
  const proibido = intocaveis(estado)
  const [cx, cy] = meioDasCasas(estado, anel)
  const linha = anel && [...anel.p, anel.p[0]]
  const longe = Math.max(30, ...estado.casas.filter((_, k) => k % 7 === 0).map((c) => comprimento(c[1] - cx, c[2] - cy)))
  let achado = null
  for (const aperto of [1, 0.82, 0.66]) {
    const R = Math.round(e.raio * aperto)
    for (let y = R + 6; y < estado.altura - R - 6; y += 5) for (let x = R + 6; x < estado.largura - R - 6; x += 5) {
      if (anel && (!dentroDoContorno(anel.p, x, y) || pontoMaisPerto(linha, x, y).d < R + 4)) continue
      if (campo && aguaEm(campo, x, y) > -R - 4) continue
      if (proibido.some(([a, b, r]) => comprimento(a - x, b - y) < r + R + 2)) continue
      const d = comprimento(x - cx, y - cy) / longe
      const nota = Math.abs(d - 0.12 - e.onde * 0.75) * 60 + ruasPerto(estado, x, y, R) * 5 + sorte(estado.semente, x, y) * 3
      if (!achado || nota < achado.nota) achado = { nota, x, y, R }
    }
    if (achado) break
  }
  if (!achado) return null
  const { x, y, R } = achado
  const alvo = paraOnde(estado, anel, x, y, R, [cx, cy], proibido, campo)
  const g = alvo ? Math.atan2(alvo[1] - y, alvo[0] - x) : Math.atan2(cy - y, cx - x)
  const em = daqui(x, y, g)
  const fim = alvo ? comprimento(alvo[0] - x, alvo[1] - y) : 0
  const comAvenida = e.avenida && fim > R + 16
  const roda = Array.from({ length: 24 }, (_, k) => [x + Math.cos((k / 24) * Math.PI * 2) * (R + 1.5), y + Math.sin((k / 24) * Math.PI * 2) * (R + 1.5)])
  const eixo = comAvenida ? [em(R * 0.9, 0), em(fim, 0)].map((v) => v.map(curto)) : null
  const canal = eixo && e.canal ? [em(R + 3, canalDe(e)), em(fim - 5, canalDe(e))].map((v) => v.map(curto)) : null
  return {
    posta: { x, y, g: curto(g), r: R, eixo, canal },
    chao: [roda],
    formas: canal ? [{ faz: 'agua', p: canal, raio: MEIO_CANAL, beira: 'cais' }] : [],
    linhas: eixo ? [[eixo, e.larga / 2 + 1.4], ...(canal ? [[canal, MEIO_CANAL + 1]] : [])] : [],
  }
}

/** O portão a que a avenida leva: longe o bastante para ela ser comprida, sem monumento, praça nem água no caminho. */
function paraOnde(estado, anel, x, y, R, [cx, cy], proibido, campo) {
  const portoes = anel ? partesDaMuralha(estado, anel).portoes.map((p) => [p.x, p.y]) : []
  const voltas = Array.from({ length: 24 }, (_, k) => [x + Math.cos((k / 24) * Math.PI * 2) * MAIOR_AVENIDA, y + Math.sin((k / 24) * Math.PI * 2) * MAIOR_AVENIDA])
  const livre = ([ax, ay], deMuro) => {
    const l = comprimento(ax - x, ay - y)
    const [ux, uy] = [(ax - x) / l, (ay - y) / l]
    let ate = R
    for (let s = R; s < Math.min(l, MAIOR_AVENIDA); s += 2) {
      const [px, py] = [x + ux * s, y + uy * s]
      const barrado = px < 8 || py < 8 || px > estado.largura - 8 || py > estado.altura - 8 || (anel && !deMuro && !dentroDoContorno(anel.p, px + ux * 4, py + uy * 4)) || (campo && aguaEm(campo, px, py) > -6) || proibido.some(([a, b, r]) => comprimento(a - px, b - py) < r + 6)
      if (barrado) break
      ate = s
    }
    return ate
  }
  const pelosPortoes = portoes.map((p) => ({ p, ate: livre(p, true), l: comprimento(p[0] - x, p[1] - y) })).filter((v) => v.ate > v.l - 5 && v.l > R + 30).sort((a, b) => Math.abs(a.l - 110) - Math.abs(b.l - 110))
  if (pelosPortoes.length) return pelosPortoes[0].p
  const soltas = voltas.map((p) => {
    const ate = livre(p, false)
    const l = comprimento(p[0] - x, p[1] - y)
    const paraOMeio = ((p[0] - x) * (cx - x) + (p[1] - y) * (cy - y)) / (l * (comprimento(cx - x, cy - y) || 1))
    return { p: [x + ((p[0] - x) / l) * ate, y + ((p[1] - y) / l) * ate], nota: ate + paraOMeio * 40, ate }
  }).filter((v) => v.ate > R + 18).sort((a, b) => b.nota - a.nota)
  return soltas.length ? soltas[0].p : null
}

/** As árvores dos dois lados da avenida e nos degraus. */
export function enfeites({ posta, ...escolhas }, _virada, copa) {
  const e = { ...DE_FABRICA, ...escolhas }
  const o = []
  if (posta.eixo) {
    const [[ax, ay], [bx, by]] = posta.eixo
    const l = comprimento(bx - ax, by - ay)
    const [ux, uy] = [(bx - ax) / l, (by - ay) / l]
    for (let s = 6; s < l - 4; s += 5.2) for (const lado of [-1, 1]) {
      const v = lado * (e.larga / 2 - 0.9)
      o.push(copa(ax + ux * s - uy * v, ay + uy * s + ux * v, 0.95, sorte(151, Math.round(s), lado)))
    }
  }
  return o
}

export function pecas({ posta, ...escolhas }) {
  const e = { ...DE_FABRICA, ...escolhas }
  const { x, y, g, r: R, eixo } = posta
  const o = []
  const por = pondoEm(o, x, y, g)
  if (eixo) aAvenida(o, eixo, e, g)
  // Cada degrau é um paredão de pedra com o chão dele por cima.
  const n = e.degraus
  const doTopo = R * entre(0.74 - n * 0.055, 0.46, 0.7)
  const raioDe = (k) => (n === 1 ? doTopo + 3 : R - ((R - doTopo) * k) / (n - 1))
  const contorno = (r, k, folga = 0) => Array.from({ length: 40 }, (_, i) => {
    const a = (i / 40) * Math.PI * 2
    const torto = 1 + (Math.sin(a * 3 + x + k) * 0.035 + Math.sin(a * 5 + y * 2 + k * 2) * 0.025) * (e.chao === 'laje' ? 0.2 : 1)
    return [x + Math.cos(a) * (r * torto - folga), y + Math.sin(a) * (r * torto - folga)].map(curto)
  })
  const pisos = { grama: { m: 'grama', c: [124, 142, 80] }, laje: { m: 'laje', c: [186, 178, 160] }, rocha: { m: 'rocha' } }[e.chao]
  for (let k = 0; k < n; k += 1) {
    const r = raioDe(k)
    o.push({ f: 'mancha', p: contorno(r, k), z0: 0, z1: ALTO_DO_DEGRAU, m: e.chao === 'rocha' ? 'rocha' : 'pedra', c: e.chao === 'rocha' ? [146, 136, 118] : [158, 150, 134], passa: true, sombra: 0.5, borda: 1.8 })
    o.push({ f: 'mancha', p: contorno(r, k, 1), z0: 0, z1: 0, ...pisos, c: (pisos.c || [156, 146, 128]).map((v) => v + k * 7), passa: true, semSombra: true, ...(k < n - 1 ? { borda: curto(r - raioDe(k + 1) + R * 0.12) } : null) })
    // A mureta na beira do paredão.
    const muro = contorno(r, k, 0.5)
    o.push({ f: 'faixa', p: [...muro, muro[0]], a: 0.5, z0: 0, z1: 0.5, m: 'laje', liso: true, passa: true })
    if (e.casas && k < n - 1) casasNoDegrau(o, por, r - 1.2, raioDe(k + 1), k, e)
    if (e.casas && n === 1) casasNoDegrau(o, por, r - 1.2, doTopo - 1, k, e)
  }
  // A escadaria: do pé até o portão de cima, em lances, com o patamar em cada degrau.
  const fim = doTopo - 1.5
  const largo = Math.min(5.4, e.larga * 0.7)
  por('caixa', (R + 2.5 + fim) / 2, 0, { a: R + 2.5 - fim, b: largo + 1.4, z0: 0, z1: 1, m: 'pedra', passa: true })
  for (let u = R + 2.3; u > fim; u -= 0.62) por('caixa', u - 0.3, 0, { a: 0.6, b: largo, z0: 0, z1: 0.18, m: 'laje', liso: true, passa: true, c: [176, 168, 150].map((v) => v + (1 - (u - fim) / (R + 2.5 - fim)) * 36) })
  for (const lado of [-1, 1]) por('caixa', (R + 2.5 + fim) / 2, lado * (largo / 2 + 0.45), { a: R + 2.5 - fim, b: 0.6, z0: 0, z1: 0.9, m: 'laje', liso: true, passa: true })
  ;({ castelo, templo, jardim })[e.topo](por, doTopo - 2, e)
  return o
}

function casasNoDegrau(o, por, fora, dentro, k, e) {
  const fundo = fora - dentro
  if (fundo < 4) return
  const r = (fora + dentro) / 2 + 0.2
  const cada = 5.4
  const n = Math.floor((r * Math.PI * 2) / cada)
  for (let i = 0; i < n; i += 1) {
    const a = ((i + 0.5) / n) * Math.PI * 2
    // A escadaria e o largo dela ficam livres.
    if (Math.abs(Math.sin(a) * r) < 5.2 && Math.cos(a) > 0) continue
    const h = sorte(161, i, k)
    if (h < 0.14) continue
    const [u, v] = [Math.cos(a) * r, Math.sin(a) * r]
    const b = Math.min(fundo - 1.4, 3.2 + sorte(162, i, k) * 1.6)
    por('caixa', u, v, { g: a + Math.PI / 2, a: 3.6 + h, b, z0: 0, z1: 2.4, m: e.telha, aguas: 2, passa: true, c: h < 0.5 ? undefined : [138 + h * 22, 76 + h * 16, 60] })
    if (h > 0.6) por('caixa', u + Math.cos(a) * 0.4, v + Math.sin(a) * 0.4, { g: a, a: 0.6, b: 0.6, z0: 0, z1: 1.4, m: 'pedraEscura' })
  }
}

/** O castelo: pátio de laje, muro com torres nas quinas, o corpo grande no fundo, a torre alta e a capela. */
function castelo(por, r, e) {
  const [a, b] = [r * 1.5, r * 1.4]
  const m = 'pedra'
  por('caixa', 0, 0, { a, b, z0: 0, z1: 1, m, fiada: 0.9, borda: 1.4 })
  por('caixa', 0, 0, { a: a - 2, b: b - 2, z0: 0, z1: 0, m: 'laje', semSombra: true })
  for (const lado of [-1, 1]) por('caixa', 0, lado * (b / 2), { a, b: 1.6, z0: 0, z1: 5, m })
  por('caixa', -a / 2, 0, { a: 1.6, b, z0: 0, z1: 5, m })
  for (const lado of [-1, 1]) por('caixa', a / 2, lado * (b / 4 + 1), { a: 1.6, b: b / 2 - 2, z0: 0, z1: 5, m })
  ameias(por, a, b)
  const [t, alto] = [entre(r * 0.17, 1.8, 3.6), 12]
  for (const u of [-1, 1]) for (const v of [-1, 1]) torre(por, (u * a) / 2, (v * b) / 2, t, { alta: alto, chapeu: e.telha })
  // O portão, com as duas torres dele.
  for (const lado of [-1, 1]) torre(por, a / 2 + 0.3, lado * 2.9, t * 0.72, { alta: 8, chapeu: e.telha })
  por('caixa', a / 2, 0, { a: 2, b: 3.6, z0: 0, z1: 4, m: 'laje' })
  // O corpo grande.
  por('caixa', -a * 0.2, 0, { a: a * 0.4, b: b * 0.56, z0: 0, z1: 12, m, borda: 0.6 })
  por('caixa', -a * 0.2, 0, { a: a * 0.4 - 0.6, b: b * 0.56 - 0.6, z0: 0, z1: 2, m: e.telha, aguas: 4 })
  por('caixa', a * 0.02, -b * 0.3, { a: a * 0.5, b: b * 0.17, z0: 0, z1: 5, m: e.telha, aguas: 2 })
  por('caixa', a * 0.02, b * 0.3, { a: a * 0.5, b: b * 0.17, z0: 0, z1: 5, m: e.telha, aguas: 2 })
  torre(por, -a * 0.2, 0, r * 0.22, { alta: 9, chapeu: e.telha })
  for (const v of [-1, 1]) torre(por, -a * 0.02, v * b * 0.26, r * 0.11, { alta: 7, chapeu: e.telha })
  // O pátio: o poço e o lajeado em roda.
  por('roda', a * 0.26, 0, { a: r * 0.17, z0: 0, z1: 0, m: 'laje', c: [204, 194, 170], semSombra: true })
  por('roda', a * 0.26, 0, { a: 1, z0: 0, z1: 0.8, m: 'pedra' })
  por('roda', a * 0.26, 0, { a: 0.62, z0: 0, z1: 0, m: 'agua', c: [70, 104, 112] })
}
function ameias(por, a, b) {
  for (let u = -a / 2 + 1; u < a / 2; u += 1.5) for (const v of [-b / 2 - 0.55, b / 2 + 0.55]) por('caixa', u, v, { a: 0.8, b: 0.46, z0: 0, z1: 0.8, m: 'laje', liso: true })
  for (let v = -b / 2 + 1; v < b / 2; v += 1.5) for (const u of [-a / 2 - 0.55, a / 2 + 0.55]) if (u < 0 || Math.abs(v) > 3) por('caixa', u, v, { a: 0.46, b: 0.8, z0: 0, z1: 0.8, m: 'laje', liso: true })
}

/** O templo: três degraus de mármore, a fila de colunas em volta e o telhado comprido. */
function templo(por, r, e) {
  const [a, b] = [r * 1.5, r * 0.94]
  for (let k = 0; k < 3; k += 1) por('caixa', 0, 0, { a: a + 3 - k, b: b + 3 - k, z0: 0, z1: 0.5, m: 'marmore', c: [206 + k * 8, 200 + k * 8, 186 + k * 8] })
  por('caixa', -0.4, 0, { a: a - 3, b: b - 3.6, z0: 0, z1: 7, m: 'marmore' })
  por('caixa', -0.4, 0, { a: a - 1.6, b: b - 2, z0: 6, z1: 8, m: e.telha, aguas: 2 })
  for (let u = -a / 2 + 0.5; u <= a / 2; u += 1.9) for (const v of [-b / 2 + 0.3, b / 2 - 0.3]) por('roda', u, v, { a: 0.46, z0: 0, z1: 6, m: 'marmore', liso: true })
  for (let v = -b / 2 + 1.8; v < b / 2 - 1; v += 1.9) for (const u of [-a / 2 + 0.5, a / 2 - 0.2]) por('roda', u, v, { a: 0.46, z0: 0, z1: 6, m: 'marmore', liso: true })
  for (const lado of [-1, 1]) por('roda', a / 2 + 3, lado * 3, { a: 0.8, z0: 0, z1: 1.6, m: 'bronze' })
}

/** O jardim: canteiros em cruz, o espelho d'água e as sebes. */
function jardim(por, r) {
  por('roda', 0, 0, { a: r * 0.92, z0: 0, z1: 0, m: 'laje', c: [204, 194, 168], semSombra: true })
  for (const giro of [0.785, 2.356, 3.927, 5.498]) {
    const [u, v] = [Math.cos(giro) * r * 0.5, Math.sin(giro) * r * 0.5]
    por('caixa', u, v, { a: r * 0.54, b: r * 0.54, z0: 0, z1: 0.6, m: 'grama', c: [84, 116, 58] })
    por('caixa', u, v, { a: r * 0.4, b: r * 0.4, z0: 0, z1: 0, m: 'grama', c: [140, 158, 86], semSombra: true })
    for (let k = 0; k < 9; k += 1) por('ovo', u + ((k % 3) - 1) * r * 0.13, v + (Math.floor(k / 3) - 1) * r * 0.13, { a: 0.42, b: 0.42, z0: 0, z1: 0.4, m: 'pano', c: [[206, 92, 96], [226, 180, 84], [186, 128, 182]][k % 3] })
  }
  por('roda', 0, 0, { a: r * 0.24, z0: 0, z1: 0.6, m: 'marmore' })
  por('roda', 0, 0, { a: r * 0.24 - 0.7, z0: 0, z1: 0, m: 'agua', c: [92, 146, 158], semSombra: true })
  por('roda', 0, 0, { a: r * 0.07, z0: 0, z1: 2, m: 'marmore' })
}

/** A avenida: o lajeado claro com a faixa do meio, os meios-fios e os arcos. */
function aAvenida(o, eixo, e, g) {
  const [[ax, ay], [bx, by]] = eixo
  const l = comprimento(bx - ax, by - ay)
  const por = pondoEm(o, ax, ay, g)
  const chao = { z0: 0, z1: 0, chao: true, semSombra: true }
  por('caixa', l / 2, 0, { ...chao, a: l, b: e.larga + 1.2, m: 'laje', c: [150, 143, 128], fiada: 0.6 })
  por('caixa', l / 2, 0, { ...chao, a: l, b: e.larga - 0.4, m: 'laje', c: [196, 187, 166] })
  por('caixa', l / 2, 0, { ...chao, a: l, b: e.larga * 0.22, m: 'laje', c: [172, 150, 124], fiada: 0.7 })
  if (!e.arcos) return
  for (let s = ENTRE_ARCOS * 0.7; s < l - 8; s += ENTRE_ARCOS) {
    for (const lado of [-1, 1]) por('caixa', s, lado * (e.larga / 2 + 0.3), { a: 2.6, b: 1.8, z0: 0, z1: 6, m: 'pedra' })
    por('caixa', s, 0, { a: 1.9, b: e.larga + 2, z0: 3, z1: 7.5, m: 'laje', c: [206, 198, 180], passa: true })
    por('caixa', s, 0, { a: 0.7, b: e.larga + 1, z0: 0, z1: 0.7, m: 'laje', liso: true, c: [224, 217, 200], passa: true })
    por('roda', s, 0, { a: 0.62, z0: 0, z1: 1.2, m: 'ouro', passa: true })
  }
}
