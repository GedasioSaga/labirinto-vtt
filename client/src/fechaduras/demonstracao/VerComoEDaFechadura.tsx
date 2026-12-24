import { Suspense, useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Fechadura } from '../../lib/fechaduras/tipos'
import { REGISTRO_DAS_FECHADURAS } from '../registro'
import type { FimDaTela } from '../tipos'
import { useMovimentoReduzido } from '../useMovimentoReduzido'
import { VER_COMO_E } from './rotulos'
import { demonstracaoDe, type DemonstracaoDaFechadura } from './demonstracoes'
import '../moldura.css'
import './demonstracao.css'

/** Fora do jogo: Esc fecha, e Tab, Enter e Espaço são dos botões da demonstração. */
function ehDosBotoes(evento: KeyboardEvent): boolean {
  if (evento.key === 'Escape' || evento.key === 'Tab') return true
  return (evento.key === 'Enter' || evento.key === ' ') && evento.target instanceof HTMLElement && evento.target.closest('.fch-moldura__pe') !== null
}

interface DemonstracaoProps {
  fechadura: Fechadura
  demonstracao: DemonstracaoDaFechadura
  tituloId: string
  /** "Voltar ao jogo" ou "Fechar". */
  rotuloDeFechar: string
  aoFechar: () => void
}

const sementeNova = (): number => Math.floor(Math.random() * 2 ** 31)

/**
 * "VER COMO É" por dentro da moldura: a tela de verdade do tipo, jogada pela mão (`<tipo>/mao.ts`) numa fechadura de
 * exemplo. Nada sai daqui: não conta tentativa, não abre a porta nem fala com o mestre.
 */
export function DemonstracaoNaMoldura({ fechadura, demonstracao, tituloId, rotuloDeFechar, aoFechar }: DemonstracaoProps) {
  const reduzido = useMovimentoReduzido()
  const [semente, setSemente] = useState(sementeNova)
  const [acabou, setAcabou] = useState(false)
  const primeiro = useRef<HTMLButtonElement>(null)
  const { Tela, nome } = REGISTRO_DAS_FECHADURAS[fechadura.tipo]
  const { exemplo, frases } = demonstracao

  useEffect(() => primeiro.current?.focus({ preventScroll: true }), [])
  // As telas ouvem o teclado na janela: aqui quem joga é a mão, e a tecla da pessoa não entra. No `layout` para vir antes delas.
  useLayoutEffect(() => {
    const segurar = (evento: KeyboardEvent) => {
      if (!ehDosBotoes(evento)) evento.stopImmediatePropagation()
    }
    window.addEventListener('keydown', segurar, true)
    return () => window.removeEventListener('keydown', segurar, true)
  }, [])

  const aoTerminar = useCallback((_fim: FimDaTela) => setAcabou(true), [])
  // Só a Senha: a do exemplo confere aqui mesmo.
  const aoTentarSenha = useCallback(() => setAcabou(true), [])

  return (
    <>
      <header className="fch-moldura__cabeca">
        <h2 id={tituloId} className="fch-moldura__titulo">
          {VER_COMO_E}
        </h2>
        <p className="fch-moldura__tipo">{nome} · só um exemplo, não conta tentativa</p>
      </header>
      <ol className="fch-exemplo__frases">
        {frases.map((frase) => (
          <li key={frase}>{frase}</li>
        ))}
      </ol>
      {acabou ? (
        <div className="fch-moldura__fim fch-moldura__fim--venceu" role="status">
          <p className="fch-moldura__resultado">É assim que abre</p>
        </div>
      ) : (
        <div className="fch-moldura__jogo" inert>
          <Suspense fallback={<p className="fch-moldura__carregando">Preparando o exemplo…</p>}>
            <Tela key={semente} fechadura={exemplo} semente={semente} reduzido={reduzido} aoTerminar={aoTerminar} aoTentarSenha={aoTentarSenha} aviso={null} atributo={null} temAPeca={null} demonstracao />
          </Suspense>
        </div>
      )}
      <footer className="fch-moldura__pe fch-exemplo__pe">
        {acabou && (
          <button
            type="button"
            className="fch-botao"
            onClick={() => {
              setSemente(sementeNova())
              setAcabou(false)
              primeiro.current?.focus()
            }}
          >
            Ver de novo
          </button>
        )}
        <button ref={primeiro} type="button" className="fch-botao fch-botao--principal" onClick={aoFechar}>
          {rotuloDeFechar}
        </button>
      </footer>
    </>
  )
}

/** O "Ver como é" da ficha da porta, para o mestre: a mesma demonstração, na janela dela. */
export function VerComoEDaFechadura({ fechadura, aoFechar }: { fechadura: Fechadura; aoFechar: () => void }) {
  const tituloId = useId()
  const demonstracao = demonstracaoDe(fechadura)
  useEffect(() => {
    const antes = document.activeElement instanceof HTMLElement ? document.activeElement : null
    return () => antes?.focus({ preventScroll: true })
  }, [])
  // O Esc fecha só esta janela: solto, o editor também o ouviria e tiraria a seleção da porta por baixo.
  useEffect(() => {
    const aoTeclar = (evento: KeyboardEvent) => {
      if (evento.key !== 'Escape') return
      evento.preventDefault()
      evento.stopImmediatePropagation()
      aoFechar()
    }
    window.addEventListener('keydown', aoTeclar, true)
    return () => window.removeEventListener('keydown', aoTeclar, true)
  }, [aoFechar])
  if (demonstracao === null) return null
  return createPortal(
    <div className="fch-fundo">
      <div className="fch-moldura" role="dialog" aria-modal="true" aria-labelledby={tituloId} tabIndex={-1} data-fase="exemplo">
        <DemonstracaoNaMoldura fechadura={fechadura} demonstracao={demonstracao} tituloId={tituloId} rotuloDeFechar="Fechar" aoFechar={aoFechar} />
      </div>
    </div>,
    document.body,
  )
}
