import { describe, expect, it } from 'vitest'
import { novaPecaDoCassino, novoDesafio, pinosDosDesafios } from '../lib/desafios'
import { pegadaDeFabrica } from '../lib/doMobilia/tamanhoDaVersao'
import { createEmptyMap } from '../lib/mapFactory'
import { ehMovelDeImagem } from '../lib/mobilia/moveisDeImagem'
import { TIPOS_MOBILIA } from '../lib/mobilia/tipos'
import { versoesDoMovel } from '../lib/mobilia/versoes'
import { aceitaTresQuartos } from '../lib/mobilia/vistaTresQuartos'
import { alturaDaCabeca, fatorDoPino, findPinAt, pinSizeScale, SELO_MEIA_DIAGONAL } from '../lib/pins'
import { chaveDoMovel } from '../pixi/moveis/chaveDoMovel'
import { selosAcimaDosObjetos } from '../pixi/selosDosObjetos'
import { criarToquesNaTela } from '../player/vista/toquesNaTela'
import { GRADE_DE_REFERENCIA, montarCena } from '../texturas/meioTermo/moveis'
import { G } from '../texturas/meioTermo/moveis/contexto'
import { perfilDoTresQuartos } from '../texturas/meioTermo/moveis/tresQuartos'
import type { Desafio, Prop, TipoMobilia } from '../types/map'
import { alturaDoTampo } from './interior/alturaDoTampo'
import { desenhoDaPeca } from './interior/desenhoDasPecas'
import { cantosDoRetangulo } from './posicaoValida'
import { topoDoObjeto } from './topoDoObjeto'

/** Uma casa, em px de mundo. */
const CASA = 64
const COM_JOGO: readonly TipoMobilia[] = [
  'cacaNiquelAntigo', 'cacaNiquelModerno', 'cacaNiquelPirata', 'ilhaDeCacaNiqueis', 'painelDeKeno', 'globoDeBingo',
  'maquinaDePachinko', 'fileiraDePachinko', 'balcaoDeFichas', 'cofre', 'bau', 'caixa', 'barril', 'mesaDeAlquimia',
]
/** O selo cresce no mundo para não sumir de longe: 1 de perto, 3 no mapa inteiro na tela. */
const FATORES = [1, 3]

/** O objeto no tamanho em que nasce: a versão que é outra coisa (a fileira de três racks) tem o dela. */
function objeto(mobilia: TipoMobilia, rotation: number, casa = CASA, mobiliaVersao?: string): Prop {
  return { id: 'objeto', src: '', linkedMapPath: null, x: 640, y: 640, ...pegadaDeFabrica(mobilia, mobiliaVersao, casa, 'frente', 'retangular'), rotation, mobilia, mobiliaVersao }
}

/** O `y` em que a pintura 3/4 da peça acaba em cima, lido da cena que a imagem pinta: a forma mais alta, sem a sombra. */
function topoPintado(prop: Prop): number {
  const chave = chaveDoMovel(prop, 1, 1, 'tres-quartos')
  if (chave === null) throw new Error(`${prop.mobilia} sem desenho`)
  let topo = Infinity
  for (const { alfa, forma, dy } of montarCena(chave.desenho).partes) {
    if (alfa < 0.5) continue
    const [x0, y0, x1, y1] = forma.b
    const colunas = Array.from({ length: 41 }, (_, i) => x0 + ((x1 - x0) * i) / 40)
    for (let y = y0; y <= y1 && y + dy < topo; y++) if (colunas.some((x) => forma.d(x, y) <= 0)) topo = y + dy
  }
  return prop.y + (topo * GRADE_DE_REFERENCIA) / G
}

describe('o selo do jogo não tapa o objeto (o nome KENO, 27/12/2026)', () => {
  it('fica inteiro acima do desenho em todo objeto com selo, em qualquer giro e zoom, e se toca nele e no meio do objeto', () => {
    for (const tipo of COM_JOGO) {
      for (const giro of [0, 90, 180, 270]) {
        const prop = objeto(tipo, giro)
        const topo = Math.min(...cantosDoRetangulo(desenhoDaPeca({ tipo, x: prop.x, y: prop.y, largura: prop.width, altura: prop.height, giro }, CASA)).map(({ y }) => y))
        const desafio: Desafio = novaPecaDoCassino('jogo', prop.id, 'keno')
        const [pino] = pinosDosDesafios({ desafios: [desafio], props: [prop] }, 'mesa')
        for (const zoom of FATORES) {
          const quando = `${tipo} a ${giro} graus, fator ${zoom}`
          const fator = fatorDoPino(pino, zoom)
          const y = alturaDaCabeca(pino, fator)
          const ponta = y + SELO_MEIA_DIAGONAL * fator
          expect(ponta, quando).toBeLessThanOrEqual(topo)
          expect(topo - ponta, quando).toBeLessThan(4 * fator)
          expect(findPinAt([pino], { x: pino.x, y }, 0, zoom)?.id, quando).toBe('jogo')
          expect(findPinAt([pino], prop, 0, zoom)?.id, quando).toBe('jogo')
          // O do baú, da caixa e do barril: a mesma regra, e ao lado quando o objeto já tem o de um jogo.
          const [sozinho] = selosAcimaDosObjetos([prop], zoom, { props: [prop], pinos: [] })
          const [aoLado] = selosAcimaDosObjetos([prop], zoom, { props: [prop], pinos: [pino] })
          const meia = SELO_MEIA_DIAGONAL * 0.75 * zoom
          expect(sozinho.y + meia, quando).toBeLessThanOrEqual(topo)
          expect(Math.abs(aoLado.x - pino.x), quando).toBeGreaterThanOrEqual(meia + SELO_MEIA_DIAGONAL * fator)
        }
      }
    }
  })

  it('na vista 3/4 sobe tanto quanto a peça, em toda peça e versão, e mais o móvel em que ela está; o alcance e a névoa seguem no meio', () => {
    // O cofre, a geladeira e a estátua passam do tampo, e o selo caía no meio da frente deles (28/12/2026).
    const erradas = TIPOS_MOBILIA.flatMap((tipo) => {
      if (ehMovelDeImagem(tipo) || perfilDoTresQuartos(tipo, 'frente').modo === 'em-pe') return []
      const versoes = [undefined, ...(versoesDoMovel(tipo)?.opcoes.slice(1) ?? [])]
      return versoes.flatMap((versao) =>
        // O giro inteiro em toda versão: de lado, a cama com o baú aberto escondia o selo (29/12/2026). E uma casa maior na de
        // sempre, para o que cresce com o objeto.
        [[0, 1], [90, 1], [180, 1], [270, 1], ...(versao === undefined ? [[0, 1.4]] : [])].flatMap(([giro, vezes]) => {
          const prop = objeto(tipo, giro, GRADE_DE_REFERENCIA * vezes, versao?.id)
          if (!aceitaTresQuartos(prop)) return []
          const [deCima, emPe] = [topoDoObjeto(prop, { props: [prop] }), topoDoObjeto(prop, { props: [prop], vistaDosMoveis: 'tres-quartos' })]
          const sobra = Math.min(deCima, topoPintado(prop)) - emPe
          return sobra >= -2 && (sobra <= 14 || vezes > 1) ? [] : [`${tipo}/${versao?.id ?? '-'} a ${giro}, casa x${vezes}: ${sobra.toFixed(0)}`]
        }),
      )
    })
    expect(erradas, 'negativo = o selo entra no desenho').toEqual([])

    const casos: readonly (readonly [tipo: TipoMobilia, movel?: TipoMobilia])[] = [['cofre'], ['geladeira'], ['estatua'], ['caixa', 'mesa'], ['caixa', 'estanteDeLivros']]
    for (const [tipo, movel] of casos) {
      const prop: Prop = { ...objeto(tipo, 0), ...(movel === undefined ? {} : { emCima: true }) }
      const props = [...(movel === undefined ? [] : [{ ...objeto(movel, 0), id: 'movel' }]), prop]
      const [pino] = pinosDosDesafios({ desafios: [novoDesafio('jogo', 'tiro', { tipo: 'objeto', propId: prop.id })], props, vistaDosMoveis: 'tres-quartos' }, 'mesa')
      const topo = topoPintado(prop) - (movel === undefined ? 0 : alturaDoTampo(movel))
      expect([pino.x, pino.y]).toEqual([prop.x, prop.y])
      for (const fator of FATORES) expect(alturaDaCabeca(pino, fator) + SELO_MEIA_DIAGONAL * fator, `${tipo} em ${movel ?? 'chão'}`).toBeLessThanOrEqual(topo)
    }

    // No estilo Simples a 3/4 segue gravada no mapa e a peça se desenha de cima: o selo flutuava longe dela.
    const cofre = objeto('cofre', 0)
    expect(topoDoObjeto(cofre, { props: [cofre], vistaDosMoveis: 'tres-quartos', estiloVisual: 'simples' })).toBe(topoDoObjeto(cofre, { props: [cofre] }))
  }, 60_000)

  it('a jogadora abre o baú e o cofre pelo selo deles, em qualquer zoom e nas duas vistas', () => {
    for (const vistaDosMoveis of [undefined, 'tres-quartos'] as const) {
      for (const tipo of ['bau', 'cofre'] as const) {
        const prop: Prop = { ...objeto(tipo, 0), abrivel: 'fechado' }
        const map = { ...createEmptyMap('m', 'M', 2000, 2000, CASA), props: [prop], vistaDosMoveis }
        const vision = [[{ x: 0, y: 0 }, { x: 2000, y: 0 }, { x: 2000, y: 2000 }, { x: 0, y: 2000 }]]
        for (const scale of [0.33, 0.6, 1, 1.5, 3]) {
          const scene = { world: { toLocal: (p: { x: number; y: number }) => p }, camera: { scale } }
          const ctx = { latestRef: { current: { map, vision, ownTokens: [], onObjetoAbrir: () => {} } }, sceneRef: { current: scene } }
          const { objetoAbrivelAtScreen } = criarToquesNaTela(ctx as unknown as Parameters<typeof criarToquesNaTela>[0]) // `as`: só o que a busca do toque lê; a cena de verdade pede Pixi.
          const tocar = (x: number, y: number) => objetoAbrivelAtScreen(scene as unknown as Parameters<typeof objetoAbrivelAtScreen>[0], x, y) // `as`: idem.
          const [selo] = selosAcimaDosObjetos([prop], pinSizeScale(scale), { props: [prop], vistaDosMoveis, pinos: [] })
          expect(tocar(selo.x, selo.y), `${tipo}, ${vistaDosMoveis ?? 'de cima'}, zoom ${scale}`).toBe(prop.id)
          expect(tocar(selo.x, selo.y - 60 * pinSizeScale(scale)), 'o chão acima dele é de quem anda').toBeNull()
        }
      }
    }
  })
})
