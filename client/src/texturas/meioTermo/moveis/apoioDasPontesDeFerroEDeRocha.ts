/**
 * APOIO DAS PONTES DE FERRO E DE ROCHA (22/12/2026, família "Pontes de ferro e de rocha" do item 16 do goal): o que a
 * ponte de ferro em módulos e a plataforma de ferro dividem (os tons do ferro, a ferrugem raspada, a tela por onde se vê o
 * fundo, o cravo em losango e o rebite) e a escada de tons da pedra, para a ponte de rochas.
 *
 * O ferro daqui é CHAPA DE USO, e não metal polido: cor chapada, grão quase nada, um fio claro na dobra e a ferrugem em
 * poucas manchas de beira firme, nas quinas. O brilho do motor fica baixo (`BRILHO`), senão a chapa vira plástico.
 *
 * Cravo, rebite, fio e tela são pintados DENTRO da textura da peça, e não como peças soltas: uma ponte de quatro casas tem
 * trinta cravos e mil furos. A luz deles é a da tela, com o quarto de volta do objeto desfeito (`luzNaCoisa`).
 */
import { limitar01, passoSuave, rgb, type Rgb } from '../../ruido'
import { GRANITO, type EscadaDaPedra } from '../../../carimbos/pintados/_pedrasSoltas'
import type { Ponto } from './formas'
import { ruido, type MaterialDaPeca } from './motor'
import { tingir, traco } from './apoioDosLivrosEPapeis'

/** O brilho do metal destas peças, na régua do motor. */
export const BRILHO = 0.1

// ---------- os tons do ferro ----------

export interface TonsDoFerro {
  /** O que está embaixo e na sombra. */
  readonly fundo: Rgb
  /** A viga e o fio da malha. */
  readonly meio: Rgb
  /** A chapa da moldura. */
  readonly chapa: Rgb
  /** O fio claro da dobra e as argolas. */
  readonly luz: Rgb
}

/** Mais claro que isto o ferro vira papel. */
const TETO_DO_FERRO = 205

export function tonsDoFerro({ rgb: cor }: MaterialDaPeca): TonsDoFerro {
  const media = (cor[0] + cor[1] + cor[2]) / 3
  const tom = (k: number, desbota: number): Rgb => {
    const canal = (v: number): number => Math.min(TETO_DO_FERRO, (v + (media - v) * desbota) * k)
    return [canal(cor[0]), canal(cor[1]), canal(cor[2])]
  }
  return { fundo: tom(0.69, 0), meio: tom(1, 0), chapa: tom(1.26, 0.3), luz: tom(1.74, 0.5) }
}

/** O escuro que se vê pelos furos: quase neutro e nunca preto. */
export const ESCURO_DO_VAO: Rgb = [0x24, 0x29, 0x2c]
/** O piso de luz das peças de ferro: cinza-frio, para a sombra do ferro não virar chocolate. */
export const PISO_DO_FERRO: Rgb = [0x3f, 0x43, 0x46]

// ---------- a ferrugem ----------

const FERRUGEM: Rgb = rgb('#8c5234')
const FERRUGEM_FUNDA: Rgb = rgb('#66412f')
const FERRUGEM_CLARA: Rgb = rgb('#976040')
/** A beira da mancha, na régua do ruído: estreita, para a ferrugem ter contorno de tinta que saltou. */
const BEIRA_DA_FERRUGEM = 0.03
const ASPEREZA_DA_BEIRA = 0.16
/** Até onde, na mesma régua, a chapa em volta fica manchada, e quanto. */
const LONGE_DA_FERRUGEM = 0.14
const MANCHA_EM_VOLTA = 0.26
/** Quanto a mancha miúda pesa ao lado da larga. O ruído do motor vai de -0,5 a 0,5: ela soma no máximo metade disto. */
const MANCHA_MIUDA = 0.42

/** De 0 (chapa limpa) a 1 (ferrugem), em manchas largas. `limiar` mais baixo = mais ferrugem (de 0,5 a -0,3). */
export function ferrugemEm(u: number, v: number, sem: number, limiar: number): number {
  const comeca = limiar - LONGE_DA_FERRUGEM
  const primeira = ruido(u * 0.06 + sem * 3.1, v * 0.06 + sem * 1.7)
  // Na maior parte da chapa não há ferrugem: a conta acaba aqui, sem o segundo ruído.
  if (primeira + MANCHA_MIUDA / 2 < comeca) return 0
  const larga = primeira + MANCHA_MIUDA * ruido(u * 0.2 + sem, v * 0.2 + sem * 2.3)
  if (larga < comeca) return 0
  const cheia = passoSuave(limiar - BEIRA_DA_FERRUGEM, limiar + BEIRA_DA_FERRUGEM, larga + ASPEREZA_DA_BEIRA * ruido(u * 0.62, v * 0.62 + sem))
  // Em volta dela a chapa já está manchada: sem isso a ferrugem lia como adesivo.
  return Math.max(cheia, MANCHA_EM_VOLTA * passoSuave(comeca, limiar, larga))
}

/** Pinta a ferrugem na força `k`: três tons em mancha, sem o brilho da chapa. */
export function enferrujar(s: Float32Array, u: number, v: number, k: number, sem: number): void {
  if (k <= 0) return
  const n = ruido(u * 0.26 + sem * 5.3, v * 0.26) * 1.7
  const para = n > 0 ? FERRUGEM_CLARA : FERRUGEM_FUNDA
  const q = Math.min(1, Math.abs(n))
  const forca = k * 0.86
  for (let i = 0; i < 3; i += 1) s[i] += (FERRUGEM[i] + (para[i] - FERRUGEM[i]) * q - s[i]) * forca
  s[3] = s[3] * (1 - 0.4 * k) - 0.05 * k
}

// ---------- o que se pinta na chapa ----------

/** O grão da chapa: uma mancha larga e fraca e um nada de aspereza. */
export function grao(s: Float32Array, u: number, v: number, sem: number): void {
  s[3] += ruido(u * 0.045 + sem * 7.1, v * 0.045 + sem) * 0.11 + ruido(u * 0.55 + sem, v * 0.55) * 0.045
}

/** Um fio de luz (ou de sombra) a `d` px do eixo dele. */
export function fio(s: Float32Array, d: number, meia: number, cor: Rgb, k: number, escala: number): void {
  tingir(s, cor, k * traco(d, meia, escala))
}

/** Quanto a sombra do cravo e do rebite anda na chapa, em px, e a força dela. */
const PASSO_DA_SOMBRA_MIUDA = 2.1
const SOMBRA_MIUDA = 0.4

/**
 * O CRAVO EM LOSANGO: quatro faces, uma para cada lado da luz. É a marca da ponte: de longe, uma fileira de pontos claros
 * na moldura; de perto, uma pirâmide baixa. (dx, dy) = do meio dele; `r` = meia diagonal, em px.
 */
export function cravoEmLosango(s: Float32Array, dx: number, dy: number, r: number, [lx, ly]: Ponto, escala: number): void {
  const d = (Math.abs(dx) + Math.abs(dy) - r) * Math.SQRT1_2
  if (d > PASSO_DA_SOMBRA_MIUDA * 1.6) return
  const cheio = limitar01(0.5 - d * escala)
  if (cheio < 1) {
    const naSombra = (Math.abs(dx + lx * PASSO_DA_SOMBRA_MIUDA * 1.3) + Math.abs(dy + ly * PASSO_DA_SOMBRA_MIUDA * 1.3) - r) * Math.SQRT1_2
    s[3] -= SOMBRA_MIUDA * limitar01(0.5 - naSombra * 0.8) * (1 - cheio)
  }
  if (cheio <= 0) return
  // A face em que o ponto está, com a aresta entre duas faces na beira de um pixel.
  const px = Math.max(-1, Math.min(1, dx * escala * 2))
  const py = Math.max(-1, Math.min(1, dy * escala * 2))
  s[3] += cheio * (0.17 + 0.36 * (px * lx + py * ly))
}

/** O REBITE: a calota baixa, clara do lado da luz, com a sombra curta do outro. `r` = raio, em px. */
export function rebite(s: Float32Array, dx: number, dy: number, r: number, [lx, ly]: Ponto, escala: number): void {
  const d = Math.sqrt(dx * dx + dy * dy)
  if (d > r + PASSO_DA_SOMBRA_MIUDA * 1.4) return
  const cheio = limitar01(0.5 + (r - d) * escala)
  if (cheio < 1) {
    const [ax, ay] = [dx + lx * PASSO_DA_SOMBRA_MIUDA, dy + ly * PASSO_DA_SOMBRA_MIUDA]
    const naSombra = Math.sqrt(ax * ax + ay * ay) - r
    s[3] -= SOMBRA_MIUDA * limitar01(0.5 - naSombra * 0.8) * (1 - cheio)
  }
  if (cheio > 0) s[3] += cheio * (0.1 + (0.36 * (dx * lx + dy * ly)) / r)
}

// ---------- a tela ----------

export interface Tela {
  /** A distância entre dois fios, em px, nos dois rumos. */
  readonly passoA: number
  readonly passoB: number
  /** Meia grossura do fio, em px. */
  readonly meia: number
  /** 0 = malha chata; 1 = fio trançado, que passa por cima de um e por baixo do outro. */
  readonly trama: number
  readonly fio: Rgb
  /** O quanto o furo escurece o que está embaixo (0 a 1). */
  readonly vao: number
}

/** Quanto o fio redondo clareia de um lado e escurece do outro, e quanto a trama o faz subir e descer. */
const FIO_REDONDO = 0.3
const SOBE_E_DESCE = 0.17

/**
 * A tela no ponto (a, b), medido nos dois rumos dela: a cor e a cobertura do fio, e o furo que só escurece um pouco o
 * fundo. (luzA, luzB) = a luz nos mesmos rumos. `doFio` e `doFuro` (0 a 1) = quanto sobra de cada um ali: a tela comida de
 * ferrugem.
 */
export function pintarTela(t: Tela, a: number, b: number, luzA: number, luzB: number, escala: number, s: Float32Array, doFio = 1, doFuro = 1): void {
  const fa = a / t.passoA
  const fb = b / t.passoB
  const ia = Math.floor(fa)
  const ib = Math.floor(fb)
  const qa = fa - ia - 0.5
  const qb = fb - ib - 0.5
  const da = qa * t.passoA
  const db = qb * t.passoB
  const ca = traco(da, t.meia, escala) * doFio
  const cb = traco(db, t.meia, escala) * doFio
  const porCima = ((ia + ib) & 1) === 0
  const sinal = porCima ? 1 : -1
  const la = (FIO_REDONDO * da * luzA) / t.meia + t.trama * SOBE_E_DESCE * sinal * (1 - 4 * qb * qb)
  const lb = (FIO_REDONDO * db * luzB) / t.meia - t.trama * SOBE_E_DESCE * sinal * (1 - 4 * qa * qa)
  const deCima = porCima ? ca : cb
  const deBaixo = (1 - deCima) * (porCima ? cb : ca)
  const cobre = deCima + deBaixo
  const furo = (1 - cobre) * t.vao * doFuro
  const alfa = cobre + furo
  s[5] = alfa
  if (alfa <= 0) return
  const kf = cobre / alfa
  const kv = furo / alfa
  for (let i = 0; i < 3; i += 1) s[i] = t.fio[i] * kf + ESCURO_DO_VAO[i] * kv
  s[3] += (deCima * (porCima ? la : lb) + deBaixo * (porCima ? lb : la)) / alfa
}

/** A MALHA de losangos (a chapa expandida), deitada: a largura e a altura do losango, em px. */
export interface Malha {
  readonly larga: number
  readonly alta: number
  readonly meia: number
  readonly fio: Rgb
  readonly vao: number
}

/** O pintor da malha: os dois rumos de fio cruzam em losango, e é a mesma conta da tela. */
export function malhaDeLosangos({ larga, alta, meia, fio: cor, vao }: Malha, [lx, ly]: Ponto): (x: number, y: number, escala: number, s: Float32Array) => void {
  // A distância entre dois fios vizinhos do mesmo rumo.
  const passo = 1 / Math.hypot(1 / larga, 1 / alta)
  const [nx, ny] = [passo / larga, passo / alta]
  const tela: Tela = { passoA: passo, passoB: passo, meia, trama: 0.1, fio: cor, vao }
  const [luzA, luzB] = [lx * nx + ly * ny, lx * nx - ly * ny]
  return (x, y, escala, s) => pintarTela(tela, x * nx + y * ny, x * nx - y * ny, luzA, luzB, escala, s)
}

// ---------- a pedra ----------

/** A luz média do granito dos móveis: nele, a pedra daqui sai igual à do rochedo (a conta da boca de caverna). */
const LUZ_DO_GRANITO = 122
/** Quanto a cor da pedra desbota em cada degrau claro: o arenito, só clareado, saía cor de laranja. */
const DESBOTA = 0.11

/** Os cinco tons da rocha, na cor do material escolhido. */
export function escadaDaRocha({ rgb: cor }: MaterialDaPeca): EscadaDaPedra {
  const media = (cor[0] + cor[1] + cor[2]) / 3
  const funda = Math.min(1, media / LUZ_DO_GRANITO) ** 0.6
  const tom = (i: number): Rgb => {
    const alvo = ((GRANITO[i][0] + GRANITO[i][1] + GRANITO[i][2]) / 3) * funda
    const canal = (v: number): number => {
      const cheio = (v / media) * alvo
      return cheio + (alvo - cheio) * DESBOTA * i
    }
    return [canal(cor[0]), canal(cor[1]), canal(cor[2])]
  }
  return [tom(0), tom(1), tom(2), tom(3), tom(4)]
}
