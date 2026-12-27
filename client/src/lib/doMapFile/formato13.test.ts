/**
 * O FORMATO 13 DO MAPA (26/12/2026): o fundo da cena sobrevive a salvar e abrir (qual é, a altura, a cor, a hora e o ajuste
 * fino) e grava o 13, para o app de antes abrir só para leitura em vez de apagar a escolha. As três vistas do alto sem cor
 * nem hora continuam gravando como antes.
 */
import { expect, it } from 'vitest'
import type { MapData } from '../../types/map'
import { FUNDOS_DA_CENA, type LadoDeFora } from '../../types/mapa/vista'
import { createEmptyMap } from '../mapFactory'
import { deserializeMap, serializeMap } from '../mapFile'

const gravar = (ladoDeFora: LadoDeFora | undefined): string => {
  const mapa: MapData = createEmptyMap('m_porto', 'Porto', 640, 640, 64)
  return serializeMap(ladoDeFora === undefined ? mapa : { ...mapa, ladoDeFora })
}
const formatoGravado = (texto: string): unknown => JSON.parse(texto).versaoDoFormato

it('cada fundo da cena volta igual depois de salvar e abrir, e grava o formato 13', () => {
  for (const paisagem of FUNDOS_DA_CENA) {
    const fundo: LadoDeFora = { paisagem, altura: 'rente', cor: '#3a7f5c', hora: 'noite', fino: { tamanho: 120, desfoque: 2, escuro: 30 }, noEscuro: false }
    const texto = gravar(fundo)
    expect(formatoGravado(texto), paisagem).toBe(13)
    expect(deserializeMap(texto).ladoDeFora, paisagem).toEqual(fundo)
  }
})

it('a vista do alto de antes grava como antes; cor torta, hora torta e "rente" nela não entram', () => {
  const antiga: LadoDeFora = { paisagem: 'mar', altura: 'alta' }
  expect(formatoGravado(gravar(antiga))).toBeUndefined()
  expect(deserializeMap(gravar(antiga)).ladoDeFora).toEqual(antiga)
  expect(formatoGravado(gravar({ ...antiga, hora: 'tarde' }))).toBe(13)
  expect(formatoGravado(gravar({ ...antiga, noEscuro: true }))).toBe(13)
  const torto = JSON.parse(gravar(antiga))
  torto.ladoDeFora = { paisagem: 'mar', altura: 'rente', cor: 'url(x)', hora: 'madrugada' }
  expect(deserializeMap(JSON.stringify(torto)).ladoDeFora).toEqual({ paisagem: 'mar', altura: 'media' })
})
