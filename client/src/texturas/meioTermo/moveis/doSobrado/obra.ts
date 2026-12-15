/**
 * A OBRA do sobrado de telhado de ardósia (`../sobradoDeArdosia.ts`): as medidas da casa, as cores e a prancheta em que
 * as partes dela são montadas (`ardosia.ts`, `cumeeira.ts`, `noTelhado.ts`, `fachada.ts`). Não é um objeto.
 */
import { hash, type Rgb } from '../../../ruido'
import { luzDeTraves, tonsDe, type EscalaDeTons } from '../canhaoColossal'
import type { ContextoDoMovel } from '../contexto'
import { materialDaPeca } from '../contexto'
import { dentroDe, poligono, type Forma, type Ponto } from '../formas'
import type { Cena, MaterialDaPeca, OpcoesDaPeca, Peca } from '../motor'
import { corNoMaterial, pintarPedra, pisoDaCor, tomNoMaterial, type TomDaPedra } from '../pedraDeMuralha'

// ---------- as medidas, em casas ----------

export const LARGURA = 5
export const ALTURA = 4
/** Quanto da altura é fachada; o resto é telhado, menos a folga em que passam o gradil, os remates e a chaminé. */
const PARTE_DA_FACHADA = 1.2 / ALTURA
const ACIMA_DA_CUMEEIRA = 0.4
/** Quanto a cumeeira recua de cada quina: a água da direita é um pouco mais em pé. */
const RECUO_DA_CUMEEIRA: Ponto = [1.06, 0.93]
/** A quina de trás das águas dos lados, do beiral (0) à cumeeira (1). */
const OMBRO = 0.79
/** Quanto a cumeeira cedeu no meio, com o peso e com os anos. */
const CEDEU = 0.034

// ---------- as cores (na ardósia e na lã azul) ----------

/** As três águas. Só a beira acesa passa de #4f5b81 por muito: é um telhado de noite. */
const AGUA_DA_ESQUERDA: TomDaPedra = { meio: [0x4d, 0x59, 0x80], claro: [0x68, 0x76, 0x9d], escuro: [0x3c, 0x45, 0x6a] }
const AGUA_DA_FRENTE: TomDaPedra = { meio: [0x3f, 0x48, 0x6f], claro: [0x57, 0x65, 0x8e], escuro: [0x37, 0x3c, 0x5d] }
const AGUA_DA_DIREITA: TomDaPedra = { meio: [0x39, 0x40, 0x62], claro: [0x47, 0x51, 0x78], escuro: [0x37, 0x3c, 0x5c] }
/** O chumbo das capas, dos capuzes, da calha e dos rufos. */
const CHUMBO: TomDaPedra = { meio: [0x5d, 0x66, 0x86], claro: [0x96, 0x9f, 0xba], escuro: [0x3f, 0x44, 0x62] }
const PAREDE: TomDaPedra = { meio: [0x46, 0x48, 0x60], claro: [0x5b, 0x60, 0x7e], escuro: [0x3c, 0x3d, 0x52] }
/** A cantaria: a cornija, a moldura das janelas, os cunhais. */
const CANTARIA: TomDaPedra = { meio: [0x62, 0x66, 0x80], claro: [0x8d, 0x93, 0xab], escuro: [0x46, 0x48, 0x60] }
const PE: TomDaPedra = { meio: [0x44, 0x45, 0x5a], claro: [0x59, 0x5c, 0x74], escuro: [0x3b, 0x3c, 0x4f] }
const ESCURO: Rgb = [0x38, 0x3b, 0x55]
/** O barro da chaminé, quase ameixa de tanta fuligem. */
export const TIJOLO: TomDaPedra = { meio: [0x50, 0x41, 0x52], claro: [0x6e, 0x58, 0x63], escuro: [0x43, 0x3a, 0x4c] }
/** O vidro que só devolve o céu: o da mansarda e o da água do balde. */
export const VIDRO_AZULADO: TomDaPedra = { meio: [0x4b, 0x5e, 0x88], claro: [0x93, 0xa6, 0xc6], escuro: [0x38, 0x3f, 0x63] }
/** A madeira velha: a ripa do telhado, as tábuas pregadas, as aduelas do balde. */
export const MADEIRA: Rgb = [0x60, 0x55, 0x60]
/** O escuro de dentro (o sótão, o quarto, a torreta): um nada mais quente que a ardósia, sem virar tijolo. */
export const SOTAO: TomDaPedra = { meio: [0x46, 0x3f, 0x55], claro: [0x55, 0x4b, 0x5f], escuro: [0x3f, 0x39, 0x50] }

interface TonsDoSobrado {
  readonly esquerda: TomDaPedra
  readonly frente: TomDaPedra
  readonly direita: TomDaPedra
  readonly chumbo: TomDaPedra
  readonly parede: TomDaPedra
  readonly cantaria: TomDaPedra
  readonly pe: TomDaPedra
  readonly escuro: Rgb
  readonly ferro: EscalaDeTons
}

// ---------- a obra ----------

type Pintar = (x: number, y: number, s: Float32Array, p: Peca) => void

/** O sobrado sendo montado: onde ele fica (px), a régua das grossuras e os tons. */
export interface Obra {
  readonly c: ContextoDoMovel
  readonly cena: Cena
  /** Px por casa das grossuras: a casa maior tem beiral, janela e mansarda maiores. */
  readonly g: number
  /** Px por casa das ardósias, que crescem menos que a casa. */
  readonly gl: number
  /** As quinas do beiral. */
  readonly x0: number
  readonly x1: number
  /** As alturas: a cumeeira, a quina de trás das águas dos lados, o beiral da frente e o chão. */
  readonly cume: number
  readonly ombro: number
  readonly beiral: number
  readonly pe: number
  /** As pontas da cumeeira. */
  readonly ca: number
  readonly cb: number
  /** Quanto a cumeeira cedeu em `x` (px para baixo). */
  readonly cedeu: (x: number) => number
  /** O contorno do telhado inteiro: o que faz sombra nele não faz sombra no ar. */
  readonly aguas: Forma
  /** O sorteio deste tamanho: 0 na casa de 5 x 4. */
  readonly sal: number
  readonly tons: TonsDoSobrado
  /** Um ponto do telhado: `u` em casas a partir do meio (numa casa de 5), `v` de 0 (a cumeeira) a 1 (o beiral). */
  readonly noTelhado: (u: number, v: number) => Ponto
  readonly por: (forma: Forma, pintar: Pintar, opcoes?: OpcoesDaPeca) => void
}

const TELA: MaterialDaPeca = { classe: 'liso', rgb: ESCURO }
/** O sorteio muda a cada quarto de casa (em px do protótipo). */
const QUARTO_DE_CASA = 14
const SORTEIO_DE_PARTIDA = (LARGURA + 3 * ALTURA) * 4

export function novaObra(c: ContextoDoMovel, cena: Cena): Obra {
  const pedra = materialDaPeca('ardosia').rgb
  const la = materialDaPeca('azul').rgb
  const { telhado, parede } = c.m
  const tons: TonsDoSobrado = {
    esquerda: tomNoMaterial(AGUA_DA_ESQUERDA, telhado, pedra),
    frente: tomNoMaterial(AGUA_DA_FRENTE, telhado, pedra),
    direita: tomNoMaterial(AGUA_DA_DIREITA, telhado, pedra),
    chumbo: tomNoMaterial(CHUMBO, telhado, pedra),
    parede: tomNoMaterial(PAREDE, parede, la),
    cantaria: tomNoMaterial(CANTARIA, parede, la),
    pe: tomNoMaterial(PE, parede, la),
    escuro: pisoDaCor(corNoMaterial(ESCURO, telhado, pedra)),
    ferro: tonsDe(materialDaPeca('ferro').rgb),
  }
  cena.corDoPiso = tons.escuro
  const cresce = Math.min(c.w / (LARGURA * c.g), c.h / (ALTURA * c.g))
  const g = c.g * cresce
  const [x0, x1] = [-c.hw + 0.04 * g, c.hw - 0.04 * g]
  const [ca, cb] = [x0 + RECUO_DA_CUMEEIRA[0] * g, x1 - RECUO_DA_CUMEEIRA[1] * g]
  const cume = -c.hh + ACIMA_DA_CUMEEIRA * g
  const beiral = c.hh - c.h * PARTE_DA_FACHADA
  const ombro = beiral + (cume - beiral) * OMBRO
  const cedeu = (x: number): number => {
    const t = (x - ca) / (cb - ca)
    return t <= 0 || t >= 1 ? 0 : CEDEU * g * Math.sin(Math.PI * t ** 0.8)
  }
  const daCumeeira = [0.2, 0.4, 0.6, 0.8].map((t): Ponto => [ca + (cb - ca) * t, cume + cedeu(ca + (cb - ca) * t)])
  return {
    c, cena, g, x0, x1, ca, cb, cume, ombro, beiral, tons, cedeu,
    gl: c.g * Math.sqrt(cresce),
    pe: c.hh - 0.02 * g,
    aguas: poligono([[x0, beiral], [x0, ombro], [ca, cume], ...daCumeeira, [cb, cume], [x1, ombro], [x1, beiral]]),
    sal: Math.round(c.w / QUARTO_DE_CASA) + 3 * Math.round(c.h / QUARTO_DE_CASA) - SORTEIO_DE_PARTIDA,
    noTelhado: (u, v) => [(u * c.w) / LARGURA, cume + (beiral - cume) * v],
    por(forma, pintar, opcoes = {}) {
      cena.partes.push(c.peca(forma, TELA, { tabua: 0, bisel: 0, contorno: 0.24, semente: 700 + cena.partes.length, ...opcoes, textura: (_u, _v, x, y, p, s) => pintar(x, y, s, p) }))
    },
  }
}

// ---------- o que as partes têm em comum ----------

/** A luz de través do que é redondo e está em pé: o capuz, o cano, o pote da chaminé (da esquerda para a direita). */
export const LUZ_EM_PE = luzDeTraves([[-1, 0.2], [-0.8, 0.46], [-0.5, 0.82], [-0.26, 0.66], [0.06, 0.36], [0.45, 0.13], [0.78, 0.04], [0.94, 0.14], [1, 0.06]])

/** Uma sombra na ardósia, macia na ponta, só até onde há telhado. */
export function sombraNoTelhado(o: Obra, forma: Forma, alfa = 0.62): void {
  o.por(dentroDe(forma, o.aguas), (_x, _y, s) => pintarPedra(s, o.tons.direita, -1), { contorno: 0, suave: 0.04 * o.g, alfa })
}

const PONTAS_DA_PEDRADA = 10

/**
 * O buraco de uma pedrada no vidro: uma estrela de pontas retas e desiguais, de raio `r`, em volta de (0, 0). Devolve
 * quanto falta para a beira, em px (negativo = dentro do buraco).
 */
export function daPedrada(dx: number, dy: number, r: number, sal: number): number {
  const passo = (Math.PI * 2) / PONTAS_DA_PEDRADA
  const volta = Math.atan2(dy, dx) / passo + PONTAS_DA_PEDRADA
  const i = Math.floor(volta)
  const t = (volta - i) * passo
  const raio = (n: number): number => r * ((n & 1) === 1 ? 0.58 : 1) * (0.5 + 0.85 * hash(n % PONTAS_DA_PEDRADA, sal, 799))
  const a = raio(i)
  const b = raio(i + 1)
  // A reta que liga duas pontas vizinhas, em coordenadas polares.
  return Math.sqrt(dx * dx + dy * dy) - (a * b * Math.sin(passo)) / (a * Math.sin(t) + b * Math.sin(passo - t))
}
