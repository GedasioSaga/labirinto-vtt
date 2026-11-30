import type { SeloDaBatalha } from './combate'
import { regrasDoSelo } from './condicoes'
import { selosDoToken } from './selos'
import type { CartaDaOrdem } from './turnos'

/**
 * L3 DO LABORATÓRIO (GUA, docs/design/laboratorio-de-mecanicas/PLANO.md §6): a guarda da peça Dano e cura. "Parte do dano
 * que eu recebo vai para quem pôs a condição: X%, se estiver a até N casas" (`RegrasDoSelo.guarda`, quem pôs em
 * `SeloDaBatalha.posPor`). Sem posição (o treino sem mapa, a Arena) vale. Puro: a store (`stores/batalha/golpe.ts`) manda a
 * parte pelo Escudo e pelos cortes de quem pôs, sem reação, na mesma linha do golpe (o Desfazer volta os dois).
 *
 * Decisões do Claude: (1) vale a primeira guarda do alvo cujo guardião pode guardar; (2) quem pôs precisa estar na luta e
 * de pé, e não guarda o golpe dele mesmo nem se guarda; (3) a parte do guardião é arredondada para baixo, o resto fica no
 * alvo (50% de 45 = 22 nele, 23 no alvo).
 */

/** A guarda que vale num golpe: o nome do selo (o registro diz "Guardado: …") e quem recebe a parte. */
export interface GuardaNoAlvo {
  nome: string
  porcento: number
  /** Quem pôs: o personagem e a ficha dele nesta luta. */
  personagemId: string
  tokenId: string
}

/** O que a guarda lê da mesa: as cartas da luta, quem caiu e a distância entre duas fichas (`null` = sem posição). */
export interface MesaDaGuarda {
  cartas: readonly Pick<CartaDaOrdem, 'tokenId' | 'personagemId'>[]
  caidos: ReadonlySet<string>
  casasEntre: (deTokenId: string, ateTokenId: string) => number | null
}

/** A guarda que vale no golpe de `atacanteTokenId` em `alvoTokenId`; `null` = nenhuma (o dano fica todo no alvo). */
export function guardaNoAlvo(selos: readonly SeloDaBatalha[] | undefined, alvoTokenId: string, atacanteTokenId: string, mesa: MesaDaGuarda): GuardaNoAlvo | null {
  for (const selo of selosDoToken(selos, alvoTokenId)) {
    const guarda = regrasDoSelo(selo)?.guarda
    const personagemId = selo.posPor
    if (guarda === undefined || personagemId === undefined) continue
    const carta = mesa.cartas.find((candidata) => candidata.personagemId === personagemId)
    if (carta === undefined || carta.tokenId === alvoTokenId || carta.tokenId === atacanteTokenId || mesa.caidos.has(carta.tokenId)) continue
    const distancia = mesa.casasEntre(alvoTokenId, carta.tokenId)
    if (distancia !== null && distancia > guarda.casas) continue
    return { nome: selo.nome, porcento: guarda.porcento, personagemId, tokenId: carta.tokenId }
  }
  return null
}

/** A parte do dano que vai para quem pôs (para baixo); o resto fica no alvo. */
export function parteDaGuarda(dano: number, porcento: number): number {
  return Math.max(0, Math.floor((dano * porcento) / 100))
}
