import { pisoDe } from '../lib/pisoDaEntidade'
import type { AcaoDoTiro } from '../net/canhaoNoHost'
import { passengerIdsOf } from '../lib/vehicle'
import { encostadaNoCanhao } from '../regras/pegaDoCanhao'
import { acharCanhao, naveDoCanhao } from '../regras/veiculo/canhoesDeBordo'
import { useAdventureStore } from '../stores/adventureStore'
import { useBatalhaDBTStore, vezTokenIdDaCenaDBT } from '../stores/batalhaDBTStore'
import { useBatalhaStore, vezTokenIdDaCena } from '../stores/batalhaStore'
import { useMapStore } from '../stores/mapStore'

/**
 * O MESTRE NO CANHÃO, NA BATALHA (25/12/2026): ele atira quando quer, mas a ficha da vez encostada no canhão é quem está
 * atirando, e a ação dela é gasta. No canhão de bordo, a ficha da vez que está a bordo. Sem ficha da vez ali, ou sem ação sobrando, o tiro sai e nada é gasto.
 */
export function gastarAAcaoDaVez(peca: string): AcaoDoTiro | undefined {
  const { map } = useMapStore.getState()
  const cena = useAdventureStore.getState().activeSceneId ?? map.id
  const vez = vezTokenIdDaCena(useBatalhaStore.getState(), cena) ?? vezTokenIdDaCenaDBT(useBatalhaDBTStore.getState(), cena)
  const canhao = acharCanhao(map, peca)
  const nave = naveDoCanhao(map, peca)
  const ficha = map.tokens.find((t) => t.id === vez)
  if (vez === null || canhao === undefined || ficha === undefined || pisoDe(ficha) !== pisoDe(canhao) || !(nave === null ? encostadaNoCanhao(canhao, ficha, map) : passengerIdsOf(map, nave.id).includes(ficha.id))) return undefined
  const loja = useBatalhaStore.getState().cenas[cena] === undefined ? useBatalhaDBTStore : useBatalhaStore
  const gasto = loja.getState().tiroDeCanhao(cena, vez, true)
  return 'recusa' in gasto || gasto.linha === null ? undefined : { cena, linha: gasto.linha }
}

/** O "Desfazer o tiro" devolve a ação de quem atirou. */
export function devolverAAcao({ cena, linha }: AcaoDoTiro): void {
  if (!useBatalhaStore.getState().desfazer(cena, linha, { tipo: 'mestre' })) useBatalhaDBTStore.getState().desfazer(cena, linha, { tipo: 'mestre' })
}
