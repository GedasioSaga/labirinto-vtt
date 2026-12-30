/**
 * A LATERAL PENDURADA da plataforma no ar (30/12/2026): o que se vê por baixo da beira de quem olha de frente. O `y` = 0 é a beira e cresce para
 * baixo; a tira é pintada para a descida pedida. No ferro, a cornija de metal, as chapas com rebites, as vigias acesas e, por baixo, canos,
 * tanques ou ganchos; na pedra, as fiadas com o fundo quebrado; na rocha, os estratos com raízes; na ponte, a treliça vazada.
 */
import type { CaraDaPlataforma, EmbaixoDaPlataforma, MetalDaPlataforma } from '../../types/mapa/chaoEAgua'
import { ateALinha, comRebite, metal as chapa } from '../chaos/_chaosDeMaquina'
import { fbm, hash, luz, misturar, mod, passoSuave, valor, type Rgb } from '../ruido'
import { AMBAR, AMBAR_CLARO, COBRE_DO_CANO, CORES_DO_METAL, FERRO_CLARO, FERRO_NEGRO, FUNDO_DO_VAO, MUSGO, PEDRA_CLARA, PEDRA_FUNDA, RAIZ, ROCHA, ROCHA_FUNDA } from './cores'
import { cobre, deTubo, pintarFaixa, porCima, type Faixa, type PintorDaFaixa, type Tinta } from './faixa'

const PERIODO = 8
/** O quanto o que fica pendurado passa do fundo da chapa, em casas. */
const PENDURADO: Readonly<Record<EmbaixoDaPlataforma, number>> = { canos: 0.55, tanques: 0.85, ganchos: 1.1, nada: 0 }
/** Da esquerda, na luz, até a direita, na sombra. */
export const TONS_DA_LATERAL = [0.1, 0.03, -0.06, -0.16, -0.28, -0.4] as const

export interface JeitoDaLateral {
  readonly cara: CaraDaPlataforma
  readonly metal: MetalDaPlataforma
  readonly embaixo: EmbaixoDaPlataforma
  readonly lateral: number
}

const caixa = (dx: number, dy: number, mx: number, my: number, r = 0): number => {
  const [qx, qy] = [Math.abs(dx) - mx + r, Math.abs(dy) - my + r]
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r
}

/** O cano deitado na altura `yc`, com o flange a cada `passo`. */
function canoDeitado(x: number, y: number, yc: number, r: number, cor: Rgb, passo: number): Tinta | null {
  const flange = Math.abs(ateALinha(x, passo)) < 0.05
  const raio = flange ? r * 1.4 : r
  const d = Math.abs(y - yc) - raio
  return d > 0.03 ? null : { cor: deTubo(flange ? luz(cor, 0.1) : cor, (y - yc) / raio), alfa: cobre(d) }
}
/** O cano em pé em `dx` do eixo, de `de` a `ate`. */
function canoEmPe(dx: number, y: number, de: number, ate: number, r: number, cor: Rgb): Tinta | null {
  const d = Math.max(Math.abs(dx) - r, de - y, y - ate)
  return d > 0.03 ? null : { cor: deTubo(cor, dx / r), alfa: cobre(d) }
}

/** O elo da corrente, em pé e de lado, um sim, outro não. */
function corrente(dx: number, y: number, de: number, ate: number): Tinta | null {
  if (y < de || y > ate || Math.abs(dx) > 0.08) return null
  const n = Math.floor((y - de) / 0.12)
  const dy = mod(y - de, 0.12) - 0.06
  const d = n % 2 === 0 ? Math.abs(caixa(dx, dy, 0.045, 0.07, 0.045)) - 0.017 : Math.abs(dx) - 0.02
  return { cor: luz(FERRO_CLARO, dx < 0 ? 0.1 : -0.25), alfa: cobre(d) }
}

function penduradoNoFerro(embaixo: EmbaixoDaPlataforma, fundo: number, x: number, y: number, metal: Rgb): Tinta | null {
  let t: Tinta | null = null
  if (embaixo === 'canos') {
    // Um cano grosso corre por baixo, fazendo a curva, e os finos descem e somem.
    for (const [cx, ate, r] of [[0.9, 0.42, 0.06], [2.7, 0.24, 0.09], [3.05, 0.5, 0.05], [5.2, 0.36, 0.07], [6.8, 0.52, 0.055]] as const) {
      const dx = ateALinha(x - cx, PERIODO)
      t = porCima(t, canoEmPe(dx, y, fundo - 0.3, fundo + ate, r, COBRE_DO_CANO))
      t = porCima(t, { cor: deTubo(luz(COBRE_DO_CANO, 0.06), dx / (r * 1.5)), alfa: cobre(caixa(dx, y - fundo - ate + 0.04, r * 1.5, 0.05, 0.015)) })
    }
    return porCima(t, canoDeitado(x, y, fundo + 0.1, 0.11, luz(COBRE_DO_CANO, -0.12), 1.6))
  }
  if (embaixo === 'tanques') {
    for (const [cx, meia, alto] of [[1.3, 0.7, 0.3], [3.6, 0.46, 0.24], [6.2, 0.95, 0.34]] as const) {
      const dx = ateALinha(x - cx, PERIODO)
      const cy = fundo + alto * 0.95
      const d = caixa(dx, y - cy, meia, alto, alto * 0.86)
      if (d < 0.04) {
        let c = deTubo(chapa(luz(FERRO_NEGRO, 0.12), FERRO_CLARO, x / PERIODO, y / PERIODO, Math.floor(cx), 0.5), (y - cy) / alto)
        const cinta = Math.abs(Math.abs(dx) - meia * 0.5)
        if (cinta < 0.05) c = deTubo(metal, (y - cy) / alto)
        t = porCima(t, { cor: c, alfa: cobre(d) })
      }
      for (const lado of [-0.5, 0.5]) t = porCima(t, { cor: luz(FERRO_CLARO, -0.2), alfa: y > fundo + 0.12 ? 0 : cobre(caixa(dx - meia * lado, y - fundo, 0.035, 0.16)) })
    }
    return t
  }
  if (embaixo === 'ganchos') {
    for (const [cx, ate] of [[0.7, 0.55], [2.5, 0.86], [4.3, 0.4], [5.9, 0.7], [7.3, 0.95]] as const) {
      const dx = ateALinha(x - cx, PERIODO)
      t = porCima(t, corrente(dx, y, fundo - 0.1, fundo + ate - 0.18))
      const [gx, gy] = [dx, y - fundo - ate + 0.06]
      const aro = Math.max(Math.abs(Math.hypot(gx, gy) - 0.1) - 0.028, gx < 0 ? -gy - 0.02 : -1)
      t = porCima(t, { cor: luz(metal, gx < 0 ? 0.12 : -0.2), alfa: cobre(aro) })
    }
  }
  return t
}

function doFerro({ metal, embaixo, lateral }: JeitoDaLateral): PintorDaFaixa {
  const { cor, gasto, fundo } = CORES_DO_METAL[metal]
  return (x, y) => {
    // O fundo da chapa sobe e desce em degraus: a plataforma não é um bloco cortado a régua.
    const degrau = [0, 0.16, 0.05, 0.22][Math.floor(mod(x, PERIODO) / 2)] ?? 0
    const chao = lateral - degrau * Math.min(1, lateral)
    // O que pende sai de trás da chapa, numa altura só: ele passa pelos degraus sem quebrar.
    const pendurado = lateral < 0.3 ? null : penduradoNoFerro(embaixo, lateral - 0.12, x, y, cor)
    if (y > chao + 0.02) return pendurado
    const [u, v] = [x / PERIODO, y / PERIODO]
    let c = chapa(FERRO_NEGRO, FERRO_CLARO, u, v, Math.floor(x / 2) * 3 + Math.floor(y / 0.8), 0.45)
    c = luz(c, 0.08 - 0.34 * (y / Math.max(0.4, lateral)))
    const juntas = Math.min(Math.abs(ateALinha(x, 2)), y > 0.3 ? Math.abs(ateALinha(y - 0.95, 0.8)) : 9)
    c = misturar(c, FUNDO_DO_VAO, 0.85 * passoSuave(0.024, 0.008, juntas))
    const daJunta = Math.abs(ateALinha(x, 2))
    if (daJunta < 0.2 && y > 0.3) c = comRebite(c, daJunta - 0.11, ateALinha(y - 0.42, 0.26), 0.032, luz(FERRO_CLARO, 0.1))
    // As vigias acesas, uma a cada 4 casas, com o aro de metal.
    const [jx, jy] = [ateALinha(x - 1, 4), y - 0.66]
    const r = Math.hypot(jx, jy)
    if (lateral >= 1 && r < 0.27) {
      if (r < 0.225) c = misturar(luz(misturar(cor, gasto, 0.5), -0.5 * (jx + jy)), fundo, passoSuave(0.2, 0.225, r) * 0.8)
      if (r < 0.155) c = misturar(misturar(AMBAR_CLARO, AMBAR, passoSuave(0, 0.13, r)), fundo, Math.max(passoSuave(0.135, 0.155, r), 0.75 * passoSuave(0.018, 0.008, Math.min(Math.abs(jx), Math.abs(jy)))))
      else if (r >= 0.225) c = luz(c, -0.3)
    }
    // O cano de cobre que corre na chapa, na frente das juntas.
    let t: Tinta = { cor: c, alfa: cobre(y - chao) }
    if (embaixo === 'canos' && lateral >= 1.2) {
      const tubo = canoDeitado(x, y, 1.12, 0.07, COBRE_DO_CANO, 2)
      if (y > 1.17 && y < 1.3) t = { ...t, cor: luz(t.cor, -0.3 * passoSuave(1.3, 1.17, y)) }
      t = porCima(t, tubo) ?? t
    }
    // A cornija: a barra de metal logo abaixo da beira, e a sombra que ela joga na chapa.
    if (y < 0.4) t = { ...t, cor: luz(t.cor, -0.5 * passoSuave(0.4, 0.2, y)) }
    if (y < 0.2) {
      const q = y / 0.2
      const barra = comRebite(luz(chapa(cor, gasto, u, v, Math.floor(x), 0.6), 0.2 - 0.62 * q * q), ateALinha(x - 0.25, 0.5), y - 0.1, 0.034, luz(gasto, 0.04))
      t = { cor: misturar(barra, fundo, passoSuave(0.17, 0.2, y)), alfa: 1 }
    }
    return porCima(pendurado, t)
  }
}

function daPedra({ metal, lateral }: JeitoDaLateral): PintorDaFaixa {
  const { cor, fundo } = CORES_DO_METAL[metal]
  const fiada = 0.42
  return (x, y) => {
    const u = x / PERIODO
    const j = Math.floor((y - 0.2) / fiada)
    const desvio = mod(j, 2) * 0.5
    const i = Math.floor(x - desvio)
    // A última fiada tem buracos, e embaixo de tudo as pedras acabam em ponta.
    const chao = lateral * (0.72 + 0.3 * hash(mod(i, PERIODO), 5, 631)) + 0.07 * fbm(u, 0.4, 48, 3, 632)
    if (y > chao + 0.02) return null
    let c = luz(misturar(PEDRA_CLARA, PEDRA_FUNDA, 0.3 + 0.4 * hash(mod(i, PERIODO), j + 9, 633)), fbm(u, y / PERIODO, 40, 3, 634) * 0.16 + (valor(x * 40, y * 40, 320, 635) - 0.5) * 0.06)
    c = luz(c, 0.02 - 0.42 * (y / Math.max(0.4, lateral)))
    const [ax, ay] = [Math.abs(ateALinha(x - desvio, 1)), Math.abs(ateALinha(y - 0.2, fiada))]
    c = misturar(c, luz(PEDRA_FUNDA, -0.5), 0.85 * passoSuave(0.03, 0.01, Math.min(ax, ay)))
    c = luz(c, 0.14 * passoSuave(0.05, 0.03, Math.abs(mod(y - 0.2, fiada) - 0.05)) - 0.35 * passoSuave(0.12, 0, chao - y))
    if (y < 0.34) c = luz(c, -0.42 * passoSuave(0.34, 0.2, y))
    if (y < 0.2) {
      c = luz(misturar(PEDRA_CLARA, PEDRA_FUNDA, 0.12), 0.12 - 1.6 * y + fbm(u, y / PERIODO, 40, 3, 636) * 0.1)
      const friso = Math.abs(y - 0.1)
      if (friso < 0.03) c = misturar(luz(cor, y < 0.1 ? 0.16 : -0.1), fundo, passoSuave(0.018, 0.03, friso))
    }
    return { cor: c, alfa: cobre(y - chao) }
  }
}

function daRocha({ lateral }: JeitoDaLateral): PintorDaFaixa {
  return (x, y) => {
    const u = x / PERIODO
    const dente = Math.abs(fbm(u, 0.13, 16, 3, 641))
    const chao = lateral * (0.62 + 0.38 * passoSuave(0.45, 0, dente)) + 0.12 * fbm(u, 0.4, 56, 3, 642)
    let t: Tinta | null = null
    if (y < chao + 0.02) {
      // A rocha se parte em lascas em pé, cada uma com o seu tom, a quina clara à esquerda e a fenda à direita.
      const torto = x + 0.22 * fbm(u, y / PERIODO, 22, 3, 646)
      const [n, daLasca] = [Math.floor(torto / 0.5), mod(torto, 0.5)]
      const largaDela = 0.3 + 0.2 * hash(mod(n, 16), 4, 650)
      const naQuebrada = daLasca > largaDela
      const [m, dela] = naQuebrada ? [n * 2 + 1, daLasca - largaDela] : [n * 2, daLasca]
      const degrau = mod(y + hash(mod(m, 32), 6, 651) * 0.9, 0.9)
      let c = luz(misturar(ROCHA, ROCHA_FUNDA, 0.12 + 0.5 * hash(mod(m, 32), 8, 652) + 0.34 * (y / lateral)), fbm(u, y / PERIODO, 40, 3, 644) * 0.2 + (valor(x * 40, y * 40, 320, 645) - 0.5) * 0.07)
      c = luz(c, 0.2 * passoSuave(0.1, 0.02, dela) - 0.5 * passoSuave(0.05, 0.005, Math.min(naQuebrada ? 0.5 - daLasca : largaDela - daLasca, dela + 0.02)))
      c = luz(c, 0.12 * passoSuave(0.12, 0.03, degrau) - 0.3 * passoSuave(0.84, 0.9, degrau) - 0.4 * passoSuave(0.16, 0, chao - y))
      t = { cor: c, alfa: cobre(y - chao) }
    }
    for (const [cx, longe, r, onda] of [[0.8, 1.0, 0.045, 3.1], [2.3, 0.72, 0.03, 4.2], [3.9, 1.12, 0.05, 2.4], [5.1, 0.64, 0.03, 5], [6.6, 0.92, 0.04, 3.6]] as const) {
      const eixo = cx + 0.13 * Math.sin(y * onda) + 0.05 * Math.sin(y * onda * 2.3)
      const [dx, fim] = [ateALinha(x - eixo, PERIODO), lateral * longe]
      const grosso = r * Math.max(0, 1 - y / fim) + 0.008
      if (y < fim) t = porCima(t, { cor: luz(RAIZ, dx < 0 ? 0.12 : -0.22), alfa: cobre(Math.abs(dx) - grosso) })
    }
    // A terra e o musgo que caem por cima da beira.
    const franja = 0.16 + 0.16 * fbm(u, 0.9, 44, 3, 647) + 0.07 * hash(Math.floor(x * 12), 1, 648)
    if (y < franja) t = porCima(t, { cor: luz(misturar(MUSGO, RAIZ, passoSuave(0.4, 1, y / franja) * 0.7), 0.1 - 0.9 * y + (valor(x * 40, y * 30, 320, 649) - 0.5) * 0.16), alfa: cobre(y - franja, 0.05) })
    return t
  }
}

/** A treliça do arco: o banzo de cima, o de baixo na descida pedida, os montantes e as diagonais, com o céu entre eles. */
function daPonte({ metal, lateral }: JeitoDaLateral): PintorDaFaixa {
  const { cor, gasto, fundo } = CORES_DO_METAL[metal]
  const [passo, baixo] = [1, lateral - 0.06]
  return (x, y) => {
    let t: Tinta | null = null
    const px = mod(x, passo)
    if (y > 0.1 && y < baixo) {
      const v = (y - 0.12) / Math.max(0.1, baixo - 0.12)
      const diagonal = Math.min(Math.abs(px - v * passo), Math.abs(px - (1 - v) * passo)) * 0.75
      t = { cor: luz(FERRO_NEGRO, 0.12 - 0.2 * v), alfa: cobre(diagonal - 0.026) }
      t = porCima(t, { cor: luz(FERRO_CLARO, ateALinha(x, passo) < 0 ? 0.02 : -0.24), alfa: cobre(Math.abs(ateALinha(x, passo)) - 0.036) })
    }
    if (y > baixo - 0.07) t = porCima(t, { cor: luz(misturar(FERRO_NEGRO, FERRO_CLARO, 0.4), baixo - y > 0 ? 0.08 : -0.2), alfa: cobre(Math.abs(y - baixo) - 0.055) })
    const no = Math.hypot(ateALinha(x, passo), y - baixo)
    if (no < 0.12) t = porCima(t, { cor: luz(misturar(cor, gasto, 0.3), -1.4 * (y - baixo) - 0.6 * no), alfa: cobre(no - 0.085) })
    if (y < 0.17) t = porCima(t, { cor: misturar(luz(chapa(cor, gasto, x / PERIODO, y / PERIODO, Math.floor(x), 0.6), 0.2 - 3 * y), fundo, passoSuave(0.14, 0.17, y)), alfa: cobre(y - 0.17) })
    return t
  }
}

/** A passarela é fina: a cantoneira e as pontas das travessas. */
function daPassarela({ metal, lateral }: JeitoDaLateral): PintorDaFaixa {
  const { cor, gasto } = CORES_DO_METAL[metal]
  return (x, y) => {
    const viga = lateral * 0.62
    const ponta = Math.abs(ateALinha(x, 0.5)) - 0.06
    if (y > viga) return y > lateral ? null : { cor: luz(FERRO_NEGRO, -0.2), alfa: cobre(Math.max(ponta, y - lateral + 0.02)) }
    if (y < 0.08) return { cor: luz(misturar(cor, gasto, 0.3), 0.14 - 3 * y), alfa: 1 }
    return { cor: luz(chapa(FERRO_NEGRO, FERRO_CLARO, x / PERIODO, y / PERIODO, Math.floor(x), 0.4), 0.1 - 0.5 * (y / viga)), alfa: cobre(y - viga) }
  }
}

const PINTORES: Readonly<Record<CaraDaPlataforma, (jeito: JeitoDaLateral) => PintorDaFaixa>> = { ferro: doFerro, pedra: daPedra, rocha: daRocha, ponte: daPonte, passarela: daPassarela }

/** Quanto a tira tem de alto, em casas: a descida e o que fica pendurado dela. */
export const altoDaLateral = ({ cara, embaixo, lateral }: JeitoDaLateral): number => lateral + (cara === 'ferro' && lateral >= 0.3 ? PENDURADO[embaixo] : cara === 'rocha' ? lateral * 0.14 + 0.1 : 0.06)

export const pintarLateral = (jeito: JeitoDaLateral): Faixa | null => pintarFaixa(PERIODO, altoDaLateral(jeito), PINTORES[jeito.cara](jeito), TONS_DA_LATERAL)
