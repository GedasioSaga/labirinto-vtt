/** NOME DE CADA COISA e o canto de cada peça da folha: troca sem erguer o mundo de novo. */
import type { IdDoBioma, PecaDaFolha } from '../../types/mapa/mundo'
import type { AjustesDoMundo, Geografia, Mundo, PecaPosta, Rio, Serra } from './tipos'
import { ALT, FINA, GROSSA, LARG, amostra, celula, comprimento, distancias, embaralhar, entre, misto, sorte } from './base'
import { BIOMAS, N } from './clima'
import { criarNomeador } from './nomes'
import { trilhoDeNome } from './rotulos'

const PALAVRA_DO_BIOMA: Record<IdDoBioma, [string, string]> = { mar: ['Mar de', 'Mar de'], mata: ['Mata de', 'Bosque de'], selva: ['Selva de', 'Selva de'], taiga: ['Taiga de', 'Pinhal de'], deserto: ['Deserto de', 'Dunas de'], savana: ['Savana de', 'Campos de'], pradaria: ['Planície de', 'Campos de'], tundra: ['Estepes de', 'Ermo de'], gelo: ['Geleira de', 'Gelos de'], pantano: ['Pântano de', 'Brejo de'], magica: ['Floresta de', 'Bosque de'], cinzas: ['Cinzas de', 'Cinzas de'] }

type NomeNovo = (id: string, nome: string) => string
/** O que mar, serra, região e rio têm em comum na hora de guardar o nome de antes. */
interface Vaga { k: number; x: number; y: number; d: number }
interface ComNome { id: string; nome: string; x?: number; y?: number; pts?: Float32Array; bioma?: number }

export function nomear(mundo: Mundo, ajustes: AjustesDoMundo): void {
  const { semente, escolhas: e, reinos, lugares, bioma, terra, lago, serra } = mundo
  const n = criarNomeador(semente, e.sotaque), { w, h, passo } = GROSSA
  const novo: NomeNovo = (id, nome) => ajustes.nomes?.[id] ?? nome
  mundo.titulo = novo('titulo', n.palavra('titulo', 99))
  for (const r of reinos.lista) { r.nome = novo(`reino-${r.id}`, n.palavra(`reino-${r.id}`, r.id)); Object.assign(r, r.deFabrica, ajustes.reinos?.[r.id]) }
  const qt = reinos.lista.length, NUM = ['', 'um reino', 'dois reinos', 'três reinos', 'quatro reinos', 'cinco reinos', 'seis reinos', 'sete reinos', 'oito reinos', 'nove reinos', 'dez reinos', 'onze reinos', 'doze reinos', 'treze reinos', 'catorze reinos', 'quinze reinos', 'dezesseis reinos']
  mundo.subtitulo = novo('subtitulo', qt === 0 ? 'Terra ainda sem dono' : e.tamanho === 'mundi' ? `O mundo conhecido e os seus ${NUM[qt] || `${qt} reinos`}` : qt === 1 ? 'A terra de um reino só' : `O continente dos ${NUM[qt] || `${qt} reinos`}`)
  for (const l of lugares) l.nome = novo(l.id, n.lugar(l))
  const regiaoDe = new Int16Array(w * h).fill(-1), g: Geografia = { mares: [], serras: [], regioes: [], regiaoDe, rios: [] }
  // Mares: os pontos de água mais longe da terra, da borda e uns dos outros.
  const s = sorte(embaralhar(semente, 81)), fora = new Uint8Array(w * h)
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) { const k = y * w + x; fora[k] = terra[k] || x < 9 || y < 9 || x > w - 10 || y > h - 10 ? 1 : 0 }
  const folga = distancias(fora, w, h), vagas: Vaga[] = []
  for (let y = 3; y < h; y += 5) for (let x = 3; x < w; x += 5) { const k = y * w + x; if (folga[k] > 7) vagas.push({ k, x: x * passo, y: y * passo, d: folga[k] * passo }) }
  for (let i = 0; i < 9 && vagas.length; i += 1) {
    let m: Vaga | null = null, melhor = 0
    for (const v of vagas) { let p = v.d; for (const o of g.mares) p = Math.min(p, Math.hypot(o.x - v.x, o.y - v.y) * 0.42 - 40); if (p > melhor) { melhor = p; m = v } }
    if (!m || melhor < 38) break
    const cercado = cercaDeTerra(terra, m.k), oceano = i < (e.tamanho === 'mundi' ? 4 : 2) && m.d > 70 && cercado < 0.5, tipo = cercado > 0.72 ? (m.d > 75 ? 'Mar de' : 'Baía de') : cercado > 0.5 ? 'Golfo de' : oceano ? 'Oceano de' : 'Mar de'
    g.mares.push({ id: `mar-${i}`, x: m.x, y: m.y, folga: Math.max(m.d, 46), oceano, ang: (s() - 0.5) * 0.7, nome: novo(`mar-${i}`, `${tipo} ${n.palavra(`mar-${i}`, 80 + i)}`) })
  }
  /** De que serra ou de que rio é cada nome. */
  const donos = new Map<ComNome, Serra | Rio>()
  mundo.serras.forEach((r, i) => {
    r.nome = undefined
    // A que ele tirou do mapa: o chão ali pode ser da que ele pôs ao lado, e o nome é dela.
    if (!r.altura) return
    const pts: number[] = []
    for (let j = 0; j < r.pts.length; j += 2) { const k = Math.floor(r.pts[j + 1] / passo) * w + Math.floor(r.pts[j] / passo); if (serra[k] > 0.16) pts.push(r.pts[j], r.pts[j + 1]); else if (pts.length > 14) break; else pts.length = 0 }
    if (pts.length < 14) return
    const t = trilhoDeNome(new Float32Array(pts)), id = `serra-${i}`
    g.serras.push({ id, pts: t, nome: novo(id, `${['Serra de', 'Montes de', 'Cordilheira de', 'Picos de'][embaralhar(semente, i, 83) % 4]} ${n.palavra(id, 60 + i)}`) })
    donos.set(g.serras[g.serras.length - 1], r)
  })
  g.serras.sort((a, b) => comprimento(b.pts) - comprimento(a.pts))
  // Regiões: manchas grandes do mesmo clima.
  const visto = new Uint8Array(w * h)
  for (let k0 = 0; k0 < bioma.length; k0 += 1) {
    if (visto[k0] || !bioma[k0] || lago[k0] || serra[k0] > 0.3) continue
    const b = bioma[k0], fila = [k0], cel: number[] = []
    visto[k0] = 1
    for (let k = fila.pop(); k !== undefined; k = fila.pop()) { const x = k % w; cel.push(k); for (const v of [x > 0 ? k - 1 : -1, x < w - 1 ? k + 1 : -1, k - w, k + w]) if (v >= 0 && v < bioma.length && !visto[v] && bioma[v] === b && serra[v] <= 0.3) { visto[v] = 1; fila.push(v) } }
    if (cel.length < 90) continue
    let mx = 0, my = 0
    for (const k of cel) { mx += k % w; my += Math.floor(k / w) }
    mx /= cel.length; my /= cel.length
    const k = cel.reduce((a, c) => (Math.hypot(c % w - mx, Math.floor(c / w) - my) < Math.hypot(a % w - mx, Math.floor(a / w) - my) ? c : a)), id = `regiao-${BIOMAS[b].id}-${g.regioes.length}`
    for (const c of cel) regiaoDe[c] = g.regioes.length
    g.regioes.push({ id, bioma: b, area: cel.length, nivel: cel.length > 520 || b === N.magica ? 0 : 1, x: (k % w) * passo, y: Math.floor(k / w) * passo, folga: Math.sqrt(cel.length) * passo * 0.36, nome: novo(id, `${PALAVRA_DO_BIOMA[BIOMAS[b].id][embaralhar(semente, k0, 85) % 2]} ${n.palavra(id, 40 + g.regioes.length)}`) })
  }
  const naOrdem = [...g.regioes]
  g.regioes.sort((a, b) => b.area - a.area)
  const lugarDe = naOrdem.map((r) => g.regioes.indexOf(r))
  for (let k = 0; k < regiaoDe.length; k += 1) if (regiaoDe[k] >= 0) regiaoDe[k] = lugarDe[regiaoDe[k]]
  mundo.rios.forEach((r) => {
    const c = comprimento(r.pts)
    if (c < 90) return
    const id = `rio-${r.nos[0]}`
    r.nome = novo(id, `Rio ${n.palavra(id, 20 + r.id)}`)
    g.rios.push({ id, nivel: c > 260 && r.id < 7 ? 0 : 1, pts: trilhoDeNome(r.pts, 11), nome: r.nome })
    donos.set(g.rios[g.rios.length - 1], r)
  })
  const distancia: readonly ['mares' | 'regioes' | 'rios' | 'serras', number][] = [['mares', 90], ['regioes', 80], ['rios', 60], ['serras', 60]]
  const { batismo, matas = [] } = mundo, levada = (r: ComNome): boolean => matas.some((q) => !q.copia && q.id === r.id)
  if (batismo) for (const [tipo, longe] of distancia) herdar(g[tipo], tipo === 'regioes' ? batismo.regioes.filter((r) => !r.saiu && !levada(r)) : batismo[tipo], longe, tipo, novo)
  // A floresta que ele levou de lugar leva o nome: é a que está onde ele a deixou.
  for (const q of matas) if (!q.copia && !q.fora) { const ali = g.regioes[regiaoDe[celula(GROSSA, q.x, q.y)]], velha = batismo?.regioes.find((v) => v.id === q.id), r = ali?.bioma === N[q.bioma] ? ali : g.regioes.filter((v) => v.bioma === N[q.bioma] && Math.hypot(v.x - q.x, v.y - q.y) < q.raio * q.escala)[0]; if (velha && r) { r.id = q.id; r.nome = novo(q.id, velha.nome) } }
  // O nome preso ao traço dele vale mais que o do lugar: a serra que andou leva o nome. E o que a folha das jogadoras diz é o que está aqui.
  for (const [q, dono] of donos) { const preso = dono.dele && ajustes.nomes?.[dono.dele]; if (dono.dele && preso) { q.id = dono.dele; q.nome = preso } dono.nome = q.nome }
  mundo.geografia = g
}
/** O mar, a mata e o rio que já existiam guardam o nome, mesmo que o desenho tenha mudado a ordem em que a conta os encontra. */
function herdar(agora: ComNome[], antes: readonly ComNome[], longe: number, tipo: string, novo: NomeNovo): void {
  const onde = (q: ComNome): [number, number] => (q.pts ? [q.pts[Math.floor(q.pts.length / 4) * 2], q.pts[Math.floor(q.pts.length / 4) * 2 + 1]] : [q.x ?? 0, q.y ?? 0]), livres = new Set(antes), sem: ComNome[] = []
  for (const q of agora) {
    const [x, y] = onde(q)
    let m: ComNome | null = null, d = longe
    for (const v of livres) { if (v.bioma !== q.bioma) continue; const [a, b] = onde(v), e = Math.hypot(a - x, b - y); if (e < d) { d = e; m = v } }
    if (m) { livres.delete(m); q.id = m.id; q.nome = novo(m.id, m.nome) } else sem.push(q)
  }
  for (const q of sem) { const [x, y] = onde(q); q.id = `${tipo}-novo-${Math.round(x / 40)}-${Math.round(y / 40)}`; q.nome = novo(q.id, q.nome) }
}
function cercaDeTerra(terra: Float32Array, k0: number): number {
  const { w, h } = GROSSA, x = k0 % w, y = Math.floor(k0 / w)
  let bate = 0
  for (let a = 0; a < 16; a += 1) for (let d = 4; d < 60; d += 1) { const i = Math.round(x + Math.cos(a * Math.PI / 8) * d), j = Math.round(y + Math.sin(a * Math.PI / 8) * d); if (i < 0 || j < 0 || i >= w || j >= h) break; if (terra[j * w + i]) { bate += 1; break } }
  return bate / 16
}

/** Na folha cortada, o quanto o papel em branco vale mais que o mar à vista. Sem papel em branco, as peças ficam nos cantos do mapa do mestre. */
const VANTAGEM_DO_BRANCO = 0.3
/** Título, legenda, rosa e escala vão para os cantos com menos terra; na folha cortada, para o papel em branco. O que ele arrastou fica onde ele deixou. */
export const TAMANHO_DAS_PECAS: Record<PecaDaFolha, [number, number]> = { titulo: [430, 128], legenda: [236, 330], rosa: [150, 150], escala: [330, 56] }
const QUATRO: readonly PecaDaFolha[] = ['titulo', 'legenda', 'rosa', 'escala']
export function arrumarPecas(mundo: Mundo, ajustes: AjustesDoMundo): Record<PecaDaFolha, PecaPosta> {
  const vazia: PecaPosta = { x: 0, y: 0, w: 0, h: 0 }, postas: Record<PecaDaFolha, PecaPosta> = { titulo: vazia, legenda: vazia, rosa: vazia, escala: vazia }
  const { nota, geografia, conhecido } = mundo, M = 58, usadas: [number, number, number, number][] = []
  const pesar = (x: number, y: number, w: number, h: number) => {
    let v = 0, n = 0
    for (let j = 0; j <= 10; j += 1) for (let i = 0; i <= 10; i += 1) { const a = x + w * i / 10, b = y + h * j / 10; n += 1; if (conhecido && !conhecido[celula(GROSSA, a, b)]) v -= VANTAGEM_DO_BRANCO; else if (amostra(nota, FINA, a, b) > 0) v += 1 }
    for (const [a, b, c, d] of usadas) if (x < c + 14 && x + w > a - 14 && y < d + 14 && y + h > b - 14) v += 1000
    for (const c of [...mundo.redemoinho, ...mundo.furacao, ...mundo.crateras]) if (c.x + c.r > x && c.x - c.r < x + w && c.y + c.r > y && c.y - c.r < y + h) v += 40
    for (const g of geografia.mares) if (g.x > x && g.x < x + w && g.y > y && g.y < y + h) v += 4
    return v / n
  }
  for (const id of QUATRO) {
    const [w, h] = TAMANHO_DAS_PECAS[id], dele = ajustes.pecas?.[id]
    let melhor: { x: number; y: number; aperto?: number } | undefined = dele && { x: entre(dele.x, 30, LARG - w - 30), y: entre(dele.y, 30, ALT - h - 30) }
    if (!melhor) {
      const oito = (a: number, b: number) => Array.from({ length: 9 }, (_, i) => misto(a, b, i / 8))
      const xs = id === 'legenda' ? [M, LARG - M - w, ...oito(M, LARG - M - w).slice(1, -1)] : id === 'titulo' || id === 'escala' ? [M, (LARG - w) / 2, LARG - M - w] : [M, LARG - M - w, (LARG - w) / 2], ys = id === 'titulo' ? [M, ALT - M - h] : id === 'legenda' ? oito(ALT - M - h, M) : [ALT - M - h, M, (ALT - h) * 0.62, (ALT - h) * 0.38]
      let nota2 = Infinity, achado = { x: M, y: M }
      // A legenda prefere a beira da folha: no meio dela só entra quando em nenhum lado cabe sem tapar terra.
      const custo = (i: number, j: number) => (id === 'legenda' ? (i < 2 ? i * 0.012 : j === 0 || j === 8 ? 0.03 : 0.3) + j * 0.004 : i * 0.012 + j * 0.02)
      ys.forEach((y, j) => xs.forEach((x, i) => { const p = pesar(x, y, w, h) + custo(i, j); if (p < nota2) { nota2 = p; achado = { x, y } } }))
      melhor = { ...achado, aperto: nota2 }
    }
    postas[id] = { ...melhor, w, h }
    usadas.push([melhor.x, melhor.y, melhor.x + w, melhor.y + h])
  }
  return postas
}