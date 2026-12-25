import { expect, it } from 'vitest'
import type { Ponto } from '../../lib/preparo/posicoesDaTeia'
import type { SetaDoFluxo } from '../../lib/preparo/tipos'
import { ControleDaFolha } from './controleDaFolha'

/** A folha como o React a deixa: uma peça para cada caixa, uma linha e um escrito para cada seta. */
function folha(setas: readonly SetaDoFluxo[], lugares: ReadonlyMap<string, Ponto>) {
  const mundo = document.createElement('div')
  const peca = (nome: string, id: string, tipo = 'div') => {
    const elemento = tipo === 'path' ? document.createElementNS('http://www.w3.org/2000/svg', 'path') : document.createElement(tipo)
    elemento.setAttribute(`data-${nome}`, id)
    mundo.append(elemento)
  }
  for (const id of lugares.keys()) peca('caixa', id)
  for (const { id, rotulo } of setas) {
    peca('seta', id, 'path')
    if (rotulo !== '') peca('rotulo', id)
  }
  const controle = new ControleDaFolha(document.createElement('div'), mundo, () => undefined)
  controle.ligar(setas, lugares)
  const linhas = () => setas.map(({ id }) => mundo.querySelector(`[data-seta="${id}"]`)?.getAttribute('d'))
  const escritos = () => setas.map(({ id }) => mundo.querySelector<HTMLElement>(`[data-rotulo="${id}"]`)?.style.transform)
  return { controle, linhas, escritos }
}

it('depois do Arrumar, cada escrito fica na seta dele como se a folha tivesse aberto assim', () => {
  const setas = [
    { id: 's1', de: 'escolha', para: 'barco', rotulo: 'se confiarem no capitão' },
    { id: 's2', de: 'escolha', para: 'beco', rotulo: 'se fugirem pela cidade' },
  ]
  const lugares = (barco: number, beco: number) => new Map([['escolha', { x: 0, y: 0 }], ['barco', { x: barco, y: 184 }], ['beco', { x: beco, y: 184 }]])
  const { controle, linhas, escritos } = folha(setas, lugares(-130, 130))
  controle.levar(lugares(130, -130), null, false)
  const aberta = folha(setas, lugares(130, -130))
  expect(escritos()).toEqual(aberta.escritos())
  expect(linhas()).toEqual(aberta.linhas())
})

it('numa folha grande, mexer numa caixa depois do Arrumar não volta a pôr as outras setas atrás de ninguém', async () => {
  const ids = Array.from({ length: 80 }, (_, i) => `c${i}`)
  const setas = ids.slice(2).map((para, i) => ({ id: `s${i}`, de: `c${i}`, para, rotulo: '' }))
  const lugares = (y: number) => new Map(ids.map((id, i) => [id, { x: 0, y: y + i * 184 }]))
  const { controle, linhas } = folha(setas, lugares(500))
  controle.levar(lugares(0), null, false)
  const arrumada = linhas()
  controle.arrastar('c79', { x: 40, y: 79 * 184 })
  await new Promise((pronto) => requestAnimationFrame(pronto))
  expect(linhas().slice(0, 60)).toEqual(arrumada.slice(0, 60))
})
