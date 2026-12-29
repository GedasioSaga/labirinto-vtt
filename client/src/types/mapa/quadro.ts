/**
 * O QUADRO DE INVESTIGAÇÃO COM O QUE O MESTRE PRENDEU (29/12/2026, `regras/quadro/`): fotos, bilhetes e cartões do Prelúdio na
 * cortiça, ligados por barbante. Mora na própria peça (`Prop.quadro`) e grava o formato 36. SÓ DO MESTRE: a jogadora recebe a
 * vista dela, montada campo a campo (`regras/quadro/vista.ts`), e o recorte do mapa leva só `quadroNaTela`.
 */

/** Para quem a coisa já apareceu: todos, ou só os nomes da lista. Ausente = só o mestre. */
export type QuemVeNoQuadro = 'todos' | string[]

/** O que toda coisa presa tem. O `id` é sorteado: o número de coisas não se lê nele. */
interface NaCortica {
  id: string
  /** O alfinete, de onde o papel pende: de 0 a 1000, da esquerda para a direita e de cima para baixo. */
  x: number
  y: number
  vistoPor?: QuemVeNoQuadro
}

export interface FotoDoQuadro extends NaCortica {
  tipo: 'foto'
  /** `midia:<id>` (`lib/midia.ts`). */
  imagem: string
  legenda?: string
}

export interface BilheteDoQuadro extends NaCortica {
  tipo: 'bilhete'
  texto: string
  /** O nome da jogadora que o prendeu. Ausente = do mestre. */
  de?: string
}

/** Um cartão do Prelúdio. O que a jogadora lê é o que ela já sabe dele hoje, e nunca a `copia`. */
export interface CartaoDoQuadro extends NaCortica {
  tipo: 'cartao'
  verbeteId: string
  /** O nome de quando o mestre prendeu, para o quadro dele se ler com o Prelúdio fechado. */
  copia: string
}

export type ItemDoQuadro = FotoDoQuadro | BilheteDoQuadro | CartaoDoQuadro

/** Um barbante entre duas coisas. A jogadora só o vê quando vê as duas. */
export interface FioDoQuadro {
  id: string
  de: string
  para: string
  palavra?: string
}

export interface QuadroDaPeca {
  itens: ItemDoQuadro[]
  fios: FioDoQuadro[]
  /** As jogadoras podem prender bilhete. Ausente = não. */
  bilhetesDelas?: true
  /** O mestre desligou sem apagar nada: a peça volta a ser enfeite. Ausente = ligado. */
  desligado?: true
}

/** O EXTINTOR QUE APAGA (29/12/2026, `regras/extintor.ts`). Ausente = enfeite. Grava o formato 36. Só do mestre. */
export interface ExtintorDaPeca {
  /** Quantas vezes ele apaga, cheio. */
  cargas: number
  /** Quantas já foram. Ausente = cheio. */
  usadas?: number
  /** Em casas. Ausente = o de fábrica. */
  alcance?: number
  desligado?: true
  /** A versão da peça antes de a última carga a deixar "Usado", para o "Recarregar". */
  versaoDeAntes?: string
}
