import { lerVerbeteDeNovo } from './cenarioNaTela'
import { useVerbetesNaTela } from './verbetesNaTela'
import './OQueVoceJaSabe.css'

/**
 * O QUE VOCÊ JÁ SABE, no alto de "Minhas pistas" (24/12/2026): as pessoas e os
 * lugares que o mestre revelou a ela, o mais novo em cima. Tocar abre o cartão
 * outra vez. Ocultado pelo mestre, sai daqui na hora.
 */
export function OQueVoceJaSabe() {
  const verbetes = useVerbetesNaTela((estado) => estado.verbetes)
  if (verbetes.length === 0) return null
  return (
    <section className="pp-place-clues" aria-label="O que você já sabe">
      <h3 className="pp-subheading">O que você já sabe</h3>
      <ol className="pp-clues">
        {[...verbetes].reverse().map((verbete) => (
          <li key={verbete.id}>
            <button type="button" className="pp-clues__item pp-sabe" onClick={() => lerVerbeteDeNovo(verbete)}>
              {verbete.imagem === undefined ? <span className="pp-sabe__retrato" aria-hidden="true" /> : <img className="pp-sabe__retrato" src={verbete.imagem} alt="" />}
              <span className="pp-sabe__textos">
                <span className="pp-clues__title">{verbete.nome === '' ? 'Sem nome' : verbete.nome}</span>
                {verbete.texto !== '' && <span className="pp-sabe__resumo">{verbete.texto}</span>}
              </span>
            </button>
          </li>
        ))}
      </ol>
    </section>
  )
}
