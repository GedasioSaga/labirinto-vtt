/**
 * O PÓRTICO DETECTOR (28/12/2026): conta quem chega à linha dos postes ou a cruza, entre eles. Quem para em cima dispara uma vez só, e
 * quem sai de cima, nenhuma. Os pórticos e as fichas são sempre de um andar só: cada andar por vez está em `lib/fogFilter.detector.test.ts`.
 */
import { describe, expect, it } from 'vitest'
import { criarMovel } from '../lib/mobilia'
import type { Prop, RegionPoint } from '../types/map'
import { quemPassou, type FichaNoMapa } from './detectorDeMetais'

const G = 64
const casa = (x: number, y: number): RegionPoint => ({ x: x * G, y: y * G })
/** O pórtico no meio de (5, 5), com o vão de cima para baixo. */
const portico = (novos: Partial<Prop> = {}): Prop => ({ ...criarMovel('porticoDetector', casa(5, 5), G, 'portico'), mobiliaVersao: 'ligado', ...novos })
const ficha = (onde: RegionPoint, novos: Partial<FichaNoMapa> = {}): FichaNoMapa => ({ id: 'bia', ...onde, ...novos })
const passou = (props: readonly Prop[], de: RegionPoint, para: RegionPoint): string[] => quemPassou(props, [ficha(de)], [ficha(para)])

describe('quem passou pelo pórtico', () => {
  it('conta quem cruza entre os postes, e não quem passa ao lado nem quem anda rente à linha', () => {
    expect(passou([portico()], casa(5, 4.5), casa(5, 5.5))).toEqual(['portico'])
    expect(passou([portico()], casa(5.3, 6), casa(4.7, 4)), 'na diagonal e de volta').toEqual(['portico'])
    expect(passou([portico()], casa(6, 4.5), casa(6, 5.5)), 'ao lado').toEqual([])
    expect(passou([portico()], casa(5.6, 4.5), casa(5.6, 5.5)), 'por cima do poste').toEqual([])
    expect(passou([portico()], casa(3, 4), casa(7, 4)), 'rente').toEqual([])
    expect(passou([portico(), portico({ id: 'longe', x: 9 * G })], casa(5, 2), casa(5, 8)), 'só o do caminho').toEqual(['portico'])
  })

  it('girado 90 graus e esticado, o vão acompanha a peça', () => {
    const deLado = portico({ rotation: 90 })
    expect(passou([deLado], casa(4.5, 5), casa(5.5, 5))).toEqual(['portico'])
    expect(passou([deLado], casa(4.5, 6), casa(5.5, 6)), 'ao lado dele').toEqual([])
    const largo = portico({ width: 2.8 * G })
    expect(passou([largo], casa(6, 4.5), casa(6, 5.5))).toEqual(['portico'])
  })

  it('quem para em cima dispara uma vez, e sair de cima não dispara', () => {
    expect(passou([portico()], casa(5, 4), casa(5, 5))).toEqual(['portico'])
    expect(passou([portico()], casa(5, 5), casa(5, 5.1))).toEqual([])
    expect(passou([portico()], casa(5, 5), casa(5, 7))).toEqual([])
  })

  it('desligado ou oculto não dispara, nem com a ficha que acabou de aparecer ou de trocar de piso', () => {
    const [antes, depois] = [casa(5, 4.5), casa(5, 5.5)]
    expect(passou([portico({ mobiliaVersao: undefined })], antes, depois), 'desligado, como nasce').toEqual([])
    expect(passou([portico({ hidden: true })], antes, depois)).toEqual([])
    expect(passou([{ ...criarMovel('mesaDeEscritorio', casa(5, 5), G, 'outro'), mobiliaVersao: 'ligado' }], antes, depois), 'outro objeto').toEqual([])
    expect(quemPassou([portico()], [], [ficha(casa(5, 5))])).toEqual([])
    expect(quemPassou([portico()], [ficha(antes, { piso: 1 })], [ficha(depois)]), 'desceu a escada').toEqual([])
    const noPrimeiro = [[ficha(antes, { piso: 1 })], [ficha(depois, { piso: 1 })]] as const
    expect(quemPassou([portico({ piso: 1 })], ...noPrimeiro)).toEqual(['portico'])
    expect(quemPassou([portico()], ...noPrimeiro), 'o objeto que chega à jogadora vem sem o piso').toEqual(['portico'])
  })
})
