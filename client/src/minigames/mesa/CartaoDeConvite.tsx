import { useId } from 'react'
import type { IdDoJogo, OpcoesDaPartida } from '../../lib/jogosDeMesa/index'
import type { ConvidavelNaMesa, RespostaAoConvite } from '../../net/protocoloDoJogoDeMesa'
import { jogaEmDupla, juntarNomes, plural, NOME_DO_JOGO, nomeDoLugar, PESSOAS_POSSIVEIS, textoDasRegras, textoDasRespostas, textoDoConfronto } from './comum'
import { classes } from '../../lib/primitivosDaTela'
import { useTravaDoClique } from './travaDoClique'
import './mesa.css'

/**
 * Cartão do convite para um jogo de mesa (`jogoDeMesa.convite`), igual no
 * jogador e no mestre. Quem é convidado vê quem desafia, o jogo e os lugares
 * (as duplas no dominó a 4) e responde Aceitar ou Recusar. Quem desafiou
 * recebe o mesmo convite com `lugar` 0: espera os outros e pode Cancelar. Com
 * três ou mais ele lê quem já respondeu e, se der o número do jogo, começa com
 * quem aceitou. No jogo que pula um número (Truco, 2 ou 4), parado em três,
 * ele escolhe com quem joga ou chama outra pessoa para o lugar vazio.
 * Só apresentação: os dados e as respostas vêm por props.
 */

export interface PropsDoConvite {
  jogo: IdDoJogo
  /** Nome de quem desafia. */
  de: string
  /** Nomes na ordem dos lugares (0 = quem desafiou). */
  nomes: readonly string[]
  /** O lugar desta tela em `nomes`. */
  lugar: number
  /** As regras da partida, nos jogos que têm opções: quem aceita sabe o que aceita. */
  opcoes?: OpcoesDaPartida
  /** Quantos robôs sentam se a partida começar agora. */
  robos?: number
  /** Só para quem desafiou e tem o que decidir: o que cada lugar respondeu. */
  respostas?: readonly RespostaAoConvite[]
  /** Os lugares de quem saiu porque caiu. */
  cairam?: readonly number[]
  /** Ausente = ainda não dá para começar com quem aceitou. */
  onComecar?: () => void
  /** Parado num número que o jogo não aceita: os lugares com quem dá para jogar a dois. */
  soCom?: readonly number[]
  onJogarCom?: (lugar: number) => void
  /** Há um lugar vazio. Sem `ref`, pede a lista de quem está livre (`livres`). */
  onChamar?: (ref?: string) => void
  livres?: readonly ConvidavelNaMesa[]
  onAceitar: () => void
  onRecusar: () => void
  onCancelar: () => void
}

export function CartaoDeConvite({ jogo, de, nomes, lugar, opcoes, robos = 0, respostas, cairam, onComecar, soCom = [], onJogarCom, onChamar, livres, onAceitar, onRecusar, onCancelar }: PropsDoConvite) {
  // Id próprio de cada cartão: o mestre pode ter vários empilhados, e cada diálogo se chama pelo título dele.
  const idDoTitulo = useId()
  // O cartão de quem desafiou nasce onde estava o "Desafiar", e o que alguém responde muda os botões de lugar.
  const trava = useTravaDoClique(lugar === 0)
  const umaVez =
    (fazer: (() => void) | undefined) =>
    (ev: { detail: number }): void => {
      if (!trava.livre(ev.detail)) return
      trava.jogou()
      fazer?.()
    }
  const nomeDoJogo = NOME_DO_JOGO[jogo]
  const desafiante = lugar === 0
  const outros = nomes.filter((_, l) => l !== 0)
  const dupla = jogaEmDupla(jogo, nomes.length) ? nomeDoLugar(nomes, (lugar + 2) % nomes.length) : null
  const regras = textoDasRegras(jogo, opcoes)
  const possiveis = PESSOAS_POSSIVEIS[jogo]?.join(' ou ')
  const esperando = respostas?.includes('espera') === true
  // Só no jogo que começa até sem convidado (o Blackjack) dá para começar com ninguém tendo aceitado.
  const alguemAceitou = respostas?.some((r, l) => l !== 0 && r === 'aceitou') === true

  return (
    <div className="jm-raiz jm-cartao" role="dialog" aria-labelledby={idDoTitulo}>
      <p className="jm-cartao-rotulo">{desafiante ? 'Seu desafio' : 'Convite'}</p>
      <h2 className="jm-cartao-titulo" id={idDoTitulo}>
        {desafiante ? `Desafio para ${nomeDoJogo}` : `${de} te desafia para ${nomeDoJogo}`}
      </h2>
      <p className="jm-cartao-texto">{textoDoConfronto(jogo, nomes)}</p>
      {dupla !== null && <p className="jm-cartao-detalhe">Sua dupla: {dupla}</p>}
      {robos > 0 && <p className="jm-cartao-detalhe">Com {plural(robos, 'robô', 'robôs')} na mesa.</p>}
      {regras !== '' && <p className="jm-cartao-detalhe">Regras: {regras}.</p>}
      {desafiante ? (
        <>
          <p className="jm-cartao-detalhe" aria-live="polite">
            {respostas === undefined ? `Esperando ${juntarNomes(outros)} responder.` : textoDasRespostas(nomes, respostas, cairam)}
          </p>
          {soCom.length > 0 && (
            <p className="jm-cartao-detalhe">
              {possiveis === undefined ? '' : `${nomeDoJogo} é para ${possiveis} pessoas. `}
              Escolha com quem jogar{onChamar === undefined ? '' : ' ou chame outra pessoa'}.
            </p>
          )}
          {onChamar !== undefined && livres !== undefined && (
            <div className="jm-chamar" role="group" aria-label="Quem está livre">
              {livres.length === 0 && <p className="jm-cartao-detalhe">Ninguém livre para chamar agora.</p>}
              {livres.map((p) => (
                <button key={p.ref} type="button" className="jm-btn" onClick={umaVez(() => onChamar(p.ref))}>
                  Chamar {p.nome}
                </button>
              ))}
            </div>
          )}
          <div className="jm-acoes">
            {soCom.map((l) => (
              <button key={l} type="button" className="jm-btn jm-btn--primario" onClick={umaVez(() => onJogarCom?.(l))}>
                Jogar com {nomeDoLugar(nomes, l)}
              </button>
            ))}
            {onComecar !== undefined && (
              <button type="button" className={classes('jm-btn', (alguemAceitou || !esperando) && 'jm-btn--primario')} onClick={umaVez(onComecar)}>
                {alguemAceitou ? 'Começar com quem aceitou' : 'Começar sem convidados'}
              </button>
            )}
            {onChamar !== undefined && livres === undefined && (
              <button type="button" className="jm-btn" onClick={umaVez(() => onChamar())}>
                Chamar outra pessoa
              </button>
            )}
            <button type="button" className="jm-btn" onClick={umaVez(onCancelar)}>
              Cancelar
            </button>
          </div>
        </>
      ) : (
        <div className="jm-acoes">
          <button type="button" className="jm-btn jm-btn--primario" onClick={umaVez(onAceitar)}>
            Aceitar
          </button>
          <button type="button" className="jm-btn" onClick={umaVez(onRecusar)}>
            Recusar
          </button>
        </div>
      )}
    </div>
  )
}
