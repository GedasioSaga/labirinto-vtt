import { useId } from 'react'
import type { IdDoJogo, OpcoesDaPartida } from '../../lib/jogosDeMesa/index'
import type { RespostaAoConvite } from '../../net/protocoloDoJogoDeMesa'
import { jogaEmDupla, juntarNomes, NOME_DO_JOGO, nomeDoLugar, textoDasRegras, textoDasRespostas, textoDoConfronto } from './comum'
import './mesa.css'

/**
 * Cartão do convite para um jogo de mesa (`jogoDeMesa.convite`), igual no
 * jogador e no mestre. Quem é convidado vê quem desafia, o jogo e os lugares
 * (as duplas no dominó a 4) e responde Aceitar ou Recusar. Quem desafiou
 * recebe o mesmo convite com `lugar` 0: espera os outros e pode Cancelar. Com
 * três ou mais ele lê quem já respondeu e, se der o número do jogo, começa com
 * quem aceitou.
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
  /** Só para quem desafiou, com três ou mais: o que cada lugar respondeu. */
  respostas?: readonly RespostaAoConvite[]
  /** Ausente = ainda não dá para começar com quem aceitou. */
  onComecar?: () => void
  onAceitar: () => void
  onRecusar: () => void
  onCancelar: () => void
}

export function CartaoDeConvite({ jogo, de, nomes, lugar, opcoes, respostas, onComecar, onAceitar, onRecusar, onCancelar }: PropsDoConvite) {
  // Id próprio de cada cartão: o mestre pode ter vários empilhados, e cada diálogo se chama pelo título dele.
  const idDoTitulo = useId()
  const nomeDoJogo = NOME_DO_JOGO[jogo]
  const desafiante = lugar === 0
  const outros = nomes.filter((_, l) => l !== 0)
  const dupla = jogaEmDupla(jogo, nomes.length) ? nomeDoLugar(nomes, (lugar + 2) % nomes.length) : null
  const regras = textoDasRegras(jogo, opcoes)

  return (
    <div className="jm-raiz jm-cartao" role="dialog" aria-labelledby={idDoTitulo}>
      <p className="jm-cartao-rotulo">{desafiante ? 'Seu desafio' : 'Convite'}</p>
      <h2 className="jm-cartao-titulo" id={idDoTitulo}>
        {desafiante ? `Desafio para ${nomeDoJogo}` : `${de} te desafia para ${nomeDoJogo}`}
      </h2>
      <p className="jm-cartao-texto">{textoDoConfronto(jogo, nomes)}</p>
      {dupla !== null && <p className="jm-cartao-detalhe">Sua dupla: {dupla}</p>}
      {regras !== '' && <p className="jm-cartao-detalhe">Regras: {regras}.</p>}
      {desafiante ? (
        <>
          <p className="jm-cartao-detalhe" aria-live="polite">
            {respostas === undefined ? `Esperando ${juntarNomes(outros)} responder.` : textoDasRespostas(nomes, respostas)}
          </p>
          <div className="jm-acoes">
            {onComecar !== undefined && (
              <button type="button" className="jm-btn jm-btn--primario" onClick={onComecar}>
                Começar com quem aceitou
              </button>
            )}
            <button type="button" className="jm-btn" onClick={onCancelar}>
              Cancelar
            </button>
          </div>
        </>
      ) : (
        <div className="jm-acoes">
          <button type="button" className="jm-btn jm-btn--primario" onClick={onAceitar}>
            Aceitar
          </button>
          <button type="button" className="jm-btn" onClick={onRecusar}>
            Recusar
          </button>
        </div>
      )}
    </div>
  )
}
