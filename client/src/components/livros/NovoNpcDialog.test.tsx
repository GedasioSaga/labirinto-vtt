import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { armasDe, limiteDeArmas } from '../../lib/batalha/leituraDaFicha'
import { novoPersonagem, type Personagem } from '../../lib/personagem'
import { SISTEMA_ONE_PIECE } from '../../lib/sistemaOnePiece'

/**
 * "DAR FICHA" troca os números e as técnicas do NPC de cenário, nunca o que é
 * da pessoa (bug 3, caça de 22/12/2026): o taverneiro com a chave do porão e
 * 300 moedas saía do cenário de mãos vazias, sem aviso. O disco é de mentira.
 */

vi.mock('@tauri-apps/api/core', () => ({ isTauri: () => true, invoke: vi.fn(), convertFileSrc: (caminho: string) => caminho }))

const { NovoNpcDialog } = await import('./NovoNpcDialog')
const { useMundoDoLivroStore } = await import('../../stores/mundoDoLivroStore')

/** O que é do taverneiro, e não da ficha de batalha dele. */
const DELE = {
  moedas: 300,
  documentos: [{ docId: 'doc_1', titulo: 'Planta do porão', papel: 'carta', em: 1, origem: { tipo: 'mestre', nome: 'o mestre' } }] as unknown as Personagem['documentos'],
  condicoes: [{ id: 'c1', condicao: 'envenenado' }] as unknown as Personagem['condicoes'],
  caracteristicas: [{ id: 'k1', tipo: 'cegueira' }] as unknown as Personagem['caracteristicas'],
  dono: 'conta_ana',
  nomeDoJogador: 'Ana',
  notaDoMestre: 'Sabe do porão.',
  descricao: 'Dono da taverna do cais.',
}
const CHAVE = { id: 'v1', nome: 'Chave do porão' }
const TAVERNEIRO: Personagem = { ...novoPersonagem(SISTEMA_ONE_PIECE, 'npc', 'Taverneiro'), ...DELE, id: 'npc1', soCenario: true, recursos: {}, maximos: {}, mochila: [CHAVE] }
const GUARDA: Personagem = { ...novoPersonagem(SISTEMA_ONE_PIECE, 'npc', 'Guarda'), id: 'guarda', combate: { forca: 1 }, moedas: 10, mochila: [{ id: 'v2', nome: 'Lança' }] }

let disco: Personagem[] = []
let host: HTMLDivElement
let root: Root

beforeAll(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
})

beforeEach(() => {
  disco = [TAVERNEIRO, GUARDA]
  useMundoDoLivroStore.setState({
    aberto: { sistemaId: 'sis', pastaId: 'pasta_1', origem: 'inicio' },
    mudar: async (mudanca) => {
      disco = mudanca([...disco])
    },
  })
  host = document.body.appendChild(document.createElement('div'))
  root = createRoot(host)
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

/** Abre "Dar ficha" para o primeiro da lista, escolhe o começo e confirma; devolve a ficha gravada. */
async function darFicha(comeco: string): Promise<Personagem> {
  act(() => root.render(<NovoNpcDialog modo={{ tipo: 'darFicha', personagem: disco[0] }} sistema={SISTEMA_ONE_PIECE} personagens={disco} onClose={() => undefined} onFeito={() => undefined} />))
  const seletor = document.querySelector('select')
  if (seletor === null) throw new Error('sem o seletor do começo')
  await act(async () => {
    seletor.value = comeco
    seletor.dispatchEvent(new Event('change', { bubbles: true }))
  })
  await act(async () => {
    document.querySelector('form')?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  })
  return disco[0]
}

describe('Dar ficha ao NPC de cenário', () => {
  it('com a ficha mínima ele entra na batalha com tudo o que era dele', async () => {
    const ficha = await darFicha('minima')
    expect([ficha.id, ficha.soCenario, ficha.maximos.hp]).toEqual(['npc1', undefined, 300])
    expect(ficha).toMatchObject({ ...DELE, mochila: [CHAVE] })
  })

  it('com a ficha de um modelo, a chave dele fica e as armas do modelo entram junto', async () => {
    const ficha = await darFicha('modelo:guarda')
    expect(ficha.combate?.modeloId).toBe('guarda')
    expect(document.body.textContent, 'a descrição é a única coisa dele que sai, e a janela diz').toContain('A descrição que Taverneiro tem hoje dá lugar à do modelo.')
    expect([ficha.moedas, ficha.mochila?.map((vaga) => vaga.nome)]).toEqual([300, ['Chave do porão', 'Lança']])
  })

  it('com a ficha de um modelo já armado, a arma dele entra guardada: a luta é com a do modelo, dentro do "Armas por batalha"', async () => {
    const naMao = (id: string, nome: string, dano: string) => ({ id, nome, tipo: 'corpo' as const, equipado: true as const, armaPadrao: true as const, regra: { ataque: { dano, soma: [], acao: 'Ação Simples' as const, alvos: 1 } } })
    disco = [
      { ...TAVERNEIRO, mochila: [CHAVE, naMao('v3', 'Faca de cozinha', '10')] },
      { ...GUARDA, escolhas: { armasPorBatalha: '1 arma' }, mochila: [naMao('v2', 'Lança', '120')] },
    ]
    const ficha = await darFicha('modelo:guarda')
    expect([armasDe(ficha).map((arma) => arma.nome), limiteDeArmas(ficha)]).toEqual([['Lança'], 1])
    expect(ficha.mochila?.map((vaga) => [vaga.nome, vaga.equipado, vaga.armaPadrao])).toEqual([
      ['Chave do porão', undefined, undefined],
      ['Faca de cozinha', undefined, undefined],
      ['Lança', true, true],
    ])
  })
})
