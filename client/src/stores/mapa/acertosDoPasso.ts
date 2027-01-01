/** O que todo passo do mestre acerta no mapa, na cena aberta (`withHistory`) e na de fundo (`passoNaCenaDeFundo`). */
import { comLagosPresosAsSalas } from '../../lib/agua/enchente'
import { comOsFiosNosPostes } from '../../lib/mobilia/fiosComOsPostes'
import { sincronizarParedesDosDesenhos } from '../../lib/paredesPresas'
import { pecasPorCimaDaPintura } from '../../lib/pinturaDeCima'
import { comCurvasInteiras } from '../../regras/paredeCurva/noMapa'
import { comAsPontesSeguidas } from '../../regras/caverna/noMapa'
import { comONascimento } from '../../regras/caverna/pronta/nascimento'
import { comPedacosSeguidos } from '../../lib/vida/gente/pedaco'
import { comAsCasasSeguidas } from '../../regras/cidade/casasSeguidas'
import { comMoradiaSeguida } from '../../regras/moradia/seguir'
import { comAMusicaSeguida } from '../../regras/populacao/enfeites/musicaDaFesta'
import { comAsMuralhasSeguidas } from '../../regras/muralha/seguir'
import { comORelevoSeguido } from '../../regras/relevo/noMapa'
import type { MapData } from '../../types/map'

/**
 * O jeito que vale para a parede curva inteira, as paredes presas aos desenhos, o lago preso à sala, o FIO ESTICADO que segue o poste, a CASA QUE SEGUE AS PAREDES
 * (os moradores ficam com o espaço que mudou), a casa aberta da cidade e o pedaço da gente, que seguem a sala, o relevo, que ergue inteira a sala
 * cortada por uma beira, a altura que segue a peça de muralha, a ponte da caverna que perdeu o apoio, a música da festa que perdeu o palco e o que a caverna pronta era antes da mão dele: tudo no mesmo desfazer do passo. Por último, a peça de Chão nova
 * fica por cima da pintura e do piso da caverna que já estavam ali.
 */
export function comOsAcertosDoPasso(antes: MapData, depois: MapData): MapData {
  return pecasPorCimaDaPintura(antes, comOQueSegue(antes, comLagosPresosAsSalas(antes, sincronizarParedesDosDesenhos(antes, comCurvasInteiras(antes, depois)))))
}

/** Os que seguem o que o mestre mexeu, na ordem em que um depende do outro. O fim do arrasto chama só estes: o resto já foi acertado a cada quadro. */
export function comOQueSegue(antes: MapData, depois: MapData): MapData {
  return comONascimento(antes, comAMusicaSeguida(antes, comAsPontesSeguidas(antes, comORelevoSeguido(antes, comAsMuralhasSeguidas(antes, comAsCasasSeguidas(antes, comMoradiaSeguida(antes, comPedacosSeguidos(antes, comOsFiosNosPostes(antes, depois)))))))))
}
