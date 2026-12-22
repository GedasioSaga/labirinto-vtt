import { CASAS_A_DEDO_MAX, DISTANCIA_A_DEDO_MAX, lerAreaADedo, type AreaADedo } from '../../../../regras/areaADedo'
import { ehTamanhoDoVisual, TIPOS_DO_VISUAL, VELOCIDADES_DO_VISUAL, type VisualDoGolpe } from '../../../../regras/visualDoGolpe'
import { lerCorDoAmbiente } from '../../../corDoAmbiente'
import { registro, soChaves, torta, umDe } from './leitor'

/** A leitura ESTRITA do que a versão 17 traz (22/12/2026, frente G): a área feita a dedo e o visual do golpe. */

/** As casas da forma postas e tiradas a dedo. O leitor do mapa deixa a casa torta de fora; aqui ela é mecânica inválida. */
export function aDedoDaForma(peca: Record<string, unknown>): { aDedo?: AreaADedo } {
  if (peca.aDedo === undefined) return {}
  const bruta = registro(peca.aDedo, 'área feita a dedo')
  soChaves(bruta, ['mais', 'furos', 'so'], 'área feita a dedo')
  const lida = lerAreaADedo(bruta)
  const inteira = (campo: 'mais' | 'furos'): boolean => {
    const casas = bruta[campo]
    return casas === undefined || (Array.isArray(casas) && casas.length > 0 && casas.length === lida?.[campo]?.length)
  }
  if (lida === undefined || !inteira('mais') || !inteira('furos') || bruta.so !== lida.so) {
    torta(`a área feita a dedo tem casa repetida, no corpo da ficha ou a mais de ${DISTANCIA_A_DEDO_MAX} casas, passa de ${CASAS_A_DEDO_MAX} casas por lista ou diz "só estas" sem nenhuma`)
  }
  return { aDedo: lida }
}

export function visualDaPeca(valor: unknown): VisualDoGolpe {
  const peca = registro(valor, 'visual do golpe')
  soChaves(peca, ['tipo', 'cor', 'tamanho', 'velocidade'], 'visual do golpe')
  const lido: VisualDoGolpe = { tipo: umDe(peca.tipo, TIPOS_DO_VISUAL, 'visual do golpe') }
  if (peca.cor !== undefined) lido.cor = lerCorDoAmbiente(peca.cor) ?? torta('a cor do visual do golpe é "#rrggbb"')
  if (peca.tamanho !== undefined) lido.tamanho = ehTamanhoDoVisual(peca.tamanho) ? peca.tamanho : torta('o tamanho do visual do golpe vai de 1 a 3')
  if (peca.velocidade !== undefined) lido.velocidade = umDe(peca.velocidade, VELOCIDADES_DO_VISUAL, 'velocidade do visual do golpe')
  return lido
}
