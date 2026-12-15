import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { rondaComPonto, rondaComPontoMovido, rondaSemPonto, rondaVale, pontoPerto } from '../../regras/vida/ronda'
import { useMapStore } from '../../stores/mapStore'
import { useToastStore } from '../../stores/toastStore'
import type { PontoDoDia } from '../../types/mapa/diaDaFicha'
import { DESENHAR_A_RONDA, DICA_DO_LAPIS, pontosNoLapis, RONDA_CURTA, rondaDesenhada, TERMINAR_A_RONDA } from './rotulosDosJeitos'
import { elementoDoMapa } from './soltarJeito'

/** O ponto da ronda pega o clique a até isto, em px de tela. */
const RAIO_DO_PONTO_PX = 12

export interface LapisDaRondaProps {
  tokenId: string
  /** A ronda de hoje (px de mundo) e se o mestre a desenhou: a do palpite é trocada pelo primeiro clique. */
  pontos: readonly PontoDoDia[]
  desenhada: boolean
  /** A cor do jeito: a linha da ronda no mapa. */
  cor: string
}

interface Sessao {
  pontos: PontoDoDia[]
  /** O primeiro clique ainda troca a ronda do palpite por uma nova. */
  novaNoClique: boolean
  mexeu: boolean
}

const iguais = (a: readonly PontoDoDia[], b: readonly PontoDoDia[]) => a.length === b.length && a.every((p, i) => p.x === b[i].x && p.y === b[i].y)

/**
 * O LÁPIS DA RONDA (R2.4 da rotina de NPC), no cartão "O dia dele": aceso, o clique no mapa põe um ponto da ronda (no meio
 * da linha, se cair nela), arrastar um ponto o move, o botão direito ou Delete o apaga. Enter, o botão de novo ou
 * clicar fora do mapa terminam e gravam a ronda num passo só do Ctrl+Z; Esc desiste. A regra é `regras/vida/ronda.ts`.
 *
 * O desenho é um SVG por cima do mapa (só do mestre: nada vai ao jogador). Os cliques no mapa são pegos na captura,
 * no elemento do mapa, e não chegam ao editor (nem seleção nem arrasto de ficha); a roda do mouse segue com o zoom.
 */
export function LapisDaRonda({ tokenId, pontos, desenhada, cor }: LapisDaRondaProps) {
  const dicaId = useId()
  const [sessao, setSessao] = useState<Sessao | null>(null)
  const sessaoRef = useRef<Sessao | null>(null)
  const controlesRef = useRef<HTMLDivElement | null>(null)
  const camera = useMapStore((state) => state.camera)
  const grid = useMapStore((state) => state.map.grid)

  const mudar = (nova: Sessao | null) => {
    sessaoRef.current = nova
    setSessao(nova)
  }

  const terminar = () => {
    const atual = sessaoRef.current
    if (atual === null) return
    mudar(null)
    if (!atual.mexeu || iguais(atual.pontos, pontos)) return
    if (!rondaVale(atual.pontos)) {
      useToastStore.getState().push('info', RONDA_CURTA)
      return
    }
    useMapStore.getState().redesenharRonda(tokenId, atual.pontos)
    useToastStore.getState().push('info', rondaDesenhada(atual.pontos.length))
  }
  const terminarRef = useRef(terminar)
  terminarRef.current = terminar

  const ativo = sessao !== null
  useEffect(() => {
    if (!ativo) return
    const mapa = elementoDoMapa()
    if (mapa === null) return
    let arrastando = -1
    const noMundo = (e: PointerEvent | MouseEvent): PontoDoDia => {
      const caixa = mapa.getBoundingClientRect()
      const cam = useMapStore.getState().camera
      return { x: (e.clientX - caixa.left - cam.x) / cam.scale, y: (e.clientY - caixa.top - cam.y) / cam.scale }
    }
    const raio = () => RAIO_DO_PONTO_PX / useMapStore.getState().camera.scale
    const gravar = (pontosNovos: PontoDoDia[], novaNoClique = false) => {
      const atual = sessaoRef.current
      if (atual !== null) mudar({ pontos: pontosNovos, novaNoClique, mexeu: true })
    }
    const apertar = (e: PointerEvent) => {
      const atual = sessaoRef.current
      if (atual === null || !e.isPrimary) return
      // O mapa é do lápis: o editor não seleciona nem arrasta nada enquanto ele está aceso.
      e.preventDefault()
      e.stopPropagation()
      const p = noMundo(e)
      const i = pontoPerto(atual.pontos, p, raio())
      if (e.button === 2) {
        if (i >= 0) gravar(rondaSemPonto(atual.pontos, i))
        return
      }
      if (e.button !== 0) return
      if (i >= 0 && !atual.novaNoClique) {
        arrastando = i
        return
      }
      if (atual.novaNoClique) {
        gravar([{ x: p.x, y: p.y }])
        return
      }
      gravar(rondaComPonto(atual.pontos, p, grid).pontos)
    }
    const mover = (e: PointerEvent) => {
      const atual = sessaoRef.current
      if (arrastando < 0 || atual === null) return
      gravar(rondaComPontoMovido(atual.pontos, arrastando, noMundo(e)))
    }
    const largar = () => {
      arrastando = -1
    }
    const semMenu = (e: MouseEvent) => {
      e.preventDefault()
      e.stopPropagation()
    }
    // Um ouvinte só, na JANELA em captura: antes do React (o clique no mapa reabriria a Ficha e fecharia o cartão) e do Pixi.
    // No mapa, é o lápis; fora dele (outro botão do cartão, outra página), termina e grava; os controles do lápis cuidam de si.
    const apertarNaJanela = (e: PointerEvent) => {
      const alvo = e.target
      if (!(alvo instanceof Node)) return
      if (mapa.contains(alvo)) apertar(e)
      else if (controlesRef.current?.contains(alvo) !== true) terminarRef.current()
    }
    const teclar = (e: KeyboardEvent) => {
      const alvo = e.target
      if (alvo instanceof HTMLElement && (alvo.isContentEditable || alvo.tagName === 'INPUT' || alvo.tagName === 'TEXTAREA')) return
      if (e.key === 'Enter') {
        e.preventDefault()
        e.stopPropagation()
        terminarRef.current()
      } else if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        mudar(null)
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && (sessaoRef.current?.pontos.length ?? 0) > 0) {
        e.preventDefault()
        e.stopPropagation()
        const atual = sessaoRef.current
        if (atual !== null) gravar(atual.pontos.slice(0, -1))
      }
    }
    mapa.addEventListener('contextmenu', semMenu, true)
    window.addEventListener('pointermove', mover)
    window.addEventListener('pointerup', largar)
    window.addEventListener('pointerdown', apertarNaJanela, true)
    window.addEventListener('keydown', teclar, true)
    return () => {
      mapa.removeEventListener('contextmenu', semMenu, true)
      window.removeEventListener('pointermove', mover)
      window.removeEventListener('pointerup', largar)
      window.removeEventListener('pointerdown', apertarNaJanela, true)
      window.removeEventListener('keydown', teclar, true)
    }
  }, [ativo, grid])

  // A ficha saiu da tela (outra escolhida, cartão fechado): o lápis termina e grava o que já tinha.
  useEffect(() => () => terminarRef.current(), [])

  const alternar = () => {
    if (sessaoRef.current !== null) terminar()
    else mudar({ pontos: [...pontos], novaNoClique: !desenhada, mexeu: false })
  }

  const mapa = sessao === null ? null : elementoDoMapa()
  const naTela = (p: PontoDoDia) => ({ x: p.x * camera.scale + camera.x, y: p.y * camera.scale + camera.y })
  const pontosNaTela = sessao?.pontos.map(naTela) ?? []

  return (
    <div ref={controlesRef} className="lb-jeitos__lapis">
      <button type="button" className={ativo ? 'lb-btn lb-btn--primary lb-btn--block' : 'lb-btn lb-btn--block'} aria-pressed={ativo} aria-describedby={dicaId} onClick={alternar}>
        <svg className="lb-jeitos__icone" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M5 19l1-4L16.5 4.5l3 3L9 18z M14.5 6.5l3 3" />
        </svg>
        {ativo ? `${TERMINAR_A_RONDA} (${pontosNoLapis(sessao.pontos.length)})` : DESENHAR_A_RONDA}
      </button>
      <p id={dicaId} className="lb-field__hint" aria-live="polite">
        {ativo ? DICA_DO_LAPIS : ''}
      </p>
      {mapa !== null &&
        createPortal(
          <svg className="lb-jeitos__ronda" aria-hidden="true" style={{ color: cor }}>
            {pontosNaTela.length > 1 && <polygon points={pontosNaTela.map((p) => `${p.x},${p.y}`).join(' ')} className="lb-jeitos__linha" />}
            {pontosNaTela.map((p, i) => (
              <g key={i} transform={`translate(${p.x} ${p.y})`}>
                <circle r={RAIO_DO_PONTO_PX - 3} className="lb-jeitos__ponto" />
                <text className="lb-jeitos__numero" dy="0.35em">
                  {i + 1}
                </text>
              </g>
            ))}
          </svg>,
          mapa,
        )}
    </div>
  )
}
