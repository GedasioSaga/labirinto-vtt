/**
 * A AUTOMAÇÃO DOS ACIONÁVEIS: os números com faixa, os verbos de cada tipo de efeito e o acionável novo. Um lugar só
 * para a regra (`regras/automacao.ts`), a leitura do disco (`lib/doMapFile/automacaoDoArquivo.ts`) e a ficha do
 * mestre (fatia d1). Sem dependência além de tipos e da `Faixa`.
 */
import type { AutomacaoDoAcionavel, DeNovoDaLista, EfeitoDaAutomacao, QuemAciona, TipoDeEfeito } from '../../types/map'
import type { Faixa } from '../faixa'

/** Até quantos efeitos um acionável leva (plano §3; decisão do Claude, o dono pode trocar). */
export const EFEITOS_MAX = 12
/** A trava entre dois toques que valem, em segundos (plano §3: 0 a 10, padrão 2). */
export const TRAVA_S: Faixa = { minimo: 0, maximo: 10, padrao: 2 }
/** O atraso de um efeito, em segundos (decisão 4 do dono: até 60 s na v1). 0 = na hora. */
export const ATRASO_S: Faixa = { minimo: 0, maximo: 60, padrao: 0 }
/** O "até onde" da enchente que começa (0 a 100, como `EnchenteDaAgua.ate`). */
export const ATE_DA_ENCHENTE: Faixa = { minimo: 0, maximo: 100, padrao: 100 }
/** Quantas rodadas a esteira anda. PALPITE: teto de 20, para a onda da Montante caber. */
export const RODADAS_DA_ESTEIRA: Faixa = { minimo: 1, maximo: 20, padrao: 1 }
/** Uma rodada da esteira a cada quantos segundos. PALPITE: padrão de 6 s, uma rodada de mesa. */
export const CADA_S_DA_ESTEIRA: Faixa = { minimo: 1, maximo: 60, padrao: 6 }
/** Quanto o relógio soma (negativo tira), em segundos: até 99:59, o teto do cronômetro. Padrão 1 min (cola do esgoto). */
export const SEGUNDOS_DO_RELOGIO: Faixa = { minimo: -5999, maximo: 5999, padrao: 60 }
/** O teto da frase (a da emperrada e a do aviso), o mesmo da frase do cronômetro. */
export const FRASE_DA_AUTOMACAO_MAX = 140
/** O teto de um id (alvo, estado, versão, som) lido do disco. */
export const ID_DA_AUTOMACAO_MAX = 200

/** O verbo (ou o valor) que cada tipo aceita. */
export type ValorDoEfeito<T extends TipoDeEfeito> = Extract<EfeitoDaAutomacao, { tipo: T }>['valor']

export const TIPOS_DE_EFEITO: readonly TipoDeEfeito[] = ['estado', 'nivel', 'enchente', 'comporta', 'porta', 'luz', 'perigo', 'gas', 'esteira', 'relogio', 'avisar', 'versao', 'ralo', 'passagem', 'mostrar', 'som', 'darItem', 'guardar', 'aparecer', 'batalha', 'avisarMestre', 'revelar', 'levar', 'vulcao']
export const QUEM_ACIONA: readonly QuemAciona[] = ['sozinho', 'aprova', 'mestre']
export const DE_NOVO_DA_LISTA: readonly DeNovoDaLista[] = ['volta', 'repete', 'nada']
export const VERBOS_DO_NIVEL: readonly ValorDoEfeito<'nivel'>[] = ['baixa', 'alta', 'inverter']
export const VERBOS_DA_ENCHENTE: readonly ValorDoEfeito<'enchente'>[] = ['comecar', 'pausar', 'esvaziar']
export const VERBOS_DA_COMPORTA: readonly ValorDoEfeito<'comporta'>[] = ['fechar', 'abrir']
export const VERBOS_DA_PORTA: readonly ValorDoEfeito<'porta'>[] = ['abrir', 'fechar', 'trancar', 'destrancar']
export const VERBOS_DA_LUZ: readonly ValorDoEfeito<'luz'>[] = ['acender', 'apagar']
export const VERBOS_DO_PERIGO: readonly ValorDoEfeito<'perigo'>[] = ['por', 'tirar']
export const PERIGOS_DA_AUTOMACAO: readonly ('vapor' | 'fumaca')[] = ['vapor', 'fumaca']
export const VERBOS_DO_GAS: readonly ValorDoEfeito<'gas'>[] = ['ligar', 'desligar']
export const VERBOS_DO_RELOGIO: readonly ValorDoEfeito<'relogio'>[] = ['somar', 'comecar', 'pausar']
export const PARA_QUEM_AVISAR: readonly ValorDoEfeito<'avisar'>[] = ['quemTocou', 'sala']
/** O ralo que suga o gás (21/12/2026, `regras/ralo.ts`). */
export const VERBOS_DO_RALO: readonly ValorDoEfeito<'ralo'>[] = ['sugar', 'parar']
/** O vulcão (31/12/2026, `efeitos/vulcao.ts`). */
export const VERBOS_DO_VULCAO: readonly ValorDoEfeito<'vulcao'>[] = ['soltar', 'adormecer']
/** A grade, a jaula e o portão (26/12/2026, `regras/abreEFecha/`). */
export const VERBOS_DA_PASSAGEM: readonly ValorDoEfeito<'passagem'>[] = ['abrir', 'fechar']

/** Os seis sons de fábrica do pino, como a frase os diz (`player/pinos/som.ts` os toca). */
export const SONS_DO_PINO: Readonly<Record<string, string>> = { sino: 'o sino', porta: 'a porta rangendo', moeda: 'moedas', sussurro: 'um sussurro', trovao: 'um trovão', achou: 'a descoberta' }
export const VALORES_DE_MOSTRAR: readonly ValorDoEfeito<'mostrar'>[] = ['cartao', 'partes', 'foto']

/** O acionável novo, pelas decisões 1 e 2 do dono (19/12): o jogador sozinho, só de perto, puxar de novo volta tudo. */
export function novaAutomacao(): AutomacaoDoAcionavel {
  return { quem: 'sozinho', soDePerto: true, deNovo: 'volta', travaS: TRAVA_S.padrao, efeitos: [] }
}

/** Corta a frase no teto sem deixar meio emoji no fim. */
export function cortarFrase(frase: string, teto: number = FRASE_DA_AUTOMACAO_MAX): string {
  if (frase.length <= teto) return frase
  const ultima = frase.charCodeAt(teto - 1)
  return frase.slice(0, ultima >= 0xd800 && ultima <= 0xdbff ? teto - 1 : teto)
}
