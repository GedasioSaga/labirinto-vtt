/** As bordas vivas da cena (goal de 22/12/2026, itens 6 a 9). Lidas em `lib/doMapFile/bordasDoArquivo.ts`. */

import type { EfeitoComValor } from './pocas'

/** Como a pincelada desta textura termina: quebrada pelo ruído do mundo, ou reta como antes. */
export type EscolhaDaBorda = 'quebrada' | 'reta'

/** ITEM 6: capim, pedra e folha na beira de trilha e água. `valor` = força, 0 a 100. */
export interface BeiraViva extends EfeitoComValor {
  /** Só `false` é gravado; ausente = nasce. Vale para todos os interruptores daqui. */
  capim?: false
  pedras?: false
  folhas?: false
}

/**
 * O MATO DE UMA BEIRA SÓ (pedido de 24/12/2026: os ajustes moram na ficha da água e da trilha). No lugar do da cena, e só
 * com a chave da cena ligada. Ausente = o da cena. Só do mestre: a jogadora recebe as peças prontas.
 */
export interface MatoDaBeira extends BeiraViva {
  /** O sorteio só desta. Ausente = o do mapa. */
  semente?: number
}

/** ITEM 7: o pé da parede. `fora` = mato; `dentro` = sujeira e entulho; `teias` = os cantos de dentro. */
export interface PeDaParede extends EfeitoComValor {
  fora?: false
  dentro?: false
  teias?: false
}

/** ITEM 8: o encontro de dois chãos. `faixa` = a terra no meio. */
export interface EncontroDeChaos extends EfeitoComValor {
  faixa?: false
  /** Só as que o mestre mudou, até 200; ausente = automática. Consultar por `Object.hasOwn`. */
  texturas?: Record<string, EscolhaDaBorda>
}

/** ITEM 9: água rasa e clara na margem, com pedras. */
export interface MargemDaAgua extends EfeitoComValor {
  pedras?: false
}

/** Cada parte ausente = igual a antes. */
export interface BordasDoMapa {
  /** O sorteio das peças, inteiro de 0 a 2147483647. Ausente = sai do id do mapa. Só do mestre. */
  semente?: number
  beira?: BeiraViva
  parede?: PeDaParede
  encontro?: EncontroDeChaos
  margem?: MargemDaAgua
  /** O mato das trilhas PINTADAS, todas juntas: as pinceladas se fundem numa mancha só, sem ficha própria. */
  pintada?: MatoDaBeira
}

/** Meia casa em que o mestre tirou o mato da beira (`regras/bordas/semMato.ts`). `x` e `y` em meias casas. */
export interface CasaSemMato {
  x: number
  y: number
  /** Ausente = térreo. */
  piso?: number
}

/** SÓ NO RECORTE: as peças de um bloco de 8 x 8 casas, prontas. */
export interface BlocoDeBordas {
  /** `<coluna>,<linha>` do bloco. */
  id: string
  /** 5 bytes por peça, em base64. */
  p: string
}
