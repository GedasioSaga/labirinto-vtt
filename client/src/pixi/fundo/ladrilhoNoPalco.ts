/**
 * O LADRILHO NO PALCO: o desenho de 40 x 30 casas repetido na tela inteira. É o que sobra quando a placa não roda o fundo sem
 * ladrilho, o de quem ainda não ganhou um desenho grande, e o que corre no lugar do pintado (`pintadoQueCorre.ts`).
 */
import { CanvasSource, Container, Texture, TilingSprite } from 'pixi.js'
import { CASAS_DE_ALTURA, CASAS_DE_LARGURA, chaveDoLadrilho, ladrilhoDoFundo, PONTOS_POR_CASA } from '../../lib/vista/fundos/ladrilho'
import { suave, tela } from '../../lib/vista/fundos/pincel'
import type { DesenhoNoPalco, MovimentoDoFundo, PedidoDoDesenho, QuadroDoFundo } from './desenhoNoPalco'

/** Depressa, o que passa borra: a folha borrada começa a aparecer e fica toda por cima nestas velocidades, em casas por segundo. */
const BORRA_DE = 2.4
const BORRA_ATE = 9
const FORCA_DO_BORRAO = 0.75
/** O comprimento do borrão, em casas, e em quantas passadas ele é feito. Meia resolução: o borrado não tem detalhe a perder. */
const CASAS_DO_BORRAO = 0.9
const PASSADAS_DO_BORRAO = 12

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

/**
 * O canto do ladrilho com o veículo andando: o meio dele fica no meio do mapa e o desenho escorrega por baixo. A conta é no
 * lado do ladrilho (com o quarto de volta da frente em pé), e dá a volta nele: o número não cresce com a viagem.
 */
export function cantoDoLadrilhoQueCorre({ efeito, mapa, camera }: Pick<QuadroDoFundo, 'efeito' | 'mapa' | 'camera'>, { escala, x, y }: { escala: number; x: number; y: number }, { casas, giro }: Pick<MovimentoDoFundo, 'casas' | 'giro'>): { x: number; y: number } {
  const [largo, alto] = [CASAS_DE_LARGURA * PONTOS_POR_CASA, CASAS_DE_ALTURA * PONTOS_POR_CASA]
  const [cos, sen] = [Math.cos(giro), Math.sin(giro)]
  const pontos = (camera.escala * mapa.casa * (efeito.mexe / 100)) / escala
  const noLado = largo / 2 + ((casas[0] * cos + casas[1] * sen) * pontos) % largo
  const noAlto = alto / 2 + ((casas[1] * cos - casas[0] * sen) * pontos) % alto
  return {
    x: x + (largo / 2) * escala - (noLado * cos - noAlto * sen) * escala,
    y: y + (alto / 2) * escala - (noLado * sen + noAlto * cos) * escala,
  }
}

/** O ladrilho borrado no comprimento, que também emenda dos dois lados. */
function borrarNoComprimento(imagem: HTMLCanvasElement): HTMLCanvasElement | null {
  const [w, h] = [Math.round(imagem.width / 2), Math.round(imagem.height / 2)]
  const t = tela(w, h)
  if (t === null) return null
  const alcance = (CASAS_DO_BORRAO * PONTOS_POR_CASA) / 2
  for (let i = 0; i < PASSADAS_DO_BORRAO; i += 1) {
    // A média de todas as passadas, com o mesmo peso.
    t.x.globalAlpha = 1 / (i + 1)
    const dx = (i / (PASSADAS_DO_BORRAO - 1) - 0.5) * alcance
    for (const volta of [-w, 0, w]) t.x.drawImage(imagem, dx + volta, 0, w, h)
  }
  return t.c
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
  let borrada: { readonly texture: Texture; readonly ladrilhos: readonly TilingSprite[] } | null = null
  let movimento: MovimentoDoFundo | null = null

  /** Feita na primeira vez que o fundo passa depressa. (Seta, e não `function`: só nela o tipo lembra que há imagem.) */
  const porBorrada = (): void => {
    const folha = borrada === null ? borrarNoComprimento(imagem) : null
    if (folha === null) return
    const daFolha = new Texture({ source: new CanvasSource({ resource: folha, autoGenerateMipmaps: true }) })
    borrada = { texture: daFolha, ladrilhos: copias.map(({ no }, i) => no.addChildAt(new TilingSprite({ texture: daFolha, width: 1, height: 1 }), i === 0 ? 1 : 0)) }
  }

  return {
    nos: [copias[0].no, copias[1].no],
    escuroDeFabrica: 0,
    aceitar: (novo) => chaveDoLadrilho(novo) === chave,
    tingir(copia, tinta) {
      copias[copia].no.tint = tinta.reduce((cor, c) => (cor << 8) | Math.round(Math.min(1, Math.max(0, c)) * 255), 0)
    },
    mover(m) {
      movimento = m
      if (m.velocidade > BORRA_DE) porBorrada()
      return false
    },
    sincronizar(quadro) {
      const lugar = lugarDoLadrilho(quadro, { casas: [CASAS_DE_LARGURA, CASAS_DE_ALTURA], pontosPorCasa: PONTOS_POR_CASA })
      const { width, height } = quadro.tela
      const anda = quadro.dePassagem ? null : movimento
      const canto = anda === null || !anda.correu ? lugar : cantoDoLadrilhoQueCorre(quadro, lugar, anda)
      const por = (ladrilho: TilingSprite, vezes: number): void => {
        if (ladrilho.width !== width || ladrilho.height !== height) ladrilho.setSize(width, height)
        ladrilho.tileScale.set(lugar.escala * vezes)
        ladrilho.tileRotation = anda?.correu === true ? anda.giro : 0
        ladrilho.tilePosition.set(canto.x, canto.y)
      }
      for (const { ladrilho } of copias) por(ladrilho, 1)
      const borrao = suave(BORRA_DE, BORRA_ATE, anda?.velocidade ?? 0) * FORCA_DO_BORRAO
      for (const ladrilho of borrada?.ladrilhos ?? []) {
        ladrilho.visible = borrao > 0
        ladrilho.alpha = borrao
        if (borrao > 0) por(ladrilho, 2)
      }
    },
    destruir() {
      for (const { no } of copias) no.destroy({ children: true })
      texture.destroy(true)
      borrada?.texture.destroy(true)
    },
  }
}
