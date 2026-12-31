import type { MapData } from '../../types/map'
import { lerAmbiente, lerAmbientePintado, particulasDoAmbiente } from '../ambiente'
import { lerParticulas } from '../particulasDaCena'

/**
 * AMBIENTE (`lib/ambiente.ts`): cada campo só entra quando lido. As `particulas` de antes (fumaça e
 * brasas da Luz da cena) migram para a chave do Ambiente e voltam DERIVADAS dela, na mesma
 * quantidade: o app de antes continua lendo, e as partículas dos fogos continuam como eram.
 */
export function ambienteDoArquivo(chave: unknown, pintado: unknown, particulasAntigas: unknown): Pick<MapData, 'ambiente' | 'ambientePintado' | 'particulas'> {
  const ambiente = lerAmbiente(chave, lerParticulas(particulasAntigas))
  const ambientePintado = lerAmbientePintado(pintado)
  const particulas = particulasDoAmbiente(ambiente)
  return {
    ...(ambiente === undefined ? {} : { ambiente }),
    ...(ambientePintado === undefined ? {} : { ambientePintado }),
    ...(particulas === undefined ? {} : { particulas }),
  }
}
