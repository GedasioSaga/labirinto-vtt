import type { CartaoDoPuzzle, PecaNoAcervo } from '../../puzzles/acervo/agrupar'
import { jogoEmUso } from '../../puzzles/acervo/limpar'
import { quantasNaMesa, textoDoLugar } from '../../puzzles/acervo/ondeEsta'

export function contar(quantas: number, uma: string, varias: string): string {
  return quantas === 1 ? `1 ${uma}` : `${quantas} ${varias}`
}

/** "Neste mapa", "No mapa Gruta", "Em 3 mapas: Gruta, Farol e Porto". */
export function ondeOPuzzleEsta({ tipo, mapas, jogos }: Pick<CartaoDoPuzzle, 'tipo' | 'mapas' | 'jogos'>): string {
  const emUso = jogos?.filter(jogoEmUso).length ?? 0
  if (emUso > 0) return `${emUso} em uso`
  const outros = [...new Set(mapas.filter((mapa) => !mapa.aqui).map((mapa) => mapa.nome))]
  if (mapas.some((mapa) => mapa.aqui)) return outros.length === 0 ? 'Neste mapa' : `Neste mapa e em ${lista(outros)}`
  if (outros.length === 1) return `No mapa ${outros[0]}`
  if (outros.length > 1) return `Em ${outros.length} mapas: ${lista(outros)}`
  return tipo === 'orfao' ? 'Nenhum puzzle seu usa' : 'Ainda não usado'
}

function lista(nomes: readonly string[]): string {
  return nomes.length < 2 ? nomes.join('') : `${nomes.slice(0, -1).join(', ')} e ${nomes[nomes.length - 1]}`
}

/** "4 peças", "4 peças, 1 fora do acervo", "6 peças, feitas só para o mapa". */
export function contaDasPecas({ tipo, pecas, semEscolha, jogos }: Pick<CartaoDoPuzzle, 'tipo' | 'pecas' | 'semEscolha' | 'jogos'>): string {
  if (jogos !== undefined) return contar(jogos.length, 'jogo de peças', 'jogos de peças')
  if (pecas.length === 0) return semEscolha > 0 ? 'Sem peça escolhida' : 'Não pede peça'
  const soNoMapa = pecas.filter((peca) => peca.soNoMapa).length
  const fora = pecas.filter(({ item }) => item === null).length - soNoMapa
  const conta = `${contar(pecas.length, 'peça', 'peças')}${soNoMapa === 0 ? '' : soNoMapa === pecas.length ? (soNoMapa === 1 ? ', feita só para o mapa' : ', feitas só para o mapa') : `, ${soNoMapa} só no mapa`}`
  // No pronto que ninguém abriu, nenhuma peça entrou ainda: isso é o normal dele, não uma falta.
  return fora === 0 || (tipo === 'pronto' && fora === pecas.length) ? conta : `${conta}, ${fora} fora do acervo`
}

/** Onde a peça está, numa linha; nenhum lugar = só no acervo, ou fora dele. */
export function ondeAPecaEsta(peca: Pick<PecaNoAcervo, 'item' | 'soNoMapa' | 'lugares' | 'pedidas'>): string {
  const lugares = peca.soNoMapa ? soNoMapa(peca.lugares) : semRepetir(peca.lugares.map((lugar) => textoDoLugar(lugar))).join('; ')
  if (lugares !== '') return peca.pedidas > 1 ? `${quantasNaMesa(peca.lugares)} de ${peca.pedidas} em jogo. ${lugares}` : lugares
  if (peca.item === null) return 'Fora do acervo'
  return peca.pedidas > 1 ? `No acervo, ele pede ${peca.pedidas}` : 'No acervo'
}

/** Um jogo da figura: quem usa e quantas peças dele estão em jogo. "Nenhum puzzle seu usa. Nenhuma em jogo." */
export function ondeOJogoEsta(jogo: CartaoDoPuzzle): string {
  const uso = jogo.tipo === 'orfao' ? 'Nenhum puzzle seu usa' : jogo.tipo === 'modelo' ? `Em Meus puzzles, “${jogo.nome}”` : `${ondeOPuzzleEsta(jogo)}, no puzzle “${jogo.nome}”`
  const naMesa = jogo.pecas.filter(({ lugares }) => quantasNaMesa(lugares) > 0).length
  // Num mapa que não é da mesa aberta a peça não está em jogo, mas também não está sobrando.
  const longe = semRepetir(jogo.pecas.flatMap(({ lugares }) => lugares.flatMap((lugar) => (lugar.tipo === 'mochila' || lugar.naMesa ? [] : [lugar.mapa]))))
  const emJogo = naMesa > 0 ? `${naMesa} de ${jogo.pecas.length} em jogo` : longe.length > 0 ? `Tem peça em ${lista(longe)}` : 'Nenhuma em jogo'
  return `${uso}. ${emJogo}.`
}

const semRepetir = (textos: readonly string[]): string[] => [...new Set(textos)]

/** "Só neste mapa: no chão", "Só no mapa Gruta: dentro do baú", "Só em 2 mapas: no chão, em Gruta; no chão, em Farol". */
function soNoMapa(lugares: PecaNoAcervo['lugares']): string {
  const mapas = semRepetir(lugares.flatMap((lugar) => (lugar.tipo === 'mochila' ? [] : [lugar.mapa])))
  const semMapa = mapas.length === 1
  const como = semRepetir(lugares.map((lugar) => textoDoLugar(lugar, { semMapa }))).map((texto) => texto.charAt(0).toLocaleLowerCase('pt-BR') + texto.slice(1)).join('; ')
  if (mapas.length === 0) return `Sem cópia no acervo: ${como}`
  if (mapas.length > 1) return `Só em ${mapas.length} mapas: ${como}`
  return `${lugares.some((lugar) => lugar.tipo !== 'mochila' && lugar.aqui) ? 'Só neste mapa' : `Só no mapa ${mapas[0]}`}: ${como}`
}
