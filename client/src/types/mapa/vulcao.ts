/**
 * O VULCÃO (30/12/2026): uma montanha do Relevo com boca. A lava é `Agua` do mapa, como a de qualquer rio, e o que nasceu com ele anda e sai
 * junto. As escolhas da erupção só guardam o que o mestre mudou; o que falta vem de `regras/erupcao.ts`.
 */
import type { PontoDoRelevo } from './relevo'

/** Dormindo = lava fria e parada; fumegando = lava escura e fumaça fina; em erupção = lava viva, com pedras e coluna de fumaça. */
export type AtividadeDoVulcao = 'dormindo' | 'fumegando' | 'erupcao'

export interface EscolhasDaErupcao {
  /** 1 a 100: a altura da coluna, o tremor e o clarão. */
  forca: number
  /** Quantos segundos cada erupção dura, e de quantos em quantos segundos uma começa. */
  duracao: number
  intervalo: number
  /** Quando começou a que o mestre soltou, no relógio (ms). As seguintes contam dela. */
  desde?: number
  /** Só uma erupção por vez que o mestre solta: a pausa não conta. Ausente = de tempos em tempos. */
  umaVez?: boolean
  fumaca: boolean
  /** `#rrggbb`. */
  corDaFumaca: string
  pedras: boolean
  /** 1 a 100. */
  quantasPedras: number
  /** Até onde uma pedra cai, em quadrados da boca. */
  alcance: number
  marcas: boolean
  /** Quantos segundos a marca da pedra fica quente no chão. */
  tempoDaMarca: number
  cinza: boolean
  tremor: boolean
  clarao: boolean
  /** A cinza, o tremor e o clarão chegam também a quem não vê o vulcão. */
  longe: boolean
  /** A pedra que cai em cima de uma ficha a céu aberto fere. */
  dano: boolean
  /** Quanto ela tira, em pontos de vida. */
  quantoDano: number
}

/** A boca do vulcão: o meio e o raio. */
export interface BocaNaTela {
  readonly x: number
  readonly y: number
  readonly raio: number
}

/** Quanto cada erupção dura e de quanto em quanto tempo uma começa (s), contando de `desde` (ms do relógio). */
export interface CicloDaErupcao {
  readonly duracao: number
  readonly intervalo: number
  readonly desde: number
}

/**
 * O que uma tela precisa para desenhar o vulcão vivo: a do mestre leva tudo; a da jogadora, só o que ela vê ou sente agora
 * (`lib/nevoa/erupcaoParaJogador.ts`). Os números de 0 a 1 são forças já prontas.
 */
export interface ErupcaoNaTela {
  /** Px do mapa por quadrado. */
  readonly grade: number
  /** Em px do mapa. Ausente = ela não vê a boca. */
  readonly boca?: BocaNaTela
  /** Ausente = só fumega. */
  readonly ciclo?: CicloDaErupcao
  readonly fumaca?: { readonly cor: string; readonly forca: number }
  readonly pedras?: {
    /** A chance de cada lugar do sorteio ter pedra na vez dele. */
    readonly chance: number
    /** Quantos segundos a marca fica quente; 0 = sem marca. */
    readonly marca: number
    readonly blocos: readonly string[]
  }
  readonly cinza?: number
  readonly tremor?: number
  readonly clarao?: number
}

export interface VulcaoDaMontanha {
  /** Que parte do topo é boca, de 0,3 a 0,9. */
  cratera: number
  /** Quanto o chão da boca fica abaixo da borda. */
  fundo: number
  /** Quantos rios de lava ele pediu, e a largura deles em quadrados. */
  rios: number
  larguraDoRio: number
  /** Até onde a cinza vai, em raios da montanha. 0 = sem cinza. */
  cinza: number
  atividade: AtividadeDoVulcao
  /** As formas que nasceram com ele (a cinza, os rios e o lago): andam e saem junto. */
  partes: string[]
  /** As partes em que o mestre mexeu à mão: refazer o vulcão troca só as outras. */
  partesDaMao?: string[]
  /** O contorno da boca redesenhado à mão. Ausente = sai do topo e da `cratera`. */
  bocaDaMao?: PontoDoRelevo[][]
  erupcao?: Partial<EscolhasDaErupcao>
}
