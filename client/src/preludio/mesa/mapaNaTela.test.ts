/**
 * O MAPA QUE FICA NA MEMÓRIA (24/12/2026): voltar ao menu não esvazia as lojas
 * do editor, e o programa nasce com um "Mapa sem título" nelas. Nem um nem
 * outro é um mapa aberto: a mesa diz que não há mapa, e o Prelúdio oferece
 * escolher um. Dados inventados (o repositório é público).
 */
import { beforeEach, expect, it } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import { useAdventureStore } from '../../stores/adventureStore'
import { useMapStore } from '../../stores/mapStore'
import { estadoDaMesaAgora, itensNaMesaAgora } from '../janela/mesaDoPreludio'
import { porSecaoNaMesa } from '../janela/porNaMesa'
import { contarMapaNaTela } from './mapaNaTela'
import { mesaDaTela } from './mesaAgora'

const CAIS = 'C:/appdata/maps/map_cais/map.json'
const comPinoLigado = () => {
  const mapa = createEmptyMap('map_cais', 'Cais', 30, 20, 64)
  return { ...mapa, pins: [{ id: 'pin-1', x: 1, y: 1, kind: 'exclamacao' as const, description: '', image: null, fonte: { verbeteId: 'vb1', formaId: 'f1', secaoId: 's1', verbete: 'Doca', secao: 'Texto' } }] }
}

beforeEach(() => {
  useAdventureStore.getState().reset()
  useMapStore.getState().loadMap(comPinoLigado())
})

it('só conta como aberto o mapa que está na tela do editor; no menu a mesa diz que não há mapa e recusa o "Pôr no mapa" com o motivo', async () => {
  contarMapaNaTela(true, CAIS)
  expect(estadoDaMesaAgora().mapa).toEqual({ nome: 'Cais', chave: 'map_cais' })
  expect(itensNaMesaAgora()).toHaveLength(1)

  contarMapaNaTela(false, CAIS)
  expect(estadoDaMesaAgora()).toEqual({ mapa: null, cena: null, pino: null })
  expect(itensNaMesaAgora()).toEqual([])
  expect(await porSecaoNaMesa(1, { verbeteId: 'vb1', formaId: 'f1', secaoId: 's1' }, 'exclamacao')).toMatch(/^Nenhum mapa aberto/)

  // Mapa novo, ainda sem arquivo: está na tela, mas não há o que ligar.
  contarMapaNaTela(true, null)
  expect(estadoDaMesaAgora().mapa).toEqual({ nome: 'Cais', chave: null })
})

it('no Prelúdio de tela cheia: sem mapa salvo não oferece nada para ligar; com um, oferece o último, e nunca diz que ele está aberto', () => {
  const cena = { alvo: { chave: 'map_cais', sceneId: '' }, nome: 'Cais' }
  expect(mesaDaTela({ editor: false, caminho: null }, cena)).toEqual({ t: 'sem-mapa' })
  expect(mesaDaTela({ editor: false, caminho: CAIS }, cena)).toEqual({ t: 'ultimo', cena })
  expect(mesaDaTela({ editor: true, caminho: null }, cena)).toEqual({ t: 'sem-salvar', nome: 'Cais' })
  expect(mesaDaTela({ editor: true, caminho: CAIS }, cena)).toEqual({ t: 'aberto', cena })
  expect(mesaDaTela({ editor: false, caminho: CAIS }, null)).toEqual({ t: 'sem-mapa' })
})
