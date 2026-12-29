/**
 * ESCADA LARGA vista de cima (29/12/2026): a de mármore de prédio importante, com a passadeira de pano no meio, presa por varas de latão em cada
 * degrau, e o corrimão de latão dos dois lados. Sobe para o norte: o degrau de cima é o mais claro.
 *
 * É de chão: a ficha passa por cima. ESTICA nos dois lados: mais comprida, ganha degrau; mais larga, a passadeira cresce junto. Material:
 * `tecido` (a passadeira). A sem passadeira e a gasta moram em `versoes/escadaLargaVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { naPegada } from './apoioDaCasaEDoHospital'
import { entre, naRepeticao, type Obra } from './apoioDaLoja'
import { DE_LATAO, dentro, LATAO, LATAO_FUNDO, puxar } from './apoioDaTransmissao'
import { luzDoPano, tonsDoPano } from './apoioDosTapetes'
import { caixa, capsula, elipse } from './formas'
import { ruido } from './motor'

/** O fundo de um degrau, em px: 30 cm na régua da casa. */
const DEGRAU = 16.8
const MARMORE: Rgb = [0xc8, 0xc3, 0xb8]
const VEIO: Rgb = [0x98, 0x92, 0x8a]
/** O lugar do corrimão, da beira para dentro. */
const CORRIMAO = 9

interface DaEscada {
  /** O pano, ou `null` sem passadeira. */
  readonly pano: Rgb | null
  readonly gasta?: boolean
}

export function porEscadaLarga(o: Obra, a: number, b: number, { pano, gasta = false }: DaEscada): void {
  const degraus = Math.max(3, Math.round((2 * b) / DEGRAU))
  const passo = (2 * b) / degraus
  const meia = (a - CORRIMAO) * 0.52
  const tons = pano === null ? null : tonsDoPano(pano)
  const corpo = caixa(-a + 0.6, -b + 0.6, a - 0.6, b - 0.6, 1.2)
  o.sombra(corpo, 2)
  o.chapa(corpo, 0.4, MARMORE, 1, {
    camada: 1, contorno: 0.42, bisel: 0.8,
    pincel: (x, y, s) => {
      const i = Math.floor((b - y) / passo)
      const v = naRepeticao(b - y, passo)
      // Cada degrau é uma laje: o tom, o veio e a quina gasta são dele.
      s[3] += -0.15 + (0.24 * i) / degraus + (ruido(i * 9.7, 3) * 0.05)
      puxar(s, VEIO, dentro(Math.abs(ruido(x * 0.03 + i * 5.1, y * 0.05 + i) - 0.06) * 26 - 0.4) * 0.4)
      if (tons !== null && Math.abs(x) < meia) {
        const dentroDele = meia - Math.abs(x)
        puxar(s, entre(dentroDele, 3.4, 6.4) ? [0xce, 0xae, 0x6c] : tons.campo, 1)
        s[3] += luzDoPano(x, y, 7, 3) * 0.8
        if (dentroDele < 1.2) s[3] -= 0.12
        if (gasta) puxar(s, MARMORE, Math.min(0.8, Math.max(0, (ruido(x * 0.07, y * 0.05) + 0.3 * ruido(x * 0.4, y * 0.12) - 0.2) * 7)))
      }
      // A quina do degrau pega a luz; o espelho dele, logo abaixo, faz a sombra.
      if (v > passo - 1.6) s[3] += 0.13
      else if (v < 3) s[3] -= 0.3 * (1 - v / 3)
      if (gasta) {
        // A lasca come a quina para dentro do degrau, mais funda no meio dela.
        if (v > passo - Math.max(0, ruido(x * 0.13 + i * 3, i * 7.7) - 0.16) * 24) s[3] -= 0.24
        puxar(s, VEIO, dentro(Math.abs(ruido(x * 0.05 + 30, y * 0.05) - 0.02) * 30 - 0.5) * 0.55)
      }
    },
  })
  if (tons !== null && !gasta) for (let i = 1; i < degraus; i += 1) o.chapa(capsula(-meia - 2, b - i * passo + 1.6, meia + 2, b - i * passo + 1.6, 0.7), 1, LATAO, 4 + i, { camada: 2, contorno: 0.34 })
  for (const lado of [-1, 1]) {
    const x = lado * (a - CORRIMAO)
    const ate = gasta && lado > 0 ? b * 0.24 : -b + 6
    o.sombra(capsula(x, b - 6, x, ate, 1.6), 14, 0.22, true)
    for (let y = b - 6; y >= ate - 0.01; y -= passo * 2) o.bloco(elipse(x, y, 2.8, 2.8), 1, 4, LATAO_FUNDO, 30, { camada: 3, contorno: 0.42 })
    o.bloco(capsula(x, b - 6, x, ate, 1.9), 4, 7, gasta ? LATAO_FUNDO : DE_LATAO, 40 + lado, { camada: 4, bisel: 1.4, contorno: 0.46 })
    for (const [i, y] of [b - 6, ate].entries()) o.bloco(elipse(x, y, 3.8, 3.8), 4, 9, LATAO, 44 + i + lado * 3, { camada: 5, bisel: 2, contorno: 0.46 })
  }
}

export const montarEscadaLarga = naPegada(3, 3, (o, a, b, c) => porEscadaLarga(o, a, b, { pano: c.m.tecido.rgb }))
export const montarEscadaSemPassadeira = naPegada(3, 3, (o, a, b) => porEscadaLarga(o, a, b, { pano: null }))
