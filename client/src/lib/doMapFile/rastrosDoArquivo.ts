/**
 * RASTROS na leitura do arquivo (`types/mapa/rastros.ts`): campo opcional, mapa
 * sem ele abre igual. Sem `ligado` booleano o campo inteiro sai; o resto torto
 * sai sozinho (a duração e o limiar voltam ao padrão; as casas molhadas tortas
 * saem e valem o padrão; fora da faixa, vão para a beira dela).
 */
import type { MapData } from '../../types/map'
import type { RastrosDoMapa } from '../../types/mapa/rastros'
import { limitarNaFaixa } from '../../regras/faixa'
import { CASAS_MOLHADAS, lerQuemDeixa, limitarDuracao, limitarLimiar, LIMIAR_PADRAO_DA_VIDA, DURACAO_PADRAO_MIN } from '../../regras/rastros'
import { isRecord } from '../fio/validar'

function numeroOu(valor: unknown, padrao: number): number {
  return typeof valor === 'number' && Number.isFinite(valor) ? valor : padrao
}

export function lerRastros(valor: unknown): RastrosDoMapa | undefined {
  if (!isRecord(valor) || typeof valor.ligado !== 'boolean') return undefined
  const sangue = isRecord(valor.sangue) && typeof valor.sangue.ligado === 'boolean'
    ? { ligado: valor.sangue.ligado, limiarDaVida: limitarLimiar(numeroOu(valor.sangue.limiarDaVida, LIMIAR_PADRAO_DA_VIDA)) }
    : undefined
  return {
    ligado: valor.ligado,
    duracaoMin: limitarDuracao(numeroOu(valor.duracaoMin, DURACAO_PADRAO_MIN)),
    ...(valor.pegadas === true ? { pegadas: true } : {}),
    ...(sangue === undefined ? {} : { sangue }),
    ...(valor.arrasto === true ? { arrasto: true } : {}),
    ...(valor.molhada === true ? { molhada: true } : {}),
    ...(typeof valor.casasMolhadas === 'number' && Number.isFinite(valor.casasMolhadas) ? { casasMolhadas: limitarNaFaixa(valor.casasMolhadas, CASAS_MOLHADAS) } : {}),
    quem: lerQuemDeixa(valor.quem),
    ...(valor.antesDasEscolhidas === undefined || valor.quem !== 'escolhidas' ? {} : { antesDasEscolhidas: valor.antesDasEscolhidas === 'nada' ? ('nada' as const) : lerQuemDeixa(valor.antesDasEscolhidas) }),
  }
}

/** A chave só entra no mapa lido quando há configuração: mapa sem rastros fica igual ao de antes. */
export function rastrosDoArquivo(valor: unknown): Pick<MapData, 'rastros'> {
  const rastros = lerRastros(valor)
  return rastros === undefined ? {} : { rastros }
}
