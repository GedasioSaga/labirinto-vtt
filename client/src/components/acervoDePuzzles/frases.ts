import type { CartaoDoPuzzle, PecaNoAcervo } from '../../puzzles/acervo/agrupar'
import { quantasNaMesa, textoDoLugar } from '../../puzzles/acervo/ondeEsta'

export function contar(quantas: number, uma: string, varias: string): string {
  return quantas === 1 ? `1 ${uma}` : `${quantas} ${varias}`
}

/** "Neste mapa", "No mapa Gruta", "Em 3 mapas: Gruta, Farol e Porto". */
export function ondeOPuzzleEsta({ tipo, mapas }: Pick<CartaoDoPuzzle, 'tipo' | 'mapas'>): string {
  const outros = [...new Set(mapas.filter((mapa) => !mapa.aqui).map((mapa) => mapa.nome))]
  if (mapas.some((mapa) => mapa.aqui)) return outros.length === 0 ? 'Neste mapa' : `Neste mapa e em ${lista(outros)}`
  if (outros.length === 1) return `No mapa ${outros[0]}`
  if (outros.length > 1) return `Em ${outros.length} mapas: ${lista(outros)}`
  return tipo === 'orfao' ? 'Nenhum puzzle seu usa' : 'Ainda não usado'
}

function lista(nomes: readonly string[]): string {
  return nomes.length < 2 ? nomes.join('') : `${nomes.slice(0, -1).join(', ')} e ${nomes[nomes.length - 1]}`
}

/** "4 peças", "4 peças, 1 fora do acervo", "Escolha as peças dele". */
export function contaDasPecas({ tipo, pecas, semEscolha }: Pick<CartaoDoPuzzle, 'tipo' | 'pecas' | 'semEscolha'>): string {
  if (pecas.length === 0) return semEscolha > 0 ? 'Sem peça escolhida' : 'Não pede peça'
  const fora = pecas.filter(({ item }) => item === null).length
  const conta = contar(pecas.length, 'peça', 'peças')
  // No pronto que ninguém abriu, nenhuma peça entrou ainda: isso é o normal dele, não uma falta.
  return fora === 0 || (tipo === 'pronto' && fora === pecas.length) ? conta : `${conta}, ${fora} fora do acervo`
}

/** Onde a peça está, numa linha; nenhum lugar = só no acervo, ou fora dele. */
export function ondeAPecaEsta(peca: Pick<PecaNoAcervo, 'item' | 'lugares' | 'pedidas'>): string {
  const lugares = [...new Set(peca.lugares.map(textoDoLugar))]
  if (lugares.length > 0) return peca.pedidas > 1 ? `${quantasNaMesa(peca.lugares)} de ${peca.pedidas} em jogo. ${lugares.join('; ')}` : lugares.join('; ')
  if (peca.item === null) return 'Fora do acervo'
  return peca.pedidas > 1 ? `No acervo, ele pede ${peca.pedidas}` : 'No acervo'
}
