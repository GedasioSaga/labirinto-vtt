/**
 * A BEIRA DA PLATAFORMA NO AR, vista de cima (30/12/2026): a tira que corre pelo contorno. O `y` = 0 fica um pouco para fora da linha e cresce
 * para dentro da plataforma. O friso de metal com rebites no ferro, o meio-fio na pedra, as lascas na rocha; e, à parte, o parapeito.
 */
import type { CaraDaPlataforma, MetalDaPlataforma } from '../../types/mapa/chaoEAgua'
import { ateALinha, comRebite, metal as chapa } from '../chaos/_chaosDeMaquina'
import { fbm, hash, luz, misturar, passoSuave, valor, type Rgb } from '../ruido'
import { CORES_DO_METAL, FERRO_NEGRO, PEDRA_CLARA, PEDRA_FUNDA, ROCHA, ROCHA_FUNDA } from './cores'
import { cobre, deTubo, pintarFaixa, porCima, type Faixa, type PintorDaFaixa, type Tinta } from './faixa'

/** Quanto a tira passa da linha para fora, em casas. */
export const FORA_DA_LINHA = 0.1
const PERIODO = 8
const ALTO = 0.5
/** De costas para a luz até de frente para ela. */
export const TONS_DA_BEIRA = [-0.34, -0.2, -0.06, 0.05, 0.15] as const

const SOMBRA: Rgb = [14, 16, 26]
/** A sombra que a beira erguida joga para dentro. */
const sombraPara = (y: number, de: number, ate: number, forca: number): Tinta | null => (y < de || y > ate ? null : { cor: SOMBRA, alfa: forca * (1 - (y - de) / (ate - de)) })

function doFriso(metal: MetalDaPlataforma, largo: number, rebites: number): PintorDaFaixa {
  const { cor, gasto, fundo } = CORES_DO_METAL[metal]
  return (x, y) => {
    const dentro = y - FORA_DA_LINHA
    const sombra = sombraPara(dentro, largo, largo + 0.16, 0.42)
    if (dentro > largo) return sombra
    const [u, v] = [x / PERIODO, y / PERIODO]
    let c = chapa(cor, gasto, u, v, Math.floor(x), 0.7)
    // Duas quinas: a de fora desce para o vazio, a de dentro pega a luz.
    const [aFora, aDentro] = [y + 0.01, largo - dentro]
    c = luz(c, -0.3 * passoSuave(0.07, 0, aFora) + 0.2 * passoSuave(0.04, 0.02, Math.abs(aFora - 0.08)) - 0.36 * passoSuave(0.035, 0, aDentro) + 0.14 * passoSuave(0.03, 0.01, Math.abs(aDentro - 0.055)))
    c = misturar(c, fundo, 0.75 * passoSuave(0.016, 0.004, Math.abs(dentro - largo * 0.34)))
    // A emenda da barra, a cada 2 casas.
    c = misturar(c, fundo, 0.8 * passoSuave(0.018, 0.005, Math.abs(ateALinha(x, 2))))
    if (rebites > 0) c = comRebite(c, ateALinha(x - rebites / 2, rebites), dentro - largo * 0.62, 0.055, luz(gasto, 0.06))
    return { cor: c, alfa: cobre(-y, 0.03) }
  }
}

const doMeioFio = (metal: MetalDaPlataforma): PintorDaFaixa => {
  const { cor, gasto, fundo } = CORES_DO_METAL[metal]
  return (x, y) => {
    const dentro = y - FORA_DA_LINHA
    const largo = 0.32
    if (dentro > largo) return sombraPara(dentro, largo, largo + 0.08, 0.3)
    const n = Math.floor(x / 1)
    const lasca = 0.05 * valor(x * 5, 3, 40, 611) * (hash(n, 7, 612) > 0.6 ? 1 : 0.35)
    if (y < lasca) return null
    const [u, v] = [x / PERIODO, y / PERIODO]
    let c = luz(misturar(PEDRA_CLARA, PEDRA_FUNDA, 0.18 + 0.2 * hash(n, 3, 613)), fbm(u * 1, v * 1, 40, 3, 614) * 0.12 + (valor(x * 40, y * 40, 320, 615) - 0.5) * 0.06)
    c = luz(c, 0.18 * passoSuave(0.05, 0.02, Math.abs(y - lasca - 0.045)) - 0.4 * passoSuave(0.03, 0, y - lasca) - 0.3 * passoSuave(0.03, 0, largo - dentro))
    c = misturar(c, luz(PEDRA_FUNDA, -0.4), 0.85 * passoSuave(0.024, 0.008, Math.abs(ateALinha(x, 1))))
    const filete = Math.abs(dentro - 0.2)
    if (filete < 0.042) c = misturar(luz(misturar(cor, gasto, 0.4), dentro < 0.2 ? 0.12 : -0.14), fundo, passoSuave(0.026, 0.042, filete) * 0.9)
    return { cor: c, alfa: cobre(lasca - y) }
  }
}

const dasLascas: PintorDaFaixa = (x, y) => {
  const u = x / PERIODO
  const beira = 0.11 + 0.1 * fbm(u, 0.2, 24, 3, 621)
  const fim = 0.27 + 0.12 * fbm(u, 0.7, 32, 3, 622)
  if (y < beira || y > fim + 0.05) return y > fim ? { cor: SOMBRA, alfa: 0.22 * passoSuave(fim + 0.05, fim, y) } : null
  const [i, meio] = [Math.floor(x * 3.1 + fbm(u, y, 16, 2, 623)), (beira + fim) / 2]
  const c = luz(misturar(ROCHA, ROCHA_FUNDA, 0.1 + 0.35 * hash(i, 2, 624)), fbm(u, y / PERIODO, 60, 3, 625) * 0.22 + (y < meio ? 0.12 : -0.1))
  return { cor: luz(c, -0.4 * passoSuave(0.05, 0, y - beira)), alfa: cobre(beira - y) * (1 - passoSuave(fim - 0.05, fim + 0.02, y)) }
}

const PINTORES: Readonly<Record<CaraDaPlataforma, (metal: MetalDaPlataforma) => PintorDaFaixa>> = {
  ferro: (metal) => doFriso(metal, 0.27, 0.5),
  ponte: (metal) => doFriso(metal, 0.2, 0.5),
  passarela: (metal) => doFriso(metal, 0.13, 0),
  pedra: doMeioFio,
  rocha: () => dasLascas,
}

/**
 * O PARAPEITO visto de cima: o corrimão redondo com uma bola em cada poste, a barra de baixo um pouco para dentro, os balaústres entre as duas e
 * a sombra no chão. O `y` corre como na beira.
 */
function doParapeito(metal: MetalDaPlataforma): PintorDaFaixa {
  const { cor, gasto, fundo } = CORES_DO_METAL[metal]
  const [mao, barra] = [0.16, 0.32]
  return (x, y) => {
    let t: Tinta | null = y > mao && y < 0.5 ? { cor: SOMBRA, alfa: 0.34 * Math.sin(Math.PI * passoSuave(mao, 0.5, y)) } : null
    const balaustre = Math.abs(ateALinha(x, 0.25))
    if (y > mao && y < barra) t = porCima(t, { cor: luz(FERRO_NEGRO, 0.1), alfa: cobre(balaustre - 0.02) })
    t = porCima(t, { cor: deTubo(misturar(cor, fundo, 0.35), (y - barra) / 0.028), alfa: cobre(Math.abs(y - barra) - 0.028) })
    t = porCima(t, { cor: deTubo(misturar(cor, gasto, 0.35), (y - mao) / 0.06), alfa: cobre(Math.abs(y - mao) - 0.06) })
    const [dx, dy] = [ateALinha(x - 0.5, 1), y - mao]
    const r = Math.hypot(dx, dy)
    if (r < 0.15) {
      t = porCima(t, { cor: fundo, alfa: cobre(r - 0.125) })
      t = porCima(t, { cor: luz(gasto, 0.42 * Math.exp(-(((dx + 0.035) ** 2 + (dy + 0.035) ** 2) / 0.0016)) - 1.9 * r + 0.06), alfa: cobre(r - 0.105) })
    }
    return t
  }
}

export const pintarBeira = (cara: CaraDaPlataforma, metal: MetalDaPlataforma): Faixa | null => pintarFaixa(PERIODO, ALTO, PINTORES[cara](metal), TONS_DA_BEIRA)
export const pintarParapeito = (metal: MetalDaPlataforma): Faixa | null => pintarFaixa(4, ALTO, doParapeito(metal), TONS_DA_BEIRA)
