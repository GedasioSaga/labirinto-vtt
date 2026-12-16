import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { createPortal } from 'react-dom'
import { corOuDoJeito } from '../../regras/vida/corDoJeito'
import { useAdventureStore } from '../../stores/adventureStore'
import { useMapStore } from '../../stores/mapStore'
import { useToastStore } from '../../stores/toastStore'
import { JEITOS_DA_FICHA, type JeitoSalvo } from '../../types/mapa/diaDaFicha'
import { BotaoQuePergunta } from './BotaoQuePergunta'
import { NOME_DO_JEITO } from './rotulosDaVida'
import {
  apagarMeuJeito,
  COR_DO_JEITO,
  DICA_DO_ACERVO,
  ESCOLHA_UMA_FICHA,
  FICHA_DE_JOGADOR,
  MEUS_JEITOS_VAZIO,
  perguntaDeApagar,
  SOLTE_NA_FICHA,
  TITULO_DOS_JEITOS,
  TITULO_MEUS_JEITOS,
} from './rotulosDosJeitos'
import { darJeitoDoGesto, ehFichaDeJogador, soltarJeito, type JeitoNoGesto } from './soltarJeito'
import './jeitos.css'

/** O aperto só vira arrasto depois disto (px de tela), como na estante de tokens. */
const LIMIAR_DO_ARRASTO_PX = 6
/** O fantasma fica um pouco ao lado do ponteiro, para não tapar a ficha onde vai cair. */
const FANTASMA_AO_LADO_PX = 12

function posicionar(fantasma: HTMLElement, ponto: { x: number; y: number }): void {
  fantasma.style.transform = `translate(${ponto.x + FANTASMA_AO_LADO_PX}px, ${ponto.y + FANTASMA_AO_LADO_PX}px)`
}

interface Aperto {
  jeito: JeitoNoGesto
  pointerId: number
  x0: number
  y0: number
  arrastando: boolean
}

/** O clique sem arrasto dá o jeito à ficha escolhida (uma só); sem ela, diz o que fazer. */
function darAFichaEscolhida(jeito: JeitoNoGesto): void {
  const { selection, map } = useMapStore.getState()
  const fichas = selection.filter((item) => item.kind === 'token')
  const ficha = fichas.length === 1 ? map.tokens.find((t) => t.id === fichas[0].id) : undefined
  if (ficha === undefined) {
    useToastStore.getState().push('info', ESCOLHA_UMA_FICHA)
    return
  }
  if (ehFichaDeJogador(ficha)) {
    useToastStore.getState().push('error', FICHA_DE_JOGADOR)
    return
  }
  darJeitoDoGesto(ficha.id, jeito)
}

/**
 * O ACERVO DOS JEITOS (R2.4 da rotina de NPC), na página Acervo do livro do mestre: os 5 jeitos de fábrica e "Meus
 * jeitos", cada um com a cor dele. Arrastar até uma ficha a passa para o dia dela com o jeito; até o chão, nasce um NPC
 * (`soltarJeito.ts`). O arrasto mexe só o fantasma, por estilo direto: a lista não re-renderiza a cada quadro. Esc desiste.
 */
export function AcervoDosJeitos() {
  const meus = useAdventureStore((state) => state.adventure?.jeitos)
  const [noGesto, setNoGesto] = useState<JeitoNoGesto | null>(null)
  const fantasmaRef = useRef<HTMLDivElement | null>(null)
  /** Onde o ponteiro está: o fantasma nasce ali, não no canto da tela. */
  const ultimoRef = useRef({ x: 0, y: 0 })
  const apertoRef = useRef<Aperto | null>(null)
  const engolirClique = useRef(false)
  const soltarOuvintes = useRef<(() => void) | null>(null)

  useEffect(() => () => soltarOuvintes.current?.(), [])

  const apertar = (event: ReactPointerEvent<HTMLButtonElement>, jeito: JeitoNoGesto) => {
    if (event.button !== 0 || !event.isPrimary) return
    soltarOuvintes.current?.()
    engolirClique.current = false
    apertoRef.current = { jeito, pointerId: event.pointerId, x0: event.clientX, y0: event.clientY, arrastando: false }
    const mover = (e: PointerEvent) => {
      const aperto = apertoRef.current
      if (aperto === null || e.pointerId !== aperto.pointerId) return
      ultimoRef.current = { x: e.clientX, y: e.clientY }
      if (!aperto.arrastando) {
        if (Math.hypot(e.clientX - aperto.x0, e.clientY - aperto.y0) < LIMIAR_DO_ARRASTO_PX) return
        aperto.arrastando = true
        setNoGesto(aperto.jeito)
      }
      if (fantasmaRef.current !== null) posicionar(fantasmaRef.current, ultimoRef.current)
    }
    const encerrar = (e: PointerEvent, soltou: boolean) => {
      const aperto = apertoRef.current
      if (aperto === null || e.pointerId !== aperto.pointerId) return
      soltarOuvintes.current?.()
      apertoRef.current = null
      if (!aperto.arrastando) return
      setNoGesto(null)
      // O `click` que o navegador manda depois do arrasto não dá o jeito de novo.
      engolirClique.current = true
      window.setTimeout(() => {
        engolirClique.current = false
      }, 0)
      if (!soltou) return
      const onde = soltarJeito(aperto.jeito, e.clientX, e.clientY)
      if (onde === 'fora') useToastStore.getState().push('info', SOLTE_NA_FICHA)
      if (onde === 'jogador') useToastStore.getState().push('error', FICHA_DE_JOGADOR)
    }
    const aoSoltar = (e: PointerEvent) => encerrar(e, true)
    const aoCancelar = (e: PointerEvent) => encerrar(e, false)
    // Esc desiste do arrasto, na captura: o mesmo Esc, chegando ao mapa, largaria a seleção.
    const aoTeclar = (e: KeyboardEvent) => {
      const aperto = apertoRef.current
      if (e.key !== 'Escape' || aperto === null || !aperto.arrastando) return
      e.preventDefault()
      e.stopImmediatePropagation()
      soltarOuvintes.current?.()
      apertoRef.current = null
      setNoGesto(null)
    }
    window.addEventListener('pointermove', mover)
    window.addEventListener('pointerup', aoSoltar)
    window.addEventListener('pointercancel', aoCancelar)
    window.addEventListener('keydown', aoTeclar, true)
    soltarOuvintes.current = () => {
      window.removeEventListener('pointermove', mover)
      window.removeEventListener('pointerup', aoSoltar)
      window.removeEventListener('pointercancel', aoCancelar)
      window.removeEventListener('keydown', aoTeclar, true)
      soltarOuvintes.current = null
    }
  }

  const clicar = (jeito: JeitoNoGesto) => {
    if (engolirClique.current) return
    darAFichaEscolhida(jeito)
  }

  const peca = (jeito: JeitoNoGesto, cor: string) => (
    <button type="button" className="lb-jeitos__peca" onPointerDown={(e) => apertar(e, jeito)} onClick={() => clicar(jeito)}>
      <span className="lb-jeitos__bola" style={{ background: cor }} aria-hidden="true" />
      <span className="lb-jeitos__nome">{jeito.nome}</span>
    </button>
  )

  const corDoSalvo = (salvo: JeitoSalvo) => corOuDoJeito(salvo.cor, salvo.base)

  return (
    <section className="lb-jeitos" aria-label={TITULO_DOS_JEITOS}>
      <p className="lb-field__hint">{DICA_DO_ACERVO}</p>
      <ul className="lb-jeitos__lista" aria-label={TITULO_DOS_JEITOS}>
        {JEITOS_DA_FICHA.map((base) => (
          <li key={base}>{peca({ base, nome: NOME_DO_JEITO[base] }, COR_DO_JEITO[base])}</li>
        ))}
      </ul>
      <h3 className="lb-label lb-jeitos__titulo">{TITULO_MEUS_JEITOS}</h3>
      {meus === undefined || meus.length === 0 ? (
        <p className="lb-field__hint">{MEUS_JEITOS_VAZIO}</p>
      ) : (
        <ul className="lb-jeitos__lista lb-jeitos__lista--meus" aria-label={TITULO_MEUS_JEITOS}>
          {meus.map((salvo) => (
            <li key={salvo.id} className="lb-jeitos__meu">
              {peca({ base: salvo.base, salvo, nome: salvo.nome }, corDoSalvo(salvo))}
              <BotaoQuePergunta
                className="lb-btn lb-btn--ghost lb-jeitos__apagar"
                rotulo="Apagar"
                nomeAcessivel={apagarMeuJeito(salvo.nome)}
                pergunta={perguntaDeApagar(salvo.nome)}
                onConfirmar={() => useAdventureStore.getState().apagarMeuJeito(salvo.id)}
              />
            </li>
          ))}
        </ul>
      )}
      {noGesto !== null &&
        createPortal(
          <div
            ref={(no) => {
              fantasmaRef.current = no
              if (no !== null) posicionar(no, ultimoRef.current)
            }}
            className="lb-jeitos__fantasma" aria-hidden="true">
            <span className="lb-jeitos__bola" style={{ background: corOuDoJeito(noGesto.salvo?.cor, noGesto.base) }} />
            <b>{noGesto.nome}</b>
          </div>,
          document.body,
        )}
    </section>
  )
}
