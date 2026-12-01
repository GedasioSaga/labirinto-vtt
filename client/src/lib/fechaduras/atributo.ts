import type { Personagem } from '../personagem'
import { semAcento } from '../semAcento'
import { rankDoValor, type AtributoDoSistema } from '../sistemaDeRpg'
import type { Fechadura, TipoDeFechadura } from './tipos'

/**
 * O ATRIBUTO QUE AJUDA (docs/design/fechaduras/PLANO.md, pendência do núcleo):
 * a ficha forte arromba com a zona maior, a ágil tem mais janela no Lock pick,
 * a atenta ouve o clique do Cofre por mais tempo. A porta guarda o NOME do
 * atributo (o sistema da mesa decide quais existem); a tela do jogador lê a
 * ajuda na ficha dele e passa à lógica do tipo, e o host confere a mesma conta
 * (`net/fechaduraNoHost.ts`).
 */

/** O atributo que ajuda por padrão em cada tipo; os outros tipos não têm. */
export const ATRIBUTO_PADRAO: Readonly<Partial<Record<TipoDeFechadura, string>>> = { lockpick: 'Agilidade', cofre: 'Percepção', arrombar: 'Força' }

/**
 * Os parentes do padrão na mesa que não o tem (G3): o Dragon Ball Tales não
 * tem Agilidade nem Percepção, e a Destreza e a Sabedoria fazem o papel. Só
 * valem quando a porta usa o padrão; o nome que o mestre escreveu vale só ele.
 */
export const PARENTES_DO_PADRAO: Readonly<Partial<Record<TipoDeFechadura, readonly string[]>>> = { lockpick: ['Destreza'], cofre: ['Sabedoria'] }

/** Sem tabela de rank no sistema: cada ponto do atributo alarga 1%. */
export const ALARGAR_POR_PONTO = 0.01

/**
 * Com tabela de rank (G3): cada rank alarga 2,5%, e o R10 chega ao teto. No
 * One Piece a Força vai a milhares (o R2 começa em 40): por ponto, quase toda
 * ficha batia no teto.
 */
export const ALARGAR_POR_RANK = 0.025

/** O teto do alargar: 25% a mais de janela ou de zona (o mesmo `ALARGAR_MAX` do Lock pick, do Cofre e do Arrombar). */
export const TETO_DO_ALARGAR = 0.25

/** O que a ficha traz à fechadura: o atributo achado na mesa, o valor, o rank e a fração a mais. */
export interface AjudaDoAtributo {
  /** O nome como a mesa o chama ("Destreza" quando a porta pede a Agilidade de padrão numa mesa sem ela). */
  nome: string
  valor: number
  /** O rank na tabela do sistema; `null` = o atributo não tem tabela (aí vale o ponto). */
  rank: number | null
  /** A fração a mais de janela ou de zona, já cortada no teto. */
  alargar: number
}

type FichaQueAjuda = Pick<Personagem, 'atributos' | 'modificadoresDosAtributos'>

/** O nome do atributo que ajuda nesta porta; `null` = nenhum (tipo sem atributo, ou o mestre desligou). */
export function atributoQueAjuda(fechadura: Fechadura): string | null {
  const padrao = ATRIBUTO_PADRAO[fechadura.tipo]
  if (padrao === undefined || fechadura.atributo === false) return null
  // Campo apagado no editor (no meio da digitação) vale o padrão, como no disco (`fechaduraLida`).
  const escrito = fechadura.atributo?.trim() ?? ''
  return escrito === '' ? padrao : escrito
}

function atributoDaMesa(nome: string, atributosDoSistema: readonly AtributoDoSistema[]): AtributoDoSistema | undefined {
  const procurado = semAcento(nome.trim())
  return atributosDoSistema.find((a) => semAcento(a.nome.trim()) === procurado || semAcento(a.abreviacao.trim()) === procurado)
}

function valorDoAtributo(atributo: AtributoDoSistema, ficha: FichaQueAjuda): number | null {
  const base = ficha.atributos[atributo.id]
  if (base === undefined || !Number.isFinite(base)) return null
  const modificador = ficha.modificadoresDosAtributos[atributo.id] ?? 0
  return base + (Number.isFinite(modificador) ? modificador : 0)
}

/**
 * O valor do atributo na ficha (base + modificador), achado pelo nome ou pela
 * sigla no sistema da mesa, sem diferença de acento nem de maiúscula. `null` =
 * a mesa não tem esse atributo, ou a ficha não tem valor nele.
 */
export function valorNaFicha(nome: string, ficha: FichaQueAjuda, atributosDoSistema: readonly AtributoDoSistema[]): number | null {
  const atributo = atributoDaMesa(nome, atributosDoSistema)
  return atributo === undefined ? null : valorDoAtributo(atributo, ficha)
}

/** A fração a mais que o valor dá: pelo rank quando o atributo tem tabela, pelo ponto quando não; negativo = nada. */
export function alargarDoValor(valor: number, rank: number | null): number {
  const bruto = rank === null ? valor * ALARGAR_POR_PONTO : rank * ALARGAR_POR_RANK
  return bruto <= 0 ? 0 : Math.min(TETO_DO_ALARGAR, bruto)
}

/**
 * A ajuda da ficha nesta porta: o atributo que ela pede (ou o parente do
 * padrão na mesa que não o tem), o valor, o rank e a fração a mais. `null` =
 * nenhuma (sem atributo na porta, mesa sem ele, ficha sem valor nele).
 */
export function ajudaDaFicha(fechadura: Fechadura, ficha: FichaQueAjuda, atributosDoSistema: readonly AtributoDoSistema[]): AjudaDoAtributo | null {
  const pedido = atributoQueAjuda(fechadura)
  if (pedido === null) return null
  // O `false` (desligado) já saiu acima: aqui, não-texto é o ausente.
  const ehOPadrao = typeof fechadura.atributo !== 'string' || fechadura.atributo.trim() === ''
  const nomes = ehOPadrao ? [pedido, ...(PARENTES_DO_PADRAO[fechadura.tipo] ?? [])] : [pedido]
  for (const nome of nomes) {
    const atributo = atributoDaMesa(nome, atributosDoSistema)
    if (atributo === undefined) continue
    const valor = valorDoAtributo(atributo, ficha)
    if (valor === null) return null
    const rank = rankDoValor(atributo.rank, valor)
    return { nome: atributo.nome, valor, rank, alargar: alargarDoValor(valor, rank) }
  }
  return null
}

/** A fração a mais que a tela passa à lógica; sem ajuda (o "Testar" do mestre, a ficha sem o atributo), nada. */
export function alargarDoAtributo(ajuda: AjudaDoAtributo | null): number {
  return ajuda === null ? 0 : ajuda.alargar
}
