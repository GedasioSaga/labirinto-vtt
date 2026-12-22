/**
 * As VERSÕES do RASGO DE LUZ (22/12/2026, item 16 do goal): o quase fechado, o risco reto com o clarão no meio, e as três
 * formas em violeta e em âmbar. A de partida (aberto, em verde-água) é o `montarRasgoDeLuz` de `../rasgoDeLuz.ts`.
 *
 * Três FORMAS, três momentos da mesma passagem: aberta, fechando e abrindo. A QUASE FECHADA não é só a aberta mais fina: o
 * corte já se juntou em dois lugares, e a luz sobra em três gomos desiguais ligados por um fio. O RISCO RETO é o instante
 * do começo: um fio a prumo com o clarão redondo no meio, de onde a luz foge para os lados. Raio curto e grosso em volta do
 * clarão lia como engrenagem; por isso os raios são finos, poucos e de tamanhos bem diferentes. A cor é a do par: as duas
 * pontas da mesma viagem levam a mesma.
 */
import { elipse, type Ponto } from '../formas'
import { ruido, type Cena } from '../motor'
import type { ContextoDoMovel, MontarMovel } from '../contexto'
import { noTamanho } from '../apoioDosLivrosEPapeis'
import { passo } from '../fossoDeArena'
import { AMBAR, entre, fuso, porLuz, acesa, tomDaLuz, tracoDeLuz, VERDE_AGUA, VIOLETA, type TintaDaLuz } from '../apoioDosPortaisDeLuz'
import { aberto, centelha, chaoTingido, cicatriz, doEixo, folhaDeLuz, PEGADA_DO_RASGO, rachadura, type Eixo, type Fiapo } from '../rasgoDeLuz'
import type { VersoesDesenhadas } from '.'

// ---------- quase fechado ----------

const EIXO_FECHANDO: Eixo = { de: [5.8, -76], ate: [-5.6, 76.5], torto: -2.8 }
const FIAPOS_DO_FECHANDO: readonly Fiapo[] = [
  [0.3, -1, 19, 11, 0.95],
  [0.24, 1, 15, 13, 0.85],
  [0.63, 1, 17, 12, 0.9],
  [0.7, -1, 12, 14, 0.7],
]
/** Os três gomos de luz que sobraram: o meio, o meio comprimento (0 a 1) e a meia largura (px). */
const GOMOS: readonly (readonly [number, number, number])[] = [[0.29, 0.25, 6.6], [0.64, 0.14, 4.3], [0.85, 0.1, 2.3]]

function meiaDoFechando(t: number): number {
  let meia = 0.95 * Math.sin(Math.PI * t) ** 0.5
  for (const [em, longe, larga] of GOMOS) {
    const k = Math.abs(t - em) / longe
    if (k < 1) meia = Math.max(meia, larga * Math.cos((k * Math.PI) / 2) ** 1.3)
  }
  return meia
}

const quaseFechado = (tinta: TintaDaLuz, sem = 57): MontarMovel => (c, cena) => {
  noTamanho(c, cena, PEGADA_DO_RASGO, (alvo) => {
    if (c.variante === 1) {
      cicatriz(c, alvo, tinta, EIXO_FECHANDO, sem)
      return
    }
    chaoTingido(c, alvo, tinta, 64, 110, 0.42, sem)
    tracoDeLuz(c, alvo, doEixo(EIXO_FECHANDO, 0.18, 13), doEixo(EIXO_FECHANDO, 0.52, 11.4), 0.7, tinta, sem + 10, 0.85)
    tracoDeLuz(c, alvo, doEixo(EIXO_FECHANDO, 0.56, -11.6), doEixo(EIXO_FECHANDO, 0.86, -10), 0.7, tinta, sem + 14, 0.85)
    rachadura(c, alvo, [doEixo(EIXO_FECHANDO, 0.04, 0), [7.6, -79.6], [5.6, -83.4]], 0.85, tinta, sem + 20)
    rachadura(c, alvo, [doEixo(EIXO_FECHANDO, 0.96, 0), [-7.6, 79.8], [-6, 83.6]], 0.85, tinta, sem + 26)
    folhaDeLuz(c, alvo, { tinta, eixo: EIXO_FECHANDO, meia: meiaDoFechando, treme: 0.8, fiapos: FIAPOS_DO_FECHANDO, espessura: 3, bafo: 6.5, sem })
    centelha(c, alvo, doEixo(EIXO_FECHANDO, 0.5, 9.4), 1.7, tinta, sem + 34)
  })
}

// ---------- risco reto ----------

/** O clarão do meio: o núcleo branco, a beira colorida e até onde vai a luz dele (px). */
const NUCLEO = 9
const BEIRA_DO_CLARAO = 15
const HALO = 40
/** Os raios que fogem do clarão: o rumo (graus), o comprimento (px) e a meia largura. */
const RAIOS: readonly (readonly [number, number, number])[] = [[3, 36, 1.15], [184, 31, 1.1], [49, 21, 0.7], [133, 15, 0.6], [226, 19.5, 0.7], [317, 14.5, 0.6]]

function claraoRedondo(c: ContextoDoMovel, cena: Cena, tinta: TintaDaLuz, sem: number): void {
  RAIOS.forEach(([graus, longe, meia], i) => {
    const a = (graus * Math.PI) / 180
    const [co, si] = [Math.cos(a), Math.sin(a)]
    tracoDeLuz(c, cena, [co * -8, si * -8], [co * longe, si * longe], meia, tinta, sem + 2 + i * 2, 0.95)
  })
  const daBorda = entre(tinta.viva, tinta.clara, 0.3)
  // Do meio para fora: o núcleo quase branco, a beira que passa para a cor, e o halo que some sem linha.
  porLuz(c, cena, elipse(0, 0, HALO, HALO), daBorda, sem + 20, (_u, _v, x, y, _p, s) => {
    const r = Math.sqrt(x * x + y * y) * (1 + 0.09 * ruido(x * 0.12 + sem, y * 0.12))
    s[4] = 1
    if (r < BEIRA_DO_CLARAO) tomDaLuz(s, tinta, 1 - 0.46 * passo(NUCLEO * 0.72, BEIRA_DO_CLARAO, r))
    s[5] = Math.max(1 - passo(NUCLEO, BEIRA_DO_CLARAO + 0.5, r), 0.62 * (1 - passo(NUCLEO, HALO, r)) ** 1.8)
  })
}

const PONTA = 82

const riscoReto = (tinta: TintaDaLuz, sem = 83): MontarMovel => (c, cena) => {
  noTamanho(c, cena, PEGADA_DO_RASGO, (alvo) => {
    const eixo: Eixo = { de: [0, -PONTA], ate: [0, PONTA], torto: 0 }
    if (c.variante === 1) {
      cicatriz(c, alvo, tinta, eixo, sem)
      return
    }
    chaoTingido(c, alvo, tinta, 74, 110, 0.4, sem)
    // O fio, que engrossa ao chegar no clarão: um fuso comprido por fora e outro mais curto por dentro.
    const [alto, baixo]: [Ponto, Ponto] = [[0, -PONTA], [0, PONTA]]
    porLuz(c, alvo, fuso(alto, baixo, 5.6), tinta.viva, sem + 4, acesa(0.42), 3)
    porLuz(c, alvo, fuso(alto, baixo, 2.9), tinta.viva, sem + 5, acesa(0.95), 0.9)
    porLuz(c, alvo, fuso([0, -PONTA + 3], [0, PONTA - 3], 1.7), tinta.alva, sem + 6, acesa(1))
    tracoDeLuz(c, alvo, [-9, -62], [-9.6, -24], 0.65, tinta, sem + 10, 0.85)
    tracoDeLuz(c, alvo, [9.8, 22], [9, 64], 0.7, tinta, sem + 14, 0.85)
    claraoRedondo(c, alvo, tinta, sem + 20)
    centelha(c, alvo, [7, -38], 1.8, tinta, sem + 60)
    centelha(c, alvo, [-8, 46], 1.6, tinta, sem + 64)
  })
}

export const versoesDoRasgoDeLuz: VersoesDesenhadas = {
  quaseFechado: quaseFechado(VERDE_AGUA),
  riscoReto: riscoReto(VERDE_AGUA),
  abertoVioleta: aberto(VIOLETA),
  quaseFechadoVioleta: quaseFechado(VIOLETA),
  riscoRetoVioleta: riscoReto(VIOLETA),
  abertoAmbar: aberto(AMBAR),
  quaseFechadoAmbar: quaseFechado(AMBAR),
  riscoRetoAmbar: riscoReto(AMBAR),
}
