/**
 * O PASSEIO: a gente na rua conforme a hora. Uma amostra dos moradores anda da porta de casa até onde trabalha, pelas ruas
 * de verdade. A conta é repartida em fatias: quem chama roda um pedaço por quadro (`function*`), e o mapa não engasga.
 */
import { amostrar, caixaDosPontos, comprimento, sorte } from '../../cidades/fonte/contas.js'
import { linhaDaRua } from '../../cidades/fonte/ruas.js'
import { OFICIOS, pessoasDe, ramoDo } from './gente.js'
import { Grade, centroDoPoligono, portaDe } from './geometria.js'
import { contornoDaArea } from './modelo.js'
import { ehNaAgua } from './obra.js'

const PASSO = 4.5
export const GENTE_NA_RUA = 340
const DESTINOS_DE_CADA = 3
/** Quadrados por hora do relógio. */
const ANDAM = 130
/** Quantos passos da conta entre uma pausa e outra. */
const FATIA = 900

function* fazerMalha(estado) {
  const nos = []
  const grade = new Grade()
  const liga = (a, b, custo) => { a.liga.push([b, custo]); b.liga.push([a, custo]) }
  for (const r of estado.ruas) {
    if (ehNaAgua(r)) continue
    let antes = null
    for (const [x, y] of amostrar(linhaDaRua(r), PASSO)) {
      const no = { n: nos.length, x, y, r: r.largura / 2, rua: r.id, liga: [], usam: 0 }
      nos.push(no)
      if (antes) liga(antes, no, comprimento(x - antes.x, y - antes.y))
      antes = no
    }
    if (nos.length % 12 === 0) yield
  }
  for (const no of nos) {
    const alcance = no.r + 5.5
    grade.perto(no.x - alcance, no.y - alcance, no.x + alcance, no.y + alcance, (o) => {
      const d = comprimento(o.x - no.x, o.y - no.y)
      if (o.rua !== no.rua && d < no.r + o.r + PASSO * 0.55) liga(o, no, d)
      return false
    })
    grade.por([no.x, no.y, no.x, no.y], no)
    if (no.n % FATIA === 0) yield
  }
  return { nos, grade }
}
function noPerto({ grade }, x, y, longe = 16) {
  let melhor = null
  let perto = longe
  grade.perto(x - longe, y - longe, x + longe, y + longe, (o) => { const d = comprimento(o.x - x, o.y - y); if (d < perto) { perto = d; melhor = o } return false })
  return melhor
}

/** De todo canto até `alvo`: `vai[n]` é o próximo nó no caminho mais curto. */
function* caminhosAte(malha, alvo) {
  const custo = new Float64Array(malha.nos.length).fill(Infinity)
  const vai = new Array(malha.nos.length).fill(null)
  const monte = [[0, alvo]]
  custo[alvo.n] = 0
  let k = 0
  while (monte.length) {
    const [c, no] = tirarMenor(monte)
    if (c > custo[no.n]) continue
    for (const [v, d] of no.liga) if (c + d < custo[v.n]) { custo[v.n] = c + d; vai[v.n] = no; porNoMonte(monte, [c + d, v]) }
    k += 1
    if (k % FATIA === 0) yield
  }
  return vai
}
function porNoMonte(m, v) {
  let i = m.push(v) - 1
  while (i > 0) { const pai = (i - 1) >> 1; if (m[pai][0] <= m[i][0]) break; [m[pai], m[i]] = [m[i], m[pai]]; i = pai }
}
function tirarMenor(m) {
  const topo = m[0]
  const fim = m.pop()
  if (m.length) {
    m[0] = fim
    for (let i = 0; ;) { let f = i * 2 + 1; if (f >= m.length) break; if (f + 1 < m.length && m[f + 1][0] < m[f][0]) f += 1; if (m[i][0] <= m[f][0]) break; [m[f], m[i]] = [m[i], m[f]]; i = f }
  }
  return topo
}

/** Os lugares para onde cada tipo de trabalho puxa gente. */
function lugares(estado) {
  const o = new Map()
  const por = (chave, x, y) => { const l = o.get(chave) || o.set(chave, []).get(chave); l.push([x, y]) }
  for (const c of estado.casas) if (c.loja) por(c.loja, ...portaDe(c))
  for (const a of estado.areas) por(a.uso, ...centroDoPoligono(contornoDaArea(a)))
  return o
}

/** Devolve `{ gente, trechos }`: quem anda, com o caminho pronto, e quanta gente passa em cada pedaço de rua. */
export function* fazerPasseio(estado) {
  if (!estado.casas.length) return { gente: [], trechos: [] }
  const malha = yield* fazerMalha(estado)
  const areas = new Map(estado.areas.map((a) => [a.id, a]))
  const onde = lugares(estado)
  const arvores = new Map()
  const gente = []
  const pular = Math.max(1, (estado.casas.length * 2) / GENTE_NA_RUA)
  for (let k = 0; k < estado.casas.length && gente.length < GENTE_NA_RUA; k += Math.max(1, pular / 2)) {
    const casa = estado.casas[Math.floor(k)]
    const porta = portaDe(casa, 0.4)
    const saida = noPerto(malha, ...porta)
    if (!saida) continue
    for (const p of pessoasDe(casa, areas.get(casa.area) || null).filter((v) => v.oficio).slice(0, 2)) {
      const alvos = [OFICIOS[p.oficio][3], ...RESERVA].map((v) => onde.get(v)).find((l) => l?.length)
      if (!alvos) continue
      // Entre os três mais perto de casa: cada um trabalha onde faz sentido, e as contas ficam poucas.
      const perto = [...alvos].sort((a, b) => comprimento(a[0] - porta[0], a[1] - porta[1]) - comprimento(b[0] - porta[0], b[1] - porta[1])).slice(0, DESTINOS_DE_CADA)
      const alvo = perto[Math.floor(sorte(casa.id, gente.length, 61) * perto.length)]
      const chegada = noPerto(malha, ...alvo, 40)
      if (!chegada || chegada === saida) continue
      if (!arvores.has(chegada.n)) { arvores.set(chegada.n, yield* caminhosAte(malha, chegada)); yield }
      const vai = arvores.get(chegada.n)
      if (!vai[saida.n]) continue
      const linha = [porta]
      for (let no = saida; no; no = vai[no.n]) { linha.push([no.x, no.y]); no.usam += 1 }
      if (comprimento(alvo[0] - chegada.x, alvo[1] - chegada.y) < 14) linha.push(alvo)
      gente.push(comMedida({ linha, sai: p.sai, volta: p.volta, ramo: ramoDo(p.oficio), casa: casa.id, npc: p.npc, desvio: (sorte(casa.id, gente.length, 62) - 0.5) * 1.1 + 0.5 }))
    }
    if (gente.length % 20 === 0) yield
  }
  const maior = malha.nos.reduce((m, n) => Math.max(m, n.usam), 1)
  const trechos = []
  for (const no of malha.nos) if (no.usam) for (const [v] of no.liga) if (v.n > no.n && v.usam) trechos.push({ a: [no.x, no.y], b: [v.x, v.y], forca: Math.sqrt(Math.min(no.usam, v.usam) / maior), r: Math.min(no.r, v.r) })
  return { gente, trechos }
}
/** Sem lugar certo para o ofício, a pessoa vai ao mercado, à praça ou ao porto. */
const RESERVA = ['comercio', 'praca', 'porto', 'taverna', 'oficina', 'densas', 'simples']

function comMedida(p) {
  const soma = [0]
  for (let i = 1; i < p.linha.length; i += 1) soma.push(soma[i - 1] + comprimento(p.linha[i][0] - p.linha[i - 1][0], p.linha[i][1] - p.linha[i - 1][1]))
  return { ...p, soma, total: soma.at(-1), caixa: caixaDosPontos(p.linha, 1) }
}

/** Onde a pessoa está nesta hora: `[x, y]`, ou `null` se está dentro de casa ou no trabalho. */
export function lugarNaHora(p, h) {
  const leva = p.total / ANDAM
  const desde = (de) => ((h - de) % 24 + 24) % 24
  const [indo, voltando] = [desde(p.sai), desde(p.volta)]
  const s = indo < leva ? indo * ANDAM : voltando < leva ? p.total - voltando * ANDAM : null
  if (s === null) return null
  let i = 1
  while (i < p.soma.length - 1 && p.soma[i] < s) i += 1
  const [a, b] = [p.linha[i - 1], p.linha[i]]
  const l = p.soma[i] - p.soma[i - 1] || 1
  const t = (s - p.soma[i - 1]) / l
  const lado = indo < leva ? p.desvio : -p.desvio
  return [a[0] + (b[0] - a[0]) * t - ((b[1] - a[1]) / l) * lado, a[1] + (b[1] - a[1]) * t + ((b[0] - a[0]) / l) * lado]
}
