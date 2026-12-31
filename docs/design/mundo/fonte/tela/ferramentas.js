/**
 * AS FERRAMENTAS: o que o mouse faz no mapa. Cada uma mostra na hora por onde ele passou e, ao soltar, vira um gesto do
 * estado; quem refaz a costa, o rio e a serra é a conta.
 */
import { GROSSA, aoTraco, celula, entre } from '../conta/base.js'
import { DETALHE } from '../conta/rotulos.js'
import { TIPOS_DE_LUGAR } from '../conta/lugares.js'
import { enxugar } from '../conta/guardar.js'

/** Atalho, nome, o que dizer quando ela é escolhida, e o cursor. */
export const FERRAMENTAS = [
  { id: 'mao', tecla: 'V', nome: 'Mover', dica: 'Arraste para andar. Clique numa cidade ou no nome de um reino para abrir; arraste a cidade para mudar de lugar. Dois cliques num nome trocam o nome.' },
  { id: 'terra', tecla: 'T', nome: 'Terra', grupo: true, dica: 'Pinte terra. A costa se refaz sozinha quando você solta.' }, { id: 'mar', tecla: 'M', nome: 'Mar', dica: 'Pinte mar: abre baías, estreitos e canais.' },
  { id: 'serra', tecla: 'S', nome: 'Serra', dica: 'Arraste uma linha: a cordilheira nasce por onde você passar.' }, { id: 'aplainar', tecla: 'A', nome: 'Aplainar', dica: 'Passe por cima da serra para baixar as montanhas.' },
  { id: 'rio', tecla: 'R', nome: 'Rio', dica: 'Arraste da nascente para baixo. No fim ele acha sozinho o caminho até o mar.' }, { id: 'lago', tecla: 'L', nome: 'Lago', dica: 'Clique em terra para abrir um lago.' },
  { id: 'clima', tecla: 'C', nome: 'Clima', dica: 'Escolha o chão e pinte: deserto, gelo, selva, floresta mágica.' }, { id: 'ilha', tecla: 'I', nome: 'Ilha', dica: 'Clique no mar para erguer uma ilha.' }, { id: 'vulcao', tecla: 'U', nome: 'Vulcão', dica: 'Clique onde o vulcão vai ficar.' },
  { id: 'fronteira', tecla: 'F', nome: 'Fronteira', grupo: true, dica: 'Aperte dentro de um reino e arraste para fora: ele cresce por onde você passar.' }, { id: 'lugar', tecla: 'P', nome: 'Lugar', dica: 'Escolha o que pôr e clique no mapa.' },
  { id: 'regua', tecla: 'D', nome: 'Medir', grupo: true, dica: 'Clique em dois pontos: sai a distância e os dias de viagem.' }, { id: 'revelar', tecla: 'E', nome: 'Revelar', dica: 'Pinte o que as jogadoras já conhecem. O resto fica em papel branco na tela delas.' },
]
export const OPCOES_DE_FABRICA = { raio: 60, altura: 0.8, largura: 46, bioma: 'deserto', qual: 'cidade', fechar: false }

export function criarFerramentas({ canvas, vista, estado, opcoes, mundo, jogadora, aoEscolher, aoEditar, aoMedir, aoRevelar, aoPedido, recado }) {
  let atual = 'mao', traco = null, aponta = null, espera = null, espaco = false, contador = 0
  const novoId = (t) => { contador += 1; return `${t}-${Date.now().toString(36)}${contador}` }
  const pinceis = new Set(['terra', 'mar', 'aplainar', 'clima', 'fronteira', 'revelar']), linhas = new Set(['serra', 'rio']), CORES = { terra: '#cdbb78', mar: '#2a7486', aplainar: '#c9b48a', clima: '#e0a44a', fronteira: '#ffe2a0', revelar: '#fff3d0', serra: '#e9dcc4', rio: '#7fd0e6' }
  const emTerra = (x, y) => mundo().terra[celula(GROSSA, x, y)] > 0

  const lugarEm = (x, y) => { const v = vista.ver(), d = DETALHE[v.nivel]; let m = null; for (const l of mundo().lugares) { const t = TIPOS_DE_LUGAR[l.tipo]; if (t.nivel > d) continue; const r = Math.max(t.raio * 0.72, 9 / v.z), q = Math.hypot(l.x - x, l.y - t.raio * 0.25 - y); if (q < r && (!m || q < m.q)) m = { l, q } } return m?.l }
  const pecaEm = (x, y) => Object.entries(mundo().pecas).find(([id, p]) => estado.ver().ligas[id] !== false && x > p.x && x < p.x + p.w && y > p.y && y < p.y + p.h)
  async function nomeEm(x, y) { const f = 3 / vista.ver().z; return (await vista.rotulos()).find((r) => r.caixas.some((c) => x > c[0] - f && x < c[2] + f && y > c[1] - f && y < c[3] + f) || (r.icone && Math.hypot(r.ix - x, r.iy - y) < r.icone * 0.6)) }

  canvas.addEventListener('pointerdown', (e) => {
    if (e.button > 2 || traco || !mundo()) return
    canvas.setPointerCapture(e.pointerId)
    canvas.focus({ preventScroll: true })
    const [x, y] = vista.paraMundo(e.clientX, e.clientY)
    traco = { tipo: atual, x0: e.clientX, y0: e.clientY, ux: e.clientX, uy: e.clientY, x, y, pts: [x, y], andou: false }
    if (e.button !== 0 || espaco || atual === 'mao' || jogadora()) {
      traco.tipo = 'mao'
      if (e.button === 0 && !espaco && !jogadora()) { const l = lugarEm(x, y), p = !l && pecaEm(x, y); if (l) traco.lugar = l; else if (p) traco.peca = { id: p[0], ...p[1], dx: x - p[1].x, dy: y - p[1].y } }
    } else if (atual === 'fronteira') { traco.reino = mundo().reinos.de[celula(GROSSA, x, y)]; if (traco.reino < 0 || !emTerra(x, y)) { traco = null; recado('Comece dentro de um reino: é ele que vai crescer.', 'ruim') } }
    vista.pedirQuadro()
  })
  canvas.addEventListener('pointermove', (e) => {
    aponta = vista.paraMundo(e.clientX, e.clientY)
    if (!traco) { if (atual !== 'mao') vista.pedirQuadro(); else if (!jogadora()) canvas.style.cursor = mundo() && (lugarEm(...aponta) || pecaEm(...aponta)) ? 'pointer' : 'grab'; return }
    if (!traco.andou && Math.hypot(e.clientX - traco.x0, e.clientY - traco.y0) < 4) return
    traco.andou = true
    if (traco.tipo === 'mao') {
      if (traco.lugar || traco.peca) { traco.agora = aponta; vista.pedirQuadro() } else { canvas.style.cursor = 'grabbing'; vista.mover(e.clientX - traco.ux, e.clientY - traco.uy) }
    } else for (const q of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) { const [a, b] = vista.paraMundo(q.clientX, q.clientY), n = traco.pts.length; if (Math.hypot(a - traco.pts[n - 2], b - traco.pts[n - 1]) > 2.5) traco.pts.push(a, b) }
    traco.ux = e.clientX; traco.uy = e.clientY
    vista.pedirQuadro()
  })
  const soltar = (e) => {
    const t = traco
    if (!t) return
    traco = null
    canvas.style.cursor = atual === 'mao' ? 'grab' : 'crosshair'
    if (e.type === 'pointercancel') { vista.pedirQuadro(); return }
    const [x, y] = vista.paraMundo(e.clientX, e.clientY)
    if (t.tipo === 'mao') { if (!t.andou) clicar(t, e); else if (t.lugar) largarLugar(t.lugar, x, y); else if (t.peca) estado.mudar((s) => ({ pecas: { ...s.pecas, [t.peca.id]: { x: Math.round(x - t.peca.dx), y: Math.round(y - t.peca.dy) } } })) } else aplicar(t, x, y)
    vista.pedirQuadro()
  }
  canvas.addEventListener('pointerup', soltar)
  canvas.addEventListener('pointercancel', soltar)
  canvas.addEventListener('pointerleave', () => { aponta = null; vista.pedirQuadro() })
  canvas.addEventListener('contextmenu', (e) => e.preventDefault())
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); vista.aproximar(Math.exp(-entre(e.deltaY * (e.deltaMode ? 30 : 1), -160, 160) * 0.0022), e.clientX, e.clientY) }, { passive: false })
  canvas.addEventListener('dblclick', async (e) => { if (atual !== 'mao' || jogadora()) return; const [x, y] = vista.paraMundo(e.clientX, e.clientY), p = pecaEm(x, y), n = p?.[0] === 'titulo' ? { id: y < p[1].y + 88 ? 'titulo' : 'subtitulo' } : await nomeEm(x, y); if (n && n.tipo !== 'brasao') aoEditar(n.id, x, y); else { const l = lugarEm(x, y); if (l) aoEditar(l.id, x, y) } })

  function largarLugar(l, x, y) { const quer = l.tipo === 'porto' || emTerra(x, y); if (!quer) { recado(`${l.nome} não pode ficar dentro da água.`, 'ruim'); return } estado.gesto({ tipo: 'mover', id: l.id, x: Math.round(x), y: Math.round(y) }) }
  async function clicar(t, e) {
    if (espera) { const f = espera; espera = null; f(t.x, t.y); return }
    if (jogadora()) return
    if (t.lugar) { aoEscolher({ lugar: t.lugar.id, x: t.lugar.x, y: t.lugar.y }); return }
    const n = await nomeEm(t.x, t.y)
    if (n?.reino !== undefined || n?.id.startsWith('reino-')) aoEscolher({ reino: n.reino ?? Number(n.id.slice(6)), x: t.x, y: t.y })
    else if (n?.lugar) { const l = mundo().lugares.find((q) => q.id === n.lugar); aoEscolher({ lugar: l.id, x: l.x, y: l.y }) } else aoEscolher(null, e)
  }
  function aplicar(t, x, y) {
    const o = opcoes(), pts = enxugar(t.pts), raio = Math.round(o.raio)
    if (t.tipo === 'terra' || t.tipo === 'mar') estado.gesto({ tipo: t.tipo, pts, raio })
    else if (t.tipo === 'aplainar') estado.gesto({ tipo: 'aplainar', pts, raio })
    else if (t.tipo === 'clima') estado.gesto({ tipo: 'clima', pts, raio, bioma: o.bioma })
    else if (t.tipo === 'revelar') aoRevelar({ tipo: o.fechar ? 'fechou' : 'abriu', pts, raio })
    else if (t.tipo === 'fronteira') { if (t.andou) estado.gesto({ tipo: 'fronteira', reino: t.reino, pts, raio: Math.round(raio * 0.7) }); else aoEscolher({ reino: t.reino, x, y }) }
    else if (t.tipo === 'serra') { if (pts.length < 6 || !t.andou) recado('Arraste para puxar a serra: um clique só não basta.', 'ruim'); else estado.gesto({ tipo: 'serra', id: novoId('serra'), pts, largura: Math.round(o.largura + o.altura * 20), altura: o.altura }) }
    else if (t.tipo === 'rio') { if (!emTerra(t.x, t.y)) recado('A nascente precisa ficar em terra.', 'ruim'); else estado.gesto({ tipo: 'rio', pts }) }
    else if (t.tipo === 'lago') { if (!emTerra(x, y)) recado('O lago precisa de terra em volta.', 'ruim'); else estado.gesto({ tipo: 'lago', x, y, raio: Math.round(raio * 0.7), a: Math.round((x * 7 + y * 3) % 31) / 10 }) }
    else if (t.tipo === 'ilha') estado.gesto({ tipo: 'ilha', x: Math.round(x), y: Math.round(y), raio })
    else if (t.tipo === 'vulcao') estado.gesto({ tipo: 'vulcao', id: novoId('vulcao'), x: Math.round(x), y: Math.round(y), raio: Math.round(34 + raio * 0.6) })
    else if (t.tipo === 'lugar') { if (!emTerra(x, y) && o.qual !== 'porto') { recado(`${TIPOS_DE_LUGAR[o.qual].nome} precisa de terra firme.`, 'ruim'); return } const id = novoId('lugar'); estado.gesto({ tipo: 'lugar', id, qual: o.qual, x: Math.round(x), y: Math.round(y) }); aoPedido(id) }
    else if (t.tipo === 'regua') aoMedir(x, y)
  }

  // O que se vê enquanto a mão ainda está no mouse: o rastro, o tamanho do pincel e o que está sendo arrastado.
  let guardado = null
  vista.camadas.push((g, { um }) => {
    const t = traco && traco.tipo !== 'mao' ? traco : guardado, o = opcoes()
    g.lineCap = 'round'; g.lineJoin = 'round'
    if (t && (pinceis.has(t.tipo) || linhas.has(t.tipo))) {
      const raio = t.tipo === 'fronteira' ? o.raio * 0.7 : o.raio, p = new Path2D()
      p.moveTo(t.pts[0], t.pts[1]); for (let i = 2; i < t.pts.length; i += 2) p.lineTo(t.pts[i], t.pts[i + 1]); if (t.pts.length === 2) p.lineTo(t.pts[0] + 0.1, t.pts[1])
      g.strokeStyle = CORES[t.tipo]; g.globalAlpha = linhas.has(t.tipo) ? 0.9 : 0.5; g.lineWidth = linhas.has(t.tipo) ? (t.tipo === 'serra' ? 16 : 5) : raio * 2; g.stroke(p)
      if (t.tipo === 'serra') { g.globalAlpha = 0.95; g.strokeStyle = '#4b3a2c'; g.lineWidth = 2; g.stroke(p) }
      g.globalAlpha = 1
    }
    if (traco?.agora) {
      const [x, y] = traco.agora
      g.strokeStyle = '#f3ba66'; g.lineWidth = 2 * um
      if (traco.lugar) { const ok = traco.lugar.tipo === 'porto' || emTerra(x, y); g.strokeStyle = ok ? '#f3ba66' : '#f0897f'; g.fillStyle = ok ? 'rgba(243,186,102,0.3)' : 'rgba(240,137,127,0.3)'; const r = TIPOS_DE_LUGAR[traco.lugar.tipo].raio * 0.8; g.beginPath(); g.arc(x, y, r, 0, 6.29); g.fill(); g.stroke(); g.setLineDash([5 * um, 4 * um]); g.beginPath(); g.moveTo(traco.lugar.x, traco.lugar.y); g.lineTo(x, y); g.stroke(); g.setLineDash([]) } else { g.setLineDash([6 * um, 4 * um]); g.strokeRect(x - traco.peca.dx, y - traco.peca.dy, traco.peca.w, traco.peca.h); g.setLineDash([]) }
    }
    if (aponta && !jogadora() && atual !== 'mao' && atual !== 'regua') {
      const r = { serra: 8, rio: 3, lugar: TIPOS_DE_LUGAR[o.qual].raio * 0.8, lago: o.raio * 0.7, vulcao: (34 + o.raio * 0.6) * 0.8, fronteira: o.raio * 0.7 }[atual] || o.raio
      g.lineWidth = 3 * um; g.strokeStyle = 'rgba(12,10,8,0.6)'; g.beginPath(); g.arc(aponta[0], aponta[1], r, 0, 6.29); g.stroke(); g.lineWidth = 1.4 * um; g.strokeStyle = '#ffeac2'; g.stroke()
    }
    return false
  })
  return {
    qual: () => atual,
    trocar(id) { atual = id; traco = null; espera = null; canvas.style.cursor = id === 'mao' ? 'grab' : 'crosshair'; vista.pedirQuadro() },
    /** O próximo clique no mapa responde a uma pergunta (onde nasce o reino novo, com quem unir). */
    perguntar(f) { espera = f; canvas.style.cursor = 'crosshair' }, perguntando: () => Boolean(espera), desistir() { const h = Boolean(espera || traco); espera = null; traco = null; vista.pedirQuadro(); return h },
    comEspaco(v) { espaco = v; if (!traco) canvas.style.cursor = v || atual === 'mao' ? 'grab' : 'crosshair' },
    /** O rastro continua na tela até o mundo novo aparecer; sem isso o traço sumiria por um segundo. */
    guardarRastro(sim) { guardado = sim ? guardado : null }, prender(t) { guardado = t }, rastro: () => traco, lugarEm, distancia: aoTraco,
  }
}
