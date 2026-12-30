import { useId } from 'react'
import { estaCaido } from '../../regras/veiculo/caido'
import type { FichaComCorpo } from '../../regras/veiculo/corpo'
import { guindasteLigado, nomeDoObjeto, oQueOGanchoErgue, PESO_DO_GUINDASTE, pesoQueErgue, porQueNaoSolta, temGuindaste } from '../../regras/veiculo/guindaste'
import { nivelDe } from '../../regras/veiculo/noAr'
import { useMapStore } from '../../stores/mapStore'
import type { Token } from '../../types/map'
import { CampoFaixa } from '../grimorio/CampoFaixa'
import { Toggle } from '../Toggle'

/** O GUINDASTE (30/12/2026), no cartão do dirigível de carga: a chave, o botão que ergue ou solta, e quanto ele ergue. Quem dirige tem o mesmo botão. */
export function GuindasteDoVeiculo({ token }: { token: Token & FichaComCorpo }) {
  const id = useId()
  const map = useMapStore((estado) => estado.map)
  if (!temGuindaste(token) || estaCaido(token)) return null
  const { mudarVoo, usarGuindaste } = useMapStore.getState()
  const ligado = guindasteLigado(token)
  const peso = pesoQueErgue(token)
  const { carga } = token.corpo
  const alvo = oQueOGanchoErgue(map, token)
  const naoSolta = porQueNaoSolta(token)
  const dica = () => {
    if (carga !== undefined) return naoSolta === null ? 'O objeto viaja no gancho e desce embaixo dele.' : `${naoSolta}.`
    if (nivelDe(token) === 'alto') return 'No Alto o gancho não chega ao chão. Desça para o Baixo ou pouse.'
    if (alvo === null) return 'Nada que ele erga a 3 casas do gancho, na popa. Travado, construção, com coisas em cima ou ligado a outra coisa do mapa não sobe.'
    return `Ergue o objeto mais perto do gancho, na popa: ${nomeDoObjeto(alvo)}.`
  }
  return (
    <section className="lb-section">
      <Toggle label="Guindaste" checked={ligado} describedBy={id} onChange={(liga) => mudarVoo(token.id, { guindaste: { peso, ...(liga ? {} : { desligado: true }) } })} />
      {ligado && (
        <>
          {carga === undefined ? (
            <button type="button" className="lb-btn" disabled={alvo === null} aria-describedby={id} onClick={() => alvo !== null && usarGuindaste(token.id, alvo.id)}>
              {alvo === null ? 'Erguer' : `Erguer: ${nomeDoObjeto(alvo)}`}
            </button>
          ) : (
            <button type="button" className="lb-btn" disabled={naoSolta !== null} aria-describedby={id} onClick={() => usarGuindaste(token.id, null)}>
              {`Soltar: ${nomeDoObjeto(carga.objeto)}`}
            </button>
          )}
          <p className="lb-field__hint" id={id}>
            {dica()}
          </p>
          <CampoFaixa
            rotulo="Ergue até"
            valor={peso}
            min={PESO_DO_GUINDASTE.min}
            max={PESO_DO_GUINDASTE.max}
            formatar={(casas) => (casas === 1 ? '1 casa' : `${casas} casas`)}
            falar={(casas) => `objetos de até ${casas === 1 ? 'uma casa' : `${casas} casas`} de área`}
            onChange={(casas) => mudarVoo(token.id, { guindaste: { peso: casas } })}
          />
        </>
      )}
    </section>
  )
}
