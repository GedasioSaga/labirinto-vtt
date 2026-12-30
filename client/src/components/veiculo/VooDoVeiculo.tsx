import { useId } from 'react'
import { maxStepOf } from '../../lib/movementRules'
import { PASSO_DO_VOO_MAX } from '../../lib/vehicle'
import { temEscadaDeCorda } from '../../lib/mobilia/dirigivel'
import { COMO_VOLTA_A_VOAR, estaCaido, POR_QUE_NAO_SOBE } from '../../regras/veiculo/caido'
import type { FichaComCorpo } from '../../regras/veiculo/corpo'
import { NOMES_DOS_NIVEIS, ROTULO_DO_NIVEL, nivelDe, type NivelDoVoo } from '../../regras/veiculo/noAr'
import { AVISO_DO_POUSO, porQueNaoPousa } from '../../regras/veiculo/pouso'
import { useMapStore } from '../../stores/mapStore'
import type { Token } from '../../types/map'
import { CampoFaixa } from '../grimorio/CampoFaixa'
import { Toggle } from '../Toggle'
import '../TokenControls.css'

/** O que muda em cada altura, para quem nunca pôs um dirigível no mapa. */
function oQueMuda(nivel: NivelDoVoo, comEscada: boolean): string {
  if (nivel === 'pousado') return 'No chão ele barra a passagem de quem joga, como um navio parado.'
  if (nivel === 'alto') return 'Passa por cima de tudo. Só uma torre de atracar o alcança; quem descer sem ela cai.'
  return comEscada ? 'Passa por cima de tudo, e a escada de corda chega ao chão.' : 'Passa por cima de tudo. Sem a escada de corda, só uma torre de atracar o alcança.'
}

/** NO AR (30/12/2026), no cartão Veículo do que voa: a altura, a velocidade e quem muda a altura. A mesma altura da alça sobre o mapa. */
export function VooDoVeiculo({ token }: { token: Token & FichaComCorpo }) {
  const id = useId()
  const map = useMapStore((estado) => estado.map)
  const agora = nivelDe(token)
  const caido = estaCaido(token)
  const naoPousa = agora === 'pousado' ? null : porQueNaoPousa(map, token)
  const passo = token.veiculo?.voo?.passo ?? 0
  return (
    <section className="lb-section">
      <div className="lb-field">
        <span className="lb-label">Altura</span>
        <div className="lb-seg" role="radiogroup" aria-label="Altura do veículo" aria-describedby={id}>
          {NOMES_DOS_NIVEIS.map((nivel) => (
            <button key={nivel} type="button" role="radio" aria-checked={nivel === agora} disabled={caido && nivel !== 'pousado'} className="lb-seg__option" onClick={() => useMapStore.getState().mudarAlturaDoVeiculo(token.id, nivel)}>
              {ROTULO_DO_NIVEL[nivel]}
            </button>
          ))}
        </div>
        <p className="lb-field__hint" id={id}>
          {caido && `${POR_QUE_NAO_SOBE} ${COMO_VOLTA_A_VOAR} `}
          {oQueMuda(agora, temEscadaDeCorda(token.corpo.objeto))}
          {naoPousa !== null && ` ${AVISO_DO_POUSO[naoPousa]}: quem dirige não pousa aqui, você pousa.`}
        </p>
      </div>
      <CampoFaixa
        rotulo="Velocidade"
        valor={passo}
        min={0}
        max={PASSO_DO_VOO_MAX}
        formatar={(casas) => (casas === 0 ? 'a de sempre' : `+${casas} ${casas === 1 ? 'casa' : 'casas'}`)}
        falar={(casas) => (casas === 0 ? 'a de sempre' : `${casas} ${casas === 1 ? 'casa' : 'casas'} a mais em cada movimento`)}
        onChange={(casas) => useMapStore.getState().mudarVoo(token.id, { passo: casas })}
      />
      {maxStepOf(map) === null && <p className="lb-field__hint">Neste mapa todos andam livres: a velocidade só se nota com um “Passo máximo (casas)” nas configurações do mapa.</p>}
      <Toggle label="Só o mestre muda a altura" checked={token.veiculo?.voo?.soOMestre === true} onChange={(liga) => useMapStore.getState().mudarVoo(token.id, { soOMestre: liga })} />
    </section>
  )
}
