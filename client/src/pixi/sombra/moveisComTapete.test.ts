import { Container, Graphics } from 'pixi.js'
import { afterEach, describe, expect, it } from 'vitest'
import { createEmptyMap, trocarPintura } from '../../lib/mapFactory'
import { criarMovel } from '../../lib/mobilia'
import { definirSombrasDaCena } from '../../lib/sombra'
import { SOMBRAS_PADRAO } from '../../regras/sombra/leitura'
import type { Prop, TipoMobilia } from '../../types/map'
import { criarMoveisComTapete } from './moveisComTapete'

/*
 * A IMAGEM DO MESTRE NO TAPETE E NA BANDEIRA, NA TELA DA JOGADORA (29/12/2026). O desenho pinta a si mesmo e depois os filhos, na ordem
 * deles. A imagem fica logo acima da peça dela, como no editor: o que a lista põe depois (a mancha de sangue no tapete, a mesa na
 * frente da bandeira) sai por cima.
 */

const GRADE = 40
const IMAGEM = { midia: `midia:${'ef'.repeat(32)}.webp`, fx: 0.5, fy: 0.5, zoom: 1 }

const peca = (tipo: TipoMobilia): Prop => criarMovel(tipo, { x: 400, y: 400 }, GRADE, tipo)
function comImagem(tipo: 'tapeteComBarra' | 'bandeiraComprida'): Prop {
  return trocarPintura({ ...createEmptyMap('m', 'Sala', 800, 800, GRADE), props: [peca(tipo)] }, tipo, { versao: 'imagemSua', imagem: IMAGEM }).props[0]
}

/** Tudo o que sai no nó, de baixo para cima: as peças de cada desenho e as imagens (`imagem de X`). */
function deBaixoParaCima(no: Graphics, pintado: ReadonlyMap<Container, readonly string[]>, imagemDe: ReadonlyMap<Container | null, string>): string[] {
  return [no, ...no.children].flatMap((filho) => pintado.get(filho) ?? [imagemDe.get(filho) ?? filho.label])
}

describe('a imagem do tapete e da bandeira na tela da jogadora', () => {
  afterEach(() => definirSombrasDaCena(undefined))

  it('fica logo acima da peça dela: o sangue, a placa e a mesa que vêm depois saem por cima, com e sem sombra; sem imagem o lugar some', () => {
    const [tapete, bandeira, sangue, placa, mesa] = [comImagem('tapeteComBarra'), comImagem('bandeiraComprida'), peca('sangueNoChao'), peca('placaDePressao'), peca('mesa')]
    const alcapao = peca('alcapao')
    for (const comSombra of [true, false]) {
      definirSombrasDaCena({ ...SOMBRAS_PADRAO, ligado: comSombra })
      const noTapete = new Container({ label: 'sombra' })
      const doMeio = criarMoveisComTapete({ noTapete })
      const no = new Graphics()
      const pintado = new Map<Container, string[]>()
      const pintar = (desenho: Graphics, itens: readonly Prop[]): number => {
        pintado.set(desenho, itens.map((p) => p.id))
        return itens.length
      }
      const naTela = (): string[] => deBaixoParaCima(no, pintado, new Map(['tapeteComBarra', 'bandeiraComprida'].map((id) => [doMeio.lugarDaImagem(id), `imagem de ${id}`])))
      const sombra = comSombra ? ['sombra'] : []

      // Duas vezes: na segunda, os nós já existem e a ordem tem de ser a mesma.
      for (let vez = 0; vez < 2; vez += 1) {
        expect(doMeio.moveis(no, [bandeira, alcapao, tapete, sangue, placa, mesa], pintar)).toBe(6)
        expect(naTela()).toEqual(['alcapao', 'tapeteComBarra', 'imagem de tapeteComBarra', 'sangueNoChao', 'placaDePressao', ...sombra, 'bandeiraComprida', 'imagem de bandeiraComprida', 'mesa'])
      }

      // O mestre tira a bandeira e volta ao tapete com emblema: os lugares das imagens saem, e a ordem do resto não muda.
      doMeio.moveis(no, [peca('tapeteComBarra'), sangue, mesa], pintar)
      expect(naTela()).toEqual(comSombra ? ['tapeteComBarra', 'sangueNoChao', 'sombra', 'mesa'] : ['tapeteComBarra', 'sangueNoChao', 'mesa'])
      expect(doMeio.lugarDaImagem('tapeteComBarra')).toBeNull()
      doMeio.destruir()
      expect(no.children).toEqual([])
    }
  })
})
