import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { alternarPreparoNestePc } from '../../lib/preparo/chave'
import { verbeteNovo } from '../../lib/preparo/enciclopedia'
import type { LigaFicha, Verbete } from '../../lib/preparo/tipos'
import { FORCA_PADRAO, novoPersonagem, type Personagem } from '../../lib/personagem'
import { SISTEMA_ONE_PIECE } from '../../lib/sistemaOnePiece'
import { abrirNoPreludio } from '../../preludio/janela/portaDaJanela'
import { useAdventureStore } from '../../stores/adventureStore'
import { contarSituacaoDosPinosLigados } from '../../stores/colocacaoDoPreludio'
import type { Token } from '../../types/map'
import { BonecoNoPreludio } from './BonecoNoPreludio'

/**
 * "ABRIR NO PRELÚDIO" NA FICHA DO BONECO: o mestre clica no boneco e chega à página daquela pessoa, por qualquer
 * dos caminhos que ligam os dois. O boneco sem ligação não ganha botão.
 */

vi.mock('../../preludio/janela/portaDaJanela', () => ({ abrirNoPreludio: vi.fn() }))
vi.mock('../../lib/vigiaDosPinosLigados', () => ({ lerPreludioParaAFicha: vi.fn() }))

const PASTA = 'pasta_ilha'

function verbete(id: string, titulo: string, fichas: LigaFicha[]): Verbete {
  return { ...verbeteNovo('personagem', titulo, { campanhas: [] }), id, liga: { fichas, cenas: [] } }
}

const VERBETES = [
  verbete('vb-posto', 'Vigia do Farol', []),
  verbete('vb-ficha', 'Capataz', [{ pastaId: PASTA, personagemId: 'pers-capataz' }]),
  verbete('vb-fora', 'De outra pasta', [{ pastaId: 'pasta_vizinha', personagemId: 'pers-vizinho' }]),
]

const ficha = (id: string): Personagem => ({ ...novoPersonagem(SISTEMA_ONE_PIECE, 'npc', id), id })
const boneco = (partes: Partial<Token>): Token => ({ id: 'tk', characterId: null, name: 'Boneco', x: 0, y: 0, size: 1, image: null, ...partes })

let onde: HTMLDivElement
let root: Root
const pastaDeAntes = useAdventureStore.getState().pasta

beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  window.localStorage.clear()
  alternarPreparoNestePc()
  const personagens = [ficha('pers-capataz'), { ...ficha('pers-capataz-2'), combate: { forca: FORCA_PADRAO, modeloId: 'pers-capataz' } }, ficha('pers-vizinho')]
  useAdventureStore.setState({ pasta: { chave: 'ilha', pastaId: PASTA, nome: 'Ilha', proprio: false, sistemaDeRpg: SISTEMA_ONE_PIECE.id, personagens } })
  contarSituacaoDosPinosLigados(true, new Map(), [], new Map(VERBETES.map((um) => [um.id, um])))
  onde = document.createElement('div')
  document.body.appendChild(onde)
  root = createRoot(onde)
})

afterEach(() => {
  act(() => root.unmount())
  onde.remove()
  window.localStorage.clear()
  useAdventureStore.setState({ pasta: pastaDeAntes })
  contarSituacaoDosPinosLigados(false, new Map())
})

/** A página que o botão da ficha abre; `null` = não há botão. */
function abre(partes: Partial<Token>): string | null {
  vi.mocked(abrirNoPreludio).mockClear()
  act(() => root.render(<BonecoNoPreludio token={boneco(partes)} />))
  const botao = [...onde.querySelectorAll('button')].find((um) => um.textContent === 'Abrir no Prelúdio')
  if (botao === undefined) return null
  act(() => botao.click())
  const foco = vi.mocked(abrirNoPreludio).mock.calls[0]?.[0]
  return foco !== undefined && 'verbeteId' in foco ? foco.verbeteId : 'nada'
}

it('abre a página certa por cada caminho que liga o boneco ao verbete, e só por eles', () => {
  // Posto pelo Prelúdio, mesmo sem ficha.
  expect(abre({ nomeDoVerbete: 'vb-posto' })).toBe('vb-posto')
  expect(onde.textContent).toContain('Vigia do Farol')
  // Posto pela ficha do Livro; e a cópia dela (o segundo do mesmo NPC).
  expect(abre({ characterId: 'pers-capataz' })).toBe('vb-ficha')
  expect(abre({ characterId: 'pers-capataz-2' })).toBe('vb-ficha')
  // O nome público escrito à mão solta o nome do verbete, e a ficha continua dizendo quem é.
  expect(abre({ characterId: 'pers-capataz', publicName: 'Homem do cais' })).toBe('vb-ficha')
  // O verbete do nome foi apagado de vez: vale a ficha.
  expect(abre({ nomeDoVerbete: 'vb-apagado', characterId: 'pers-capataz' })).toBe('vb-ficha')
  // Sem ligação: boneco solto, ficha ligada em outra pasta e verbete que já não existe.
  expect(abre({})).toBeNull()
  expect(abre({ characterId: 'pers-vizinho' })).toBeNull()
  expect(abre({ nomeDoVerbete: 'vb-apagado' })).toBeNull()
})
