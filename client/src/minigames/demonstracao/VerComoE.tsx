import { Suspense, useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { VER_COMO_E } from '../../fechaduras/demonstracao/rotulos'
import { DEMONSTRACOES_DOS_JOGOS, type JogoComDemonstracao } from './registro'
import './verComoE.css'

interface VerComoEProps {
  jogo: JogoComDemonstracao
  aoFechar: () => void
}

const sementeNova = (): number => Math.floor(Math.random() * 2 ** 31)

/**
 * "VER COMO É": uma janela com a tela de verdade do jogo, jogada certo pela mão dele, e o que fazer em até três frases.
 * Nada sai daqui: não conta tentativa, não dá prêmio nem fala com o mestre. Fecha a qualquer hora (Esc ou o botão).
 */
export function VerComoE({ jogo, aoFechar }: VerComoEProps) {
  const tituloId = useId()
  const fechar = useRef<HTMLButtonElement>(null)
  const [caixa, setCaixa] = useState<HTMLDivElement | null>(null)
  const [semente, setSemente] = useState(sementeNova)
  const [acabou, setAcabou] = useState(false)
  const { frases, Palco } = DEMONSTRACOES_DOS_JOGOS[jogo]
  const aoAcabar = useCallback(() => setAcabou(true), [])

  useEffect(() => {
    const antes = document.activeElement instanceof HTMLElement ? document.activeElement : null
    fechar.current?.focus({ preventScroll: true })
    // Quem abriu já estava à vista: sem rolar, senão o livro do mestre anda por baixo.
    return () => antes?.focus({ preventScroll: true })
  }, [])
  // As telas dos jogos ouvem o teclado na janela: aqui quem joga é a mão, e a tecla da pessoa não entra. No `layout` para vir antes delas.
  useLayoutEffect(() => {
    const ouvir = (evento: KeyboardEvent) => {
      if (evento.key === 'Tab') return
      evento.stopImmediatePropagation()
      if (evento.key === 'Escape') {
        evento.preventDefault()
        aoFechar()
      }
    }
    window.addEventListener('keydown', ouvir, true)
    return () => window.removeEventListener('keydown', ouvir, true)
  }, [aoFechar])
  // O Godot pega o foco do quadro dele sozinho ao ligar, e a tecla apertada lá dentro nunca chega aqui: o Esc deixaria de fechar.
  useEffect(() => {
    let volta: number | undefined
    const aoPerderOFoco = () => {
      // No instante do `blur` o navegador ainda não disse para onde o foco foi.
      volta = window.setTimeout(() => {
        const ativo = document.activeElement
        if (ativo instanceof HTMLIFrameElement && caixa?.contains(ativo) === true) fechar.current?.focus({ preventScroll: true })
      }, 0)
    }
    window.addEventListener('blur', aoPerderOFoco)
    return () => {
      window.removeEventListener('blur', aoPerderOFoco)
      window.clearTimeout(volta)
    }
  }, [caixa])

  return createPortal(
    // O clique não sobe para a tela do jogo de verdade, que está por baixo (o portal sobe pela árvore do React).
    <div className="vce-fundo" onPointerDownCapture={(e) => e.stopPropagation()}>
      <div className="vce-janela" role="dialog" aria-modal="true" aria-labelledby={tituloId}>
        <header className="vce-cabeca">
          <div>
            <h2 id={tituloId}>{VER_COMO_E}</h2>
            <p className="vce-nota">Só um exemplo: não conta tentativa nem prêmio.</p>
          </div>
          <div className="vce-botoes">
            {acabou && (
              <button
                type="button"
                className="vce-botao"
                onClick={() => {
                  setSemente(sementeNova())
                  setAcabou(false)
                  fechar.current?.focus()
                }}
              >
                Ver de novo
              </button>
            )}
            <button ref={fechar} type="button" className="vce-botao vce-botao--principal" onClick={aoFechar}>
              Fechar
            </button>
          </div>
        </header>
        <ol className="vce-frases">
          {frases.map((frase) => (
            <li key={frase}>{frase}</li>
          ))}
        </ol>
        <div className="vce-palco" ref={setCaixa} inert>
          {caixa !== null && (
            <Suspense fallback={<p className="vce-nota">Preparando o exemplo…</p>}>
              <Palco key={semente} raiz={caixa} semente={semente} aoAcabar={aoAcabar} />
            </Suspense>
          )}
        </div>
      </div>
    </div>,
    document.body,
  )
}

/** O botão que abre a demonstração, com a cara dos botões da tela em que mora. */
export function BotaoVerComoE({ jogo, className }: { jogo: JogoComDemonstracao; className: string }) {
  const [vendo, setVendo] = useState(false)
  const aoFechar = useCallback(() => setVendo(false), [])
  return (
    <>
      <button type="button" className={className} onClick={() => setVendo(true)}>
        {VER_COMO_E}
      </button>
      {vendo && <VerComoE jogo={jogo} aoFechar={aoFechar} />}
    </>
  )
}
