/**
 * QUEM VAI JUNTO com as fichas de jogador (27/12/2026): o veículo em que uma delas vai e todos a bordo, e quem uma delas leva
 * pela mão. Onde o recorte tira ficha pelo lugar (a zona oculta, a borda do mapa), esses seguem com ela: sumir só ali partiria
 * a cena no meio. Saiu de `zonaComoChao.ts`.
 */
import { quemVaiNoVagaoDelas } from '../../regras/ferrovia/naCena'
import type { MapData } from '../../types/map'
import { carrierIdOf } from '../carry'
import { passengerIdsOf } from '../vehicle'

/** `deJogador` mais quem vai com elas. Sempre um conjunto novo: quem chama pode somar os seus. */
export function comQuemVaiJunto(map: MapData, deJogador: ReadonlySet<string>): Set<string> {
  const ficam = new Set(deJogador)
  for (const t of map.tokens) {
    if (t.veiculo === undefined) continue
    const aBordo = passengerIdsOf(map, t.id)
    if (aBordo.some((id) => deJogador.has(id))) for (const id of [t.id, ...aBordo]) ficam.add(id)
  }
  for (const t of map.tokens) if (deJogador.has(carrierIdOf(t) ?? '')) ficam.add(t.id)
  return ficam
}

/**
 * O mesmo além da borda do mapa, onde vale também o trem: quem vai no mesmo vagão que uma delas segue com ela. Os outros vagões não:
 * lá fora a tela dela só mostra o vagão em que ela está.
 */
export function comQuemVaiAlemDaBorda(map: MapData, deJogador: ReadonlySet<string>): Set<string> {
  const ficam = comQuemVaiJunto(map, deJogador)
  for (const id of quemVaiNoVagaoDelas(map, ficam)) ficam.add(id)
  return ficam
}
