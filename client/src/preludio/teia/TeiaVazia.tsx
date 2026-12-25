interface TeiaVaziaProps {
  /** Quantos verbetes poderiam vir para a parede. */
  candidatos: number
  editavel: boolean
  aoLigar: () => void
  aoCriarPersonagem: () => void
}

/** A PAREDE DE QUEM NUNCA LIGOU NINGUÉM: mostra como fica, diz de onde vêm os fios e dá o primeiro passo. */
export function TeiaVazia({ candidatos, editavel, aoLigar, aoCriarPersonagem }: TeiaVaziaProps) {
  const poucos = candidatos < 2
  return (
    <div className="tp-vazia" data-por-cima="">
      <svg className="tp-vazia__desenho" viewBox="0 0 360 170" aria-hidden="true" focusable="false">
        <path className="tp-fio tp-cor--verde tp-fio--firme" d="M70 52Q175 74 284 44" />
        <path className="tp-fio tp-cor--vermelho tp-fio--firme" d="M284 44Q262 112 190 128" />
        <path className="tp-fio tp-cor--ouro tp-fio--firme tp-fio--secreto" d="M70 52Q110 112 190 128" />
        <g className="tp-vazia__rosto">
          <circle cx="70" cy="48" r="27" />
          <circle cx="284" cy="42" r="27" />
          <circle cx="190" cy="126" r="27" />
          <path d="M62 60c1-7 15-7 16 0M70 50a6 6 0 1 0 0-12 6 6 0 0 0 0 12M276 54c1-7 15-7 16 0M284 44a6 6 0 1 0 0-12 6 6 0 0 0 0 12M182 138c1-7 15-7 16 0M190 128a6 6 0 1 0 0-12 6 6 0 0 0 0 12" />
        </g>
        <g className="tp-vazia__tipo">
          <text x="176" y="52">
            aliado de
          </text>
          <text x="274" y="106">
            inimigo de
          </text>
          <text x="96" y="118">
            segredo
          </text>
        </g>
      </svg>
      <h2 className="tp-vazia__titulo">Quem conhece quem</h2>
      <p className="tp-vazia__texto">Personagens, facções e lugares viram rostos numa parede, com fios entre os que se ligam. A ligação é uma só: a que você fizer aqui aparece na página de cada um e nos quadros, e a de lá aparece aqui.</p>
      {editavel && (
        <button type="button" className="gr-bt gr-bt--primario" onClick={poucos ? aoCriarPersonagem : aoLigar}>
          {poucos ? 'Criar um personagem' : 'Ligar os dois primeiros'}
        </button>
      )}
      <p className="tp-vazia__pe">{poucos ? 'A parede precisa de pelo menos dois. Depois é só puxar um fio de um ao outro.' : 'Ou arraste rostos da lista ao lado e puxe um fio de um ao outro.'}</p>
    </div>
  )
}
