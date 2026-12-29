import type { CombateDoPersonagem, Derrubado } from './combate'
import type { ContaDeDerrubados } from './requisitos/contexto'

/**
 * A CONTA DE DERRUBADOS (o requisito B9, "só abre quando derrubar N inimigos"). A lista só cresce; zerar a conta
 * move o começo dela (`derrubouDesde`), para o Desfazer de uma linha tirar só o que aquela linha pôs. Só entra na
 * lista quem tem técnica que conta (`contaQuemDerruba`, em queda.ts): a batalha sem o requisito não ganha campo.
 *
 * Puro: sem store, sem rede.
 */

/** Quantos derrubados uma ficha guarda numa batalha; passou disso, o novo não entra. */
export const DERRUBADOS_MAX = 200

type ComAConta = Pick<CombateDoPersonagem, 'derrubou' | 'derrubouDesde'>

export function contarDerrubados(combate: ComAConta | undefined): ContaDeDerrubados {
  const lista = (combate?.derrubou ?? []).slice(combate?.derrubouDesde ?? 0)
  const semInvocados = lista.filter((derrubado) => derrubado.invocado !== true)
  const diferentes = (quais: readonly Derrubado[]): number => new Set(quais.map((derrubado) => derrubado.quem)).size
  return { so: diferentes(semInvocados), comInvocados: diferentes(lista), comRepetidos: semInvocados.length, tudo: lista.length }
}

/** Todos os que ele derrubou desde o começo da batalha (a condição "derrubar alguém nesta vez" compara dois momentos). */
export function derrubadosNaBatalha(combate: ComAConta | undefined): number {
  return combate?.derrubou?.length ?? 0
}

export function comDerrubado(combate: CombateDoPersonagem, derrubado: Derrubado): CombateDoPersonagem {
  const antes = combate.derrubou ?? []
  return antes.length >= DERRUBADOS_MAX ? combate : { ...combate, derrubou: [...antes, derrubado] }
}

/** A conta volta a zero (o requisito com "zera ao usar"). */
export function comAContaZerada(combate: CombateDoPersonagem): CombateDoPersonagem {
  const quantos = derrubadosNaBatalha(combate)
  return quantos === (combate.derrubouDesde ?? 0) ? combate : { ...combate, derrubouDesde: quantos }
}

/**
 * O Desfazer: tira de `atual` os que a linha acrescentou (`antes` → `depois`), do fim para o começo, e puxa o começo
 * da conta junto quando ele estava depois de quem saiu.
 */
export function derrubadosSemALinha(atual: ComAConta, antes: ComAConta, depois: ComAConta): ComAConta {
  const lista = [...(atual.derrubou ?? [])]
  let desde = atual.derrubouDesde === depois.derrubouDesde ? (antes.derrubouDesde ?? 0) : (atual.derrubouDesde ?? 0)
  for (const novo of (depois.derrubou ?? []).slice(antes.derrubou?.length ?? 0)) {
    let onde = lista.length - 1
    while (onde >= 0 && (lista[onde]?.quem !== novo.quem || lista[onde]?.invocado !== novo.invocado)) onde -= 1
    if (onde < 0) continue
    lista.splice(onde, 1)
    if (onde < desde) desde -= 1
  }
  return { ...(lista.length === 0 ? {} : { derrubou: lista }), ...(desde <= 0 ? {} : { derrubouDesde: desde }) }
}
