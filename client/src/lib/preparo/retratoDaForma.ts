import { imagemDaForma } from './doVerbeteParaOMapa'
import { oQueChega } from './mostrarOVerbete'
import { revelacoesPorAlvo } from './revelado'
import type { Forma, Revelado, Verbete } from './tipos'

/**
 * O RETRATO DE UMA FORMA, posto, trocado ou tirado na página do verbete
 * (28/12/2026). Puro: a imagem já está em `midia/` quando chega aqui.
 */

/** A imagem que o retrato novo só precisa ter para a conta de quem o vê: o nome do arquivo não importa. */
const RETRATO_DA_PREVIA = `midia/${'0'.repeat(64)}.png`

/**
 * A forma com este retrato; `null` tira. A mesma imagem devolve a mesma forma. Quando já havia imagem (o retrato ou, sem
 * ele, a primeira da galeria), marca `retratoTrocado`: o que está no mapa copiou a de antes.
 */
export function comRetrato(forma: Forma, midia: string | null): Forma {
  if ((forma.retrato ?? null) === midia) return forma
  const { retrato: _antes, ...semRetrato } = forma
  const nova: Forma = midia === null ? semRetrato : { ...semRetrato, retrato: midia }
  const copiada = imagemDaForma(forma)
  return copiada === null || copiada === imagemDaForma(nova) ? nova : { ...nova, retratoTrocado: true }
}

/**
 * A troca desfeita: o retrato e a marca voltam ao que eram em `antes`, e a cópia que está no mapa vale de novo. `foiAoMapa` =
 * algo foi posto no meio-tempo e copiou a imagem que está saindo: aí a marca fica.
 */
export function semATroca(forma: Forma, antes: Forma, foiAoMapa: boolean): Forma {
  if (foiAoMapa) return comRetrato(forma, antes.retrato ?? null)
  const { retrato: _retrato, retratoTrocado: _marca, ...resto } = forma
  return { ...resto, ...(antes.retrato === undefined ? {} : { retrato: antes.retrato }), ...(antes.retratoTrocado === undefined ? {} : { retratoTrocado: antes.retratoTrocado }) }
}

/**
 * Alguém já vê, ou passa a ver assim que houver um, o retrato desta forma no cartão? Lê o mesmo pacote que segue para a jogadora
 * (`oQueChega`), em cada campanha do verbete, com um retrato posto na cópia.
 */
export function retratoAVista(verbete: Verbete, formaId: string, revelados: ReadonlyMap<string, { readonly revelado: Revelado | null }>): boolean {
  const comUm: Verbete = { ...verbete, formas: verbete.formas.map((forma) => (forma.id === formaId ? { ...forma, retrato: RETRATO_DA_PREVIA } : forma)) }
  return verbete.campanhas.some((campanha) => {
    const revelado = revelados.get(campanha)?.revelado ?? null
    return revelado !== null && oQueChega(comUm, revelacoesPorAlvo(revelado)).some(({ chave, soNoPino }) => chave === `${formaId}/retrato` && soNoPino !== true)
  })
}
