/**
 * ONDE FICA CADA COISA NO ESTALEIRO (25/12/2026), em px do quadro de 1600 x 1000. Os retângulos das camadas e os eixos vêm do
 * estúdio (`medidas.ts`, feito por `pos_barco.py`); daqui saem os pontos de cada gesto e o lugar onde se solta o material.
 */
import type { CSSProperties } from 'react'
import type { DesenhoDoBarco, ObraDoBarco } from '../tipos'
import type { Ponto } from './gesto'
import { MEDIDAS_DOS_BARCOS, type CantoETamanho, type MedidasDoBarco } from './medidas'

export const LARGURA = 1600
export const ALTURA = 1000

export const emCqw = (px: number): string => `${((px / LARGURA) * 100).toFixed(3)}cqw`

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
      return [0.08, 0.36, 0.64, 0.92].map((f) => canto(camadas.reforco, f, 0.3 + 0.24 * Math.sin(Math.PI * f)))
    case 'velaMaior': {
      const { x } = meioDe(camadas['vela-maior'])
      const [, y, , a] = camadas['vela-maior']
      return entre({ x, y: y + a * 0.94 }, { x, y: y + a * 0.16 }, 4)
    }
    case 'remos':
      return [0.2, 0.42, 0.64, 0.88].map((f) => canto(camadas.remos, f, 0.2))
    case 'porao':
      return [canto(camadas.porao, 0.2, 0.55), canto(camadas.porao, 0.8, 0.55), canto(camadas.porao, 0.5, 0.2)]
    case 'cabine':
      return [canto(camadas.cabine, 0.12, 0.88), canto(camadas.cabine, 0.12, 0.3), canto(camadas.cabine, 0.88, 0.3), canto(camadas.cabine, 0.88, 0.88)]
    case 'canhao': {
      const fim = meioDe(camadas.canhao)
      return entre({ x: fim.x - 170, y: fim.y - 26 }, fim, 3)
    }
    case 'lanterna':
      return [canto(camadas.lanterna, 0.6, 0.35)]
    case 'figura':
      return [canto(camadas.figura, 0.25, 0.85), canto(camadas.figura, 0.35, 0.45), canto(camadas.figura, 0.7, 0.2)]
  }
}

/** Onde o material se solta (e se toca) no barco: o meio dos pontos da obra. */
export function lugarDaObra(barco: DesenhoDoBarco, obra: ObraDoBarco): Ponto {
  const { pivos, camadas } = medidasDo(barco)
  // Com o mastro tombado o meio da vela anda, e o do mastro é a quebra: ali é que se põe a tala.
  if (obra === 'mastro') return { x: pivos.mastro[0], y: pivos.mastro[1] - 34 }
  if (obra === 'lanterna') return canto(camadas.lanterna, 0.6, 0.35)
  const pontos = pontosDaObra(barco, obra)
  const soma = pontos.reduce((s, p) => ({ x: s.x + p.x, y: s.y + p.y }), { x: 0, y: 0 })
  return { x: soma.x / pontos.length, y: soma.y / pontos.length }
}

/** O lado do alvo redondo sobre o barco: cabe no dedo com o quadro a 1000 px de tela. */
export const LADO_DO_ALVO = 92

/** A folha da lista, dentro das tachas. */
export const FOLHA: CantoETamanho = [1206, 112, 356, 764]
