/** O FORMATO NO CARTÃO (P66): o que um clique num desenho, na cara de um bairro ou numa cidade pronta faz com as escolhas. Puro. */
import type { EscolhasDaCidade } from '../../../types/mapa/cidade'
import type { CaraDoBairro, EscolhasDoFormato, FormatoDaCidade } from '../../../types/mapa/formatoDaCidade'
import { FABRICA_DO_IMPERIO } from '../imperio/estilos'
import { comOFormato, fabricaDoFormato, larguraDeFabrica, lerCara } from './escolhas'
import { SEM_CARA } from './manchas'

/** O que os controles mostram. A cidade de sempre não guarda formato: ela é um centro só, com tudo de fábrica. */
export const formatoNoCartao = ({ formato }: Pick<EscolhasDaCidade, 'formato'>): EscolhasDoFormato => formato ?? fabricaDoFormato('centro')

export const comMudanca = (escolhas: EscolhasDaCidade, muda: Partial<EscolhasDoFormato>): EscolhasDaCidade => comOFormato(escolhas, { ...formatoNoCartao(escolhas), ...muda })

/** Troca o desenho e guarda o resto. A largura do rio que ninguém tocou passa a ser a de fábrica do novo. */
export function comOutroFormato(escolhas: EscolhasDaCidade, qual: FormatoDaCidade): EscolhasDaCidade {
  const f = formatoNoCartao(escolhas)
  return comMudanca(escolhas, { qual, largRio: f.largRio === larguraDeFabrica(f.qual) ? larguraDeFabrica(qual) : f.largRio })
}

/** A cara do bairro `k` com esta mudança; `null` devolve o bairro ao sorteio. */
export function comCara(escolhas: EscolhasDaCidade, k: number, muda: (Partial<Omit<CaraDoBairro, 'semCasas'>> & { readonly semCasas?: boolean }) | null): EscolhasDaCidade {
  const { caras } = formatoNoCartao(escolhas)
  const novas = Array.from({ length: Math.max(k + 1, caras.length) }, (_, i) => (i !== k ? caras[i] ?? null : muda === null ? null : lerCara({ ...SEM_CARA, ...caras[k], ...muda })))
  const ultima = novas.reduce((fim, cara, i) => (cara === null ? fim : i + 1), 0)
  return comMudanca(escolhas, { caras: novas.slice(0, ultima) })
}

const MAIOR_SORTEIO = 999
export const comOutrasCaras = (escolhas: EscolhasDaCidade): EscolhasDaCidade => comMudanca(escolhas, { sorteioDasCaras: ((formatoNoCartao(escolhas).sorteioDasCaras * 7 + 13) % MAIOR_SORTEIO) + 1 })

/** Uma cidade pronta e um sorteio começam do de fábrica. Quantas casas o Encher pede continua sendo do mestre. */
export function semAsDeAntes(escolhas: EscolhasDaCidade): EscolhasDaCidade {
  const { formato: _formato, estilo: _estilo, moinhos: _moinhos, terreno: _terreno, ruasAcesas: _ruas, ...resto } = escolhas
  return { ...resto, muralhas: 1, tracado: 'sorteado', ruasGrandes: null, ...(escolhas.tipo === 'imperio' ? { imperio: FABRICA_DO_IMPERIO } : {}) }
}
