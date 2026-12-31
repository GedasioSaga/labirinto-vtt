/**
 * O MUNDO: junta as contas na ordem certa. Entra a receita (semente, escolhas, gestos do mestre e ajustes de nome e cor) e sai
 * tudo o que o pintor e a tela precisam. A mesma receita dá sempre o mesmo mundo.
 */
import { ALT, FINA, GROSSA, LARG, acaso, amostra, celula, comprimento, criarRuido, distancias, embaralhar, entre, misto, sorte } from './base.js'
import { abrirLagos, cavarRios, fazerAltura, fazerRios, inundar, terraDaMalha } from './agua.js'
import { fazerCaminhos } from './caminhos.js'
import { BIOMAS, N, fazerClima, latitudes } from './clima.js'
import { fazerLugares } from './lugares.js'
import { criarNomeador } from './nomes.js'
import { desenharFronteiras, fazerReinos } from './reinos.js'
import { trilhoDeNome } from './rotulos.js'
import { costaDoCampo, fazerTerreno } from './terreno.js'

export const fazerMundo = (receita) => vestirMundo(erguerMundo(receita, receita.gestos?.length ? mundoDeAntes(receita) : null), receita.ajustes)
/** O mesmo mundo sem o desenho à mão: é dele que vêm os nomes, as sedes e os lugares que já existiam. */
export const mundoDeAntes = ({ semente, escolhas }) => lembrar(vestirMundo(erguerMundo({ semente, escolhas })))
export const lembrar = ({ reinos, lugares, terra, geografia, vulcoes, canion }) => ({ reinos, lugares: lugares.map((l) => ({ ...l })), terra, geografia, vulcoes, canion })

/** Tudo o que depende de semente, escolhas e desenho: é a parte demorada. */
export function erguerMundo({ semente, escolhas: e, gestos = [] }, antes = null) {
  const t = fazerTerreno(semente, e, gestos)
  const { nota, ruido, ruidoB, lugares: especiais } = t
  let q = terraDaMalha(nota)
  let { altura, serra } = fazerAltura(t, q.terra, t.serras, ruido)
  let fluxo = inundar(q.terra, altura)
  const nascentes = cavarRios(gestos, q.terra, altura, fluxo)
  if (nascentes.length) fluxo = inundar(q.terra, altura)
  // Os buracos do chão ficam cheios até a borda: assim o rio desce sempre, sem subir degrau nenhum.
  for (let k = 0; k < altura.length; k += 1) if (q.terra[k]) altura[k] = fluxo.cheio[k]
  const clima = fazerClima(semente, e, q.terra, altura, ruido, gestos)
  const agua = fazerRios(semente, e, q.terra, q.lago, clima.U, clima.T, fluxo, nascentes, ruido)
  abrirLagos(semente, e, nota, q.terra, serra, agua.vazao, agua.corte, ruidoB, gestos)
  const semLagos = q.terra
  q = terraDaMalha(nota)
  // O lago novo não muda para onde a água corre: a árvore dos rios é a mesma, com um pedaço dela debaixo do lago.
  for (let k = 0; k < semLagos.length; k += 1) if (semLagos[k] && !q.terra[k]) { q.terra[k] = semLagos[k]; q.lago[k] = 1 }
  q.ilha = terrasFirmes(q.terra, q.lago)
  const m = { ...q, nota, altura, serra, ...clima, vazao: agua.vazao, corte: agua.corte }
  m.mar = distancias(q.terra.map((v) => (v ? 1 : 0)), GROSSA.w, GROSSA.h).map((d) => d * GROSSA.passo)
  m.vulcoes = fazerVulcoes(semente, e, m, gestos, antes)
  for (const v of m.vulcoes) queimar(m, v, ruido)
  brejos(m, agua.vazao, ruidoB)
  const km = e.largura / LARG
  const reinos = fazerReinos(semente, e, m, gestos, antes)
  const lugares = fazerLugares(semente, e, m, reinos, gestos, antes)
  const caminhos = fazerCaminhos(e, m, lugares, km)
  Object.assign(reinos, desenharFronteiras(m, reinos))
  const mundo = {
    semente, escolhas: e, km, latitudes: latitudes(e), nota, terra: m.terra, lago: m.lago, mar: m.mar, ilha: m.ilha, altura, serra, T: m.T, U: m.U, bioma: m.bioma, vazao: m.vazao, corte: m.corte,
    costa: costaDoCampo(nota, semente), rios: agua.rios, serras: t.serras, reinos, lugares, ...caminhos, vulcoes: m.vulcoes, crateras: especiais.crateras, redemoinho: especiais.redemoinho, furacao: especiais.furacao,
    canion: !e.canion ? null : antes ? mesmoCanion(antes.canion, m) : acharCanion(semente, m, agua.rios), batismo: antes?.geografia,
  }
  for (const r of reinos.lista) r.deFabrica = { cor: r.cor, tema: r.tema }
  return mundo
}
/** Nomes, cores e lugar das peças da folha: troca sem erguer o mundo de novo. */
export function vestirMundo(mundo, ajustes = {}) {
  nomear(mundo, ajustes)
  mundo.pecas = arrumarPecas(mundo, ajustes)
  return mundo
}

/** De que pedaço de terra é cada célula: dois lugares do mesmo pedaço têm caminho a pé entre eles. */
function terrasFirmes(terra, lago) {
  const { w } = GROSSA, ilha = new Int32Array(terra.length).fill(-1), pilha = []
  let n = 0
  for (let k0 = 0; k0 < terra.length; k0 += 1) {
    if (!terra[k0] || lago[k0] || ilha[k0] >= 0) continue
    ilha[k0] = n; pilha.push(k0)
    while (pilha.length) { const k = pilha.pop(), x = k % w; for (const v of [x > 0 ? k - 1 : -1, x < w - 1 ? k + 1 : -1, k - w, k + w]) if (v >= 0 && v < terra.length && terra[v] && !lago[v] && ilha[v] < 0) { ilha[v] = n; pilha.push(v) } }
    n += 1
  }
  return ilha
}
/** Vulcão mora na serra alta ou na ilha do arco. */
function fazerVulcoes(semente, e, m, gestos, antes) {
  const { w, h, passo } = GROSSA, lista = [], c = []
  // Os que já queimavam antes do traço dele continuam no lugar; nenhum outro acende sozinho.
  if (antes) lista.push(...antes.vulcoes.filter((v) => { const k = celula(GROSSA, v.x, v.y); return m.terra[k] && !m.lago[k] }))
  else for (let k = 0; k < m.terra.length; k += 1) {
    if (!m.terra[k] || m.lago[k]) continue
    const naSerra = m.serra[k] > 0.45 && m.serra[k] < 0.95 && m.terra[k] > 26
    if ((naSerra || (m.terra[k] > 15 && m.terra[k] < 30 && m.serra[k] < 0.1 && m.vazao[k] < 3)) && acaso(semente, k, 61) < 0.2) c.push([acaso(semente, k, 62) * (naSerra ? 1 : 0.5) + m.T[k] * 0.008, k])
  }
  c.sort((a, b) => b[0] - a[0])
  for (const [, k] of c) {
    if (lista.length >= e.vulcoes) break
    const x = (k % w + 0.5) * passo, y = (Math.floor(k / w) + 0.5) * passo
    if (y < 130 || y > h * passo - 90 || lista.some((v) => Math.hypot(v.x - x, v.y - y) < 330)) continue
    lista.push({ id: `vulcao-${k}`, x, y, r: m.serra[k] > 0.4 ? 78 : 44, semente: k })
  }
  for (const g of gestos) { if (g.tipo === 'vulcao') lista.push({ id: g.id, x: g.x, y: g.y, r: g.raio || 70, semente: Math.round(g.x * 7 + g.y), dele: true }); if (g.tipo === 'tirar') { const i = lista.findIndex((v) => v.id === g.id); if (i >= 0) lista.splice(i, 1) } }
  return lista
}
function queimar(m, v, ruido) {
  const { w, h, passo } = GROSSA, R = Math.ceil(v.r * 1.3 / passo), cx = Math.floor(v.x / passo), cy = Math.floor(v.y / passo)
  for (let y = Math.max(0, cy - R); y <= Math.min(h - 1, cy + R); y += 1) for (let x = Math.max(0, cx - R); x <= Math.min(w - 1, cx + R); x += 1) {
    const k = y * w + x, d = Math.hypot((x - cx) * passo, (y - cy) * passo * 1.15) / v.r
    if (m.terra[k] && d < 0.86 + ruido.fbm(x / 7, y / 7, 3) * 0.7) { m.bioma[k] = N.cinzas; m.U[k] = 0.2 }
  }
}
/** Brejo: chão baixo e molhado, perto da foz dos rios grandes. */
function brejos(m, vazao, ruido) {
  const { w, h } = GROSSA
  const rio = distancias(vazao.map((v, k) => (v > m.corte * 2.4 && m.terra[k] ? 1 : 0)), w, h)
  for (let k = 0; k < m.bioma.length; k += 1) if (m.terra[k] && m.T[k] > 7 && m.U[k] > 0.4 && m.serra[k] < 0.06 && rio[k] < 9 && m.terra[k] < 170 && ruido.fbm((k % w) / 17, Math.floor(k / w) / 17 + 9, 3) > 0.16) m.bioma[k] = N.pantano
}
/** O cânion fica onde estava enquanto o chão dele for terra. */
function mesmoCanion(c, m) { if (!c) return null; for (let i = 0; i < c.pts.length; i += 2) { const k = celula(GROSSA, c.pts[i], c.pts[i + 1]); if (!m.terra[k] || m.lago[k]) return null } return c }
/** O cânion acompanha o trecho mais seco do maior rio, longe da foz. */
function acharCanion(semente, m, rios) {
  const { w, passo } = GROSSA
  let melhor = null
  for (const r of rios) {
    let ini = -1
    for (let i = 0; i <= r.nos.length; i += 1) {
      const k = r.nos[i], seco = i < r.nos.length && m.terra[k] && !m.lago[k] && [N.deserto, N.savana, N.pradaria].includes(m.bioma[k]) && m.serra[k] < 0.5
      if (seco && ini < 0) ini = i
      if (!seco && ini >= 0) { const n = i - ini, peso = n * (m.bioma[r.nos[ini]] === N.pradaria ? 0.4 : 1); if (n > 9 && (!melhor || peso > melhor.peso)) melhor = { peso, nos: r.nos.slice(ini, Math.min(i, ini + 34)), r, ini }; ini = -1 }
    }
  }
  if (!melhor) return null
  const pts = []
  melhor.nos.forEach((k, i) => { const j = melhor.ini + i; pts.push(melhor.r.nosPts[2 * j], melhor.r.nosPts[2 * j + 1]) })
  return { pts: new Float32Array(pts), largura: 15 + acaso(semente, 5, 71) * 7, passo, w }
}

const PALAVRA_DO_BIOMA = { mata: ['Mata de', 'Bosque de'], selva: ['Selva de', 'Selva de'], taiga: ['Taiga de', 'Pinhal de'], deserto: ['Deserto de', 'Dunas de'], savana: ['Savana de', 'Campos de'], pradaria: ['Planície de', 'Campos de'], tundra: ['Estepes de', 'Ermo de'], gelo: ['Geleira de', 'Gelos de'], pantano: ['Pântano de', 'Brejo de'], magica: ['Floresta de', 'Bosque de'], cinzas: ['Cinzas de', 'Cinzas de'] }

function nomear(mundo, ajustes) {
  const { semente, escolhas: e, reinos, lugares, bioma, terra, lago, serra } = mundo
  const n = criarNomeador(semente, e.sotaque), { w, h, passo } = GROSSA
  const novo = (id, nome) => ajustes.nomes?.[id] ?? nome
  mundo.titulo = novo('titulo', n.palavra('titulo', 99))
  for (const r of reinos.lista) { r.nome = novo(`reino-${r.id}`, n.palavra(`reino-${r.id}`, r.id)); Object.assign(r, r.deFabrica, ajustes.reinos?.[r.id]) }
  const qt = reinos.lista.length, NUM = ['', 'um reino', 'dois reinos', 'três reinos', 'quatro reinos', 'cinco reinos', 'seis reinos', 'sete reinos', 'oito reinos', 'nove reinos', 'dez reinos', 'onze reinos', 'doze reinos', 'treze reinos', 'catorze reinos', 'quinze reinos', 'dezesseis reinos']
  mundo.subtitulo = novo('subtitulo', qt === 0 ? 'Terra ainda sem dono' : e.tamanho === 'mundi' ? `O mundo conhecido e os seus ${NUM[qt] || `${qt} reinos`}` : qt === 1 ? 'A terra de um reino só' : `O continente dos ${NUM[qt] || `${qt} reinos`}`)
  for (const l of lugares) l.nome = novo(l.id, n.lugar(l))
  const g = { mares: [], serras: [], regioes: [], rios: [] }
  // Mares: os pontos de água mais longe da terra, da borda e uns dos outros.
  const s = sorte(embaralhar(semente, 81)), fora = new Uint8Array(w * h)
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) { const k = y * w + x; fora[k] = terra[k] || x < 9 || y < 9 || x > w - 10 || y > h - 10 ? 1 : 0 }
  const folga = distancias(fora, w, h), vagas = []
  for (let y = 3; y < h; y += 5) for (let x = 3; x < w; x += 5) { const k = y * w + x; if (folga[k] > 7) vagas.push({ k, x: x * passo, y: y * passo, d: folga[k] * passo }) }
  for (let i = 0; i < 9 && vagas.length; i += 1) {
    let m = null, melhor = 0
    for (const v of vagas) { let p = v.d; for (const o of g.mares) p = Math.min(p, Math.hypot(o.x - v.x, o.y - v.y) * 0.42 - 40); if (p > melhor) { melhor = p; m = v } }
    if (!m || melhor < 38) break
    const cercado = cercaDeTerra(terra, m.k), oceano = i < (e.tamanho === 'mundi' ? 4 : 2) && m.d > 70 && cercado < 0.5, tipo = cercado > 0.72 ? (m.d > 75 ? 'Mar de' : 'Baía de') : cercado > 0.5 ? 'Golfo de' : oceano ? 'Oceano de' : 'Mar de'
    g.mares.push({ id: `mar-${i}`, x: m.x, y: m.y, folga: Math.max(m.d, 46), oceano, ang: (s() - 0.5) * 0.7, nome: novo(`mar-${i}`, `${tipo} ${n.palavra(`mar-${i}`, 80 + i)}`) })
  }
  mundo.serras.forEach((r, i) => {
    const pts = []
    for (let j = 0; j < r.pts.length; j += 2) { const k = Math.floor(r.pts[j + 1] / passo) * w + Math.floor(r.pts[j] / passo); if (serra[k] > 0.16) pts.push(r.pts[j], r.pts[j + 1]); else if (pts.length > 14) break; else pts.length = 0 }
    if (pts.length < 14) return
    const t = trilhoDeNome(new Float32Array(pts)), id = `serra-${i}`
    g.serras.push({ id, pts: t, nome: novo(id, `${['Serra de', 'Montes de', 'Cordilheira de', 'Picos de'][embaralhar(semente, i, 83) % 4]} ${n.palavra(id, 60 + i)}`) })
  })
  g.serras.sort((a, b) => comprimento(b.pts) - comprimento(a.pts))
  // Regiões: manchas grandes do mesmo clima.
  const visto = new Uint8Array(w * h)
  for (let k0 = 0; k0 < bioma.length; k0 += 1) {
    if (visto[k0] || !bioma[k0] || lago[k0] || serra[k0] > 0.3) continue
    const b = bioma[k0], fila = [k0], cel = []
    visto[k0] = 1
    while (fila.length) { const k = fila.pop(), x = k % w; cel.push(k); for (const v of [x > 0 ? k - 1 : -1, x < w - 1 ? k + 1 : -1, k - w, k + w]) if (v >= 0 && v < bioma.length && !visto[v] && bioma[v] === b && serra[v] <= 0.3) { visto[v] = 1; fila.push(v) } }
    if (cel.length < 90) continue
    let mx = 0, my = 0
    for (const k of cel) { mx += k % w; my += Math.floor(k / w) }
    mx /= cel.length; my /= cel.length
    const k = cel.reduce((a, c) => (Math.hypot(c % w - mx, Math.floor(c / w) - my) < Math.hypot(a % w - mx, Math.floor(a / w) - my) ? c : a)), id = `regiao-${BIOMAS[b].id}-${g.regioes.length}`
    g.regioes.push({ id, bioma: b, area: cel.length, nivel: cel.length > 520 || b === N.magica ? 0 : 1, x: (k % w) * passo, y: Math.floor(k / w) * passo, folga: Math.sqrt(cel.length) * passo * 0.36, nome: novo(id, `${PALAVRA_DO_BIOMA[BIOMAS[b].id][embaralhar(semente, k0, 85) % 2]} ${n.palavra(id, 40 + g.regioes.length)}`) })
  }
  g.regioes.sort((a, b) => b.area - a.area)
  mundo.rios.forEach((r) => {
    const c = comprimento(r.pts)
    if (c < 90) return
    const id = `rio-${r.nos[0]}`
    r.nome = novo(id, `Rio ${n.palavra(id, 20 + r.id)}`)
    g.rios.push({ id, nivel: c > 260 && r.id < 7 ? 0 : 1, pts: trilhoDeNome(r.pts, 11), nome: r.nome })
  })
  if (mundo.batismo) for (const [tipo, longe] of [['mares', 90], ['regioes', 80], ['rios', 60], ['serras', 60]]) herdar(g[tipo], mundo.batismo[tipo], longe, tipo, novo)
  mundo.geografia = g
}
/** O mar, a mata e o rio que já existiam guardam o nome, mesmo que o desenho tenha mudado a ordem em que a conta os encontra. */
function herdar(agora, antes, longe, tipo, novo) {
  const onde = (q) => (q.pts ? [q.pts[Math.floor(q.pts.length / 4) * 2], q.pts[Math.floor(q.pts.length / 4) * 2 + 1]] : [q.x, q.y]), livres = new Set(antes), sem = []
  for (const q of agora) {
    const [x, y] = onde(q)
    let m = null, d = longe
    for (const v of livres) { if (v.bioma !== q.bioma) continue; const [a, b] = onde(v), e = Math.hypot(a - x, b - y); if (e < d) { d = e; m = v } }
    if (m) { livres.delete(m); q.id = m.id; q.nome = novo(m.id, m.nome) } else sem.push(q)
  }
  for (const q of sem) { const [x, y] = onde(q); q.id = `${tipo}-novo-${Math.round(x / 40)}-${Math.round(y / 40)}`; q.nome = novo(q.id, q.nome) }
}
function cercaDeTerra(terra, k0) {
  const { w, h } = GROSSA, x = k0 % w, y = Math.floor(k0 / w)
  let bate = 0
  for (let a = 0; a < 16; a += 1) for (let d = 4; d < 60; d += 1) { const i = Math.round(x + Math.cos(a * Math.PI / 8) * d), j = Math.round(y + Math.sin(a * Math.PI / 8) * d); if (i < 0 || j < 0 || i >= w || j >= h) break; if (terra[j * w + i]) { bate += 1; break } }
  return bate / 16
}

/** Título, legenda, rosa e escala vão para os cantos com menos terra. O que ele arrastou fica onde ele deixou. */
export const TAMANHO_DAS_PECAS = { titulo: [430, 128], legenda: [236, 330], rosa: [150, 150], escala: [330, 56] }
function arrumarPecas(mundo, ajustes) {
  const { nota, geografia } = mundo, M = 58, postas = {}, usadas = []
  const pesar = (x, y, w, h) => {
    let v = 0, n = 0
    for (let j = 0; j <= 10; j += 1) for (let i = 0; i <= 10; i += 1) { n += 1; if (amostra(nota, FINA, x + w * i / 10, y + h * j / 10) > 0) v += 1 }
    for (const [a, b, c, d] of usadas) if (x < c + 14 && x + w > a - 14 && y < d + 14 && y + h > b - 14) v += 1000
    for (const c of [...mundo.redemoinho, ...mundo.furacao, ...mundo.crateras]) if (c.x + c.r > x && c.x - c.r < x + w && c.y + c.r > y && c.y - c.r < y + h) v += 40
    for (const g of geografia.mares) if (g.x > x && g.x < x + w && g.y > y && g.y < y + h) v += 4
    return v / n
  }
  for (const id of ['titulo', 'legenda', 'rosa', 'escala']) {
    const [w, h] = TAMANHO_DAS_PECAS[id], dele = ajustes.pecas?.[id]
    let melhor = dele && { x: entre(dele.x, 30, LARG - w - 30), y: entre(dele.y, 30, ALT - h - 30) }
    if (!melhor) {
      const oito = (a, b) => Array.from({ length: 9 }, (_, i) => misto(a, b, i / 8))
      const xs = id === 'legenda' ? [M, LARG - M - w, ...oito(M, LARG - M - w).slice(1, -1)] : id === 'titulo' || id === 'escala' ? [M, (LARG - w) / 2, LARG - M - w] : [M, LARG - M - w, (LARG - w) / 2], ys = id === 'titulo' ? [M, ALT - M - h] : id === 'legenda' ? oito(ALT - M - h, M) : [ALT - M - h, M, (ALT - h) * 0.62, (ALT - h) * 0.38]
      let nota2 = Infinity
      // A legenda prefere a beira da folha: no meio dela só entra quando em nenhum lado cabe sem tapar terra.
      const custo = (i, j) => (id === 'legenda' ? (i < 2 ? i * 0.012 : j === 0 || j === 8 ? 0.03 : 0.3) + j * 0.004 : i * 0.012 + j * 0.02)
      ys.forEach((y, j) => xs.forEach((x, i) => { const p = pesar(x, y, w, h) + custo(i, j); if (p < nota2) { nota2 = p; melhor = { x, y } } }))
      melhor.aperto = nota2
    }
    postas[id] = { ...melhor, w, h }
    usadas.push([melhor.x, melhor.y, melhor.x + w, melhor.y + h])
  }
  return postas
}
export { criarRuido }
