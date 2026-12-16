/**
 * A VISTA DO JOGADOR na tela dela (item 10), em DOM e canvas sobre o mapa, sem tocar no Pixi (`montarCena.ts` e
 * `PlayerView.tsx` não crescem): lê a câmera que o mapa publica (`data-camera`, `lib/canhao/cameraDoMapa.ts`).
 * - Retrato do prédio: o botão abre a figura que o mestre montou só com os andares que ela conhece; a fumaça mexe
 *   por cima das faixas do que ela não sabe, e o nome de cada andar fica ao lado (nada com "Sem número").
 * - Lado de fora: a paisagem além da beira do prédio (fora do retângulo do mapa), desfocada e escura pela altura.
 * - Olhar para baixo: cada abertura mostra o fundo, ou o andar de baixo azulado; as fichas só vêm no "Ao vivo".
 * Tudo já chega cortado (`net/vistaDoPredioNoHost.ts`); aqui só se desenha.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import './vistaDoPredio.css'
import type { BaixoNoFio, ForaNoFio, VistaDoPredioHostMessage } from '../../net/protocoloDaVista'
import { cameraDoCanvas } from '../../lib/canhao/cameraDoMapa'
import { paisagemPronta } from '../../lib/vista/arteDaVista'
import type { IdDaPaisagem } from '../../types/map'

const PROCURA_DO_MAPA_MS = 400
const PAISAGENS: readonly IdDaPaisagem[] = ['ceuAlto', 'telhados', 'mar']
const ehPaisagem = (v: string): v is IdDaPaisagem => PAISAGENS.some((p) => p === v)
const FUNDOS: Record<BaixoNoFio['fundo'], [string, string]> = {
  nada: ['#05060a', '#11131a'],
  brasa: ['#2a0804', '#c2461a'],
  verde: ['#04140c', '#2f7a4a'],
  andar: ['#0b1424', '#1d3150'],
}
const ESCURO_DA_ALTURA: Record<BaixoNoFio['altura'], number> = { baixa: 0.15, media: 0.3, alta: 0.45 }

interface Props {
  vista: VistaDoPredioHostMessage | undefined
  /** O tamanho do mapa dela, em px do mundo (o lado de fora fica além dele). */
  larguraDoMapa: number
  alturaDoMapa: number
  seletorDoMapa?: string
}

type Cam = { x: number; y: number; escala: number }
const naTela = (cam: Cam, x: number, y: number): [number, number] => [x * cam.escala + cam.x, y * cam.escala + cam.y]

function caminho(c: CanvasRenderingContext2D, cam: Cam, pontos: BaixoNoFio['pontos']): void {
  c.beginPath()
  pontos.forEach((p, i) => {
    const [x, y] = naTela(cam, p.x, p.y)
    if (i === 0) c.moveTo(x, y)
    else c.lineTo(x, y)
  })
  c.closePath()
}

function desenharAbertura(c: CanvasRenderingContext2D, cam: Cam, b: BaixoNoFio): void {
  c.save()
  caminho(c, cam, b.pontos)
  c.clip()
  const [x0, y0] = naTela(cam, Math.min(...b.pontos.map((p) => p.x)), Math.min(...b.pontos.map((p) => p.y)))
  const [x1, y1] = naTela(cam, Math.max(...b.pontos.map((p) => p.x)), Math.max(...b.pontos.map((p) => p.y)))
  const [perto, longe] = FUNDOS[b.alcanca ? b.fundo : 'nada']
  const g = c.createRadialGradient((x0 + x1) / 2, (y0 + y1) / 2, 0, (x0 + x1) / 2, (y0 + y1) / 2, Math.max(x1 - x0, y1 - y0) * 0.7)
  g.addColorStop(0, longe)
  g.addColorStop(1, perto)
  c.fillStyle = g
  c.fillRect(x0, y0, x1 - x0, y1 - y0)
  if (b.alcanca && b.fundo === 'andar') {
    for (const sala of b.salas ?? []) {
      caminho(c, cam, sala.pontos)
      c.fillStyle = sala.cor
      c.globalAlpha = 0.55
      c.fill()
      c.globalAlpha = 1
    }
    c.strokeStyle = 'rgb(160 190 230 / 0.8)'
    c.lineWidth = Math.max(1, 3 * cam.escala)
    c.beginPath()
    for (const [ax, ay, bx, by] of b.paredes ?? []) {
      const [sx, sy] = naTela(cam, ax, ay)
      const [ex, ey] = naTela(cam, bx, by)
      c.moveTo(sx, sy)
      c.lineTo(ex, ey)
    }
    c.stroke()
    for (const f of b.fichas ?? []) {
      const [fx, fy] = naTela(cam, f.x, f.y)
      const r = Math.max(4, f.r * cam.escala)
      c.fillStyle = f.cor
      c.beginPath()
      c.arc(fx, fy, r, 0, Math.PI * 2)
      c.fill()
      c.fillStyle = '#fff'
      c.font = `600 ${Math.round(r)}px system-ui, sans-serif`
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillText(f.letra, fx, fy)
    }
    // O andar de baixo, azulado e mais escuro quanto mais longe.
    c.fillStyle = `rgb(12 26 52 / ${ESCURO_DA_ALTURA[b.altura]})`
    c.fillRect(x0, y0, x1 - x0, y1 - y0)
  }
  c.restore()
  caminho(c, cam, b.pontos)
  c.strokeStyle = 'rgb(20 16 12 / 0.9)'
  c.lineWidth = Math.max(2, 4 * cam.escala)
  c.stroke()
}

/** A paisagem já desfocada e escurecida, uma vez por efeito. */
function paisagemComEfeito(fora: ForaNoFio): HTMLCanvasElement | null {
  if (!ehPaisagem(fora.paisagem)) return null
  const base = paisagemPronta(fora.paisagem)
  if (base === null) return null
  const c = document.createElement('canvas')
  c.width = base.width
  c.height = base.height
  const ctx = c.getContext('2d')
  if (ctx === null) return null
  ctx.filter = `blur(${fora.desfoque}px)`
  ctx.drawImage(base, 0, 0)
  ctx.filter = 'none'
  ctx.fillStyle = `rgb(6 8 14 / ${fora.escuro / 100})`
  ctx.fillRect(0, 0, c.width, c.height)
  return c
}

function desenharFora(c: CanvasRenderingContext2D, cam: Cam, fora: ForaNoFio, img: HTMLCanvasElement, w: number, h: number, mapaW: number, mapaH: number, agora: number): void {
  const [mx, my] = naTela(cam, 0, 0)
  const [mx2, my2] = naTela(cam, mapaW, mapaH)
  c.save()
  c.beginPath()
  c.rect(0, 0, w, h)
  c.rect(mx, my, mx2 - mx, my2 - my)
  c.clip('evenodd')
  // A paisagem fica parada como o chão lá embaixo: anda menos que o mapa (paralaxe) e mexe de leve com o vento.
  const tamanho = (fora.tamanho / 100) * Math.max(w, h) * 1.4
  const escalaDaImagem = tamanho / img.width
  const vento = fora.mexe > 0 ? Math.sin(agora / 2400) * fora.mexe * 0.4 : 0
  const ox = w / 2 + (cam.x - w / 2) * 0.35 - tamanho / 2 + vento
  const oy = h / 2 + (cam.y - h / 2) * 0.35 - (img.height * escalaDaImagem) / 2
  c.drawImage(img, ox, oy, tamanho, img.height * escalaDaImagem)
  c.restore()
  if (fora.beirada) {
    c.strokeStyle = 'rgb(232 220 196 / 0.55)'
    c.lineWidth = Math.max(2, 6 * cam.escala)
    c.strokeRect(mx, my, mx2 - mx, my2 - my)
  }
}

function RetratoAberto({ retrato, aoFechar }: { retrato: NonNullable<VistaDoPredioHostMessage['retrato']>; aoFechar: () => void }) {
  const fechar = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    fechar.current?.focus()
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') aoFechar()
    }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [aoFechar])
  return (
    <div className="pp-retrato" role="dialog" aria-modal="true" aria-label="Retrato do prédio">
      <div className="pp-retrato__quadro">
        <div className="pp-retrato__figura">
          <img src={retrato.imagem} alt="O prédio, com os andares que você conhece" draggable={false} />
          {retrato.fumacas.map((f, i) => (
            <div key={i} className="pp-retrato__fumaca" style={{ top: `${f.d0 * 100}%`, height: `${(f.d1 - f.d0) * 100}%` }} aria-hidden="true" />
          ))}
        </div>
        <ol className="pp-retrato__nomes" aria-label="Andares que você conhece">
          {retrato.andares.map((a, i) => (
            <li key={i} className={a.aqui === true ? 'pp-retrato__nome pp-retrato__nome--aqui' : 'pp-retrato__nome'} style={{ top: `${((a.d0 + a.d1) / 2) * 100}%` }}>
              {a.nome}
              {a.aqui === true ? <span className="pp-retrato__aqui">Você está aqui</span> : null}
            </li>
          ))}
        </ol>
      </div>
      <button ref={fechar} type="button" className="pp-retrato__fechar" onClick={aoFechar}>
        Fechar
      </button>
    </div>
  )
}

export function VistaDoPredioNaTela({ vista, larguraDoMapa, alturaDoMapa, seletorDoMapa = 'canvas[data-camera]' }: Props) {
  const [alvo, setAlvo] = useState<HTMLCanvasElement | null>(null)
  const [aberto, setAberto] = useState(false)
  const palcoRef = useRef<HTMLCanvasElement>(null)
  const fora = vista?.fora
  const baixo = vista?.baixo
  const retrato = vista?.retrato
  const fecharRetrato = useCallback(() => setAberto(false), [])

  useEffect(() => {
    let quadro = 0
    const achar = () => {
      const el = document.querySelector<HTMLCanvasElement>(seletorDoMapa)
      if (el !== null && el.isConnected) setAlvo((antes) => (antes === el ? antes : el))
      quadro = window.setTimeout(achar, PROCURA_DO_MAPA_MS)
    }
    achar()
    return () => window.clearTimeout(quadro)
  }, [seletorDoMapa])

  useEffect(() => {
    if (alvo === null || (fora === undefined && (baixo ?? []).length === 0)) return
    const img = fora === undefined ? null : paisagemComEfeito(fora)
    let quadro = 0
    let ultima = ''
    const desenhar = () => {
      quadro = requestAnimationFrame(desenhar)
      const palco = palcoRef.current
      const c = palco?.getContext('2d') ?? null
      const cam = cameraDoCanvas(alvo)
      if (palco === null || c === null || cam === null) return
      const w = alvo.clientWidth
      const h = alvo.clientHeight
      const agora = performance.now()
      // Só redesenha quando a câmera ou o tamanho mudam (o vento, a 10 quadros por segundo).
      const chave = `${alvo.dataset.camera} ${w} ${h} ${fora !== undefined && fora.mexe > 0 ? Math.floor(agora / 100) : 0}`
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
      if (fora !== undefined && img !== null) desenharFora(c, cam, fora, img, w, h, larguraDoMapa, alturaDoMapa, agora)
      for (const b of baixo ?? []) desenharAbertura(c, cam, b)
      palco.dataset.aberturas = String((baixo ?? []).length)
      palco.dataset.fichasDeBaixo = String((baixo ?? []).reduce((n, b) => n + (b.fichas?.length ?? 0), 0))
      palco.dataset.fora = fora?.paisagem ?? ''
    }
    desenhar()
    return () => cancelAnimationFrame(quadro)
  }, [alvo, fora, baixo, larguraDoMapa, alturaDoMapa])

  useEffect(() => {
    if (retrato === undefined) setAberto(false)
  }, [retrato])

  // O canvas mora no mesmo pai do canvas do mapa, logo depois dele (o molde do `PalcoDoCanhao`): fora dali ele ficava
  // por baixo do mapa e com outro `offsetParent`, e a paisagem e as aberturas não apareciam.
  const temDesenho = fora !== undefined || (baixo ?? []).length > 0
  return (
    <>
      {temDesenho && alvo !== null && alvo.parentElement !== null ? createPortal(<canvas ref={palcoRef} className="pp-vista-predio" aria-hidden="true" />, alvo.parentElement) : null}
      {retrato !== undefined ? (
        <button type="button" className="pp-vista-predio__botao" onClick={() => setAberto(true)} aria-haspopup="dialog">
          Retrato do prédio
        </button>
      ) : null}
      {/* O retrato é modal: vai para o <body>, senão o z-index dele fica preso no invólucro do mapa e o painel dela
          cobre a figura. */}
      {aberto && retrato !== undefined ? createPortal(<RetratoAberto retrato={retrato} aoFechar={fecharRetrato} />, document.body) : null}
    </>
  )
}
