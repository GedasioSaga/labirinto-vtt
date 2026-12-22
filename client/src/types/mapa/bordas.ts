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
}

/** SÓ NO RECORTE: as peças de um bloco de 8 x 8 casas, prontas. */
export interface BlocoDeBordas {
  /** `<coluna>,<linha>` do bloco. */
  id: string
  /** 5 bytes por peça, em base64. */
  p: string
}
