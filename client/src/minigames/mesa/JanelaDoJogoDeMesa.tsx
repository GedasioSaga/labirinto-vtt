import { useMemo, useState } from 'react'
import type { JogoDeMesaEstadoMessage } from '../../net/protocoloDoJogoDeMesa'
import { juntarNomes, NOME_DO_JOGO, nomeDoLugar, textoDoConfronto } from './comum'
import { MesaDeDomino } from './MesaDeDomino'
import { TabuleiroDamas } from './TabuleiroDamas'
import { TabuleiroXadrez } from './TabuleiroXadrez'
import { propsDoTabuleiro, type TabuleiroNoFio } from './visaoNoFio'
import './mesa.css'

/**
 * Moldura da partida de jogo de mesa, a mesma no jogador (F6) e no mestre
 * (F7). Recebe o `jogoDeMesa.estado` cru da rede, confere a visão e os lances
 * por jogo (visaoNoFio.ts) e monta o tabuleiro certo; payload fora do formato
 * mostra "Partida indisponível" em vez de quebrar. Título com o jogo e quem
 * joga; Desistir com confirmação dentro da janela; Minimizar vira uma pílula
 * com a vez, que reabre; Fechar para quem assiste ou com a partida acabada.
 */

/** O lance escolhido, com a `versao` do estado que estava na tela (a rede manda os três). */
export interface LanceDaJanela {
  partida: string
  versao: number
  indice: number
}

export interface PropsDaJanela {
  estado: JogoDeMesaEstadoMessage
  onLance: (lance: LanceDaJanela) => void
  onDesistir: () => void
  /** Fechar a janela: quem assiste, partida acabada ou indisponível. */
  onFechar: () => void
}

function textoDaVez(estado: JogoDeMesaEstadoMessage): string {
  if (estado.vez === null) return 'Partida encerrada'
  if (estado.vez === estado.lugar) return 'Sua vez'
  return `Vez de ${nomeDoLugar(estado.nomes, estado.vez)}`
}

function Tabuleiro(props: { tabuleiro: TabuleiroNoFio; estado: JogoDeMesaEstadoMessage; onLance: (indice: number) => void; onFechar: () => void }) {
  const { tabuleiro, estado, onLance, onFechar } = props
  const comuns = { nomes: estado.nomes, lugar: estado.lugar, onLance, onFechar }
  if (tabuleiro.jogo === 'xadrez') return <TabuleiroXadrez visao={tabuleiro.visao} lances={tabuleiro.lances} {...comuns} />
  if (tabuleiro.jogo === 'damas') return <TabuleiroDamas visao={tabuleiro.visao} lances={tabuleiro.lances} {...comuns} />
  return <MesaDeDomino visao={tabuleiro.visao} lances={tabuleiro.lances} {...comuns} />
}

function IconeMinimizar() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <path d="M5 14h10" />
    </svg>
  )
}

function IconeFechar() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <path d="M5 5l10 10M15 5L5 15" />
    </svg>
  )
}

export function JanelaDoJogoDeMesa({ estado, onLance, onDesistir, onFechar }: PropsDaJanela) {
  const [minimizada, setMinimizada] = useState(false)
  const [confirmando, setConfirmando] = useState(false)
  const tabuleiro = useMemo(() => propsDoTabuleiro(estado.jogo, estado.visao, estado.lances), [estado])

  const acabou = estado.vez === null || estado.resultado !== undefined
  const sentado = estado.lugar !== null
  const podeDesistir = tabuleiro !== null && sentado && !acabou
  const podeFechar = tabuleiro === null || !sentado || acabou
  // F8: quem caiu no meio da partida. O host segura o lugar; aqui só avisa.
  const caidos = acabou ? [] : estado.nomes.filter((_, i) => estado.conectados?.[i] === false)
  const nomeDoJogo = NOME_DO_JOGO[estado.jogo]
  const vez = textoDaVez(estado)

  if (minimizada) {
    return (
      <div className="jm-raiz jm-janela-mini">
        <button type="button" className="jm-pilula" aria-label={`Reabrir ${nomeDoJogo}: ${vez}`} onClick={() => setMinimizada(false)}>
          <span className={estado.vez !== null && estado.vez === estado.lugar ? 'jm-pilula-ponto jm-pilula-ponto--minha' : 'jm-pilula-ponto'} aria-hidden="true" />
          <span className="jm-pilula-jogo">{nomeDoJogo}</span>
          <span className="jm-pilula-vez">{vez}</span>
        </button>
      </div>
    )
  }

  return (
    <section className="jm-raiz jm-janela" aria-label={`${nomeDoJogo}: ${textoDoConfronto(estado.jogo, estado.nomes)}`}>
      <header className="jm-janela-topo">
        <div className="jm-janela-titulos">
          <h2 className="jm-janela-titulo">{nomeDoJogo}</h2>
          <p className="jm-confronto">{textoDoConfronto(estado.jogo, estado.nomes)}</p>
        </div>
        <div className="jm-janela-acoes">
          {podeDesistir && !confirmando && (
            <button type="button" className="jm-btn jm-btn--perigo" onClick={() => setConfirmando(true)}>
              Desistir
            </button>
          )}
          <button type="button" className="jm-btn-icone" aria-label="Minimizar" title="Minimizar (a partida continua)" onClick={() => setMinimizada(true)}>
            <IconeMinimizar />
          </button>
          {podeFechar && (
            <button type="button" className="jm-btn-icone" aria-label="Fechar" title="Fechar" onClick={onFechar}>
              <IconeFechar />
            </button>
          )}
        </div>
      </header>
      {caidos.length > 0 && (
        <p className="jm-aviso jm-caiu" role="status" aria-live="polite">
          {juntarNomes(caidos)} {caidos.length === 1 ? 'caiu' : 'caíram'}, esperando
        </p>
      )}
      {confirmando && podeDesistir && (
        <div className="jm-confirmar" role="alertdialog" aria-label="Desistir da partida">
          <p>Desistir da partida? Ela acaba agora e conta como derrota.</p>
          <div className="jm-acoes">
            <button
              type="button"
              className="jm-btn jm-btn--perigo-cheio"
              onClick={() => {
                setConfirmando(false)
                onDesistir()
              }}
            >
              Sim, desistir
            </button>
            <button type="button" className="jm-btn" autoFocus onClick={() => setConfirmando(false)}>
              Continuar jogando
            </button>
          </div>
        </div>
      )}
      <div className="jm-janela-corpo">
        {tabuleiro === null ? (
          <p className="jm-indisponivel" role="status">
            Partida indisponível. Feche a janela e toque na mesa de novo.
          </p>
        ) : (
          <Tabuleiro
            tabuleiro={tabuleiro}
            estado={estado}
            onLance={(indice) => onLance({ partida: estado.partida, versao: estado.versao, indice })}
            onFechar={onFechar}
          />
        )}
      </div>
    </section>
  )
}
