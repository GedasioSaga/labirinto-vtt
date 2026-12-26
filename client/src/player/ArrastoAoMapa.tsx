import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { casaDoPontoDoMapa, type CasaDoMapa } from '../lib/soltarNaCasa'
import { ImagemOuGlifo } from './DesenhoDoItem'
import type { InventorySlot } from './inventario'
import { MAPA_DA_JOGADORA } from './vista/seletorDoMapa'

/**
 * ARRASTAR O ITEM AO MAPA (inventário no painel, pedido do dono de 04/12/2026, print da Barra de Ouro
 * arrastada): pegar o quadrado da grade e soltar no mapa larga o item naquela casa. Durante o arrasto
 * a cópia do item segue o dedo ou o mouse quadro a quadro e as casas onde dá para soltar (a da ficha e
 * as 8 vizinhas, `casasParaSoltar`) acendem por cima do mapa; a casa sob o ponteiro destaca antes de
 * soltar. Soltar longe (ou numa casa com parede no caminho) devolve a cópia ao quadrado com uma volta
 * curta e o aviso; soltar fora do mapa (de volta no painel) só desiste; Esc também desiste.
 *
 * O mapa é o canvas da tela do jogador: a câmera que ele publica (`data-camera`: x, y e escala em px de
 * tela, PlayerView.tsx) converte o ponto da tela na casa e a casa no quadro aceso. Mouse, caneta e
 * toque pelo mesmo caminho (Pointer Events); o quadrado tem `touch-action: none`, senão o dedo rolava
 * o painel em vez de arrastar.
 */

/** Quanto o ponteiro anda antes de o toque virar arrasto: menos que isso é um toque (escolher o item). */
const LIMIAR_DO_MOUSE_PX = 6
const LIMIAR_DO_DEDO_PX = 10
/** A volta ao quadrado e o pouso na casa: curtos, com a curva forte de saída da casa (`--lb-gr-ease-out`). */
const VOLTA_MS = 220
const POUSO_MS = 160
const SUMICO_MS = 120
const CURVA = 'cubic-bezier(0.23, 1, 0.32, 1)'
/** A cópia é um pouco maior que o quadrado: levantou da grade. */
const ESCALA_DA_COPIA = 1.06

/** O lugar das casas do mapa na tela, lido da câmera que o canvas publica. */
interface CameraNaTela {
  canvas: HTMLCanvasElement
  esquerda: number
  topo: number
  largura: number
  altura: number
  x: number
  y: number
  escala: number
}

function cameraNaTela(): CameraNaTela | null {
  const canvas = document.querySelector<HTMLCanvasElement>(MAPA_DA_JOGADORA)
  const partes = canvas?.dataset.camera?.split(' ').map(Number)
  if (canvas === null || canvas === undefined || partes === undefined || partes.length < 3 || partes.some((n) => !Number.isFinite(n))) return null
  const [x, y, escala] = partes as [number, number, number]
  if (escala <= 0) return null
  const caixa = canvas.getBoundingClientRect()
  return { canvas, esquerda: caixa.left, topo: caixa.top, largura: caixa.width, altura: caixa.height, x, y, escala }
}

/** A casa sob o ponto da tela, ou `null` quando o ponto não está no mapa (está no painel, na barra, fora da janela). */
function casaSobOPonto(camera: CameraNaTela, clientX: number, clientY: number, grid: number): CasaDoMapa | null {
  const topo = typeof document.elementFromPoint === 'function' ? document.elementFromPoint(clientX, clientY) : null
  if (topo !== camera.canvas) return null
  return casaDoPontoDoMapa({ x: (clientX - camera.esquerda - camera.x) / camera.escala, y: (clientY - camera.topo - camera.y) / camera.escala }, grid)
}

const mesmaCasa = (a: CasaDoMapa | null, b: CasaDoMapa | null): boolean => a !== null && b !== null && a.col === b.col && a.row === b.row

/** Onde dá para soltar o item deste quadrado: as casas e o lado da casa do mapa. `null` = não dá para arrastar agora. */
export interface CasasDoSoltar {
  casas: CasaDoMapa[]
  grid: number
}

interface Arrasto {
  quadrado: InventorySlot
  origem: DOMRect
  casas: CasaDoMapa[]
  grid: number
  camera: CameraNaTela
  /** O lado da cópia, em px: o do quadrado. */
  lado: number
}

interface OpcoesDoArrasto {
  /** As casas onde o item deste quadrado pode cair; `null` = sem mapa ou sem a ficha dona na cena. */
  casasDe: (quadrado: InventorySlot) => CasasDoSoltar | null
  /** Soltou numa casa acesa. */
  onSoltar: (quadrado: InventorySlot, casa: CasaDoMapa) => void
  /** Soltou no mapa, mas longe ou atrás de parede: a cópia volta e a tela diz por quê. */
  onLonge: (quadrado: InventorySlot) => void
}

export interface ArrastoAoMapa {
  /** No `pointerdown` do quadrado. */
  comecar: (event: ReactPointerEvent<HTMLElement>, quadrado: InventorySlot) => void
  /** O clique que chega depois de um arrasto não escolhe o item: o gesto foi arrastar. */
  engolirClique: () => boolean
  /** A chave do quadrado que está sendo arrastado (fica apagado na grade). */
  arrastando: string | null
  /** A cópia que segue o ponteiro e as casas acesas, por cima de tudo. */
  camada: ReactNode
}

function reduzMovimento(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function useArrastoAoMapa({ casasDe, onSoltar, onLonge }: OpcoesDoArrasto): ArrastoAoMapa {
  const [arrasto, setArrasto] = useState<Arrasto | null>(null)
  const [alvo, setAlvo] = useState<CasaDoMapa | null>(null)
  const copiaRef = useRef<HTMLDivElement | null>(null)
  const ultimoPonto = useRef({ x: 0, y: 0 })
  const engoliu = useRef(false)
  const limpar = useRef<(() => void) | null>(null)
  const opcoes = useRef({ casasDe, onSoltar, onLonge })
  opcoes.current = { casasDe, onSoltar, onLonge }

  // Desmontou no meio do gesto (o painel fechou, o jogador saiu): nenhum ouvinte fica na janela.
  useEffect(() => () => limpar.current?.(), [])

  /** A cópia vai ao ponto, centrada no ponteiro. Direto no elemento: seguir o dedo não pede renderização. */
  function moverCopia(x: number, y: number, lado: number) {
    const copia = copiaRef.current
    if (copia !== null) copia.style.transform = `translate3d(${x - lado / 2}px, ${y - lado / 2}px, 0) scale(${ESCALA_DA_COPIA})`
  }

  /** A cópia some (pousou ou voltou): a animação curta e só então o arrasto sai da tela. */
  function terminar(quadros: Keyframe[] | null, duracao: number) {
    const copia = copiaRef.current
    if (copia === null || quadros === null || typeof copia.animate !== 'function') {
      setArrasto(null)
      setAlvo(null)
      return
    }
    const animacao = copia.animate(quadros, { duration: duracao, easing: CURVA, fill: 'forwards' })
    animacao.onfinish = () => {
      setArrasto(null)
      setAlvo(null)
    }
  }

  function voltar(atual: Arrasto) {
    const { x, y } = ultimoPonto.current
    const de = `translate3d(${x - atual.lado / 2}px, ${y - atual.lado / 2}px, 0) scale(${ESCALA_DA_COPIA})`
    if (reduzMovimento()) {
      terminar([{ opacity: 1 }, { opacity: 0 }], SUMICO_MS)
      return
    }
    terminar([{ transform: de }, { transform: `translate3d(${atual.origem.left}px, ${atual.origem.top}px, 0) scale(1)` }], VOLTA_MS)
  }

  function pousar(atual: Arrasto, casa: CasaDoMapa) {
    const { camera, grid, lado } = atual
    const meio = { x: camera.esquerda + camera.x + (casa.col + 0.5) * grid * camera.escala, y: camera.topo + camera.y + (casa.row + 0.5) * grid * camera.escala }
    const { x, y } = ultimoPonto.current
    if (reduzMovimento()) {
      terminar([{ opacity: 1 }, { opacity: 0 }], SUMICO_MS)
      return
    }
    terminar(
      [
        { transform: `translate3d(${x - lado / 2}px, ${y - lado / 2}px, 0) scale(${ESCALA_DA_COPIA})`, opacity: 1 },
        { transform: `translate3d(${meio.x - lado / 2}px, ${meio.y - lado / 2}px, 0) scale(0.7)`, opacity: 0 },
      ],
      POUSO_MS,
    )
  }

  function comecar(event: ReactPointerEvent<HTMLElement>, quadrado: InventorySlot) {
    // Só o botão principal, e um gesto por vez: o segundo dedo no meio do arrasto não troca o item de mão.
    if (event.button !== 0 || arrasto !== null || limpar.current !== null) return
    const botao = event.currentTarget
    const pointerId = event.pointerId
    const inicio = { x: event.clientX, y: event.clientY }
    const limiar = event.pointerType === 'touch' ? LIMIAR_DO_DEDO_PX : LIMIAR_DO_MOUSE_PX
    let atual: Arrasto | null = null
    let casaAlvo: CasaDoMapa | null = null

    const mover = (e: PointerEvent) => {
      if (e.pointerId !== pointerId) return
      ultimoPonto.current = { x: e.clientX, y: e.clientY }
      if (atual === null) {
        if (Math.hypot(e.clientX - inicio.x, e.clientY - inicio.y) < limiar) return
        const onde = opcoes.current.casasDe(quadrado)
        const camera = cameraNaTela()
        if (onde === null || camera === null) {
          parar()
          return
        }
        const origem = botao.getBoundingClientRect()
        atual = { quadrado, origem, casas: onde.casas, grid: onde.grid, camera, lado: origem.width }
        engoliu.current = true
        document.documentElement.classList.add('pp-arrastando')
        setArrasto(atual)
      }
      e.preventDefault()
      moverCopia(e.clientX, e.clientY, atual.lado)
      const casa = casaSobOPonto(atual.camera, e.clientX, e.clientY, atual.grid)
      const valida = casa !== null && atual.casas.some((c) => mesmaCasa(c, casa)) ? casa : null
      if (!mesmaCasa(valida, casaAlvo) && (valida !== null || casaAlvo !== null)) {
        casaAlvo = valida
        setAlvo(valida)
      }
    }

    const soltar = (e: PointerEvent) => {
      if (e.pointerId !== pointerId) return
      const feito = atual
      parar()
      if (feito === null) return
      const casa = casaSobOPonto(feito.camera, e.clientX, e.clientY, feito.grid)
      if (casa === null) {
        voltar(feito)
        return
      }
      if (feito.casas.some((c) => mesmaCasa(c, casa))) {
        pousar(feito, casa)
        opcoes.current.onSoltar(feito.quadrado, casa)
        return
      }
      voltar(feito)
      opcoes.current.onLonge(feito.quadrado)
    }

    const desistir = (e: PointerEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent && e.key !== 'Escape') return
      if (e instanceof PointerEvent && e.pointerId !== pointerId) return
      const feito = atual
      parar()
      if (feito === null) return
      if (e instanceof KeyboardEvent) e.stopPropagation()
      voltar(feito)
    }

    function parar() {
      // O clique que o navegador manda logo depois do soltar (no mesmo quadrado) é engolido; depois dele, o próximo vale.
      window.setTimeout(() => {
        engoliu.current = false
      }, 0)
      window.removeEventListener('pointermove', mover)
      window.removeEventListener('pointerup', soltar)
      window.removeEventListener('pointercancel', desistir)
      window.removeEventListener('keydown', desistir, true)
      document.documentElement.classList.remove('pp-arrastando')
      limpar.current = null
    }

    window.addEventListener('pointermove', mover, { passive: false })
    window.addEventListener('pointerup', soltar)
    window.addEventListener('pointercancel', desistir)
    window.addEventListener('keydown', desistir, true)
    limpar.current = parar
  }

  // A cópia nasce em cima do quadrado de onde saiu e vai ao ponteiro no mesmo quadro.
  useEffect(() => {
    if (arrasto === null) return
    const { x, y } = ultimoPonto.current
    moverCopia(x, y, arrasto.lado)
  }, [arrasto])

  const camada =
    arrasto === null
      ? null
      : createPortal(
          <>
            <div
              className="pp-soltar"
              aria-hidden="true"
              style={{ left: arrasto.camera.esquerda, top: arrasto.camera.topo, width: arrasto.camera.largura, height: arrasto.camera.altura }}
            >
              {arrasto.casas.map((casa) => {
                const lado = arrasto.grid * arrasto.camera.escala
                return (
                  <div
                    key={`${casa.col}:${casa.row}`}
                    className="pp-soltar__casa"
                    data-alvo={mesmaCasa(casa, alvo) ? '' : undefined}
                    style={{ left: arrasto.camera.x + casa.col * lado, top: arrasto.camera.y + casa.row * lado, width: lado, height: lado }}
                  />
                )
              })}
            </div>
            <div ref={copiaRef} className="pp-arrasto" aria-hidden="true" style={{ width: arrasto.lado, height: arrasto.lado }}>
              <ImagemOuGlifo slot={arrasto.quadrado} className="pp-arrasto__desenho" />
            </div>
          </>,
          document.body,
        )

  return {
    comecar,
    engolirClique: () => {
      if (!engoliu.current) return false
      engoliu.current = false
      return true
    },
    arrastando: arrasto === null ? null : (arrasto.quadrado.itemIds[0] ?? arrasto.quadrado.key),
    camada,
  }
}
