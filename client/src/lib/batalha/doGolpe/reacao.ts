/**
 * A reação em cada alvo do golpe que espera: rolar, resolver, passar sem dano e saber se ainda falta
 * alguém. Saiu de `golpe.ts` no corte da Fase 3; a fachada reexporta tudo, então importe de lá, como
 * sempre.
 */

import type { GolpeDaBatalha, AlvoDoGolpe, VantagemNaRolagem, CriticoDoSelo, RolagemDaReacao, SaidaDaReacao } from '../combate'
import { danoFinal } from '../reacao'

function comAlvo(golpe: GolpeDaBatalha, tokenId: string, mudar: (alvo: AlvoDoGolpe) => AlvoDoGolpe | null): GolpeDaBatalha {
  const indice = golpe.alvos.findIndex((alvo) => alvo.tokenId === tokenId)
  const alvo = golpe.alvos[indice]
  if (alvo === undefined) return golpe
  const novo = mudar(alvo)
  if (novo === null) return golpe
  const alvos = [...golpe.alvos]
  alvos[indice] = novo
  return { ...golpe, alvos }
}

/**
 * A rolagem (ou rerolagem) do alvo. Alvo resolvido ou que não reage: o MESMO
 * golpe. `d20DaEsquiva` (F2, revisão da fatia E: o alvo Marcado) = o dado que
 * vale para Esquivar e Contra-atacar.
 */
export function rolarReacao(golpe: GolpeDaBatalha, tokenId: string, modificador: number, d20: number, vantagem?: VantagemNaRolagem, d20DaEsquiva?: number, critico?: CriticoDoSelo | null): GolpeDaBatalha {
  return comAlvo(golpe, tokenId, (alvo) => {
    if (alvo.danoFinal !== undefined || !alvo.podeReagir) return null
    const rolagem: RolagemDaReacao = { d20, modificador, total: d20 + modificador, vezes: (alvo.rolagem?.vezes ?? 0) + 1 }
    if (vantagem !== undefined) rolagem.vantagem = vantagem
    if (d20DaEsquiva !== undefined) rolagem.d20DaEsquiva = d20DaEsquiva
    // L10 (CRI): a faixa e o multiplicador do crítico desta reação (`criticoDaReacao`) ficam na rolagem.
    if (critico?.critaAte !== undefined) rolagem.critaAte = critico.critaAte
    if (critico?.critico !== undefined) rolagem.critico = critico.critico
    return { ...alvo, rolagem }
  })
}

/**
 * O alvo resolvido com a saída: o dano final (contra-ataque = 0, Q6). Quem
 * confere se a saída foi liberada pelo dado é a store (`saidasPossiveis`).
 * Já resolvido: o MESMO golpe.
 */
export function resolverAlvo(golpe: GolpeDaBatalha, tokenId: string, saida: SaidaDaReacao): GolpeDaBatalha {
  return comAlvo(golpe, tokenId, (alvo) => {
    if (alvo.danoFinal !== undefined) return null
    return { ...alvo, saida, danoFinal: alvo.dano === null ? 0 : danoFinal(alvo.dano, saida, alvo.rolagem?.critico) }
  })
}

/**
 * R3 (lote de 01/11): o alvo passa sem tomar dano, rolado ou não. Saída
 * "esquiva" com `danoFinal` 0, para nada adiante (selo, marca, contra) ler um
 * acerto. Já resolvido: o MESMO golpe. A marca `semDanoNaMesa` tira o
 * "Esquivar" e o "Ao esquivar": a mesa decidiu, o alvo não esquivou (08/12/2026).
 */
export function passarSemDano(golpe: GolpeDaBatalha, tokenId: string): GolpeDaBatalha {
  return comAlvo(golpe, tokenId, (alvo) => (alvo.danoFinal !== undefined ? null : { ...alvo, saida: 'esquiva', danoFinal: 0, semDano: true, semDanoNaMesa: true }))
}

/** O golpe ainda tem alvo esperando? */
export function golpePendente(golpe: GolpeDaBatalha): boolean {
  return golpe.alvos.some((alvo) => alvo.danoFinal === undefined)
}
