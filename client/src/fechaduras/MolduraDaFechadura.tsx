import { Suspense, useCallback, useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { NOME_DA_DIFICULDADE, type Fechadura } from '../lib/fechaduras/tipos'
import type { AjudaDoAtributo } from '../lib/fechaduras/atributo'
import { REGISTRO_DAS_FECHADURAS } from './registro'
import { DemonstracaoNaMoldura } from './demonstracao/VerComoEDaFechadura'
import { demonstracaoDe } from './demonstracao/demonstracoes'
import { VER_COMO_E } from './demonstracao/rotulos'
import type { AvisoNaTela, EstadoDaMoldura, FimDaTela } from './tipos'
import { useMovimentoReduzido } from './useMovimentoReduzido'
import './moldura.css'

/**
 * A MOLDURA COMUM DO MINIGAME DA FECHADURA (PLANO, "Quem joga"): abre por
 * cima da tela, com o nome do tipo e a dificuldade, a tela do tipo no meio e
 * o "Desistir" (também o Esc). Acabou: "A porta abriu", "Não abriu" (com
 * "Tentar de novo") ou a recusa do host, e "Fechar". Quem joga (o jogador
 * pela rede, o mestre no "Testar") controla o estado; a moldura só mostra.
 * "Ver como é" (24/12/2026), antes do primeiro gesto e depois de perder: a
 * mão joga um exemplo aqui dentro, e a tentativa espera do mesmo jeito.
 */
export interface MolduraDaFechaduraProps {
  fechadura: Fechadura
  semente: number
  /** "Testar a fechadura" ou o nome da porta. */
  titulo: string
  estado: EstadoDaMoldura
  aviso: AvisoNaTela | null
  aoTerminar: (fim: FimDaTela) => void
  aoTentarSenha: (tentativa: string) => void
  aoTentarDeNovo: () => void
  /** Desistir no meio ou fechar no fim. */
  aoFechar: () => void
  /** A ajuda do atributo, na ficha de quem joga (`PropsDaTela.atributo`). Ausente = nenhuma (o "Testar" do mestre). */
  atributo?: AjudaDoAtributo | null
  /** Mecanismo: a ficha tem a peça que falta (`PropsDaTela.temAPeca`). Ausente = não se sabe. */
  temAPeca?: boolean | null
  /** O disco às cegas (`PropsDaTela.asCegas`). */
  asCegas?: number
}

/** "Força 12: zona 12% maior.", "Força 160 (R4): zona 10% maior." O que o atributo da ficha faz nesta tentativa; `null` = nada a dizer. */
function linhaDaAjuda(fechadura: Fechadura, ajuda: AjudaDoAtributo | null): string | null {
  if (ajuda === null || ajuda.alargar === 0) return null
  const oQue = fechadura.tipo === 'arrombar' ? 'zona' : 'janela'
  const rank = ajuda.rank === null ? '' : ` (R${ajuda.rank})`
  // Uma casa decimal só quando há (2,5%): a vírgula do português.
  const porcento = String(Math.round(ajuda.alargar * 1000) / 10).replace('.', ',')
  return `${ajuda.nome} ${ajuda.valor}${rank}: ${oQue} ${porcento}% maior.`
}

export function MolduraDaFechadura({ fechadura, semente, titulo, estado, aviso, aoTerminar, aoTentarSenha, aoTentarDeNovo, aoFechar, atributo = null, temAPeca = null, asCegas }: MolduraDaFechaduraProps) {
  const ajuda = linhaDaAjuda(fechadura, atributo)
  const tituloId = useId()
  const caixa = useRef<HTMLDivElement>(null)
  const reduzido = useMovimentoReduzido()
  const demonstracao = demonstracaoDe(fechadura, asCegas)
  const [vendo, setVendo] = useState(false)
  /** A tentativa em que a pessoa já mexeu: dali em diante o "Ver como é" só volta se ela perder. */
  const [mexeuNa, setMexeuNa] = useState<number | null>(null)
  const definicao = REGISTRO_DAS_FECHADURAS[fechadura.tipo]
  const Tela = definicao.Tela

  // O foco entra na moldura ao abrir e volta para onde estava ao fechar (o "Tentar abrir" ou o "Testar").
  useEffect(() => {
    const antes = document.activeElement instanceof HTMLElement ? document.activeElement : null
    caixa.current?.focus()
    return () => antes?.focus()
  }, [])

  const voltarAoJogo = useCallback(() => {
    setVendo(false)
    caixa.current?.focus()
  }, [])
  // No documento, e não na janela: o editor ouve na janela, e o mesmo Esc soltaria a porta e levaria o teste junto. Não é em
  // captura porque o mecanismo usa o primeiro Esc para largar a peça que está na mão.
  useEffect(() => {
    const aoTeclar = (evento: KeyboardEvent) => {
      if (evento.key !== 'Escape') return
      evento.preventDefault()
      evento.stopPropagation()
      if (vendo) voltarAoJogo()
      else aoFechar()
    }
    document.addEventListener('keydown', aoTeclar)
    return () => document.removeEventListener('keydown', aoTeclar)
  }, [aoFechar, vendo, voltarAoJogo])
  // A primeira tecla de jogo conta como mexer (as de fechar, andar no foco e as dos botões do pé, não). Em captura: há tela que não a propaga.
  useEffect(() => {
    if (vendo) return
    const aoJogar = (evento: KeyboardEvent) => {
      if (evento.key === 'Escape' || evento.key === 'Tab' || evento.key === 'Shift') return
      if (evento.target instanceof HTMLElement && evento.target.closest('.fch-moldura__pe') !== null) return
      setMexeuNa(semente)
    }
    window.addEventListener('keydown', aoJogar, true)
    return () => window.removeEventListener('keydown', aoJogar, true)
  }, [vendo, semente])

  const jogando = estado.fase === 'jogando' || estado.fase === 'conferindo'
  return createPortal(
    <div className="fch-fundo">
      <div ref={caixa} className="fch-moldura" role="dialog" aria-modal="true" aria-labelledby={tituloId} tabIndex={-1} data-fase={estado.fase}>
        {vendo && demonstracao !== null ? (
          <DemonstracaoNaMoldura fechadura={fechadura} demonstracao={demonstracao} tituloId={tituloId} rotuloDeFechar="Voltar ao jogo" aoFechar={voltarAoJogo} />
        ) : (
          <>
            <header className="fch-moldura__cabeca">
              <h2 id={tituloId} className="fch-moldura__titulo">
                {titulo}
              </h2>
              <p className="fch-moldura__tipo">
                {definicao.nome} · {NOME_DA_DIFICULDADE[fechadura.dificuldade]}
              </p>
              {ajuda !== null && <p className="fch-moldura__ajuda">{ajuda}</p>}
            </header>
            {jogando && (
              <div className="fch-moldura__jogo" aria-busy={estado.fase === 'conferindo'} onPointerDownCapture={() => setMexeuNa(semente)}>
                <Suspense fallback={<p className="fch-moldura__carregando">Preparando a fechadura…</p>}>
                  <Tela fechadura={fechadura} semente={semente} reduzido={reduzido} aoTerminar={aoTerminar} aoTentarSenha={aoTentarSenha} aviso={aviso} atributo={atributo} temAPeca={temAPeca} asCegas={asCegas} />
                </Suspense>
                <p className="fch-moldura__aviso" role="status">
                  {estado.fase === 'conferindo' ? 'Conferindo…' : (aviso?.texto ?? '')}
                </p>
              </div>
            )}
            {!jogando && (
              <div className={`fch-moldura__fim fch-moldura__fim--${estado.fase}`} role="status">
                <p className="fch-moldura__resultado">{estado.fase === 'venceu' ? 'A porta abriu' : estado.fase === 'falhou' ? 'Não abriu' : 'Não dá agora'}</p>
                <p className="fch-moldura__texto">{estado.texto}</p>
              </div>
            )}
            <footer className="fch-moldura__pe">
              {demonstracao !== null && (jogando || estado.fase === 'falhou') && (
                <button
                  type="button"
                  className={jogando && mexeuNa === semente ? 'fch-botao fch-botao--a-esquerda fch-botao--guardado' : 'fch-botao fch-botao--a-esquerda'}
                  onClick={() => setVendo(true)}
                >
                  {VER_COMO_E}
                </button>
              )}
              {estado.fase === 'falhou' && (
                <button type="button" className="fch-botao fch-botao--principal" onClick={aoTentarDeNovo}>
                  Tentar de novo
                </button>
              )}
              <button type="button" className="fch-botao" onClick={aoFechar}>
                {jogando ? 'Desistir' : 'Fechar'}
              </button>
            </footer>
          </>
        )}
      </div>
    </div>,
    document.body,
  )
}
