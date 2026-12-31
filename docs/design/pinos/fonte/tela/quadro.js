// O QUADRO: o mapa e tudo o que se finca nele, num canvas só. Só pinta quando algo muda ou se mexe. Não sabe quem é mestre ou jogadora:
// recebe uma VISTA pronta (vistas.js) e devolve os gestos.
import { FORMAS } from '../arte/pinos.js'
import { ALTURA, LARGURA } from '../conta/cenas.js'
import { degrauDoZoom, juntar, leque, raioDoMonte } from '../conta/juntar.js'
import { DPR, colar, imagemDoPino, nomeDoPino, quandoFotoChegar, selo, sombraDoPino } from './pintura.js'
import { imagens } from './nucleo.js'

const [PERTO, LONGE] = [150, 13]
/** Um pino de tamanho 1 com o mapa inteiro na tela mede isto por unidade do desenho. */
const PINO = 0.62
const CASA_CHEIA = 44
const [QUEDA, ASSENTA] = [130, 640]
const [DESLIZA, LEQUE] = [200, 190]
const TETO_DO_LEQUE = 14
const ARRASTO = 5
const AO_ALCANCE = 19
const suave = (k) => 1 - (1 - Math.min(1, k)) ** 3

// ---------------------------------------------------------------- as cenas
const fundos = new Map()
const aoAbrirFundo = new Set()
async function abrirFundo(nome) { const b = await createImageBitmap(await (await fetch(imagens[nome])).blob()); fundos.set(nome, b); for (const fn of aoAbrirFundo) fn() }
for (const nome of Object.keys(imagens)) if (nome.startsWith('cena:')) { fundos.set(nome, null); abrirFundo(nome) }

export function criarQuadro(canvas, { gestos = null, vivo = true } = {}) {
  const ctx = canvas.getContext('2d', { alpha: false })
  const q = { vista: null, cam: { x: LARGURA / 2, y: ALTURA / 2, e: 40 }, calmo: false, mao: null, laco: null, sel: new Set(), leque: null, sobre: null, folga: { cima: 0, baixo: 0, lado: 0, esquerda: 0 } }
  let [W, H, pedido, degrau, grupos, onde, alvo] = [1, 1, 0, 0, [], new Map(), null]
  /** O espelho cabe num cantinho: lá os montes são menores e os nomes não entram. */
  const miudo = vivo ? 1 : 0.5
  let desenhados = []
  let rato = null
  let foco = { id: null, k: 0, t: 0 }
  const animas = new Map()
  let ondas = []

  // ---------------------------------------------------------------- câmera
  const tela = (x, y) => [(x - q.cam.x) * q.cam.e + W / 2, (y - q.cam.y) * q.cam.e + H / 2]
  const mundo = (sx, sy) => [(sx - W / 2) / q.cam.e + q.cam.x, (sy - H / 2) / q.cam.e + q.cam.y]
  const fator = () => Math.min(1.5, Math.max(0.52, Math.sqrt(q.cam.e / CASA_CHEIA))) * PINO
  function prender() {
    const c = q.cam
    c.e = Math.min(PERTO, Math.max(LONGE, c.e))
    const [mw, mh] = [Math.max(LARGURA / 2 - 4, 0), Math.max(ALTURA / 2 - 3, 0)]
    c.x = Math.min(LARGURA / 2 + mw, Math.max(LARGURA / 2 - mw, c.x)); c.y = Math.min(ALTURA / 2 + mh, Math.max(ALTURA / 2 - mh, c.y))
  }
  function enquadrar() {
    const f = q.folga
    const [w, h] = [W - f.esquerda - f.lado, H - f.cima - f.baixo]
    const e = Math.min(w / (LARGURA + 0.6), h / (ALTURA + 0.6))
    q.cam = { e, x: LARGURA / 2 + (f.lado - f.esquerda) / 2 / e, y: ALTURA / 2 + (f.baixo - f.cima) / 2 / e }
    alvo = null
    pedir()
  }
  function ampliar(vezes, sx = W / 2, sy = H / 2) {
    alvo = null
    const [x, y] = mundo(sx, sy)
    q.cam.e = Math.min(PERTO, Math.max(LONGE, q.cam.e * vezes))
    q.cam.x = x - (sx - W / 2) / q.cam.e; q.cam.y = y - (sy - H / 2) / q.cam.e
    prender(); pedir()
  }
  /** Leva o olhar até um ponto. O movimento diz para que lado se foi. */
  function irPara(x, y, e = Math.max(q.cam.e, 52)) {
    const f = q.folga
    const para = { e, x: x + (f.lado - f.esquerda) / 2 / e, y: y + (f.baixo - f.cima) / 2 / e }
    if (q.calmo) { q.cam = para; prender() } else alvo = { de: { ...q.cam }, para, t0: performance.now(), dura: 280 }
    pedir()
  }

  // ---------------------------------------------------------------- montes
  function reagrupar(desliza = true) {
    if (!q.vista) return
    const antes = onde
    degrau = degrauDoZoom(q.cam.e)
    // O aberto, os escolhidos e o que está na mão nunca somem dentro de um monte.
    const soltos = new Set([...q.sel, ...(q.arrastando ?? []), ...q.vista.pinos.filter((p) => p.aberto).map((p) => p.id)])
    grupos = juntar(q.vista.pinos, raioDoMonte(degrau, q.vista.pinos.length) * miudo, soltos)
    onde = new Map()
    const t = performance.now()
    for (const g of grupos) {
      for (const id of g.ids) {
        onde.set(id, g)
        // Quem sai de um monte desliza do meio dele até o seu lugar.
        const a = antes.get(id)
        if (desliza && !q.calmo && g.ids.length === 1 && a && a.ids.length > 1 && !animas.has(id)) animas.set(id, { tipo: 'desliza', t0: t, dura: DESLIZA, dx: a.x - g.x, dy: a.y - g.y })
      }
    }
    if (q.leque && !grupos.some((g) => g.ids.length > 1 && g.ids.includes(q.leque.ids[0]))) q.leque = null
  }

  // ---------------------------------------------------------------- movimento
  const animar = (id, tipo, extra = {}) => { if (q.calmo && tipo !== 'surge') return; animas.set(id, { tipo, t0: performance.now(), dura: tipo === 'crava' ? QUEDA + ASSENTA : 900, ...extra }); pedir() }
  const onda = (x, y, cor, extra = {}) => { ondas.push({ x, y, cor, t0: performance.now(), dura: 900, raio: 46, ...extra }); pedir() }
  /** Onde o pino está agora, dentro da animação dele. */
  function jeito(id, t) {
    const a = animas.get(id)
    if (!a) return null
    const v = t - a.t0
    if (v < 0) return { op: 0 }
    if (v > a.dura) { animas.delete(id); return null }
    if (a.tipo === 'desliza') { const k = 1 - suave(v / a.dura); return { dx: a.dx * k * q.cam.e, dy: a.dy * k * q.cam.e } }
    if (a.tipo === 'surge') return { op: Math.min(1, v / 200) }
    if (a.tipo === 'abana') return { giro: (a.graus ?? 8) * Math.exp(-v / 230) * Math.sin((v / 260) * 6.283) }
    if (a.tipo === 'brisa') return { giro: 2.4 * Math.sin((v / a.dura) * 6.283) * Math.sin((v / a.dura) * 3.1416) }
    if (v < QUEDA) { const k = v / QUEDA; return { cai: (1 - k * k) * 58, op: Math.min(1, k * 2.4) } }
    const w = v - QUEDA
    return { giro: 8.5 * Math.exp(-w / 145) * Math.sin((w / 185) * 6.283), aperta: 0.07 * Math.exp(-w / 55), poeira: w }
  }

  // ---------------------------------------------------------------- pintar
  function chao(v) {
    const f = fundos.get(`cena:${v.cena}`)
    ctx.fillStyle = '#17140f'; ctx.fillRect(0, 0, W, H)
    const [x, y] = tela(0, 0)
    const [w, h] = [LARGURA * q.cam.e, ALTURA * q.cam.e]
    ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fillRect(x + 5, y + 7, w, h)
    if (f) ctx.drawImage(f, x, y, w, h); else { ctx.fillStyle = '#3f4a35'; ctx.fillRect(x, y, w, h) }
    for (const a of v.fechadas) {
      const [ax, ay] = tela(a.caixa[0], a.caixa[1])
      const [aw, ah] = [a.caixa[2] * q.cam.e, a.caixa[3] * q.cam.e]
      if (v.mestre) {
        ctx.save(); ctx.beginPath(); ctx.roundRect(ax, ay, aw, ah, 10); ctx.fillStyle = 'rgba(18, 13, 9, 0.46)'; ctx.fill(); ctx.setLineDash([7, 6]); ctx.strokeStyle = 'rgba(246, 203, 132, 0.6)'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.restore()
        const n = nomeDoPino(`${a.nome}: fechada para eles`, 300)
        ctx.save(); ctx.translate(ax + aw / 2, ay + 4); colar(ctx, n); ctx.restore()
      } else { const t = fundos.get(`cena:${v.cena}-${a.id}`); if (t) { ctx.globalAlpha = a.op ?? 1; const [bx, by] = a.tampa; const [tx, ty] = tela(bx, by); ctx.drawImage(t, tx, ty, (t.width / 52) * q.cam.e, (t.height / 52) * q.cam.e); ctx.globalAlpha = 1 } }
    }
  }
  function porta(d) {
    const [x, y] = tela(d.x, d.y)
    const e = q.cam.e
    ctx.save(); ctx.translate(x, y); if (d.emPe) ctx.rotate(Math.PI / 2)
    const w = 1.76 * e
    if (d.aberta) { ctx.translate(-w / 2, 0); ctx.rotate(-1.35); ctx.translate(w / 2, 0) }
    ctx.fillStyle = 'rgba(20,14,10,0.4)'; ctx.fillRect(-w / 2 + 2, -0.13 * e + 3, w, 0.28 * e)
    ctx.beginPath(); ctx.roundRect(-w / 2, -0.15 * e, w, 0.3 * e, 0.06 * e)
    ctx.fillStyle = '#efe0bd'; ctx.fill(); ctx.strokeStyle = '#5b4330'; ctx.lineWidth = Math.max(1.4, 0.05 * e); ctx.stroke()
    ctx.beginPath(); ctx.arc(w * 0.34, 0, 0.06 * e, 0, 7); ctx.fillStyle = '#a97a35'; ctx.fill()
    ctx.restore()
  }
  function ficha(f) {
    const [x, y] = tela(f.x, f.y)
    const r = Math.max(9, 0.43 * q.cam.e)
    ctx.save(); ctx.translate(x, y)
    ctx.beginPath(); ctx.ellipse(r * 0.18, r * 0.24, r * 1.05, r * 1.02, 0, 0, 7); ctx.fillStyle = 'rgba(28,19,14,0.42)'; ctx.fill()
    ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.fillStyle = f.eu ? '#f6cb84' : '#e8dcc2'; ctx.fill(); ctx.lineWidth = 1.4; ctx.strokeStyle = '#45321f'; ctx.stroke()
    const g = ctx.createLinearGradient(-r, -r, r, r); g.addColorStop(0, f.claro); g.addColorStop(0.6, f.cor); g.addColorStop(1, f.escuro)
    ctx.beginPath(); ctx.arc(0, 0, r * 0.8, 0, 7); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = f.escuro; ctx.lineWidth = 1.2; ctx.stroke()
    ctx.fillStyle = '#fff6e2'; ctx.font = `600 ${(r * 0.95).toFixed(1)}px 'Sitka Text', Constantia, serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(f.nome[0], 0, r * 0.06)
    ctx.restore()
    desenhados.push({ tipo: 'ficha', id: f.id, x, y, r: r + 3 })
  }
  const topoDe = (p, k) => { const [mx, my] = FORMAS[p.forma].meio; return [mx * k * p.tamanho, (my + (FORMAS[p.forma].emPe ? 18 : -14)) * k * p.tamanho] }
  function fio(f, k) {
    const pontos = f.pontos.map((id) => { const p = q.vista.porId.get(id); const g = onde.get(id); if (!p || !g) return null; const [x, y] = tela(g.ids.length > 1 ? g.x : p.x, g.ids.length > 1 ? g.y : p.y); const [dx, dy] = g.ids.length > 1 ? [0, -16] : topoDe(p, k); return { x: x + dx, y: y + dy, passo: f.passos?.get(id) } }).filter(Boolean)
    ctx.lineCap = 'round'
    for (let i = 1; i < pontos.length; i++) {
      const [a, b] = [pontos[i - 1], pontos[i]]
      const cede = Math.min(46, Math.hypot(b.x - a.x, b.y - a.y) * 0.1)
      const risco = (dx, dy, cor, esp) => { ctx.beginPath(); ctx.moveTo(a.x + dx, a.y + dy); ctx.quadraticCurveTo((a.x + b.x) / 2 + dx, (a.y + b.y) / 2 + cede + dy, b.x + dx, b.y + dy); ctx.strokeStyle = cor; ctx.lineWidth = esp; ctx.stroke() }
      risco(5, 9, 'rgba(28,19,14,0.34)', 3)
      ctx.globalAlpha = b.passo && !b.passo.feito ? 0.62 : 1
      risco(0, 0, f.escuro, 3.4); risco(-0.4, -0.6, f.cor, 1.8)
      ctx.globalAlpha = 1
    }
    return pontos
  }
  function pino(p, t, k, naPonta = null) {
    const j = naPonta ? {} : jeito(p.id, t) ?? {}
    const e = k * p.tamanho * (naPonta ? 1 : 1 + 0.07 * (foco.id === p.id ? foco.k : 0))
    const [x0, y0] = naPonta ?? tela(p.x, p.y)
    const [x, y] = [x0 + (j.dx ?? 0), y0 + (j.dy ?? 0)]
    if (x < -90 || x > W + 90 || y < -60 || y > H + 130) return
    const { emPe, meio, raio } = FORMAS[p.forma]
    const op = (j.op ?? 1) * (p.op ?? 1)
    if (q.sel.has(p.id) || (q.leque === null && p.aberto)) {
      const r = (emPe ? 15 : raio + 9) * e
      ctx.beginPath(); ctx.ellipse(x, y, r, emPe ? r * 0.52 : r, 0, 0, 7); ctx.strokeStyle = 'rgba(30,20,12,0.6)'; ctx.lineWidth = 5; ctx.stroke(); ctx.strokeStyle = '#ffd98f'; ctx.lineWidth = 2.4; ctx.stroke()
    }
    if (p.sombra && emPe) { const s = sombraDoPino(p.forma, e); ctx.globalAlpha = op * (1 - (j.cai ?? 0) / 90); ctx.save(); ctx.translate(x + (j.cai ?? 0) * 0.5, y + (j.cai ?? 0) * 0.2); colar(ctx, s, e); ctx.restore() }
    if (j.poeira !== undefined && j.poeira < 260 && emPe) for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.4; const d = (6 + 16 * suave(j.poeira / 260)) * (0.8 + (i % 3) * 0.2); ctx.globalAlpha = 0.4 * (1 - j.poeira / 260); ctx.beginPath(); ctx.ellipse(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.45, 3 + j.poeira / 60, 2 + j.poeira / 90, 0, 0, 7); ctx.fillStyle = '#d9c7a4'; ctx.fill() }
    ctx.globalAlpha = op
    ctx.save()
    ctx.translate(x, y - (j.cai ?? 0))
    if (j.giro) ctx.rotate((j.giro * Math.PI) / 180 * (emPe ? 1 : 0.5))
    if (j.cai && !emPe) ctx.scale(1 + j.cai / 160, 1 + j.cai / 160)
    if (j.aperta) ctx.scale(1 + j.aperta, 1 - j.aperta)
    colar(ctx, imagemDoPino(p, e, p.cinza), e)
    ctx.restore()
    ctx.globalAlpha = 1
    if (p.tracejado) { const [cx, cy, r] = [x + meio[0] * e, y + meio[1] * e, (raio + 7) * e]; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.strokeStyle = 'rgba(28,19,14,0.55)'; ctx.lineWidth = 3.4; ctx.stroke(); ctx.strokeStyle = '#fbe9c4'; ctx.lineWidth = 1.5; ctx.stroke(); ctx.setLineDash([]) }
    if (naPonta) return
    // Os selos de estado: em cima à direita do miolo do pino. E quem já viu, em bolinhas da cor de cada um.
    const lado = Math.max(13, Math.min(19, 25 * e))
    let sx = x + (meio[0] + raio * 0.78) * e
    const sy = y + (meio[1] - raio * 0.92) * e
    for (const [icone, fundo, tinta] of p.selos) { ctx.save(); ctx.translate(sx - lado / 2, sy - lado / 2); colar(ctx, selo(icone, fundo, tinta, lado), lado / 24); ctx.restore(); sx += lado * 0.82 }
    p.vistos.forEach((cor, i) => { const r = Math.max(3.8, 5.4 * e); ctx.beginPath(); ctx.arc(x + meio[0] * e + (i - (p.vistos.length - 1) / 2) * r * 2.3, y + (meio[1] + raio + 3) * e, r, 0, 7); ctx.fillStyle = cor; ctx.fill(); ctx.strokeStyle = '#fff3d8'; ctx.lineWidth = 1.2; ctx.stroke() })
    if (p.novo) { const r = 5; ctx.beginPath(); ctx.arc(x + (meio[0] + raio * 0.8) * e, y + (meio[1] - raio * 0.85) * e, r, 0, 7); ctx.fillStyle = '#ffd27a'; ctx.fill(); ctx.strokeStyle = '#5a3d1c'; ctx.lineWidth = 1.6; ctx.stroke() }
    desenhados.push({ tipo: 'pino', id: p.id, x: x + meio[0] * e, y: y + meio[1] * e, r: Math.max(AO_ALCANCE, (raio + 3) * e), pe: emPe ? [x, y] : null, base: [x, y] })
  }
  function monte(g, k) {
    const [x, y] = tela(g.x, g.y)
    if (x < -60 || x > W + 60 || y < -60 || y > H + 60) return
    const aberto = q.leque && q.leque.ids[0] === g.ids[0]
    const amostra = [...new Map(g.ids.map((id) => { const p = q.vista.porId.get(id); return [`${p.forma}${p.cor}`, p] })).values()].slice(0, 3)
    ctx.beginPath(); ctx.ellipse(x + 4, y + 5, 25, 12, 0, 0, 7); ctx.fillStyle = 'rgba(33,22,18,0.34)'; ctx.fill()
    ctx.globalAlpha = aberto ? 0.4 : 1
    amostra.forEach((p, i) => { const l = i - (amostra.length - 1) / 2; const e = k * 0.72; ctx.save(); ctx.translate(x + l * 11, y + 6 - Math.abs(l) * 2); ctx.rotate(l * 0.24); if (!FORMAS[p.forma].emPe) ctx.translate(0, -24 * e); colar(ctx, imagemDoPino(p, e), e); ctx.restore() })
    ctx.globalAlpha = 1
    const [bx, by, r] = [x + 1, y + 9 * miudo, (g.ids.length > 99 ? 14 : 12) * Math.max(0.66, miudo)]
    ctx.beginPath(); ctx.arc(bx + 1, by + 2, r, 0, 7); ctx.fillStyle = 'rgba(20,12,8,0.5)'; ctx.fill()
    ctx.beginPath(); ctx.arc(bx, by, r, 0, 7); ctx.fillStyle = '#2f2216'; ctx.fill(); ctx.strokeStyle = foco.id === g.ids[0] ? '#ffe3ab' : '#e0a44a'; ctx.lineWidth = 2; ctx.stroke()
    ctx.fillStyle = '#fbf1dc'; ctx.font = `600 ${vivo ? 13 : 10}px 'Bahnschrift', 'Segoe UI', sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(g.ids.length), bx, by + 0.8)
    if (g.ids.some((id) => q.vista.porId.get(id).novo)) { ctx.beginPath(); ctx.arc(bx + r, by - r + 1, 5, 0, 7); ctx.fillStyle = '#ffd27a'; ctx.fill(); ctx.strokeStyle = '#5a3d1c'; ctx.lineWidth = 1.6; ctx.stroke() }
    desenhados.push({ tipo: 'monte', id: g.ids[0], ids: g.ids, x, y: y - 8, r: 27, grupo: g })
  }
  /** Os nomes: quem está escolhido ou debaixo do mouse sempre aparece; os outros só se couberem sem cobrir ninguém. */
  function nomes(k) {
    const cheio = []
    const lista = grupos.filter((g) => g.ids.length === 1).map((g) => q.vista.porId.get(g.ids[0])).filter((p) => p.nome)
    const primeiro = (p) => (p.id === foco.id || p.aberto || q.sel.has(p.id) ? 0 : p.novo ? 1 : 2)
    lista.sort((a, b) => primeiro(a) - primeiro(b))
    for (const p of lista) {
      const [x, y] = tela(p.x, p.y)
      if (x < -80 || x > W + 80 || y < -30 || y > H + 30) continue
      const s = nomeDoPino(p.nome)
      const e = k * p.tamanho
      const topo = y + (FORMAS[p.forma].emPe ? 5 : (FORMAS[p.forma].raio + 5) * e)
      const c = [x - s.w / 2, topo, x + s.w / 2, topo + 17]
      if (primeiro(p) > 0 && cheio.some((o) => c[0] < o[2] && c[2] > o[0] && c[1] < o[3] && c[3] > o[1])) continue
      cheio.push(c)
      ctx.globalAlpha = p.op ?? 1
      ctx.save(); ctx.translate(Math.round(x), Math.round(topo)); colar(ctx, s); ctx.restore()
    }
    ctx.globalAlpha = 1
  }
  function pintarLeque(t, k) {
    const l = q.leque
    const abre = q.calmo ? 1 : suave((t - l.t0) / LEQUE)
    ctx.fillStyle = `rgba(16, 11, 7, ${0.4 * abre})`; ctx.fillRect(0, 0, W, H)
    const [cx, cy] = tela(l.x, l.y)
    const pontos = leque(l.ids.length)
    ctx.strokeStyle = 'rgba(255, 224, 170, 0.55)'; ctx.lineWidth = 1.4
    for (const [dx, dy] of pontos) { ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + dx * abre, cy + dy * abre); ctx.stroke() }
    ctx.beginPath(); ctx.arc(cx, cy, 5, 0, 7); ctx.fillStyle = '#e0a44a'; ctx.fill()
    l.ids.forEach((id, i) => {
      const p = q.vista.porId.get(id)
      if (!p) return
      const [x, y] = [cx + pontos[i][0] * abre, cy + pontos[i][1] * abre]
      const e = Math.max(0.5, k * 0.92) * (foco.id === id ? 1 + 0.1 * foco.k : 1)
      const { meio, raio } = FORMAS[p.forma]
      ctx.save(); ctx.globalAlpha = abre * (p.op ?? 1); ctx.translate(x - meio[0] * e, y - meio[1] * e); colar(ctx, imagemDoPino(p, e, p.cinza), e); ctx.restore()
      if ((foco.id === id || l.ids.length < 5) && p.nome) { const s = nomeDoPino(p.nome); ctx.save(); ctx.globalAlpha = abre; ctx.translate(Math.round(x), Math.round(y - raio * e - 24)); colar(ctx, s); ctx.restore() }
      desenhados.push({ tipo: 'pino', id, x, y, r: 21, pe: null, base: [x, y], noLeque: true })
    })
    return t - l.t0 < LEQUE
  }
  function pintar(t) {
    const v = q.vista
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0)
    ctx.imageSmoothingQuality = 'medium'
    desenhados = []
    if (!v) return
    const k = fator()
    chao(v)
    for (const d of v.portas) porta(d)
    const pe = (p) => FORMAS[p.forma].emPe
    const fios = v.fios.map((f) => [f, fio(f, k)])
    const [abertos, soltos] = [[], []]
    for (const g of grupos) if (g.ids.length === 1) { const p = q.vista.porId.get(g.ids[0]); (p.aberto ? abertos : soltos).push(p) }
    for (const p of soltos) if (!pe(p)) pino(p, t, k)
    for (const f of v.fichas) ficha(f)
    const emPe = [...soltos.filter(pe).map((p) => [p.y, () => pino(p, t, k)]), ...grupos.filter((g) => g.ids.length > 1).map((g) => [g.y, () => monte(g, k)])].sort((a, b) => a[0] - b[0])
    for (const [, fn] of emPe) fn()
    for (const p of abertos) pino(p, t, k)
    if (vivo) nomes(k)
    for (const [f, pontos] of fios) for (const { x, y, passo } of pontos) if (passo) { ctx.beginPath(); ctx.arc(x - 21 * k / PINO, y + 2, 8.5, 0, 7); ctx.fillStyle = passo.feito ? f.cor : '#2a1e14'; ctx.fill(); ctx.strokeStyle = passo.feito ? '#fff0cf' : f.cor; ctx.lineWidth = 1.6; ctx.stroke(); ctx.fillStyle = '#fff6e2'; ctx.font = "600 11px 'Bahnschrift', 'Segoe UI', sans-serif"; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(passo.n), x - 21 * k / PINO, y + 2.6) }
    ondas = ondas.filter((o) => t - o.t0 < o.dura)
    for (const o of ondas) { const u = (t - o.t0) / o.dura; if (u < 0) continue; const [x, y] = tela(o.x, o.y); ctx.globalAlpha = (1 - u) * 0.85; ctx.beginPath(); ctx.ellipse(x, y, 8 + o.raio * suave(u), (8 + o.raio * suave(u)) * 0.62, 0, 0, 7); ctx.strokeStyle = o.cor; ctx.lineWidth = 3.4 * (1 - u) + 0.8; ctx.stroke(); ctx.globalAlpha = 1 }
    let segue = q.leque ? pintarLeque(t, k) : false
    if (q.mao && rato) { ctx.globalAlpha = 0.5; ctx.beginPath(); ctx.ellipse(rato.x, rato.y, 6, 3.4, 0, 0, 7); ctx.fillStyle = '#1c130e'; ctx.fill(); ctx.globalAlpha = 1; pino({ ...q.mao, op: 0.94, id: '', selos: [], vistos: [] }, t, k, [rato.x, rato.y]) }
    if (q.laco) { const { x0, y0, x1, y1 } = q.laco; ctx.fillStyle = 'rgba(224,164,74,0.14)'; ctx.strokeStyle = '#f3ba66'; ctx.lineWidth = 1.4; ctx.setLineDash([6, 4]); ctx.fillRect(x0, y0, x1 - x0, y1 - y0); ctx.strokeRect(x0, y0, x1 - x0, y1 - y0); ctx.setLineDash([]) }
    if (foco.k !== (foco.id ? 1 : 0)) { foco.k = foco.id ? Math.min(1, (t - foco.t) / 110) : 0; segue = segue || foco.k < 1 }
    return segue
  }
  function andar(t) {
    pedido = 0
    if (alvo) { const k = Math.min(1, (t - alvo.t0) / alvo.dura); const s = k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2; const { de, para } = alvo; q.cam = { x: de.x + (para.x - de.x) * s, y: de.y + (para.y - de.y) * s, e: de.e * (para.e / de.e) ** s }; prender(); if (k >= 1) alvo = null }
    if (degrauDoZoom(q.cam.e) !== degrau) reagrupar()
    const segue = pintar(t)
    q.aoPintar?.()
    if (segue || alvo || animas.size || ondas.length) pedir()
  }
  const pedir = () => { if (!pedido) pedido = requestAnimationFrame(() => andar(performance.now())) }

  // ---------------------------------------------------------------- o mouse
  const perto = (d, x, y) => Math.hypot(d.x - x, d.y - y) <= d.r || (d.pe && Math.abs(x - d.pe[0]) < 8 && y < d.pe[1] + 6 && y > d.y)
  /** O que está debaixo do ponto. O que se vê por cima ganha. Com o leque aberto, só ele responde. */
  function acertar(x, y) { for (let i = desenhados.length - 1; i >= 0; i--) { const d = desenhados[i]; if (q.leque && !d.noLeque) continue; if (perto(d, x, y)) return d } return null }
  const doEvento = (e) => { const c = canvas.getBoundingClientRect(); return [e.clientX - c.left, e.clientY - c.top] }
  function apontar(id) { if (foco.id === id) return; foco = { id, k: q.calmo ? 1 : 0, t: performance.now() }; pedir() }
  function abrirLeque(g) { if (g.ids.length > TETO_DO_LEQUE && q.cam.e < PERTO * 0.98) { irPara(g.x, g.y, Math.min(PERTO, q.cam.e * 1.9)); return } q.leque = { ids: g.ids, x: g.x, y: g.y, t0: performance.now() }; apontar(null); pedir() }

  if (gestos) {
    let g = null
    canvas.addEventListener('pointerdown', (e) => {
      if (e.button === 2 || g) return
      const [x, y] = doEvento(e)
      const [mx, my] = mundo(x, y)
      canvas.setPointerCapture(e.pointerId)
      const d = q.mao ? null : acertar(x, y)
      g = { x0: x, y0: y, x, y, mx, my, d, andou: false, shift: e.shiftKey, meio: e.button === 1 || e.altKey, cam: { ...q.cam } }
      alvo = null
    })
    canvas.addEventListener('pointermove', (e) => {
      const [x, y] = doEvento(e)
      rato = { x, y }
      if (!g) { if (q.mao) pedir(); else { const d = acertar(x, y); apontar(d?.id ?? null); canvas.style.cursor = d ? 'pointer' : '' } return }
      const [ax, ay] = [x - g.x, y - g.y]
      if (!g.andou && Math.hypot(x - g.x0, y - g.y0) < ARRASTO) return
      if (!g.andou) { g.andou = true; g.faz = g.meio || q.mao ? 'mapa' : g.d?.tipo === 'pino' && !g.d.noLeque && gestos.podeMover?.(g.d.id) ? 'pino' : g.d?.tipo === 'ficha' && gestos.podeMoverFicha?.(g.d.id) ? 'ficha' : g.shift && gestos.laco ? 'laco' : 'mapa'; if (g.faz === 'pino') { q.arrastando = gestos.pegar(g.d.id); reagrupar(false) } }
      g.x = x; g.y = y
      if (g.faz === 'mapa') { q.cam.x -= ax / q.cam.e; q.cam.y -= ay / q.cam.e; prender(); q.leque = null; canvas.style.cursor = 'grabbing' }
      if (g.faz === 'pino') gestos.mover(q.arrastando, ax / q.cam.e, ay / q.cam.e)
      if (g.faz === 'ficha') gestos.moverFicha(g.d.id, ...mundo(x, y))
      if (g.faz === 'laco') q.laco = { x0: g.x0, y0: g.y0, x1: x, y1: y }
      pedir()
    })
    const largar = (e) => {
      if (!g) return
      const [x, y] = doEvento(e)
      const era = g
      g = null
      canvas.style.cursor = ''
      if (era.andou) {
        if (era.faz === 'pino') { q.arrastando = null; gestos.soltar(era.d.id); reagrupar(false) }
        if (era.faz === 'ficha') gestos.soltarFicha?.(era.d.id)
        if (era.faz === 'laco') { const [a, b] = [mundo(Math.min(era.x0, x), Math.min(era.y0, y)), mundo(Math.max(era.x0, x), Math.max(era.y0, y))]; q.laco = null; gestos.laco(q.vista.pinos.filter((p) => p.x >= a[0] && p.x <= b[0] && p.y >= a[1] && p.y <= b[1]).map((p) => p.id)) }
        pedir()
        return
      }
      if (e.type === 'pointercancel') return
      if (q.mao) { gestos.cravar(...mundo(x, y), era.shift); return }
      if (era.d?.tipo === 'monte') { if (gestos.monte?.(era.d.ids)) return; abrirLeque(era.d.grupo); return }
      if (era.d?.tipo === 'pino') { gestos.tocar(era.d.id, era.shift); return }
      if (q.leque) { q.leque = null; pedir(); return }
      gestos.chao(...mundo(x, y), era.shift)
    }
    canvas.addEventListener('pointerup', largar)
    canvas.addEventListener('pointercancel', largar)
    canvas.addEventListener('pointerleave', () => { if (!g) { rato = null; apontar(null); pedir() } })
    canvas.addEventListener('dblclick', (e) => { const [x, y] = doEvento(e); if (!q.mao && !acertar(x, y)) gestos.doisCliques?.(...mundo(x, y)) })
    canvas.addEventListener('contextmenu', (e) => { e.preventDefault(); const [x, y] = doEvento(e); gestos.menu?.(...mundo(x, y), e.clientX, e.clientY) })
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); const [x, y] = doEvento(e); q.leque = null; ampliar(Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0016)), x, y) }, { passive: false })
  }

  // ---------------------------------------------------------------- vida: um pino por vez respira
  if (vivo) {
    let vez = 0
    setInterval(() => {
      if (q.calmo || document.hidden || animas.size || q.leque || q.mao) return
      const p = desenhados.filter((d) => d.tipo === 'pino' && q.vista.porId.get(d.id)?.movimento)
      if (p.length) animar(p[(vez += 7) % p.length].id, 'brisa', { dura: 1500 })
    }, 2300)
  }

  new ResizeObserver(() => {
    const c = canvas.getBoundingClientRect()
    if (!c.width) return
    const primeira = W === 1
    W = c.width; H = c.height
    canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR)
    if (primeira || !vivo) enquadrar()
    // Mudar o tamanho apaga o canvas: pinta na hora, para não piscar.
    andar(performance.now())
  }).observe(canvas)
  aoAbrirFundo.add(pedir)
  quandoFotoChegar(pedir)

  // Com os `get` vivos: um Object.assign os congelaria no valor da primeira hora.
  return Object.defineProperties(q, Object.getOwnPropertyDescriptors({
    trocarVista(v) { q.vista = v; reagrupar(); pedir() },
    pedir, enquadrar, ampliar, irPara, animar, onda, tela, mundo, abrirLeque,
    fecharLeque() { const tinha = q.leque !== null; q.leque = null; pedir(); return tinha },
    /** Onde o cartão se prende: o meio da cabeça do pino, na tela. */
    cabeca(id) { const p = q.vista?.porId.get(id); if (!p) return null; const [x, y] = tela(p.x, p.y); const k = fator() * p.tamanho; const f = FORMAS[p.forma]; return { x: x + f.meio[0] * k, y: y + f.meio[1] * k, r: f.raio * k, pe: y } },
    porMao(m) { q.mao = m; canvas.style.cursor = m ? 'none' : ''; pedir() },
    levarRato(x, y) { rato = x === null ? null : { x, y }; pedir() },
    get meio() { return mundo(W / 2, H / 2) }, get tamanho() { return [W, H] }, get montes() { return grupos.filter((g) => g.ids.length > 1).length }, onde: (id) => onde.get(id),
  }))
}
