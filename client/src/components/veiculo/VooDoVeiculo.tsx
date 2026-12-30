import { useId } from 'react'
import { maxStepOf } from '../../lib/movementRules'
import { PASSO_DO_VOO_MAX } from '../../lib/vehicle'
import { temEscadaDeCorda } from '../../lib/mobilia/dirigivel'
import { COMO_VOLTA_A_VOAR, estaCaido, POR_QUE_NAO_SOBE } from '../../regras/veiculo/caido'
import type { FichaComCorpo } from '../../regras/veiculo/corpo'
import { NIVEIS, NOMES_DOS_NIVEIS, ROTULO_DO_NIVEL, nivelDe, type NivelDoVoo } from '../../regras/veiculo/noAr'
import { AVISO_DO_POUSO, porQueNaoPousa } from '../../regras/veiculo/pouso'
import { DANO_POR_CASA, quedaDoVeiculo } from '../../regras/veiculo/queda'
import { useMapStore } from '../../stores/mapStore'
import type { Token } from '../../types/map'
import { CampoFaixa } from '../grimorio/CampoFaixa'
import { Toggle } from '../Toggle'
import '../aoAcionar/aoAcionar.css'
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
  const { mudarVoo } = useMapStore.getState()
  const queda = quedaDoVeiculo(token)
  const quedaLigada = queda.desligado !== true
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
          {naoPousa !== null && ` ${AVISO_DO_POUSO[naoPousa]}. Quem dirige não pousa em cima do que vê; você pousa.`}
        </p>
      </div>
      <CampoFaixa
        rotulo="Velocidade"
        valor={passo}
        min={0}
        max={PASSO_DO_VOO_MAX}
        formatar={(casas) => (casas === 0 ? 'a de sempre' : `+${casas} ${casas === 1 ? 'casa' : 'casas'}`)}
        falar={(casas) => (casas === 0 ? 'a de sempre' : `${casas} ${casas === 1 ? 'casa' : 'casas'} a mais em cada movimento`)}
        onChange={(casas) => mudarVoo(token.id, { passo: casas })}
      />
      {maxStepOf(map) === null && <p className="lb-field__hint">Neste mapa todos andam livres: a velocidade só se nota com um “Passo máximo (casas)” nas configurações do mapa.</p>}
      <Toggle label="Só o mestre muda a altura" checked={token.veiculo?.voo?.soOMestre === true} onChange={(liga) => mudarVoo(token.id, { soOMestre: liga })} />
      <details className="lb-ao-acionar__mais">
        <summary>Mais escolhas</summary>
        <div className="lb-ao-acionar__mais-corpo">
          <Toggle label="Quem cai dele perde vida" checked={quedaLigada} describedBy={`${id}-queda`} onChange={(liga) => mudarVoo(token.id, { queda: { porCasa: queda.porCasa, ...(liga ? {} : { desligado: true }) } })} />
          <p className="lb-field__hint" id={`${id}-queda`}>
            {quedaLigada ? `Do Baixo tira ${NIVEIS.baixo * queda.porCasa}, do Alto tira ${NIVEIS.alto * queda.porCasa}. A vida só sai quando você aperta o botão do aviso.` : 'Desligado, quem cai só fica Caído, e o dano é com você.'}
          </p>
          {quedaLigada && (
            <CampoFaixa
              rotulo="Vida por casa de queda"
              valor={queda.porCasa}
              min={DANO_POR_CASA.min}
              max={DANO_POR_CASA.max}
              formatar={(vida) => `${vida}`}
              falar={(vida) => `${vida} de vida por casa`}
              onChange={(porCasa) => mudarVoo(token.id, { queda: { porCasa } })}
            />
          )}
        </div>
      </details>
    </section>
  )
}
