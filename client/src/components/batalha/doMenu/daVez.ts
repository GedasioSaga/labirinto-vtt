/**
 * A VEZ NO MENU: os pips do que sobrou da vez ("Simples 1 · Bônus 0 · Mov 2/4"), o mesmo texto numa linha e o combate
 * do jogador lido do recorte. Saiu de `dadosDoMenu.ts` no corte da Fase 3; a fachada reexporta tudo, então importe de
 * lá, como sempre.
 */

import type { AcoesDaVez } from '../../../lib/batalha/acoes'
import { CARGA_MAX, type CombateDoPersonagem } from '../../../lib/batalha/combate'
import type { CombateParaJogador } from '../../../lib/batalha/vistaDoJogador'

/** Um pip da cabeça do menu ("Simples 1", riscado quando gasto). */
export interface PipDaVez {
  id: 'simples' | 'bonus' | 'mov'
  texto: string
  gasto: boolean
  /** Mov passou do limite: vermelho, nunca trava (decisão 6). */
  passou?: boolean
}

/** "Simples 1 · Bônus 0 · Mov 2/4": o que sobrou da vez, como no protótipo. */
export function pipsDaVez(acoes: AcoesDaVez): PipDaVez[] {
  const sobra = (contagem: { usadas: number; total: number }) => Math.max(0, contagem.total - contagem.usadas)
  const pips: PipDaVez[] = [{ id: 'simples', texto: `Simples ${sobra(acoes.simples)}`, gasto: sobra(acoes.simples) === 0 }]
  if (acoes.bonus.total > 0) pips.push({ id: 'bonus', texto: `Bônus ${sobra(acoes.bonus)}`, gasto: sobra(acoes.bonus) === 0 })
  const { andados, limite } = acoes.blocos
  pips.push({
    id: 'mov',
    texto: limite === null ? `Mov ${andados}` : `Mov ${andados}/${limite}`,
    gasto: sobra(acoes.movimento) === 0,
    passou: limite !== null && andados > limite,
  })
  return pips
}

/** O mesmo texto dos pips, numa linha, para o leitor de tela e o painel do mestre. */
export function economiaEmTexto(acoes: AcoesDaVez): string {
  return pipsDaVez(acoes)
    .map((pip) => pip.texto)
    .join(' · ')
}

/** O combate do personagem dele como a regra o lê, a partir do recorte (`concentrouNestaVez` vira a chave da vez). */
export function combateDoJogador(meu: CombateParaJogador | undefined, chaveDaVezAgora: string | null): CombateDoPersonagem | undefined {
  if (meu === undefined) return undefined
  const carga = Math.min(CARGA_MAX, Math.max(0, Math.trunc(meu.carga))) as CombateDoPersonagem['carga']
  const combate: CombateDoPersonagem = { recargas: meu.recargas, usos: meu.usos, overload: meu.overload, carga, armas: meu.armas }
  if (meu.concentrouNestaVez && chaveDaVezAgora !== null) combate.concentrouEm = chaveDaVezAgora
  // Tipos de habilidade F4: as evoluídas apagam e liberam técnicas no menu e valem como Overload na caixa REAÇÃO.
  if (meu.evoluidas !== undefined && meu.evoluidas.length > 0) combate.evoluidas = meu.evoluidas
  // REQUISITOS C: os níveis dos acumuladores (o menu apaga pelo requisito e soma o ganho no dano).
  if (meu.acumuladores !== undefined) combate.acumuladores = meu.acumuladores
  // L4 (ACU): o teto por rodada das subidas (o chip "1/1 nesta rodada").
  if (meu.subidasNaRodada !== undefined) combate.subidasNaRodada = meu.subidasNaRodada
  // R5: sem reação até a vez dele (o "reação livre" dos requisitos).
  if (meu.semReacao === true) combate.semReacao = true
  return combate
}
