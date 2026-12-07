/**
 * DADOS 3D, E9 (docs/design/dados-3d/PLANO.md; plano de encaixe tmp/dado-de-teste/plano.md seção 6, D-7): o desempate de
 * iniciativa rola na mesa 3D SÓ na tela do mestre, sem efeito novo e sem fio. Nada aqui sorteia: os números são os que
 * o `ordenarPelaAgilidade` (lib/batalha/turnos.ts) já gravou em `turnos.d20`, que só o mestre vê.
 * Puro: sem React, sem store, sem DOM.
 */
import type { CartaDaOrdem } from '../../lib/batalha/turnos'

/** Os lados do dado do desempate (o `LADOS_DO_D20` do turnos.ts). */
const LADOS_DO_D20 = 20

export interface D20DoDesempate {
  cartaId: string
  d20: number
}

export interface D20NaMesa extends D20DoDesempate {
  /** O nome que a faixa da ordem mostra para a carta (o rótulo embaixo do número). */
  nome: string
}

/**
 * Os d20 que acabaram de rolar. Só o Ordenar e o Iniciar escrevem número em `turnos.d20`, e escrevem o objeto inteiro
 * de novo (cada grupo empatado rola inteiro); o resto só tira chave (a carta que sai, `semChaves`) ou zera (a troca
 * para "manual"). Então: algum número novo (chave nova ou valor diferente) = rolou agora, e vão TODOS os de agora,
 * também o que repetiu por acaso. Sem número novo = []. Limite aceito: o Ordenar que repete todos os números por
 * acaso e mesmo assim muda a ordem não rola na mesa (a faixa mostra o número de sempre).
 */
export function d20sNovosDoDesempate(antes: Readonly<Record<string, number>>, depois: Readonly<Record<string, number>>): D20DoDesempate[] {
  if (antes === depois) return []
  const entradas = Object.entries(depois)
  const rolou = entradas.some(([cartaId, d20]) => !Object.hasOwn(antes, cartaId) || antes[cartaId] !== d20)
  return rolou ? entradas.map(([cartaId, d20]) => ({ cartaId, d20 })) : []
}

/**
 * Os d20 na ordem da faixa (quem ganhou o desempate primeiro), com o nome de cada carta. Fica de fora o que a mesa não
 * sabe mostrar: a carta que já saiu da ordem e o número fora de 1 a 20 (uma campanha gravada à mão; o sorteio prende).
 */
export function d20sNaOrdemDaFaixa(novos: readonly D20DoDesempate[], cartas: readonly CartaDaOrdem[], nomeDe: (carta: CartaDaOrdem) => string): D20NaMesa[] {
  const porCarta = new Map(novos.map((novo) => [novo.cartaId, novo.d20]))
  const naMesa: D20NaMesa[] = []
  for (const carta of cartas) {
    const d20 = porCarta.get(carta.id)
    if (d20 === undefined || !Number.isInteger(d20) || d20 < 1 || d20 > LADOS_DO_D20) continue
    naMesa.push({ cartaId: carta.id, d20, nome: nomeDe(carta) })
  }
  return naMesa
}
