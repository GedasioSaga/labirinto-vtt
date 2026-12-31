/**
 * A VISTA DA JOGADORA nas cidades de hoje: o mesmo olho de `vista.js`, com outro mapa por baixo. Ela anda na rua, então o
 * pacote é do nível da rua: o que está em cima das plataformas não vai.
 *
 * Regra do que sai: cada coisa vai em pedaços soltos, só depois de vista, na ordem do lugar dela no mapa. Não vai uso de
 * bairro, lote, semente, número, andar, contorno, total nem rota, e a construção que o mestre abriu sai igual à fechada.
 */
import { comprimento, curto, varrerContorno, varrerLinha } from '../contas.js'
import { terrenoDe } from '../terreno/escolhasDoTerreno.js'
import { cenaDeHoje } from './cenaDeHoje.js'
import { partesDaCasa } from './lotes.js'
import { marQueElaViu } from './mar.js'
import { noTransito, rotasNaJanela, transitoDoEstado } from './transito.js'
import { ALTURA_DO_NIVEL } from './vias.js'

export const NADA = 0
export const PAREDE = -1
/** Segura o passo, não o olho: a água e o escudo. */
export const MAR = -2

/** O corpo que segura olho e passo: começa no chão e passa da altura dela. */
const segura = (c) => c.z0 < 0.5 && c.z1 >= 0.9 && Math.min(c.w, c.d) > 0.6
/** Pedaço de rua, de rio ou de faixa que se vê de uma vez. */
const PEDACO = 4
const VOLTA = Math.PI * 2
/** De que parede ela se lembra: o lugar e a forma. Idade, tom e altura o mestre muda na alça, e a parede é a mesma. */
const lembranca = (c) => `corpos|${[c.f, c.x, c.y, c.w, c.d, c.giro, c.z0]}`

const dentroDoCorpo = (c, x, y) => {
  const [dx, dy] = [x - c.x, y - c.y]
  if (c.f) return comprimento(dx, dy) < c.w / 2
  const [co, si] = [Math.cos(c.giro), Math.sin(c.giro)]
  return Math.abs(dx * co + dy * si) < c.w / 2 && Math.abs(dy * co - dx * si) < c.d / 2
}
/** O contorno de um corpo ou de um piso; o redondo vai em oito pontos. */
export function cantosDoCorpo(c) {
  if (c.f || c.redonda) return Array.from({ length: 8 }, (_, k) => [c.x + Math.cos((k / 8) * VOLTA) * (c.w / 2), c.y + Math.sin((k / 8) * VOLTA) * (c.w / 2)])
  const [co, si] = [Math.cos(c.giro), Math.sin(c.giro)]
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [c.x + (u * co * c.w - v * si * c.d) / 2, c.y + (u * si * c.w + v * co * c.d) / 2])
}

const emOrdem = (a, b) => (a[0] - b[0] || a[1] - b[1]) <= 0 ? [a, b] : [b, a]
function pedacos(linha, passo = PEDACO) {
  return linha.slice(1).flatMap((b, i) => {
    const a = linha[i]
    const n = Math.max(1, Math.round(comprimento(b[0] - a[0], b[1] - a[1]) / passo))
    const em = (k) => [curto(a[0] + ((b[0] - a[0]) * k) / n), curto(a[1] + ((b[1] - a[1]) * k) / n)]
    return Array.from({ length: n }, (_, k) => [em(k), em(k + 1)])
  })
}

/** Tudo o que há para ver no nível da rua, cada coisa com a chave do lugar dela e de onde se sabe que foi vista. */
export function chaoDaRua(estado) {
  const cena = cenaDeHoje(estado)
  const M = { x0: 0, y0: 0, L: Math.ceil(estado.largura) * 2, A: Math.ceil(estado.altura) * 2 }
  M.m = new Int32Array(M.L * M.A)
  for (const a of cena.aguas) {
    if (a.lago) varrerContorno(M, a.p, (q) => { M.m[q] = MAR })
    else varrerLinha(M, a.linha, a.largura / 2 - 0.4, (q) => { M.m[q] = MAR })
  }
  for (const r of cena.ruas) varrerLinha(M, r.linha, r.largura / 2, (q) => { M.m[q] = NADA })
  for (const [a, b, c, d] of cena.muros) varrerLinha(M, [[a, b], [c, d]], 0.6, (q) => { M.m[q] = MAR })

  const itens = []
  const por = (campo, v, pontos, folga, precisa = 1) => {
    const ordem = `${campo}|${JSON.stringify(v)}`
    itens.push({ campo, v, pontos, folga, precisa, ordem, chave: campo === 'corpos' ? lembranca(v) : ordem })
  }
  const noMeio = (campo, v, a, b, folga) => por(campo, v, [[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]], folga)
  for (const r of cena.ruas) for (const [a, b] of pedacos(r.linha)) noMeio('ruas', { linha: emOrdem(a, b), largura: r.largura, classe: r.classe }, a, b, 0.6)
  for (const a of cena.aguas) {
    // O mar vai à parte, só até onde ela viu: o contorno inteiro contaria a costa toda.
    if (a.mar) continue
    if (a.lago) por('aguas', { p: a.p, lago: true }, a.p, 0.8, a.p.length / 2)
    else for (const [p, q] of pedacos(a.linha)) noMeio('aguas', { linha: emOrdem(p, q), largura: a.largura, ...(a.noMar ? { noMar: true } : null) }, p, q, a.largura / 2)
  }
  for (const [a, b, c, d, r] of cena.trilhas) for (const [p, q] of pedacos([[a, b], [c, d]])) noMeio('trilhas', [...emOrdem(p, q).flat(), r], p, q, 0.8)
  for (const [a, b, c, d, classe, s] of cena.faixas) {
    let anda = s
    for (const [p, q] of pedacos([[a, b], [c, d]])) {
      // De onde o tracejado parte, dentro de uma volta dele: a distância até a ponta da rua não vai.
      noMeio('faixas', [...p, ...q, classe, curto(anda % (classe === 'rua' && estado.tema === 'moderna' ? 2.8 : 3))], p, q, 0.6)
      anda += comprimento(q[0] - p[0], q[1] - p[1])
    }
  }
  for (const z of cena.zebras) por('zebras', z, [[z[0], z[1]]], 0.8)
  for (const p of cena.postes) por('postes', p, [[p[0], p[1]]], 0.5)
  for (const s of cena.soltos) por('soltos', s, [[s[1], s[2]]], 0.6)
  for (const a of cena.arvores) por('arvores', a, [[a[0], a[1]]], 0.6)
  // Passeio e passarela lá do alto ficam com a plataforma: daqui de baixo, a volta deles contaria a forma dela.
  const deCima = cena.trechos.filter(([, , , , za, zb, , , classe]) => classe !== 'passeio' && (classe !== 'passarela' || Math.min(za, zb) < ALTURA_DO_NIVEL[1]))
  for (const [a, b, c, d, za, zb, s, largura, classe] of deCima) noMeio('trechos', [a, b, c, d, za, zb, curto(s % 6), largura, classe], [a, b], [c, d], largura / 2)
  for (const e of cena.enfeites || []) por('enfeites', e, [[e.x, e.y]], 0.6)
  for (const m of cena.muros) noMeio('muros', m, [m[0], m[1]], [m[2], m[3]], 0.8)

  const corpos = []
  const lotes = cena.lotes.filter(([, z]) => !z).map(([casa, , idade]) => ({ ...partesDaCasa(casa), idade }))
  // O jardim de uma plataforma fica com ela; a estação de trem, alta também, se vê da rua.
  for (const P of [...cena.partes.filter((p) => !p.daPlataforma), ...lotes]) guardarAsPartes(P)
  corpos.forEach(({ corpo }, i) => varrerContorno(M, cantosDoCorpo(corpo), (q) => { M.m[q] = i + 1 }))
  return { M, corpos, itens, chao: cena.chao }

  /** O que está em cima de uma parede vai junto com ela; o resto aparece sozinho. */
  function guardarAsPartes(P) {
    const idade = curto(P.idade)
    const deles = P.corpos.filter(segura).map((corpo) => ({ corpo, junto: [] }))
    const dono = (x, y, z) => deles.filter(({ corpo: c }) => dentroDoCorpo(c, x, y) && c.z1 >= z - 0.5).sort((a, b) => a.corpo.z1 - b.corpo.z1)[0]
    const guardarUm = (campo, v, z, folga) => {
      const quem = dono(v.x, v.y, z)
      if (quem) quem.junto.push({ campo, v, ordem: `${campo}|${JSON.stringify(v)}` })
      else por(campo, v, [[v.x, v.y]], folga)
    }
    for (const c of P.corpos) if (!segura(c)) guardarUm('corpos', { ...c, idade }, c.z0, 0.6)
    for (const p of P.pecas) guardarUm('pecas', { ...p }, p.z, 0.8)
    for (const a of P.arvores) guardarUm('copas', { ...a }, a.z || 0, 0.6)
    for (const p of P.pisos) {
      const cantos = cantosDoCorpo(p)
      const pontos = cantos.flatMap(([x, y], i) => [[p.x + (x - p.x) * 0.92, p.y + (y - p.y) * 0.92], [p.x + ((x + cantos[(i + 1) % cantos.length][0]) / 2 - p.x) * 0.92, p.y + ((y + cantos[(i + 1) % cantos.length][1]) / 2 - p.y) * 0.92]])
      // Um pedaço do piso mandaria o desenho inteiro: só vai com mais da metade da beira à vista.
      por('pisos', { ...p }, pontos, 0.4, pontos.length / 2)
    }
    for (const c of P.cercas) for (const [a, b] of pedacos(c.p, 3)) noMeio('cercas', { tipo: c.tipo, p: emOrdem(a, b) }, a, b, 0.4)
    for (const d of deles) {
      const v = { ...d.corpo, idade }
      corpos.push({ corpo: v, campo: 'corpos', v, ordem: `corpos|${JSON.stringify(v)}`, chave: lembranca(v), junto: d.junto })
    }
  }
}

const CAMPOS = ['ruas', 'aguas', 'trilhas', 'faixas', 'zebras', 'postes', 'soltos', 'arvores', 'trechos', 'muros', 'corpos', 'pisos', 'pecas', 'copas', 'cercas', 'enfeites']

export function vistaDeHoje(estado, ficha, lembra, { chao, vista, casas, ve }) {
  const { corpos, itens } = chao
  const pacote = { hoje: estado.tema, noite: estado.noite, luz: estado.luz, ficha: { x: curto(ficha.x), y: curto(ficha.y) }, vista, chao: chaoConhecido(chao.chao, lembra.pisado) }
  const vao = Object.fromEntries(CAMPOS.map((k) => [k, []]))
  for (const i of casas) lembra.casas.add(corpos[i].chave)
  for (const c of corpos) if (lembra.casas.has(c.chave)) for (const e of [c, ...c.junto]) vao[e.campo].push(e)
  for (const e of itens) {
    if (!lembra.vistos.has(e.chave)) {
      let quantos = 0
      for (const [x, y] of e.pontos) if (ve(x, y, e.folga)) quantos += 1
      if (quantos < e.precisa) continue
      lembra.vistos.add(e.chave)
    }
    vao[e.campo].push(e)
  }
  // Em ordem de lugar e forma, a lista não conta quem o mestre fez primeiro.
  for (const k of CAMPOS) if (k !== 'enfeites' || terrenoDe(estado)) pacote[k] = vao[k].sort((a, b) => (a.ordem < b.ordem ? -1 : a.ordem > b.ordem ? 1 : 0)).map((e) => e.v)
  const oMar = estado.aguas.find((a) => a.mar)
  const dela = oMar && marQueElaViu(oMar, lembra.pisado, chao.chao.L, Math.ceil(estado.altura))
  if (dela) pacote.aguas = [dela, ...pacote.aguas]
  return { pacote, memoria: lembra }
}

/** O chão dos quadrados que ela já viu, em tiras: `[y, de, até, chão]`. */
function chaoConhecido({ L, m }, pisado) {
  const tiras = []
  for (const q of [...pisado].sort((a, b) => a - b)) {
    const [x, y] = [q % L, Math.floor(q / L)]
    const u = tiras[tiras.length - 1]
    if (u && u[0] === y && u[2] === x && u[3] === m[q]) u[2] += 1
    else tiras.push([y, x, x + 1, m[q]])
  }
  return tiras
}

/** Os carros à vista dela agora e daqui a pouco; a rota não sai. */
export function carrosQueElaVe(estado, t, intervalo, ve, janela) {
  const lugar = ({ x, y, giro }) => ({ x: curto(x), y: curto(y), giro: curto(giro), anda: 0 })
  return rotasNaJanela(transitoDoEstado(estado), janela).flatMap((rota) => {
    const [agora, depois] = [noTransito(rota, t), noTransito(rota, t + intervalo)]
    if (agora.length !== depois.length) return []
    return agora.flatMap((c, i) => (ve(c.x, c.y, 0.5) ? [{ peca: c.peca, z: c.z, de: lugar(c), ate: lugar(depois[i]) }] : []))
  }).sort((a, b) => a.de.x - b.de.x || a.de.y - b.de.y)
}

/** Lado dos montes em que as partes soltas vão ao pintor. */
const MONTE = 20
/** A cena da jogadora, na mesma forma da do mestre, feita só do pacote. */
export function cenaDelaHoje(pacote, largura, altura) {
  const [L, A] = [Math.ceil(largura), Math.ceil(altura)]
  const [m, visto] = [new Uint8Array(L * A), new Uint8Array(L * A)]
  // O chão que ela viu escorre dois quadrados para fora: senão a beira da névoa mostrava grama onde é terra ou calçada.
  for (const [y, de, ate, qual] of pacote.chao) for (let j = Math.max(0, y - 2); j <= Math.min(A - 1, y + 2); j += 1) m.fill(qual, j * L + Math.max(0, de - 2), j * L + Math.min(L, ate + 2))
  for (const [y, de, ate, qual] of pacote.chao) {
    m.fill(qual, y * L + de, y * L + ate)
    visto.fill(1, y * L + de, y * L + ate)
  }
  const montes = new Map()
  const monte = (x, y, idade = 0.3) => {
    const chave = `${Math.floor(x / MONTE)}|${Math.floor(y / MONTE)}|${idade}`
    if (!montes.has(chave)) montes.set(chave, { corpos: [], pisos: [], pecas: [], arvores: [], cercas: [], idade })
    return montes.get(chave)
  }
  for (const c of pacote.corpos) monte(c.x, c.y, c.idade).corpos.push(c)
  for (const p of pacote.pisos) monte(p.x, p.y).pisos.push(p)
  for (const p of pacote.pecas) monte(p.x, p.y).pecas.push(p)
  for (const a of pacote.copas) monte(a.x, a.y).arvores.push(a)
  for (const c of pacote.cercas) monte(...c.p[0]).cercas.push(c)
  const { ruas, aguas, trilhas, faixas, zebras, postes, soltos, arvores, trechos, muros, enfeites, terreno, campo } = pacote
  return { ...(terreno ? { terreno, enfeites } : null), ...(campo ? { campo } : null), tema: pacote.hoje, largura, altura, telhados: [], chao: { L, A, m, visto }, ruas, fios: fiosDasRuas(ruas), aguas, trilhas, faixas, zebras, postes, soltos, arvores, trechos, lajes: [], muros, partes: [...montes.values()], lotes: [] }
}

/** Os pedaços que se emendam numa rua só: sem isso, cada emenda ganharia uma esquina redonda. */
function fiosDasRuas(ruas) {
  const pai = ruas.map((_, i) => i)
  const raiz = (i) => {
    while (pai[i] !== i) i = pai[i] = pai[pai[i]]
    return i
  }
  const pontas = new Map()
  ruas.forEach(({ linha: [a, b], classe }, i) => {
    const rumo = Math.atan2(b[1] - a[1], b[0] - a[0])
    for (const p of [a, b]) {
      const chave = `${classe}|${p}`
      const outros = pontas.get(chave) || []
      for (const o of outros) if (Math.abs(Math.sin(o.rumo - rumo)) < 0.55) pai[raiz(i)] = raiz(o.i)
      pontas.set(chave, [...outros, { i, rumo }])
    }
  })
  return ruas.map((_, i) => raiz(i))
}

/** O que a página trata como telhado: a parede que responde ao clique e abre a névoa. */
export const paredesDoPacote = (pacote) => pacote.corpos.filter(segura).map((c) => ({ cantos: cantosDoCorpo(c) }))
