/**
 * AS ESCOLHAS DA CIDADE PRONTA (P35): os padrões, que são os do protótipo aprovado, os limites das réguas do cartão e a
 * leitura tolerante do arquivo. Pura.
 */
import type { EscolhasDaCidade, PaletaDoBairro, TracadoDaCidade } from '../../../types/mapa/cidade'
import { isRecord } from '../../../lib/fio/validar'
import { limitarNaFaixa, type Faixa } from '../../faixa'
import { lerCorDaHora } from '../../luz/corDaHora'
import { entre } from '../contas'
import { lerEscolhasDosMoinhos, lerEstilo, lerLuzes, lerRuasAcesas } from '../estilo'
import { lerFormato } from '../formatos/escolhas'
import { doTipoLido } from '../mar/escolhas'
import { lerTerrenoDaCidade } from '../emVolta/escolhasDoTerreno'
import { PALETAS } from '../modelos'

export const CASAS_PARA_ENCHER: Faixa = { minimo: 1000, maximo: 10_000, padrao: 5000 }
export const TAMANHO_DA_PRONTA: Faixa = { minimo: 300, maximo: 900, padrao: 300 }
export const QUANTOS_BAIRROS: Faixa = { minimo: 1, maximo: 60, padrao: 20 }
export const QUANTAS_RUAS_GRANDES: Faixa = { minimo: 2, maximo: 16, padrao: 8 }
export const TRACADOS: readonly { readonly id: TracadoDaCidade; readonly nome: string }[] = [
  { id: 'sorteado', nome: 'Automático' }, { id: 'redonda', nome: 'Redonda' }, { id: 'grade', nome: 'Em grade' }, { id: 'torta', nome: 'Torta' },
]
export const TETO_DA_SEMENTE = 1_000_000

const TODAS_AS_CORES: readonly PaletaDoBairro[] = PALETAS.map((p) => p.id)

export const ESCOLHAS_DA_CIDADE: EscolhasDaCidade = {
  casas: CASAS_PARA_ENCHER.padrao, tamanhoDaPronta: TAMANHO_DA_PRONTA.padrao, bairros: null, tracado: 'sorteado', ruasGrandes: null, muralhas: 1, praca: true, campo: true,
  telhados: TODAS_AS_CORES, juntas: 1,
}

const inteiroNa = (faixa: Faixa, v: unknown): number => (typeof v === 'number' ? limitarNaFaixa(v, faixa) : faixa.padrao)
const ouAutomatico = (faixa: Faixa, v: unknown): number | null => (typeof v === 'number' ? limitarNaFaixa(v, faixa) : null)

/** O formato e as ruas acesas. Cidade sem eles: nada, e o arquivo dela segue igual ao de antes. */
function comFormatoLido({ tipo, formato, ruasAcesas }: Record<string, unknown>): Pick<EscolhasDaCidade, 'formato' | 'ruasAcesas'> {
  const lido = tipo === undefined || tipo === 'murada' || tipo === 'imperio' ? lerFormato(formato) : undefined
  return { ...(lido === undefined ? {} : { formato: lido }), ...lerRuasAcesas(ruasAcesas) }
}

/** O que veio do arquivo, dentro dos limites; o que não se entende vira o padrão. */
export function escolhasLidas(valor: unknown): EscolhasDaCidade {
  const e: Record<string, unknown> = isRecord(valor) ? valor : {}
  const pedidas: readonly unknown[] = Array.isArray(e.telhados) ? e.telhados : []
  const telhados = TODAS_AS_CORES.filter((cor) => pedidas.includes(cor))
  const [estilo, moinhos] = [lerEstilo(e.estilo), lerEscolhasDosMoinhos(e.moinhos)]
  return {
    ...doTipoLido(e),
    ...(estilo === undefined ? {} : { estilo }),
    ...(moinhos === undefined ? {} : { moinhos }),
    ...lerLuzes(e.luzes),
    ...lerCorDaHora(e.corDaHora),
    ...lerTerrenoDaCidade(e.terreno),
    ...comFormatoLido(e),
    casas: inteiroNa(CASAS_PARA_ENCHER, e.casas),
    tamanhoDaPronta: inteiroNa(TAMANHO_DA_PRONTA, e.tamanhoDaPronta),
    bairros: ouAutomatico(QUANTOS_BAIRROS, e.bairros),
    tracado: TRACADOS.find((t) => t.id === e.tracado)?.id ?? 'sorteado',
    ruasGrandes: ouAutomatico(QUANTAS_RUAS_GRANDES, e.ruasGrandes),
    muralhas: e.muralhas === 0 ? 0 : e.muralhas === 2 ? 2 : 1,
    praca: e.praca !== false,
    campo: e.campo !== false,
    telhados: telhados.length === 0 ? TODAS_AS_CORES : telhados,
    juntas: typeof e.juntas === 'number' && Number.isFinite(e.juntas) ? entre(e.juntas, 0, 1) : ESCOLHAS_DA_CIDADE.juntas,
  }
}
