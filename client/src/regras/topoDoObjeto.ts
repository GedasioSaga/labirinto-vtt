import type { MapData, Prop } from '../types/map'
import { pegadaDePartidaEmCasas } from '../lib/doMobilia/catalogo'
import { ehMovelDeImagem, MOVEIS_DE_IMAGEM } from '../lib/mobilia/moveisDeImagem'
import { aceitaTresQuartos, movelEmTresQuartos } from '../lib/mobilia/vistaTresQuartos'
import { alturaDoTampo } from './interior/alturaDoTampo'
import { desenhoDaPeca } from './interior/desenhoDasPecas'
import { cantosDoRetangulo, type RetanguloGirado } from './posicaoValida'

/*
 * ONDE O DESENHO DO OBJETO ACABA EM CIMA (28/12/2026, "o selo tapa o nome KENO"). O selo do jogo se desenha inteiro acima
 * daqui (`lib/pins.ts`, `pixi/selosDosObjetos.ts`): canto ou meio tapariam sempre alguma peça, e de longe ele cresce para
 * cima, longe do desenho. É só do desenho e do toque: o alcance da ficha e a névoa seguem medindo do meio do objeto.
 */

export type ObjetoComTopo = Pick<Prop, 'x' | 'y' | 'width' | 'height' | 'rotation' | 'mobilia' | 'mobiliaDesenho' | 'mobiliaTresQuartos'>

/** O retângulo da pintura: a pegada mais o que o desenho da peça passa dela. */
function desenhoDoObjeto(prop: ObjetoComTopo): RetanguloGirado {
  const pegada: RetanguloGirado = { x: prop.x, y: prop.y, largura: prop.width, altura: prop.height, giro: prop.rotation ?? 0 }
  const tipo = prop.mobilia
  if (tipo === undefined) return pegada
  const deFabrica = pegadaDePartidaEmCasas(tipo)
  // A imagem do estúdio cobre as casas dela, esticada com o objeto: a do mastro de antena é três vezes a pegada.
  if (ehMovelDeImagem(tipo)) {
    const { casasDaImagem } = MOVEIS_DE_IMAGEM[tipo]
    return { ...pegada, largura: (prop.width * casasDaImagem.largura) / deFabrica.largura, altura: (prop.height * casasDaImagem.altura) / deFabrica.altura }
  }
  return desenhoDaPeca({ ...pegada, tipo }, Math.max(prop.width / deFabrica.largura, prop.height / deFabrica.altura))
}

/** O menor `y` do desenho do objeto, com o giro dele; na vista 3/4, mais alto o tanto que a peça sobe. */
export function topoDoObjeto(prop: ObjetoComTopo, vistaDosMoveis: MapData['vistaDosMoveis']): number {
  const topo = Math.min(...cantosDoRetangulo(desenhoDoObjeto(prop)).map(({ y }) => y))
  return aceitaTresQuartos(prop) && movelEmTresQuartos(prop, vistaDosMoveis) ? topo - alturaDoTampo(prop.mobilia) : topo
}
