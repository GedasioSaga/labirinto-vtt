import { AlcaDaAltura } from '../components/veiculo/AlcaDaAltura'
import { selectionSingle } from '../lib/selectionModel'
import { COMO_VOLTA_A_VOAR, estaCaido, POR_QUE_NAO_SOBE } from '../regras/veiculo/caido'
import { temCorpo, type FichaComCorpo } from '../regras/veiculo/corpo'
import { nivelDe, podeVoar } from '../regras/veiculo/noAr'
import { AVISO_DO_POUSO, porQueNaoPousa } from '../regras/veiculo/pouso'
import type { MapStoreState } from '../stores/mapa/estado'
import { useMapStore } from '../stores/mapStore'
import type { Token } from '../types/map'

const MAPA_DO_MESTRE = '.lb-editor__canvas canvas[data-camera]'

/** O que voa e está escolhido sozinho; `null` = nada, outra coisa, ou ele está travado. */
function oQueVoaEscolhido({ selection, map }: MapStoreState): (Token & FichaComCorpo) | null {
  const item = selectionSingle(selection)
  const ficha = item?.kind === 'token' ? map.tokens.find(({ id }) => id === item.id) : undefined
  return ficha !== undefined && temCorpo(ficha) && podeVoar(ficha) && ficha.locked !== true ? ficha : null
}

/** A ALÇA DA ALTURA no mapa do mestre, ao lado do dirigível, do balão ou do planador escolhido. */
export function AlcaDaAlturaNoEditor() {
  const veiculo = useMapStore(oQueVoaEscolhido)
  return veiculo === null ? null : <Alca key={veiculo.id} veiculo={veiculo} />
}

function Alca({ veiculo }: { veiculo: Token & FichaComCorpo }) {
  const map = useMapStore((estado) => estado.map)
  const agora = nivelDe(veiculo)
  const porque = agora === 'pousado' ? null : porQueNaoPousa(map, veiculo)
  return (
    <AlcaDaAltura
      seletorDoMapa={MAPA_DO_MESTRE}
      veiculo={veiculo}
      grid={map.grid}
      agora={agora}
      mudar={(nivel) => useMapStore.getState().mudarAlturaDoVeiculo(veiculo.id, nivel)}
      aviso={porque === null ? null : AVISO_DO_POUSO[porque]}
      noChao={estaCaido(veiculo) ? `${POR_QUE_NAO_SOBE} ${COMO_VOLTA_A_VOAR}` : null}
    />
  )
}
