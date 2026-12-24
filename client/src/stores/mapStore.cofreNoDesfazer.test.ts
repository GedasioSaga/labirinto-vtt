import { expect, it } from 'vitest'
import { comMaisUmErro, portaComFechadura } from '../lib/fechaduras/fechadura'
import type { Fechadura } from '../lib/fechaduras/tipos'
import { createEmptyMap } from '../lib/mapFactory'
import { mapaComObjetoAberto } from '../net/objetoNoHost'
import { mapaComPuzzle, type AppliedPuzzle } from '../net/puzzleNoHost'
import { progressoInicial } from '../puzzles/motor'
import type { DoorState, Prop, Wall } from '../types/map'
import { useMapStore } from './mapStore'

/**
 * A SENHA DO MESTRE E O ERRO DO JOGADOR (23/12/2026): o erro entra em todo passo do desfazer, mas só a conta dele; o Ctrl+Z
 * devolve a senha (ou o teclado) de antes, no cofre e na porta. E a cópia do cofre nasce fechada, sem os erros nem a trava.
 */

const TECLADO: Fechadura = { tipo: 'senha', dificuldade: 'normal', senha: '1887', dica: 'O farol', travaApos: 1, travaS: 60 }
const DISCO: Fechadura = { tipo: 'cofre', dificuldade: 'normal', combinacao: [5, 17, 30], travaApos: 1, travaS: 60 }
const AGORA = 1000

const loja = () => useMapStore.getState()
const cofre = (): Prop => {
  const [prop] = loja().map.props
  if (prop === undefined) throw new Error('sem o cofre')
  return prop
}
const conteudo = () => {
  const dentro = cofre().conteudo
  if (dentro === undefined) throw new Error('sem conteúdo')
  return dentro
}
const PORTA: DoorState = { open: false, locked: true, kind: 'normal', fechadura: TECLADO }
const daPorta = () => loja().map.walls[0]?.door?.fechadura

/** O erro que o host manda aplicar: a fechadura de agora com mais um. */
function errar(onde: Pick<AppliedPuzzle, 'fechadura' | 'fechaduraDoObjeto'>): void {
  loja().applyPlayerChange((map) => mapaComPuzzle(map, { desafioId: 'x', progresso: progressoInicial({ encaixes: [] }), mochilasDosBonecos: [], ...onde }))
}

it('o Ctrl+Z devolve a senha de antes mesmo com um erro no meio, no cofre e na porta; a cópia nasce fechada e limpa', () => {
  const guardado = { itens: [{ item: { nome: 'Rubi', itemId: 'item_rubi' }, quantidade: 1 }], moedas: 35, armadilha: null }
  const porta: Wall = { id: 'p1', x1: 0, y1: 0, x2: 50, y2: 0, blocksLight: true, blocksMove: true, door: PORTA }
  loja().loadMap({
    ...createEmptyMap('m', 'M', 20, 10, 50),
    walls: [porta],
    props: [{ id: 'c1', src: '', x: 125, y: 125, width: 50, height: 50, linkedMapPath: null, mobilia: 'cofre', conteudo: { ...guardado, fechadura: TECLADO } }],
  })

  // Do teclado para o disco, a jogadora erra o disco e o mestre desfaz.
  loja().updateProp('c1', { conteudo: { ...conteudo(), fechadura: DISCO } })
  errar({ fechaduraDoObjeto: { propId: 'c1', fechadura: comMaisUmErro(DISCO, AGORA) } })
  expect(conteudo().fechadura).toEqual({ ...DISCO, erros: 1, travadaAte: 61_000 })
  loja().undo()
  expect(conteudo().fechadura).toEqual({ ...TECLADO, erros: 1, travadaAte: 61_000 })
  loja().redo()

  // A porta: a senha trocada, o erro e o Ctrl+Z.
  const nova: Fechadura = { ...TECLADO, senha: '9999' }
  loja().setWallDoor('p1', portaComFechadura({ ...PORTA }, nova))
  errar({ fechadura: { wallId: 'p1', fechadura: comMaisUmErro(nova, AGORA) } })
  expect(daPorta()).toMatchObject({ senha: '9999', erros: 1 })
  loja().undo()
  expect(daPorta()).toMatchObject({ senha: '1887', erros: 1 })

  // Travado, e depois aberto pela Bia: as duas cópias levam o conteúdo e a combinação, e mais nada.
  const copiar = () => {
    loja().setSelection([{ kind: 'prop', id: 'c1' }])
    loja().duplicateSelected()
    return loja().map.props.at(-1)
  }
  expect(copiar()?.conteudo).toEqual({ ...guardado, fechadura: DISCO })
  loja().applyPlayerChange((map) => mapaComObjetoAberto(map, { propId: 'c1', por: 'Bia', em: 5, tokenId: 't1', efeito: null }))
  expect(conteudo().aberto).toEqual({ por: 'Bia', em: 5 })
  expect(copiar()?.conteudo).toEqual({ ...guardado, fechadura: DISCO })
  expect(conteudo().aberto?.por).toBe('Bia')
})
