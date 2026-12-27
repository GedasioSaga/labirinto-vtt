/**
 * O LADRILHO NO PALCO: o desenho de 40 x 30 casas repetido na tela inteira. É o que sobra quando a placa não roda o fundo sem
 * ladrilho, e o de quem ainda não ganhou um desenho grande.
 */
import { CanvasSource, Container, Texture, TilingSprite } from 'pixi.js'
import { CASAS_DE_ALTURA, CASAS_DE_LARGURA, chaveDoLadrilho, ladrilhoDoFundo, PONTOS_POR_CASA } from '../../lib/vista/fundos/ladrilho'
import type { DesenhoNoPalco, PedidoDoDesenho, QuadroDoFundo } from './desenhoNoPalco'

/**
 * Onde o ladrilho cai na tela: o meio dele no meio do mapa (o trilho, a rua e a ponte atravessam o mapa pelo meio). `mexe`
 * 100 anda junto do mapa, casa por casa; menos que isso fica para trás, como coisa que está longe.
 */
export function lugarDoLadrilho(
  { efeito: { tamanho, mexe }, mapa, camera, tela }: Pick<QuadroDoFundo, 'efeito' | 'mapa' | 'camera' | 'tela'>,
  ladrilho: { readonly casas: readonly [number, number]; readonly pontosPorCasa: number },
): { escala: number; x: number; y: number } {
  const escala = ((tamanho / 100) * camera.escala * mapa.casa) / ladrilho.pontosPorCasa
  const eixo = (origem: number, doMapa: number, daTela: number, casas: number) => {
    const meioDoMapa = Math.floor(doMapa / mapa.casa / 2) * mapa.casa
    const naTela = origem + meioDoMapa * camera.escala
    return daTela / 2 + (naTela - daTela / 2) * (mexe / 100) - (casas / 2) * ladrilho.pontosPorCasa * escala
  }
  return { escala, x: eixo(camera.x, mapa.largura, tela.width, ladrilho.casas[0]), y: eixo(camera.y, mapa.altura, tela.height, ladrilho.casas[1]) }
}

export async function criarLadrilhoNoPalco(pedido: PedidoDoDesenho, vale: () => boolean): Promise<DesenhoNoPalco | null> {
  const imagem = await ladrilhoDoFundo(pedido)
  if (imagem === null || !vale()) return null
  const texture = new Texture({ source: new CanvasSource({ resource: imagem, autoGenerateMipmaps: true }) })
  const chave = chaveDoLadrilho(pedido)
  const criar = () => {
    const no = new Container()
    const ladrilho = no.addChild(new TilingSprite({ texture, width: 1, height: 1 }))
    return { no, ladrilho }
  }
  const copias = [criar(), criar()] as const
  return {
    nos: [copias[0].no, copias[1].no],
    escuroDeFabrica: 0,
    aceitar: (novo) => chaveDoLadrilho(novo) === chave,
    tingir(copia, tinta) {
      copias[copia].no.tint = tinta.reduce((cor, c) => (cor << 8) | Math.round(Math.min(1, Math.max(0, c)) * 255), 0)
    },
    sincronizar(quadro) {
      const lugar = lugarDoLadrilho(quadro, { casas: [CASAS_DE_LARGURA, CASAS_DE_ALTURA], pontosPorCasa: PONTOS_POR_CASA })
      const { width, height } = quadro.tela
      for (const { ladrilho } of copias) {
        if (ladrilho.width !== width || ladrilho.height !== height) ladrilho.setSize(width, height)
        ladrilho.tileScale.set(lugar.escala)
        ladrilho.tilePosition.set(lugar.x, lugar.y)
      }
    },
    destruir() {
      for (const { no } of copias) no.destroy({ children: true })
      texture.destroy(true)
    },
  }
}
