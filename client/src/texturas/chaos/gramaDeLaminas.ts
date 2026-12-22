/**
 * GRAMA DE LÂMINAS (22/12/2026): o chão inteiro de tufos de capim vistos de cima, sem vão e sem fileira. A grama de
 * antes tem tufinhos de 0,1 a 0,25 casa, que somem no mapa de batalha; aqui a lâmina tem de 0,35 a 0,6 casa e lê a 64 px
 * por casa. Como lê a 35% de zoom: um verde calmo, penteado em redemoinhos largos, sem nenhum tufo que chame o olho.
 *
 * O tufo é uma MECHA: as lâminas saem lado a lado, quase no mesmo rumo e com a mesma curva (de um ponto só, em leque, o
 * tufo lia como concha). O rumo segue um ruído largo, por isso o capim muda de lado a cada casa e nunca faz listra. Cada
 * ponto é pintado da lâmina de cima para a de baixo; a de cima faz uma sombra curta na de baixo e as duas metades da
 * lâmina têm luz diferente: nenhum risco de contorno. O contraste é baixo de propósito, para ficha, nome e parede lerem
 * por cima.
 */
import { rgb, type Rgb } from '../ruido'
import { chaoDeCapim, formaDoCampo, PLANTIO_COMUM, TEXEL, tons, vaoLiso, type Acabamento, type CorDoChao, type Plantio } from './_gramasECapins'

/** O capim de uma versão: a cor do vão, as mechas e como uma pousa na outra. */
interface Capim {
  readonly fundo: Rgb
  readonly plantio: Plantio
  readonly acabamento: Acabamento
}

const POUSO = { raiz: 0, macio: TEXEL * 3, sombraX: 0.022, sombraY: 0.017, forca: 0.4 } as const

/** O verde do Campo que já existe (a cor média dele é #7dc267): as duas gramas têm de casar no mesmo mapa. */
const VERDE_DE_DIA = tons('#6fb35e', '#7fc067', '#94cf7a')
const DE_DIA: Capim = {
  fundo: rgb('#62a757'),
  plantio: { ...PLANTIO_COMUM, semente: 8101, espaco: 0.21, laminas: [5, 3], comprimento: [0.4, 0.62], largura: 0.1, vaoDasRaizes: 0.042, abertura: 0.95, curva: 0.7, curvaDeFora: 0.35, acompanha: 0, desalinho: 0.45, redemoinhos: 5, giro: Math.PI / 2, escama: 0, tons: () => VERDE_DE_DIA },
  acabamento: { ...POUSO, sombra: rgb('#589c50') },
}

/** O chão da mata: mais fundo que as copas que vão em cima dele, com uma mecha ou outra de verde azulado ou oliva. */
const VERDES_DA_MATA = [tons('#4b7f4e', '#568b52', '#6b9f60'), tons('#467c51', '#528856', '#659b65'), tons('#52814c', '#5f8f50', '#78a45f')]
const DE_MATA: Capim = {
  fundo: rgb('#40704a'),
  plantio: { ...PLANTIO_COMUM, semente: 8211, espaco: 0.25, laminas: [5, 3], comprimento: [0.52, 0.8], largura: 0.125, vaoDasRaizes: 0.052, abertura: 0.85, curva: 0.7, curvaDeFora: 0.35, acompanha: 0.7, desalinho: 0.36, redemoinhos: 5, giro: 0.95, escama: 16, tons: (t) => VERDES_DA_MATA[t.sorte(1) < 0.6 ? 0 : t.sorte(1) < 0.82 ? 1 : 2] },
  acabamento: { ...POUSO, raiz: 0.2, macio: TEXEL * 2.2, forca: 0.5, sombra: rgb('#3b6a46') },
}

/** A noite: azul-petróleo no pé e verde-água na ponta, onde a lua pega. */
const AZUIS_DA_NOITE = [tons('#2e5f65', '#36706f', '#4b887e'), tons('#2f5c68', '#386a74', '#4d8285'), tons('#306462', '#3a7768', '#54917a')]
const DE_NOITE: Capim = {
  fundo: rgb('#28535d'),
  plantio: { ...PLANTIO_COMUM, semente: 8321, espaco: 0.24, laminas: [5, 3], comprimento: [0.46, 0.72], largura: 0.122, vaoDasRaizes: 0.05, abertura: 0.9, curva: 0.7, curvaDeFora: 0.35, acompanha: 0.7, desalinho: 0.38, redemoinhos: 5, giro: 0.95, escama: 16, tons: (t) => AZUIS_DA_NOITE[t.sorte(1) < 0.6 ? 0 : t.sorte(1) < 0.82 ? 1 : 2] },
  acabamento: { ...POUSO, raiz: 0.2, macio: TEXEL * 2.2, forca: 0.45, sombra: rgb('#264f5a') },
}

/**
 * O gramado baixo e crespo: a lâmina curta se enrola em redemoinhos de uma casa, e o lado de cada um que olha para a luz
 * clareia, como lã. Em moitinhas de roda lia como pé de estrela.
 */
const VERDES_CURTOS = [tons('#76b75f', '#81c169', '#8fca77'), tons('#71b260', '#7cbc6a', '#89c678')]
const CURTA: Capim = {
  fundo: rgb('#6fb05b'),
  plantio: { ...PLANTIO_COMUM, semente: 8431, espaco: 0.17, laminas: [4, 3], comprimento: [0.27, 0.4], largura: 0.088, vaoDasRaizes: 0.037, abertura: 0.8, curva: 0.3, curvaDeFora: 0.25, luzDoRumo: 0.06, acompanha: 1.4, desalinho: 0.16, redemoinhos: 8, giro: 1.15, escama: 16, tons: (t) => VERDES_CURTOS[t.sorte(1) < 0.6 ? 0 : 1] },
  acabamento: { ...POUSO, raiz: 0.25, macio: TEXEL * 2.2, sombraX: 0.018, sombraY: 0.014, forca: 0.4, sombra: rgb('#68a957') },
}

/** O capim alto, deitado pelo vento em ondas largas. */
const VERDES_ALTOS = [tons('#66aa5a', '#78b862', '#93c875'), tons('#62a65c', '#72b265', '#8ac277'), tons('#6fad5a', '#82ba60', '#9fcc76')]
const ALTA: Capim = {
  fundo: rgb('#549c50'),
  plantio: { ...PLANTIO_COMUM, semente: 8567, espaco: 0.31, laminas: [6, 3], comprimento: [0.9, 1.25], largura: 0.135, vaoDasRaizes: 0.058, abertura: 0.55, curva: 0.55, curvaDeFora: 0.28, luzDoRumo: 0.045, acompanha: 0.9, desalinho: 0.28, redemoinhos: 3, giro: 1, escama: 16, tons: (t) => VERDES_ALTOS[t.sorte(1) < 0.55 ? 0 : t.sorte(1) < 0.8 ? 1 : 2] },
  acabamento: { ...POUSO, raiz: 0.2, macio: TEXEL * 2.2, sombraX: 0.028, sombraY: 0.022, forca: 0.4, sombra: rgb('#549b50') },
}

const capim = (c: Capim): CorDoChao => chaoDeCapim(c.plantio, c.acabamento, vaoLiso(c.fundo, c.acabamento.sombra))

const CARTAO = { grupo: 'grama-de-laminas', nome: 'Grama de lâminas' }

// A vida é a mesma receita da do Campo: o tom, a moita e o broto mudam pelo lugar no mapa, e nunca se repetem.
export const textura = formaDoCampo(CARTAO, 'grama-de-laminas', 'De dia', capim(DE_DIA), { tom: [9, 0, -13], luz: 0.012, moita: [-12, -10, -2], broto: [7, 6, 1], meio: rgb('#7bbd68'), ralo: 0.55 })
export const mata = formaDoCampo(CARTAO, 'grama-de-laminas-mata', 'Na mata', capim(DE_MATA), { tom: [7, 1, -6], luz: 0.014, moita: [-9, -9, -2], broto: [8, 7, 1], meio: rgb('#53864f'), ralo: 0.6 })
export const noite = formaDoCampo(CARTAO, 'grama-de-laminas-noite', 'À noite', capim(DE_NOITE), { tom: [2, 5, -4], luz: 0.014, moita: [-5, -9, -6], broto: [4, 8, 6], meio: rgb('#35696b'), ralo: 0.6 })
export const curta = formaDoCampo(CARTAO, 'grama-de-laminas-curta', 'Curta', capim(CURTA), { tom: [9, 0, -12], luz: 0.012, moita: [-11, -9, -2], broto: [7, 6, 1], meio: rgb('#7fc067'), ralo: 0.6 })
export const alta = formaDoCampo(CARTAO, 'grama-de-laminas-alta', 'Alta', capim(ALTA), { tom: [10, 1, -11], luz: 0.014, moita: [-12, -11, -3], broto: [9, 7, 0], meio: rgb('#74b25f'), ralo: 0.55 })
