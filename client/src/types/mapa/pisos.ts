/** O piso de cada entidade e a altura e o tema de cada piso (saíram do `types/map.ts`, Fase 3). */

/**
 * PISOS NA MESMA CENA — o piso em que a entidade está (inteiro). `undefined`
 * === 0, o térreo: mapa salvo antes deste campo abre com um piso só, idêntico,
 * sem linha de migração. O jogador recebe só o piso da ficha dele
 * (`lib/pisos.ts`, `lib/fogFilter.ts`); valor torto do arquivo sai na leitura
 * (`pisosDoArquivo`). Plano em `docs/planos/pisos-na-mesma-cena.md`.
 */
export interface NoPiso {
  piso?: number
}

/**
 * TERRENO ALTO (muralha, pedido de 14/11/2026): o quanto um piso fica acima do
 * de baixo. Quem está nele vê o piso de baixo borrado e escurecido; mais alto,
 * mais borrado e mais escuro (`lib/terrenoAlto.ts`). `'media'` é o padrão.
 */
export type AlturaDoPiso = 'baixa' | 'media' | 'alta'

/** A altura de um piso que o mestre mudou do padrão (`MapData.alturaDosPisos`). */
export interface AlturaDeUmPiso {
  piso: number
  altura: Exclude<AlturaDoPiso, 'media'>
}

/** TEMA DO AMBIENTE (`lib/temasDoAmbiente.ts`): os cinco temas prontos. */
export type IdDoTema = 'normal' | 'escuro' | 'tocha' | 'frio' | 'noite'

/** O que o mestre escolhe para um mapa ou um piso: o tema, a força e, se quiser, a cor livre. */
export interface EscolhaDoTema {
  id: IdDoTema
  /** Ausente = a força do tema. */
  forca?: number
  /** A cor livre, `#rrggbb`; ausente ou torta = a cor do tema. */
  cor?: string
}

/** O tema de um piso que vence o do mapa (`MapData.temasDosPisos`). */
export interface TemaDeUmPiso {
  piso: number
  tema: EscolhaDoTema
}
