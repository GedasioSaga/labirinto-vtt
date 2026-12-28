/**
 * O DESENHO DAS ESTAÇÕES (28/12/2026), o mesmo no editor, na imagem e na tela da jogadora: a plataforma de concreto ao longo da linha, com
 * a faixa amarela perto do trem, e a placa com o nome. Visto de cima, sem contorno preto. Só refaz quando o que se vê muda.
 */
import { Container, Graphics, Text } from 'pixi.js'
import { pecasDaEstacao, juntarEstacoes } from '../../regras/ferrovia/plataforma'
import { theme } from '../../theme'
import type { MapData } from '../../types/map'
import type { EstacoesVistas, FatiaDaPlataforma, PlacaDaEstacao } from '../../types/mapa/estacoes'
import { SECRET_ITEM_ALPHA } from '../constants'

/** O piso, em três tons quase iguais: uma laje não sai igual à outra. */
const CONCRETO = [0xb8ae9d, 0xbfb5a4, 0xb2a897] as const
const JUNTA = 0x857a6c
const PEDRA_DA_BEIRA = 0x8d8172
const FAIXA = 0xd8a63c
const FAIXA_FUNDA = 0xa97a2a
const SOMBRA = 0x2b1d26
const PLACA = { fundo: 0x355463, borda: 0xe9dcbc, letra: 0xf4ead2 }
/** Do trem para o fundo, em casas: a pedra, o vão e a faixa que avisa. */
const FAIXAS = { pedra: 0.12, amarelaDe: 0.26, amarelaAte: 0.52, meio: 1.16, fundo: 2 } as const
const BOTOES_POR_PEDACO = 4

/** O ponto do pedaço: `u` de 0 a 1 ao longo da linha, `v` de 0 (a beira) a 2 casas (o fundo). */
function noPedaco([ax, ay, bx, by, cx, cy, dx, dy]: FatiaDaPlataforma, u: number, v: number): [number, number] {
  const k = v / FAIXAS.fundo
  const [x0, y0, x1, y1] = [ax + (bx - ax) * u, ay + (by - ay) * u, dx + (cx - dx) * u, dy + (cy - dy) * u]
  return [x0 + (x1 - x0) * k, y0 + (y1 - y0) * k]
}

const tira = (f: FatiaDaPlataforma, v0: number, v1: number): number[] => [...noPedaco(f, 0, v0), ...noPedaco(f, 1, v0), ...noPedaco(f, 1, v1), ...noPedaco(f, 0, v1)]

function pintarPlataformas(g: Graphics, fatias: readonly FatiaDaPlataforma[], casa: number): void {
  for (const f of fatias) g.poly(f.map((n, i) => n + (i % 2 === 0 ? 0.12 : 0.2) * casa)).fill({ color: SOMBRA, alpha: 0.2 })
  for (const f of fatias) {
    const tom = CONCRETO[Math.abs(Math.round(f[0] * 7 + f[1] * 13)) % CONCRETO.length]
    // O traço da mesma cor fecha a fresta entre dois pedaços vizinhos.
    g.poly([...f]).fill({ color: tom }).stroke({ color: tom, width: 1 })
  }
  for (const f of fatias) {
    g.poly(tira(f, 0, FAIXAS.pedra)).fill({ color: PEDRA_DA_BEIRA })
    g.poly(tira(f, FAIXAS.amarelaDe, FAIXAS.amarelaAte)).fill({ color: FAIXA })
    const meio = (FAIXAS.amarelaDe + FAIXAS.amarelaAte) / 2
    for (let i = 0; i < BOTOES_POR_PEDACO; i += 1) g.circle(...noPedaco(f, (i + 0.5) / BOTOES_POR_PEDACO, meio), 0.05 * casa).fill({ color: FAIXA_FUNDA, alpha: 0.75 })
    g.moveTo(...noPedaco(f, 1, FAIXAS.pedra)).lineTo(...noPedaco(f, 1, FAIXAS.fundo)).stroke({ color: JUNTA, width: 0.04 * casa, alpha: 0.4 })
    g.moveTo(...noPedaco(f, 0, FAIXAS.meio)).lineTo(...noPedaco(f, 1, FAIXAS.meio)).stroke({ color: JUNTA, width: 0.03 * casa, alpha: 0.28 })
    g.moveTo(...noPedaco(f, 0, FAIXAS.fundo)).lineTo(...noPedaco(f, 1, FAIXAS.fundo)).stroke({ color: JUNTA, width: 0.07 * casa, alpha: 0.8 })
  }
}

function pintarPlaca({ x, y, ang, nome }: PlacaDaEstacao, casa: number): Container | null {
  if (nome.trim() === '') return null
  const no = new Container({ label: 'placa' })
  // Três vezes o tamanho: a placa é lida também com o mapa bem perto.
  const letras = new Text({ text: nome, resolution: 3, style: { fontFamily: theme.font.utility, fontSize: 0.46 * casa, fontWeight: '600', fill: PLACA.letra } })
  letras.anchor.set(0.5)
  const [largura, altura] = [letras.width + 0.6 * casa, 0.8 * casa]
  const chapa = new Graphics()
    .roundRect(-largura / 2 + 0.06 * casa, -altura / 2 + 0.1 * casa, largura, altura, 0.14 * casa)
    .fill({ color: SOMBRA, alpha: 0.32 })
    .roundRect(-largura / 2, -altura / 2, largura, altura, 0.14 * casa)
    .fill({ color: PLACA.fundo })
    .stroke({ color: PLACA.borda, width: 0.06 * casa, alignment: 1 })
  no.addChild(chapa, letras)
  no.position.set(x, y)
  no.rotation = ang
  return no
}

export interface DesenhoDasEstacoes {
  readonly no: Container
  atualizar: (vistas: EstacoesVistas | undefined, grid: number) => void
  temAlgo: () => boolean
}

export function criarDesenhoDasEstacoes(): DesenhoDasEstacoes {
  const no = new Container({ label: 'estacoes' })
  let mostra = ''
  return {
    no,
    atualizar(vistas, grid) {
      // O recorte refaz a lista a cada passo dela: só o conteúdo diz se mudou.
      const agora = vistas === undefined ? '' : JSON.stringify([grid, vistas])
      if (agora === mostra) return
      mostra = agora
      for (const antigo of no.removeChildren()) antigo.destroy({ children: true })
      if (vistas === undefined) return
      const piso = new Graphics()
      pintarPlataformas(piso, vistas.fatias, grid)
      no.addChild(piso)
      for (const placa of vistas.placas) {
        const chapa = pintarPlaca(placa, grid)
        if (chapa !== null) no.addChild(chapa)
      }
    },
    temAlgo: () => mostra !== '',
  }
}

type MapaDasEstacoes = Pick<MapData, 'trilhos' | 'estacoes' | 'estacoesVistas' | 'grid'>

/** Todas as peças, para o mestre: as que os jogadores podem ver, ou as outras (oculta, em túnel ou em linha oculta). */
function doMestre({ trilhos, estacoes = [], grid }: MapaDasEstacoes, escondidas: boolean): EstacoesVistas | undefined {
  const pecas = estacoes.flatMap((e) => {
    const dela = pecasDaEstacao(e, trilhos, grid)
    return dela === null || (e.secret === true || dela.escondida) !== escondidas ? [] : [dela]
  })
  return pecas.length === 0 ? undefined : juntarEstacoes(pecas.flatMap((p) => p.pedacos.map((k) => k.forma)), pecas.map((p) => p.placa))
}

/** As estações de um mapa já de um piso só: as ocultas a meia tinta, como a linha oculta. O recorte da jogadora já traz as dela prontas. */
export function criarEstacoesDoMapa(): { no: Container; atualizar: (map: MapaDasEstacoes) => boolean } {
  const [aVista, ocultas] = [criarDesenhoDasEstacoes(), criarDesenhoDasEstacoes()]
  ocultas.no.alpha = SECRET_ITEM_ALPHA
  const no = new Container({ label: 'estacoes-do-mapa' })
  no.addChild(ocultas.no, aVista.no)
  return {
    no,
    atualizar(map) {
      aVista.atualizar(map.estacoesVistas ?? doMestre(map, false), map.grid)
      ocultas.atualizar(doMestre(map, true), map.grid)
      return aVista.temAlgo() || ocultas.temAlgo()
    },
  }
}
