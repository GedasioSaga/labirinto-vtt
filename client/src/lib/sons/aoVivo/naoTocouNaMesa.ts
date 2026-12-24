import type { MotivoDaRecusa } from './motor'

/**
 * O SOM QUE NÃO TOCOU NA TELA DE ALGUÉM (24/12/2026): o que a linha da página Sons diz ao mestre. A ponte anota cada
 * `som.falhou` com o nome de quem o mandou; o nome é só do mestre e nunca volta à rede. Puro: lê também a janela dos sons.
 */

/** Uma tela da mesa em que o toque não soou. */
export interface FalhaNaMesa {
  /** O nome do jogador, ou `APARELHO_DA_MESA`. */
  quem: string
  motivo: MotivoDaRecusa
}

/** Por id do som da biblioteca, as telas em que o último toque dele não soou; som sem falha não entra. */
export type NaoTocouNaMesa = Readonly<Record<string, readonly FalhaNaMesa[]>>

/** A tela da mesa (TV) e o jogador que já saiu da lista: não há nome para dizer. */
export const APARELHO_DA_MESA = 'um aparelho da mesa'

/** O som não tocou em tela nenhuma, nem na do mestre: o YouTube recusou o próprio vídeo. */
export const TODA_A_MESA = 'toda a mesa'

/** Nomes por motivo; daí em diante, "e mais N". */
const NOMES_POR_EXTENSO = 4

/** Por que não soou, e o que falta, na tela de quem joga. */
const PORQUE: Readonly<Record<MotivoDaRecusa, string>> = {
  'sem-gesto': 'falta um clique na tela do jogo',
  'nao-carregou': 'o som não abriu lá',
  atrasado: 'o som demorou a chegar lá',
  'limite-de-loops': 'já há sons demais repetindo lá',
  'fonte-invalida': 'o som não abriu lá',
  'fonte-sem-suporte': 'o navegador de lá não toca este som',
  'youtube-bloqueado': 'este vídeo não toca fora do YouTube',
  'youtube-indisponivel': 'o vídeo foi removido ou é privado',
}

/** "Ana", "Ana e Bia", "Ana, Bia e Caio", "Ana, Bia, Caio, Duda e mais 2". */
function listaDeNomes(nomes: readonly string[]): string {
  if (nomes.length > NOMES_POR_EXTENSO) return `${nomes.slice(0, NOMES_POR_EXTENSO).join(', ')} e mais ${nomes.length - NOMES_POR_EXTENSO}`
  if (nomes.length < 2) return nomes.join('')
  return `${nomes.slice(0, -1).join(', ')} e ${nomes.at(-1) ?? ''}`
}

const comMaiuscula = (texto: string): string => texto.charAt(0).toUpperCase() + texto.slice(1)

/** "Não tocou para 2. Ana: falta um clique na tela do jogo. Bia: o som não abriu lá."; `null` = tocou para todos. */
export function fraseDeQuemNaoOuviu(falhas: readonly FalhaNaMesa[]): string | null {
  if (falhas.length === 0) return null
  const deTodos = falhas.find(({ quem }) => quem === TODA_A_MESA)
  if (deTodos !== undefined) return `Não tocou para ninguém: ${PORQUE[deTodos.motivo]}.`
  const porMotivo = new Map<string, string[]>()
  for (const { quem, motivo } of falhas) {
    const nomes = porMotivo.get(PORQUE[motivo]) ?? []
    // A mesma pessoa com o jogo aberto em duas abas é uma pessoa só.
    if (!nomes.includes(quem)) nomes.push(quem)
    porMotivo.set(PORQUE[motivo], nomes)
  }
  const motivos = [...porMotivo].map(([porque, nomes]) => `${comMaiuscula(listaDeNomes(nomes))}: ${porque}.`)
  return `Não tocou para ${new Set(falhas.map(({ quem }) => quem)).size}. ${motivos.join(' ')}`
}
