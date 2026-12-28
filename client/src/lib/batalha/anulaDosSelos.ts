import type { Personagem } from '../personagem'
import { golpeAtravessa, nomeDaExcecao, type CorteDoAnula, type ExcecaoDoAnula, type OQueOGolpeTem } from './anulaODano'
import type { GolpeDaBatalha } from './combate'
import { regrasDoSelo, type SeloComARegra } from './condicoes'
import { cartoesLigados } from './mecanicasAMao'
import { golpeVale } from './valeEm'

/**
 * O "TOMA 0" DAS CONDIÇÕES DO ALVO (a Intangível), numa conta só para o golpe (`anulacaoNoGolpe`) e para a mira
 * (`components/batalha/doMenu/cortesNaMira.ts`). B27, 28/12/2026: a mira prometia o dano inteiro em quem está Intangível.
 * Puro: não lê a ficha do alvo, só as condições que quem chama já vê.
 */

/** O que as condições fazem com o golpe: a primeira que vale (`null` = nenhuma) e por que as de antes não valeram. */
export interface AnulaDosSelos {
  vale: { nome: string; corte: CorteDoAnula | undefined } | null
  motivos: string[]
}

/** "Intangível não anulou: o golpe tem Haki": a linha do registro da fonte que tentou. */
export function naoAnulouPorque(nome: string, exceto: ExcecaoDoAnula): string {
  return `${nome} não anulou: o golpe tem ${nomeDaExcecao(exceto)}`
}

/** Os nomes das formas ligadas de quem bate, para a exceção pelo nome (a chave só com o id, ou sem nome, não tem o que comparar). */
export function nomesDasFormasLigadas(personagem: Pick<Personagem, 'abas' | 'cartoesAtivos'>): string[] {
  return cartoesLigados(personagem).flatMap((chave): string[] => (typeof chave === 'string' || chave.nome === undefined ? [] : [chave.nome]))
}

/**
 * A primeira condição do alvo que anula este golpe. Kit magnético (E4): o "só em" (o projétil Metálico à distância) só vale no
 * golpe que passa no filtro; sem os `fatos` do golpe, a peça com "só em" não anula.
 */
export function anulaDosSelos(selos: readonly SeloComARegra[], temOGolpe: OQueOGolpeTem, fatos: GolpeDaBatalha['fatos']): AnulaDosSelos {
  const motivos: string[] = []
  for (const selo of selos) {
    const anula = regrasDoSelo(selo)?.anula
    if (anula === undefined) continue
    if (anula.so !== undefined && (fatos === undefined || !golpeVale(anula.so, fatos))) continue
    if (anula.exceto === undefined || !golpeAtravessa(anula.exceto, temOGolpe)) return { vale: { nome: selo.nome, corte: anula.corte }, motivos }
    motivos.push(naoAnulouPorque(selo.nome, anula.exceto))
  }
  return { vale: null, motivos }
}
