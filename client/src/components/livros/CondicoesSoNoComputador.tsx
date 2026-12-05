import { useId, useSyncExternalStore } from 'react'
import { catalogoCheio, condicoesSoNoComputador, useCondicoesPropriasStore } from '../../stores/condicoesPropriasStore'
import { useToastStore } from '../../stores/toastStore'
import './condicoesSoNoComputador.css'

/**
 * CONDIÇÕES ESCONDIDAS (pedido de 04/12/2026: "eu tinha feito uma condição chamado Agarrado, você excluiu?"): com uma
 * campanha (pasta) aberta, as condições que estão na lista deste computador e não nela aparecem aqui, com o "Trazer"
 * de cada uma e o de todas. O nome que a campanha já tem com outro id é conflito: aparece, mas não vem. A lista do
 * computador continua igual (é a do mapa solto). Sem nada de fora, nada aparece.
 */
export function CondicoesSoNoComputador() {
  const idBase = useId()
  const { faltam, conflitos } = useSyncExternalStore(useCondicoesPropriasStore.subscribe, condicoesSoNoComputador, condicoesSoNoComputador)
  const total = faltam.length + conflitos.length
  if (total === 0) return null

  const trazer = (ids: readonly string[]) => {
    if (useCondicoesPropriasStore.getState().trazerDoComputador(ids)) return
    const cheio = catalogoCheio(useCondicoesPropriasStore.getState().catalogo)
    useToastStore.getState().push('error', cheio ?? 'Não deu para trazer: confira se a condição já está nesta campanha.')
  }

  return (
    <section className="cdl-pc" aria-labelledby={`${idBase}-tit`}>
      <h3 className="cdl-pc__tit" id={`${idBase}-tit`}>
        {total === 1 ? '1 condição está neste computador e não nesta campanha' : `${total} condições estão neste computador e não nesta campanha`}
      </h3>
      <p className="cdl-pc__sub">Foram criadas com o mapa solto, na lista deste computador. Traga para usar nesta campanha; a lista do computador fica como está.</p>
      <ul className="cdl-pc__lista">
        {faltam.map((condicao) => (
          <li key={condicao.id} className="cdl-pc__item">
            <span className="cdl-pc__nome">{condicao.nome}</span>
            <button type="button" className="mu-bt mu-bt--p" aria-label={`Trazer ${condicao.nome}`} onClick={() => trazer([condicao.id])}>
              Trazer
            </button>
          </li>
        ))}
        {conflitos.map((condicao) => (
          <li key={condicao.id} className="cdl-pc__item">
            <span className="cdl-pc__nome">{condicao.nome}</span>
            <span className="cdl-pc__conflito">{`Esta campanha já tem uma «${condicao.nome}»: a do computador não vem.`}</span>
          </li>
        ))}
      </ul>
      {faltam.length > 0 && (
        <button type="button" className="mu-bt mu-bt--primario mu-bt--p" onClick={() => trazer(faltam.map((condicao) => condicao.id))}>
          Trazer para esta campanha
        </button>
      )}
    </section>
  )
}
