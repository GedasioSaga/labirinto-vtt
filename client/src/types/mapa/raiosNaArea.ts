import type { RaioQueFere } from './atmosfera'
import type { RegionPoint } from './salas'

/**
 * RAIOS NUMA ÁREA (31/12/2026): o mestre marca um lugar e ali fica caindo raio até ele parar. A cena guarda a área e as escolhas; se está
 * chovendo raio agora é da sessão (`stores/raiosNaAreaStore.ts`), e toda área abre parada. Só do mestre: a jogadora nunca recebe a área, nem que
 * ela existe; recebe cada raio como recebe o do clique (`net/sessao/raiosNaSessao.ts`).
 */

/** Em px de mundo. O retângulo sai do canto de cima à esquerda; o círculo, do meio. */
export type FormaDaArea =
  | { readonly tipo: 'retangulo'; readonly x: number; readonly y: number; readonly largura: number; readonly altura: number }
  | { readonly tipo: 'circulo'; readonly x: number; readonly y: number; readonly raio: number }
  | { readonly tipo: 'mao'; readonly pontos: readonly RegionPoint[] }

export type TipoDaForma = FormaDaArea['tipo']

export interface AreaDeRaios {
  readonly id: string
  /** Ausente = o térreo. */
  readonly piso?: number
  readonly forma: FormaDaArea
  readonly porMinuto: number
  /** 0.2 a 1. */
  readonly forca: number
  /** Em segundos. Ausente = até o mestre parar. */
  readonly duraS?: number
  /** Só no que é alto dentro da área. Ausente = em qualquer lugar dela. */
  readonly soNosAltos?: true
  /** Desligado de fábrica. */
  readonly fere?: RaioQueFere
  /** O clarão sem o trovão. */
  readonly semSom?: true
}
