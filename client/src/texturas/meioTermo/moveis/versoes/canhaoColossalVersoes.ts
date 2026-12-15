/**
 * Versão do CANHÃO COLOSSAL: a `culatraAberta`, o canhão na hora de carregar. O bloco da culatra vem partido ao
 * comprido e afastado, uma metade para o norte e outra para o sul; no meio, a calha de carga escura com a bandeja e a
 * GRANADA de latão, já com o bico dentro da câmara; e a tampa redonda, virada para baixo no braço da dobradiça, mostra
 * o lado de dentro: quatro gomos de rosca, quatro lisos e o obturador de cobre no meio.
 *
 * O cano, as cintas, a boca, o berço e a aba da frente são os do desenho pronto (`canhaoColossal.ts`). A granada e o
 * obturador têm cor própria: não entram nos lugares de material.
 */
import { passoSuave, type Rgb } from '../../../ruido'
import {
  CULATRA, FERRUGEM, LUGAR, LUZ_DO_CANO, batida, modulo, montarCorpoDoCanhao, montarMioloDaCulatra, montarParafusosDaFrente, noCilindro, pincelada, por, sextavado, sujar, tingir, tomSo, tonsDe, trecho,
  type Canhao, type EscalaDeTons,
} from '../canhaoColossal'
import { anel, caixa, capsula, dentroDe, elipse, type Forma } from '../formas'
import type { MontarMovel } from '../contexto'
import { ruido } from '../motor'
import type { VersoesDesenhadas } from '.'

/** O latão da granada e o cobre do obturador: queimados, sem o amarelo de joia. */
const LATAO: Rgb = [0xb8, 0x95, 0x52]
const TINTA_DO_LATAO: Rgb = [0.79, 0.72, 0.94]
const COBRE: Rgb = [0x9a, 0x5f, 0x3c]
const TINTA_DO_COBRE: Rgb = [0.68, 0.7, 0.95]

/** Quanto cada metade do bloco se afastou e onde fica a beira de dentro delas. */
const AFASTA = 5.2
const CORTE = 35
const BEIRA = CORTE + AFASTA
/** A mordida redonda que a tampa deixou no bloco. */
const ENCAIXE = 51
/** A granada: o culote, o corpo, a cinta de forçamento e onde ela some na câmara. */
const GRANADA = { de: -307, culote: -299, cinta: -253, fimDaCinta: -244, some: -222, raio: 22.4, raioDoCulote: 25.4 } as const
/** O lábio da câmara, por cima da granada. */
const CAMARA = { de: -226, ate: -207, raio: 33 } as const
/** A tampa virada: o centro, o aro, a rosca e o obturador. */
const TAMPA = { x: -268, y: 65, raio: 41.2, rosca: 35.4, miolo: 16, obturador: 12.5, giro: 0.22 } as const

/** Gomos de rosca da tampa (e outros tantos lisos entre eles). */
const GOMOS = 4

const mordida: Forma = elipse(CULATRA.centro, 0, ENCAIXE, ENCAIXE)

/** A calha de carga: o fundo escuro com graxa e a bandeja de ferro em que a granada corre. */
function montarCalha({ m, med, ferro }: Canhao): void {
  const a = med.afasta
  por(
    m,
    caixa(CULATRA.tras + 3 - a, -ENCAIXE, CULATRA.abaDaFrente + 4 - a, ENCAIXE, 2),
    (x, y, s, p) => tingir(s, ferro, 0.02 + 0.1 * passoSuave(20, 46, y) + batida(x, y, p) * 0.5),
    { contorno: 0.2, semente: 61800 },
  )
  // A bandeja: uma meia-cana rasa; a beira do norte faz sombra para dentro e a do sul pega a luz.
  const meia = 32
  por(
    m,
    caixa(CULATRA.tras - 4 - a, -meia, CULATRA.abaDaFrente - a, meia, 3),
    (x, y, s, p) => {
      const q = y / meia
      let t = 0.16 + 0.3 * passoSuave(-0.1, 0.85, q) - 0.1 * passoSuave(-0.2, -0.8, q) + pincelada(x, y, p) * 0.8
      if (Math.abs(q) > 0.88) t += q < 0 ? 0.42 : 0.12
      tingir(s, ferro, t)
    },
    { contorno: 0.3, semente: 61801, projeta: { dist: 4, forca: 0.36, suave: 2 } },
  )
}

/** A granada deitada na bandeja: latão gasto, a cinta de cobre e o culote mais largo na ponta. */
function montarGranada({ m, med, ferro }: Canhao, latao: EscalaDeTons, cobre: EscalaDeTons): void {
  const a = med.afasta
  const { de, culote, cinta, fimDaCinta, some, raio, raioDoCulote } = GRANADA
  por(
    m,
    trecho(culote - 2 - a, some + 6 - a, raio, () => raio),
    (x, y, s, p) => {
      noCilindro(x + a, y, raio)
      const { q, volta } = LUGAR
      const naCinta = volta > cinta && volta < fimDaCinta
      // Perto da câmara ela escurece, e atrás do culote há o degrau.
      const some1 = passoSuave(some - 2, some - 20, volta)
      // Latão torneado é liso: a pincelada comprida fazia veio de madeira. Fica a luz, que ondula, e o fio de brilho.
      const onda = ruido(volta * 0.05 + p.su, 3.7) * 0.07
      let t = (0.13 + 0.8 * LUZ_DO_CANO((q + onda * (1 - q * q)) * 0.97)) * (0.45 + 0.55 * some1) + batida(volta * 0.7, y, p) * 0.34
      t += 0.2 * passoSuave(0.05, 0.01, Math.abs(q + 0.56 + onda)) * some1
      t -= 0.16 * passoSuave(culote + 5, culote - 1, volta)
      if (Math.abs(volta - cinta) < 1 || Math.abs(volta - fimDaCinta) < 1) t -= 0.14
      tingir(s, naCinta ? cobre : latao, t)
      // Dedos e fuligem de oficina: mancha escura no lombo.
      sujar(s, FERRUGEM, 0.3 * passoSuave(0.16, 0.36, ruido(volta * 0.07 + p.su, y * 0.09 + p.sv)))
    },
    { contorno: 0.32, semente: 61810, projeta: { dist: 7, forca: 0.5, suave: 2.6 } },
  )
  por(
    m,
    trecho(de - a, culote - a, raioDoCulote, () => raioDoCulote),
    (x, y, s, p) => {
      noCilindro(x + a, y, raioDoCulote)
      tingir(s, latao, 0.2 + 0.78 * LUZ_DO_CANO(LUGAR.q * 0.97) + pincelada(y, LUGAR.volta, p) * 0.6)
    },
    { bisel: 1.4, contorno: 0.32, semente: 61811, projeta: { dist: 5, forca: 0.44, suave: 2 } },
  )
  // O lábio da câmara, o anel de ferro em que o bico entra.
  por(
    m,
    trecho(CAMARA.de - a, CAMARA.ate - a, CAMARA.raio, () => CAMARA.raio),
    (x, y, s, p) => {
      noCilindro(x + a, y, CAMARA.raio)
      const { q, volta } = LUGAR
      tingir(s, ferro, 0.06 + 0.86 * LUZ_DO_CANO(q) + (volta < CAMARA.de + 3 ? 0.16 : 0) - 0.2 * passoSuave(-213, -208, volta) + pincelada(y, volta, p) * 0.8)
    },
    { bisel: 1.6, contorno: 0.32, semente: 61812, projeta: { dist: 5, forca: 0.46, suave: 2 } },
  )
}

/** A tampa redonda virada para baixo: o braço da dobradiça, o aro, os gomos de rosca e o obturador. */
function montarTampa({ m, med, ferro }: Canhao, cobre: EscalaDeTons): void {
  const cx = TAMPA.x - med.afasta
  const cy = TAMPA.y
  const emVolta = (x: number, y: number): number => ((x - cx) * -0.79 + (y - cy) * -0.61) / Math.max(1, modulo(x - cx, y - cy))
  // O braço, do pino na aba da frente até a tampa.
  const pino = { x: -201 - med.afasta, y: 74 }
  por(m, capsula(cx + 26, cy + 4, pino.x, pino.y, 10.5), (x, y, s, p) => tingir(s, ferro, 0.4 - (y - cy) * 0.016 + batida(x, y, p)), { bisel: 3.4, contorno: 0.32, semente: 61820, projeta: { dist: 5, forca: 0.44, suave: 2 } })
  por(m, elipse(pino.x, pino.y, 7, 7), tomSo(ferro, 0.2), { contorno: 0.24, semente: 61821 })
  por(m, sextavado(pino.x, pino.y, 5.4, 0.4), tomSo(ferro, 0.62), { bisel: 1.8, contorno: 0.28, semente: 61822, projeta: { dist: 1.6, forca: 0.36, suave: 1 } })
  por(
    m,
    elipse(cx, cy, TAMPA.raio, TAMPA.raio),
    (x, y, s, p) => tingir(s, ferro, 0.42 + 0.2 * emVolta(x, y) + batida(x, y, p)),
    { bisel: 3.2, contorno: 0.32, semente: 61823, projeta: { dist: 8, forca: 0.5, suave: 3.4 } },
  )
  // A rosca interrompida: quatro gomos com fios (a crista na luz, o vão no escuro) e quatro lisos e fundos.
  por(
    m,
    elipse(cx, cy, TAMPA.rosca, TAMPA.rosca),
    (x, y, s, p) => {
      const r = modulo(x - cx, y - cy)
      const luz = emVolta(x, y)
      const gomo = Math.cos(GOMOS * (Math.atan2(y - cy, x - cx) - TAMPA.giro))
      // A parede do gomo sobe numa beira curta; o fio gira em volta, com um passo de 4,4.
      const alto = passoSuave(-0.12, 0.12, gomo)
      const fio = Math.cos((r / 4.4) * Math.PI * 2)
      const beira = Math.abs(gomo) < 0.2 ? 0.12 * (1 - Math.abs(gomo) / 0.2) : 0
      const rosca = 0.37 + 0.12 * luz + fio * (0.17 + 0.08 * luz)
      const liso = 0.1 - 0.1 * luz
      const t = liso + (rosca - liso) * alto - beira - 0.2 * passoSuave(TAMPA.rosca - 4, TAMPA.rosca, r) * Math.max(0, luz)
      tingir(s, ferro, t + batida(x, y, p) * 0.7)
    },
    { contorno: 0.24, semente: 61824 },
  )
  por(m, anel(cx, cy, TAMPA.miolo + 1.5, TAMPA.miolo + 1.5, TAMPA.obturador - 2, TAMPA.obturador - 2), (x, y, s) => tingir(s, ferro, 0.08 - 0.06 * emVolta(x, y)), { contorno: 0.2, semente: 61825 })
  por(
    m,
    elipse(cx, cy, TAMPA.obturador, TAMPA.obturador),
    (x, y, s, p) => {
      // Cabeça chata de cogumelo: a beira boleada, um rebaixo em volta e o miolo com a marca da espoleta.
      const r = modulo(x - cx, y - cy) / TAMPA.obturador
      const luz = emVolta(x, y)
      let t = 0.34 + batida(x, y, p) * 0.8
      if (r > 0.72) t += 0.34 * luz * passoSuave(0.72, 0.9, r)
      else if (r > 0.52) t -= 0.2 * luz
      if (r < 0.2) t -= 0.22
      tingir(s, cobre, t)
    },
    { bisel: 1.6, contorno: 0.3, semente: 61826, projeta: { dist: 3, forca: 0.42, suave: 1.4 } },
  )
}

/** As duas metades do bloco, com a beira de dentro à vista: a do norte no escuro, a do sul na luz. */
function montarMetades(canhao: Canhao): void {
  const { m, med, ferro } = canhao
  const a = med.afasta
  for (const lado of [-1, 1]) {
    const semente = 61840 + (lado + 1) * 20
    const faixa = lado < 0 ? caixa(CULATRA.tras + 2 - a, -BEIRA - 2, CULATRA.abaDaFrente + 2 - a, -BEIRA + 7) : caixa(CULATRA.tras + 2 - a, BEIRA - 8, CULATRA.abaDaFrente + 2 - a, BEIRA + 2)
    por(m, faixa, (x, y, s, p) => tingir(s, ferro, (lado < 0 ? 0.03 : 0.34) + pincelada(x, y, p) * 0.6), { contorno: 0.24, semente })
    montarMioloDaCulatra(m, ferro, med, {
      y0: lado < 0 ? -CULATRA.meiaAba : CORTE,
      y1: lado < 0 ? -CORTE : CULATRA.meiaAba,
      desce: lado * AFASTA,
      semente: semente + 1,
      mordida,
    })
  }
  // O encaixe da tampa: a parede redonda da mordida, com a rosca que casa com a dela.
  for (const lado of [-1, 1]) {
    const arco = dentroDe(anel(CULATRA.centro - a, 0, ENCAIXE, ENCAIXE, ENCAIXE - 7, ENCAIXE - 7), lado < 0 ? caixa(-400 - a, -70, 0, -BEIRA + 4) : caixa(-400 - a, BEIRA - 4, 0, 70))
    por(
      m,
      arco,
      (x, y, s) => tingir(s, ferro, (lado < 0 ? 0.08 : 0.4) + 0.14 * Math.cos((modulo(x - CULATRA.centro + a, y) / 2.6) * Math.PI * 2)),
      { contorno: 0.24, semente: 61880 + lado },
    )
  }
}

const montarCanhaoColossalCulatraAberta: MontarMovel = (c, cena) => {
  const canhao = montarCorpoDoCanhao(c, cena)
  const latao = tonsDe(LATAO, TINTA_DO_LATAO)
  const cobre = tonsDe(COBRE, TINTA_DO_COBRE)
  montarCalha(canhao)
  montarMetades(canhao)
  montarGranada(canhao, latao, cobre)
  montarParafusosDaFrente(canhao.m, canhao.ferro, canhao.med, [-82, -47, 47])
  montarTampa(canhao, cobre)
}

export const versoesDoCanhaoColossal: VersoesDesenhadas = {
  culatraAberta: montarCanhaoColossalCulatraAberta,
}
