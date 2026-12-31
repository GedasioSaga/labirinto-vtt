import type { VentoDaCena } from './ambiente'
import type { RegionPoint } from './salas'

/**
 * A ATMOSFERA DA CENA (31/12/2026): o clima inteiro num clique. A cena guarda só a ESCOLHA (`EscolhaDaAtmosfera`): qual pronta e o que o
 * mestre mudou nela. Os números saem de `regras/atmosfera/`, e o que a tela desenha é `AtmosferaNaTela`. Nada aqui escreve na chuva, na
 * neblina nem no vento do mestre: tirada a atmosfera, a cena volta igual ao que era.
 */

export type IdDaAtmosfera =
  | 'tempestadeRoxa'
  | 'ceuDeFabrica'
  | 'ceuVermelho'
  | 'holofotes'
  | 'nevasca'
  | 'aurora'
  | 'pantano'
  | 'areia'
  | 'cinzas'
  | 'entardecer'
  | 'eclipse'
  | 'limpo'

/** Até onde a névoa sobe: rala no chão, na cintura das casas (os telhados saem dela) ou por cima de tudo. */
export type AlturaDaNevoa = 'chao' | 'cintura' | 'acima'

/** Os números de uma atmosfera. Força e quantidade vão de 0 a 1; as cores são `#rrggbb`. */
export interface NumerosDaAtmosfera {
  /** Multiplica tudo, menos as cores. */
  forca: number
  corDaLuz: string
  luz: number
  /** A sombra das nuvens no chão. */
  nuvens: number
  tamanhoDaNuvem: number
  velocidadeDaNuvem: number
  nevoa: number
  densidadeDaNevoa: number
  alturaDaNevoa: AlturaDaNevoa
  corDaNevoa: string
  chuva: number
  neve: number
  cinzas: number
  brasas: number
  areia: number
  /** A fumaça preta que atravessa a vista lá no alto. */
  fumacaAlta: number
  /** O ar que tapa a vista: a nevasca e a tempestade de areia. */
  brancura: number
  corDaBrancura: string
  /** 0 a 20. */
  raiosPorMinuto: number
  clarao: number
  tremor: number
  vinheta: number
  corDaVinheta: string
  /** O gelo que cresce nas beiras da tela. */
  geada: number
  /** Os fachos de luz que varrem a cena, vindos de fora do mapa. */
  fachos: number
  aurora: number
  sol: number
  eclipse: number
  som: number
  volume: number
}

/** Onde o raio cai: em qualquer lugar, só no que é alto, ou só onde o mestre clicar. */
export type OndeCaiORaio = 'qualquer' | 'altos' | 'mestre'

/** O raio do mestre machuca: quanto, e a quantas casas do ponto. */
export interface RaioQueFere {
  dano: number
  casas: number
}

/** O QUE MUDA NO JOGO: tudo desligado de fábrica. Só do mestre; a jogadora recebe só o `passo`, para a prévia do caminho bater. */
export interface JogoDaAtmosfera {
  /** Quanto sobra do alcance da visão, de 0.1 a 0.9. */
  visao?: number
  /** Conta como noite para a visão, mesmo de dia. */
  escuro?: true
  /** Quantas casas custa cada casa a céu aberto, de 1.5 a 4. */
  passo?: number
  raioFere?: RaioQueFere
  /** O tempo entra também nas salas só de paredes. Ausente = o espaço fechado por paredes conta como dentro. */
  nasSalas?: true
  /** De quantos quadrados para cima o espaço fechado por paredes é pátio, a céu aberto. Ausente = `LIMITES_DO_JOGO.patio.padrao`. */
  patio?: number
}

export interface EscolhaDaAtmosfera {
  pronta: IdDaAtmosfera
  /** Só o que o mestre mudou na pronta. */
  ajustes?: Partial<NumerosDaAtmosfera>
  /** Ausente = o da pronta. */
  onde?: OndeCaiORaio
  jogo?: JogoDaAtmosfera
}

/**
 * A mesma forma na cena (`MapData.atmosfera`) e no grupo (`Adventure.atmosfera`). `sempre` vale na hora que não tem a dela. `desde` (ms) e
 * `duraS` são da última troca feita "aos poucos": quem desenha caminha até o alvo; a visão e o passo mudam na hora.
 */
export interface AtmosferaPorHora {
  sempre?: EscolhaDaAtmosfera
  dia?: EscolhaDaAtmosfera
  tarde?: EscolhaDaAtmosfera
  noite?: EscolhaDaAtmosfera
  desde?: number
  duraS?: number
}

/** Uma atmosfera que o mestre guardou com nome, na aventura. */
export interface AtmosferaSalva {
  id: string
  nome: string
  escolha: EscolhaDaAtmosfera
}

/**
 * O que a tela desenha, igual no editor e na jogadora: só números. Nunca leva o nome da atmosfera, o dano, onde o raio cai nem as outras
 * horas do dia.
 */
export interface AtmosferaNaTela {
  readonly n: NumerosDaAtmosfera
  /** Vale quando o mestre não mexeu no vento da cena. */
  readonly ventoDaReceita?: VentoDaCena
  readonly passo?: number
  /** Está escuro como à noite (`JogoDaAtmosfera.escuro`): a tela escurece junto com a visão. */
  readonly escuro?: true
  /** Até quantos quadrados o espaço fechado por paredes é sala; 0 = nenhum é. Ausente = o de fábrica. */
  readonly salasAte?: number
  readonly desde?: number
  readonly duraS?: number
}

/** Um raio que esta tela soube: o que caiu agora ou, com `numero`, o lugar do próximo do relógio. */
export interface RaioNaTela {
  readonly numero?: number
  readonly forca: number
  /** Quanto o trovão demora, em segundos. */
  readonly atraso: number
  /** Só quando esta tela vê onde ele cai. */
  readonly ponto?: RegionPoint
  /** Só o clarão, sem trovão. */
  readonly mudo?: true
}
