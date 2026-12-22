/**
 * GRAMA GASTA (22/12/2026): o gramado de lugar muito pisado, de volta de poço, porta de estábulo e beira de trilha. Como lê
 * a 35% de zoom: um verde-palha desbotado que vai sumindo na terra parda, sem nenhuma beira.
 *
 * As lâminas são as da grama de lâminas, pela metade e caídas para todo lado. A falha pequena mora no ladrilho; a larga, de
 * 2 a 3 casas, é a vida do chão: o `meio` dela é a cor da TERRA, então onde o capim rareia o que sobra é terra.
 */
import { fbm, misturar, passoSuave, rgb, type Rgb } from '../ruido'
import { espalhar, naVolta, type PontoEspalhado } from '../espalhar'
import { CASAS, chaoDeCapim, corDaTerra, formaDoCampo, LUZ_X, LUZ_Y, PLANTIO_COMUM, TEXEL, tons, type CorDoChao, type Plantio, type Terra, type TonsDaLamina } from './_gramasECapins'

interface Gasto {
  readonly semente: number
  readonly capins: readonly TonsDaLamina[]
  /** O tom fundo que a lâmina de cima deixa na de baixo. */
  readonly sombra: Rgb
  readonly terra: Omit<Terra, 'semente'>
  readonly palhas: readonly Rgb[]
  readonly graos: readonly Rgb[]
  readonly pedra: Rgb
  /** A parte dos tufos que fica no pior lugar e no melhor. */
  readonly cobertura: readonly [number, number]
  readonly tamanho: number
}

const POUSO = { raiz: 0.25, macio: TEXEL * 2.2, sombraX: 0.022, sombraY: 0.017, forca: 0.4 } as const

/** O raio da pedrinha, em casas: o da menor e o que a maior tem a mais. */
const PEDRINHA = { raio: 0.05, aMais: 0.035, espaco: 2.1 } as const

/** As pedrinhas do ladrilho, uma a cada três casas mais ou menos. */
function pedrinhas(semente: number): readonly PontoEspalhado[] {
  return espalhar({ semente, dardos: 400, grade: 8, raio: (s) => (PEDRINHA.raio + PEDRINHA.aMais * s) / CASAS, fica: () => true, distanciaMinima: () => PEDRINHA.espaco / CASAS }).pontos
}

/** A pedrinha no ponto, por cima da terra: três planos de tom, sem brilho, e a sombrinha dela. */
function comPedrinha(chao: Rgb, pedras: readonly PontoEspalhado[], cor: Rgb, sombra: Rgb, u: number, v: number): Rgb {
  for (const p of pedras) {
    const dx = naVolta(u - p.x) / p.r
    if (Math.abs(dx) > 1.8) continue
    const dy = naVolta(v - p.y) / p.r
    if (Math.abs(dy) > 1.8) continue
    const torta = (x: number, y: number): number => {
      const a = Math.atan2(y, x)
      return Math.hypot(x, y) - (1 + 0.13 * Math.cos(2 * a + p.a * 6) + 0.08 * Math.cos(3 * a + p.b * 6))
    }
    const borda = (TEXEL * 2.2) / (p.r * CASAS)
    const cobre = passoSuave(borda / 2, -borda / 2, torta(dx, dy))
    const cai = passoSuave(0.25, -0.25, torta(dx - 0.32, dy - 0.25))
    const fundo = misturar(chao, sombra, cai * 0.7)
    if (cobre <= 0) return fundo
    const lado = dx * LUZ_X + dy * LUZ_Y
    const f = 1 + 0.07 * passoSuave(0.1, 0.35, lado) - 0.1 * passoSuave(-0.25, -0.5, lado)
    return misturar(fundo, [cor[0] * f, cor[1] * f, cor[2] * f], cobre)
  }
  return chao
}

function gasta(g: Gasto): CorDoChao {
  const terra: Terra = { ...g.terra, semente: g.semente + 40 }
  /** De 0 (quase nu) a 1 (quase fechado). */
  const fechado = (u: number, v: number): number => passoSuave(-0.2, 0.2, fbm(u, v, 5, 2, g.semente + 20))
  const plantio: Plantio = {
    ...PLANTIO_COMUM,
    semente: g.semente,
    espaco: 0.27,
    laminas: [6, 5],
    comprimento: [0.38 * g.tamanho, 0.66 * g.tamanho],
    largura: 0.076,
    vaoDasRaizes: 0.014,
    pes: 0.09,
    abertura: 1.7,
    desordem: 0.8,
    menor: 0.5,
    aMais: 0.62,
    curva: 1.1,
    curvaDeFora: 0.4,
    recuo: 0.25,
    acompanha: 0.3,
    desalinho: 0.8,
    redemoinhos: 5,
    giro: 0.95,
    escama: 4,
    fica: (u, v, s) => s < g.cobertura[0] + (g.cobertura[1] - g.cobertura[0]) * fechado(u, v),
    folego: (u, v) => 0.72 + 0.36 * fechado(u, v),
    tons: (t) => g.capins[Math.floor(t.sorte(1) * g.capins.length)],
  }
  let pedras: readonly PontoEspalhado[] | null = null
  const vao = (u: number, v: number, sombra: number): Rgb => {
    pedras ??= pedrinhas(g.semente + 80)
    return comPedrinha(corDaTerra(terra, u, v, sombra), pedras, g.pedra, terra.sombra, u, v)
  }
  return chaoDeCapim(plantio, { ...POUSO, sombra: g.sombra }, vao, { semente: g.semente + 60, espaco: 0.28, palhas: g.palhas, graos: g.graos })
}

const CLARA: Gasto = {
  semente: 9311,
  capins: [tons('#909163', '#9a9a6a', '#a7a677'), tons('#888e62', '#92986a', '#9fa375'), tons('#97916a', '#a29b72', '#aea57e')],
  sombra: rgb('#878a5b'),
  terra: { funda: rgb('#8d7e65'), clara: rgb('#998a70'), sombra: rgb('#7b6d56') },
  palhas: ['#ada27a', '#a2966f'].map(rgb),
  graos: ['#7c6e57', '#a5967b'].map(rgb),
  pedra: rgb('#a49e8f'),
  cobertura: [0.06, 0.95],
  tamanho: 1,
}
const UMIDA: Gasto = {
  semente: 9411,
  capins: [tons('#5d6946', '#66734c', '#718055'), tons('#586646', '#60704c', '#6a7a54'), tons('#656947', '#6e734e', '#797f58')],
  sombra: rgb('#546341'),
  terra: { funda: rgb('#5f5342'), clara: rgb('#6a5d4a'), sombra: rgb('#50463a') },
  palhas: ['#7d7253', '#746a50'].map(rgb),
  graos: ['#51473a', '#766953'].map(rgb),
  pedra: rgb('#7b776c'),
  cobertura: [0.08, 0.95],
  tamanho: 1.05,
}
const CINZA: Gasto = {
  semente: 9511,
  capins: [tons('#828776', '#8e9381', '#9ca08e'), tons('#7c8474', '#888f7f', '#969c8b'), tons('#898b79', '#959784', '#a3a491')],
  sombra: rgb('#777c6c'),
  terra: { funda: rgb('#7f7a70'), clara: rgb('#8a857a'), sombra: rgb('#6d6860') },
  palhas: ['#a09b89', '#969180'].map(rgb),
  graos: ['#6e6a61', '#989388'].map(rgb),
  pedra: rgb('#9f9d95'),
  cobertura: [0.06, 0.95],
  tamanho: 1,
}
const TERRA: Gasto = {
  semente: 9611,
  capins: [tons('#8f8b60', '#9b9669', '#aaa377'), tons('#968c61', '#a4986b', '#b2a57b')],
  sombra: rgb('#848257'),
  terra: { funda: rgb('#927b5b'), clara: rgb('#a08867'), sombra: rgb('#7f6a4e') },
  palhas: ['#b3a176', '#a7946b'].map(rgb),
  graos: ['#7f6b4f', '#ad9672'].map(rgb),
  pedra: rgb('#a79c8a'),
  cobertura: [0.02, 0.42],
  tamanho: 0.85,
}

const CARTAO = { grupo: 'grama-gasta', nome: 'Grama gasta' }

export const textura = formaDoCampo(CARTAO, 'grama-gasta', 'Clara', gasta(CLARA), { tom: [6, 2, -5], luz: 0.014, moita: [-6, -1, -6], broto: [3, -2, 0], meio: rgb('#968a6d'), ralo: 0.52 })
export const umida = formaDoCampo(CARTAO, 'grama-gasta-umida', 'Úmida', gasta(UMIDA), { tom: [4, 2, -4], luz: 0.014, moita: [-6, 0, -4], broto: [3, -2, 0], meio: rgb('#685d49'), ralo: 0.52 })
export const cinza = formaDoCampo(CARTAO, 'grama-gasta-cinza', 'Cinza', gasta(CINZA), { tom: [4, 2, -3], luz: 0.014, moita: [-4, -1, -4], broto: [2, -1, -1], meio: rgb('#878478'), ralo: 0.52 })
export const terra = formaDoCampo(CARTAO, 'grama-gasta-terra', 'Quase terra', gasta(TERRA), { tom: [5, 1, -5], luz: 0.015, moita: [-6, -3, -5], broto: [5, 3, 2], meio: rgb('#9a8362'), ralo: 0.5 })
