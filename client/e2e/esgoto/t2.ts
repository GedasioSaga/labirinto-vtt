/**
 * A T2 DO ESGOTO ABANDONADO (plano `docs/design/esgoto-grande/10-plano-do-abandonado.md`, seção 6): a Fornalha (O) e as
 * Eclusas (E) com G5 e G6, as Linhas Oeste e Leste de 3 elos e as 2 placas do código do cofre; mais o que a T1b deixou:
 * o gás do Ninho e o código neutro (números) no lugar da senha em palavras. As trancas O e E (antes A e C) passam às
 * válvulas das linhas, e cada válvula de tranca acende a luz dela (`t1b.ts`). Casas.
 */
import type { MapData } from '../../src/types/map'
import { montarEclusas } from './eclusas'
import { montarFornalha } from './fornalha'
import { mudarPorta, pino } from './geometria'
import { gasProprio } from './pecasDaT2'

/** O código do cofre (de jogo, não credencial): metade 1 na Fornalha, metade 2 nas Eclusas. */
export const CODIGO_DO_COFRE = '3815'
/** As primeiras válvulas das linhas novas, atrás da grade do Esgoto (entram no p1 e no p2). */
export const VALVULAS_DA_T2 = [
  { tipo: 'pino' as const, id: 'registro-do-resfriamento' },
  { tipo: 'pino' as const, id: 'eclusa-1' },
]
export const ENGRENAGENS_DA_T2 = ['engrenagem-5', 'engrenagem-6']

/** O cofre pede o código de 4 números; as metades em palavras (a casa do capataz e as réguas) saem. */
function codigoNeutro(mapa: MapData): MapData {
  const sairam = ['diario-do-boro', 'leitura-das-reguas']
  for (const id of sairam) if (!mapa.pins.some((p) => p.id === id)) throw new Error(`sem o pino ${id}`)
  let m: MapData = { ...mapa, pins: mapa.pins.filter((p) => !sairam.includes(p.id)) }
  // A casa do capataz e a sala das réguas não ficam vazias: uma placa neutra no lugar de cada metade.
  m = pino(m, 'placa-da-casa', 37, 10, 'interrogacao', 'Placa', 'CASA DO CAPATAZ.')
  m = pino(m, 'placa-das-reguas', 97, 13.2, 'interrogacao', 'Placa', 'RÉGUAS DO TANQUE.')
  return mudarPorta(m, 'porta-m-10', { locked: true, fechadura: { tipo: 'senha', dificuldade: 'dificil', senha: CODIGO_DO_COFRE, dica: 'Quatro números.' } })
}

export function montarT2(mapa: MapData): MapData {
  let m = codigoNeutro(mapa)
  m = montarFornalha(m, CODIGO_DO_COFRE)
  m = montarEclusas(m, CODIGO_DO_COFRE)
  // O gás do Ninho (G2): bolsão próprio, para a ventilação da T3b poder desligá-lo sozinho.
  return gasProprio(m, 'gas-do-ninho', [[100, 57, 106, 63]])
}
