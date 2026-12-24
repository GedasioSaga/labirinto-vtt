import { useEffect, useId, useLayoutEffect, useRef, type KeyboardEvent } from 'react'
import { useAdventureStore } from '../../stores/adventureStore'
import { useJanelaDoSol } from '../../stores/janelaDoSolStore'
import { useMapStore } from '../../stores/mapStore'
import { Botao } from '../grimorio/Botao'
import { ComSaida, type ComSaidaFilho } from '../grimorio/ComSaida'
import { classes } from '../grimorio/comum'
import { CloseIcon } from '../icons'
import { JanelaArrastavel } from '../janela/JanelaArrastavel'
import { AjustesDoSol } from './AjustesDoSol'
import './janelaDoSol.css'

const TITULO = 'Sol e sombra'
/** Entre a janela e o livro de onde ela foi chamada. */
const DISTANCIA_DO_LIVRO_PX = 16

/** As teclas dos controles daqui: o mapa as ouve no `window` e empurraria a seleção junto. */
const TECLAS_DOS_CONTROLES = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown'])

/**
 * Esc com o foco fora da janela: só a fecha se nada mais o espera. Com seleção, ferramenta na mão, campo de texto ou outra
 * janela aberta, a tecla é deles.
 */
function escEstaLivre(alvo: EventTarget | null): boolean {
  if (alvo instanceof Element && alvo.closest('input, textarea, select, [contenteditable="true"], [role="menu"], [role="listbox"]') !== null) return false
  if (document.querySelector('[role="dialog"]:not([data-janela-do-sol]), [role="alertdialog"], [role="menu"], dialog[open]') !== null) return false
  const { activeTool, selection, selectedPinId, selectedConcealZoneId } = useMapStore.getState()
  return activeTool === 'select' && selection.length === 0 && selectedPinId === null && selectedConcealZoneId === null
}

/** Sem lugar lembrado: ao lado do livro de onde foi chamada, na altura do botão. */
function aoLadoDoLivro(botao: HTMLElement | null, largura: number): { x: number; y: number } {
  const quem = botao?.getBoundingClientRect()
  if (quem === undefined) return { x: (window.innerWidth - largura) / 2, y: window.innerHeight / 4 }
  const livro = botao?.closest('.gr-livro')?.getBoundingClientRect() ?? quem
  const naDireita = quem.left > window.innerWidth / 2
  return { x: naDireita ? livro.left - largura - DISTANCIA_DO_LIVRO_PX : livro.right + DISTANCIA_DO_LIVRO_PX, y: quem.top }
}

function CaixaDoSol({ saindo = false }: ComSaidaFilho) {
  const tituloId = useId()
  const cenaId = useId()
  const caixa = useRef<HTMLDivElement>(null)
  /** Quem abriu: a janela cresce dele, e o foco volta para ele. */
  const botao = useRef<HTMLElement | null>(null)
  const peloTeclado = useJanelaDoSol((s) => s.peloTeclado)
  const nomeDoMapa = useMapStore((s) => s.map.name)
  const nomeDaCena = useAdventureStore((s) => s.adventure?.scenes.find((cena) => cena.id === s.activeSceneId)?.name)

  /** Ela cresce do botão e encolhe para ele, onde quer que o mestre a tenha largado. */
  const apontarParaOBotao = () => {
    const daqui = caixa.current?.getBoundingClientRect()
    const quem = botao.current?.getBoundingClientRect()
    if (daqui === undefined || quem === undefined || quem.width === 0) return
    caixa.current?.style.setProperty('--gr-origem', `${quem.left + quem.width / 2 - daqui.left}px ${quem.top + quem.height / 2 - daqui.top}px`)
  }

  const fechar = (comTecla: boolean) => {
    apontarParaOBotao()
    useJanelaDoSol.getState().fechar(comTecla)
    botao.current?.focus({ preventScroll: true })
  }
  const fecharAgora = useRef(fechar)
  fecharAgora.current = fechar

  const onde = ({ largura }: { largura: number }) => {
    const foco = document.activeElement
    // Com a janela já focada (o React monta duas vezes em desenvolvimento), quem a chamou continua sendo o primeiro.
    if (foco instanceof HTMLElement && foco !== document.body && caixa.current?.contains(foco) !== true) botao.current = foco
    return useJanelaDoSol.getState().lugar ?? aoLadoDoLivro(botao.current, largura)
  }

  // Depois do layout da `JanelaArrastavel` (filha), que já pôs a caixa no lugar.
  useLayoutEffect(() => {
    apontarParaOBotao()
    caixa.current?.focus({ preventScroll: true })
  }, [])

  // Em captura: antes do mapa, que largaria a seleção com o mesmo Esc e deixaria tudo livre.
  useEffect(() => {
    if (saindo) return
    const aoTeclar = (evento: globalThis.KeyboardEvent) => {
      if (evento.key !== 'Escape' || evento.defaultPrevented) return
      const dentro = evento.target instanceof Node && caixa.current?.contains(evento.target) === true
      if (!dentro && !escEstaLivre(evento.target)) return
      evento.preventDefault()
      evento.stopPropagation()
      fecharAgora.current(true)
    }
    window.addEventListener('keydown', aoTeclar, true)
    return () => window.removeEventListener('keydown', aoTeclar, true)
  }, [saindo])

  const teclar = (evento: KeyboardEvent<HTMLDivElement>) => {
    if (TECLAS_DOS_CONTROLES.has(evento.key)) evento.stopPropagation()
  }

  return (
    <JanelaArrastavel className="lb-janela-do-sol" pegador=".lb-janela__topo" aoAbrir={onde} aoPousar={(lugar) => useJanelaDoSol.getState().guardarLugar(lugar)}>
      <div
        ref={caixa}
        className={classes('lb-janela gr-anima', saindo && 'gr-sai')}
        role="dialog"
        aria-labelledby={tituloId}
        aria-describedby={cenaId}
        tabIndex={-1}
        inert={saindo}
        data-janela-do-sol=""
        data-na-hora={peloTeclado ? '' : undefined}
        onKeyDown={teclar}
      >
        <div className="lb-janela__topo">
          <button type="button" className="lb-janela__alca" data-alca="" aria-label={`Mover a janela ${TITULO}`} title="Arraste, ou ande com as setas do teclado">
            <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" fill="currentColor">
              {[4, 8, 12].flatMap((y) => [5.5, 10.5].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.2" />))}
            </svg>
          </button>
          <div className="lb-janela__nomes">
            <h2 id={tituloId}>{TITULO}</h2>
            <p id={cenaId} title={nomeDaCena ?? nomeDoMapa}>
              {nomeDaCena ?? nomeDoMapa}
            </p>
          </div>
          <Botao soIcone variante="fantasma" tamanho="p" aria-label={`Fechar ${TITULO}`} onClick={(evento) => fechar(evento.detail === 0)}>
            <CloseIcon />
          </Botao>
        </div>
        <div className="lb-janela__corpo lb-scroll">
          <AjustesDoSol />
        </div>
      </div>
    </JanelaArrastavel>
  )
}

/**
 * A JANELA "SOL E SOMBRA" (24/12/2026): os ajustes do sol da cena ABERTA, por cima do mapa e sem véu. Montada no editor
 * (`doApp/pilhaDeAvisosDoApp.tsx`); quem a abre é a linha de Período (`LinhaDoSol.tsx`) e a da página Cena.
 */
export function JanelaDoSol() {
  const aberta = useJanelaDoSol((s) => s.aberta)
  // Sair do editor a fecha: a próxima aventura não abre com ela na frente.
  useEffect(() => () => useJanelaDoSol.getState().fechar(), [])
  return <ComSaida>{aberta && <CaixaDoSol />}</ComSaida>
}
