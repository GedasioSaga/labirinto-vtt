import { describe, expect, it } from 'vitest'
import { MINIGAME_ALQUIMIA_PADRAO, type MinigameAlquimia } from '../minigames/alquimia/tipos'
import type { MapData } from '../types/map'
import { novoDesafio } from './desafios'
import { createEmptyMap } from './mapFactory'
import { deserializeMap, serializeMap } from './mapFile'
import { comVersaoDoFormato } from './versaoDoFormato'

/**
 * A MESA DE ALQUIMIA NO ARQUIVO (docs/design/alquimia/ENCAIXE.md, teste 3): o mapa que não a usa continua gravando os mesmos
 * bytes, e o que usa volta igual. O caso da campanha inteira mora em `campanhaInteira.idaEVolta.test.ts`.
 */

const MESA: MapData['props'][number] = { id: 'o_mesa', src: '', x: 256, y: 256, width: 128, height: 64, linkedMapPath: null, mobilia: 'mesaDeAlquimia' }
const mapaComMesa = (): MapData => ({ ...createEmptyMap('m1', 'Laboratório', 1024, 1024, 64), props: [MESA] })
const comDesafio = (minigame: Partial<MinigameAlquimia>): MapData => ({
  ...mapaComMesa(),
  desafios: [{ ...novoDesafio('d_alquimia', 'alquimia', { tipo: 'objeto', propId: MESA.id }), nome: 'Bancada da Erva', nomeProprio: true, minigame: { ...MINIGAME_ALQUIMIA_PADRAO, ...minigame } }],
})

describe('a mesa de alquimia no arquivo do mapa', () => {
  it('mapa sem alquimia grava os mesmos bytes de antes, com o formato de antes', () => {
    const vazio = createEmptyMap('m1', 'Laboratório', 1024, 1024, 64)
    const texto = serializeMap(vazio)
    expect(texto).not.toContain('alquimia')
    expect(serializeMap(deserializeMap(texto))).toBe(texto)
    // A mesa sem o desafio é só um móvel: não sobe a versão do formato, e o app de antes abre.
    expect(comVersaoDoFormato(mapaComMesa()).versaoDoFormato).toBeUndefined()
    // Com o desafio, sobe: o app de antes o perderia ao gravar.
    expect(comVersaoDoFormato(comDesafio({})).versaoDoFormato).toBe(8)
  })

  it('mapa com alquimia vai e volta igual, com cada escolha do mestre', () => {
    const mapa = comDesafio({ npc: 'Dona Erva', fala: 'Mão leve.', dificuldade: 'dificil', jogarOPreparo: false, receitas: ['antidoto'] })
    const volta = deserializeMap(serializeMap(mapa))
    expect(volta.desafios).toEqual(mapa.desafios)
    // A ordem dos campos é a do leitor; o que conta é nada sumir nem mudar.
    expect(JSON.parse(serializeMap(volta))).toEqual(JSON.parse(serializeMap(mapa)))
    expect(deserializeMap(serializeMap(comDesafio({}))).desafios).toEqual(comDesafio({}).desafios)
    // A mesa que já estava no mapa segue em "Só receitas"; a que se liga hoje nasce Livre, e volta Livre.
    expect(deserializeMap(serializeMap(comDesafio({}))).desafios?.[0]?.minigame).not.toHaveProperty('livre')
    const nova: MapData = { ...mapaComMesa(), desafios: [novoDesafio('d_alquimia', 'alquimia', { tipo: 'objeto', propId: MESA.id })] }
    expect(deserializeMap(serializeMap(nova)).desafios?.[0]?.minigame).toMatchObject({ jogo: 'alquimia', livre: true })
  })
})
