/**
 * POLTRONA DE COURO vista de cima (22/12/2026, item 16 do goal, família "Couro e almofada"): a poltrona funda da
 * biblioteca, da cabine do capitão e do canto da lareira, onde alguém importante se senta para ler. Faz par com o
 * `sofaDeCouro.ts`; a de pano, de canto reto, continua na `poltrona.ts`.
 *
 * DE CIMA uma poltrona é um U grosso em volta de um quadrado estufado. O U tem três peças que se leem uma a uma: os dois
 * BRAÇOS em rolo, com a costura do punho na frente, e o ENCOSTO em arco, de três gomos que abraçam os ombros de quem
 * senta. A almofada do assento sai um dedo na frente dos braços: é ela que diz para que lado a poltrona olha. A 25% de
 * zoom sobram a ferradura escura, o miolo mais claro e os clarões do alto de cada gomo.
 *
 * O couro é quase preto e sem contorno: o que separa uma peça da outra é o vão escuro entre os morros e a sombra que a
 * de cima joga na de baixo. A cor vem da versão, e não de um material: couro não está entre os panos do programa. Pegada:
 * 0,85 x 0,85 casa; a frente é o lado de baixo; maior ou menor, ela cresce por igual. As outras versões estão em
 * `versoes/poltronaDeCouroVersoes.ts`.
 */
import { caixa, type Ponto } from './formas'
import { contato, type Cena } from './motor'
import { G, type ContextoDoMovel, type MontarMovel } from './contexto'
import { porNoLugar } from './apoioDosCaixotes'
import { liso, noTamanho, type Risco } from './apoioDosLivrosEPapeis'
import type { Altura } from './apoioDosFardosSacosEVasos'
import { MARROM, porAssento, porBraco, porEncosto, type Couro, type NoArco } from './apoioDoCouroEAlmofada'

/** O espaço (px do protótipo) em que as medidas foram feitas. */
export const PEGADA_DA_POLTRONA: Ponto = [47.6, 47.6]

/** O alto dos braços e o do encosto (px do chão): só para a sombra no chão. */
export const ALTO_DOS_BRACOS = 0.27 * G
export const ALTO_DAS_COSTAS = 0.4 * G

export const ASSENTO_DA_POLTRONA = { x: 0, y: 4.2, ang: 0, a: 13, b: 17.8, alto: 6 } as const
export const BRACO_DA_POLTRONA = { x: 17.5, y: 5.4, m: 5.5, l: 15.4 } as const
const ARCO: NoArco = { cx: 0, cy: 9, r: 25.4, ang: -Math.PI / 2 }
const GOMOS = 3
const PASSO_DO_GOMO = 0.5
const MEIA_GROSSURA = 5.9

export interface Poltrona {
  readonly tons: Couro
  readonly sem: number
  /** O que amassa a almofada do assento, no referencial dela. */
  readonly amassa?: Altura
  readonly noAssento?: readonly Risco[]
  readonly nosBracos?: readonly Risco[]
  readonly noEncosto?: (i: number) => readonly Risco[]
}

/** A sombra no chão: a do corpo, com o contato, e a das costas, mais alta. */
export function sombrasDaPoltrona(cena: Cena): void {
  const corpo = caixa(-22.8, -16, 22.8, 21, 8)
  cena.sombras.push(contato(corpo, 0.34), { forma: corpo, z: ALTO_DOS_BRACOS }, { forma: caixa(-20.6, -22, 20.6, -3, 13), z: ALTO_DAS_COSTAS, solta: true, forca: 0.24 })
}

/** A poltrona inteira. Devolve o alto do assento, no referencial dele, para o que vai em cima acompanhar o morro. */
export function porPoltrona(c: ContextoDoMovel, cena: Cena, { tons, sem, amassa, noAssento, nosBracos, noEncosto }: Poltrona): Altura {
  cena.corDoPiso = tons.fundo
  sombrasDaPoltrona(cena)
  porNoLugar(c, cena, ASSENTO_DA_POLTRONA)(caixa(-20, -20, 20, 12.6, 6), liso(tons.escada[0]), { tabua: 0, bisel: 0, contorno: 0, semente: sem })
  const alto = porAssento(c, cena, { ...ASSENTO_DA_POLTRONA, tons, sem: sem + 1, amassa, riscos: noAssento })
  for (const lado of [-1, 1]) porBraco(c, cena, { ...BRACO_DA_POLTRONA, x: lado * BRACO_DA_POLTRONA.x, ang: -lado * 0.03, tons, sem: sem + 3 + lado, riscos: nosBracos })
  porEncosto(c, cena, { arco: ARCO, gomos: GOMOS, passo: PASSO_DO_GOMO, m: MEIA_GROSSURA, tons, sem: sem + 7, riscos: noEncosto })
  return alto
}

export const montarPoltronaDeCouro: MontarMovel = (c, movel) => {
  noTamanho(c, movel, PEGADA_DA_POLTRONA, (cena) => {
    porPoltrona(c, cena, { tons: MARROM, sem: 9701 })
  })
}
