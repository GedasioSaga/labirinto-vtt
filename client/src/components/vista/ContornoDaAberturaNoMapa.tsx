/**
 * O CONTORNO VERDADEIRO no mapa do mestre (volta 2 do conselho, 16/12/2026; fotos 6 a 8 do protótipo): para cada
 * abertura, a área pintada do andar de baixo que os jogadores podem ver de algum lugar permitido
 * (`contornoVerdadeiro`, `regras/olharParaBaixo.ts`, a mesma conta da tela deles), a linha laranja do encaixe e a
 * legenda "Daqui os jogadores podem ver". Um canvas sobre o mapa do editor, que lê a câmera publicada (`data-camera`),
 * no molde do `PalcoDoCanhao`. Só desenha: nada aqui vai à rede.
 */
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { cameraDoCanvas } from '../../lib/canhao/cameraDoMapa'
import { contornoVerdadeiro } from '../../regras/olharParaBaixo'
import type { AberturaParaBaixo, RegionPoint } from '../../types/map'

const SELETOR_DO_MAPA = '.lb-editor__canvas canvas[data-camera]'
const PROCURA_DO_MAPA_MS = 400
export const LEGENDA_DO_CONTORNO = 'Daqui os jogadores podem ver'
const AZUL_AREA = 'rgb(110 160 235 / 0.24)'
const AZUL_LINHA = 'rgb(140 186 250 / 0.95)'
const LARANJA_ENCAIXE = '#e8a948'
const FONTE_DA_LEGENDA = '600 12px system-ui, sans-serif'

type Cam = { x: number; y: number; escala: number }

function caminho(c: CanvasRenderingContext2D, cam: Cam, pontos: readonly RegionPoint[]): void {
  c.beginPath()
  pontos.forEach((p, i) => {
    const x = p.x * cam.escala + cam.x
    const y = p.y * cam.escala + cam.y
    if (i === 0) c.moveTo(x, y)
    else c.lineTo(x, y)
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

function desenharContornos(c: CanvasRenderingContext2D, cam: Cam, aberturas: readonly AberturaParaBaixo[], casa: number): void {
  for (const a of aberturas) {
    const area = contornoVerdadeiro(a, casa)
    if (area.length >= 3) {
      caminho(c, cam, area)
      c.fillStyle = AZUL_AREA
      c.fill()
      c.setLineDash([])
      c.strokeStyle = AZUL_LINHA
      c.lineWidth = 2
      c.stroke()
    }
    // O encaixe: onde a abertura cai no andar de baixo (o prumo desloca; sem prumo, logo embaixo).
    const prumo = a.prumo ?? { x: 0, y: 0 }
    caminho(c, cam, a.pontos.map((p) => ({ x: p.x + prumo.x, y: p.y + prumo.y })))
    c.strokeStyle = LARANJA_ENCAIXE
    c.lineWidth = 3
    c.stroke()
    const base = area.length >= 3 ? area : a.pontos
    const x0 = Math.min(...base.map((p) => p.x)) * cam.escala + cam.x
    const y0 = Math.min(...base.map((p) => p.y)) * cam.escala + cam.y
    legenda(c, x0, y0)
  }
}

export function ContornoDaAberturaNoMapa({ aberturas, casa }: { aberturas: readonly AberturaParaBaixo[]; casa: number }) {
  const [alvo, setAlvo] = useState<HTMLCanvasElement | null>(null)
  const palcoRef = useRef<HTMLCanvasElement>(null)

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
      desenharContornos(c, cam, aberturas, casa)
    }
    desenhar()
    return () => cancelAnimationFrame(quadro)
  }, [alvo, aberturas, casa])

  if (alvo === null || alvo.parentElement === null || aberturas.length === 0) return null
  return createPortal(<canvas ref={palcoRef} className="lb-vista-contorno" aria-hidden="true" />, alvo.parentElement)
}
