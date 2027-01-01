/** MOLDURA, TÍTULO, LEGENDA, ROSA E ESCALA: as peças da folha, que cada estilo veste do seu jeito. */
import { ALT, LARG, criarRuido, entre } from '../../regras/mundo/base'
import { medir } from '../../regras/mundo/rotulos'
import { TIPOS_DE_LUGAR } from '../../regras/mundo/lugares'
import { TEMAS } from '../../regras/mundo/reinos'
import type { TipoDeLugar } from '../../types/mapa/mundo'
import type { Letra } from '../../regras/mundo/rotulos'
import type { Mundo, PecaPosta, Reino } from '../../regras/mundo/tipos'
import type { Pincel } from './cores'
import type { EstiloDoPintor } from './tipos'
import { desenharIcone } from './icones'

export const fonte = (nome: Letra, tam: number) => `${tam}px ${nome}`
export function escrever(g: Pincel, nome: Letra, tam: number, texto: string, x: number, y: number, cor: string | CanvasGradient, halo?: string | null, espaco = 0): void {
  g.font = fonte(nome, tam); g.textBaseline = 'alphabetic'; g.textAlign = 'left'
  const px = x - medir(nome, texto, tam, espaco) / 2
  const passar = (f: (c: string, q: number) => void) => { if (!espaco) { f(texto, px); return } let q = px; for (const c of texto) { f(c, q); q += medir(nome, c, tam) + espaco * tam } }
  if (halo) { g.strokeStyle = halo; g.lineWidth = tam * 0.24; g.lineJoin = 'round'; passar((c, q) => g.strokeText(c, q, y)) }
  g.fillStyle = cor; passar((c, q) => g.fillText(c, q, y))
}
const OURO = (g: Pincel, x0: number, y0: number, x1: number, y1: number): CanvasGradient => { const b = g.createLinearGradient(x0, y0, x1, y1); b.addColorStop(0, '#f6e3ae'); b.addColorStop(0.45, '#d3a858'); b.addColorStop(0.7, '#a97c34'); b.addColorStop(1, '#e8cd8c'); return b }

/** Arabesco de canto, desenhado para o canto de cima à esquerda. */
function arabesco(g: Pincel, t: number): void {
  g.lineCap = 'round'
  const espiral = (x: number, y: number, r: number, a0: number, giro: number) => { g.beginPath(); for (let i = 0; i <= 26; i += 1) { const u = i / 26, a = a0 + giro * u * 4.6, q = r * (1 - u * 0.84); const px = x + Math.cos(a) * q, py = y + Math.sin(a) * q; if (i) g.lineTo(px, py); else g.moveTo(px, py) } g.stroke() }
  g.lineWidth = t * 0.022
  g.beginPath(); g.moveTo(0, t); g.bezierCurveTo(t * 0.05, t * 0.5, t * 0.5, t * 0.05, t, 0); g.stroke()
  espiral(t * 0.3, t * 0.52, t * 0.15, 2.4, 1); espiral(t * 0.52, t * 0.3, t * 0.15, 2.3, -1); espiral(t * 0.17, t * 0.8, t * 0.1, 2.2, 1); espiral(t * 0.8, t * 0.17, t * 0.1, 2.5, -1)
  g.beginPath(); for (const [x, y, r] of [[0.2, 0.2, 0.05], [0.34, 0.34, 0.03], [0.1, 0.1, 0.025]]) { g.moveTo(t * (x + r), t * y); g.arc(t * x, t * y, t * r, 0, 6.29) } g.fill()
  for (const [a, b] of [[0.62, 0.05], [0.05, 0.62]]) { g.beginPath(); g.ellipse(t * a, t * b, t * 0.06, t * 0.02, a > b ? -0.25 : 1.82, 0, 6.29); g.fill() }
}

export function pintarMoldura(g: Pincel, estilo: EstiloDoPintor, mundo: Mundo): void {
  const m = estilo.moldura
  if (m === 'ouro') {
    const e = 26
    g.fillStyle = '#081521'; g.beginPath(); g.rect(0, 0, LARG, ALT); g.rect(e, e, LARG - 2 * e, ALT - 2 * e); g.fill('evenodd')
    g.strokeStyle = OURO(g, 0, 0, LARG, ALT); g.lineWidth = 2.6; g.strokeRect(e, e, LARG - 2 * e, ALT - 2 * e)
    g.lineWidth = 1; g.strokeRect(e - 8, e - 8, LARG - 2 * e + 16, ALT - 2 * e + 16); g.strokeRect(e + 7, e + 7, LARG - 2 * e - 14, ALT - 2 * e - 14)
    for (const [x, y, sx, sy] of [[e, e, 1, 1], [LARG - e, e, -1, 1], [e, ALT - e, 1, -1], [LARG - e, ALT - e, -1, -1]]) { g.save(); g.translate(x, y); g.scale(sx, sy); g.strokeStyle = OURO(g, 0, 0, 120, 120); g.fillStyle = g.strokeStyle; arabesco(g, 118); g.restore() }
    g.fillStyle = OURO(g, 0, 0, LARG, 0); for (const [x, y, v] of [[LARG / 2, e, 0], [LARG / 2, ALT - e, 0], [e, ALT / 2, 1], [LARG - e, ALT / 2, 1]]) { g.save(); g.translate(x, y); if (v) g.rotate(Math.PI / 2); g.beginPath(); g.moveTo(-74, 0); g.quadraticCurveTo(-26, -3, -13, 0); g.lineTo(0, -10); g.lineTo(13, 0); g.quadraticCurveTo(26, -3, 74, 0); g.quadraticCurveTo(26, 3, 13, 0); g.lineTo(0, 10); g.lineTo(-13, 0); g.quadraticCurveTo(-26, 3, -74, 0); g.fill(); g.restore() }
  } else if (m === 'fina') {
    const e = 24; g.fillStyle = estilo.natural ? '#f4f1e8' : '#efe6d0'; g.beginPath(); g.rect(0, 0, LARG, ALT); g.rect(e, e, LARG - 2 * e, ALT - 2 * e); g.fill('evenodd')
    g.strokeStyle = estilo.texto; g.lineWidth = 2.2; g.strokeRect(e, e, LARG - 2 * e, ALT - 2 * e); g.lineWidth = 0.9; g.strokeRect(e - 6, e - 6, LARG - 2 * e + 12, ALT - 2 * e + 12)
  } else if (m === 'atlas') {
    const e = 34; g.fillStyle = '#f8f6ee'; g.beginPath(); g.rect(0, 0, LARG, ALT); g.rect(e, e, LARG - 2 * e, ALT - 2 * e); g.fill('evenodd')
    g.fillStyle = '#1f2426'; const lon = (LARG - 2 * e) / 24, lat = (ALT - 2 * e) / 16
    for (let i = 0; i < 24; i += 2) { g.fillRect(e + i * lon, e - 6, lon, 5); g.fillRect(e + i * lon, ALT - e + 1, lon, 5) } for (let i = 0; i < 16; i += 2) { g.fillRect(e - 6, e + i * lat, 5, lat); g.fillRect(LARG - e + 1, e + i * lat, 5, lat) }
    g.strokeStyle = '#1f2426'; g.lineWidth = 1.6; g.strokeRect(e, e, LARG - 2 * e, ALT - 2 * e); g.lineWidth = 0.8; g.strokeRect(e - 7, e - 7, LARG - 2 * e + 14, ALT - 2 * e + 14)
    for (const l of linhasDaGrade(mundo)) { if (l.lat) { escrever(g, 'atlas', 11, l.nome, 14, l.y + 4, '#1f2426'); escrever(g, 'atlas', 11, l.nome, LARG - 14, l.y + 4, '#1f2426') } else { escrever(g, 'atlas', 11, l.nome, l.x, 20, '#1f2426'); escrever(g, 'atlas', 11, l.nome, l.x, ALT - 11, '#1f2426') } }
  }
}
export type LinhaDaGrade = { nome: string } & ({ lat: true; y: number } | { lat: false; x: number })
/** Latitude e longitude redondas, com o passo que o tamanho do mapa pede. */
export function linhasDaGrade(mundo: Mundo): LinhaDaGrade[] {
  const [a, b] = mundo.latitudes, passo = a - b > 100 ? 20 : a - b > 40 ? 10 : 5, l: LinhaDaGrade[] = []
  for (let v = Math.ceil(b / passo) * passo; v <= a; v += passo) { const y = (a - v) / (a - b) * ALT; if (y > 60 && y < ALT - 60) l.push({ lat: true, y, nome: v === 0 ? '0°' : `${Math.abs(v)}° ${v > 0 ? 'N' : 'S'}` }) }
  const graus = mundo.escolhas.tamanho === 'mundi' ? 360 : entre(mundo.escolhas.largura / 90, 8, 120), p = graus > 200 ? 30 : graus > 40 ? 10 : graus > 16 ? 5 : 2
  for (let v = p; v < graus; v += p) { const x = v / graus * LARG; if (x > 70 && x < LARG - 70) l.push({ lat: false, x, nome: mundo.escolhas.tamanho === 'mundi' ? `${Math.abs(v - 180)}°${v < 180 ? ' O' : v > 180 ? ' L' : ''}` : `${v}° L` }) }
  return l
}

function painel(g: Pincel, estilo: EstiloDoPintor, p: PecaPosta): void {
  const { x, y, w, h } = p
  if (estilo.caixa === 'ouro') {
    g.fillStyle = estilo.papel; g.beginPath(); g.rect(x, y, w, h); g.fill(); g.strokeStyle = OURO(g, x, y, x + w, y + h); g.lineWidth = 1.6; g.strokeRect(x, y, w, h); g.lineWidth = 0.7; g.strokeRect(x + 5, y + 5, w - 10, h - 10)
    g.fillStyle = '#d3a858'; for (const [a, b] of [[x, y], [x + w, y], [x, y + h], [x + w, y + h]]) { g.beginPath(); g.moveTo(a, b - 7); g.lineTo(a + 7, b); g.lineTo(a, b + 7); g.lineTo(a - 7, b); g.fill() }
  } else if (estilo.caixa === 'papel') {
    const r = criarRuido(9), borda: [number, number][] = []
    for (const [ax, ay, bx, by] of [[x, y, x + w, y], [x + w, y, x + w, y + h], [x + w, y + h, x, y + h], [x, y + h, x, y]]) { const n = Math.round(Math.hypot(bx - ax, by - ay) / 7); for (let i = 0; i < n; i += 1) { const t = i / n, d = r.n(ax * 0.1 + i * 0.7, ay * 0.1) * 2.2; borda.push([ax + (bx - ax) * t + d, ay + (by - ay) * t + d]) } }
    const traco = () => { g.beginPath(); borda.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); g.closePath() }
    g.save(); g.translate(3, 4); g.fillStyle = 'rgba(40,24,10,0.35)'; traco(); g.fill(); g.restore()
    const b = g.createRadialGradient(x + w / 2, y + h / 2, 10, x + w / 2, y + h / 2, Math.hypot(w, h) * 0.56); b.addColorStop(0, '#f3dcb0'); b.addColorStop(0.75, '#e6c48f'); b.addColorStop(1, '#b98c56'); g.fillStyle = b; traco(); g.fill(); g.strokeStyle = 'rgba(70,42,20,0.75)'; g.lineWidth = 1.2; g.stroke()
  } else { g.fillStyle = estilo.papel; g.fillRect(x, y, w, h); g.strokeStyle = estilo.texto; g.lineWidth = estilo.caixa === 'atlas' ? 2.2 : 1.6; g.strokeRect(x, y, w, h); g.lineWidth = 0.7; g.strokeRect(x + 4, y + 4, w - 8, h - 8) }
}

export function pintarTitulo(g: Pincel, estilo: EstiloDoPintor, mundo: Mundo): void {
  const p = mundo.pecas.titulo, cx = p.x + p.w / 2, f = estilo.letra.reino, ouro = estilo.caixa === 'ouro', texto = estilo.caixa === 'atlas' ? mundo.titulo : mundo.titulo.toUpperCase()
  if (!ouro) painel(g, estilo, p)
  let tam = 62; const espaco = f === 'titulo' || f === 'antiga' ? 0.08 : 0.02
  tam = Math.min(tam, (p.w - 40) / medir(f, texto, 1, espaco))
  const y = p.y + 74
  if (ouro) {
    g.fillStyle = OURO(g, cx - 60, p.y, cx + 60, p.y + 20); g.strokeStyle = g.fillStyle; g.lineWidth = 1.6; g.beginPath(); g.moveTo(cx - 46, p.y + 17); g.lineTo(cx - 24, p.y + 3); g.lineTo(cx - 14, p.y + 10); g.lineTo(cx, p.y - 7); g.lineTo(cx + 15, p.y + 10); g.lineTo(cx + 25, p.y + 2); g.lineTo(cx + 46, p.y + 17); g.stroke()
    escrever(g, f, tam, texto, cx, y, OURO(g, cx - p.w / 2, y - tam, cx + p.w / 2, y), 'rgba(4,14,24,0.75)', espaco)
    g.lineWidth = 1; g.beginPath(); g.moveTo(p.x + 20, y + 15); g.lineTo(cx - 14, y + 15); g.moveTo(cx + 14, y + 15); g.lineTo(p.x + p.w - 20, y + 15); g.stroke(); g.beginPath(); g.moveTo(cx, y + 9); g.lineTo(cx + 6, y + 15); g.lineTo(cx, y + 21); g.lineTo(cx - 6, y + 15); g.fill()
  } else escrever(g, f, tam, texto, cx, y, estilo.texto, null, espaco)
  const sub = mundo.subtitulo, fs = estilo.letra.mar
  escrever(g, fs, Math.min(20, (p.w - 40) / medir(fs, sub, 1)), sub, cx, y + (ouro ? 41 : 32), ouro ? '#dcc790' : estilo.texto, ouro ? 'rgba(4,14,24,0.6)' : null)
}

/** A tinta das letras soltas some quando o grupo já conhece o mar embaixo delas: um fio de papel em volta a segura. */
const voltaDaTinta = ({ caixa }: EstiloDoPintor): string | null => (caixa === 'ouro' ? 'rgba(4,14,24,0.6)' : caixa === 'papel' ? 'rgba(243,220,176,0.8)' : null)
export function pintarRosa(g: Pincel, estilo: EstiloDoPintor, mundo: Mundo): void {
  const p = mundo.pecas.rosa, cx = p.x + p.w / 2, cy = p.y + p.h / 2, R = p.w * 0.36, ouro = estilo.rosa === 'ouro'
  const claro = ouro ? '#f0d79c' : estilo.papel.startsWith('#') ? '#f3dcb0' : '#ffffff', escuro = ouro ? '#8c6428' : estilo.texto, linha = ouro ? '#d3a858' : estilo.texto
  g.strokeStyle = linha; g.lineWidth = 1.2; for (const r of [0.62, 0.68]) { g.beginPath(); g.arc(cx, cy, R * r, 0, 6.29); g.stroke() }
  const ponta = (a: number, r: number, l: number) => { const s = Math.sin(a), c = Math.cos(a); for (const [v, cor] of [[1, escuro], [-1, claro]] as const) { g.fillStyle = cor; g.beginPath(); g.moveTo(cx + c * r, cy + s * r); g.lineTo(cx + Math.cos(a + v * 0.78) * l, cy + Math.sin(a + v * 0.78) * l); g.lineTo(cx, cy); g.closePath(); g.fill(); g.stroke() } }
  g.lineWidth = 0.7; for (let i = 0; i < 4; i += 1) ponta(i * Math.PI / 2 + Math.PI / 4, R * 0.7, R * 0.15); for (let i = 0; i < 4; i += 1) ponta(i * Math.PI / 2, R * 1.08, R * 0.2)
  g.fillStyle = linha; g.beginPath(); g.arc(cx, cy, R * 0.07, 0, 6.29); g.fill()
  const f = estilo.letra.reino, t = 17; for (const [c, x, y] of [['N', 0, -R * 1.18], ['S', 0, R * 1.18 + t * 0.72], ['L', R * 1.24, t * 0.36], ['O', -R * 1.26, t * 0.36]] as const) escrever(g, f, t, c, cx + x, cy + y, ouro ? '#e8cd8c' : estilo.texto, ouro ? 'rgba(4,14,24,0.6)' : voltaDaTinta(estilo))
}

export function pintarEscala(g: Pincel, estilo: EstiloDoPintor, mundo: Mundo): void {
  const p = mundo.pecas.escala, ouro = estilo.caixa === 'ouro', cor = ouro ? '#e8cd8c' : estilo.texto, util = p.w - 60
  const bruto = util * mundo.km, ordem = 10 ** Math.floor(Math.log10(bruto)), total = [1, 2, 2.5, 5].map((v) => v * ordem).filter((v) => v <= bruto).pop() ?? ordem, L = total / mundo.km, x = p.x + 18, y = p.y + 34
  if (estilo.caixa === 'papel') { g.fillStyle = 'rgba(243,220,176,0.8)'; g.fillRect(x - 3, y - 3, L + 6, 12) }
  g.strokeStyle = cor; g.lineWidth = 1.2
  for (let i = 0; i < 4; i += 1) { g.fillStyle = i % 2 ? cor : ouro ? 'rgba(4,14,24,0.5)' : estilo.caixa === 'papel' ? '#f3dcb0' : '#ffffff'; g.fillRect(x + i * L / 4, y, L / 4, 6); g.strokeRect(x + i * L / 4, y, L / 4, 6) }
  for (let i = 0; i <= 4; i += 2) escrever(g, estilo.letra.lugar, 14, `${(total * i / 4).toLocaleString('pt-BR')}${i === 4 ? ' km' : ''}`, x + i * L / 4, y - 7, cor, voltaDaTinta(estilo))
}

const NA_LEGENDA: readonly TipoDeLugar[] = ['capital', 'cidade', 'porto', 'fortaleza', 'vila', 'mina', 'torre', 'templo', 'ruina', 'misterio']
type ItemDaLegenda = { nome: string } & ({ t: 'lugar'; id: TipoDeLugar } | { t: 'linha'; id: 'estrada' | 'rota' | 'fronteira' } | { t: 'reino'; r: Reino })
/** A legenda se faz com o que existe no mapa: símbolo que não aparece não entra. */
function itensDaLegenda(mundo: Mundo): ItemDaLegenda[] {
  const tem = new Set(mundo.lugares.map((l) => l.tipo)), l: ItemDaLegenda[] = []
  for (const t of NA_LEGENDA) if (tem.has(t)) l.push({ t: 'lugar', id: t, nome: TIPOS_DE_LUGAR[t].nome })
  if (mundo.estradas.length) l.push({ t: 'linha', id: 'estrada', nome: 'Estrada' })
  if (mundo.rotas.length) l.push({ t: 'linha', id: 'rota', nome: 'Rota de navio' })
  if (mundo.reinos.lista.length > 1) l.push({ t: 'linha', id: 'fronteira', nome: 'Fronteira' })
  return l
}
export function pintarLegenda(g: Pincel, estilo: EstiloDoPintor, mundo: Mundo, desenharLugar: (g: Pincel, id: TipoDeLugar, x: number, y: number, t: number) => void): void {
  const cheia = mundo.pecas.legenda, ouro = estilo.caixa === 'ouro', cor = ouro ? '#efe0b8' : estilo.texto, f = estilo.letra.lugar
  let itens = itensDaLegenda(mundo)
  if (estilo.icones) itens = mundo.reinos.lista.filter((r) => !r.calado).slice(0, 13).map((r): ItemDaLegenda => ({ t: 'reino', r, nome: `${r.nome}, ${TEMAS.find((x) => x.id === r.tema)?.nome.toLowerCase() ?? ''}` }))
  if (!itens.length) return
  // A caixa tem a altura do que está escrito nela; o lugar reservado é o da legenda cheia.
  const passo = Math.min(25, (cheia.h - 58) / itens.length), p = { ...cheia, h: Math.min(cheia.h, 58 + itens.length * passo) }
  painel(g, estilo, p)
  escrever(g, estilo.letra.reino, 17, 'Legenda', p.x + p.w / 2, p.y + 29, ouro ? '#e8cd8c' : estilo.texto)
  itens.forEach((it, i) => {
    const y = p.y + 47 + (i + 0.5) * passo, x = p.x + 33
    if (it.t === 'lugar') desenharLugar(g, it.id, x, y, passo * 1.06)
    else if (it.t === 'reino') { g.fillStyle = it.r.corTema ?? it.r.cor; g.beginPath(); g.arc(x, y, passo * 0.44, 0, 6.29); g.fill(); desenharIcone(g, it.r.tema, x, y, passo * 0.6, '#ffffff') }
    else { g.save(); g.strokeStyle = it.id === 'estrada' ? (ouro ? '#ecd9a6' : estilo.estrada) : it.id === 'rota' ? (ouro ? '#a9d3dc' : estilo.caixa === 'azul' ? cor : estilo.rota) : ouro ? '#fff1c9' : estilo.caixa === 'papel' ? '#6b3f2a' : estilo.fronteira || cor; g.lineWidth = it.id === 'fronteira' ? 1.8 : 1.6; g.setLineDash(it.id === 'rota' ? [4, 3] : it.id === 'fronteira' ? [1.5, 3.5] : []); g.lineCap = 'round'; g.beginPath(); g.moveTo(x - 14, y + 2); g.quadraticCurveTo(x, y - 5, x + 14, y + 1); g.stroke(); g.restore() }
    const t = Math.min(15.5, passo * 0.74, (p.w - 72) / medir(f, it.nome, 1)); g.font = fonte(f, t); g.textAlign = 'left'; g.fillStyle = cor; g.fillText(it.nome, p.x + 58, y + t * 0.32)
  })
}
