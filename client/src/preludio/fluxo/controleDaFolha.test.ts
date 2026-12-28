import { afterEach, expect, it, vi } from 'vitest'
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
  const parede = document.createElement('div')
  let largura = 640
  parede.getBoundingClientRect = () => new DOMRect(0, 0, largura, 480)
  const controle = new ControleDaFolha(parede, mundo, () => undefined)
  controle.ligar(setas, lugares)
  const linhas = () => setas.map(({ id }) => mundo.querySelector(`[data-seta="${id}"]`)?.getAttribute('d'))
  const escritos = () => setas.map(({ id }) => mundo.querySelector<HTMLElement>(`[data-rotulo="${id}"]`)?.style.transform)
  const estreitar = (para: number) => {
    largura = para
  }
  return { controle, linhas, escritos, estreitar }
}

afterEach(() => vi.unstubAllGlobals())

const quadro = () => new Promise((pronto) => requestAnimationFrame(pronto))

it('uma caixa levada para cima de uma seta de outras: a seta já contorna com ela na mão, e volta a ser reta quando ela sai', async () => {
  const setas = [{ id: 's1', de: 'cais', para: 'farol', rotulo: '' }]
  const { controle, linhas } = folha(setas, new Map([['cais', { x: 0, y: 0 }], ['farol', { x: 0, y: 400 }], ['barco', { x: 700, y: 200 }]]))
  const [reta] = linhas()
  controle.arrastar('barco', { x: 40, y: 200 })
  await quadro()
  const [contorna] = linhas()
  expect(contorna).not.toBe(reta)
  expect(controle.setaEm({ x: 0, y: 200 }, 20)).toBeNull()
  controle.arrastar('barco', { x: 700, y: 200 })
  await quadro()
  expect(linhas()).toEqual([reta])
})

it('a folha toda na tela conta o que está escrito nas setas e a curva das que vão por fora, e a coluna que aparece no mesmo desenho não a encolhe de novo', () => {
  let oNavegadorMediu: () => void = () => undefined
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(avisar: () => void) {
        oNavegadorMediu = avisar
      }
      observe(): void {}
      disconnect(): void {}
    },
  )
  const setas = [
    { id: 'desce', de: 'cais', para: 'farol', rotulo: 'se eles confiarem no capitão do barco' },
    { id: 'volta', de: 'farol', para: 'cais', rotulo: 'voltam ao cais de madrugada' },
  ]
  const lugares = new Map([['cais', { x: 0, y: 0 }], ['farol', { x: 0, y: 184 }]])
  const { controle, escritos, estreitar } = folha(setas, lugares)
  const { x, z } = controle.vistaDeTudo()
  const meios = escritos().map((onde) => Number(/translate\((-?[\d.]+)px/.exec(onde ?? '')?.[1]))
  // 95 = metade da largura máxima de um escrito.
  for (const meio of meios) {
    expect((meio - 95) * z + x).toBeGreaterThan(0)
    expect((meio + 95) * z + x).toBeLessThan(640)
  }
  // Antes de elas chegarem (o Arrumar), a conta é a do lugar novo.
  const espelho = new Map([['cais', { x: 5000, y: 0 }], ['farol', { x: 5000, y: 184 }]])
  expect(controle.vistaDeTudo(espelho).z).toBeCloseTo(z)
  // A primeira caixa traz a coluna do lado: a vista é feita na folha já estreita, e o navegador só avisa do tamanho depois.
  controle.levar(new Map(), controle.vistaDeTudo(), false)
  estreitar(420)
  const certa = controle.vistaDeTudo()
  controle.levar(new Map(), certa, false)
  oNavegadorMediu()
  expect(controle.vistaDeAgora()).toMatchObject(certa)
})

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
  await quadro()
  expect(linhas().slice(0, 60)).toEqual(arrumada.slice(0, 60))
})
