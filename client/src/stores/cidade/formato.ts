/** O FORMATO DA CIDADE PELO CARTÃO (P66). O clique num desenho, numa pronta ou na cara de um bairro refaz a cidade na hora; a régua e a chave esperam o Refazer. */
import { comAPronta, type ProntaDoFormato } from '../../regras/cidade/formatos/prontas'
import { comCara, comMudanca, comOutrasCaras, comOutroFormato } from '../../regras/cidade/formatos/noCartao'
import { sortearTudo } from '../../regras/cidade/formatos/sortearTudo'
import type { EscolhasDoFormato, FormatoDaCidade } from '../../types/mapa/formatoDaCidade'
import { outraSemente, refazerCom } from './fazerACidade'
import { useObraDaCidade } from './obra'

export function mudarFormato(muda: Partial<EscolhasDoFormato>): void {
  const { escolhas, usarEstas } = useObraDaCidade.getState()
  usarEstas(comMudanca(escolhas, muda))
}
export function mudarAperto(k: number, aperto: number): void {
  const { escolhas, usarEstas } = useObraDaCidade.getState()
  usarEstas(comCara(escolhas, k, { aperto }))
}
export const escolherFormato = (qual: FormatoDaCidade): void => refazerCom((e) => comOutroFormato(e, qual))
export const mudarCara = (k: number, muda: Parameters<typeof comCara>[2]): void => refazerCom((e) => comCara(e, k, muda))
export const sortearAsCaras = (): void => refazerCom(comOutrasCaras)
export const erguerAPronta = (pronta: ProntaDoFormato): void => refazerCom((e) => comAPronta(e, pronta), 'nasce')
export const sortearACidade = (): void => refazerCom((e) => sortearTudo(e, outraSemente()), 'nasce')
