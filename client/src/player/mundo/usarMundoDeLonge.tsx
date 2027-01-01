/**
 * CONSULTAR O MAPA DO MUNDO DE OUTRA CENA: o botão do painel abre a folha que o grupo já conhece por cima da cena, e ela fecha de volta.
 * A cena continua viva por baixo. O mapa fecha sozinho quando o mestre o tira, quando a cena dela muda e quando a batalha começa: a chegada e a
 * vez dela não ficam escondidas.
 *
 * Pintar a folha do zero leva um segundo ou mais: ela se pinta logo que chega, fica guardada atrás da cena, e o clique só a mostra.
 */
import { lazy, type ReactNode, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import type { PlayerState } from '../conexao/estado'
import { foraDeCampoDeTexto } from '../playerMeasure'
import type { ZoomLimits, ZoomStepRequest } from '../playerZoom'
import './mundoDeLonge.css'

const MundoNaPagina = lazy(() => import('./MundoNaPagina'))

export interface BotaoDoMundo { lugar: string; rotulo: string }
export interface MundoDeLonge {
  botoes: readonly BotaoDoMundo[]
  aberto: boolean
  abrir: (lugar: string) => void
  /** Com o mapa aberto, os botões + e − são dele, e a câmera da cena fica onde estava. */
  zoomDaCena: ZoomStepRequest
  elemento: ReactNode
}
const SEM_BOTOES: readonly BotaoDoMundo[] = []
const TITULO = 'Mapa do mundo'
/** A cena em que ela acabou de entrar abre primeiro; o mapa se pinta depois. */
const ESPERA_PARA_GUARDAR_MS = 1_500
/** Os limites do zoom da cena não são os da folha: com ela aberta, os dois botões ficam de pé. */
export const ZOOM_LIVRE: ZoomLimits = { canZoomIn: true, canZoomOut: true }

/** Um mapa só tem o nome do recurso; com mais de um, cada botão diz qual é. */
function botoesDe(mundos: PlayerState['mundosParaConsultar']): readonly BotaoDoMundo[] {
  const lista = Object.values(mundos ?? {})
  return lista.length === 0 ? SEM_BOTOES : lista.map(({ lugar, nome }, i) => ({ lugar, rotulo: lista.length === 1 ? TITULO : nome || (i === 0 ? TITULO : `${TITULO} ${i + 1}`) }))
}

export function usarMundoDeLonge({ mundosParaConsultar, place, batalha }: Pick<PlayerState, 'mundosParaConsultar' | 'place' | 'batalha'>, zoomStep: ZoomStepRequest): MundoDeLonge {
  const [pedido, setPedido] = useState<{ lugar: string; place: string | undefined } | null>(null), botao = useRef<HTMLElement | null>(null), sair = useRef<HTMLButtonElement>(null)
  const mundo = pedido !== null && pedido.place === place && batalha !== true ? mundosParaConsultar?.[pedido.lugar] : undefined, aberto = mundo !== undefined
  const fechar = useCallback(() => { setPedido(null); botao.current?.focus({ preventScroll: true }) }, [])
  // O que fechou sozinho não volta sozinho quando a cena de antes voltar.
  useEffect(() => { if (pedido !== null && !aberto) setPedido(null) }, [pedido, aberto])
  useEffect(() => {
    if (!aberto) return
    sair.current?.focus({ preventScroll: true })
    const aoTeclar = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape' || e.defaultPrevented || !foraDeCampoDeTexto(e.target) || document.querySelector('[role="dialog"], [role="menu"], dialog[open]')) return
      e.preventDefault()
      fechar()
    }
    window.addEventListener('keydown', aoTeclar)
    return () => window.removeEventListener('keydown', aoTeclar)
  }, [aberto, fechar])

  const primeiro = batalha === true ? undefined : Object.values(mundosParaConsultar ?? {})[0], temMundo = primeiro !== undefined, [guardar, setGuardar] = useState(false)
  useEffect(() => {
    if (!temMundo) return
    const relogio = setTimeout(() => setGuardar(true), ESPERA_PARA_GUARDAR_MS)
    return () => { clearTimeout(relogio); setGuardar(false) }
  }, [temMundo])
  const naTela = mundo ?? (guardar ? primeiro : undefined)

  const [daCena, setDaCena] = useState(zoomStep), [visto, setVisto] = useState(zoomStep)
  if (visto !== zoomStep) { setVisto(zoomStep); if (!aberto) setDaCena(zoomStep) }

  return {
    botoes: batalha === true ? SEM_BOTOES : botoesDe(mundosParaConsultar),
    aberto,
    abrir: (lugar) => { botao.current = document.activeElement instanceof HTMLElement ? document.activeElement : null; setPedido({ lugar, place }) },
    zoomDaCena: daCena,
    elemento: naTela && (
      <section className="lb-mundo-longe" data-guardado={aberto ? undefined : ''} aria-label={TITULO}>
        <Suspense fallback={null}>
          <MundoNaPagina key={naTela.lugar} mundo={naTela} zoomStep={zoomStep} comSetas guardado={!aberto} />
        </Suspense>
        {aberto && (
          <button ref={sair} type="button" className="pp-button lb-mundo-longe__sair" onClick={fechar}>
            Voltar para a cena
          </button>
        )}
      </section>
    ),
  }
}
