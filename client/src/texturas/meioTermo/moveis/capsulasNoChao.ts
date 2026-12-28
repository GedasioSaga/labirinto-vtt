/**
 * CÁPSULAS NO CHÃO (lote M7 da Cidade viva, 28/12/2026): os estojos vazios que a arma joga para o lado. Todos do mesmo tamanho,
 * deitados cada um para um lado, com a boca escura de um lado e o aro do outro. Nenhuma bala inteira.
 *
 * O estojo de verdade tem 1,9 cm, menos de um px na mesa: aqui ele tem 0,14 casa, o menor tamanho em que ainda se conta quantos
 * são. A posição estica com a pegada; o estojo não. Rente ao chão, só com a sombra curta de cada um. Sem material no painel. As
 * outras versões moram em `versoes/capsulasNoChaoVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { ESCURO_NEUTRO } from './apoioDaPericia'
import { levada, porNoLugar } from './apoioDosCaixotes'
import { liso, luzNaCoisa, noLugar } from './apoioDosLivrosEPapeis'
import { G, type MontarMovel } from './contexto'
import { caixa, elipse, type Ponto } from './formas'
import { contato } from './motor'

/** A pegada de partida (px): 0,8 x 0,5 casa. */
const PEGADA: Ponto = [0.8 * G, 0.5 * G]
const LATAO: Rgb = [0xc6, 0xa1, 0x5e]
const LATAO_DO_ARO: Rgb = [0xa8, 0x86, 0x4e]
const BOCA: Rgb = [0x5a, 0x4c, 0x3e]
/** O estojo (px): meio comprimento, meio calibre. */
const MEIO = 3.9
const CALIBRE = 1.55

/** Onde está cada estojo, em frações da meia pegada, e o giro (radianos). */
export type Estojo = readonly [x: number, y: number, ang: number]

const SEIS: readonly Estojo[] = [
  [-0.68, -0.34, 0.5],
  [-0.2, 0.52, -0.9],
  [-0.06, -0.56, 2.7],
  [0.34, 0.06, 1.25],
  [0.74, -0.42, -0.25],
  [0.72, 0.6, 3.6],
]

export function montarEstojos(estojos: readonly Estojo[]): MontarMovel {
  return (c, cena) => {
    cena.corDoPiso = ESCURO_NEUTRO
    const k = Math.min(c.w / PEGADA[0], c.h / PEGADA[1])
    estojos.forEach(([fx, fy, ang], i) => {
      const lugar = { x: fx * (c.hw - 2 * k), y: fy * (c.hh - 2 * k), ang }
      const por = porNoLugar(c, cena, lugar)
      const luz = luzNaCoisa(c.giro, ang)[1]
      const corpo = caixa(-MEIO * k, -CALIBRE * k, MEIO * k, CALIBRE * k, 0.5 * k)
      cena.sombras.push(contato(levada(corpo, lugar), 0.34), { forma: levada(corpo, lugar), z: 2.4 * k, forca: 0.34 })
      por(corpo, liso(LATAO), {
        tabua: 0, bisel: 0, contorno: 0.36, semente: 10 + i,
        textura: noLugar(lugar, (_px, py, s) => {
          // O cilindro: o risco de luz do lado da janela e a barriga escura do outro.
          const v = py / (CALIBRE * k)
          s[3] += 0.34 * Math.exp(-(((v + luz * -0.62) / 0.3) ** 2)) - 0.16 * v * v
        }),
      })
      por(caixa(-MEIO * k, -(CALIBRE + 0.2) * k, (-MEIO + 0.9) * k, (CALIBRE + 0.2) * k, 0.3 * k), liso(LATAO_DO_ARO), { tabua: 0, bisel: 0, contorno: 0.3, semente: 30 + i })
      por(elipse((MEIO - 0.25) * k, 0, 0.75 * k, (CALIBRE - 0.2) * k), liso(BOCA), { tabua: 0, bisel: 0, contorno: 0, semente: 50 + i })
    })
  }
}

export const montarCapsulasNoChao = montarEstojos(SEIS)
