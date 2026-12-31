/**
 * AS SEIS PROMESSAS DA CONTA, em 200 sementes. Rodar da raiz: node --test docs/design/mundo/mundo.test.mjs
 * As escolhas mudam junto com a semente (tamanho, mar, recorte, clima, reinos, sotaque), senão as 200 seriam 200 vezes o mesmo caso.
 */
import assert from 'node:assert/strict'
import test from 'node:test'
import { ALT, FINA, GROSSA, LARG, amostra, celula } from './fonte/conta/base.js'
import { acharCaminho } from './fonte/conta/caminhos.js'
import { AO_TROCAR, deFabrica } from './fonte/conta/escolhas.js'
import { fazerMundo } from './fonte/conta/mundo.js'
import { LISTA_DE_SOTAQUES } from './fonte/conta/nomes.js'
import { DETALHE, fazerRotulos } from './fonte/conta/rotulos.js'
import { ESTILOS, LISTA_DE_ESTILOS } from './fonte/pintor/estilos.js'

const QUANTAS = Number(process.env.SEMENTES || 200)
const receitaDa = (n) => {
  const tamanho = n % 4 === 3 ? 'mundi' : 'continente', d = (k, m) => ((n * k) % m) / (m - 1)
  return { semente: 1000 + n * 37, escolhas: { ...deFabrica(), ...AO_TROCAR[tamanho], tamanho, mar: 0.4 + d(7, 11) * 0.4, recorte: d(5, 9), ilhas: d(3, 7), montanhas: 0.2 + d(11, 13) * 0.8, calor: d(13, 17), umidade: 0.15 + d(17, 19) * 0.8, rios: 0.3 + d(19, 23) * 0.7, reinos: 2 + (n % 13), sotaque: LISTA_DE_SOTAQUES[n % LISTA_DE_SOTAQUES.length] } }
}
/** Um número que muda se qualquer parte do mundo mudar. */
function resumo(m) {
  let h = 2166136261
  const por = (v) => { h = Math.imul(h ^ (Math.round(v * 1000) | 0), 16777619) }
  for (const c of [m.nota, m.altura, m.bioma, m.reinos.de]) for (let i = 0; i < c.length; i += 7) por(c[i])
  for (const r of m.rios) for (const v of r.pts) por(v)
  for (const e of [...m.estradas, ...m.rotas]) for (const v of e.pts) por(v)
  const texto = JSON.stringify([m.titulo, m.lugares, m.reinos.lista, m.geografia.mares, m.pecas, m.vulcoes])
  for (let i = 0; i < texto.length; i += 1) por(texto.charCodeAt(i))
  return h >>> 0
}
const cruzam = (a, b, c, d) => { const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0 }

/** Cada mundo é erguido uma vez e passa por todas as contas; o teste só lê o que cada conta anotou. */
const falhas = { rio: [], clima: [], lugar: [], estrada: [], nome: [], mesma: [] }, conta = { rios: 0, lugares: 0, estradas: 0, viagens: 0, nomes: 0 }
let pronto = false
function julgar() {
  if (pronto) return
  pronto = true
  for (let n = 0; n < QUANTAS; n += 1) {
    const receita = receitaDa(n), m = fazerMundo(receita), diz = (q, t) => falhas[q].push(`semente ${receita.semente}: ${t}`)
    rios(m, (t) => diz('rio', t))
    for (let k = 0; k < m.terra.length; k += 1) if (m.terra[k] ? !(m.bioma[k] > 0) : m.bioma[k] > 0) { diz('clima', `célula ${k} com clima ${m.bioma[k]} e terra ${m.terra[k]}`); break }
    for (const l of m.lugares) { conta.lugares += 1; const k = celula(GROSSA, l.x, l.y); if (!m.terra[k] || m.lago[k] || amostra(m.nota, FINA, l.x, l.y) <= 0) diz('lugar', `${l.tipo} ${l.id} na água`) }
    caminhos(m, (t) => diz('estrada', t))
    nomes(m, n, (t) => diz('nome', t))
    if (resumo(m) !== resumo(fazerMundo(receita))) diz('mesma', 'o segundo mundo saiu diferente')
    // Um traço dele não embaralha o que já existia: os reinos e os lugares continuam os mesmos.
    const outro = fazerMundo({ ...receita, gestos: [{ tipo: 'terra', pts: [160, 160, 230, 190], raio: 30 }] }), mesmos = new Set(outro.lugares.map((l) => l.id + l.tipo + l.nome)), ficam = m.lugares.filter((l) => mesmos.has(l.id + l.tipo + l.nome)).length
    if (ficam < m.lugares.length * 0.95 || m.reinos.lista.some((r) => !outro.reinos.lista.some((q) => q.id === r.id && q.nome === r.nome && q.tema === r.tema && q.cor === r.cor))) diz('mesma', `depois de um traço ficaram ${ficam} de ${m.lugares.length} lugares`)
  }
}
function rios(m, diz) {
  const dono = new Map(), trechos = new Map()
  for (const r of m.rios) {
    conta.rios += 1
    for (let i = 1; i < r.nos.length; i += 1) if (m.altura[r.nos[i]] > m.altura[r.nos[i - 1]] + 1e-6) { diz(`rio ${r.id} sobe no passo ${i}`); break }
    r.nos.forEach((k, i) => { if (i < r.nos.length - 1 && dono.has(k)) diz(`rios ${r.id} e ${dono.get(k)} dividem o leito`); if (i < r.nos.length - 1) dono.set(k, r.id) })
    // No desenho os dois só podem se tocar na foz do afluente.
    const fim = [r.pts[r.pts.length - 2], r.pts[r.pts.length - 1]]
    for (let i = 2; i < r.pts.length; i += 2) {
      const a = [r.pts[i - 2], r.pts[i - 1]], b = [r.pts[i], r.pts[i + 1]], x = Math.floor(b[0] / 24), y = Math.floor(b[1] / 24)
      for (let dy = -1; dy <= 1; dy += 1) for (let dx = -1; dx <= 1; dx += 1) for (const t of trechos.get(`${x + dx},${y + dy}`) || []) if (t.id !== r.id && cruzam(a, b, t.a, t.b) && Math.min(Math.hypot(b[0] - fim[0], b[1] - fim[1]), Math.hypot(b[0] - t.fim[0], b[1] - t.fim[1])) > 14) { diz(`rios ${r.id} e ${t.id} se cruzam em ${b.map(Math.round)}`); return }
      const c = `${x},${y}`
      if (!trechos.has(c)) trechos.set(c, [])
      trechos.get(c).push({ id: r.id, a, b, fim })
    }
  }
}
function caminhos(m, diz) {
  const seca = (x, y) => { const k = celula(GROSSA, x, y); return m.terra[k] > 0 && !m.lago[k] }
  for (const e of m.estradas) { conta.estradas += 1; for (let i = 0; i < e.pts.length; i += 2) if (!seca(e.pts[i], e.pts[i + 1])) { diz(`estrada ${e.a} a ${e.b} passa na água em ${Math.round(e.pts[i])},${Math.round(e.pts[i + 1])}`); break } }
  const ilhaDe = (l) => m.ilha[celula(GROSSA, l.x, l.y)], grandes = m.lugares.filter((l) => l.tipo === 'capital' || l.tipo === 'cidade')
  for (let i = 1; i < grandes.length; i += 3) {
    const a = grandes[i - 1], b = grandes[i]
    if (ilhaDe(a) !== ilhaDe(b)) continue
    conta.viagens += 1
    const p = acharCaminho(m, m, a, b, 'cavalo')
    if (!p || Math.hypot(p[0] - a.x, p[1] - a.y) > 14 || Math.hypot(p[p.length - 2] - b.x, p[p.length - 1] - b.y) > 14) diz(`de ${a.id} não se chega a ${b.id}`)
  }
}
function nomes(m, n, diz) {
  const estilo = ESTILOS[LISTA_DE_ESTILOS[n % LISTA_DE_ESTILOS.length]], jeito = { nomes: { reino: 1, lugar: 1, mar: 1, terra: 1, rio: 1 }, letra: estilo.letra, maiusculas: estilo.maiusculas, tamanho: estilo.tamanho, icones: estilo.icones, pontos: estilo.marcos !== 'desenho', brasoes: !estilo.icones }
  for (const nivel of [0, DETALHE.indexOf(1), DETALHE.length - 1]) {
    const lista = fazerRotulos(m, jeito, nivel), caixas = lista.flatMap((r, i) => r.caixas.map((c) => [...c, i]))
    conta.nomes += lista.length
    if (!lista.length) diz('nenhum nome')
    caixas.sort((a, b) => a[0] - b[0])
    for (let i = 0; i < caixas.length; i += 1) {
      const a = caixas[i]
      if (a[0] < 0 || a[1] < 0 || a[2] > LARG || a[3] > ALT) { diz(`${lista[a[4]].texto} sai da folha`); return }
      for (let j = i + 1; j < caixas.length && caixas[j][0] < a[2] - 0.5; j += 1) { const b = caixas[j]; if (a[4] !== b[4] && a[1] < b[3] - 0.5 && b[1] < a[3] - 0.5) { diz(`${lista[a[4]].texto} cobre ${lista[b[4]].texto} no nível ${nivel}`); return } }
    }
  }
}
const nenhuma = (q) => { julgar(); assert.equal(falhas[q].length, 0, `${falhas[q].length} falhas\n${falhas[q].slice(0, 8).join('\n')}`) }

test('rio nunca sobe nem cruza outro', () => { nenhuma('rio'); assert.ok(conta.rios > QUANTAS * 5) })
test('toda terra tem clima e o mar não tem', () => nenhuma('clima'))
test('nenhum lugar fica na água', () => { nenhuma('lugar'); assert.ok(conta.lugares > QUANTAS * 20) })
test('a estrada chega e não passa na água', () => { nenhuma('estrada'); assert.ok(conta.estradas > QUANTAS * 5 && conta.viagens > QUANTAS) })
test('nome não cobre nome, de longe e de perto', () => { nenhuma('nome'); assert.ok(conta.nomes > QUANTAS * 40) })
test('a mesma semente dá o mesmo mundo, e um traço não embaralha o que já existia', () => nenhuma('mesma'))
