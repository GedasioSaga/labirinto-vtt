import { useId } from 'react'
import { rastroDaFicha, rastrosDe } from '../../regras/rastros'
import { useMapStore } from '../../stores/mapStore'
import type { Token } from '../../types/map'
import type { CartaoDoToken } from '../livro/FichaDoToken'
import { fraseDoRastro, NOME_DO_RASTRO, RASTROS_DA_FICHA } from './rotulosDoRastro'
import './rastro.css'

/** O rastro DESTA ficha (23/12/2026): "colocar só um NPC em específico com rastro". */
export function RastroDaFichaControls({ token }: { token: Token }) {
  const rastros = useMapStore((s) => s.map.rastros)
  const mudar = useMapStore((s) => s.mudarRastroDasFichas)
  const mudarRastros = useMapStore((s) => s.mudarRastros)
  const id = useId()
  const cena = rastrosDe(rastros)
  const rastro = rastroDaFicha(token)
  return (
    <div className="lb-field lb-rastro">
      <span className="lb-label" id={`${id}-rastro`}>
        Rastro desta ficha
      </span>
      <div className="lb-seg" role="radiogroup" aria-labelledby={`${id}-rastro`} aria-describedby={`${id}-frase`}>
        {RASTROS_DA_FICHA.map((opcao) => (
          <button key={opcao} type="button" role="radio" aria-checked={opcao === rastro} className="lb-seg__option" onClick={() => mudar([token.id], opcao)}>
            {NOME_DO_RASTRO[opcao]}
          </button>
        ))}
      </div>
      <p className="lb-rastro__frase" id={`${id}-frase`}>
        {fraseDoRastro(rastro, cena)}
      </p>
      {!cena.ligado && rastro !== 'nunca' && (
        <button type="button" className="lb-btn lb-btn--ghost" onClick={() => mudarRastros({ ligado: true })}>
          Ligar os rastros da cena
        </button>
      )}
    </div>
  )
}

/** O cartão "Rastro" da ficha do token. */
export function cartaoDoRastro(token: Token): CartaoDoToken[] {
  const rastro = rastroDaFicha(token)
  return [
    {
      id: 'rastro',
      rotulo: 'Rastro',
      icone: 'pegadas',
      resumo: NOME_DO_RASTRO[rastro],
      ligado: rastro !== 'cena',
      corpo: <RastroDaFichaControls token={token} />,
    },
  ]
}
