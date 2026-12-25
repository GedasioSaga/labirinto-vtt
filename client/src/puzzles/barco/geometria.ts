/**
 * ONDE FICA CADA COISA NO ESTALEIRO (25/12/2026), em px do quadro de 1600 x 1000. Os retângulos das camadas e os eixos vêm do
 * estúdio (`medidas.ts`, feito por `pos_barco.py`); daqui saem os pontos de cada gesto e o lugar onde se solta o material.
 */
import type { CSSProperties } from 'react'
import type { DesenhoDoBarco, ObraDoBarco } from '../tipos'
import { partesDaCarga, PUXADAS_DA_VELA } from './carga'
import type { Ponto } from './gesto'
import { MEDIDAS_DOS_BARCOS, type CantoETamanho, type MedidasDoBarco } from './medidas'

export const LARGURA = 1600
export const ALTURA = 1000

/** Pelo canto, como o estúdio mede. */
export const noLugar = ([x, y, largura, altura]: CantoETamanho): CSSProperties => ({
  left: `${(x / LARGURA) * 100}%`,
  top: `${(y / ALTURA) * 100}%`,
  width: `${(largura / LARGURA) * 100}%`,
  height: `${(altura / ALTURA) * 100}%`,
})

/** O mesmo, com o eixo do giro do conjunto dentro da camada (o mastro partido leva a vela junto). */
export function noLugarComEixo(caixa: CantoETamanho, [ex, ey]: readonly [number, number]): CSSProperties {
  return { ...noLugar(caixa), transformOrigin: `${(((ex - caixa[0]) / caixa[2]) * 100).toFixed(2)}% ${(((ey - caixa[1]) / caixa[3]) * 100).toFixed(2)}%` }
}

export const medidasDo = (barco: DesenhoDoBarco): MedidasDoBarco => MEDIDAS_DOS_BARCOS[barco]

/** O quanto o mastro partido tomba, em graus, e o leme solto pende. */
export const TOMBO_DO_MASTRO = -24
export const LEME_SOLTO = { giro: 16, dx: -26, dy: 58 }

function girado([ex, ey]: readonly [number, number], { x, y }: Ponto, graus: number): Ponto {
  const r = (graus * Math.PI) / 180
  return { x: ex + (x - ex) * Math.cos(r) - (y - ey) * Math.sin(r), y: ey + (x - ex) * Math.sin(r) + (y - ey) * Math.cos(r) }
}

const meioDe = ([x, y, l, a]: CantoETamanho): Ponto => ({ x: x + l / 2, y: y + a / 2 })
const canto = ([x, y, l, a]: CantoETamanho, fx: number, fy: number): Ponto => ({ x: x + l * fx, y: y + a * fy })
const entre = (de: Ponto, para: Ponto, quantos: number): Ponto[] => Array.from({ length: quantos }, (_, i) => ({ x: de.x + ((para.x - de.x) * i) / (quantos - 1), y: de.y + ((para.y - de.y) * i) / (quantos - 1) }))

/** Quanto do gesto que leva algo a pousar já andou, de 0 a 1: o primeiro ponto é só pegar. */
export const andado = (passos: number, total: number): number => Math.max(0, passos - 1) / Math.max(1, total - 1)

const CABO_DO_MASTRO = 300
/** A adriça corre rente ao mastro: a altura de cada puxada e o quanto ela fica longe dele. */
const PUXADA = 210
const DA_ADRICA_AO_MASTRO = 36
/** O giro do pavio, em volta do vidro. */
const RAIO_DO_PAVIO = 78

/** Pega onde a peça espera, larga no lugar dela, uma de cada vez. */
const idas = (barco: DesenhoDoBarco, obra: ObraDoBarco): Ponto[] => partesDaCarga(barco, obra).flatMap(({ casa, espera }) => [{ x: casa.x + espera.dx, y: casa.y + espera.dy }, casa])

/** Os pontos do gesto, na ordem. A quantidade de cada um é a de `GESTO_DA_OBRA` (o teste confere). */
export function pontosDaObra(barco: DesenhoDoBarco, obra: ObraDoBarco): Ponto[] {
  const { camadas, pivos, medidas } = medidasDo(barco)
  switch (obra) {
    case 'casco':
      return [canto(camadas.remendo, 0.1, 0.2), canto(camadas.remendo, 0.9, 0.2), canto(camadas.remendo, 0.9, 0.82), canto(camadas.remendo, 0.1, 0.82)]
    case 'conves':
      return entre(canto(camadas['conves-novo'], 0.06, 0.24), canto(camadas['conves-novo'], 0.94, 0.62), 5)
    case 'vela': {
      const [x, y] = medidas.rasgo
      return Array.from({ length: 6 }, (_, i) => ({ x: x + (i % 2 === 0 ? -42 : 42), y: y - 60 + i * 24 }))
    }
    case 'mastro': {
      const ponta = { x: pivos.mastro[0], y: Math.max(medidas.topo + 60, pivos.mastro[1] - CABO_DO_MASTRO) }
      return Array.from({ length: 4 }, (_, i) => girado(pivos.mastro, ponta, TOMBO_DO_MASTRO * (1 - i / 3)))
    }
    case 'leme': {
      const fim = meioDe(camadas.leme)
      const comeco = girado(pivos.leme, fim, LEME_SOLTO.giro)
      return entre({ x: comeco.x + LEME_SOLTO.dx, y: comeco.y + LEME_SOLTO.dy }, fim, 3)
    }
    case 'amarras': {
      // Do cunho do barco ao cabeço, uma volta nele e o aperto.
      const [cx, cy] = medidas.cabeco
      const [px, py] = medidas.cunho
      return [{ x: px, y: py + 30 }, { x: cx - 62, y: cy - 34 }, { x: cx, y: cy + 62 }, { x: cx + 52, y: cy - 10 }, { x: cx - 10, y: cy - 66 }]
    }
    case 'reforco':
      return [0.07, 0.24, 0.41, 0.58, 0.75, 0.92].map((f) => canto(camadas.reforco, f, 0.3 + 0.24 * Math.sin(Math.PI * f)))
    case 'velaMaior': {
      // A mão desce com a adriça, sobe, desce de novo; no fim, o nó no pé do mastro.
      const [mastro, pe] = pivos.mastro
      const x = mastro + DA_ADRICA_AO_MASTRO
      const baixo = { x, y: pe - 84 }
      return [...Array.from({ length: PUXADAS_DA_VELA }, () => [{ x, y: baixo.y - PUXADA }, baixo]).flat(), { x: mastro - DA_ADRICA_AO_MASTRO, y: pe - 30 }]
    }
    case 'remos':
    case 'porao':
      return idas(barco, obra)
    case 'cabine':
      return [0.88, 0.6, 0.26].flatMap((alto) => [canto(camadas.cabine, 0.14, alto), canto(camadas.cabine, 0.84, alto)])
    case 'canhao': {
      const fim = meioDe(camadas.canhao)
      return entre({ x: fim.x - 170, y: fim.y - 26 }, fim, 3)
    }
    case 'lanterna': {
      const vidro = canto(camadas.lanterna, 0.6, 0.35)
      return [...idas(barco, obra), { x: vidro.x - RAIO_DO_PAVIO, y: vidro.y + 12 }, { x: vidro.x, y: vidro.y - RAIO_DO_PAVIO }, { x: vidro.x + RAIO_DO_PAVIO, y: vidro.y + 12 }]
    }
    case 'figura':
      return [...idas(barco, obra), canto(camadas.figura, 0.25, 0.85), canto(camadas.figura, 0.6, 0.18)]
  }
}

/** Onde o material se solta (e se toca) no barco: o meio dos pontos da obra. */
export function lugarDaObra(barco: DesenhoDoBarco, obra: ObraDoBarco): Ponto {
  const { pivos, camadas } = medidasDo(barco)
  // Com o mastro tombado o meio da vela anda, e o do mastro é a quebra: ali é que se põe a tala.
  if (obra === 'mastro') return { x: pivos.mastro[0], y: pivos.mastro[1] - 20 }
  // O gesto destas começa no gancho ou no mastro: o material se solta onde a melhoria vai ficar.
  if (obra === 'lanterna') return canto(camadas.lanterna, 0.6, 0.35)
  if (obra === 'velaMaior') return meioDe(camadas['vela-maior'])
  if (obra === 'porao' || obra === 'figura') return meioDe(camadas[obra])
  // Para o lado do convés: no navio, o meio da cabine cai debaixo do gancho, onde se pega a carga das outras.
  if (obra === 'cabine') return canto(camadas.cabine, 0.9, 0.62)
  // Os rebites e os remos tomam o costado inteiro: um fica na proa e o outro na popa, para um lugar não cobrir o outro.
  if (obra === 'remos') return canto(camadas.remos, 0.3, 0.2)
  if (obra === 'reforco') return canto(camadas.reforco, 0.86, 0.3)
  const pontos = pontosDaObra(barco, obra)
  const soma = pontos.reduce((s, p) => ({ x: s.x + p.x, y: s.y + p.y }), { x: 0, y: 0 })
  return { x: soma.x / pontos.length, y: soma.y / pontos.length }
}

/** O lado do alvo redondo sobre o barco: cabe no dedo com o quadro a 1000 px de tela. */
export const LADO_DO_ALVO = 92

/** A folha da lista, dentro das tachas. */
export const FOLHA: CantoETamanho = [1206, 112, 344, 764]
