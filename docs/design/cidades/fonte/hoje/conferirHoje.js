/** As regras das cidades de hoje, contadas uma a uma. Tudo tem de dar zero; quem roda é o teste e a folha de provas. */
import { Blocos, amostrar, caixaDosPontos, comprimento, cruzamentoDosTrechos, dentroDoContorno, distanciaDoRetangulo, retangulosSeTocam, varrerContorno, varrerLinha } from '../contas.js'
import { ENCOSTADOS, montarTerreno } from './bairroDeHoje.js'
import { cenaDeHoje } from './cenaDeHoje.js'
import { lotesNaFaixa, lotesSemAcesso } from './gestosDeHoje.js'
import { cantosDoLote, usoDoBairro } from './lotes.js'
import { CLASSES, alturaDaVia, andarNaLinha, linhaDaVia, longeDaVia, niveisDaVia } from './vias.js'

/**
 * Quarteirão vazio é onde caberia uma casa com folga e não há nenhuma. Tira com menos de 12 de largura, dessas que uma
 * diagonal deixa na beira do mapa, não conta: ela fica de jardim, porque o menor lote tem 11,4 de fundo.
 */
const CABERIA = [10, 13]

export function conferirHoje(estado) {
  const niveis = new Map(estado.bairros.map((b) => [b.id, b.nivel || 0]))
  const nivelDe = (c) => niveis.get(c[7]) || 0
  const lotes = new Blocos(24)
  let sobrepostas = 0
  for (const c of estado.casas) {
    const P = cantosDoLote(c)
    const caixa = caixaDosPontos(P)
    for (const o of lotes.perto(caixa)) if (o.nivel === nivelDe(c) && retangulosSeTocam(P, o.P, ENCOSTADOS - 0.02)) sobrepostas += 1
    lotes.por(caixa, { P, nivel: nivelDe(c) })
  }
  let [naRua, sobAlta, naAgua, sobPlataforma] = [0, 0, 0, 0]
  const T = montarTerreno(estado, { casas: [] })
  for (const c of estado.casas) {
    if (nivelDe(c)) continue
    const P = cantosDoLote(c)
    for (const s of T.segs.perto(caixaDosPontos(P))) if (distanciaDoRetangulo(P, s.a, s.b) < s.r - 0.03) s.via ? (naRua += 1) : (sobAlta += 1)
    if (T.lagos.some((l) => P.some(([x, y]) => dentroDoContorno(l.p, x, y))) || estado.aguas.some((a) => !a.lago && distanciaDaLinha(P, linhaDaVia(a)) < a.largura / 2)) naAgua += 1
    if (T.lajes.some((l) => P.some(([x, y]) => dentroDoContorno(l.p, x, y)))) sobPlataforma += 1
  }
  // Torre de plataforma cortada pelo trilho que passa por cima da laje.
  for (const v of estado.elevadas) if (!v.passeio) for (const nivel of niveisDaVia(v)) if (nivel) sobAlta += lotesNaFaixa(estado, linhaDaVia(v), v.largura / 2, nivel).length
  const lagos = lagosErrados(estado, lotes)
  return { casas: estado.casas.length, faltas: { sobrepostas, naRua, sobAlta, naAgua, sobPlataforma, ...lagos, semAcesso: lotesSemAcesso(estado).length, viadutoNoAr: viadutosNoAr(estado), passarelaNoAr: passarelasNoAr(estado), quarteiraoVazio: quarteiroesVazios(estado) } }
}

/** Os lagos dos parques não estão no estado, só na cena: nenhum pode cair em cima de construção, de rua ou do rio. */
function lagosErrados(estado, lotes) {
  let [lagoNoLote, lagoNaRua] = [0, 0]
  for (const { lago, mar, p } of cenaDeHoje(estado).aguas) {
    if (!lago || mar) continue
    const beira = amostrar([...p, p[0]], 1)
    if (lotes.perto(caixaDosPontos(p)).some((l) => !l.nivel && (beira.some(([x, y]) => dentroDoContorno(l.P, x, y)) || l.P.some(([x, y]) => dentroDoContorno(p, x, y))))) lagoNoLote += 1
    if ([...estado.ruas, ...estado.aguas.filter((v) => !v.lago)].some((v) => beira.some(([x, y]) => longeDaVia(v, x, y) < v.largura / 2) || amostrar(linhaDaVia(v), 2).some(([x, y]) => dentroDoContorno(p, x, y)))) lagoNaRua += 1
  }
  return { lagoNoLote, lagoNaRua }
}

/** Passarela com uma ponta na altura de uma plataforma que não está ali. */
const passarelasNoAr = (estado) => estado.elevadas.filter((v) => v.niveis && [v.p[0], v.p[v.p.length - 1]].some(([x, y], i) => v.niveis[i] && !estado.bairros.some((b) => b.nivel === v.niveis[i] && dentroDoContorno(b.contorno, x, y)))).length

/** Viaduto de pé errado: ponta longe do chão, ponta em cima de construção ou sem passar por cima de rua nenhuma. */
function viadutosNoAr(estado) {
  let erros = 0
  for (const v of estado.elevadas) {
    if (v.classe !== 'viaduto') continue
    const linha = linhaDaVia(v)
    const { total } = andarNaLinha(linha)
    if (alturaDaVia(v, 0, total) > 0.05 || alturaDaVia(v, total, total) > 0.05) erros += 1
    for (const [x, y] of [linha[0], linha[linha.length - 1]]) {
      if (estado.aguas.some((a) => !a.lago && longeDaVia(a, x, y) < a.largura / 2)) erros += 1
      if (estado.casas.some((c) => !niveisDe(estado, c) && Math.abs(c[1] - x) < 40 && Math.abs(c[2] - y) < 40 && distanciaDoRetangulo(cantosDoLote(c), [x, y], [x + 0.01, y]) < v.largura / 2)) erros += 1
    }
  }
  return erros
}
const distanciaDaLinha = (P, linha) => linha.reduce((m, p, i) => (i ? Math.min(m, distanciaDoRetangulo(P, linha[i - 1], p)) : m), Infinity)
const niveisDe = (estado, c) => (estado.bairros.find((b) => b.id === c[7]) || {}).nivel || 0

/** Quantas ruas passam por baixo do viaduto. */
export function ruasEmbaixo(estado, viaduto) {
  const l = linhaDaVia(viaduto)
  return estado.ruas.filter((r) => {
    const m = linhaDaVia(r)
    return l.slice(1).some((b, i) => m.slice(1).some((d, j) => cruzamentoDosTrechos(l[i], b, m[j], d)))
  }).length
}

/** Malha de meio quadrado por bairro: o que não é rua, água nem laje, em manchas; cada mancha onde caberia uma casa tem de ter uma. */
function quarteiroesVazios(estado) {
  let vazios = 0
  const casasDe = new Map()
  for (const c of estado.casas) casasDe.set(c[7], [...(casasDe.get(c[7]) || []), c])
  const lajes = estado.bairros.filter((b) => b.nivel).map((b) => b.contorno)
  for (const bairro of estado.bairros) {
    if (usoDoBairro(estado, bairro).semCasa || bairro.vazios.length) continue
    if (bairro.nivel) {
      vazios += casasDe.has(bairro.id) ? 0 : 1
      continue
    }
    const [x0, y0, x1, y1] = caixaDosPontos(bairro.contorno)
    const M = { x0: Math.floor(x0), y0: Math.floor(y0) }
    M.L = (Math.ceil(x1) - M.x0) * 2
    M.A = (Math.ceil(y1) - M.y0) * 2
    M.m = new Uint8Array(M.L * M.A)
    varrerContorno(M, bairro.contorno, (k) => { M.m[k] = 1 })
    const perto = (v) => linhaDaVia(v).some(([x, y]) => x > x0 - 60 && x < x1 + 60 && y > y0 - 60 && y < y1 + 60) || longeDaVia(v, (x0 + x1) / 2, (y0 + y1) / 2) < comprimento(x1 - x0, y1 - y0)
    for (const v of [...estado.ruas, ...estado.elevadas, ...estado.aguas.filter((a) => !a.lago)].filter(perto)) varrerLinha(M, linhaDaVia(v), v.largura / 2 + (v.classe === 'rio' ? 1.8 : CLASSES[v.classe].alta ? 0.6 : 0.2), (k) => { M.m[k] = 0 })
    for (const m of estado.muralhas) varrerLinha(M, [...m.p, m.p[0]], 1.6, (k) => { M.m[k] = 0 })
    for (const p of lajes) varrerContorno(M, p, (k) => { M.m[k] = 0 })
    const temCasa = new Uint8Array(M.m.length)
    // Lote de qualquer bairro ocupa o lugar: o vizinho que avançou até ali não deixa o quarteirão vazio.
    for (const c of estado.casas) if (Math.abs(c[1] - (x0 + x1) / 2) < (x1 - x0) / 2 + 20 && Math.abs(c[2] - (y0 + y1) / 2) < (y1 - y0) / 2 + 20) varrerContorno(M, cantosDoLote(c), (k) => { temCasa[k] = 1 })
    const vista = new Uint8Array(M.m.length)
    for (let k = 0; k < M.m.length; k += 1) {
      if (!M.m[k] || vista[k]) continue
      const mancha = []
      const fila = [k]
      vista[k] = 1
      let tem = false
      while (fila.length) {
        const v = fila.pop()
        mancha.push(v)
        if (temCasa[v]) tem = true
        for (const o of [v - 1, v + 1, v - M.L, v + M.L]) if (o >= 0 && o < M.m.length && M.m[o] && !vista[o]) {
          vista[o] = 1
          fila.push(o)
        }
      }
      if (!tem && caberia(M, new Set(mancha))) vazios += 1
    }
  }
  return vazios
}

/** Cabe na mancha um retângulo deitado ou em pé de uma casa pequena, com um quadrado de folga em volta? */
function caberia(M, mancha) {
  if (mancha.size < (CABERIA[0] + 2) * (CABERIA[1] + 2) * 4) return false
  for (const [w, d] of [CABERIA, [CABERIA[1], CABERIA[0]]]) {
    const [i1, j1] = [(w + 2) * 2, (d + 2) * 2]
    for (const k of mancha) {
      if (k % 7) continue
      let cabe = true
      for (let j = 0; cabe && j <= j1; j += 3) for (let i = 0; cabe && i <= i1; i += 3) if (!mancha.has(k + j * M.L + i)) cabe = false
      if (cabe) return true
    }
  }
  return false
}
