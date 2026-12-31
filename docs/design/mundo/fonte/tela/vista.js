/**
 * A VISTA: mostra o mapa em azulejos que os trabalhadores pintam e deixa andar e aproximar sem esperar por eles. Trocar de
 * mundo ou de estilo prepara a folha nova por trás e só vira quando o que está à vista já está pronto.
 */
import { ALT, GROSSA, LARG, entre } from '../conta/base.js'
import { NIVEIS, nivelPara } from '../conta/rotulos.js'
import { opacidade } from '../conta/jogadora.js'
import { fazerGrao } from '../pintor/chao.js'

const LADO = 512, TETO = 170, VIRADA = 180, PERTO = 6.5
const PARADO = matchMedia('(prefers-reduced-motion: reduce)')

export function criarVista({ canvas, operarios, aoVirar, aoMexer, beirada }) {
  const g = canvas.getContext('2d', { alpha: false }), camadas = []
  let dpr = 1, L = 1, A = 1, z = 0.5, cx = LARG / 2, cy = ALT / 2, cena = null, nova = null, antiga = null, virou = 0, quadro = 0, numero = 0, voo = null, nevoa = null, folhaDaNevoa = null, papel = null, falha = null, inteira = true
  // `beirada`: quanto as barras tomam de cada lado. A folha inteira cabe entre elas, sem nada por cima.
  const minimo = () => { const [esq, dir] = beirada(); return Math.min((L - esq - dir) / (LARG + 8), A / (ALT + 30)) || 0.3 }
  const nivelAtual = () => nivelPara(z * dpr)

  const pedirQuadro = () => { if (!quadro) quadro = requestAnimationFrame(desenhar) }
  function medir() { const c = canvas.getBoundingClientRect(), estava = inteira; dpr = Math.min(2, devicePixelRatio || 1); L = Math.max(50, c.width); A = Math.max(50, c.height); canvas.width = Math.round(L * dpr); canvas.height = Math.round(A * dpr); if (estava) z = minimo(); prender(); pedirQuadro(); bombear() }
  function prender() { z = entre(z, minimo(), PERTO); inteira = z <= minimo() * 1.002; const w = L / z / 2, h = A / z / 2, [esq, dir] = beirada().map((v) => v / z); cx = w * 2 - esq - dir >= LARG ? LARG / 2 + (dir - esq) / 2 : entre(cx, w - 30 - esq, LARG - w + 30 + dir); cy = h * 2 >= ALT ? ALT / 2 : entre(cy, h - 30, ALT - h + 30) }
  const paraTela = (x, y) => [(x - cx) * z + L / 2, (y - cy) * z + A / 2]
  const paraMundo = (px, py) => { const c = canvas.getBoundingClientRect(); return [(px - c.left - L / 2) / z + cx, (py - c.top - A / 2) / z + cy] }

  /** O que falta pintar, do mais importante para o menos: o que se vê, a folha de longe e a volta do que se vê. */
  function* faltam(c) {
    const n = nivelAtual(), lado = LADO / NIVEIS[n], x0 = Math.floor((cx - L / z / 2) / lado), x1 = Math.floor((cx + L / z / 2) / lado), y0 = Math.floor((cy - A / z / 2) / lado), y1 = Math.floor((cy + A / z / 2) / lado), mi = (x0 + x1) / 2, mj = (y0 + y1) / 2, l = []
    for (let j = y0 - 1; j <= y1 + 1; j += 1) for (let i = x0 - 1; i <= x1 + 1; i += 1) if (i >= 0 && j >= 0 && i * lado < LARG && j * lado < ALT) l.push([i < x0 || i > x1 || j < y0 || j > y1 ? 1 : 0, Math.hypot(i - mi, j - mj), i, j])
    l.sort((a, b) => a[0] - b[0] || a[1] - b[1])
    const pede = (nivel, i, j, vista) => { const k = `${nivel},${i},${j}`; return c.azulejos.has(k) || c.pedidos.has(k) ? null : { k, nivel, i, j, vista } }
    for (const [fora, , i, j] of l) if (!fora) { const p = pede(n, i, j, true); if (p) yield p }
    const l0 = LADO / NIVEIS[0]
    for (let j = 0; j * l0 < ALT; j += 1) for (let i = 0; i * l0 < LARG; i += 1) { const p = pede(0, i, j, false); if (p) yield p }
    for (const [fora, , i, j] of l) if (fora) { const p = pede(n, i, j, false); if (p) yield p }
  }
  const aVista = (c) => { const n = nivelAtual(), lado = LADO / NIVEIS[n]; for (let j = Math.max(0, Math.floor((cy - A / z / 2) / lado)); j * lado < Math.min(ALT, cy + A / z / 2); j += 1) for (let i = Math.max(0, Math.floor((cx - L / z / 2) / lado)); i * lado < Math.min(LARG, cx + L / z / 2); i += 1) if (!c.azulejos.has(`${n},${i},${j}`)) return false; return !c.jogadora || Boolean(c.pecas) }
  function bombear() {
    const c = nova || cena
    if (!c) return
    const fila = faltam(c)
    for (const p of [...operarios.pintores].sort((a, b) => a.ocupado - b.ocupado)) while (p.ocupado < 2) {
      const q = fila.next().value
      if (!q) return
      c.pedidos.add(q.k)
      const lado = LADO / NIVEIS[q.nivel]
      p.pedir('azulejo', { cena: c.numero, x: q.i * lado, y: q.j * lado, lado: LADO, nivel: q.nivel }).then((r) => {
        c.pedidos.delete(q.k)
        if (!r) return
        if (c !== nova && c !== cena) { r.imagem.close(); return }
        c.azulejos.set(q.k, r.imagem)
        podar(c)
        virar(); pedirQuadro(); bombear()
      }).catch(falhou)
    }
  }
  const falhou = (e) => { if (falha !== e.message) { falha = e.message; aoVirar({ erro: e }) } }
  function podar(c) { if (c.azulejos.size <= TETO) return; const n = nivelAtual(); for (const [k, b] of c.azulejos) { const nivel = Number(k[0]); if (nivel === 0 || nivel === n) continue; b.close(); c.azulejos.delete(k); if (c.azulejos.size <= TETO - 20) return } for (const [k, b] of c.azulejos) { if (k[0] === '0') continue; b.close(); c.azulejos.delete(k); if (c.azulejos.size <= TETO - 20) return } }
  function virar() {
    if (!nova || !aVista(nova)) return
    if (antiga) largar(antiga)
    antiga = cena; cena = nova; nova = null; virou = PARADO.matches || !antiga ? 0 : performance.now()
    if (!virou && antiga) { largar(antiga); antiga = null }
    aoVirar({ cena })
  }
  const largar = (c) => { for (const b of c.azulejos.values()) b.close(); c.pecas?.close(); c.azulejos.clear() }

  /** `dados`: {mundo, estilo, ligas, fotos, soNomes, jogadora}. O mundo só vai quando mudou: copiá-lo para cada pintor custa. Só o último pedido vale. */
  function trocarCena(dados) {
    numero += 1
    if (nova) largar(nova)
    nova = { numero, azulejos: new Map(), pedidos: new Set(), rotulos: [], pecas: null, ...dados }
    const c = nova, ligas = dados.jogadora ? { ...dados.ligas, semPecas: true } : dados.ligas
    for (const p of operarios.pintores) p.pedir('cena', { cena: numero, mundo: dados.mundo, estilo: dados.estilo, ligas, fotos: dados.fotos, soNomes: dados.soNomes }).then(bombear).catch(falhou)
    if (dados.jogadora) operarios.pintores[0].pedir('pecas', { cena: numero, escala: 1.5, noPapel: true }).then((r) => { if (r) { c.pecas = r.imagem; virar(); pedirQuadro() } }).catch(falhou)
  }
  /** Os nomes que estão à vista, para o duplo clique saber qual foi. */
  async function rotulos() { const c = cena, n = nivelAtual(); if (!c) return []; if (!c.rotulos[n]) { const r = await operarios.pintores[0].pedir('rotulos', { cena: c.numero, nivel: n }); if (r) c.rotulos[n] = r.lista } return c.rotulos[n] || [] }

  function pintarCena(c, alfa) {
    const n = nivelAtual(), e = z * dpr, ox = canvas.width / 2 - cx * e, oy = canvas.height / 2 - cy * e
    // O azulejo da ponta passa da folha: o recorte segura a sobra.
    g.save(); g.beginPath(); g.rect(ox, oy, LARG * e, ALT * e); g.clip()
    g.globalAlpha = alfa
    for (let v = c.azulejos.size && aVista(c) ? n : 0; v <= n; v += 1) {
      const lado = LADO / NIVEIS[v] * e
      for (let j = Math.max(0, Math.floor(-oy / lado)); j * lado + oy < canvas.height && j * lado < ALT * e; j += 1) for (let i = Math.max(0, Math.floor(-ox / lado)); i * lado + ox < canvas.width && i * lado < LARG * e; i += 1) {
        const b = c.azulejos.get(`${v},${i},${j}`)
        if (!b) continue
        const x = Math.round(ox + i * lado), y = Math.round(oy + j * lado)
        g.drawImage(b, x, y, Math.round(ox + (i + 1) * lado) - x, Math.round(oy + (j + 1) * lado) - y)
      }
    }
    g.restore()
  }
  function pintarNevoa(alfa) {
    if (!folhaDaNevoa || folhaDaNevoa.width !== canvas.width || folhaDaNevoa.height !== canvas.height) folhaDaNevoa = new OffscreenCanvas(canvas.width, canvas.height)
    const q = folhaDaNevoa.getContext('2d'), e = z * dpr, ox = canvas.width / 2 - cx * e, oy = canvas.height / 2 - cy * e
    papel ||= (() => { const t = new OffscreenCanvas(256, 256), c = t.getContext('2d'); c.fillStyle = '#e4cda0'; c.fillRect(0, 0, 256, 256); c.drawImage(fazerGrao('papel'), 0, 0); return t })()
    q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'copy'
    const p = q.createPattern(papel, 'repeat'); p.setTransform(new DOMMatrix([1, 0, 0, 1, ox % 256, oy % 256])); q.fillStyle = p; q.fillRect(0, 0, q.canvas.width, q.canvas.height)
    q.globalCompositeOperation = 'destination-in'; q.imageSmoothingQuality = 'high'; q.drawImage(nevoa.tela, ox, oy, LARG * e, ALT * e)
    g.globalAlpha = alfa; g.drawImage(folhaDaNevoa, 0, 0); g.globalAlpha = 1
    g.setTransform(e, 0, 0, e, ox, oy); g.lineJoin = 'round'
    for (const [cor, w, tr] of [['rgba(92,58,28,0.16)', 14, []], ['rgba(92,58,28,0.3)', 5, []], ['rgba(58,36,18,0.75)', 1.4 / z + 0.5, [7 / z, 4 / z]]]) { g.strokeStyle = cor; g.lineWidth = w; g.setLineDash(tr); g.globalAlpha = alfa; g.stroke(nevoa.linha) }
    g.setLineDash([]); g.globalAlpha = 1; g.setTransform(1, 0, 0, 1, 0, 0)
  }
  function desenhar(agora) {
    quadro = 0
    if (voo) { const t = Math.min(1, (agora - voo.t0) / voo.dura), s = 1 - (1 - t) ** 3; z = voo.de[2] * (voo.para[2] / voo.de[2]) ** s; cx = voo.de[0] + (voo.para[0] - voo.de[0]) * s; cy = voo.de[1] + (voo.para[1] - voo.de[1]) * s; prender(); if (t >= 1) voo = null; else pedirQuadro(); bombear(); aoMexer() }
    g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'medium'
    g.fillStyle = '#0c0c0e'; g.fillRect(0, 0, canvas.width, canvas.height)
    if (cena) {
      const t = virou ? Math.min(1, (agora - virou) / VIRADA) : 1
      if (t < 1 && antiga) { pintarCena(antiga, 1); pintarCena(cena, t); pedirQuadro() } else { if (antiga) { largar(antiga); antiga = null; virou = 0 } pintarCena(cena, 1) }
      if (nevoa) { pintarNevoa(nevoa.alfa); if (cena.pecas) { const e = z * dpr; g.drawImage(cena.pecas, canvas.width / 2 - cx * e, canvas.height / 2 - cy * e, LARG * e, ALT * e) } }
    }
    const e = z * dpr
    g.setTransform(e, 0, 0, e, canvas.width / 2 - cx * e, canvas.height / 2 - cy * e)
    let anda = false
    for (const c of camadas) if (c(g, { z, agora, um: 1 / z })) anda = true
    if (anda) pedirQuadro()
  }
  new ResizeObserver(medir).observe(canvas)
  return {
    trocarCena, rotulos, paraTela, paraMundo, pedirQuadro, camadas,
    ver: () => ({ z, cx, cy, L, A, nivel: nivelAtual(), cheio: z <= minimo() * 1.01 }), cenaAtual: () => cena, pronta: () => Boolean(cena) && !nova && aVista(cena), esperando: () => Boolean(nova),
    mover(dx, dy) { voo = null; cx -= dx / z; cy -= dy / z; prender(); pedirQuadro(); bombear(); aoMexer() },
    aproximar(f, px = null, py = null) { const c = canvas.getBoundingClientRect(), a = px === null ? L / 2 : px - c.left, b = py === null ? A / 2 : py - c.top, x = (a - L / 2) / z + cx, y = (b - A / 2) / z + cy; voo = null; z = entre(z * f, minimo(), PERTO); cx = x - (a - L / 2) / z; cy = y - (b - A / 2) / z; prender(); pedirQuadro(); bombear(); aoMexer() },
    irPara(x, y, quanto = z, dura = 420) { voo = { t0: performance.now(), dura: PARADO.matches ? 1 : dura, de: [cx, cy, z], para: [x, y, entre(quanto, minimo(), PERTO)] }; pedirQuadro() },
    inteira() { this.irPara(LARG / 2, ALT / 2, minimo(), 300) },
    /** `beira`: o resultado de beiraDoConhecido, ou nulo para tirar a névoa. */
    trocarNevoa(beira, alfa = 1) {
      if (!beira) { nevoa = null; pedirQuadro(); return }
      const { w, h } = GROSSA, tela = new OffscreenCanvas(w, h), c = tela.getContext('2d'), img = c.createImageData(w, h), linha = new Path2D()
      for (let k = 0; k < w * h; k += 1) img.data[k * 4 + 3] = opacidade(beira.campo[k]) * 255
      c.putImageData(img, 0, 0)
      for (const a of beira.linha) { linha.moveTo(a[0], a[1]); for (let i = 2; i < a.length; i += 2) linha.lineTo(a[i], a[i + 1]); linha.closePath() }
      nevoa = { tela, linha, alfa }; pedirQuadro()
    },
  }
}
