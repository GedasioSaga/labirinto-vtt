/** A VIAGEM: o grupo no mapa, o caminho em dias e a régua. Quem anda abre o papel em branco por onde passa. */
import { comprimento } from '../conta/base.js'
import { MODOS } from '../conta/caminhos.js'

const PARADO = matchMedia('(prefers-reduced-motion: reduce)')
const emDias = (d) => (d < 1 ? 'menos de um dia' : d < 1.5 ? '1 dia' : d < 60 ? `${Math.round(d)} dias` : `${(d / 30).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} meses`)
export const emKm = (v) => `${Math.round(v).toLocaleString('pt-BR')} km`

/** O ponto que fica a `d` do começo do traço. */
function pontoEm(pts, d) { let a = 0; for (let i = 2; i < pts.length; i += 2) { const p = Math.hypot(pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1]); if (a + p >= d) { const t = p ? (d - a) / p : 0; return [pts[i - 2] + (pts[i] - pts[i - 2]) * t, pts[i - 1] + (pts[i + 1] - pts[i - 1]) * t, i] } a += p } return [pts[pts.length - 2], pts[pts.length - 1], pts.length - 2] }

export function criarViagem({ vista, operarios, estado, mundo, recado, aoMudar, aoAndar }) {
  let plano = null, regua = null, anda = null, modo = 'cavalo'
  const grupo = () => { const e = estado.ver(); if (e.grupo) return e.grupo; const c = mundo()?.lugares.find((l) => l.tipo === 'capital') || mundo()?.lugares[0]; return c ? { x: c.x, y: c.y } : null }

  async function planejar(alvo) {
    const g = grupo(), r = await operarios.conta.pedir('caminho', { a: g, b: alvo, modos: Object.keys(MODOS) })
    plano = { alvo, caminhos: {}, feito: 0 }
    for (const [m, pts] of Object.entries(r)) if (MODOS[m] && pts) { const km = comprimento(pts) * mundo().km; plano.caminhos[m] = { pts, km, dias: km / MODOS[m].dia } }
    if (!plano.caminhos[modo]) modo = Object.keys(plano.caminhos)[0]
    aoMudar(); vista.pedirQuadro()
  }
  /** `dias`: quantos dias andar agora; sem número, vai até o fim. */
  function andar(dias = Infinity) {
    if (!plano || anda) return
    const c = plano.caminhos[modo], total = comprimento(c.pts), ate = Math.min(total, plano.feito + (dias * MODOS[modo].dia) / mundo().km), quantos = ((ate - plano.feito) * mundo().km) / MODOS[modo].dia
    anda = { de: plano.feito, ate, t0: performance.now(), dura: PARADO.matches ? 1 : Math.min(7000, Math.max(900, quantos * 420)), dias: quantos, diasAntes: estado.ver().dias, passou: plano.feito }
    aoMudar(); vista.pedirQuadro()
  }
  function chegar() {
    const c = plano.caminhos[modo], [x, y] = pontoEm(c.pts, anda.ate), trecho = recorte(c.pts, anda.de, anda.ate), { dias, diasAntes } = anda, chegou = anda.ate >= comprimento(c.pts) - 0.5, nome = plano.alvo.nome
    plano.feito = anda.ate; anda = null
    estado.mudar((e) => ({ grupo: { x: Math.round(x), y: Math.round(y) }, dias: Math.round((diasAntes + dias) * 10) / 10, conhecido: [...e.conhecido, { tipo: 'andou', pts: trecho, raio: 64 }] }), 'viagem')
    recado(chegou ? `O grupo chegou${nome ? ` a ${nome}` : ''}. ${emDias(dias)} de viagem ${MODOS[modo].nome.toLowerCase()}.` : `${emDias(dias)} de caminho. Faltam ${emDias((comprimento(c.pts) - plano.feito) * mundo().km / MODOS[modo].dia)}.`)
    if (chegou) plano = null
    aoMudar(); vista.pedirQuadro()
  }
  function recorte(pts, a, b) { const [x0, y0, i0] = pontoEm(pts, a), [x1, y1, i1] = pontoEm(pts, b), l = [x0, y0]; for (let i = i0; i < i1; i += 6) l.push(pts[i], pts[i + 1]); l.push(x1, y1); return l.map((v) => Math.round(v)) }

  async function medir(x, y) {
    if (!regua || regua.b) { regua = { a: { x, y }, b: null, r: null }; recado('Agora clique no outro ponto.'); vista.pedirQuadro(); return }
    regua.b = { x, y }; vista.pedirQuadro()
    const r = await operarios.conta.pedir('caminho', { a: regua.a, b: regua.b, modos: Object.keys(MODOS) }), reta = Math.hypot(regua.a.x - x, regua.a.y - y) * mundo().km, partes = [`${emKm(reta)} em linha reta`]
    regua.r = r
    for (const m of ['pe', 'cavalo', 'navio', 'dirigivel']) if (r[m]) partes.push(`${MODOS[m].nome.toLowerCase()} ${emDias(comprimento(r[m]) * mundo().km / MODOS[m].dia)}`)
    recado(`${partes.join(', ')}.${r.pe ? '' : ' Por terra não há caminho.'}`)
    vista.pedirQuadro()
  }
  const riscar = (g, pts, cor, l, tr) => { g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.strokeStyle = 'rgba(20,12,8,0.55)'; g.lineWidth = l * 1.9; g.setLineDash([]); g.stroke(); g.strokeStyle = cor; g.lineWidth = l; g.setLineDash(tr); g.stroke(); g.setLineDash([]) }
  vista.camadas.push((g, { agora, um }) => {
    g.lineCap = 'round'; g.lineJoin = 'round'
    if (regua) {
      if (regua.b) { const p = regua.r?.pe || regua.r?.navio; if (p) riscar(g, p, '#ffe2a0', 2.4 * um, [7 * um, 5 * um]); riscar(g, [regua.a.x, regua.a.y, regua.b.x, regua.b.y], 'rgba(255,255,255,0.85)', 1.4 * um, []) }
      for (const p of [regua.a, regua.b]) if (p) { g.fillStyle = '#e0a44a'; g.strokeStyle = '#1c1608'; g.lineWidth = 1.6 * um; g.beginPath(); g.arc(p.x, p.y, 5 * um, 0, 6.29); g.fill(); g.stroke() }
    }
    if (!mundo()) return false
    const q = grupo()
    if (!q) return false
    let [x, y] = [q.x, q.y], salto = 0
    if (plano) riscar(g, plano.caminhos[modo].pts, '#ffd27a', 2.6 * um, [8 * um, 6 * um])
    if (anda) {
      const t = Math.min(1, (agora - anda.t0) / anda.dura), d = anda.de + (anda.ate - anda.de) * t;
      [x, y] = pontoEm(plano.caminhos[modo].pts, d)
      salto = MODOS[modo].chao === 'terra' ? Math.abs(Math.sin(t * anda.dura / 130)) * 3 : 0
      const passo = plano.caminhos[modo].pts
      if (d - anda.passou > 26) { aoAndar(recorte(passo, anda.passou, d), anda.diasAntes + anda.dias * t); anda.passou = d }
      if (t >= 1) { queueMicrotask(chegar) }
    }
    bandeira(g, x, y - salto * um, um)
    return Boolean(anda)
  })
  /** O marcador do grupo: bandeira de latão num pé redondo, sempre do mesmo tamanho na tela. */
  function bandeira(g, x, y, um) {
    g.save(); g.translate(x, y); g.scale(um, um)
    g.fillStyle = 'rgba(0,0,0,0.4)'; g.beginPath(); g.ellipse(2, 2, 11, 5, 0, 0, 6.29); g.fill()
    g.fillStyle = '#3b2413'; g.strokeStyle = '#1a0f08'; g.lineWidth = 1.4; g.beginPath(); g.ellipse(0, 0, 9, 4.4, 0, 0, 6.29); g.fill(); g.stroke(); g.fillStyle = '#c98d3a'; g.beginPath(); g.ellipse(0, -1.6, 6.4, 3, 0, 0, 6.29); g.fill()
    g.strokeStyle = '#1a0f08'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, -2); g.lineTo(0, -36); g.stroke(); g.strokeStyle = '#e8c274'; g.lineWidth = 2; g.stroke()
    g.fillStyle = '#b3342b'; g.strokeStyle = '#1a0f08'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(1, -36); g.quadraticCurveTo(11, -40, 23, -34); g.lineTo(18, -28); g.lineTo(23, -21); g.quadraticCurveTo(11, -26, 1, -21); g.closePath(); g.fill(); g.stroke(); g.fillStyle = 'rgba(255,214,170,0.35)'; g.beginPath(); g.moveTo(1.6, -35); g.quadraticCurveTo(10, -38, 20, -33.6); g.lineTo(18, -31); g.quadraticCurveTo(10, -34, 1.6, -31); g.fill()
    g.restore()
  }
  return {
    planejar, andar, medir, grupo, plano: () => plano, modo: () => modo, andando: () => Boolean(anda), diaAgora: () => estado.ver().dias,
    trocarModo(m) { modo = m; plano.feito = 0; aoMudar(); vista.pedirQuadro() },
    largar() { const h = Boolean(plano || regua); if (!anda) plano = null; regua = null; aoMudar(); vista.pedirQuadro(); return h }, emDias,
  }
}
