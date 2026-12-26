import type { Token } from '../../types/map'
import { passengerIdsOf } from '../vehicle'
import { cenasDeDentro, veiculosComPorta, type CenaDaAventura } from './mapaDeDentro'

/**
 * QUEM SAIU DA ORDEM DA LUTA POR CAUSA DO VEÍCULO (26/12/2026): a luta é de uma cena, e quem vai para o mapa de dentro (ou de lá
 * para o volante) sai da ordem dos turnos até voltar. Sem aviso, parecia que a ficha tinha sumido. A jogadora lê o mesmo na linha
 * do volante (`VolanteDela.foraDaOrdem`). Puro.
 */

const nomes = new Intl.ListFormat('pt-BR', { type: 'conjunction' })
const nomeDaFicha = (token: Token): string => (token.name.trim() === '' ? 'Ficha sem nome' : token.name.trim())
const doVeiculo = (token: Token): string => (token.name.trim() === '' ? 'do veículo' : `de ${token.name.trim()}`)

/** Uma frase por veículo, para o mestre: das fichas `sairam`, que lutavam em `sceneId`, as que estão agora no veículo. */
export function avisosDeQuemSaiuDaOrdem(cenas: readonly CenaDaAventura[], sceneId: string | null, sairam: ReadonlySet<string>): string[] {
  if (sairam.size === 0 || sceneId === null) return []
  const faltam = new Set(sairam)
  const tirar = (fichas: readonly Token[]): string[] => fichas.filter((t) => faltam.delete(t.id)).map(nomeDaFicha)
  return veiculosComPorta(cenas).flatMap(({ cena: fora, token: veiculo }): string[] => {
    const dentro = cenasDeDentro(cenas, fora.sceneId, veiculo)
    if (fora.sceneId === sceneId) {
      const quem = tirar(cenas.flatMap((c) => (c.sceneId !== null && dentro.has(c.sceneId) ? c.map.tokens : [])))
      return quem.length === 0 ? [] : [frase(quem, `para dentro ${doVeiculo(veiculo)}`, 'ao sair')]
    }
    if (!dentro.has(sceneId)) return []
    const aBordo = new Set(passengerIdsOf(fora.map, veiculo.id))
    const quem = tirar(fora.map.tokens.filter((t) => aBordo.has(t.id)))
    return quem.length === 0 ? [] : [frase(quem, `para fora ${doVeiculo(veiculo)}`, 'ao voltar para dentro')]
  })
}

function frase(quem: readonly string[], para: string, quando: string): string {
  const [foi, saiu, volta] = quem.length === 1 ? ['foi', 'saiu', 'Volta'] : ['foram', 'saíram', 'Voltam']
  return `${nomes.format(quem)} ${foi} ${para} e ${saiu} da ordem da luta. ${volta} à ordem ${quando}.`
}
