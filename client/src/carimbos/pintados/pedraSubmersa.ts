/**
 * PEDRA DEBAIXO DA ÁGUA (22/12/2026): só o vulto da pedra visto através da água, com as mesmas silhuetas da pedra de
 * margem. Como lê a 25% de zoom: uma mancha azul mais escura que a água, de beira mole. Avisa que ali é raso e dá fundo
 * ao rio, ao lago e ao mar. Só serve em cima da água.
 *
 * TEM LADO CERTO: sem giro, a margem fica no alto do quadro, e o vulto apaga à medida que se afasta dela. O giro e o
 * desenho são independentes.
 */
import { passoSuave, rgb, type Rgb } from '../../texturas/ruido'
import type { Forma, Ponto } from '../../texturas/meioTermo/moveis/formas'
import { ruido, type Cena, type Textura } from '../../texturas/meioTermo/moveis/motor'
import { LUZ_X, LUZ_Y, sorteioDaPeca } from './_folha'
import { comFolga, formaDaPedra, MACIO, noGiro, pedraMaisPerto, relevoDaPedra, rochaEscrita, vaosEntre, type PedraEscrita, type PontoDoRelevo } from './_pedrasDeBeira'
import type { Rocha } from './_rocha'
import { carimboPintado, type ContextoDoCarimbo } from './pintura'

const CASAS = 1.2

interface Grupo {
  readonly pedras: readonly PedraEscrita[]
  /** As pedras se juntam num corpo só, de beira em ondas e em dois degraus. */
  readonly pe?: true
}

const GRUPOS: readonly Grupo[] = [
  // Pedra avulsa.
  { pedras: [[0, 0, 23, 17, -8, 8, 'seixo']] },
  // Trio de seixos.
  { pedras: [[-10, -8, 4.4, 3.8, 0, 2.6, 'seixo'], [6, 0, 4, 3.6, 20, 2.4, 'seixo'], [-5, 9, 3.2, 3, -10, 2, 'seixo']] },
  // Três bolotas que se afastam da margem.
  { pedras: [[-9, -16, 15, 11.5, 6, 6.4, 'seixo'], [9, 5, 11, 9, -14, 5, 'seixo'], [-5, 22, 7.4, 6.4, 10, 3.6, 'seixo']] },
  // Pé de pedra comprido, com a beira em ondas.
  { pedras: [[-16, -6, 12, 13, 0, 6, 'seixo'], [0, -3, 14, 17, 0, 6, 'seixo'], [16, -7, 12, 12, 0, 6, 'seixo']], pe: true },
  // Pedra avulsa, de facetas.
  { pedras: [[0, 0, 24, 16, 14, 8, 'quina']] },
  // Trio de seixos em fila.
  { pedras: [[-14, -6, 3.4, 3, 0, 2.2, 'seixo'], [0, -1, 4.6, 4, 14, 2.8, 'seixo'], [12, 6, 3.6, 3.2, -8, 2.2, 'seixo']] },
  // Três bolotas espalhadas.
  { pedras: [[10, -16, 13, 10.5, -10, 5.6, 'seixo'], [-14, -1, 12, 9.4, 12, 5.2, 'seixo'], [9, 16, 8.4, 7, 0, 4, 'seixo']] },
  // Pé de pedra comprido, mais fundo de um lado.
  { pedras: [[-16, -1, 11, 17, 0, 5, 'seixo'], [0, -7, 14, 14, 0, 6, 'seixo'], [16, -10, 12, 11, 0, 5, 'seixo']], pe: true },
]

const VULTO: Rgb = rgb('#2f5a66')
const VULTO_FUNDO: Rgb = rgb('#1f4650')
const HALO: Rgb = rgb('#a9cdd2')
/** A força do vulto encostado na margem e longe dela. */
const FORCA_PERTO = 0.46
const FORCA_LONGE = 0.26
const FORCA_DO_HALO = 0.28

function montar(c: ContextoDoCarimbo, cena: Cena): void {
  const grupo = GRUPOS[c.semente % GRUPOS.length]
  const rochas = grupo.pedras.map((p, k) => rochaEscrita(p, c.giro, sorteioDaPeca(c.semente, 7800 + k * 13)))
  const formas = rochas.map((r, k) => formaDaPedra(r, grupo.pedras[k][6]))
  const corpo = vaosEntre(formas, grupo.pe ? 4.5 : 0.6, 0)
  const agua = noGiro(c.giro, 0, 1)
  const textura = grupo.pe ? texturaDoPe(corpo, agua) : texturaDoVulto(rochas, formas, grupo.pedras, agua)
  cena.partes.push(c.peca(comFolga(corpo, 4), { classe: 'liso', rgb: VULTO }, { bisel: 0, contorno: 0, semente: 20, textura }))
}

/** A água entorta o que está embaixo dela: a silhueta ondula de leve. */
function torto(x: number, y: number, su: number, sv: number): Ponto {
  return [x + ruido(x * 0.09 + su, y * 0.16 + sv) * 3, y + ruido(x * 0.12 + sv, y * 0.12 + su) * 3]
}

/** Quanto do vulto aparece no ponto: some à medida que a margem fica longe. */
function forcaEm(x: number, y: number, agua: Ponto): number {
  return FORCA_PERTO + (FORCA_LONGE - FORCA_PERTO) * passoSuave(-24, 26, x * agua[0] + y * agua[1])
}

/** Põe em `s` o vulto (`t` de 0 a 1 = do claro ao fundo) com o fio claro por cima. */
function porCor(s: Float32Array, vulto: number, t: number, halo: number): void {
  const alfa = Math.min(1, vulto + halo)
  const claro = alfa > 0 ? halo / alfa : 0
  for (let q = 0; q < 3; q += 1) {
    const cor = VULTO[q] + (VULTO_FUNDO[q] - VULTO[q]) * t
    s[q] = cor + (HALO[q] - cor) * claro
  }
  s[5] = alfa
}

/** O fio claro na beira: em volta inteira e parelho ele virava bolha de sabão, então vem aos pedaços e do lado da luz. */
function fioNaBeira(d: number, x: number, y: number, semente: number, paraALuz: number): number {
  const quebra = 0.55 + ruido(x * 0.2 + semente, y * 0.2) * 1.3
  return quebra > 0 ? Math.exp(-(((d - 1.2) / 0.8) ** 2)) * FORCA_DO_HALO * quebra * passoSuave(-0.35, 0.6, paraALuz) : 0
}

function texturaDoVulto(rochas: readonly Rocha[], formas: readonly Forma[], pedras: readonly PedraEscrita[], agua: Ponto): Textura {
  const relevos = rochas.map((r) => relevoDaPedra(r, MACIO.seixo))
  const ponto: PontoDoRelevo = { alto: 0, tom: 0, quina: 0, claro: 0 }
  const perto: [number, number] = [0, 0]
  return (_u, _v, x, y, p, s) => {
    const [px, py] = torto(x, y, p.su, p.sv)
    pedraMaisPerto(formas, px, py, perto)
    const [d, qual] = perto
    const r = rochas[qual]
    const dx = px - r.x
    const dy = py - r.y
    relevos[qual](dx, dy, ponto)
    const t = Math.min(1, Math.max(0, 0.6 - ponto.tom * 0.42))
    const forca = forcaEm(x, y, agua)
    const grande = pedras[qual][2] > 9
    const halo = grande ? fioNaBeira(d, x, y, p.sv, (dx * LUZ_X + dy * LUZ_Y) / (Math.hypot(dx, dy) + 1e-6)) * (forca / FORCA_PERTO) : 0
    porCor(s, (1 - passoSuave(-2.2, 1.3, d)) * forca * (0.76 + 0.44 * t), t, halo)
  }
}

/** O pé de pedra: um corpo só, com a beira em ondas. O degrau de cima encosta na margem; o de baixo é mais apagado. */
function texturaDoPe(corpo: Forma, agua: Ponto): Textura {
  return (_u, _v, x, y, p, s) => {
    const [px, py] = torto(x, y, p.su, p.sv)
    const ao = px * -agua[1] + py * agua[0]
    const fora = px * agua[0] + py * agua[1]
    // Ondas de tamanhos diferentes: as iguais, de seno, faziam da beira um pente.
    const ondas = ruido(ao * 0.11 + p.su, 7) * 7 + ruido(ao * 0.24 + p.sv, 9) * 1.5
    const d = corpo.d(px, py) + ondas
    const degrau = Math.max(d + 4, fora + 6 + ondas + ruido(ao * 0.09 + p.sv, 3) * 8)
    const alto = 1 - passoSuave(-0.9, 0.9, degrau)
    const forca = forcaEm(x, y, agua)
    // A sombra curta que o degrau de cima deixa no de baixo.
    const sombra = Math.exp(-Math.max(0, degrau) / 1.8) * 0.3 * (1 - alto)
    porCor(s, (1 - passoSuave(-2.2, 1.3, d)) * forca * (0.66 + 0.34 * alto + sombra), 0.45 + 0.4 * (1 - alto), fioNaBeira(d, x, y, p.sv, 0.05) * (forca / FORCA_PERTO))
  }
}

export const carimbo = carimboPintado({ id: 'pedra-submersa', nome: 'Pedra debaixo da água', casas: CASAS, altura: 0, sombra: 'nenhuma', montar })

export const paleta: readonly Rgb[] = [VULTO, VULTO_FUNDO, HALO]
