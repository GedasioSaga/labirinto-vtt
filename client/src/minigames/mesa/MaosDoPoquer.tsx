import type { CSSProperties, RefObject } from 'react'
import { lerCartaFrancesa } from '../../lib/jogosDeMesa/frances'
import { classes } from '../../lib/primitivosDaTela'
import { MAOS_DE_EXEMPLO } from '../../regras/cassino/poquer/maosDeExemplo'
import { NAIPE_NA_TELA, SimboloDoNaipe } from './cartaFrancesa'
import './maosDoPoquer.css'

/**
 * "QUAL MÃO GANHA": as dez mãos do pôquer, da mais forte para a mais fraca, com um exemplo de cada. Abre ao lado da mesa,
 * e a janela cresce para caber: a mesa não encolhe e nenhuma carta fica tapada. É a mesma para o mestre e para o jogador.
 */

/** O botão discreto no canto da mesa. Em duas linhas: com nove na mesa, o canto só tem esta largura. */
export function BotaoDasMaos({ aberta, controla, botao, onClick }: { aberta: boolean; controla: string; botao: RefObject<HTMLButtonElement | null>; onClick: () => void }) {
  return (
    <button type="button" className="pq-ver-maos" ref={botao} aria-label="Qual mão ganha" title="Qual mão ganha" aria-expanded={aberta} aria-controls={aberta ? controla : undefined} onClick={onClick}>
      <svg viewBox="0 0 20 20" aria-hidden="true">
        <path d="M3.5 5h13M3.5 10h9M3.5 15h5" />
      </svg>
      <span className="pq-ver-maos-texto">
        Qual mão
        <br />
        ganha
      </span>
    </button>
  )
}

/** Uma carta só com o valor e o naipe: neste tamanho a carta da mesa não se lê. */
function Cartinha({ carta, conta }: { carta: string; conta: boolean }) {
  const { naipe, valor } = lerCartaFrancesa(carta)
  if (naipe === null) return null
  return (
    <span className={classes('pq-cartinha', !conta && 'pq-cartinha--sobra')} style={{ '--pq-tinta': NAIPE_NA_TELA[naipe].esmalte } as CSSProperties}>
      {valor}
      <SimboloDoNaipe naipe={naipe} />
    </span>
  )
}

export function MaosDoPoquer({ id, onFechar }: { id: string; onFechar: () => void }) {
  return (
    // O foco cabe no painel: quem clica nele e aperta Esc fecha a tabela, e não o que está atrás.
    <section className="pq-maos" id={id} aria-label="Qual mão ganha" tabIndex={-1}>
      <header className="pq-maos-topo">
        <h3>Qual mão ganha</h3>
        <p>Da mais forte para a mais fraca</p>
        <button type="button" className="jm-btn-icone" aria-label="Fechar a tabela" title="Fechar (Esc)" onClick={onFechar}>
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path d="M5 5l10 10M15 5L5 15" />
          </svg>
        </button>
      </header>
      <ol className="pq-maos-lista">
        {MAOS_DE_EXEMPLO.map(({ nome, frase, cartas, contam }) => (
          <li key={nome}>
            <span className="pq-maos-nome">{nome}</span>
            <span className="pq-maos-frase">{frase}</span>
            <span className="pq-maos-cartas" aria-hidden="true">
              {cartas.map((carta, i) => (
                <Cartinha key={carta} carta={carta} conta={i < contam} />
              ))}
            </span>
          </li>
        ))}
      </ol>
    </section>
  )
}
