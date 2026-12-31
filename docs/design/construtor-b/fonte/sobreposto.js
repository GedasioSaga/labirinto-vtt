/** O QUE SE DESENHA POR CIMA DO MAPA: a escolha, as alças, a prévia do pincel, a gente na rua, as vistas e a névoa da jogadora. */
import { linhaDaRua } from '../../cidades/fonte/ruas.js'
import { linhaDe } from './alcas.js'
import { cantosDe, centroDoPoligono } from './geometria.js'
import { RAMOS } from './gente.js'
import { USOS, acharCoisa, contornoDaArea, raioDoObjeto } from './modelo.js'
import { lugarNaHora } from './passeio.js'

export const LATAO = '#f3ba66'
const ESCURO = 'rgba(18, 14, 9, 0.85)'
const VEU = 'rgba(15, 13, 16, 0.66)'
const NEVOA = '#0c0b0d'
/** Quanto a névoa clareia além da beira do que ela conhece, em quadrados. */
const BEIRA_DA_NEVOA = 7

export function tracar(ctx, p, fechada, { x, y, escala }) {
  ctx.beginPath()
  p.forEach(([a, b], i) => (i ? ctx.lineTo((a - x) * escala, (b - y) * escala) : ctx.moveTo((a - x) * escala, (b - y) * escala)))
  if (fechada) ctx.closePath()
}
/** Linha clara com contorno escuro: lê em cima de mato, telha ou areia. */
function contornar(ctx, k, { cor = LATAO, grosso = 2.4, risco = null } = {}) {
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  ctx.setLineDash([])
  ctx.strokeStyle = ESCURO
  ctx.lineWidth = (grosso + 2.6) * k
  ctx.stroke()
  if (risco) ctx.setLineDash(risco.map((v) => v * k))
  ctx.strokeStyle = cor
  ctx.lineWidth = grosso * k
  ctx.stroke()
  ctx.setLineDash([])
}

export function desenharEscolha(ctx, estado, escolha, vista, k, fraca = false, mudar = null) {
  const estilo = fraca ? { cor: 'rgba(255, 244, 220, 0.9)', grosso: 1.6 } : {}
  for (const ref of escolha) {
    const firme = acharCoisa(estado, ref)
    const c = firme && mudar ? mudar(ref, firme) : firme
    if (!c) continue
    if (c.w) tracar(ctx, cantosDe(c), true, vista)
    else if (ref.tipo === 'objeto') { ctx.beginPath(); ctx.arc((c.x - vista.x) * vista.escala, (c.y - vista.y) * vista.escala, Math.max(6 * k, raioDoObjeto(c) * vista.escala), 0, Math.PI * 2) }
    else {
      tracar(ctx, linhaDe(ref, c), false, vista)
      if ((ref.tipo === 'rua' || ref.tipo === 'muro') && !fraca) { ctx.strokeStyle = 'rgba(243, 186, 102, 0.3)'; ctx.lineWidth = c.largura * vista.escala; ctx.lineJoin = 'round'; ctx.stroke() }
      if (ref.tipo === 'area' && !fraca) { ctx.fillStyle = 'rgba(243, 186, 102, 0.07)'; ctx.fill() }
    }
    contornar(ctx, k, estilo)
  }
}
export function desenharQuarteirao(ctx, q, vista, k) {
  tracar(ctx, q.contorno, true, vista)
  ctx.fillStyle = 'rgba(243, 186, 102, 0.16)'
  ctx.fill()
  contornar(ctx, k, { risco: [7, 5] })
}

export function desenharAlcas(ctx, alcas, vista, k, naMira) {
  for (const a of alcas) {
    const [x, y] = [(a.x - vista.x) * vista.escala, (a.y - vista.y) * vista.escala]
    const g = (a === naMira ? 1.25 : 1) * k
    ctx.beginPath()
    if (a.q === 'meio') { const r = 5 * g; ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y); ctx.closePath() }
    else if (a.q === 'lado') ctx.roundRect(x - 5 * g, y - 5 * g, 10 * g, 10 * g, 2 * g)
    else ctx.arc(x, y, (a.q === 'mover' || a.q === 'girar' ? 12 : 6.5) * g, 0, Math.PI * 2)
    ctx.fillStyle = a.q === 'meio' ? 'rgba(34, 25, 14, 0.92)' : a.q === 'mover' || a.q === 'girar' ? '#2a1e12' : '#fff4dc'
    ctx.strokeStyle = a === naMira ? '#fff' : a.q === 'meio' ? LATAO : a.q === 'mover' || a.q === 'girar' ? LATAO : '#7a4d17'
    ctx.lineWidth = 2 * k
    ctx.fill()
    ctx.stroke()
    if (a.q === 'mover') setas(ctx, x, y, g)
    if (a.q === 'girar') volta(ctx, x, y, g)
  }
}
function setas(ctx, x, y, g) {
  ctx.beginPath()
  for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    ctx.moveTo(x, y); ctx.lineTo(x + u * 7 * g, y + v * 7 * g)
    ctx.moveTo(x + (u * 4.6 - v * 2.4) * g, y + (v * 4.6 - u * 2.4) * g); ctx.lineTo(x + u * 7 * g, y + v * 7 * g); ctx.lineTo(x + (u * 4.6 + v * 2.4) * g, y + (v * 4.6 + u * 2.4) * g)
  }
  ctx.lineWidth = 1.6 * g
  ctx.stroke()
}
function volta(ctx, x, y, g) {
  ctx.beginPath()
  ctx.arc(x, y, 5.6 * g, -0.5, 4.3)
  const [px, py] = [x + Math.cos(-0.5) * 5.6 * g, y + Math.sin(-0.5) * 5.6 * g]
  ctx.moveTo(px - 4.4 * g, py - 0.4 * g); ctx.lineTo(px, py); ctx.lineTo(px + 1 * g, py - 4.2 * g)
  ctx.lineWidth = 1.7 * g
  ctx.stroke()
}

/** A prévia do traço. `d`: o que `desenhoDe` devolveu; `cor`: a do que vai nascer. */
export function desenharTraco(ctx, d, { cor, largura = 0, macia }, vista, k) {
  if (d.p.length < 2) return
  const linha = d.fechada || !macia || d.p.length < 3 ? d.p : linhaDaRua({ p: d.p })
  tracar(ctx, linha, d.fechada, vista)
  if (d.fechada && cor) { ctx.fillStyle = `${cor}66`; ctx.fill() }
  if (largura) { ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.strokeStyle = `${cor || '#c9bda4'}88`; ctx.lineWidth = largura * vista.escala; ctx.stroke() }
  contornar(ctx, k, { cor: '#fff1d6' })
}
export function desenharPonta(ctx, [mx, my], raio, vista, k) {
  ctx.beginPath()
  ctx.arc((mx - vista.x) * vista.escala, (my - vista.y) * vista.escala, Math.max(4 * k, raio * vista.escala), 0, Math.PI * 2)
  contornar(ctx, k, { cor: '#fff1d6', grosso: 1.6 })
}
export function desenharLaco(ctx, a, b, vista, k) {
  tracar(ctx, [a, [b[0], a[1]], b, [a[0], b[1]]], true, vista)
  ctx.fillStyle = 'rgba(243, 186, 102, 0.12)'
  ctx.fill()
  contornar(ctx, k, { risco: [6, 5], grosso: 1.6 })
}

const noMapa = (ctx, vista, fazer) => { ctx.save(); ctx.setTransform(vista.escala, 0, 0, vista.escala, -vista.x * vista.escala, -vista.y * vista.escala); fazer(); ctx.restore() }
export function desenharVista(ctx, { manchas }, trechos, vista, k) {
  ctx.fillStyle = VEU
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height)
  noMapa(ctx, vista, () => {
    ctx.lineWidth = Math.min(0.5, (1.2 * k) / vista.escala)
    ctx.strokeStyle = 'rgba(10, 8, 6, 0.75)'
    for (const { cor, traco } of manchas) { ctx.fillStyle = cor; ctx.fill(traco); ctx.stroke(traco) }
    ctx.lineCap = 'round'
    for (const t of trechos || []) {
      ctx.beginPath(); ctx.moveTo(...t.a); ctx.lineTo(...t.b)
      ctx.strokeStyle = `hsl(${262 + t.forca * 136}, ${36 + t.forca * 48}%, ${44 + t.forca * 24}%)`
      ctx.lineWidth = Math.max((2.5 * k) / vista.escala, 0.7 + t.forca * t.r * 1.9)
      ctx.stroke()
    }
  })
}

/** Cada pessoa é um ponto com sombra, na cor do ramo dela. */
export function desenharGente(ctx, gente, hora, vista, k, destaque) {
  const r = Math.max(2 * k, 0.42 * vista.escala)
  const [x1, y1] = [vista.x + ctx.canvas.width / vista.escala, vista.y + ctx.canvas.height / vista.escala]
  for (const p of gente) {
    if (p.caixa[0] > x1 || p.caixa[2] < vista.x || p.caixa[1] > y1 || p.caixa[3] < vista.y) continue
    const lugar = lugarNaHora(p, hora)
    if (!lugar) continue
    const [x, y] = [(lugar[0] - vista.x) * vista.escala, (lugar[1] - vista.y) * vista.escala]
    const meu = p.casa === destaque
    ctx.fillStyle = 'rgba(10, 7, 4, 0.5)'
    ctx.beginPath(); ctx.arc(x + r * 0.45, y + r * 0.6, r * 1.1, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = RAMOS[p.ramo]?.[1] || '#d8cdb6'
    ctx.strokeStyle = meu ? '#fff' : 'rgba(22, 14, 8, 0.9)'
    ctx.lineWidth = (meu ? 2.2 : 1) * k
    ctx.beginPath(); ctx.arc(x, y, r * (meu ? 1.5 : 1), 0, Math.PI * 2); ctx.fill(); ctx.stroke()
  }
}

/** `so`: só estes bairros. `menos`: o escolhido não leva nome em cima, porque ali ficam as alças dele. */
export function escreverNomes(ctx, estado, vista, k, so = null, menos = null) {
  const grande = Math.min(30, Math.max(15, vista.escala / k * 5)) * k
  ctx.font = `400 ${grande}px 'Sitka Display', Constantia, Georgia, serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.lineJoin = 'round'
  for (const a of estado.areas) {
    if (a.pai !== null || a.banda || USOS[a.uso].semCasa || a.id === menos || (so && !so.has(a.id))) continue
    const [x, y] = centroDoPoligono(contornoDaArea(a))
    const [px, py] = [(x - vista.x) * vista.escala, (y - vista.y) * vista.escala]
    if (px < -200 || py < -60 || px > ctx.canvas.width + 200 || py > ctx.canvas.height + 60) continue
    ctx.strokeStyle = 'rgba(20, 13, 7, 0.82)'
    ctx.lineWidth = 5 * k
    ctx.strokeText(a.nome, px, py)
    ctx.fillStyle = '#fbf1dc'
    ctx.fillText(a.nome, px, py)
  }
}

/** A névoa da jogadora: tudo fechado, menos os bairros que ela conhece. Opaca de verdade: nada do mestre aparece por baixo. */
export function criarNevoa() {
  const c = document.createElement('canvas').getContext('2d')
  let de = null
  return (ctx, estado, vista) => {
    if (!de || de[0] !== estado.conhecidas || de[1] !== estado.areas) {
      de = [estado.conhecidas, estado.areas]
      Object.assign(c.canvas, { width: estado.largura, height: estado.altura })
      c.fillStyle = NEVOA
      c.fillRect(0, 0, estado.largura, estado.altura)
      c.globalCompositeOperation = 'destination-out'
      c.filter = 'blur(2.5px)'
      c.lineWidth = BEIRA_DA_NEVOA * 2
      c.lineJoin = 'round'
      for (const a of estado.areas) if (estado.conhecidas.includes(a.id)) { tracar(c, contornoDaArea(a), true, { x: 0, y: 0, escala: 1 }); c.fill(); c.stroke() }
    }
    ctx.fillStyle = NEVOA
    const [x, y, w, h] = [-vista.x * vista.escala, -vista.y * vista.escala, estado.largura * vista.escala, estado.altura * vista.escala]
    const { width: L, height: A } = ctx.canvas
    ctx.fillRect(0, 0, L, Math.max(0, y)); ctx.fillRect(0, y + h, L, Math.max(0, A - y - h)); ctx.fillRect(0, 0, Math.max(0, x), A); ctx.fillRect(x + w, 0, Math.max(0, L - x - w), A)
    ctx.drawImage(c.canvas, x, y, w, h)
  }
}
