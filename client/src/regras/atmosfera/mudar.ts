/**
 * O MESTRE MEXE NA ATMOSFERA (31/12/2026), a da cena e a do grupo pela mesma conta: escolher uma pronta, ajustar um número, mudar o jogo, trocar
 * aos poucos. O número igual ao de fábrica não fica guardado, e sem escolha nenhuma o campo some: a cena volta ao arquivo de antes. Pura.
 */
import type { Periodo } from '../../types/map'
import type { AtmosferaPorHora, EscolhaDaAtmosfera, JogoDaAtmosfera, NumerosDaAtmosfera, OndeCaiORaio } from '../../types/mapa/atmosfera'
import { RECEITAS } from './receitas'

/** Em que hora a escolha vale. */
export type HoraDaEscolha = 'sempre' | Periodo

const HORAS: readonly HoraDaEscolha[] = ['sempre', 'dia', 'tarde', 'noite']

export interface TrocaAosPoucos {
  readonly desde: number
  readonly duraS: number
}

const semVazios = (escolha: EscolhaDaAtmosfera): EscolhaDaAtmosfera => {
  const { pronta, ajustes = {}, onde, jogo = {} } = escolha
  const deFabrica = RECEITAS[pronta].numeros
  const mudou = Object.fromEntries(Object.entries(ajustes).filter(([campo, valor]) => Object.entries(deFabrica).some(([c, v]) => c === campo && v !== valor)))
  const noJogo = Object.fromEntries(Object.entries(jogo).filter(([, valor]) => valor !== undefined))
  return {
    pronta,
    ...(Object.keys(mudou).length === 0 ? {} : { ajustes: mudou }),
    ...(onde === undefined || onde === RECEITAS[pronta].onde ? {} : { onde }),
    ...(Object.keys(noJogo).length === 0 ? {} : { jogo: noJogo }),
  }
}

/** Põe (ou tira, com `null`) a escolha de uma hora. `troca` = aos poucos; sem ela, a troca é na hora. */
export function comEscolha(antes: AtmosferaPorHora | undefined, hora: HoraDaEscolha, escolha: EscolhaDaAtmosfera | null, troca: TrocaAosPoucos | null = null): AtmosferaPorHora | undefined {
  const novas: AtmosferaPorHora = {}
  for (const h of HORAS) {
    const dela = h === hora ? (escolha === null ? undefined : semVazios(escolha)) : antes?.[h]
    if (dela !== undefined) novas[h] = dela
  }
  if (Object.keys(novas).length === 0) return undefined
  return troca === null ? novas : { ...novas, desde: troca.desde, duraS: troca.duraS }
}

/** Trocar de pronta leva o que o mestre mudou no JOGO, e deixa a cara de fábrica da nova. */
export const outraPronta = (antes: EscolhaDaAtmosfera | undefined, pronta: EscolhaDaAtmosfera['pronta']): EscolhaDaAtmosfera => ({ pronta, ...(antes?.jogo === undefined ? {} : { jogo: antes.jogo }) })

/**
 * O que o clique numa pronta grava nesta hora: a escolha nova, `null` = tirar a que havia, `undefined` = nada a fazer. "Limpo" sem nada por
 * baixo (outra hora, a do grupo) é a cena sem atmosfera, e o campo sai do arquivo. Aos poucos ele fica gravado: é dele que a tela tira quando a
 * troca começou, e a tempestade vai embora andando; o próximo "Limpo", na hora, o tira.
 */
export function escolhaDoClique(porHora: AtmosferaPorHora | undefined, hora: HoraDaEscolha, pronta: EscolhaDaAtmosfera['pronta'], { aosPoucos, grupoPorBaixo }: { readonly aosPoucos: boolean; readonly grupoPorBaixo: boolean }): EscolhaDaAtmosfera | null | undefined {
  const antes = porHora?.[hora]
  const jaEsta = antes?.pronta === pronta && antes.ajustes === undefined
  const cenaSemNada = pronta === 'limpo' && antes?.jogo === undefined && !grupoPorBaixo && comEscolha(porHora, hora, null) === undefined
  if (cenaSemNada && antes === undefined) return undefined
  if (cenaSemNada && !aosPoucos) return null
  return jaEsta ? undefined : outraPronta(antes, pronta)
}

export const comAjustes = (escolha: EscolhaDaAtmosfera, ajustes: Partial<NumerosDaAtmosfera>): EscolhaDaAtmosfera => semVazios({ ...escolha, ajustes: { ...escolha.ajustes, ...ajustes } })
export const comOnde = (escolha: EscolhaDaAtmosfera, onde: OndeCaiORaio): EscolhaDaAtmosfera => semVazios({ ...escolha, onde })
export const comJogo = (escolha: EscolhaDaAtmosfera, jogo: Partial<JogoDaAtmosfera>): EscolhaDaAtmosfera => semVazios({ ...escolha, jogo: { ...escolha.jogo, ...jogo } })
/** A cara de fábrica de volta; o que muda no jogo fica. */
export const deFabrica = ({ pronta, jogo }: EscolhaDaAtmosfera): EscolhaDaAtmosfera => semVazios({ pronta, jogo })
