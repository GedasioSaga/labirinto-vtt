/**
 * A MÃO DO MESTRE no mapa do mundo: cada ferramenta mostra na hora por onde ele passou e, ao soltar, vira um gesto da cena.
 * Quem refaz a costa, o rio e a serra é a conta.
 */
import type { ConhecidoDoMundo, GestoDoMundo, IdDoBioma, LigaDoMundo, PecaDaFolha, TipoDeLugar } from '../types/mapa/mundo'
import { GROSSA, celula, entre } from '../regras/mundo/base'
import { TIPOS_DE_LUGAR } from '../regras/mundo/lugares'
import { enxugar } from '../regras/mundo/receita'
import type { Rotulo } from '../regras/mundo/rotulos'
import type { Lugar, Mundo } from '../regras/mundo/tipos'
import type { Vista } from './vista'

export type IdDaFerramenta = 'mao' | 'terra' | 'mar' | 'serra' | 'aplainar' | 'rio' | 'lago' | 'clima' | 'ilha' | 'vulcao' | 'fronteira' | 'lugar' | 'regua' | 'revelar'
export interface FerramentaDoMundo { id: IdDaFerramenta; tecla: string; nome: string; grupo?: boolean; dica: string }
/** Na ordem da barra. `grupo`: abre um grupo novo, com um vão antes. */
export const FERRAMENTAS: readonly FerramentaDoMundo[] = [
  { id: 'mao', tecla: 'V', nome: 'Mover', dica: 'Arraste para andar. Clique numa cidade ou no nome de um reino para abrir; arraste a cidade para mudar de lugar. Dois cliques num nome trocam o nome.' },
  { id: 'terra', tecla: 'T', nome: 'Terra', grupo: true, dica: 'Pinte terra. A costa se refaz sozinha quando você solta.' }, { id: 'mar', tecla: 'M', nome: 'Mar', dica: 'Pinte mar: abre baías, estreitos e canais.' },
  { id: 'serra', tecla: 'S', nome: 'Serra', dica: 'Arraste uma linha: a cordilheira nasce por onde você passar.' }, { id: 'aplainar', tecla: 'A', nome: 'Aplainar', dica: 'Passe por cima da serra para baixar as montanhas.' },
  { id: 'rio', tecla: 'R', nome: 'Rio', dica: 'Arraste da nascente para baixo. No fim ele acha sozinho o caminho até o mar.' }, { id: 'lago', tecla: 'L', nome: 'Lago', dica: 'Clique em terra para abrir um lago.' },
  { id: 'clima', tecla: 'C', nome: 'Clima', dica: 'Escolha o chão e pinte: deserto, gelo, selva, floresta mágica.' }, { id: 'ilha', tecla: 'I', nome: 'Ilha', dica: 'Clique no mar para erguer uma ilha.' }, { id: 'vulcao', tecla: 'U', nome: 'Vulcão', dica: 'Clique onde o vulcão vai ficar.' },
  { id: 'fronteira', tecla: 'F', nome: 'Fronteira', grupo: true, dica: 'Aperte dentro de um reino e arraste para fora: ele cresce por onde você passar.' }, { id: 'lugar', tecla: 'P', nome: 'Lugar', dica: 'Escolha o que pôr e clique no mapa.' },
  { id: 'regua', tecla: 'D', nome: 'Medir', grupo: true, dica: 'Clique em dois pontos: sai a distância e os dias de viagem.' }, { id: 'revelar', tecla: 'E', nome: 'Revelar', dica: 'Pinte o que os jogadores já conhecem. O resto fica em papel branco na tela deles.' },
]
export interface OpcoesDaMao { raio: number; altura: number; largura: number; bioma: IdDoBioma; qual: TipoDeLugar; fechar: boolean }
export const OPCOES_DE_FABRICA: OpcoesDaMao = { raio: 60, altura: 0.8, largura: 46, bioma: 'deserto', qual: 'cidade', fechar: false }

/** O que foi clicado: um lugar ou um reino. */
export type Escolhido = { lugar: string; reino?: undefined } | { reino: number; lugar?: undefined }
export interface OpcoesDaFerramenta {
  canvas: HTMLCanvasElement
  vista: Vista
  mundo: () => Mundo | null
  opcoes: () => OpcoesDaMao
  ligas: () => Record<LigaDoMundo, boolean>
  /** Na tela de como o jogador vê, o mouse só anda e aproxima. */
  soOlhar: () => boolean
  recado: (texto: string, ruim?: boolean) => void
  aoGesto: (g: GestoDoMundo) => void
  aoRevelar: (c: ConhecidoDoMundo) => void
  aoPorPeca: (id: PecaDaFolha, x: number, y: number) => void
  aoEscolher: (q: Escolhido | null) => void
  aoEditar: (id: string) => void
  aoMedir: (x: number, y: number) => void
}
interface Traco {
  tipo: IdDaFerramenta
  x0: number
  y0: number
  ux: number
  uy: number
  x: number
  y: number
  pts: number[]
  andou: boolean
  lugar?: Lugar
  peca?: { id: PecaDaFolha; dx: number; dy: number; w: number; h: number }
  reino?: number
  agora?: [number, number]
}
export type Mao = ReturnType<typeof criarMao>

const LINHAS: readonly IdDaFerramenta[] = ['serra', 'rio']
const CORES: Partial<Record<IdDaFerramenta, string>> = { terra: '#cdbb78', mar: '#2a7486', aplainar: '#c9b48a', clima: '#e0a44a', fronteira: '#ffe2a0', revelar: '#fff3d0', serra: '#e9dcc4', rio: '#7fd0e6' }
const PECAS: readonly PecaDaFolha[] = ['titulo', 'legenda', 'rosa', 'escala']
/** Do alto do título até o subtítulo, em `u`. */
const ALTURA_DO_TITULO = 88
const PRENDE_DEPOIS_DE = 4

export function criarMao(op: OpcoesDaFerramenta) {
  const { canvas, vista, mundo, opcoes, soOlhar, recado } = op
  let atual: IdDaFerramenta = 'mao', traco: Traco | null = null, guardado: Traco | null = null, aponta: [number, number] | null = null, espera: ((x: number, y: number) => void) | null = null, espaco = false
  const novoId = (t: string): string => `${t}-${crypto.randomUUID().slice(0, 13)}`
  const emTerra = (x: number, y: number): boolean => (mundo()?.terra[celula(GROSSA, x, y)] ?? 0) > 0
  const cursorDaVez = (): string => (atual === 'mao' && !espera ? 'grab' : 'crosshair')

  function lugarEm(x: number, y: number): Lugar | undefined {
    const v = vista.ver()
    let m: { l: Lugar; q: number } | null = null
    for (const l of mundo()?.lugares ?? []) {
      const t = TIPOS_DE_LUGAR[l.tipo]
      if (t.nivel > v.detalhe) continue
      const r = Math.max(t.raio * 0.72, 9 / v.z), q = Math.hypot(l.x - x, l.y - t.raio * 0.25 - y)
      if (q < r && (!m || q < m.q)) m = { l, q }
    }
    return m?.l
  }
  function pecaEm(x: number, y: number): PecaDaFolha | undefined {
    const m = mundo(), ligas = op.ligas()
    return m ? PECAS.find((id) => { const p = m.pecas[id]; return ligas[id] && x > p.x && x < p.x + p.w && y > p.y && y < p.y + p.h }) : undefined
  }
  async function nomeEm(x: number, y: number): Promise<Rotulo | undefined> {
    const f = 3 / vista.ver().z
    return (await vista.rotulos()).find((r) => r.caixas.some((c) => x > c[0] - f && x < c[2] + f && y > c[1] - f && y < c[3] + f) || (r.icone > 0 && Math.hypot(r.ix - x, r.iy - y) < r.icone * 0.6))
  }

  function descer(e: PointerEvent): void {
    const m = mundo()
    if (e.button > 2 || traco || !m) return
    canvas.setPointerCapture(e.pointerId)
    canvas.focus({ preventScroll: true })
    const [x, y] = vista.paraMundo(e.clientX, e.clientY), t: Traco = { tipo: atual, x0: e.clientX, y0: e.clientY, ux: e.clientX, uy: e.clientY, x, y, pts: [x, y], andou: false }
    if (e.button !== 0 || espaco || atual === 'mao' || soOlhar() || espera) {
      t.tipo = 'mao'
      if (e.button === 0 && !espaco && !soOlhar()) {
        const l = lugarEm(x, y), id = l ? undefined : pecaEm(x, y)
        if (l) t.lugar = l
        else if (id) { const p = m.pecas[id]; t.peca = { id, dx: x - p.x, dy: y - p.y, w: p.w, h: p.h } }
      }
    } else if (atual === 'fronteira') {
      t.reino = m.reinos.de[celula(GROSSA, x, y)]
      if (t.reino < 0 || !emTerra(x, y)) { recado('Comece dentro de um reino: é ele que vai crescer.', true); return }
    }
    traco = t
    vista.pedirQuadro()
  }
  function mexer(e: PointerEvent): void {
    const aqui = vista.paraMundo(e.clientX, e.clientY)
    aponta = aqui
    if (!traco) { if (atual !== 'mao') vista.pedirQuadro(); else if (!soOlhar() && !espera) canvas.style.cursor = lugarEm(...aqui) || pecaEm(...aqui) ? 'pointer' : 'grab'; return }
    if (!traco.andou && Math.hypot(e.clientX - traco.x0, e.clientY - traco.y0) < PRENDE_DEPOIS_DE) return
    traco.andou = true
    if (traco.tipo === 'mao') {
      if (traco.lugar || traco.peca) traco.agora = aqui
      else { canvas.style.cursor = 'grabbing'; vista.mover(e.clientX - traco.ux, e.clientY - traco.uy) }
    } else { const juntos = e.getCoalescedEvents(); for (const q of juntos.length ? juntos : [e]) { const [a, b] = vista.paraMundo(q.clientX, q.clientY), n = traco.pts.length; if (Math.hypot(a - traco.pts[n - 2], b - traco.pts[n - 1]) > 2.5) traco.pts.push(a, b) } }
    traco.ux = e.clientX; traco.uy = e.clientY
    vista.pedirQuadro()
  }
  function soltar(e: PointerEvent): void {
    const t = traco
    if (!t) return
    traco = null
    canvas.style.cursor = cursorDaVez()
    vista.pedirQuadro()
    if (e.type === 'pointercancel') return
    const [x, y] = vista.paraMundo(e.clientX, e.clientY)
    if (t.tipo !== 'mao') aplicar(t, x, y)
    else if (!t.andou) void clicar(t)
    else if (t.lugar) largarLugar(t.lugar, x, y)
    else if (t.peca) op.aoPorPeca(t.peca.id, Math.round(x - t.peca.dx), Math.round(y - t.peca.dy))
  }
  const sair = (): void => { aponta = null; vista.pedirQuadro() }
  const semMenu = (e: Event): void => e.preventDefault()
  const roda = (e: WheelEvent): void => { e.preventDefault(); vista.aproximar(Math.exp(-entre(e.deltaY * (e.deltaMode ? 30 : 1), -160, 160) * 0.0022), e.clientX, e.clientY) }
  async function doisCliques(e: MouseEvent): Promise<void> {
    const m = mundo()
    if (atual !== 'mao' || soOlhar() || !m) return
    const [x, y] = vista.paraMundo(e.clientX, e.clientY)
    if (pecaEm(x, y) === 'titulo') { op.aoEditar(y < m.pecas.titulo.y + ALTURA_DO_TITULO ? 'titulo' : 'subtitulo'); return }
    const n = await nomeEm(x, y), l = lugarEm(x, y)
    if (n && n.tipo !== 'brasao') op.aoEditar(n.id)
    else if (l) op.aoEditar(l.id)
  }
  function largarLugar(l: Lugar, x: number, y: number): void {
    if (l.tipo !== 'porto' && !emTerra(x, y)) { recado(`${l.nome} não pode ficar dentro da água.`, true); return }
    op.aoGesto({ tipo: 'mover', id: l.id, x: Math.round(x), y: Math.round(y) })
  }
  async function clicar(t: Traco): Promise<void> {
    if (espera) { const f = espera; espera = null; canvas.style.cursor = cursorDaVez(); f(t.x, t.y); return }
    if (soOlhar()) return
    if (t.lugar) { op.aoEscolher({ lugar: t.lugar.id }); return }
    const n = await nomeEm(t.x, t.y)
    if (n?.reino !== undefined) op.aoEscolher({ reino: n.reino })
    else if (n?.id.startsWith('reino-')) op.aoEscolher({ reino: Number(n.id.slice(6)) })
    else op.aoEscolher(n?.lugar ? { lugar: n.lugar } : null)
  }
  function aplicar(t: Traco, x: number, y: number): void {
    const o = opcoes(), pts = enxugar(t.pts), raio = Math.round(o.raio), rx = Math.round(x), ry = Math.round(y)
    if (t.tipo !== 'regua') guardado = t
    switch (t.tipo) {
      case 'terra': case 'mar': case 'aplainar': op.aoGesto({ tipo: t.tipo, pts, raio }); break
      case 'clima': op.aoGesto({ tipo: 'clima', pts, raio, bioma: o.bioma }); break
      case 'revelar': op.aoRevelar({ tipo: o.fechar ? 'fechou' : 'abriu', pts, raio }); break
      case 'fronteira': if (t.reino === undefined) break; if (t.andou) op.aoGesto({ tipo: 'fronteira', reino: t.reino, pts, raio: Math.round(raio * 0.7) }); else op.aoEscolher({ reino: t.reino }); break
      case 'serra': if (pts.length < 6 || !t.andou) { guardado = null; recado('Arraste para puxar a serra: um clique só não basta.', true) } else op.aoGesto({ tipo: 'serra', id: novoId('serra'), pts, largura: Math.round(o.largura + o.altura * 20), altura: o.altura }); break
      case 'rio': if (!emTerra(t.x, t.y)) { guardado = null; recado('A nascente precisa ficar em terra.', true) } else op.aoGesto({ tipo: 'rio', pts }); break
      case 'lago': if (!emTerra(x, y)) recado('O lago precisa de terra em volta.', true); else op.aoGesto({ tipo: 'lago', x, y, raio: Math.round(raio * 0.7), a: Math.round((x * 7 + y * 3) % 31) / 10 }); break
      case 'ilha': op.aoGesto({ tipo: 'ilha', x: rx, y: ry, raio }); break
      case 'vulcao': op.aoGesto({ tipo: 'vulcao', id: novoId('vulcao'), x: rx, y: ry, raio: Math.round(34 + raio * 0.6) }); break
      case 'lugar': if (!emTerra(x, y) && o.qual !== 'porto') recado(`${TIPOS_DE_LUGAR[o.qual].nome} precisa de terra firme.`, true); else op.aoGesto({ tipo: 'lugar', id: novoId('lugar'), qual: o.qual, x: rx, y: ry }); break
      case 'regua': op.aoMedir(x, y); break
      case 'mao': break
    }
  }

  /** O que se vê enquanto a mão ainda está no mouse: o rastro, o tamanho do pincel e o que está sendo arrastado. */
  vista.camadas.push((g, { um }) => {
    const t = traco && traco.tipo !== 'mao' ? traco : guardado, o = opcoes(), cor = t && CORES[t.tipo]
    g.lineCap = 'round'; g.lineJoin = 'round'
    if (t && cor) {
      const linha = LINHAS.includes(t.tipo), p = new Path2D()
      p.moveTo(t.pts[0], t.pts[1]); for (let i = 2; i < t.pts.length; i += 2) p.lineTo(t.pts[i], t.pts[i + 1]); if (t.pts.length === 2) p.lineTo(t.pts[0] + 0.1, t.pts[1])
      g.strokeStyle = cor; g.globalAlpha = linha ? 0.9 : 0.5; g.lineWidth = linha ? (t.tipo === 'serra' ? 16 : 5) : (t.tipo === 'fronteira' ? o.raio * 0.7 : o.raio) * 2; g.stroke(p)
      if (t.tipo === 'serra') { g.globalAlpha = 0.95; g.strokeStyle = '#4b3a2c'; g.lineWidth = 2; g.stroke(p) }
      g.globalAlpha = 1
    }
    if (traco?.agora) {
      const [x, y] = traco.agora, { lugar, peca } = traco
      g.strokeStyle = '#f3ba66'; g.lineWidth = 2 * um
      if (lugar) { const pode = lugar.tipo === 'porto' || emTerra(x, y); g.strokeStyle = pode ? '#f3ba66' : '#f0897f'; g.fillStyle = pode ? 'rgba(243,186,102,0.3)' : 'rgba(240,137,127,0.3)'; g.beginPath(); g.arc(x, y, TIPOS_DE_LUGAR[lugar.tipo].raio * 0.8, 0, 6.29); g.fill(); g.stroke(); g.setLineDash([5 * um, 4 * um]); g.beginPath(); g.moveTo(lugar.x, lugar.y); g.lineTo(x, y); g.stroke() }
      else if (peca) { g.setLineDash([6 * um, 4 * um]); g.strokeRect(x - peca.dx, y - peca.dy, peca.w, peca.h) }
      g.setLineDash([])
    }
    if (aponta && !soOlhar() && !espera && atual !== 'mao' && atual !== 'regua') {
      const raios: Partial<Record<IdDaFerramenta, number>> = { serra: 8, rio: 3, lugar: TIPOS_DE_LUGAR[o.qual].raio * 0.8, lago: o.raio * 0.7, vulcao: (34 + o.raio * 0.6) * 0.8, fronteira: o.raio * 0.7 }
      g.lineWidth = 3 * um; g.strokeStyle = 'rgba(12,10,8,0.6)'; g.beginPath(); g.arc(aponta[0], aponta[1], raios[atual] ?? o.raio, 0, 6.29); g.stroke(); g.lineWidth = 1.4 * um; g.strokeStyle = '#ffeac2'; g.stroke()
    }
    return false
  })
  const vida = new AbortController(), { signal } = vida
  canvas.addEventListener('pointerdown', descer, { signal })
  canvas.addEventListener('pointermove', mexer, { signal })
  canvas.addEventListener('pointerup', soltar, { signal })
  canvas.addEventListener('pointercancel', soltar, { signal })
  canvas.addEventListener('pointerleave', sair, { signal })
  canvas.addEventListener('contextmenu', semMenu, { signal })
  canvas.addEventListener('wheel', roda, { signal, passive: false })
  canvas.addEventListener('dblclick', (e) => void doisCliques(e), { signal })
  return {
    qual: () => atual,
    trocar(id: IdDaFerramenta): void { atual = id; traco = null; espera = null; canvas.style.cursor = cursorDaVez(); vista.pedirQuadro() },
    /** O próximo clique no mapa responde a uma pergunta (onde nasce o reino novo, com quem unir). */
    perguntar(f: (x: number, y: number) => void): void { espera = f; canvas.style.cursor = 'crosshair' },
    desistir(): boolean { const havia = Boolean(espera || traco); espera = null; traco = null; canvas.style.cursor = cursorDaVez(); vista.pedirQuadro(); return havia },
    comEspaco(v: boolean): void { espaco = v; if (!traco) canvas.style.cursor = v ? 'grab' : cursorDaVez() },
    /** O rastro fica na tela até o mundo novo aparecer; sem isso o traço sumiria por um segundo. */
    soltarRastro(): void { guardado = null; vista.pedirQuadro() },
    fechar: () => vida.abort(),
  }
}
