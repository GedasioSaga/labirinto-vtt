// Do desenho em curvas para a imagem pronta: cada aparência de pino vira uma imagem guardada, e o quadro só a cola. É isto que deixa 300 pinos leves.
import { FORMAS, SILHUETA, pintarIcone, pintarPino } from '../arte/pinos.js'
import { criarPena, elipse, noCanvas } from '../../../vendedor/fonte/arte/pena.js'

export const DPR = Math.min(2, window.devicePixelRatio || 1)
const TETO_DE_IMAGENS = 1400
/** Os tamanhos em que se pinta: entre um e outro a imagem se estica, e ninguém nota. */
const DEGRAU = 0.2

// ---------------------------------------------------------------- fotos do mestre
const fotos = new Map()
const aoChegar = new Set()
export const quandoFotoChegar = (fn) => aoChegar.add(fn)
export function foto(url) {
  let f = fotos.get(url)
  if (!f) {
    f = { id: fotos.size + 1, img: null }
    fotos.set(url, f)
    const img = new Image()
    img.onload = () => { f.img = img; for (const fn of aoChegar) fn() }
    img.src = url
  }
  return f
}
function colarFoto(ctx, img, { d, caixa: [x, y, w, h] }) {
  const e = Math.max(w / img.width, h / img.height)
  ctx.save()
  ctx.clip(new Path2D(d))
  ctx.drawImage(img, x + (w - img.width * e) / 2, y + (h - img.height * e) / 2, img.width * e, img.height * e)
  ctx.restore()
}
/** O passo 'foto' é desta página: o resto a pena já sabe pintar. */
function pintarPassos(ctx, passos, img) {
  const i = passos.findIndex((p) => p.t === 'foto')
  if (i < 0) { noCanvas(ctx, passos); return }
  noCanvas(ctx, passos.slice(0, i))
  if (img) colarFoto(ctx, img, passos[i])
  noCanvas(ctx, passos.slice(i + 1))
}

// ---------------------------------------------------------------- imagens guardadas
const guardadas = new Map()
function guardar(chave, fazer) {
  let s = guardadas.get(chave)
  if (!s) { s = fazer(); if (guardadas.size > TETO_DE_IMAGENS) guardadas.clear(); guardadas.set(chave, s) }
  return s
}
const degrauDe = (e) => Math.max(DEGRAU, Math.ceil(e / DEGRAU) * DEGRAU)
function tela(x, y, w, h, e, fn) {
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.ceil(w * e)); c.height = Math.max(1, Math.ceil(h * e))
  const ctx = c.getContext('2d')
  ctx.setTransform(e, 0, 0, e, -x * e, -y * e)
  fn(ctx)
  return { c, x, y, w: c.width / e, h: c.height / e }
}
/** A imagem do pino. `escala`: pixels da tela por unidade do desenho. `cinza`: já usado. */
export function imagemDoPino(p, escala, cinza = false) {
  const e = degrauDe(escala) * DPR
  const f = p.foto ? foto(p.foto) : null
  const comFoto = f?.img ? f.id : 0
  return guardar(`${p.forma}|${p.cor}|${p.material}|${p.icone}|${comFoto}|${e.toFixed(2)}|${cinza ? 1 : 0}`, () => {
    if (cinza) { const cor = imagemDoPino(p, escala); return tela(cor.x, cor.y, cor.w, cor.h, e, (ctx) => { ctx.filter = 'grayscale(0.9) brightness(0.86) contrast(0.9)'; ctx.drawImage(cor.c, cor.x, cor.y, cor.w, cor.h) }) }
    const [x, y, w, h] = FORMAS[p.forma].cabe
    return tela(x - 6, y - 8, w + 16, h + 18, e, (ctx) => pintarPassos(ctx, pintarPino({ ...p, foto: Boolean(comFoto) }), f?.img))
  })
}
/** A sombra de quem está em pé, deitada para baixo e para a direita. */
export function sombraDoPino(forma, escala) {
  if (!SILHUETA[forma]) return null
  const e = degrauDe(escala) * DPR * 0.6
  return guardar(`sombra|${forma}|${e.toFixed(2)}`, () => tela(-30, -8, 150, 54, e, (ctx) => { ctx.filter = `blur(${(2.4 * e).toFixed(1)}px)`; ctx.transform(1, 0, -0.55, -0.24, 0, 0); ctx.fillStyle = 'rgba(33, 22, 18, 0.5)'; ctx.fill(new Path2D(SILHUETA[forma])) }))
}
/** Selo pequeno de estado, no canto do pino. */
export function selo(icone, fundo, tinta, lado) {
  const e = degrauDe(lado / 24) * DPR
  return guardar(`selo|${icone}|${fundo}|${e.toFixed(2)}`, () => tela(-2, -2, 28, 28, e, (ctx) => {
    const p = criarPena()
    p.cheio(elipse(12.6, 13.4, 11), 'rgba(20, 12, 8, 0.45)', { borrao: 1.6 * e }).cheio(elipse(12, 12, 11), fundo).traco(elipse(12, 12, 10.2), 'rgba(255, 240, 210, 0.5)', 1.2)
    if (icone === 'cego') p.traco('M6 12C8 8.600 9.800 7.400 12 7.400S16 8.600 18 12C16 15.400 14.200 16.600 12 16.600S8 15.400 6 12Z', tinta, 1.7).cheio(elipse(12, 12, 1.900), tinta).traco('M6.500 17.500L17.500 6.500', fundo, 4).traco('M6.500 17.500L17.500 6.500', tinta, 1.9)
    else if (icone === 'certo') p.traco('M7 12.400L10.600 16L17 8.600', tinta, 2.4)
    else pintarIcone(p, icone, 12, 12, 14, tinta, fundo)
    noCanvas(ctx, p.passos)
  }))
}
const LETRA_DO_NOME = "600 13px 'Segoe UI Variable Text', 'Segoe UI', system-ui, sans-serif"
const regua = document.createElement('canvas').getContext('2d')
regua.font = LETRA_DO_NOME
/** O nome embaixo do pino: letra clara com contorno escuro, para ler em qualquer chão. Comprido demais termina em reticências. */
export function nomeDoPino(texto, cabe = 168) {
  return guardar(`nome|${texto}`, () => {
    let t = texto
    while (t.length > 4 && regua.measureText(t).width > cabe) t = `${t.replace('…', '').slice(0, -1).trimEnd()}…`
    const w = Math.ceil(regua.measureText(t).width) + 12
    return tela(-w / 2, 0, w, 21, DPR, (ctx) => {
      ctx.font = LETRA_DO_NOME; ctx.textAlign = 'center'; ctx.lineJoin = 'round'
      // Contorno fino mais uma sombra macia: só o contorno deixava um pontinho claro no meio de cada "o".
      ctx.shadowColor = 'rgba(28, 19, 14, 0.95)'; ctx.shadowBlur = 3 * DPR
      ctx.strokeStyle = 'rgba(28, 19, 14, 0.7)'; ctx.lineWidth = 2; ctx.strokeText(t, 0, 14.5)
      ctx.fillStyle = '#fbf1dc'; ctx.fillText(t, 0, 14.5); ctx.fillText(t, 0, 14.5)
      ctx.shadowColor = 'transparent'; ctx.fillText(t, 0, 14.5)
    })
  })
}
export const colar = (ctx, s, e = 1) => ctx.drawImage(s.c, s.x * e, s.y * e, s.w * e, s.h * e)

/** Um pino parado num quadradinho, para botões, listas e cartões. */
export function miniatura(p, lado, margem = 2, classe = 'mini') {
  const c = document.createElement('canvas')
  c.width = c.height = lado * DPR
  c.style.width = c.style.height = `${lado}px`
  c.className = classe
  c.setAttribute('aria-hidden', 'true')
  const pintar = () => {
    const [x, y, w, h] = FORMAS[p.forma].cabe
    const e = (lado - margem * 2) / Math.max(w, h)
    const s = imagemDoPino(p, e)
    const ctx = c.getContext('2d')
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0)
    ctx.clearRect(0, 0, lado, lado)
    ctx.translate(lado / 2 - (x + w / 2) * e, lado / 2 - (y + h / 2) * e)
    colar(ctx, s, e)
  }
  pintar()
  if (p.foto && !foto(p.foto).img) { const uma = () => { aoChegar.delete(uma); pintar() }; aoChegar.add(uma) }
  return c
}
/** Só o ícone, para a escolha de ícones e os botões de frase. */
export function iconeSvg(id, icones, classe = 'glifo') {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', classe); s.setAttribute('aria-hidden', 'true')
  const i = icones[id]
  const por = (d, props) => { const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); for (const [k, v] of Object.entries(props)) p.setAttribute(k, v); s.append(p) }
  for (const [d, esp] of i.t ?? []) por(d, { fill: 'none', stroke: 'currentColor', 'stroke-width': esp, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })
  for (const d of i.c ?? []) por(d, { fill: 'currentColor' })
  for (const d of i.v ?? []) por(d, { class: 'glifo__vao' })
  for (const d of i.c2 ?? []) por(d, { fill: 'currentColor' })
  return s
}
