import type { PinceladaDeTextura, Region } from '../../../types/map'
import type { PadraoDaZona } from '../../../types/mapa/epoca'
import type { GradeDaSala } from '../gradeDaSala'
import type { PlantaGerada } from './gerador'
import { contornosDoComodo } from './salaDoComodo'

/*
 * O CHÃO DO QUINTAL (24/12/2026): o quintal é ao ar livre e saía com o piso de madeira da casa. Ele ganha a pintura do
 * balde por área, a mesma que o mestre faz à mão, com a marca da casa (`lib/chaoDaPlanta.ts`).
 */

/** Terra pisada no pobre, onde o quintal é de trabalho; grama no médio e no rico, como o quintal do Mobiliar. */
export const CHAO_DO_QUINTAL: Readonly<Record<PadraoDaZona, string>> = { pobre: 'terra', medio: 'grama', rico: 'grama' }

/** Os passos de textura dos quintais da planta, para o fim da lista do mapa (o último passo fica por cima). */
export function chaoDoQuintal(casa: Region, g: GradeDaSala, planta: PlantaGerada, padrao: PadraoDaZona, novoId: () => string): PinceladaDeTextura[] {
  return planta.comodos.flatMap(({ comodo }, k) =>
    comodo.uso !== 'quintal'
      ? []
      : contornosDoComodo(casa, g, planta, k).map(
          (pontos): PinceladaDeTextura => ({
            id: novoId(),
            tipo: 'balde',
            textura: CHAO_DO_QUINTAL[padrao],
            forca: 1,
            alvo: { tipo: 'area', pontos },
            planta: { casa: casa.id },
            ...(g.piso === 0 ? {} : { piso: g.piso }),
          }),
        ),
  )
}
