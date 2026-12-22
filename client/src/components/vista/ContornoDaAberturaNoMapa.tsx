/**
 * O CONTORNO VERDADEIRO no mapa do mestre (voltas 2 e 3 do conselho, 16/12/2026; foto 7 do protótipo): no lugar de
 * cada abertura, o andar de baixo em miniatura e azulado, como a jogadora o vê, e por cima dele a área que os
 * jogadores podem ver de algum lugar permitido, cortada pelas paredes (`areaQueDaParaVer`, `regras/olharParaBaixo.ts`,
 * a mesma conta da tela deles). A miniatura cabe inteira na abertura: o mestre vê toda a área, não só a de um olho.
 * Por fora, a linha laranja do encaixe e a legenda "Daqui os jogadores podem ver". Nada passa da abertura: o andar de
 * cima e as fichas dele ficam como estão. Um canvas sobre o mapa do editor, que lê a câmera publicada
 * (`data-camera`), no molde do `PalcoDoCanhao`. Só desenha: nada aqui vai à rede.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { cameraDoCanvas } from '../../lib/canhao/cameraDoMapa'
import { andarVistoDeCima } from '../../lib/nevoa/andarVistoDeCima'
import { COR_DA_SALA_DE_BAIXO, corBoa, FUNDO_DO_ANDAR_DE_BAIXO, PAREDE_CLARA_DE_BAIXO, TINTA_AZUL_DE_BAIXO } from '../../lib/vista/coresDaVista'
import { areaQueDaParaVer, caixaDe, contornoVerdadeiro, paredesAMostra, salasAMostra } from '../../regras/olharParaBaixo'
import type { AberturaParaBaixo, MapData, RegionPoint } from '../../types/map'

const SELETOR_DO_MAPA = '.lb-editor__canvas canvas[data-camera]'
const PROCURA_DO_MAPA_MS = 400
export const LEGENDA_DO_CONTORNO = 'Daqui os jogadores podem ver'
const AZUL_AREA = 'rgb(110 160 235 / 0.34)'
const AZUL_LINHA = 'rgb(169 211 255 / 0.95)'
const LARANJA_ENCAIXE = '#e8a948'
const FONTE_DA_LEGENDA = '600 12px system-ui, sans-serif'
/** Quanto da abertura a miniatura ocupa (uma folga para a área não encostar na beira). */
const FOLGA_DA_MINIATURA = 0.9
/** A grossura da linha da área, em px da tela (a parte de dentro da mancha). */
const LINHA_DA_AREA_PX = 2

type Cam = { x: number; y: number; escala: number }
type ParaTela = (p: RegionPoint) => RegionPoint
export interface CenaDeBaixo {
  sceneId: string
  map: MapData
}
/** A planta do andar de baixo já sem o que os jogadores não veem (`lib/nevoa/andarVistoDeCima.ts`). */
type PlantaDeBaixo = Pick<MapData, 'regions' | 'walls'>
/** As telas de rascunho da mancha da área (a máscara, a máscara gasta e a tinta). */
interface Rascunhos {
  mascara: HTMLCanvasElement
  miolo: HTMLCanvasElement
  tinta: HTMLCanvasElement
}

function caminho(c: CanvasRenderingContext2D, pontos: readonly RegionPoint[], tela: ParaTela): void {
  c.beginPath()
  pontos.forEach((p, i) => {
    const t = tela(p)
    if (i === 0) c.moveTo(t.x, t.y)
    else c.lineTo(t.x, t.y)
  })
  c.closePath()
}

function legenda(c: CanvasRenderingContext2D, x: number, y: number): void {
  c.font = FONTE_DA_LEGENDA
  const largura = c.measureText(LEGENDA_DO_CONTORNO).width + 30
  const alto = 22
  const topo = y - alto - 6
  c.fillStyle = 'rgb(20 18 16 / 0.9)'
  c.beginPath()
  c.roundRect(x, topo, largura, alto, 11)
  c.fill()
  c.fillStyle = AZUL_AREA
  c.strokeStyle = AZUL_LINHA
  c.lineWidth = 1.5
  c.fillRect(x + 9, topo + 6, 10, 10)
  c.strokeRect(x + 9, topo + 6, 10, 10)
  c.fillStyle = '#f1e6cf'
  c.textBaseline = 'middle'
  c.fillText(LEGENDA_DO_CONTORNO, x + 24, topo + alto / 2 + 0.5)
}

/** A tela de rascunho `t` com a cor `cor` onde a máscara tem tinta. */
function tingir(t: HTMLCanvasElement, mascara: HTMLCanvasElement, cor: string): CanvasRenderingContext2D | null {
  const g = t.getContext('2d')
  if (g === null) return null
  g.globalCompositeOperation = 'copy'
  g.drawImage(mascara, 0, 0)
  g.globalCompositeOperation = 'source-in'
  g.fillStyle = cor
  g.fillRect(0, 0, t.width, t.height)
  g.globalCompositeOperation = 'source-over'
  return g
}

/**
 * A área como uma mancha só (os pedaços de cada sala se juntam, sem linha por dentro): a tinta azul e a linha clara
 * do lado de dentro da beira, como no protótipo (a linha não promete mais do que dá para ver). Px da tela.
 */
function pintarArea(c: CanvasRenderingContext2D, pedacos: readonly (readonly RegionPoint[])[], r: Rascunhos): void {
  const { width: w, height: h } = c.canvas
  for (const t of [r.mascara, r.miolo, r.tinta]) {
    if (t.width !== w || t.height !== h) {
      t.width = w
      t.height = h
    }
  }
  const m = r.mascara.getContext('2d')
  const e = r.miolo.getContext('2d')
  if (m === null || e === null) return
  m.setTransform(c.getTransform())
  m.clearRect(0, 0, w, h)
  m.fillStyle = '#fff'
  for (const p of pedacos) {
    caminho(m, p, (q) => q)
    m.fill()
  }
  m.setTransform(1, 0, 0, 1, 0, 0)
  // O miolo: a máscara gasta pela beira (a interseção dela andada em 8 direções).
  const passo = LINHA_DA_AREA_PX * c.getTransform().a
  e.globalCompositeOperation = 'copy'
  e.drawImage(r.mascara, 0, 0)
  e.globalCompositeOperation = 'destination-in'
  for (let k = 0; k < 8; k += 1) e.drawImage(r.mascara, Math.cos((k * Math.PI) / 4) * passo, Math.sin((k * Math.PI) / 4) * passo)
  e.globalCompositeOperation = 'source-over'
  c.save()
  c.setTransform(1, 0, 0, 1, 0, 0)
  if (tingir(r.tinta, r.mascara, AZUL_AREA) !== null) c.drawImage(r.tinta, 0, 0)
  const linha = tingir(r.tinta, r.mascara, AZUL_LINHA)
  if (linha !== null) {
    linha.globalCompositeOperation = 'destination-out'
    linha.drawImage(r.miolo, 0, 0)
    linha.globalCompositeOperation = 'source-over'
    c.drawImage(r.tinta, 0, 0)
  }
  c.restore()
}

/** O andar de baixo dentro da abertura, com a área por cima; devolve a assinatura da área (px de lá) para a prova. */
function desenharAndarDeBaixo(c: CanvasRenderingContext2D, tela: ParaTela, a: AberturaParaBaixo, deBaixo: PlantaDeBaixo, casa: number, r: Rascunhos): string {
  const caixa = caixaDe(a.pontos)
  const contorno = contornoVerdadeiro(a, casa)
  const cb = caixaDe(contorno)
  const esc = FOLGA_DA_MINIATURA * Math.min((caixa.x1 - caixa.x0) / Math.max(1, cb.x1 - cb.x0), (caixa.y1 - caixa.y0) / Math.max(1, cb.y1 - cb.y0))
  const meioX = (caixa.x0 + caixa.x1) / 2
  const meioY = (caixa.y0 + caixa.y1) / 2
  const mini: ParaTela = (l) => tela({ x: meioX + (l.x - (cb.x0 + cb.x1) / 2) * esc, y: meioY + (l.y - (cb.y0 + cb.y1) / 2) * esc })
  const area = areaQueDaParaVer(a, casa, deBaixo.regions)
  c.save()
  caminho(c, a.pontos, tela)
  c.clip()
  const t0 = tela({ x: caixa.x0, y: caixa.y0 })
  const t1 = tela({ x: caixa.x1, y: caixa.y1 })
  // O andar de baixo com as cores do desenho dela (`lib/vista/coresDaVista.ts`): o fundo, as salas, as paredes e a tinta.
  c.fillStyle = FUNDO_DO_ANDAR_DE_BAIXO
  c.fillRect(t0.x, t0.y, t1.x - t0.x, t1.y - t0.y)
  // Só a planta à mostra, como no fio dela: sala secreta ou escondida e o que mora na zona oculta ficam de fora.
  for (const sala of salasAMostra(deBaixo.regions)) {
    caminho(c, sala.points, mini)
    c.fillStyle = corBoa(sala.fillColor, COR_DA_SALA_DE_BAIXO)
    c.fill()
  }
  c.strokeStyle = PAREDE_CLARA_DE_BAIXO
  c.lineWidth = Math.max(1, 2.2 * esc * (t1.x - t0.x) / Math.max(1, caixa.x1 - caixa.x0))
  c.lineCap = 'round'
  c.beginPath()
  for (const w of paredesAMostra(deBaixo.walls)) {
    const p = mini({ x: w.x1, y: w.y1 })
    const q = mini({ x: w.x2, y: w.y2 })
    c.moveTo(p.x, p.y)
    c.lineTo(q.x, q.y)
  }
  c.stroke()
  c.fillStyle = TINTA_AZUL_DE_BAIXO
  c.fillRect(t0.x, t0.y, t1.x - t0.x, t1.y - t0.y)
  pintarArea(c, area.map((p) => p.map(mini)), r)
  // Onde a abertura cai lá embaixo (o prumo desloca; sem prumo, logo embaixo), tracejado por dentro da área.
  const prumo = a.prumo ?? { x: 0, y: 0 }
  caminho(c, a.pontos.map((p) => ({ x: p.x + prumo.x, y: p.y + prumo.y })), mini)
  c.setLineDash([5, 4])
  c.strokeStyle = LARANJA_ENCAIXE
  c.lineWidth = 1.5
  c.stroke()
  c.setLineDash([])
  c.restore()
  const tudo = caixaDe(area.flat().length > 0 ? area.flat() : contorno)
  return `${area.length}:${[tudo.x0, tudo.y0, tudo.x1, tudo.y1].map(Math.round).join(',')}`
}

function desenharContornos(c: CanvasRenderingContext2D, cam: Cam, aberturas: readonly AberturaParaBaixo[], casa: number, andares: ReadonlyMap<string, PlantaDeBaixo>, r: Rascunhos): string[] {
  const tela: ParaTela = (p) => ({ x: p.x * cam.escala + cam.x, y: p.y * cam.escala + cam.y })
  const formas: string[] = []
  for (const a of aberturas) {
    const deBaixo = a.fundo === 'andar' && a.cenaDeBaixo !== undefined ? andares.get(a.cenaDeBaixo) : undefined
    formas.push(deBaixo === undefined ? '' : desenharAndarDeBaixo(c, tela, a, deBaixo, casa, r))
    // A linha laranja do encaixe: a beira da abertura no mapa de cima.
    caminho(c, a.pontos, tela)
    c.strokeStyle = LARANJA_ENCAIXE
    c.lineWidth = 3
    c.stroke()
    const caixa = caixaDe(a.pontos)
    const canto = tela({ x: caixa.x0, y: caixa.y0 })
    legenda(c, canto.x, canto.y)
  }
  return formas
}

export function ContornoDaAberturaNoMapa({ aberturas, casa, cenas }: { aberturas: readonly AberturaParaBaixo[]; casa: number; cenas: readonly CenaDeBaixo[] }) {
  const [alvo, setAlvo] = useState<HTMLCanvasElement | null>(null)
  const palcoRef = useRef<HTMLCanvasElement>(null)
  // Só os andares que alguma abertura mostra, cortados uma vez por mudança: o desenho corre a cada passo da câmera.
  const andares = useMemo(() => {
    const usados = new Set(aberturas.map((a) => a.cenaDeBaixo))
    return new Map(cenas.filter((s) => usados.has(s.sceneId)).map((s): [string, PlantaDeBaixo] => [s.sceneId, andarVistoDeCima(s.map)]))
  }, [aberturas, cenas])

  useEffect(() => {
    let quadro = 0
    const achar = () => {
      const el = document.querySelector<HTMLCanvasElement>(SELETOR_DO_MAPA)
      if (el !== null && el.isConnected) setAlvo((antes) => (antes === el ? antes : el))
      quadro = window.setTimeout(achar, PROCURA_DO_MAPA_MS)
    }
    achar()
    return () => window.clearTimeout(quadro)
  }, [])

  useEffect(() => {
    const palco = palcoRef.current
    const c = palco?.getContext('2d') ?? null
    if (alvo === null || palco === null || c === null) return
    palco.dataset.contornos = String(aberturas.length)
    const rascunhos: Rascunhos = { mascara: document.createElement('canvas'), miolo: document.createElement('canvas'), tinta: document.createElement('canvas') }
    let quadro = 0
    let ultima = ''
    const desenhar = () => {
      quadro = requestAnimationFrame(desenhar)
      const cam = cameraDoCanvas(alvo)
      if (cam === null) return
      const w = alvo.clientWidth
      const h = alvo.clientHeight
      // Só redesenha quando a câmera ou o tamanho mudam.
      const chave = `${alvo.dataset.camera} ${w} ${h}`
      if (chave === ultima) return
      ultima = chave
      const dpr = window.devicePixelRatio || 1
      if (palco.width !== Math.round(w * dpr) || palco.height !== Math.round(h * dpr)) {
        palco.width = Math.round(w * dpr)
        palco.height = Math.round(h * dpr)
      }
      palco.style.left = `${alvo.offsetLeft}px`
      palco.style.top = `${alvo.offsetTop}px`
      palco.style.width = `${w}px`
      palco.style.height = `${h}px`
      c.setTransform(dpr, 0, 0, dpr, 0, 0)
      c.clearRect(0, 0, w, h)
      palco.dataset.formas = desenharContornos(c, cam, aberturas, casa, andares, rascunhos).join('|')
    }
    desenhar()
    return () => cancelAnimationFrame(quadro)
  }, [alvo, aberturas, casa, andares])

  if (alvo === null || alvo.parentElement === null || aberturas.length === 0) return null
  return createPortal(<canvas ref={palcoRef} className="lb-vista-contorno" aria-hidden="true" />, alvo.parentElement)
}
