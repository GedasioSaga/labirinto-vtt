/** Os avisos das ações de grupo e da porta tirada, mais o comprimento do vão de cada tipo de porta. */
import type { DoorKind } from '../../types/map'

export const GROUP_CREATED_TEXT = 'Grupo criado: um clique em qualquer parte pega tudo. Ctrl+Shift+G desfaz'

export const GROUP_NEEDS_TWO_TEXT = 'Selecione 2 ou mais itens para agrupar'

export const GROUP_UNDONE_TEXT = 'Grupo desfeito'

/** O aviso de tirar a porta sozinha (`removeSelected`), o mesmo para o teclado e o botão "Tirar porta". */
export const PORTA_TIRADA_TEXT = 'Porta tirada; a parede ficou inteira — Ctrl+Z desfaz'

/** O "Tamanho" de vários que não mudou ninguém: todos já no limite do tipo deles (22/12/2026, item 26). */
export const JA_NO_MAIOR_TAMANHO_TEXT = 'Já estão no maior tamanho.'
export const JA_NO_MENOR_TAMANHO_TEXT = 'Já estão no menor tamanho.'
export const LINHA_SE_SOLTOU_TEXT = 'Uma linha de trem que não estava escolhida se soltou: para se ligarem, as linhas precisam da mesma bitola.'

/** Um aviso só dos travados que ficaram, por mais vezes que o mestre aperte Delete. */
export const CHAVE_DOS_TRAVADOS = 'travados-ficaram'

/** Os travados que ficaram no Apagar de vários, no recortar e no "Apagar todos os objetos" (22/12/2026, item 26). */
export function textoDosTravadosQueFicaram(quantos: number, nome: 'item' | 'objeto'): string {
  if (quantos === 1) return `1 ${nome} travado ficou. Destrave para apagar.`
  return `${quantos} ${nome === 'item' ? 'itens' : 'objetos'} travados ficaram. Destrave para apagar.`
}

/** Um aviso só do que virou secreto, por mais salas que a borracha apague. */
export const CHAVE_DO_SEGREDO = 'viraram-secretos'

/** "luz, papel e desafio". */
const emLista = new Intl.ListFormat('pt-BR', { type: 'conjunction' })

/** O que aconteceu com o segredo ao apagar a sala secreta ou o móvel que o escondia (23/12/2026). */
export interface SegredoAoApagar {
  /** Quantos só não chegavam aos jogadores por causa do que saiu, e viraram secretos. */
  readonly quantos: number
  /** Um jogador já conhecia a sala: nada dela virou secreto. */
  readonly jaConheciam: boolean
  /** O que ficou lá e não tem a chave de secreto. */
  readonly semChave: readonly string[]
}

/** `null` = nada a dizer. */
export function textoDosQueViraramSecretos({ quantos, jaConheciam, semChave }: SegredoAoApagar): string | null {
  const partes = [
    ...(quantos === 0 ? [] : [`${quantos === 1 ? '1 item virou secreto: estava escondido' : `${quantos} itens viraram secretos: estavam escondidos`} dos jogadores só pelo que saiu.`]),
    ...(jaConheciam ? ['Um jogador já conhecia a sala secreta: o que estava nela não virou secreto, e agora todos podem ver.'] : []),
    ...(semChave.length === 0 ? [] : [`O que havia de ${emLista.format(semChave)} na sala secreta fica à vista: cubra com uma Zona oculta.`]),
  ]
  return partes.length === 0 ? null : `${partes.join(' ')} Ctrl+Z desfaz.`
}

/** O "Destravar tudo": quantos soltaram, que podem estar fora da vista (22/12/2026, item 26). */
export function textoDosDestravados(quantos: number): string {
  return quantos === 1 ? '1 item destravado — Ctrl+Z desfaz' : `${quantos.toLocaleString('pt-BR')} itens destravados — Ctrl+Z desfaz`
}

/** "Levar ao piso" pôs a escada no piso aonde ela levava: ela vai sem destino (`comSelecaoNoPiso`). */
export const ESCADA_SEM_DESTINO_TEXT = 'A escada já levava a este piso e ficou sem destino. Ligue de novo em "Leva ao piso"'

/** A ficha da escada recusa "Piso" e "Leva ao piso" com o mesmo número (`setStairPisos`): a ligação que havia fica. */
export const ESCADA_NO_PROPRIO_PISO_TEXT = 'A escada liga dois pisos: "Piso" e "Leva ao piso" precisam ser diferentes'

export const UNGROUP_NOTHING_TEXT = 'Nada do que está selecionado faz parte de um grupo'

/**
 * Comprimento padrão (px de mundo) do vão que a ferramenta "Porta" abre ao
 * clicar em cima de uma parede, por `DoorKind` — antes desta fase era um
 * único literal (`DOOR_LENGTH = 32`, hoje só o caso `normal`). `double`/`gate`
 * pedem vão mais largo pra ler como porta dupla/portão na escala usual do
 * grid (64px, ver createEmptyMap acima). Usado tanto por `addDoorOnWall`
 * (porta nova) quanto por `setWallDoorKind` (porta existente trocando de
 * tipo) — ambos calculam o comprimento aqui e passam o número pronto pra
 * mapFactory, que não conhece esta tabela (mesma separação de
 * responsabilidade de `wallKind`/`buildWallFromDraft`).
 */
export const DOOR_LENGTH_BY_KIND: Record<DoorKind, number> = { normal: 32, double: 64, gate: 96 }


