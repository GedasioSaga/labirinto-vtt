/**
 * TORRE COM ESPINHOS (22/12/2026, item 16 do goal), 5 x 5 casas: a torre do vilão. Um corpo redondo de quatro casas, o telhado
 * em cone de escamas cor de ameixa e uma coroa de vinte e quatro espinhos de ferro apontados para fora.
 *
 * Como lê a 25% de zoom: uma roda dentada escura com um olho no meio. Quem diz "telhado" é a água clara de um lado contra a
 * escura do outro, até o bico; quem diz "não chegue perto" é o recorte, então cada espinho é grosso na base, tem o vão dele
 * livre e um fio claro no meio. Finos e juntos, eles liam como franja.
 *
 * O parapeito de pedra aparece entre o ferro e a telha, na sombra do beiral: sem ele, cone e espinhos liam como uma flor.
 */
import { hash, rgb } from '../../ruido'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { caixa, poligono, type Forma, type Ponto } from './formas'
import type { Cena, Projecao, Textura } from './motor'
import { levada } from './apoioDosCaixotes'
import { liso, luzNaCoisa, noTamanho } from './apoioDosLivrosEPapeis'
import { disco, ESCURO_DA_PEDRA } from './apoioDasReferencias'
import { tonsDaRuina } from './apoioDaRuinaDePedra'
import {
  discoArrastado,
  novoPonto,
  porBico,
  porEspinho,
  porSombraAlta,
  redonda,
  rumoDaSombra,
  texturaDaCinta,
  texturaDeEscamas,
  texturaDeLajes,
  texturaDePedras,
  tonsDe,
  VOLTA,
  type Pedras,
  type Planta,
} from './apoioDasTorresECabana'
import type { TonsDaPedra } from './pedraPartida'

/** O lado do desenho (px): as 5 casas da pegada. */
export const LADO_DA_TORRE = 280
/** A altura da torre em casas, para a sombra. */
export const ALTURA_DA_TORRE = 3
/** A telha cor de ameixa, que não sai de material nenhum da mesa: do lado da sombra ao da luz. */
export const TELHA: TonsDaPedra = [rgb('#3f3640'), rgb('#5f4c5c'), rgb('#927b8b')]
/** O espinho: do parapeito à ponta, e a meia largura da base (px). */
export const ESPINHO: Ponto = [31, 6.8]

/** Os três tons do ferro que o mestre escolheu. */
export const ferroDaTorre = (c: ContextoDoMovel): TonsDaPedra => tonsDe(c.m.ferragens, [0.7, 1.34, 2.14], 212)

/** A do chão: a dos espinhos soma com a do corpo sem emenda porque as duas têm a mesma força. */
const FORCA_DA_SOMBRA = 0.24
/** A sombra que o telhado e cada andar fazem no de baixo. */
export const DO_ANDAR: Projecao = { dist: 12, forca: 0.46, suave: 3 }

/** O terraço de um andar, da beira para dentro: a cinta de ferro, o parapeito de blocos e o piso de lajes. */
export interface Terraco {
  /** Da crista à beira de fora (px). */
  readonly beira: number
  /** A largura da cinta e a distância entre os rebites (px). */
  readonly cinta: number
  readonly passo: number
  /** A largura do parapeito e a de cada bloco dele (px). */
  readonly parapeito: number
  readonly bloco: number
  readonly sem: number
  /** Quanto o andar é mais claro que a pedra de costume. */
  readonly tom: number
  readonly depois?: Pedras['depois']
}

/** O terraço numa peça só: cinta, parapeito e piso em três peças custavam o dobro numa torre de cinco casas. */
export function texturaDoTerraco(c: ContextoDoMovel, planta: Planta, tons: TonsDaPedra, q: Terraco): Textura {
  const luz = luzNaCoisa(c.giro, 0)
  const daCinta = q.beira - q.cinta
  const doPiso = daCinta - q.parapeito
  const cinta = texturaDaCinta(c.giro, ferroDaTorre(c), planta, [daCinta, q.beira], q.passo)
  const muro = texturaDePedras({ planta, luz, tons, tom: q.tom, canto: 3, fiadas: [{ de: doPiso, ate: daCinta + 1, largura: q.bloco, sem: q.sem, pedra: (_onde, i, lado) => ({ tom: (hash(i, q.sem + lado, 5201) - 0.5) * 0.4 }) }], depois: q.depois })
  const piso = texturaDeLajes(luz, tons, [25, 17], q.sem + 5, q.tom - 0.42, q.depois)
  const p = novoPonto()
  return (u, v, x, y, peca, s, escala) => {
    planta.ler(x, y, p)
    const { desce } = p
    if (desce > daCinta) {
      cinta(u, v, x, y, peca, s, escala)
      return
    }
    const olha = p.nx * luz[0] + p.ny * luz[1]
    if (desce > doPiso) {
      muro(u, v, x, y, peca, s, escala)
      // A cinta é mais alta que o bloco: do lado de onde vem a luz ela faz sombra nele.
      const rente = (daCinta - desce) / (1.4 + 2 * Math.max(0, olha))
      if (rente < 1) s[3] -= 0.3 * (1 - rente)
      return
    }
    piso(u, v, x, y, peca, s, escala)
    // O piso é mais fundo que o parapeito, e a sombra dele é larga do lado da luz.
    const dentro = (doPiso - desce) / (3.4 + 6 * Math.max(0, olha))
    if (dentro < 1) s[3] -= 0.3 * (1 - dentro)
  }
}

/** Os espinhos de uma coroa: de onde cada um sai e para onde aponta. A sombra deles cai do alto, solta do chão. */
export function porCoroa(c: ContextoDoMovel, cena: Cena, ferro: TonsDaPedra, espinhos: readonly { x: number; y: number; ang: number; comprido?: number; meia?: number }[], altura: number, projeta?: Projecao): void {
  const [dx, dy] = rumoDaSombra(c.giro, altura)
  espinhos.forEach(({ x, y, ang, comprido = ESPINHO[0], meia = ESPINHO[1] }, i) => {
    const forma = porEspinho(c, cena, ferro, { x, y, ang, comprido, meia, sem: 200 + i }, projeta)
    if (altura <= 0) return
    // A sombra é um triângulo já no lugar onde cai: arrastada pelo motor, a de vinte e quatro espinhos custava 40 ms.
    const sombra = levada(poligono([[-4, -meia * 0.8], [comprido, 0], [-4, meia * 0.8]]), { x: x + dx, y: y + dy, ang })
    cena.sombras.push({ forma: sombra, z: 0, suave: 2.6, forca: FORCA_DA_SOMBRA }, { forma, z: altura, solta: true, suave: 0, forca: 0 })
  })
}

/** O corpo que sobe do chão, com a sombra comprida dele: `arrastada` recebe o giro e a altura (px). */
export function sombraDoCorpo(c: ContextoDoMovel, cena: Cena, forma: Forma, arrastada: (giro: number, alto: number) => Forma): void {
  cena.corDoPiso = ESCURO_DA_PEDRA
  const alto = ALTURA_DA_TORRE * 56
  porSombraAlta(cena, forma, arrastada(c.giro, alto), alto, 5, FORCA_DA_SOMBRA)
}

const RAIO = 111

function porRedonda(c: ContextoDoMovel, cena: Cena): void {
  const ferro = ferroDaTorre(c)
  const tons = tonsDaRuina(c.m.pedra)
  const corpo = disco(0, 0, RAIO)
  const planta = redonda()
  sombraDoCorpo(c, cena, corpo, (giro, alto) => discoArrastado(giro, 0, 0, RAIO, alto))
  const quantos = 24
  porCoroa(c, cena, ferro, Array.from({ length: quantos }, (_, i) => {
    const ang = ((i + 0.5) / quantos) * VOLTA
    return { x: Math.cos(ang) * (RAIO - 2), y: Math.sin(ang) * (RAIO - 2), ang }
  }), 140)
  cena.partes.push(c.peca(corpo, c.m.pedra, { bisel: 0, contorno: 0.16, tabua: 0, semente: 4, textura: texturaDoTerraco(c, planta, tons, { beira: RAIO, cinta: 7, passo: (VOLTA * (RAIO - 3.5)) / quantos, parapeito: 22, bloco: 25, sem: 7, tom: 0.1 }) }))
  const telhado = 88
  cena.partes.push(
    c.peca(disco(0, 0, telhado + 0.5), liso(TELHA[1]), {
      bisel: 0,
      contorno: 0,
      semente: 8,
      projeta: DO_ANDAR,
      textura: texturaDeEscamas({ planta, luz: luzNaCoisa(c.giro, 0), tons: TELHA, r: telhado, passo: 10.8, largura: 14, sem: 19, faltam: 0.012 }),
    }),
  )
  porBico(c, cena, ferro, 0, 0, 12)
}

export const montarTorreComEspinhos: MontarMovel = (c, cena) => noTamanho(c, cena, [LADO_DA_TORRE, LADO_DA_TORRE], (nova) => porRedonda(c, nova))

/** O contorno de um andar quadrado, e os cantos dele. */
export const cantosDoAndar = (meia: number): Ponto[] => [[-meia, -meia], [meia, -meia], [meia, meia], [-meia, meia]]
export const andar = (meia: number): Forma => caixa(-meia, -meia, meia, meia, 2.5)
