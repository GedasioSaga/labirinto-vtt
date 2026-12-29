/** O que todo passo do mestre acerta no mapa, na cena aberta (`withHistory`) e na de fundo (`passoNaCenaDeFundo`). */
import { comLagosPresosAsSalas } from '../../lib/agua/enchente'
import { comOsFiosNosPostes } from '../../lib/mobilia/fiosComOsPostes'
import { sincronizarParedesDosDesenhos } from '../../lib/paredesPresas'
import { comMoradiaSeguida } from '../../regras/moradia/seguir'
import type { MapData } from '../../types/map'

/**
 * As paredes presas aos desenhos, o lago preso à sala, o FIO ESTICADO que segue o poste e a CASA QUE SEGUE AS PAREDES
 * (os moradores ficam com o espaço que mudou): tudo no mesmo desfazer do passo.
 */
export function comOsAcertosDoPasso(antes: MapData, depois: MapData): MapData {
  return comMoradiaSeguida(antes, comOsFiosNosPostes(antes, comLagosPresosAsSalas(antes, sincronizarParedesDosDesenhos(antes, depois))))
}
