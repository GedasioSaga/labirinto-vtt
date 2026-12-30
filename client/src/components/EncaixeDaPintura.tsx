import { useEffect, useId, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react'
import { createPortal } from 'react-dom'
import { escolherImagemDoItem } from '../lib/imagemDoItem'
import {
  ZOOM_MAXIMO_DA_IMAGEM,
  janelaDaImagem,
  normalizarImagemDaPintura,
  ondeVaiAImagem,
  prenderFocoDaImagem,
  temMedalhao,
  type ImagemDaPintura,
} from '../lib/mobilia/pintura'
import type { Prop } from '../types/map'
import { useImagemDaMesa } from './ImagemDaMesa'
import { CloseIcon } from './icons'
import { useMapStore } from '../stores/mapStore'

export interface EncaixeDaPinturaProps {
  prop: Prop
  aoEncaixar: (imagem: ImagemDaPintura) => void
  aoFechar: () => void
}

/** O canvas do encaixe, em px de desenho (o CSS encolhe na tela estreita). */
const LARGURA = 420
const ALTURA = 300
/** A janela ocupa no máximo isto do canvas, para sobrar a imagem em volta. */
const FRACAO_DA_JANELA_L = 0.62
const FRACAO_DA_JANELA_A = 0.8
/** As setas andam isto do enquadramento (com Shift, o maior). */
const PASSO_DA_SETA = 0.02
const PASSO_DA_SETA_GRANDE = 0.1
const PASSO_DO_ZOOM = 1.1
/** A roda do mouse: quanto cada unidade de `deltaY` aproxima. */
const ZOOM_DA_RODA = 0.0015
/** O escurecido em volta da janela e o fio dela (o latão do app). */
const VEU = 'rgba(0, 0, 0, 0.58)'
const FIO_DA_JANELA = '#d4b26e'
const FUNDO = '#151412'

const FOCAVEL = 'button:not([disabled]), input:not([disabled]), canvas[tabindex]'

function focaveisEm(raiz: HTMLElement | null): HTMLElement[] {
  return raiz ? Array.from(raiz.querySelectorAll<HTMLElement>(FOCAVEL)) : []
}

function limitarZoom(zoom: number): number {
  return Math.min(ZOOM_MAXIMO_DA_IMAGEM, Math.max(1, zoom))
}

interface Janela {
  readonly x: number
  readonly y: number
  readonly w: number
  readonly h: number
}

/** A janela da imagem (a da moldura escolhida, ou o miolo do pano), no meio do canvas, na proporção da pegada de agora. */
function janelaNoCanvas(prop: Prop, grade: number): Janela {
  const pegada: [number, number] = [prop.width / grade, prop.height / grade]
  const janela = janelaDaImagem(prop.mobilia, prop.mobiliaForma, pegada)
  const proporcao = ((janela.x1 - janela.x0) * pegada[0]) / Math.max(1e-6, (janela.y1 - janela.y0) * pegada[1])
  const w = Math.min(LARGURA * FRACAO_DA_JANELA_L, ALTURA * FRACAO_DA_JANELA_A * proporcao)
  const h = w / proporcao
  return { x: (LARGURA - w) / 2, y: (ALTURA - h) / 2, w, h }
}

/**
 * O ENCAIXE DA IMAGEM DO MESTRE na pintura de parede, na bandeira e no tapete (a proposta da seção 5 da folha, `docs/design/pintura-objeto/`):
 * escolher a imagem (o caminho do item do acervo: o diálogo do computador, reduzida e gravada na mídia da mesa,
 * que devolve `midia:<id>`), arrastar para escolher a parte que aparece e aproximar (roda, barra, + e −). Setas
 * movem, Enter encaixa, Esc desfaz. Só o ponto do meio e a aproximação ficam guardados: trocar a moldura ou o
 * tamanho depois mantém o enquadramento.
 */
export function EncaixeDaPintura({ prop, aoEncaixar, aoFechar }: EncaixeDaPinturaProps) {
  const tituloId = useId()
  const dicaId = useId()
  const avisoId = useId()
  const zoomId = useId()
  const caixaRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const apertouNoFundo = useRef(false)
  const arrasto = useRef<{ id: number; x: number; y: number } | null>(null)
  const resolver = useImagemDaMesa()
  const grade = useMapStore((state) => state.map.grid)
  const inicial = normalizarImagemDaPintura(prop.mobilia, prop.mobiliaImagem)
  const [midia, setMidia] = useState<string | null>(inicial?.midia ?? null)
  const [foco, setFoco] = useState({ fx: inicial?.fx ?? 0.5, fy: inicial?.fy ?? 0.5 })
  const [zoom, setZoom] = useState(inicial?.zoom ?? 1)
  const [imagem, setImagem] = useState<HTMLImageElement | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const J = janelaNoCanvas(prop, grade)
  /** No dirigível a janela é um disco: o recorte escolhido aqui vale em todos os lugares dele. */
  const redonda = temMedalhao(prop.mobilia)

  // A imagem escolhida, pela URL da mesa (a ponte do mestre); a que falha deixa o aviso.
  useEffect(() => {
    setImagem(null)
    if (midia === null) return
    const url = resolver(midia)
    if (url === null) {
      setAviso('Não deu para abrir essa imagem. Escolha outra.')
      return
    }
    let vale = true
    const img = new Image()
    img.onload = () => {
      if (vale) setImagem(img)
    }
    img.onerror = () => {
      if (vale) setAviso('Não deu para abrir essa imagem. Escolha outra.')
    }
    img.src = url
    return () => {
      vale = false
    }
  }, [midia, resolver])

  useEffect(() => {
    ;(focaveisEm(caixaRef.current)[0] ?? caixaRef.current)?.focus()
  }, [])

  const iw = imagem?.naturalWidth ?? 0
  const ih = imagem?.naturalHeight ?? 0
  // O foco preso para a janela nunca ficar vazia (o mesmo limite do desenho no mapa).
  const preso = iw > 0 && ih > 0 ? prenderFocoDaImagem(iw, ih, J.w, J.h, foco.fx, foco.fy, zoom) : foco

  useEffect(() => {
    const g = canvasRef.current?.getContext('2d')
    if (g === null || g === undefined) return
    const contornar = () => (redonda ? g.ellipse(J.x + J.w / 2, J.y + J.h / 2, J.w / 2, J.h / 2, 0, 0, 2 * Math.PI) : g.rect(J.x, J.y, J.w, J.h))
    g.clearRect(0, 0, LARGURA, ALTURA)
    g.fillStyle = FUNDO
    g.fillRect(0, 0, LARGURA, ALTURA)
    if (imagem !== null && iw > 0 && ih > 0) {
      const esc = Math.max(J.w / iw, J.h / ih) * zoom
      const dw = iw * esc
      const dh = ih * esc
      const dx = J.x + J.w / 2 - preso.fx * dw
      const dy = J.y + J.h / 2 - preso.fy * dh
      g.imageSmoothingQuality = 'high'
      g.drawImage(imagem, dx, dy, dw, dh)
      g.fillStyle = VEU
      g.beginPath()
      g.rect(0, 0, LARGURA, ALTURA)
      if (redonda) g.moveTo(J.x + J.w, J.y + J.h / 2)
      contornar()
      g.fill('evenodd')
    }
    g.strokeStyle = FIO_DA_JANELA
    g.lineWidth = 1.5
    g.beginPath()
    contornar()
    g.stroke()
  }, [imagem, iw, ih, preso.fx, preso.fy, zoom, redonda, J.x, J.y, J.w, J.h])

  // A roda aproxima sem rolar o painel: o ouvinte nativo não é passivo (o do React é).
  useEffect(() => {
    const canvas = canvasRef.current
    if (canvas === null) return
    const naRoda = (event: WheelEvent) => {
      event.preventDefault()
      setZoom((z) => limitarZoom(z * Math.exp(-event.deltaY * ZOOM_DA_RODA)))
    }
    canvas.addEventListener('wheel', naRoda, { passive: false })
    return () => canvas.removeEventListener('wheel', naRoda)
  }, [])

  async function escolher() {
    setAviso(null)
    setOcupado(true)
    try {
      const ref = await escolherImagemDoItem()
      if (ref === null) return
      setMidia(ref)
      setFoco({ fx: 0.5, fy: 0.5 })
      setZoom(1)
    } catch (erro) {
      setAviso(erro instanceof Error ? `Não deu para usar essa imagem: ${erro.message}.` : 'Não deu para usar essa imagem.')
    } finally {
      setOcupado(false)
    }
  }

  function mover(dfx: number, dfy: number) {
    setFoco({ fx: preso.fx + dfx, fy: preso.fy + dfy })
  }

  function encaixar() {
    if (midia === null) {
      setAviso('Escolha uma imagem primeiro.')
      return
    }
    aoEncaixar({ midia, fx: preso.fx, fy: preso.fy, zoom })
  }

  function noAperto(event: PointerEvent<HTMLCanvasElement>) {
    if (imagem === null || arrasto.current !== null) return
    event.currentTarget.setPointerCapture(event.pointerId)
    arrasto.current = { id: event.pointerId, x: event.clientX, y: event.clientY }
    event.currentTarget.dataset.arrastando = 'true'
  }

  function noMovimento(event: PointerEvent<HTMLCanvasElement>) {
    const a = arrasto.current
    if (a === null || a.id !== event.pointerId || iw === 0 || ih === 0) return
    // Px da tela para px do canvas (o CSS pode ter encolhido) e daí para fração da imagem desenhada.
    const caixa = event.currentTarget.getBoundingClientRect()
    const k = LARGURA / Math.max(1, caixa.width)
    const esc = Math.max(J.w / iw, J.h / ih) * zoom
    mover((-(event.clientX - a.x) * k) / (iw * esc), (-(event.clientY - a.y) * k) / (ih * esc))
    arrasto.current = { id: a.id, x: event.clientX, y: event.clientY }
  }

  function noSoltar(event: PointerEvent<HTMLCanvasElement>) {
    if (arrasto.current?.id !== event.pointerId) return
    arrasto.current = null
    delete event.currentTarget.dataset.arrastando
  }

  function teclaNoCanvas(event: KeyboardEvent<HTMLCanvasElement>) {
    const passo = event.shiftKey ? PASSO_DA_SETA_GRANDE : PASSO_DA_SETA
    const acoes: Readonly<Record<string, () => void>> = {
      ArrowLeft: () => mover(-passo, 0),
      ArrowRight: () => mover(passo, 0),
      ArrowUp: () => mover(0, -passo),
      ArrowDown: () => mover(0, passo),
      '+': () => setZoom((z) => limitarZoom(z * PASSO_DO_ZOOM)),
      '=': () => setZoom((z) => limitarZoom(z * PASSO_DO_ZOOM)),
      '-': () => setZoom((z) => limitarZoom(z / PASSO_DO_ZOOM)),
    }
    const acao = acoes[event.key]
    if (acao === undefined) return
    event.preventDefault()
    acao()
  }

  function teclaNaJanela(event: KeyboardEvent<HTMLDivElement>) {
    // Janela modal: nenhuma tecla daqui vale como atalho do editor (Esc lá troca a ferramenta).
    event.stopPropagation()
    if (event.key === 'Escape') {
      event.preventDefault()
      aoFechar()
      return
    }
    if (event.key === 'Enter' && event.target instanceof HTMLCanvasElement) {
      event.preventDefault()
      encaixar()
      return
    }
    if (event.key !== 'Tab') return
    const itens = focaveisEm(caixaRef.current)
    if (itens.length === 0) return
    const primeiro = itens[0]
    const ultimo = itens[itens.length - 1]
    if (event.shiftKey && document.activeElement === primeiro) {
      event.preventDefault()
      ultimo.focus()
    } else if (!event.shiftKey && document.activeElement === ultimo) {
      event.preventDefault()
      primeiro.focus()
    }
  }

  function noFundoApertado(event: MouseEvent<HTMLDivElement>) {
    apertouNoFundo.current = event.target === event.currentTarget
  }

  function noFundoClicado(event: MouseEvent<HTMLDivElement>) {
    if (apertouNoFundo.current && event.target === event.currentTarget) aoFechar()
    apertouNoFundo.current = false
  }

  return createPortal(
    <div className="lb-dialog-backdrop" onMouseDown={noFundoApertado} onClick={noFundoClicado}>
      <div
        ref={caixaRef}
        className="lb-panel lb-dialog lb-encaixe"
        role="dialog"
        aria-modal="true"
        aria-labelledby={tituloId}
        aria-describedby={dicaId}
        tabIndex={-1}
        onKeyDown={teclaNaJanela}
      >
        <header className="lb-dialog__head">
          <h2 id={tituloId} className="lb-dialog__title">
            Imagem sua {ondeVaiAImagem(prop.mobilia)}
          </h2>
          <button type="button" className="lb-iconbtn lb-iconbtn--sm" aria-label="Fechar" onClick={aoFechar}>
            <CloseIcon size={16} />
          </button>
        </header>
        <div className="lb-dialog__body lb-encaixe__corpo">
          <p id={dicaId} className="lb-field__hint">
            Arraste para escolher a parte que aparece · roda do mouse aproxima · setas e + / − no teclado · Enter encaixa · Esc desfaz
          </p>
          <canvas
            ref={canvasRef}
            width={LARGURA}
            height={ALTURA}
            className="lb-encaixe__recorte"
            tabIndex={0}
            role="img"
            aria-label={imagem === null ? 'Nenhuma imagem escolhida' : `A parte da imagem que aparece ${ondeVaiAImagem(prop.mobilia)}`}
            aria-disabled={imagem === null}
            onPointerDown={noAperto}
            onPointerMove={noMovimento}
            onPointerUp={noSoltar}
            onPointerCancel={noSoltar}
            onKeyDown={teclaNoCanvas}
          />
          <div className="lb-encaixe__linha">
            <button type="button" className="lb-btn" disabled={ocupado} onClick={() => void escolher()}>
              {ocupado ? 'Abrindo…' : midia === null ? 'Escolher imagem…' : 'Trocar imagem…'}
            </button>
            <button
              type="button"
              className="lb-btn lb-btn--ghost"
              disabled={imagem === null}
              onClick={() => {
                setFoco({ fx: 0.5, fy: 0.5 })
                setZoom(1)
              }}
            >
              Centralizar
            </button>
          </div>
          <label className="lb-encaixe__zoom" htmlFor={zoomId}>
            <span className="lb-label">Aproximar</span>
            <input
              id={zoomId}
              type="range"
              min={1}
              max={ZOOM_MAXIMO_DA_IMAGEM}
              step={0.01}
              value={zoom}
              disabled={imagem === null}
              onChange={(event) => setZoom(limitarZoom(Number(event.target.value)))}
            />
          </label>
          <p id={avisoId} className="lb-encaixe__aviso" role="status">
            {aviso ?? ''}
          </p>
        </div>
        <div className="lb-encaixe__acoes">
          <button type="button" className="lb-btn lb-btn--ghost" onClick={aoFechar}>
            Cancelar
          </button>
          <button type="button" className="lb-btn lb-btn--primary" disabled={midia === null} aria-describedby={aviso !== null ? avisoId : undefined} onClick={encaixar}>
            Encaixar
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
