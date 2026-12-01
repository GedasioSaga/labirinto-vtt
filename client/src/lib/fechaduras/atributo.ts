import type { Personagem } from '../personagem'
import { semAcento } from '../semAcento'
import type { AtributoDoSistema } from '../sistemaDeRpg'
import type { Fechadura, TipoDeFechadura } from './tipos'

/**
 * O ATRIBUTO QUE AJUDA (docs/design/fechaduras/PLANO.md, pendência do núcleo):
 * a ficha forte arromba com a zona maior, a ágil tem mais janela no Lock pick,
 * a atenta ouve o clique do Cofre por mais tempo. A porta guarda o NOME do
 * atributo (o sistema da mesa decide quais existem); a tela do jogador lê o
 * valor na ficha dele e passa à lógica do tipo, que alarga até o teto dela.
 */

/** O atributo que ajuda por padrão em cada tipo; os outros tipos não têm. */
export const ATRIBUTO_PADRAO: Readonly<Partial<Record<TipoDeFechadura, string>>> = { lockpick: 'Agilidade', cofre: 'Percepção', arrombar: 'Força' }

/** Quanto cada ponto do atributo alarga (1%); a lógica do tipo corta no teto. */
export const ALARGAR_POR_PONTO = 0.01

/** O teto do alargar: 25% a mais de janela ou de zona (o mesmo `ALARGAR_MAX` do Lock pick, do Cofre e do Arrombar). */
export const TETO_DO_ALARGAR = 0.25

/** O nome do atributo que ajuda nesta porta; `null` = nenhum (tipo sem atributo, ou o mestre desligou). */
export function atributoQueAjuda(fechadura: Fechadura): string | null {
  const padrao = ATRIBUTO_PADRAO[fechadura.tipo]
  if (padrao === undefined || fechadura.atributo === false) return null
  // Campo apagado no editor (no meio da digitação) vale o padrão, como no disco (`fechaduraLida`).
  const escrito = fechadura.atributo?.trim() ?? ''
  return escrito === '' ? padrao : escrito
}

/**
 * O valor do atributo na ficha (base + modificador), achado pelo nome ou pela
 * sigla no sistema da mesa, sem diferença de acento nem de maiúscula. `null` =
 * a mesa não tem esse atributo, ou a ficha não tem valor nele.
 */
export function valorNaFicha(nome: string, ficha: Pick<Personagem, 'atributos' | 'modificadoresDosAtributos'>, atributosDoSistema: readonly AtributoDoSistema[]): number | null {
  const procurado = semAcento(nome.trim())
  const atributo = atributosDoSistema.find((a) => semAcento(a.nome.trim()) === procurado || semAcento(a.abreviacao.trim()) === procurado)
  if (atributo === undefined) return null
  const base = ficha.atributos[atributo.id]
  if (base === undefined || !Number.isFinite(base)) return null
  const modificador = ficha.modificadoresDosAtributos[atributo.id] ?? 0
  return base + (Number.isFinite(modificador) ? modificador : 0)
}

/** A fração a mais de janela ou de zona que o valor dá; `null` (sem ficha, sem atributo) e negativo = nada. */
export function alargarDoAtributo(valor: number | null): number {
  return valor === null || valor <= 0 ? 0 : valor * ALARGAR_POR_PONTO
}
