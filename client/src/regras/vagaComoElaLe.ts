/**
 * A VAGA DA MOCHILA COMO A DONA A LÊ (28/12/2026). O item de um verbete oculto, ou mostrado só pelo nome, já chega sem o que ele é
 * ou faz (`nomeDoVerbete.ts`), mas o pente fica fora desse corte: a arma "Item desconhecido", ou só com o nome, ia com a bala
 * dentro, e com ela o tipo, o nome e o dano. E a bala de um verbete, dentro de uma arma comum, só o id diz de quem é: a mesma
 * pergunta da banca (`reveladoNoPino.ts`). Quantas balas há no pente ela segue lendo. Só a leitura dela: o golpe usa a conta de
 * verdade, na máquina do mestre.
 */
import type { MunicaoDaVaga } from '../lib/items'
import type { PenteDaVaga } from '../lib/itens/modelo'
import type { CarriedItem } from '../types/map'
import { verbeteDoItemDoAcervo } from './idDoVerbeteNoAcervo'
import { ITEM_DESCONHECIDO, itemEmDia } from './nomeDoVerbete'
import { leituraDaFonte, rumoDoItemParaEla, soONome, type LeitorDoPreludio } from './reveladoNoPino'

function penteComoElaLe(pente: PenteDaVaga, leitor: LeitorDoPreludio | undefined): PenteDaVaga {
  const verbeteId = verbeteDoItemDoAcervo(pente.balaId)
  if (verbeteId === null) return pente
  const { nome, guarda } = leituraDaFonte(leitor, soONome(verbeteId))
  if (nome && guarda === undefined) return pente
  const { regra: _doMestre, ...semRegra } = pente
  return nome ? semRegra : { ...semRegra, nome: ITEM_DESCONHECIDO }
}

/** "Aceita Bala de Prata": a de um verbete que ela não conhece fica sem o nome. */
function municaoComoElaLe(municao: MunicaoDaVaga, leitor: LeitorDoPreludio | undefined): MunicaoDaVaga {
  const verbeteId = verbeteDoItemDoAcervo(municao.itemId)
  return verbeteId === null || leituraDaFonte(leitor, soONome(verbeteId)).nome ? municao : { ...municao, nome: ITEM_DESCONHECIDO }
}

export function vagaComoElaLe(vaga: CarriedItem, leitor: LeitorDoPreludio | undefined): CarriedItem {
  const dela = { ...itemEmDia(vaga, (id) => rumoDoItemParaEla(leitor, id)) }
  if (dela.doVerbete?.guardado !== undefined || dela.doVerbete?.aindaOculto !== undefined) delete dela.pente
  if (dela.pente !== undefined) dela.pente = penteComoElaLe(dela.pente, leitor)
  if (dela.municoes !== undefined) dela.municoes = dela.municoes.map((municao) => municaoComoElaLe(municao, leitor))
  return dela
}
