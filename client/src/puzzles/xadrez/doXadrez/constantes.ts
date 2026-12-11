/**
 * OS NÚMEROS do xadrez com regras: os tetos da ficha, os da busca (em
 * trabalho, não relógio) e a versão do selo.
 * Tirado de `xadrez/xadrez.ts` na Fase 3 da arrumação (`docs/planos/arrumacao-2026-12/PLANO.md`);
 * o `xadrez.ts` reexporta o que exportava: quem chama não muda.
 */
import type { AcabamentoDoXadrez, EstadoDoXadrez, ObjetivoDoXadrez, RegrasDoXadrez, TipoDaPeca } from '../../tipos'

export const LADO_DO_XADREZ_MIN = 4
export const LADO_DO_XADREZ_MAX = 8
export const TIPOS_DA_PECA: readonly TipoDaPeca[] = ['rei', 'dama', 'torre', 'bispo', 'cavalo', 'peao']
/** As peças em que o peão vira, na ordem da escolha (a dama primeiro). */
export const PROMOCOES: readonly TipoDaPeca[] = ['dama', 'torre', 'bispo', 'cavalo']
export const OBJETIVOS_DO_XADREZ: readonly ObjetivoDoXadrez[] = ['mate', 'marcas']
export const ACABAMENTOS_DO_XADREZ: readonly AcabamentoDoXadrez[] = ['nogueira', 'pedra']
export const ESTADOS_DO_XADREZ: readonly EstadoDoXadrez[] = ['jogando', 'resolvido', 'escapou', 'afogado', 'perdeu']
/** O mate mais longo que a busca confere por padrão, em lances das brancas. */
export const MATE_MAX = 3
/** O mate mais longo que a ficha deixa pedir (a busca funda tem teto próprio, medido; ver `tetoDaConferencia`). */
export const MATE_ATE_MAX = 5
/** O passo duplo só vale daqui para cima: no 4 x 4 o peão da segunda fileira chegaria direto ao fim. */
export const LADO_DO_PASSO_DUPLO = 5
/** As regras de um puzzle novo (o padrão recomendado): as do xadrez de verdade; as sentinelas ficam paradas. */
export const REGRAS_RECOMENDADAS: Readonly<RegrasDoXadrez> = { passoDuplo: true, enPassant: true, roque: true, promocao: 'escolha' }
/** Quantas peças brancas andam nas marcas (a busca em largura cresce rápido com elas). */
export const BRANCAS_NAS_MARCAS_MAX = 3
export const MARCAS_DO_XADREZ_MAX = 3
export const PECAS_DO_XADREZ_MAX = 12
/** O teto dos lances contados (o leitor corta o que passar). */
export const LANCES_MAX = 99_999
export const CASTIGO_A_CADA_MAX = 99
/**
 * Os tetos da busca em trabalho (cada lance gerado e conferido conta 1), para
 * nenhuma conta passar de uma tarefa longa (200 ms). Medido em 30/11 nesta
 * máquina, numa posição cheia de 8 x 8 que bate no teto: a busca do mate faz
 * ~800 por milissegundo (120 mil em 137 a 165 ms, no mate em 3, 4 e 5) e a
 * das marcas ~360 (36 mil em 61 ms paradas e 99 ms andando). Antes era um
 * teto de nós (40 mil), que nessa posição levava 2,6 s. Passou do teto, é
 * "complexa". É trabalho, não relógio: a mesma posição dá a mesma resposta em
 * qualquer máquina (o host e o editor nunca discordam).
 */
const TRABALHO_POR_MS = 800
const TRABALHO_DAS_MARCAS_POR_MS = 360
/** A conferência da posição (editor e host, uma vez por posição). */
export const TETO_DA_CONFERENCIA = 120 * TRABALHO_POR_MS
/** A resposta das pretas, repartida entre os lances delas. */
export const TETO_DA_RESPOSTA = 50 * TRABALHO_POR_MS
/** "Ainda dá mate daqui?", a cada lance. */
export const TETO_DO_AINDA = 30 * TRABALHO_POR_MS
export const TETO_DAS_MARCAS = 120 * TRABALHO_DAS_MARCAS_POR_MS
/**
 * A conferência longa (30/11, 2ª leva): só a do editor, num Web Worker
 * (`conferencia.worker.ts`), quando a de sempre bate no teto. O mínimo e a
 * linha que resolve saem de uma busca só, com este teto para as duas juntas.
 */
export const SEGUNDOS_DA_CONFERENCIA_LONGA = 8
export const TETO_DA_CONFERENCIA_LONGA = SEGUNDOS_DA_CONFERENCIA_LONGA * 1000 * TRABALHO_POR_MS
/**
 * A versão do selo: a busca e os tetos que o host usa. Mudou a busca (a ordem
 * dos lances, a conta do trabalho) ou um teto, o selo velho deixa de valer e o
 * editor confere de novo (sobe o número à mão quando a busca mudar).
 */
const VERSAO_DA_BUSCA = 1
export const VERSAO_DO_SELO = `v${VERSAO_DA_BUSCA}.${TETO_DA_CONFERENCIA}.${TETO_DA_RESPOSTA}.${TETO_DO_AINDA}`
