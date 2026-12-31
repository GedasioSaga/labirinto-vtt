/**
 * A OBRA DE UMA MEGAESTRUTURA: a dos lugares da indústria (`regras/dieselpunk/obra.ts`) com o que só o colosso tem: o abismo, o rio que a comporta
 * corta, a peça esticada, o canhão que atira e a alavanca que aciona. Tudo em casas, com a entrada ao sul. Pura: a mesma semente faz a mesma planta.
 */
import type { BrilhoDoAbismo, Prop, TipoMobilia } from '../../types/map'
import type { EscolhasDaMega } from '../../types/mapa/megaestruturas'
import type { Ponto } from '../cidade/contas'
import { obraDaIndustria, type ObraDaIndustria } from '../dieselpunk/obra'
import type { PlantaDoLugar } from '../lugares/planta'

export interface AbismoDaPlanta {
  readonly pontos: readonly Ponto[]
  readonly brilho?: BrilhoDoAbismo
}

/** A água que corre: larga em casas, da nascente à foz. */
export interface RioDaPlanta {
  readonly pontos: readonly Ponto[]
  readonly largura: number
}

/**
 * A sombra comprida: a luz do mapa vem sempre de cima e da esquerda, e por isso ela não vira com a planta. O `em` da peça é o meio de quem a faz, e
 * daí ela cai para baixo e para a direita, seja qual for a entrada.
 */
export interface SombraDaPlanta {
  /** Do meio de quem a faz ao meio dela, em casas do mapa. */
  readonly longe: Ponto
  /** É de uma parede comprida, com uma casa encostada na face: em pé, cai para o lado; e o chão da casa fica claro. */
  readonly daParede?: true
}

/** A peça posta com a medida exata e, se for o caso, com o que ela faz. */
export interface PecaDaPlanta {
  readonly tipo: TipoMobilia
  readonly em: Ponto
  /** O tamanho em casas. */
  readonly lados: Ponto
  readonly giro: number
  readonly versao?: string
  /** O andar, a partir do dela. Ausente = o dela. */
  readonly andar?: number
  /** Atira, do lado que o mestre escolheu. */
  readonly canhao?: true
  /** É comporta de rio: fechada, seca o rio dela. */
  readonly comporta?: true
  /** De quantos quadrados a muralha sobe. */
  readonly altura?: number
  /** Fica por baixo dos objetos da planta: o que está em cima dela aparece. */
  readonly embaixo?: true
  /** O nome por que a alavanca acha esta peça. */
  readonly chave?: string
  /** As comportas que esta alavanca abre e fecha. */
  readonly aciona?: readonly string[]
  /** A alavanca fecha em vez de abrir: a comporta dela nasce aberta. */
  readonly fecha?: true
  /** A cor do corpo, quando o material da megaestrutura muda a peça. */
  readonly corpo?: string
  /** Leva o nome dela no letreiro. */
  readonly placa?: true
  readonly sombra?: SombraDaPlanta
  /** O que a peça já traz mudado. */
  readonly mais?: Pick<Prop, 'efeitos' | 'som'>
}

export interface PlantaDaMega extends PlantaDoLugar {
  readonly abismos: readonly AbismoDaPlanta[]
  readonly rios: readonly RioDaPlanta[]
  readonly pecas: readonly PecaDaPlanta[]
  /** O que o mestre pediu e não coube. */
  readonly faltou: readonly string[]
}

export type PedidoDaMega = EscolhasDaMega
export type FazerAPlanta = (pedido: PedidoDaMega) => PlantaDaMega

/** O que muda com o tamanho, em uma linha: a menor, a normal e a maior. */
export const porTamanhoDaMega = <T,>({ tamanho }: Pick<EscolhasDaMega, 'tamanho'>, pequena: T, media: T, grande: T): T => (tamanho === 'pequena' ? pequena : tamanho === 'media' ? media : grande)

/** O octógono de cantos cortados: `meia` do meio à parede, `corte` tirado de cada canto. Começa no canto de cima e da esquerda. */
export function chanfrado([x0, y0]: Ponto, [x1, y1]: Ponto, corte: number): readonly Ponto[] {
  return [[x0 + corte, y0], [x1 - corte, y0], [x1, y0 + corte], [x1, y1 - corte], [x1 - corte, y1], [x0 + corte, y1], [x0, y1 - corte], [x0, y0 + corte]]
}

export interface Extras {
  readonly abismos: AbismoDaPlanta[]
  readonly rios: RioDaPlanta[]
  readonly pecas: PecaDaPlanta[]
  readonly faltou: string[]
}
export const semExtras = (): Extras => ({ abismos: [], rios: [], pecas: [], faltou: [] })

/** A obra de um andar: as listas do colosso são da planta inteira, e por isso vêm de fora. */
export function obraDaMega(semente: number, largura: number, altura: number, extras: Extras, andar = 0) {
  const o: ObraDaIndustria = obraDaIndustria(semente, largura, altura)
  return {
    ...o,
    /** A peça na medida certa, sem perguntar se cabe: quem chama já sabe. Reserva o chão dela, menos quando `livre`. */
    posta: ({ livre, ...peca }: Omit<PecaDaPlanta, 'andar'> & { readonly livre?: true }): void => {
      extras.pecas.push({ ...peca, ...(andar === 0 ? {} : { andar }) })
      if (livre !== true) o.reservarCaixa(peca.em, peca.lados[0], peca.lados[1], peca.giro)
    },
    /** Uma sala de qualquer contorno, com o chão perto das paredes reservado: nenhum móvel nasce dentro delas. */
    salao: (sala: Parameters<ObraDaIndustria['sala']>[0]): number => {
      sala.pontos.forEach(([ax, ay], i) => {
        const [bx, by] = sala.pontos[(i + 1) % sala.pontos.length]
        if (sala.semParede?.includes(i) !== true) o.reservarCaixa([(ax + bx) / 2, (ay + by) / 2], Math.hypot(bx - ax, by - ay) + 0.4, 0.4, (Math.atan2(by - ay, bx - ax) * 180) / Math.PI)
      })
      return o.sala(sala)
    },
  }
}
export type ObraDaMega = ReturnType<typeof obraDaMega>
