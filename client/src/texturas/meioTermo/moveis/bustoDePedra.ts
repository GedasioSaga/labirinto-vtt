/**
 * BUSTO DE PEDRA EM BASE REDONDA (22/12/2026, família "Estátuas vistas de cima" do item 16 do goal): a cabeça de mármore no pé
 * redondo de granito, para o canto da sala, o corredor e a biblioteca. Quatro desenhos: de cabelo curto (o desenho base), de
 * cabelo preso com véu, sem cabeça e caído ao lado da base. A estátua do catálogo encolhida virava quase só pedestal.
 *
 * COMO LÊ A 25% DE ZOOM: um disco cinza com uma meia-lua clara em cima e um ponto redondo no meio. A cabeça redonda entre os
 * dois ombros é o que diz "gente"; a sombra comprida diz que ele é alto.
 *
 * POR QUE É FEITO ASSIM: ele tem 0,6 casa, uns 38 px na tela. Por isso poucas mechas, grandes, e nada mais fino que 1,5 px do
 * motor. É desenhado três vezes maior e encolhido (`noTamanho`): as contas do relevo são as mesmas das estátuas grandes.
 */
import type { Rgb } from '../../ruido'
import type { Ponto } from './formas'
import { ruido, type Cena } from './motor'
import { materialDaPeca, type ContextoDoMovel, type MontarMovel } from './contexto'
import { luzNaCoisa, noTamanho } from './apoioDosLivrosEPapeis'
import { porPedraCaida, porPedrisco, racha, tonsDaRuina } from './apoioDaRuinaDePedra'
import type { Lugar } from './apoioDosCaixotes'
import { ESCURO_DA_PEDRA } from './apoioDasReferencias'
import {
  curvo,
  deCabelo,
  DO_OUTRO,
  dobras,
  escadaDaEstatua,
  esculpir,
  fiosDaMecha,
  FORA,
  ganhar,
  juntar,
  maiorDe,
  membro,
  noMeio,
  porEstatua,
  porPedestal,
  porSombraDaEstatua,
  roda,
  sombraDaFigura,
  vincos,
  volume,
  type Escada,
  type Talhar,
  type Talhe,
} from './apoioDasEstatuasDeCima'

/** Quantas vezes maior que o tamanho real ele é desenhado, e o lado do desenho (0,6 casa). */
const VEZES = 3
const LADO = 33.6 * VEZES
const ALTURA = 0.9
const RAIO_DA_BASE = 43

/** O mármore da casa: quente, com a sombra puxada para o cinza. */
const MARMORE: Escada = [[0x62, 0x5e, 0x56], [0x8c, 0x87, 0x7b], [0xb5, 0xb0, 0xa2], [0xdc, 0xd8, 0xcc], [0xea, 0xe6, 0xda]]
const LATAO: Rgb = [0xc2, 0xa0, 0x5c]

/** Os cinco tons da pedra do busto: os do mármore puxados pela cor do material, e as outras pedras pela escada da família. */
function escadaDoBusto(m: ContextoDoMovel['m'][string]): Escada {
  if (m.pedra !== undefined) return escadaDaEstatua(m, 1.1)
  const daTabela = materialDaPeca('marmore').rgb
  const tom = (n: 0 | 1 | 2 | 3 | 4): Rgb => {
    const [r, g, b] = MARMORE[n]
    return [Math.min(236, (r * m.rgb[0]) / daTabela[0]), Math.min(236, (g * m.rgb[1]) / daTabela[1]), Math.min(236, (b * m.rgb[2]) / daTabela[2])]
  }
  return [tom(0), tom(1), tom(2), tom(3), tom(4)]
}

const naMedida =
  (desenhar: (c: ContextoDoMovel, cena: Cena) => void): MontarMovel =>
  (c, cena) => {
    cena.corDoPiso = ESCURO_DA_PEDRA
    noTamanho(c, cena, [LADO, LADO], (nova) => desenhar(c, nova))
  }

// ---------- a base ----------

/** O pé redondo, com o friso e a plaquinha de latão na frente: um ponto quente, que ninguém confunde com a pedra. */
function porBase(c: ContextoDoMovel, cena: Cena, [cx, cy, r]: readonly [number, number, number], tapa: (x: number, y: number) => number, sem: number, placa = true): void {
  const { base } = c.m
  porPedestal(c, cena, {
    forma: roda(cx, cy, r),
    degraus: [8.5],
    alto: 6,
    m: base,
    escada: escadaDaEstatua(base, 0.84),
    sem,
    k: VEZES,
    riscos: [sombraDaFigura(tapa, 0.58)],
  })
  if (placa) cena.partes.push(c.peca(noMeio(cx, cy + r - 5.4, 9.5, 3.8, 1.2), { classe: 'metal', rgb: LATAO }, { tabua: 0, metal: 0.1, bisel: 1.6, contorno: 0.4, semente: 3, projeta: { dist: 1.6, forca: 0.35, suave: 1 } }))
}

// ---------- os ombros e a cabeça ----------

/** Os ombros em meia-lua: as pontas vêm um pouco para a frente e o peito é cortado redondo. */
const ombros = maiorDe([membro(curvo([[-29, 5, 8.6, 12], [-20, -4, 12, 17], [0, -7, 14, 20], [20, -4, 12, 17], [29, 5, 8.6, 12]]), 0.75), volume(0, 6, 20, 14, 13, 14, 2)])
/** A dobra do manto: cruza o peito do ombro esquerdo para o direito, com outra por baixo. */
const manto = dobras([
  [[-31, 0, 5, 3], [-18, 10, 6, 8], [0, 16, 6, 8], [18, 12, 5, 6], [29, 6, 4, 2]],
  [[-24, -9, 4.4, 1], [-13, 3, 4.6, 5], [0, 8, 4.4, 5], [12, 5, 4, 2]],
])
const pescoco = volume(0, 1, 13, 12.6, 28, 10, 2)
const cranio = volume(0, 0, 19, 22, 38, 23, 1.5)
const orelhas = maiorDe([volume(-19, 4, 4, 6, 38, 8, 1.5), volume(19, 4, 4, 6, 38, 8, 1.5)])
const nariz = maiorDe([membro([[0, 17, 3.8, 43], [0, 25, 4.6, 39]], 1), volume(0, 15, 11, 4.6, 41, 8, 1.4)])

/** O cabelo curto, penteado da nuca para a testa em poucas mechas largas. Em cachos, a cabeça lia como pedra roída. */
const mechas = (x: number, y: number): number => fiosDaMecha(Math.atan2(x, y + 38) * 1.7 + 0.16 * Math.sin(y * 0.16), 7, 2.2)

/** O rosto fica do lado da frente: dali para trás é cabelo. */
const eCabelo = (x: number, y: number): boolean => y < 13 - 0.02 * x * x + 1.4 * Math.sin(x * 0.7)

function porOmbros(x: number, y: number, p: Talhe): void {
  const o = ombros(x, y)
  ganhar(p, o + (o > -10 ? manto(x, y) : 0), 0)
}

const talharBusto: Talhar = (x, y, p) => {
  porOmbros(x, y, p)
  ganhar(p, pescoco(x, y), 0)
  ganhar(p, orelhas(x, y), 0.06)
  const cabelo = eCabelo(x, y)
  ganhar(p, cranio(x, y) + (cabelo ? 3 + mechas(x, y) : 0), cabelo ? 0 : 0.12, cabelo ? DO_OUTRO : -1)
  const n = nariz(x, y)
  if (!cabelo && n > p.z) p.z = juntar(p.z, n, 2)
}

/** O pescoço partido: um tampo claro e áspero, com a beira viva, bem menor que os ombros. */
const talharSemCabeca: Talhar = (x, y, p) => {
  porOmbros(x, y, p)
  ganhar(p, pescoco(x, y) - 3, -0.1)
  if (Math.hypot(x, y - 1) > 10.6 + 2 * ruido(x * 0.2, y * 0.2 + 4)) return
  p.z = 42 + 6 * ruido(x * 0.13, y * 0.13) + x * 0.35 + y * 0.2
  p.tom = 0.2
}

const QUINAS: readonly Ponto[] = [[-37, 4], [-24, -17], [24, -17], [37, 4], [20, 22], [-20, 22]]

function porBusto(c: ContextoDoMovel, cena: Cena, talhar: Talhar, sem: number, alto = ALTURA, trincas: readonly (readonly Ponto[])[] = []): void {
  const luz = luzNaCoisa(c.giro, 0)
  const e = esculpir(talhar, [-44, -36, 44, 38], luz, { passo: 1.4, alto: 64 })
  porBase(c, cena, [0, 0, RAIO_DA_BASE], e.tapa(6), sem)
  const escada = escadaDoBusto(c.m.pedra)
  porEstatua(c, cena, e, c.m.pedra, { escada, outra: deCabelo(escada), sem: sem + 1, riscos: trincas.map((t) => racha(t, luz, [escada[1], escada[2], escada[4]], 1.2)) })
  porSombraDaEstatua(c, cena, roda(0, 0, RAIO_DA_BASE), 5 * VEZES, QUINAS, alto * c.g * VEZES, 0.28, VEZES)
}

export const montarBustoDePedra: MontarMovel = naMedida((c, cena) => porBusto(c, cena, talharBusto, 5))
export const montarBustoSemCabeca: MontarMovel = naMedida((c, cena) => {
  porBusto(c, cena, talharSemCabeca, 9, ALTURA * 0.7, [[[-8, 8], [-14, 15], [-11, 22]], [[11, -6], [19, -8], [26, -3]]])
  porPedrisco(c, cena, [[36, 28, 11, 4]], tonsDaRuina(c.m.pedra), 15)
})

// ---------- de cabelo preso, com véu ----------

/** O véu: um capuz liso que sai do alto da cabeça e cai nos ombros, com duas dobras de cada lado. */
const veu = maiorDe([volume(0, -7, 33, 28, 14, 26, 1.2), volume(0, -3, 22.5, 24, 36, 22, 1.6)])
const noVeu = vincos([
  [[-15, 2, 7, 0], [-24, -8, 9, -4], [-36, -16, 9, -6]],
  [[-9, -18, 7, 0], [-14, -27, 9, 5], [-18, -42, 9, 6]],
  [[8, -18, 7, 0], [13, -27, 9, 5], [15, -42, 9, 6]],
  [[16, -2, 7, 0], [25, -10, 9, 4], [38, -16, 9, 6]],
])
/** O cabelo preso na nuca, que levanta o véu atrás. */
const coque = volume(0, -19, 11.5, 10, 46, 13, 1.5)
const talharComVeu: Talhar = (x, y, p) => {
  porOmbros(-x * 1.08, y, p)
  // Do véu para a frente: a faixa de cabelo repartido no meio e, embaixo, o rosto.
  const beira = y - (7 - 0.024 * x * x)
  const c = cranio(x * 1.04, y)
  if (beira >= 0) {
    const cabelo = beira < 7.4
    ganhar(p, c + (cabelo ? 1.6 * Math.min(1, Math.abs(x) * 0.4) + fiosDaMecha(Math.abs(x) / 15, 5, 1.2) : 0), cabelo ? -0.1 : 0.12, cabelo ? DO_OUTRO : -1)
    const n = nariz(x, y)
    if (!cabelo && n > p.z) p.z = juntar(p.z, n, 2)
  }
  const v = veu(x, y)
  if (beira < 0 && v > p.z) {
    p.z = juntar(v, coque(x, y), 6) + noVeu(x, y)
    p.tom = 0.02
  }
}
export const montarBustoDeVeu: MontarMovel = naMedida((c, cena) => porBusto(c, cena, talharComVeu, 21))

// ---------- caído ao lado da base ----------

const BASE_VAZIA = [-14, -14, 34] as const
/** Onde o busto parou: deitado de costas no chão, com a cabeça para o canto, encostado no pé. */
const CAIDO: Lugar = { x: 17, y: 17, ang: -0.76 }
const ombrosCaidos = membro(curvo([[-27, 0, 8, 5], [-18, -9, 11.4, 7], [0, -12, 12.6, 9], [18, -9, 11.4, 7], [27, 0, 8, 5]]), 0.8)
const dobraCaida = dobras([[[-24, -6, 4.6, 3], [-8, 0, 5, 7], [12, -4, 4.6, 6], [23, -10, 3.4, 2]]])
/** A cabeça de rosto para cima: testa, nariz e queixo no perfil. */
const cabecaCaida = maiorDe([volume(0, 15, 15, 18.5, 6, 21, 1.6), volume(0, 14, 3.6, 7.6, 25, 7, 1.2), volume(0, 26, 8, 6.5, 12, 10, 1.6)])
const talharCaido: Talhar = (tx, ty, p) => {
  const [co, si] = [Math.cos(CAIDO.ang), Math.sin(CAIDO.ang)]
  const x = (tx - CAIDO.x) * co + (ty - CAIDO.y) * si
  const y = (ty - CAIDO.y) * co - (tx - CAIDO.x) * si
  const o = ombrosCaidos(x, y)
  ganhar(p, o + (o > -6 ? dobraCaida(x, y) : 0), 0)
  const cabelo = y < 6 + 0.02 * x * x || Math.abs(x) > 12.4
  // Os olhos fechados: duas covas rasas de cada lado do nariz, e a boca embaixo.
  const olho = Math.exp(-((Math.abs(x) - 6.8) ** 2 / 9 + (y - 13.5) ** 2 / 4))
  const boca = Math.exp(-((x * x) / 16 + (y - 25) ** 2 / 2.2))
  ganhar(p, cabecaCaida(x, y) + (cabelo ? 1.6 * Math.sin(Math.atan2(y - 15, x) * 9) : -4.4 * olho - 3.4 * boca), cabelo ? 0 : 0.12 - 0.3 * olho - 0.24 * boca, cabelo ? DO_OUTRO : -1)
  if (p.z < FORA) p.z = FORA
}
export const montarBustoCaido: MontarMovel = naMedida((c, cena) => {
  const { pedra, base } = c.m
  const luz = luzNaCoisa(c.giro, 0)
  const escada = escadaDoBusto(pedra)
  const e = esculpir(talharCaido, [-13, -16, 49, 49], luz, { passo: 1.4, alto: 34, sombra: 0.42 })
  porBase(c, cena, BASE_VAZIA, e.tapa(-12), 33)
  // Onde ele estava preso: a marca clara e áspera no meio do pé.
  const [bx, by] = BASE_VAZIA
  const marca = esculpir(
    (x, y, p) => {
      const r = Math.hypot(x - bx, y - by)
      p.z = 6 - Math.max(0, r - 10 - 3 * ruido(x * 0.2, y * 0.2)) * 3 + (r < 12 ? 4 * ruido(x * 0.4, y * 0.4) : 0)
      p.tom = 0.12
    },
    [bx - 15, by - 15, bx + 15, by + 15],
    luz,
    { passo: 1.4, alto: 10 },
  )
  porEstatua(c, cena, marca, pedra, { escada, sem: 35 })
  porPedraCaida(c, cena, { x: -30, y: 37, ang: 0.3, pontos: [[-6, -4], [4, -5], [7, 1], [2, 5], [-6, 3]], tons: [escada[1], escada[2], escada[3]], mat: pedra, sem: 37, alto: 9, chanfro: 2.4 })
  porPedrisco(c, cena, [[-14, 38, 8, 3]], tonsDaRuina(base), 39)
  porEstatua(c, cena, e, pedra, { escada, outra: deCabelo(escada), sem: 41 })
  porSombraDaEstatua(c, cena, roda(...BASE_VAZIA), 6 * VEZES, [[-40, -30], [-14, -44], [16, -30], [16, 2], [-14, 18], [-40, 2]], 0.3 * c.g * VEZES, 0.18, VEZES)
  cena.sombras.push({ forma: e.forma, z: 7 * VEZES, forca: 0.36 })
})
