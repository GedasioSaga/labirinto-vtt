/** A leitura tolerante do VISUAL DAS FICHAS (`types/mapa/visualDasFichas.ts`) do `map.json`: o que vem torto sai, o resto fica. */
import { limitarNaFaixa } from '../../regras/faixa'
import type { MapData } from '../../types/map'
import type { FichasNaCena, SegundaBarraDaCena } from '../../types/mapa/visualDasFichas'
import { ehNumeroFinito, ehTextoAte, isRecord } from '../fio/validar'
import { ehMoldura, GROSSURA_DA_MOLDURA, SAIDA_DO_ANEL } from '../molduras'

const RECURSO_MAX = 40

function lerSegundaBarra(valor: unknown): SegundaBarraDaCena | undefined {
  if (!isRecord(valor) || typeof valor.ligada !== 'boolean') return undefined
  return {
    ligada: valor.ligada,
    ...(ehTextoAte(valor.recurso, 1, RECURSO_MAX) ? { recurso: valor.recurso } : {}),
    ...(valor.soMestre === true ? { soMestre: true } : {}),
  }
}

/** Sem `ligado` booleano o grupo inteiro sai. Dentro dele cada campo torto sai sozinho. */
export function lerVisualDasFichas(bruto: unknown): FichasNaCena | undefined {
  if (!isRecord(bruto) || typeof bruto.ligado !== 'boolean') return undefined
  const segundaBarra = lerSegundaBarra(bruto.segundaBarra)
  return {
    ligado: bruto.ligado,
    ...(ehMoldura(bruto.moldura) ? { moldura: bruto.moldura } : {}),
    ...(ehNumeroFinito(bruto.grossura) ? { grossura: limitarNaFaixa(bruto.grossura, GROSSURA_DA_MOLDURA) } : {}),
    ...(ehNumeroFinito(bruto.sai) ? { sai: limitarNaFaixa(bruto.sai, SAIDA_DO_ANEL) } : {}),
    ...(segundaBarra === undefined ? {} : { segundaBarra }),
  }
}

export function visualDasFichasDoArquivo(bruto: unknown): Pick<MapData, 'visualDasFichas'> {
  const visualDasFichas = lerVisualDasFichas(bruto)
  return visualDasFichas === undefined ? {} : { visualDasFichas }
}
