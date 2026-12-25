import { useState } from 'react'
import { urlDoIcone } from '../minigames/alquimia/icones'
import { CadernoParaLer } from '../minigames/alquimia/tela/CadernoParaLer'
import { contaDoCaderno } from '../regras/alquimia/bancadaLivre'
import { useCadernoNaTela } from './cadernoNaTela'
import './OQueVoceJaSabe.css'

/**
 * O CADERNO DE ALQUIMIA em "Minhas pistas" (25/12/2026): o que o grupo já descobriu na mesa Livre, para ler longe dela. Uma linha só,
 * que abre o caderno inteiro; sem nenhuma página, não aparece.
 */
export function CadernoDeAlquimia() {
  const caderno = useCadernoNaTela((estado) => estado.caderno)
  const [aberto, setAberto] = useState(false)
  if (caderno === null || caderno.paginas.length === 0) return null
  const { achadas, total } = contaDoCaderno(caderno)
  const { forma, cor } = caderno.paginas[0]
  return (
    <section className="pp-place-clues" aria-label="Caderno de alquimia">
      <h3 className="pp-subheading">Caderno de alquimia</h3>
      <button type="button" className="pp-clues__item pp-sabe" aria-haspopup="dialog" onClick={() => setAberto(true)}>
        <img className="pp-sabe__retrato" src={urlDoIcone(forma, cor)} alt="" />
        <span className="pp-sabe__textos">
          <span className="pp-clues__title">Misturas do grupo</span>
          <span className="pp-sabe__resumo">{achadas} de {total} páginas descobertas</span>
        </span>
      </button>
      {aberto && <CadernoParaLer caderno={caderno} aoFechar={() => setAberto(false)} />}
    </section>
  )
}
