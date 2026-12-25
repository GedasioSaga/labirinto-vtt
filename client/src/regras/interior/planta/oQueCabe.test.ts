import { expect, it } from 'vitest'
import { gradeDaSala } from '../gradeDaSala'
import { retangulo, salaDeProva } from '../salasDeProva.fixture'
import { ladoDaPorta, portaPrincipal } from '../zonas'
import type { PadraoDaZona } from '../../../types/mapa/epoca'
import { gerarPlantas } from './gerador'
import { oQueCabe, PLANTAS_PARA_ESCOLHER } from './oQueCabe'
import { programaDaCasa, type TipoDeCasa } from './programa'
import { arestasDasPortas } from './vaoDaPorta'

/*
 * O QUE CABE (24/12/2026): o apartamento médio de 8x8 não dá planta nenhuma. A tela diz o tamanho em que ele cabe e oferece
 * o que serve nesta casa, e os dois têm de dar plantas de verdade.
 */

const PORTA_EMBAIXO = 2

/** A coluna da porta da rua, contada da esquerda: a mesma na casa de 8 e na maior. */
const COLUNA_DA_PORTA = 3

function casaDe(largura: number, altura: number) {
  const { mapa, salaId } = salaDeProva({ nome: 'casa', pontos: retangulo(largura, altura), portas: [{ aresta: PORTA_EMBAIXO, casa: largura - 1 - COLUNA_DA_PORTA }] })
  const grade = gradeDaSala(mapa, salaId)
  const principal = grade === null ? undefined : portaPrincipal(grade)
  const lado = grade === null || principal === undefined ? undefined : ladoDaPorta(grade, principal.ancora)
  if (grade === null || principal === undefined || lado === undefined) throw new Error('casa sem grade')
  const entrada = { casa: principal.ancora, lado, ...arestasDasPortas(grade) }
  const quantas = (tipo: TipoDeCasa, padrao: PadraoDaZona = 'medio'): number => {
    const programa = programaDaCasa(tipo, 'moderno', padrao, largura * altura)
    return programa === null ? 0 : gerarPlantas(grade, { entrada, programa, vez: 1 }).plantas.length
  }
  return { grade, entrada, quantas }
}

it('a casa pequena demais para o apartamento ganha o tamanho em que ele cabe e o que serve nela', () => {
  const casa = casaDe(8, 8)
  expect(casa.quantas('apartamento')).toBeLessThan(PLANTAS_PARA_ESCOLHER)
  const { casa: medida, tamanho, serve } = oQueCabe({ ...casa, tipo: 'apartamento', epoca: 'moderno', padrao: 'medio', vez: 1 })
  expect(medida).toEqual({ largura: 8, altura: 8 })
  if (tamanho === null || serve === null) throw new Error('nada cabe')
  expect(casaDe(tamanho.largura, tamanho.altura).quantas('apartamento')).toBeGreaterThanOrEqual(PLANTAS_PARA_ESCOLHER)
  expect(casa.quantas(serve.tipo, serve.padrao)).toBeGreaterThanOrEqual(PLANTAS_PARA_ESCOLHER)
}, 60_000)
