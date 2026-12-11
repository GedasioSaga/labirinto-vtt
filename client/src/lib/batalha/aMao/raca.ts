/**
 * A raça e o corpo a corpo das mecânicas à mão: a linha de raça do dono (redução, soma no corpo a
 * corpo, resistências, saídas tiradas) e a soma das técnicas corpo a corpo. Saiu de `mecanicasAMao.ts`
 * no corte da Fase 3; a fachada reexporta tudo, então importe de lá, como sempre.
 */

import type { Personagem } from '../../personagem'
import type { ParteDoBonus, SaidaDaReacao } from '../combate'
import { enquantoVale } from '../requisitos/soSe'
import type { QuemUsaNoContexto } from '../requisitos/contexto'
import type { ChaveDaMecanica, ResisteAMao, RacaAMao, CorpoACorpoAMao } from './tipos'
import { mecanicaDoCartao, chavesDoDono } from './consulta'

/** Kit magnético (E3): as Resiste das passivas montadas do dono, na ordem das chaves. */
export function resistesDoDono(chaves: readonly ChaveDaMecanica[]): ResisteAMao[] {
  return chaves.flatMap((chave) => {
    const resiste = mecanicaDoCartao(chave)?.resiste
    return resiste === undefined ? [] : [resiste]
  })
}

/**
 * F2 (fatia E): a raça do dono na tabela (a primeira chave com `raca` que vale agora); `null` = a raça não faz nada no
 * app. L4 (SOS 1): a raça com "Enquanto" só vale com o retrato do dono (`dono`) cumprindo o estado; sem retrato, não liga.
 */
export function racaDoDono(chaves: readonly ChaveDaMecanica[], dono: QuemUsaNoContexto | null = null): RacaAMao | null {
  for (const chave of chaves) {
    const raca = mecanicaDoCartao(chave)?.raca
    if (raca !== undefined && enquantoVale(raca.enquanto, dono)) return raca
  }
  return null
}

/**
 * L4 (SOS 1): o que o Muda atributo das passivas montadas do dono soma AGORA, por alvo do mod (o "Enquanto" conferido
 * nesta leitura com o retrato do dono, montado só quando alguma passiva tem "Enquanto"). Nenhuma = `{}`.
 */
export function bonusDasPassivas(chaves: readonly ChaveDaMecanica[], donoAgora: () => QuemUsaNoContexto | null): Record<string, ParteDoBonus[]> {
  const bonus: Record<string, ParteDoBonus[]> = {}
  let dono: QuemUsaNoContexto | null | undefined
  for (const chave of chaves) {
    const atributos = mecanicaDoCartao(chave)?.atributosDaPassiva
    if (atributos === undefined) continue
    if (atributos.enquanto !== undefined && dono === undefined) dono = donoAgora()
    if (!enquantoVale(atributos.enquanto, dono ?? null)) continue
    for (const mod of atributos.mods) bonus[mod.alvo] = [...(bonus[mod.alvo] ?? []), { nome: atributos.nome, delta: mod.delta }]
  }
  return bonus
}

/** F2 (fatia E, Superioridade do Ogro): o dano recebido que a raça tira; `null` = nenhum. */
export function reducaoDaRaca(personagem: Pick<Personagem, 'id' | 'abas' | 'escolhas'>, dono: QuemUsaNoContexto | null = null): { nome: string; porcento: number } | null {
  return racaDoDono(chavesDoDono(personagem), dono)?.reducao ?? null
}

/**
 * F2 (fatia E, Orgulho dos Ogros): as saídas da reação que a raça tira (só
 * Defender e Receber), menos na ficha com `esquivaNormal` (a Ryoko). Vazio =
 * nenhuma.
 */
export function saidasTiradasDoDono(chaves: readonly ChaveDaMecanica[], dono: QuemUsaNoContexto | null = null): SaidaDaReacao[] {
  if (racaDoDono(chaves, dono)?.soDefende !== true) return []
  return chaves.some((chave) => mecanicaDoCartao(chave)?.esquivaNormal === true) ? [] : ['esquiva', 'contra']
}

/** F2 (fatia E): a técnica corpo a corpo da tabela; `null` = não é (ou não está na tabela). */
export function corpoACorpoDe(cartao: ChaveDaMecanica): CorpoACorpoAMao | null {
  return mecanicaDoCartao(cartao)?.corpoACorpo ?? null
}

/**
 * F2 (fatia E, Força Aumentada do Ogro): o dano corpo a corpo que a raça soma
 * neste golpe. `cartaoId` `null` = o Atacar, que soma quando `atacarCorpoACorpo`
 * (sem arma, ou arma que não atira nem é de arremesso); a técnica soma só
 * com `corpoACorpo.somaDaRaca`.
 */
export function somaCorpoACorpo(chaves: readonly ChaveDaMecanica[], cartaoId: ChaveDaMecanica | null, atacarCorpoACorpo: boolean, dono: QuemUsaNoContexto | null = null): number {
  const soma = racaDoDono(chaves, dono)?.somaCorpoACorpo ?? 0
  if (soma <= 0) return 0
  if (cartaoId === null) return atacarCorpoACorpo ? soma : 0
  return corpoACorpoDe(cartaoId)?.somaDaRaca === true ? soma : 0
}
