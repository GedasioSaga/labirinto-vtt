import { Container } from 'pixi.js'
import { describe, expect, it } from 'vitest'
import { porNoMundo } from './noMundo'

/** O que os relógios do editor e do jogador faziam com um sprite só, antes de 22/12/2026: a régua da paridade. */
function comoAntes(mundo: Container, sprite: Container, teto: Container): void {
  if (mundo.children[mundo.getChildIndex(teto) - 1] === sprite) return
  if (sprite.parent !== null) sprite.removeFromParent()
  mundo.addChildAt(sprite, mundo.getChildIndex(teto))
}

function no(nome: string): Container {
  const container = new Container()
  container.label = nome
  return container
}

const nomes = (mundo: Container): string[] => mundo.children.map((filho) => filho.label)

describe('porNoMundo', () => {
  it('com um nó só, põe a tinta no mesmo lugar de antes, de onde ela estiver', () => {
    for (const lugar of [-1, 0, 1, 2, 3]) {
      const montar = (por: (mundo: Container, tinta: Container, teto: Container) => void): string[] => {
        const [mundo, tinta, teto] = [no('mundo'), no('tinta'), no('fantasma')]
        mundo.addChild(no('fichas'), no('telhados'), teto, no('alcas'))
        if (lugar >= 0) mundo.addChildAt(tinta, lugar)
        por(mundo, tinta, teto)
        return nomes(mundo)
      }
      const agora = montar((mundo, tinta, teto) => porNoMundo(mundo, [tinta], teto))
      expect(agora, `tinta em ${lugar}`).toEqual(montar(comoAntes))
      expect(agora).toEqual(['fichas', 'telhados', 'tinta', 'fantasma', 'alcas'])
    }
  })

  it('com vários nós, cola todos na ordem da lista abaixo do teto (ou no topo) e não mexe quando já estão lá', () => {
    const [mundo, tinta, brilho, teto] = [no('mundo'), no('tinta'), no('brilho'), no('fantasma')]
    // Um nó acima do teto e fora de ordem: a pilha de camadas remexeu o mundo entre dois quadros.
    mundo.addChild(no('fichas'), teto, brilho, no('alcas'), tinta)
    porNoMundo(mundo, [tinta, brilho], teto)
    expect(nomes(mundo)).toEqual(['fichas', 'tinta', 'brilho', 'fantasma', 'alcas'])

    let mexidas = 0
    mundo.on('childAdded', () => (mexidas += 1))
    porNoMundo(mundo, [tinta, brilho], teto)
    expect(mexidas).toBe(0)

    porNoMundo(mundo, [tinta, brilho], null)
    expect(nomes(mundo)).toEqual(['fichas', 'fantasma', 'alcas', 'tinta', 'brilho'])
  })
})
