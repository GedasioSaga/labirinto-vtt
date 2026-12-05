import { avaliarRequisitos } from './avaliar'
import type { ContextoDosRequisitos, QuemUsaNoContexto } from './contexto'
import { fraseDoRequisitoNoMeio } from './frases'
import { requisitoSoltoLido } from './ler'
import type { Requisito, TipoDeRequisito } from './modelo'

/**
 * Laboratório L4 (SOS, docs/design/laboratorio-de-mecanicas/PLANO.md §4 linha 4): o "Só se" e o "Enquanto" são um
 * componente só. Até 3 estados da lista dos requisitos, todos valendo, conferidos na hora:
 * - no golpe ("Só se"), em cada alvo: o multiplicador extra e o dano a mais só nos alvos que cumprem;
 * - na passiva ("Enquanto"), a cada leitura dela: a Raça, o Muda atributo, o Dispara sozinha e o Resiste só valem
 *   enquanto o estado for verdade.
 * O que o app não sabe (sem frente, sem mapa, a vida escondida) não liga: o "Só se" só vale com certeza.
 */

export const ESTADOS_DO_SO_SE_MAX = 3

/** Os estados de quem usa: valem no "Só se" do golpe e no "Enquanto" da passiva. */
export const ESTADOS_DE_QUEM_USA: readonly TipoDeRequisito[] = ['vida', 'escudo', 'contador', 'ligada', 'selo', 'naForma']

/** Os estados do alvo: só no "Só se" do golpe (a passiva não tem alvo). */
export const ESTADOS_DO_ALVO: readonly TipoDeRequisito[] = ['alvoComSelo', 'alvoVida', 'alvoMarcado', 'alvoJaAgiu', 'alvoDeCostas']

/** Onde o componente mora: no golpe ("só se") ou na passiva ("enquanto"). */
export type OndeDoSoSe = 'golpe' | 'passiva'

/** De 1 a 3 estados, todos valendo. */
export type SoSe = readonly Requisito[]

/** Os tipos que o editor oferece em cada lugar. */
export function tiposDoSoSe(onde: OndeDoSoSe): readonly TipoDeRequisito[] {
  return onde === 'golpe' ? [...ESTADOS_DE_QUEM_USA, ...ESTADOS_DO_ALVO] : ESTADOS_DE_QUEM_USA
}

export type SoSeLido = { ok: true; soSe: SoSe } | { ok: false; motivo: string }

/** Lê a lista gravada; o `id` de cada estado é a posição (`s1` a `s3`). Nada gasta: o "Só se" só confere. */
export function lerSoSe(valor: unknown, onde: OndeDoSoSe): SoSeLido {
  const nome = onde === 'golpe' ? '"só se"' : '"enquanto"'
  if (!Array.isArray(valor) || valor.length === 0 || valor.length > ESTADOS_DO_SO_SE_MAX) return { ok: false, motivo: `o ${nome} pede de 1 a ${ESTADOS_DO_SO_SE_MAX} estados` }
  const tipos = tiposDoSoSe(onde)
  const soSe: Requisito[] = []
  for (const [indice, cru] of valor.entries()) {
    const lido = requisitoSoltoLido(cru, `s${indice + 1}`)
    if (typeof lido === 'string') return { ok: false, motivo: `${nome}: ${lido}` }
    if (!tipos.includes(lido.tipo)) return { ok: false, motivo: `${nome}: "${lido.tipo}" não é um estado que ele confere` }
    if ('gasta' in lido && lido.gasta === true) return { ok: false, motivo: `${nome}: só confere, não gasta nada` }
    soSe.push(lido)
  }
  return { ok: true, soSe }
}

/** Todos os estados valem neste retrato (com o alvo dele, no golpe). Sem "Só se" = vale sempre. */
export function soSeVale(soSe: SoSe | undefined, ctx: ContextoDosRequisitos): boolean {
  if (soSe === undefined || soSe.length === 0) return true
  const avaliacao = avaliarRequisitos({ todos: soSe }, ctx)
  return avaliacao.veredito === 'cumpre' && avaliacao.itens.every((item) => item.estado === 'ok')
}

/**
 * L4 (SOS 1): o "Enquanto" da passiva, conferido a cada leitura com o retrato de quem tem a passiva (`retratoDoDono`,
 * `montar.ts`). Sem "Enquanto" = vale sempre; sem retrato (quem lê não sabe o estado do dono) = não liga, como o "Só se".
 */
export function enquantoVale(enquanto: SoSe | undefined, dono: QuemUsaNoContexto | null): boolean {
  if (enquanto === undefined || enquanto.length === 0) return true
  return dono !== null && soSeVale(enquanto, { quemUsa: dono })
}

/** A frase do resumo: "só se alvo com vida abaixo de 30%" ou "enquanto vida abaixo de 30%". */
export function fraseDoSoSe(soSe: SoSe, onde: OndeDoSoSe): string {
  return `${onde === 'golpe' ? 'só se' : 'enquanto'} ${soSe.map(fraseDoRequisitoNoMeio).join(' e ')}`
}
