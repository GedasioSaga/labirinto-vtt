interface LinhaVaziaProps {
  /** "One Piece", ou "sem campanha". */
  campanha: string
  editavel: boolean
  aoEscrever: () => void
  aoCriarEra: () => void
}

/** Um pedaço de linha inventado, só para mostrar o que esta página faz. */
const AMOSTRA = [
  { ano: '1382', titulo: 'A cidade é fundada', quem: 'Rei Alvo' },
  { ano: '1520', titulo: 'O farol apaga', quem: 'Porto Cinza' },
  { ano: '1522', titulo: 'O grupo chega à ilha', quem: 'Os jogadores' },
] as const

/**
 * A LINHA DO TEMPO DE QUEM NUNCA ESCREVEU NADA: diz para que serve, mostra como
 * fica e dá o primeiro passo. O primeiro evento já nasce com uma era
 * ("Era atual"), que se renomeia depois com um clique: ninguém precisa entender
 * de eras antes de escrever.
 */
export function LinhaVazia({ campanha, editavel, aoEscrever, aoCriarEra }: LinhaVaziaProps) {
  return (
    <section className="lt-vazia" aria-labelledby="lt-vazia-titulo">
      <div className="lt-vazia__texto">
        <h3 id="lt-vazia-titulo" className="lt-vazia__titulo">
          O que já aconteceu em {campanha}, em ordem
        </h3>
        <p className="lt-vazia__explica">Cada evento tem um ano, uma frase e quem esteve lá. Serve para não se contradizer no meio da sessão: quem morreu antes da guerra, há quanto tempo o farol apagou, em que ano o grupo chegou.</p>
        <p className="lt-vazia__explica">Só você vê esta página. O que você anotar numa sessão também pode vir para cá, com "Para a linha do tempo".</p>
        {editavel && (
          <div className="lt-vazia__passos">
            <button type="button" className="gr-bt gr-bt--primario" onClick={aoEscrever}>
              Escrever o primeiro evento
            </button>
            <button type="button" className="gr-bt gr-bt--fantasma" onClick={aoCriarEra}>
              Criar as eras primeiro
            </button>
          </div>
        )}
      </div>
      <figure className="lt-amostra" aria-hidden="true">
        <figcaption className="lt-amostra__rotulo">Exemplo</figcaption>
        {AMOSTRA.map(({ ano, titulo, quem }) => (
          <div key={ano} className="lt-amostra__linha">
            <span className="lt-amostra__ano">{ano}</span>
            <span className="lt-amostra__fato">
              {titulo}
              <span className="lt-amostra__quem">{quem}</span>
            </span>
          </div>
        ))}
      </figure>
    </section>
  )
}
