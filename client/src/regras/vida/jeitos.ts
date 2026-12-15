import type { Periodo } from '../../types/map'
import type { DiaDaFicha, FazerDoDia, JeitoDaFicha, LinhaDoDia } from '../../types/mapa/diaDaFicha'

/**
 * OS 5 JEITOS (R2.2 da rotina de NPC): quem a ficha é, e o que isso dá de fábrica. Os números são os do protótipo
 * aprovado (`docs/design/imersao/rotina/vida.js`, `JEITOS` e `PADRAO.palpite`). Puro (muro `regras-puras`).
 *
 * Uma mudança do protótipo, decidida pelo recomendado em 15/12/2026: o Guarda de fábrica fica de vigia à noite (lá
 * ele rondava as três horas). Assim a troca para a Noite muda o guarda de lugar, como a jornada do R2 pede, e a ronda
 * segue de Dia e de Tarde.
 */

export interface JeitoDeFabrica {
  /** O que ela faz em cada hora, de fábrica; o lugar sai do palpite (`lib/vida/jeitos/palpite.ts`). */
  dia: Readonly<Record<Periodo, FazerDoDia>>
  /** Casas por segundo (o `conf.vel` do protótipo). */
  velocidade: number
}

export const JEITOS: Readonly<Record<JeitoDaFicha, JeitoDeFabrica>> = {
  guarda: { dia: { dia: 'ronda', tarde: 'ronda', noite: 'fica' }, velocidade: 2 },
  trabalhador: { dia: { dia: 'trabalha', tarde: 'conversa', noite: 'dorme' }, velocidade: 1.5 },
  vendedor: { dia: { dia: 'atende', tarde: 'atende', noite: 'dorme' }, velocidade: 1.5 },
  morador: { dia: { dia: 'passeia', tarde: 'conversa', noite: 'dorme' }, velocidade: 1.5 },
  bicho: { dia: { dia: 'passeia', tarde: 'passeia', noite: 'dorme' }, velocidade: 2.5 },
}

/** O PALPITE procura o móvel até isto, em casas, em linha reta (o `PADRAO.palpite` do protótipo). */
export const PALPITE_CASAS = 20
/** E o caminho até ele pode ser até isto vezes mais comprido (porta, corredor). */
export const CAMINHO_DO_PALPITE = 1.5
/** Quantos móveis mais perto são testados por caminho (o resto fica longe demais para valer a conta). */
export const MOVEIS_TESTADOS = 8

/** A RONDA de fábrica: até `pontos` pontos na sala dela, a até `raioCasas` dela, separados por `espacoCasas`. */
export const RONDA_DE_FABRICA = { raioCasas: 9, pontos: 5, espacoCasas: 2.5, esperaMs: 1200 } as const
/** O bicho passeia até isto, em casas, de onde o mestre o pôs. */
export const PERTO_DO_BICHO_CASAS = 6

/** A linha que vale agora: com "Sempre igual, o dia todo", a do Dia. */
export function linhaDoPeriodo(dia: DiaDaFicha, periodo: Periodo): LinhaDoDia {
  return dia.sempreIgual === true ? dia.dia : dia[periodo]
}

/** A linha muda de uma hora para a outra (o que faz ou onde): ela vai mudar de lugar. */
export function mudaNaHora(dia: DiaDaFicha, de: Periodo, para: Periodo): boolean {
  return JSON.stringify(linhaDoPeriodo(dia, de)) !== JSON.stringify(linhaDoPeriodo(dia, para))
}
