/**
 * A POPULAÇÃO DA CAMPANHA (Cidade viva, parte 2, contrato da V4: `docs/planos/cidade-viva/PARTE-2-ZONAS-POPULACAO-CONTINENTE.md`).
 *
 * Mora em `Adventure.populacao` (`lib/adventure.ts`), no `adventure.json`, que nunca vai pela rede: nada daqui chega à
 * jogadora. O mapa guarda só o que é do lugar: `AreaDeGente.zona` (o id da zona) e `Token.censo` (a pessoa).
 * O leitor tolerante é `regras/populacao/leitor.ts`; a regra do censo e das zonas é da B1 (`regras/populacao/`).
 *
 * O disco nunca guarda nome de pessoa: a pessoa sai de `semente da cidade + id da zona + n`, e só quem foi consultado
 * é gravado (com o ofício do dia da consulta, para trocar o uso da zona não mudar o emprego de quem o grupo conhece).
 */

import type { Periodo } from './map'
import type { Epoca, PadraoDaZona } from './mapa/epoca'
import type { RodaDaFesta } from './mapa/festaNoMapa'
import type { FazerDaGente, GenteNaHora, PassagemDaGente, SentaDaGente, SustoDaGente } from './mapa/genteDeFundo'
import type { SomDoObjeto } from './mapa/objetos'
import type { BalancoDaGente } from './mapa/vida'

/** Os 10 usos da zona (decisão 3). `campo` é a lavoura da vila medieval; `servico`, hospital, escola, delegacia e prefeitura. */
export const USOS_DA_ZONA = ['moradia', 'comercio', 'porto', 'obra', 'parque', 'industria', 'templo', 'militar', 'campo', 'servico'] as const
export type UsoDaZona = (typeof USOS_DA_ZONA)[number]

/**
 * Uma ZONA da cidade: USO + PADRÃO. O `id` nunca muda (a pessoa depende dele), mesmo se o mestre trocar o uso ou o
 * nome. Os opcionais trocam o valor do uso só nesta zona (ausente = o do uso, B1).
 */
export interface Zona {
  id: string
  nome: string
  uso: UsoDaZona
  padrao: PadraoDaZona
  /** Quantos moram na zona: fixo desde que a zona nasce (zona nova não redistribui as antigas). */
  moradores: number
  /** O que a gente faz, no lugar do que o uso dá. */
  fazer?: FazerDaGente
  /** A % de gente em cada hora, no lugar da do uso (liga e desliga, com valor). */
  porHora?: GenteNaHora
  /** Quantos moram por casa, no lugar do que o padrão dá. */
  moradoresPorCasa?: { ligado: boolean; valor: number }
  /*
   * A GENTE DA ZONA (Cidade viva, parte 6, fatia b): a aba População comanda toda a gente de fundo das salas da zona.
   * Cada campo troca o da sala (`AreaDeGente`) em todas as salas que apontam para a zona; ausente = o de cada sala, como
   * antes desta fatia (a zona de antes abre igual). A regra é `regras/populacao/efetivo.ts`; os limites, `genteDaZona.ts`.
   */
  /** Gente por sala: quantos figurantes cada sala quer (0 a `QUANTIDADE_MAXIMA_DA_AREA`). Pouca 12, Média 24 e Cheia 40 são atalhos. */
  lotacao?: number
  /** Liga e desliga a gente de todas as salas da zona sem apagar nada. */
  ligada?: boolean
  /** Senta nas cadeiras: a chance, quantos ao mesmo tempo e o tempo sentado. */
  senta?: SentaDaGente
  /** Foge com barulho e volta em `volta` segundos. */
  susto?: SustoDaGente
  /** O balanço do corpo ao andar, com a força. */
  balanco?: BalancoDaGente
  /** Vai e vem na rua pintada (B5): a chance de quem escolhe um destino estar só de passagem e sair pela beira do mapa ou por uma porta. Ausente = o de fábrica. */
  passagem?: PassagemDaGente
}

/** Uma linha de memória da pessoa: uma por sessão. */
export interface MemoriaDoConsultado {
  sessao: number
  texto: string
}

/** Quem o grupo já consultou ("Falo com aquele ali"). O id da pessoa é `${zona}:${n}`, nunca gravado à parte. */
export interface Consultado {
  /** O id da zona da pessoa. */
  zona: string
  /** O número dela na zona, de 0 a `Zona.moradores - 1`. */
  n: number
  /** O ofício do dia da consulta (decisão 4): trocar o uso da zona não o muda. */
  oficio: string
  /** A sessão da primeira consulta. */
  desde: number
  /** A sessão em que foi vista por último. */
  vista: number
  memorias: MemoriaDoConsultado[]
}

/** OS ENFEITES DA FESTA (30/12/2026): o que o mestre escolheu no cartão. As peças que eles viraram no mapa: `types/mapa/festaNoMapa.ts`. */
export interface EnfeitesDaFesta {
  /** A chave "Enfeites". Desligada, a festa é só a gente, e as escolhas ficam. */
  ligado: boolean
  /** As horas em que a festa acontece, com enfeites ou sem. Nunca vazia. */
  horas: Periodo[]
  palco: boolean
  /** Quantos tocam em cima do palco. */
  musicos: number
  roda: RodaDaFesta
  bandeirinhas: number
  lanternas: number
  /** A cor das luzes, `#rrggbb`. */
  cor: string
  /** Sai do palco ou, sem ele, da peça da roda. Com `desligado`, calada. */
  musica: SomDoObjeto
  /** Sem vão para o palco ou a roda, a festa tira o que a cidade pinta na praça. Ausente = não: a festa de antes desta chave segue como era. */
  limpa?: boolean
}

/** O máximo de cada varal (as bandeirinhas e as lanternas) e de músicos, e em quantos lugares da zona a festa põe enfeites. */
export const LIMITES_DOS_ENFEITES = { varais: 8, musicos: 3, lugares: 6 } as const

/** Os enfeites de fábrica: os que a festa ganha quando o mestre a liga. */
export const ENFEITES_DE_FABRICA: Readonly<EnfeitesDaFesta> = {
  ligado: true,
  horas: ['dia', 'tarde', 'noite'],
  palco: true,
  musicos: 2,
  roda: 'fogueira',
  bandeirinhas: 3,
  lanternas: 3,
  cor: '#ffdcb0',
  musica: { fonte: 'pronto:danca', volume: 0.5, alcance: 14 },
  limpa: true,
}

/** Um evento da cidade: liga e desliga, com valor; `onde` é o id da zona (o incêndio e a festa). */
export interface EventoDaCidade {
  ligado: boolean
  valor: number
  onde?: string
  /** Só a feira: quantas bancas ela põe em cada sala do Comércio. Ausente = `BANCAS_DA_FEIRA.padrao`. */
  bancas?: number
  /** Só a festa. Ausente = sem enfeite e nas três horas: a festa ligada antes de 30/12/2026 abre como era. */
  enfeites?: EnfeitesDaFesta
}

/** Os eventos da cidade (decisão 10): calculados na hora de ler; desligar devolve tudo como estava. */
export interface EventosDaCidade {
  /** Feira: + % de gente no comércio. */
  feira?: EventoDaCidade
  /** Toque de recolher: a % que fica na rua de Tarde e de Noite. */
  recolher?: EventoDaCidade
  /** Incêndio: + % de gente olhando em volta da zona `onde`. */
  incendio?: EventoDaCidade
  /** Festa: a % da lotação à noite na zona `onde`. */
  festa?: EventoDaCidade
}

export const NOMES_DOS_EVENTOS = ['feira', 'recolher', 'incendio', 'festa'] as const satisfies readonly (keyof EventosDaCidade)[]

/** Os valores e os limites dos eventos, os do protótipo aprovado (`docs/design/imersao/populacao/cidade.js`). */
export const EVENTOS_DA_CIDADE_PADRAO: Readonly<Record<keyof EventosDaCidade, { valor: number; min: number; max: number }>> = {
  feira: { valor: 50, min: 10, max: 150 },
  recolher: { valor: 10, min: 0, max: 50 },
  incendio: { valor: 60, min: 0, max: 150 },
  festa: { valor: 80, min: 20, max: 100 },
}

/** Quantas bancas a feira põe em cada sala do Comércio, de 0 (nenhuma) ao máximo, e quantas fileiras dessas cabem numa rua pintada. */
export const BANCAS_DA_FEIRA = { padrao: 3, max: 4, fileirasNaRua: 6 } as const

/** Uma CIDADE da campanha. A posição dela mora só no pino do continente (V6), nunca aqui. */
/**
 * O que o mestre mudou numa pessoa do censo (Construtor de cidade, 01/01/2027). Mora na campanha, e não no mapa: a pessoa tem um lugar só, e
 * todas as telas a leem por `pessoaDoCenso`. Ausente = o da conta. Nunca vai pela rede.
 */
export interface MudadoNoCenso {
  /** O id da zona da pessoa. */
  zona: string
  /** O número dela na zona. */
  n: number
  nome?: string
  dela?: boolean
  idade?: number
  oficio?: string
  traco?: string
  /** A hora em que sai e em que volta; passa de 24 quando é depois da meia-noite. */
  sai?: number
  volta?: number
  nota?: string
}

export interface Cidade {
  id: string
  nome: string
  /** A semente do censo: a mesma semente dá as mesmas pessoas. */
  semente: string
  /** Só para o censo (nomes, ofícios e roupa); a fachada lê a época da cena (`PLANO.md`, conflito 2). */
  epoca: Epoca
  /** Quantos moram na cidade (5.000 de fábrica, de 10 a 50.000; a vila pequena tem 10, 20 ou 30, Cidade viva parte 6). */
  moradores: number
  zonas: Zona[]
  /** Só quem foi consultado (teto `TETO_DE_CONSULTADOS`). */
  consultados: Consultado[]
  /** Quem o mestre mudou à mão (o mesmo teto). Ausente = ninguém. */
  mudados?: MudadoNoCenso[]
  /** Ausente = todos desligados, com os valores de `EVENTOS_DA_CIDADE_PADRAO`. */
  eventos?: EventosDaCidade
  /** As cenas (ids de `SceneEntry`) da cidade: uma cena é de no máximo uma cidade. */
  cenas: string[]
}

/** O que mora em `Adventure.populacao`. */
export interface PopulacaoDaCampanha {
  /** A sessão de agora (decisão 5: o "Abrir sala" sem retomar sobe 1). De 1 em diante. */
  sessao: number
  cidades: Cidade[]
}

/** A pessoa do censo numa ficha (`Token.censo`): derivada, sem nome. Do mestre: fica fora do `tokenForPlayer`. */
export interface CensoDaFicha {
  semente: string
  zona: string
  n: number
}

export const MORADORES_DA_CIDADE_PADRAO = 5000
/** O piso: a vila pequena (parte 6, fatia a; era 100 até 19/12/2026). Não há tipo "Vila": é só o tamanho. */
export const MORADORES_MINIMOS_DA_CIDADE = 10
export const MORADORES_MAXIMOS_DA_CIDADE = 50_000
/** Teto de consultados por cidade (o aviso na aba começa em 1.800, B3). */
export const TETO_DE_CONSULTADOS = 2000
/** Teto de letras de uma memória. */
export const LETRAS_DA_MEMORIA = 140
/** Os tetos do que o mestre escreve numa pessoa: o nome e o ofício, e o jeito e a anotação. */
export const LETRAS_DA_PESSOA = { nome: 80, oficio: 60, traco: 200, nota: 200 } as const // as const: cada teto com o nome do campo
export const TETO_DE_CIDADES = 64
export const TETO_DE_ZONAS_DA_CIDADE = 64
/** Os moradores por casa lidos do arquivo, de 1 a este teto. */
export const TETO_DE_MORADORES_POR_CASA = 50
