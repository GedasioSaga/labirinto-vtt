import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { createPortal } from 'react-dom'
import { ehCampoDeTexto } from '../CampoQueColaImagem'

const ZOOM_MAX = 6
/** Um toque no botão, e o duplo clique. */
const PASSO = 1.5
const ZOOM_DO_DUPLO_CLIQUE = 2.5
/** Quanto a roda aproxima por px girado. */
const RODA = 0.0015
/** Quem clicava no mapa quando a imagem abriu sozinha não a fecha sem ver. */
const CLIQUE_DE_ANTES_MS = 400

interface Vista {
  zoom: number
  x: number
  y: number
}

const INTEIRA: Vista = { zoom: 1, x: 0, y: 0 }

/** Muda o zoom sem tirar do lugar o ponto (px, py), medido do centro da tela. */
function aproximar(vista: Vista, zoom: number, px = 0, py = 0): Vista {
  const novo = Math.min(ZOOM_MAX, Math.max(1, zoom))
  if (novo === 1) return INTEIRA
  const razao = novo / vista.zoom
  return { zoom: novo, x: px - (px - vista.x) * razao, y: py - (py - vista.y) * razao }
}

export interface VisorDeImagemProps {
  grande: string
  /** Já está na tela da conversa: aparece no lugar enquanto a grande chega. */
  mini: string
  largura: number
  altura: number
  legenda: string | null
  de: string
  /** Aberto pelo teclado: aparece sem animação. */
  instantaneo: boolean
  /** Abriu sozinha (o mestre mostrou): não toma o foco de onde ela escreve, e no campo de texto só o Esc é da imagem. */
  semPedir?: boolean
  onFechar: () => void
}

/**
 * A imagem na tela toda: cabe inteira, a roda, os botões e o duplo clique aproximam, e arrastar anda nela. Fecha com Esc, com
 * o clique fora e no botão. Enquanto está aberta o teclado é dela: o Esc não fecha a gaveta do chat que ficou atrás.
 */
export function VisorDeImagem({ grande, mini, largura, altura, legenda, de, instantaneo, semPedir = false, onFechar }: VisorDeImagemProps) {
  const [vista, setVista] = useState<Vista>(INTEIRA)
  const [falhou, setFalhou] = useState(false)
  const visorRef = useRef<HTMLDivElement | null>(null)
  const palcoRef = useRef<HTMLDivElement | null>(null)
  const fecharRef = useRef<HTMLButtonElement | null>(null)
  const arrasto = useRef<{ id: number; x: number; y: number } | null>(null)
  const abriuEm = useRef(performance.now())

  const mudarZoom = useCallback((passo: number) => setVista((agora) => aproximar(agora, agora.zoom * passo)), [])

  // O foco entra no "Fechar" e, no fim, volta à miniatura que abriu. Aberta sozinha, ele fica onde estava, e só volta para lá se
  // o clique que a fechou o tirou.
  useEffect(() => {
    const antes = document.activeElement
    if (!semPedir) fecharRef.current?.focus()
    return () => {
      const perdido = document.activeElement === null || document.activeElement === document.body
      if (antes instanceof HTMLElement && (!semPedir || perdido)) antes.focus()
    }
  }, [semPedir])

  useEffect(() => {
    const aoTeclar = (event: KeyboardEvent): void => {
      // A revelação do local passa por cima da imagem, e as teclas são dela até começar a sair: um Esc fecha uma coisa só, a de cima.
      if (document.querySelector('.lb-revelacao-jogo:not([data-saindo="true"])') !== null) return
      if (semPedir && event.key !== 'Escape' && ehCampoDeTexto(event.target)) return
      event.stopPropagation()
      switch (event.key) {
        case 'Escape':
          event.preventDefault()
          return onFechar()
        case '+':
        case '=':
          return mudarZoom(PASSO)
        case '-':
          return mudarZoom(1 / PASSO)
        case '0':
          return setVista(INTEIRA)
        case 'Tab': {
          const botoes = [...(visorRef.current?.querySelectorAll('button:not(:disabled)') ?? [])].filter((botao) => botao instanceof HTMLButtonElement)
          if (botoes.length === 0) return
          event.preventDefault()
          const aqui = botoes.findIndex((botao) => botao === document.activeElement)
          botoes[(aqui + (event.shiftKey ? -1 : 1) + botoes.length) % botoes.length].focus()
        }
      }
    }
    // Na captura: antes dos atalhos do mapa e do Esc das gavetas.
    window.addEventListener('keydown', aoTeclar, true)
    return () => window.removeEventListener('keydown', aoTeclar, true)
  }, [mudarZoom, onFechar, semPedir])

  // A roda do React é passiva, e a página rolaria atrás.
  useEffect(() => {
    const palco = palcoRef.current
    if (palco === null) return
    const aoRolar = (event: WheelEvent): void => {
      event.preventDefault()
      const caixa = palco.getBoundingClientRect()
      const [px, py] = [event.clientX - caixa.left - caixa.width / 2, event.clientY - caixa.top - caixa.height / 2]
      setVista((agora) => aproximar(agora, agora.zoom * Math.exp(-event.deltaY * RODA), px, py))
    }
    palco.addEventListener('wheel', aoRolar, { passive: false })
    return () => palco.removeEventListener('wheel', aoRolar)
  }, [])

  function pegar(event: PointerEvent<HTMLImageElement>): void {
    if (vista.zoom === 1 || arrasto.current !== null || event.button !== 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    arrasto.current = { id: event.pointerId, x: event.clientX, y: event.clientY }
  }

  function arrastar(event: PointerEvent<HTMLImageElement>): void {
    const antes = arrasto.current
    if (antes === null || antes.id !== event.pointerId) return
    arrasto.current = { id: event.pointerId, x: event.clientX, y: event.clientY }
    setVista((agora) => ({ ...agora, x: agora.x + event.clientX - antes.x, y: agora.y + event.clientY - antes.y }))
  }

  const medidas = {
    '--ic-largura': `${largura}px`,
    '--ic-razao': String(largura / altura),
    aspectRatio: `${largura} / ${altura}`,
    backgroundImage: `url("${mini}")`,
    transform: `translate(${vista.x}px, ${vista.y}px) scale(${vista.zoom})`,
  } as CSSProperties // as: o tipo do React não conhece propriedades `--*`

  return createPortal(
    <div ref={visorRef} className={instantaneo ? 'ic-visor ic-visor--ja' : 'ic-visor'} role="dialog" aria-modal="true" aria-label={`Imagem de ${de}`}>
      <div
        ref={palcoRef}
        className="ic-visor__palco"
        onClick={(event) => {
          if (event.target !== event.currentTarget || (semPedir && performance.now() - abriuEm.current < CLIQUE_DE_ANTES_MS)) return
          onFechar()
        }}
      >
        {falhou ? (
          <p className="ic-visor__falhou">Esta imagem não está mais guardada.</p>
        ) : (
          <img
            className={vista.zoom > 1 ? 'ic-visor__foto ic-visor__foto--perto' : 'ic-visor__foto'}
            src={grande}
            alt={legenda ?? `Imagem de ${de}`}
            style={medidas}
            draggable={false}
            onError={() => setFalhou(true)}
            onPointerDown={pegar}
            onPointerMove={arrastar}
            onPointerUp={() => {
              arrasto.current = null
            }}
            onPointerCancel={() => {
              arrasto.current = null
            }}
            onDoubleClick={(event) => {
              const caixa = palcoRef.current?.getBoundingClientRect()
              if (caixa === undefined) return
              const [px, py] = [event.clientX - caixa.left - caixa.width / 2, event.clientY - caixa.top - caixa.height / 2]
              setVista((agora) => (agora.zoom > 1 ? INTEIRA : aproximar(agora, ZOOM_DO_DUPLO_CLIQUE, px, py)))
            }}
          />
        )}
      </div>
      <div className="ic-visor__pe">
        <p className="ic-visor__legenda">
          <strong>{de}</strong>
          {legenda !== null && ` ${legenda}`}
        </p>
        <div className="ic-visor__botoes">
          <button type="button" className="ic-visor__botao" aria-label="Afastar" disabled={vista.zoom === 1} onClick={() => mudarZoom(1 / PASSO)}>
            −
          </button>
          <button type="button" className="ic-visor__botao" aria-label="Aproximar" disabled={vista.zoom === ZOOM_MAX} onClick={() => mudarZoom(PASSO)}>
            +
          </button>
          <button ref={fecharRef} type="button" className="ic-visor__botao ic-visor__botao--fechar" onClick={onFechar}>
            Fechar
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
