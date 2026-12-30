import { useState } from 'react'
import { vehicleOf } from '../../lib/vehicle'
import { temCorpo } from '../../regras/veiculo/corpo'
import { porOndeDesce } from '../../regras/veiculo/embarque'
import { estaNoAr, podeVoar } from '../../regras/veiculo/noAr'
import { alturaDaFicha } from '../../regras/movimento/altura'
import { danoDaQueda } from '../../regras/veiculo/queda'
import { avisarQueda } from '../../stores/avisoDaQueda'
import { useAdventureStore } from '../../stores/adventureStore'
import { veiculoNoPainel } from '../../stores/aventura/fatiaDoMapaDeDentro'
import { useDonosDasFichasStore } from '../../stores/donosDasFichasStore'
import { useMapStore } from '../../stores/mapStore'
import type { Token } from '../../types/map'
import { TokenVehicleControls, type TokenVehicleControlsProps } from '../TokenVehicleControls'
import { AparenciaDoVeiculo } from './AparenciaDoVeiculo'
import { CaixaDePergunta } from './CaixaDePergunta'
import { CanhoesDoVeiculo } from './CanhoesDoVeiculo'
import { GuindasteDoVeiculo } from './GuindasteDoVeiculo'
import { LuzesDoVeiculo } from './LuzesDoVeiculo'
import { MapaDeDentroDoVeiculo } from './MapaDeDentroDoVeiculo'
import { QuemDirige } from './QuemDirige'
import { SoNaAgua } from './SoNaAgua'
import { VirarObjeto } from './VirarVeiculo'
import { VooDoVeiculo } from './VooDoVeiculo'

export interface VeiculoDaFichaProps extends Omit<TokenVehicleControlsProps, 'vehicle' | 'dentro'> {
  /** O arquivo do mapa solto: com ele, "Criar mapa de dentro" faz do mapa uma aventura, como o "+ Nova cena". */
  caminhoDoMapa?: string | null
}

/**
 * O cartão VEÍCULO da ficha: os lugares e quem vai por fora (`TokenVehicleControls`) e, ligado, o mapa de dentro com quem está
 * lá. A lotação é uma conta só para as duas partes, refeita a cada mudança de qualquer cena. No que voa entram a altura e a aparência, e
 * tirar alguém de bordo sem escada nem torre pergunta antes: ela cai.
 */
export function VeiculoDaFicha({ token, caminhoDoMapa = null, onPassengerChange, ...controles }: VeiculoDaFichaProps & { token: Token }) {
  const map = useMapStore((estado) => estado.map)
  const adventure = useAdventureStore((estado) => estado.adventure)
  const activeSceneId = useAdventureStore((estado) => estado.activeSceneId)
  const cache = useAdventureStore((estado) => estado.cache)
  const pasta = useAdventureStore((estado) => estado.pasta)
  // Dar uma ficha a um jogador muda quem ocupa lugar.
  useDonosDasFichasStore((estado) => estado.posse)
  const painel = veiculoNoPainel({ adventure, activeSceneId, cache, pasta }, map, token.id)
  const [vaiCair, setVaiCair] = useState<string | null>(null)
  const voa = temCorpo(token) && podeVoar(token) ? token : null
  const cairia = estaNoAr(token) && porOndeDesce(map, token) === null
  const altura = alturaDaFicha(token)
  const temMapa = painel !== null && painel.dentro !== null
  return (
    <>
      <TokenVehicleControls key={token.id} vehicle={vehicleOf(token)} dentro={temMapa ? painel.lotacao.dentro.filter((quem) => quem.conta).length : undefined} onPassengerChange={(id, aBordo) => (!aBordo && cairia ? setVaiCair(id) : onPassengerChange(id, aBordo))} {...controles} />
      {vaiCair !== null && (
        <CaixaDePergunta
          titulo={`${map.tokens.find(({ id }) => id === vaiCair)?.name || 'Esta ficha'} vai cair`}
          texto={`O veículo está a ${altura === 1 ? 'uma casa' : `${altura} casas`} de altura, sem escada nem torre por perto. A ficha chega ao chão Caída, e o dano é com você.`}
          fazer="Tirar mesmo assim"
          responder={(tira) => {
            setVaiCair(null)
            if (!tira) return
            onPassengerChange(vaiCair, false)
            // O mapa de agora, com ela já no chão; a altura e o dano são os do veículo de antes do passo.
            const { map: agora } = useMapStore.getState()
            avisarQueda(agora, { tokenId: vaiCair, nome: agora.tokens.find(({ id }) => id === vaiCair)?.name.trim() ?? '', casas: altura, dano: danoDaQueda(token) })
          }}
        />
      )}
      {painel !== null && voa !== null && <VooDoVeiculo token={voa} />}
      {painel !== null && <QuemDirige token={token} painel={painel} />}
      {painel !== null && voa === null && <SoNaAgua token={token} />}
      {painel !== null && <MapaDeDentroDoVeiculo key={`dentro-${token.id}`} token={token} painel={painel} caminhoDoMapa={caminhoDoMapa} />}
      {voa !== null && <GuindasteDoVeiculo key={`guindaste-${token.id}`} token={voa} />}
      {voa !== null && <CanhoesDoVeiculo key={`canhoes-${token.id}`} token={voa} />}
      {voa !== null && <AparenciaDoVeiculo key={`cara-${token.id}`} token={voa} />}
      {token.corpo !== undefined && <LuzesDoVeiculo key={`luzes-${token.id}`} tokenId={token.id} objeto={token.corpo.objeto} />}
      {token.corpo !== undefined && <VirarObjeto key={`objeto-${token.id}`} token={token} />}
    </>
  )
}
