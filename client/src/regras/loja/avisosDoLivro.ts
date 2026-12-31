import type { LivroDaLoja } from '../../types/mapa/loja'
import { chegou } from './encomenda'

/** O QUE O CALENDÁRIO TROUXE: o fiado que vence hoje (ou já venceu) e a encomenda que chegou. Quem chama lembra o que já avisou, pela `chave`. */

export interface AvisoDoLivro {
  chave: string
  /** De quem é a conta. */
  de: string
  /** Para o mestre. */
  aviso: string
  /** Para a dona; vazio = só o mestre lê. */
  recado: string
}

export function avisosDoLivro({ contas = [], encomendas = [] }: LivroDaLoja, dia: number, liga: { fiado: boolean; encomenda: boolean }): AvisoDoLivro[] {
  const fiados = !liga.fiado ? [] : contas.flatMap(({ de, nome, fiados: partes = [] }) => partes.filter(({ vence }) => dia >= vence).map(({ id, valor, vence }): AvisoDoLivro => {
    const quanto = valor.toLocaleString('pt-BR')
    return dia === vence ? { chave: `vence|${id}`, de, aviso: `O fiado de ${nome} vence hoje: ${quanto}.`, recado: '' } : { chave: `venceu|${id}`, de, aviso: `${nome} não pagou o fiado de ${quanto}, que venceu no dia ${vence}.`, recado: '' }
  }))
  const chegadas = !liga.encomenda ? [] : encomendas.filter((e) => chegou(e, dia)).map(({ id, de, nome, item, texto }): AvisoDoLivro => ({
    chave: `chegou|${id}`, de, aviso: `Chegou a encomenda de ${nome}: ${item?.nome ?? texto}.`, recado: 'Sua encomenda chegou. Passe na loja para retirar.',
  }))
  return [...fiados, ...chegadas]
}
