/** O que todo passo do mestre acerta no mapa, na cena aberta (`withHistory`) e na de fundo (`passoNaCenaDeFundo`). */
import { comLagosPresosAsSalas } from '../../lib/agua/enchente'
import { comOsFiosNosPostes } from '../../lib/mobilia/fiosComOsPostes'
import { sincronizarParedesDosDesenhos } from '../../lib/paredesPresas'
import { pecasPorCimaDaPintura } from '../../lib/pinturaDeCima'
import { comPedacosSeguidos } from '../../lib/vida/gente/pedaco'
import { comAsCasasSeguidas } from '../../regras/cidade/casasSeguidas'
import { comMoradiaSeguida } from '../../regras/moradia/seguir'
import { comORelevoSeguido } from '../../regras/relevo/noMapa'
import type { MapData } from '../../types/map'

/**
 * As paredes presas aos desenhos, o lago preso à sala, o FIO ESTICADO que segue o poste, a CASA QUE SEGUE AS PAREDES
 * (os moradores ficam com o espaço que mudou), a casa aberta da cidade e o pedaço da gente, que seguem a sala, e o relevo, que ergue inteira a sala
 * cortada por uma beira: tudo no mesmo desfazer do passo. Por último, a peça de Chão nova fica por cima da pintura e do piso da
 * caverna que já estavam ali.
 */
export function comOsAcertosDoPasso(antes: MapData, depois: MapData): MapData {
  return pecasPorCimaDaPintura(antes, comORelevoSeguido(antes, comAsCasasSeguidas(antes, comMoradiaSeguida(antes, comPedacosSeguidos(antes, comOsFiosNosPostes(antes, comLagosPresosAsSalas(antes, sincronizarParedesDosDesenhos(antes, depois))))))))
}
