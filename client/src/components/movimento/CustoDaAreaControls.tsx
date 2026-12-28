import { useRef } from 'react'
import { FAIXA_DO_CUSTO_DA_AREA } from '../../regras/movimento/leitura'
import { numeroDeCasas } from '../../regras/movimento/rotulo'
import { useMapStore } from '../../stores/mapStore'
import { ControleParado } from '../controleParado/ControleParado'
import { Toggle } from '../Toggle'
import { CampoDeCasas } from './CampoDeCasas'
import './movimento.css'

/** "Terreno difícil" da área: quantas casas custa cada casa andada (22/12/2026, item 22). */
export function CustoDaAreaControls({ regiaoId, custo }: { regiaoId: string; custo: number | undefined }) {
  const mudar = useMapStore((s) => s.mudarCustoDaArea)
  const cenaCobra = useMapStore((s) => s.map.movement?.terreno !== undefined)
  const campo = useRef<HTMLDivElement>(null)
  const ligarNaCena = () => {
    const { map, setMovementRules } = useMapStore.getState()
    setMovementRules({ ...map.movement, terreno: {} })
  }
  return (
    <div ref={campo} className="lb-movimento">
      <Toggle label="Terreno difícil" checked={custo !== undefined} onChange={(ligado) => mudar(regiaoId, ligado ? FAIXA_DO_CUSTO_DA_AREA.padrao : null)} />
      {custo !== undefined && (
        <>
          <CampoDeCasas
            rotulo="Cada casa custa"
            valor={custo}
            minimo={FAIXA_DO_CUSTO_DA_AREA.minimo}
            maximo={FAIXA_DO_CUSTO_DA_AREA.maximo}
            passo={0.5}
            onChange={(novo) => mudar(regiaoId, novo, `custo:${regiaoId}`)}
          />
          {!cenaCobra && (
            <ControleParado botao="Ligar agora" aoResolver={ligarNaCena} controle={campo}>
              Não vale agora: "Terreno custa mais" está desligado neste mapa.
            </ControleParado>
          )}
          <p className="lb-movimento__frase">
            {cenaCobra && `Andar 1 casa aqui gasta ${numeroDeCasas(custo)} do passo. Quem voa não paga. `}
            Os triângulos no mapa só você vê.
          </p>
        </>
      )}
    </div>
  )
}
