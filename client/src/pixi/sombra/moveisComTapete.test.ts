import { Container, Graphics } from 'pixi.js'
import { afterEach, describe, expect, it } from 'vitest'
import { createEmptyMap, trocarPintura } from '../../lib/mapFactory'
import { criarMovel } from '../../lib/mobilia'
import { definirSombrasDaCena } from '../../lib/sombra'
import { SOMBRAS_PADRAO } from '../../regras/sombra/leitura'
import type { Prop, TipoMobilia } from '../../types/map'
import { criarMoveisComTapete } from './moveisComTapete'

/*
 * A IMAGEM DO MESTRE NO TAPETE, NA TELA DA JOGADORA (29/12/2026). O desenho pinta a si mesmo e depois os filhos, na ordem deles: a mesa
 * posta no tapete tem de sair por último, e a imagem, logo acima do pano.
 */

const GRADE = 40
const IMAGEM = { midia: `midia:${'ef'.repeat(32)}.webp`, fx: 0.5, fy: 0.5, zoom: 1 }

const peca = (tipo: TipoMobilia): Prop => criarMovel(tipo, { x: 400, y: 400 }, GRADE, tipo)
function comImagem(tipo: 'tapeteComBarra' | 'bandeiraComprida'): Prop {
  return trocarPintura({ ...createEmptyMap('m', 'Sala', 800, 800, GRADE), props: [peca(tipo)] }, tipo, { versao: 'imagemSua', imagem: IMAGEM }).props[0]
}

describe('a imagem do tapete na tela da jogadora', () => {
  afterEach(() => definirSombrasDaCena(undefined))

  it('fica acima do tapete e abaixo da sombra e da mesa; a da bandeira vai no nó de sempre, e sem imagem o lugar some', () => {
    definirSombrasDaCena({ ...SOMBRAS_PADRAO, ligado: true })
    const noTapete = new Container({ label: 'sombraNoTapete' })
    const doMeio = criarMoveisComTapete({ noTapete })
    const no = new Graphics({ label: 'tapete' })
    const pintado = new Map<string, string[]>()
    const pintar = (desenho: Graphics, itens: readonly Prop[]): number => {
      pintado.set(desenho.label, itens.map((p) => p.id))
      return itens.length
    }
    const [tapete, bandeira, mesa] = [comImagem('tapeteComBarra'), comImagem('bandeiraComprida'), peca('mesa')]

    expect(doMeio.moveis(no, [mesa, tapete, bandeira], pintar)).toBe(3)
    expect([...pintado]).toEqual([['tapete', ['tapeteComBarra']], ['moveisSobreOTapete', ['mesa', 'bandeiraComprida']]])
    expect(no.children.map((filho) => filho.label)).toEqual(['imagensDosTapetes', 'sombraNoTapete', 'moveisSobreOTapete'])
    expect(doMeio.lugarDaImagem('tapeteComBarra')).toBe(no.children[0])
    expect(doMeio.lugarDaImagem('bandeiraComprida')).toBeNull()

    // O mestre volta ao tapete com emblema: o lugar da imagem sai, e a ordem do resto não muda.
    doMeio.moveis(no, [mesa, peca('tapeteComBarra')], pintar)
    expect(no.children.map((filho) => filho.label)).toEqual(['sombraNoTapete', 'moveisSobreOTapete'])
    expect(doMeio.lugarDaImagem('tapeteComBarra')).toBeNull()
    doMeio.destruir()
  })
})
