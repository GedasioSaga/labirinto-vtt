import type { ItemDoCatalogo } from '../../acervoDeItens'
import { ALVOS_MAX } from '../../batalha/combate'
import type { ConfiraDoItem } from '../modelo'
import { comConfira } from './comum'

/**
 * O REPARO DOS ALVOS DAS ARMAS CONVERTIDAS (B5b do balanceador, "Sobras do fechamento 2"). Até o 6e0129a7
 * (30/11/2026) a conversão dos cartões e do livro gravava `ataque.alvos` 1, e o Atacar passou a honrar o
 * Alvos no 54b99961: a arma antiga que pegava vários alvos virou de um só. A conversão só roda uma vez,
 * então o dado salvo ficou. Decisão do Claude (30/11, desfazível): o reparo vale SÓ para a arma que ainda
 * tem o "Confira" da conversão (o mestre não conferiu; o campo só nasce da conversão e o mestre o apaga
 * ao conferir) e Alvos 1. Ela passa ao teto da batalha, com um "Confira" novo. A conferida fica com o
 * 1 que o mestre deixou. Puro; quem grava, com a cópia de antes, é `stores/conversaoDosItens.ts`.
 */

export const ORIGEM_DO_REPARO_DOS_ALVOS = 'conversão: o reparo dos alvos (30/11/2026)'

/** A frase da linha dos alvos acaba sempre assim, tanto na conversão nova (6e0129a7) quanto no reparo. */
const FIM_DA_LINHA_DOS_ALVOS = 'confira os alvos'

const LINHA_DO_REPARO: ConfiraDoItem = {
  texto: `A arma foi convertida com 1 alvo; ficou ${ALVOS_MAX}, o teto da batalha, como o Atacar de antes; ${FIM_DA_LINHA_DOS_ALVOS}`,
  antes: '1',
  depois: String(ALVOS_MAX),
  origem: ORIGEM_DO_REPARO_DOS_ALVOS,
}

function precisaDoReparo(item: ItemDoCatalogo): boolean {
  const confira = item.confira ?? []
  return item.ataque?.alvos === 1 && confira.length > 0 && !confira.some((linha) => linha.texto.endsWith(FIM_DA_LINHA_DOS_ALVOS))
}

/** Só os itens reparados, já com o teto e o "Confira" novo. Nada a reparar: lista vazia (rodar de novo não muda nada). */
export function itensComOsAlvosReparados(itens: readonly ItemDoCatalogo[]): ItemDoCatalogo[] {
  return itens.filter(precisaDoReparo).flatMap((item) => {
    if (item.ataque === undefined) return []
    const confira = comConfira(item.confira, [LINHA_DO_REPARO])
    return [{ ...item, ataque: { ...item.ataque, alvos: ALVOS_MAX }, ...(confira === undefined ? {} : { confira }) }]
  })
}
