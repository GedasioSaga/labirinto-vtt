import type { CidadeQueSai } from './pronta/lugar'

/** As contas da cidade por extenso: as mesmas no recado e nos cartões. */
export const casasEmTexto = (n: number): string => (n === 1 ? '1 casa' : `${n.toLocaleString('pt-BR')} casas`)
export const bairrosEmTexto = (n: number): string => (n === 1 ? '1 bairro' : `${n.toLocaleString('pt-BR')} bairros`)
export const monumentosEmTexto = (n: number): string => (n === 1 ? '1 monumento' : `${n.toLocaleString('pt-BR')} monumentos`)
export const pontosEmTexto = (n: number): string => (n === 1 ? '1 ponto turístico' : `${n} pontos turísticos`)

/** O que sai com a cidade, para a pergunta e para o recado: a casa aberta leva o que o mestre pôs dentro dela. */
export function oQueSaiEmTexto({ casas, bairros, abertas, ruasDele, pontos }: CidadeQueSai): string {
  const comAbertas = abertas === 0 ? '' : ` (${abertas === 1 ? '1 aberta' : `${abertas} abertas`}, com tudo dentro)`
  const comPontos = pontos === 0 ? '' : `${ruasDele === 0 ? ' e' : ','} ${pontosEmTexto(pontos)}`
  const comRuas = ruasDele === 0 ? '' : ruasDele === 1 ? ' e a rua que você puxou' : ` e as ${ruasDele} ruas que você puxou`
  return `${casasEmTexto(casas)} em ${bairrosEmTexto(bairros)}${comAbertas}${comPontos}${comRuas}`
}
