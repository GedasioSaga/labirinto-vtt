import type { Point } from '../../pixi/world'
import { dentroDoMapa } from '../../regras/bordaDoMapa'
import { menorCaminhoComCusto, type CustoDaCasa } from '../../regras/movimento/caminhoComCusto'
import { foraDoChao, type FichaNoRelevo } from '../../regras/relevo/altura'
import type { MapaComAlturas } from '../../regras/relevo/dePe'
import type { Token } from '../../types/map'
import { pegadaDaFicha, type PegadaNaGrade } from './area'
import { casaDoPonto, centroDaCasa, chegaAoCentro, conferirPasso, FOLGA_DA_QUINA, menorCaminhoEmBlocos, montarMapaDosBlocos, paredeBarraOPasso, type Casa, type MapaDosBlocos, type ParedeDoPasso } from './blocos'

/**
 * MOVIMENTO EM BATALHA (fatia B4 de docs/planos/modo-batalha-2026-10-24.md):
 * o veredito do HOST para o passo de uma ficha de jogador numa cena em
 * batalha. O cliente só mostra.
 *
 * - O destino vai para o centro da casa (ficha de tamanho par vai para o
 *   canto da grade, como no encaixe do arrasto). A saída é onde a ficha está:
 *   com a parede ou a margem entre ela e o centro da casa, ela não muda de lado.
 * - Os blocos contam sempre como no `chessboard` (diagonal = 1), pelo menor
 *   caminho legal; a diagonal que raspa a quina de uma parede não vale e o
 *   caminho dá a volta (`lib/batalha/blocos.ts`).
 * - Opção D da "Decisão das paredes" do plano: o caminho é o que o JOGADOR
 *   faria com as paredes que conhece (`paredesDoJogador`, o recorte dele), e o
 *   host o anda com TODAS as paredes (`paredesDoHost`). Se algum passo não vale
 *   no host, a ficha para na última casa legal antes dele: a resposta tem
 *   sempre a mesma forma (aceito, com o lugar e os blocos andados), sem dizer
 *   se foi parede invisível, porta ou chão, e revela no máximo a casa onde parou.
 * - O passo máximo da cena (`passoMaximo`) continua valendo: a ficha anda até
 *   o bloco dele no caminho. TERRENO CUSTA MAIS (22/12/2026, item 22): com
 *   `custoDaCasa`, o caminho é o mais barato e o passo acaba pelo custo.
 *
 * Só grade quadrada. Puro: sem store, sem rede, sem Pixi.
 */

/**
 * Teto da busca em blocos: um pedido de coordenada hostil nunca vira busca no
 * mapa inteiro. Passa de qualquer passo de batalha de mesa.
 */
export const LIMITE_DA_BUSCA_EM_BLOCOS = 120

export type RecusaEmBatalha = 'wall' | 'outside_floor' | 'occupied'

/**
 * `caminho`: as casas andadas, da de saída à de parada (B6: a prévia do
 * jogador desenha por ele). Fica no host; a resposta ao jogador não o leva.
 * `custo`: o gasto do Movimento, quando difere de `blocos` (terreno que pesa).
 */
export type PassoEmBatalha = { ok: true; x: number; y: number; blocos: number; custo?: number; caminho: readonly Casa[] } | { ok: false; reason: RecusaEmBatalha }

/** O trecho reto de um ponto a outro (px de mundo) é barrado por algo que não é parede? */
export type TrechoBarrado = (de: Point, ate: Point) => boolean

export interface PedidoEmBatalha {
  /** Tamanho da casa em px de mundo. */
  grid: number
  /** Casas do mapa na horizontal e na vertical (`MapData.width`, `MapData.height`). */
  colunas: number
  linhas: number
  /** Onde a ficha está e onde o jogador pediu, em px de mundo. */
  de: Point
  para: Point
  /** `Token.size`: a ficha de tamanho par fica no canto da grade. */
  tamanho: number
  /** Passo máximo da cena em blocos; `null` = livre. */
  passoMaximo: number | null
  /** Todas as paredes do piso da ficha, como o mestre as tem. */
  paredesDoHost: readonly ParedeDoPasso[]
  /** As paredes que o jogador conhece (o recorte que ele recebeu), no mesmo piso. */
  paredesDoJogador: readonly ParedeDoPasso[]
  /**
   * ÁGUA QUE BARRA e POÇO DA PLATAFORMA (`regras/movimento/aguaEVao.ts`), de ponto a ponto: o que segura no host e o
   * que o jogador já vê. Como nas paredes, o caminho desvia do que ele vê, e o host para antes do que ele não vê.
   */
  barradoNoHost?: TrechoBarrado
  barradoParaOJogador?: TrechoBarrado
  /** O ponto está no chão? (sem chão desenhado, tudo é chão). */
  noChao: (p: Point) => boolean
  /** Outra ficha que conta para "Fichas ocupam espaço" está neste ponto? */
  ocupada: (p: Point) => boolean
  /** TERRENO CUSTA MAIS (22/12/2026, item 22): o custo de casa a casa (`custoEntreCasas`). Ausente = 1 por casa, como sempre. */
  custoDaCasa?: CustoDaCasa
}

/** Meia casa para a ficha de tamanho par (ela ocupa o canto); zero para a de tamanho ímpar. */
function deslocamentoDaFicha(tamanho: number, grid: number): number {
  return Number.isInteger(tamanho) && tamanho % 2 === 0 ? grid / 2 : 0
}

/** O ponto (px de mundo) em que a ficha de `tamanho` casas para quando a casa de referência é `casa`. */
export function pontoDaCasaDaFicha(casa: Casa, tamanho: number, grid: number): Point {
  const centro = centroDaCasa(casa, grid)
  const deslocamento = deslocamentoDaFicha(tamanho, grid)
  return { x: centro.x + deslocamento, y: centro.y + deslocamento }
}

/** A casa de referência da ficha em `p`: a que contém o ponto (ou a de cima e à esquerda do canto, na ficha par). */
function casaDaFicha(p: Point, deslocamento: number, grid: number): Casa {
  return casaDoPonto({ x: p.x - deslocamento, y: p.y - deslocamento }, grid)
}

/** F2 (fatia B): a casa de referência do token com o centro em `p` e `tamanho` casas, a mesma do passo em batalha. */
export function casaDoToken(p: Point, tamanho: number, grid: number): Casa {
  return casaDaFicha(p, deslocamentoDaFicha(tamanho, grid), grid)
}

/** O mapa dos blocos do passo de uma ficha: as paredes, o que barra sem ser parede (nos pontos da ficha) e de onde ela sai. */
export function mapaDoPassoDaFicha(
  paredes: readonly ParedeDoPasso[],
  barrado: TrechoBarrado | undefined,
  ficha: { readonly x: number; readonly y: number; readonly tamanho: number },
  grade: { readonly grid: number; readonly colunas: number; readonly linhas: number },
): MapaDosBlocos {
  const { grid, colunas, linhas } = grade
  const deslocamento = deslocamentoDaFicha(ficha.tamanho, grid)
  const mapa = { ...montarMapaDosBlocos(paredes, grid, colunas, linhas), saida: { casa: casaDaFicha(ficha, deslocamento, grid), ponto: { x: ficha.x - deslocamento, y: ficha.y - deslocamento } } }
  if (barrado === undefined) return mapa
  // As paredes contam pela casa de referência; a água e o poço, por onde a ficha de tamanho par fica de fato.
  const naFicha = (p: Point): Point => (deslocamento === 0 ? p : { x: p.x + deslocamento, y: p.y + deslocamento })
  return { ...mapa, barrado: (de, ate) => barrado(naFicha(de), naFicha(ate)) }
}

/**
 * A ficha inteira na grade com o centro em `p` (px do mundo), como o alcance a confere: a pegada pela
 * casa de referência do passo (`casaDoToken`) e onde o corpo está de fato (`corpo`, lado = `size`
 * casas), para a ficha fora do centro da casa contar pela sobreposição (`casasDaFicha`). Um lugar só
 * para a mira, o chão e o host montarem a ficha que o alcance confere.
 */
export function pegadaDaFichaEm(p: Point, size: number | undefined, grid: number): PegadaNaGrade {
  const pegada = pegadaDaFicha(casaDoToken(p, size ?? 1, grid), size)
  if (!(grid > 0)) return pegada
  const lado = size === undefined || !Number.isFinite(size) || size <= 0 ? 1 : size
  return { ...pegada, corpo: { col: p.x / grid - lado / 2, row: p.y / grid - lado / 2, lado } }
}

/** A pegada da ficha com o que o relevo do mapa sabe dela: na ponte ou no ar, a altura dos olhos não é a do chão da casa. */
export function pegadaNoRelevo(ficha: FichaNoRelevo & Partial<Pick<Token, 'size'>>, grid: number, relevo: MapaComAlturas | undefined): PegadaNaGrade {
  const pegada = pegadaDaFichaEm(ficha, ficha.size, grid)
  const fora = relevo === undefined ? undefined : foraDoChao(relevo, ficha)
  return fora === undefined ? pegada : { ...pegada, foraDoChao: fora }
}

function limitarAoMapa(casa: Casa, colunas: number, linhas: number): Casa {
  const ultimaColuna = Math.max(0, Math.ceil(colunas) - 1)
  const ultimaLinha = Math.max(0, Math.ceil(linhas) - 1)
  return { col: Math.min(ultimaColuna, Math.max(0, casa.col)), row: Math.min(ultimaLinha, Math.max(0, casa.row)) }
}

/** O custo de chegar a cada casa do caminho. Sem terreno que pese, um por bloco. */
function custosDoCaminho(caminho: readonly Casa[], custoDaCasa: CustoDaCasa | undefined): number[] {
  let soma = 0
  return caminho.map((casa, k) => {
    const anterior = caminho[k - 1]
    if (anterior !== undefined) soma += custoDaCasa === undefined ? 1 : custoDaCasa(anterior, casa)
    return soma
  })
}

export function passoEmBatalha(pedido: PedidoEmBatalha): PassoEmBatalha {
  const { grid } = pedido
  const deslocamento = deslocamentoDaFicha(pedido.tamanho, grid)
  const pontoDaCasa = (casa: Casa): Point => pontoDaCasaDaFicha(casa, pedido.tamanho, grid)
  // Quem ficou além da borda do mapa começa pela casa da beira mais perto: do lado de fora não há casa.
  const casaDela = casaDaFicha(pedido.de, deslocamento, grid)
  const origem = dentroDoMapa({ width: pedido.colunas, height: pedido.linhas, grid }, pedido.de) ? casaDela : limitarAoMapa(casaDela, pedido.colunas, pedido.linhas)
  const destino = limitarAoMapa(casaDaFicha(pedido.para, deslocamento, grid), pedido.colunas, pedido.linhas)
  if (!pedido.noChao(pontoDaCasa(destino))) return { ok: false, reason: 'outside_floor' }

  // O caminho que o jogador faria com o que conhece: é o da prévia dele (B6).
  const montar = (paredes: readonly ParedeDoPasso[], barrado: TrechoBarrado | undefined): MapaDosBlocos =>
    mapaDoPassoDaFicha(paredes, barrado, { ...pedido.de, tamanho: pedido.tamanho }, pedido)
  const mapaDoJogador = montar(pedido.paredesDoJogador, pedido.barradoParaOJogador)
  const { custoDaCasa } = pedido
  const conhecido =
    custoDaCasa === undefined
      ? menorCaminhoEmBlocos(mapaDoJogador, origem, destino, LIMITE_DA_BUSCA_EM_BLOCOS)
      : menorCaminhoComCusto(mapaDoJogador, origem, destino, LIMITE_DA_BUSCA_EM_BLOCOS, custoDaCasa)
  if (conhecido === null) return { ok: false, reason: 'wall' }
  const caminho = conhecido.caminho
  const ultimo = caminho.length - 1
  const custos = custosDoCaminho(caminho, custoDaCasa)
  const paga = pedido.passoMaximo === null ? Infinity : Math.max(0, Math.floor(pedido.passoMaximo))
  // O custo só cresce: a última casa que o passo máximo paga.
  const ate = custos.filter((custo) => custo <= paga).length - 1

  // O host anda esse caminho com todas as paredes e para antes do primeiro passo que não vale.
  const oMesmo = pedido.paredesDoHost === pedido.paredesDoJogador && pedido.barradoNoHost === pedido.barradoParaOJogador
  const mapaDoHost = oMesmo ? mapaDoJogador : montar(pedido.paredesDoHost, pedido.barradoNoHost)
  let parada = 0
  for (let k = 1; k <= ate; k += 1) {
    const a = caminho[k - 1]
    const b = caminho[k]
    if (a === undefined || b === undefined) break
    if (conferirPasso(mapaDoHost, a, b) !== 'livre' || !pedido.noChao(pontoDaCasa(b))) break
    parada = k
  }

  // A casa PEDIDA ocupada recusa, como fora da batalha (só depois de saber que o caminho chega lá).
  if (parada === ultimo && pedido.ocupada(pontoDaCasa(destino))) return { ok: false, reason: 'occupied' }
  // Parou antes (passo máximo, ou o host barrou): recua até a última casa livre do caminho.
  while (parada > 0) {
    const casa = caminho[parada]
    if (casa === undefined || !pedido.ocupada(pontoDaCasa(casa))) break
    parada -= 1
  }
  const casaFinal = caminho[parada] ?? origem
  // Não saiu da casa, e o centro dela fica do outro lado do que a segurou: a ficha fica onde está.
  const ponto = parada === 0 && !chegaAoCentro(mapaDoHost, origem) ? pedido.de : pontoDaCasa(casaFinal)
  // O Movimento da batalha é um número inteiro: meia casa de custo gasta a casa toda.
  const custo = Math.ceil(custos[parada] ?? parada)
  return { ok: true, x: ponto.x, y: ponto.y, blocos: parada, ...(custo === parada ? {} : { custo }), caminho: caminho.slice(0, parada + 1) }
}

/**
 * ESBARRÃO (regra do usuário de 27/10: esbarrar REVELA E AVISA): andando o
 * `caminho` que o jogador faria com o que conhece, as paredes que ele NÃO
 * conhece (`conhecidas`, ids do recorte dele) e que barram o primeiro passo
 * barrado. É o que passa a valer como explorado para ele. Vazio quando nenhuma
 * parede desconhecida barra (a ficha parou por outro motivo: chão, passo
 * máximo, casa ocupada). `ficha`: de onde ela sai, como no passo.
 */
export function paredesQueBarramOCaminho<W extends ParedeDoPasso & { readonly id: string }>(
  caminho: readonly Casa[],
  paredesDoHost: readonly W[],
  conhecidas: ReadonlySet<string>,
  ficha: { readonly x: number; readonly y: number; readonly tamanho: number },
  grade: { readonly grid: number; readonly colunas: number; readonly linhas: number },
): W[] {
  const { grid } = grade
  const desconhecidas = paredesDoHost.filter((w) => !conhecidas.has(w.id) && paredeBarraOPasso(w))
  if (desconhecidas.length === 0) return []
  const mapa = mapaDoPassoDaFicha(desconhecidas, undefined, ficha, grade)
  for (let k = 1; k < caminho.length; k += 1) {
    const a = caminho[k - 1]
    const b = caminho[k]
    if (a === undefined || b === undefined || conferirPasso(mapa, a, b) === 'livre') continue
    // Só as que chegam perto das casas do passo: o teste parede a parede fica pequeno.
    const folga = grid * FOLGA_DA_QUINA
    const minX = Math.min(a.col, b.col) * grid - folga
    const maxX = (Math.max(a.col, b.col) + 1) * grid + folga
    const minY = Math.min(a.row, b.row) * grid - folga
    const maxY = (Math.max(a.row, b.row) + 1) * grid + folga
    return desconhecidas.filter((w) => {
      if (Math.max(w.x1, w.x2) < minX || Math.min(w.x1, w.x2) > maxX || Math.max(w.y1, w.y2) < minY || Math.min(w.y1, w.y2) > maxY) return false
      return conferirPasso(mapaDoPassoDaFicha([w], undefined, ficha, grade), a, b) !== 'livre'
    })
  }
  return []
}
