import { IconeDaCaixa } from './icones'

interface FluxoVazioProps {
  editavel: boolean
  aoComecar: () => void
  aoPorExemplo: () => void
}

/** A FOLHA DE QUEM NUNCA FEZ UM FLUXO: a primeira caixa já está lá, vazia, e clicar nela é começar. Em volta, o que vem depois. */
export function FluxoVazio({ editavel, aoComecar, aoPorExemplo }: FluxoVazioProps) {
  return (
    <div className="fx-vazio" data-por-cima="">
      <h2 className="fx-vazio__titulo">O que pode acontecer hoje</h2>
      <p className="fx-vazio__texto">Cada caixa é um pedaço da sessão, e as setas dizem o que leva a cada um. Só você vê.</p>
      <ol className="fx-vazio__passos">
        <li>
          <button type="button" className="fx-vazio__caixa fx-tipo--cena" disabled={!editavel} onClick={aoComecar}>
            <span className="fx-caixa__topo">
              <IconeDaCaixa tipo="cena" />
              <span className="fx-caixa__tipo">Cena</span>
            </span>
            <span className="fx-caixa__nome">Como a sessão começa?</span>
          </button>
          <span className="fx-vazio__nota">
            <strong>Clique na caixa</strong> e escreva.
          </span>
        </li>
        <li>
          <svg className="fx-vazio__fio" viewBox="0 0 60 76" aria-hidden="true" focusable="false">
            <circle cx="30" cy="10" r="8" />
            <path d="M27 9l3 3 3-3M30 19v46M24 59l6 7 6-7" />
          </svg>
          <span className="fx-vazio__nota">
            <strong>Puxe a bolinha</strong> de baixo da caixa: onde você soltar nasce a próxima.
          </span>
        </li>
        <li>
          <span className="fx-vazio__depois" aria-hidden="true">
            <IconeDaCaixa tipo="escolha" />
            <IconeDaCaixa tipo="encontro" />
            <IconeDaCaixa tipo="pista" />
          </span>
          <span className="fx-vazio__nota">
            <strong>No jogo, marque</strong> por onde o grupo passou, e a folha mostra o que vem agora.
          </span>
        </li>
      </ol>
      {editavel && (
        <button type="button" className="gr-bt gr-bt--fantasma" onClick={aoPorExemplo}>
          Pôr um exemplo pronto
        </button>
      )}
    </div>
  )
}
