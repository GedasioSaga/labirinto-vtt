/**
 * A GENTE DA ZONA, os limites (Cidade viva, parte 6, fatia b; plano `docs/planos/cidade-viva/PARTE-6-POPULACAO-COMANDA-TUDO.md`).
 *
 * Os campos que a zona troca nas salas dela (`Zona.lotacao`, `ligada`, `senta`, `susto`, `balanco` e `passagem`, em
 * `types/populacao.ts`) presos nas MESMAS faixas da área de gente (as do `lerArea` de `lib/doMapFile/vidaDoArquivo.ts`).
 * Uma conta só para a store (`stores/aventura/fatiaDaPopulacao.ts`, o que o mestre muda na aba) e para o leitor
 * (`leitor.ts`, o que volta do disco): o que a store grava volta igual.
 *
 * LEVE de propósito: só tipos e constantes, porque o leitor é lido pelo jogador (via `lib/adventure.ts`).
 */

import {
  PASSAGEM_DA_GENTE_PADRAO,
  type PassagemDaGente,
  PORCENTAGEM_MAXIMA_DA_HORA,
  SENTA_DA_GENTE_PADRAO,
  type SentaDaGente,
  SUSTO_DA_GENTE_PADRAO,
  type SustoDaGente,
  TEMPO_MAXIMO_SENTADO_S,
  TEMPO_MINIMO_SENTADO_S,
  VOLTA_MAXIMA_DO_SUSTO,
  VOLTA_MINIMA_DO_SUSTO,
} from '../../types/mapa/genteDeFundo'
import { BALANCO_PADRAO, type BalancoDaGente, FORCA_MAXIMA_DO_BALANCO, FORCA_MINIMA_DO_BALANCO, QUANTIDADE_MAXIMA_DA_AREA } from '../../types/mapa/vida'

/** `valor` preso entre `min` e `max`; o que não é número vira `padrao`. */
function entre(valor: number, min: number, max: number, padrao: number): number {
  return Number.isFinite(valor) ? Math.min(max, Math.max(min, valor)) : padrao
}

/** A gente por sala: inteira, de 0 ao teto da área (`QUANTIDADE_MAXIMA_DA_AREA`). */
export function lotacaoPresa(valor: number): number {
  return Math.round(entre(valor, 0, QUANTIDADE_MAXIMA_DA_AREA, 0))
}

/** O Senta: as % de 0 a 100 e o tempo no teto; o mínimo maior que o máximo vira o máximo. */
export function sentaPreso(senta: SentaDaGente): SentaDaGente {
  const p = SENTA_DA_GENTE_PADRAO
  const maxS = entre(senta.maxS, TEMPO_MINIMO_SENTADO_S, TEMPO_MAXIMO_SENTADO_S, p.maxS)
  const minS = entre(senta.minS, TEMPO_MINIMO_SENTADO_S, TEMPO_MAXIMO_SENTADO_S, p.minS)
  return {
    ligado: senta.ligado,
    chance: entre(senta.chance, 0, PORCENTAGEM_MAXIMA_DA_HORA, p.chance),
    quantos: entre(senta.quantos, 0, PORCENTAGEM_MAXIMA_DA_HORA, p.quantos),
    minS: Math.min(minS, maxS),
    maxS,
  }
}

/** O susto: a volta entre `VOLTA_MINIMA_DO_SUSTO` e `VOLTA_MAXIMA_DO_SUSTO` segundos. */
export function sustoPreso(susto: SustoDaGente): SustoDaGente {
  return { ligado: susto.ligado, volta: entre(susto.volta, VOLTA_MINIMA_DO_SUSTO, VOLTA_MAXIMA_DO_SUSTO, SUSTO_DA_GENTE_PADRAO.volta) }
}

/** O vai e vem na rua: a chance de 0 a 100. */
export function passagemPresa(passagem: PassagemDaGente): PassagemDaGente {
  return { ligada: passagem.ligada, chance: entre(passagem.chance, 0, PORCENTAGEM_MAXIMA_DA_HORA, PASSAGEM_DA_GENTE_PADRAO.chance) }
}

/** O balanço: a força entre `FORCA_MINIMA_DO_BALANCO` e `FORCA_MAXIMA_DO_BALANCO`. */
export function balancoPreso(balanco: BalancoDaGente): BalancoDaGente {
  return { ligado: balanco.ligado, forca: entre(balanco.forca, FORCA_MINIMA_DO_BALANCO, FORCA_MAXIMA_DO_BALANCO, BALANCO_PADRAO.forca) }
}
