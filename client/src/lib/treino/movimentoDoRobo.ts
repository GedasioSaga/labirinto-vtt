import { casasDaExplosao } from '../batalha/alcance/casas'
import { olhaNaDiagonal, usaDirecao, type FormaDoAlcance } from '../batalha/alcance/forma'
import { casasDaFormaDeQuemUsa, conjuntoDasCasas, fichaNasCasas, fichasNaForma, foraDasCasas, type CandidatoNaForma, type MapaDoAlcance } from '../batalha/alcance/quemEntra'
import { DIRECOES, distanciaEmCasas, distanciaEntreFichas, LADOS_DA_MIRA, pegadaDaCasa, type Casa, type LadoDaMira, type PegadaNaGrade } from '../batalha/area'
import type { ParedeDoPasso } from '../batalha/blocos'
import { passoEmBatalha } from '../batalha/movimentoEmBatalha'

/**
 * O MOVIMENTO DO ROBÔ NO MAPA SIMPLES (balanceador completo, docs/design/balanceador-completo/PLANO.md §5.3 e B7): para
 * onde a ficha anda na vez e onde a área cai. Puro e determinístico: a mesma luta dá as mesmas casas.
 *
 * - O ANDAR: para cada golpe, na ordem do robô, se o alvo já está no alcance, nada a andar; senão, a casa livre mais perto
 *   (dentro do que sobra do limite da vez) de onde o golpe alcança; vale o primeiro golpe que dá; empate pela ordem das
 *   casas (linha a linha). Nenhum golpe alcança: anda o que sobra na direção do alvo. A grade não tem paredes: a distância
 *   em blocos é a do xadrez, e o caminho é o do passo da batalha do app (`passoEmBatalha`, o mesmo do duelo do site).
 * - A ÁREA: a colocação (a direção, ou o centro na ficha de um inimigo) que pega mais inimigos; a técnica que pega todos
 *   não cai em cima de aliado. Pela mesma conta do host (`casasDaFormaDeQuemUsa`, `casasDaExplosao`, `fichasNaForma`).
 */

/** Casas por vez da ficha sem rank de Agilidade (o limite `null` da vez): o plano dá 6, e o resultado avisa. */
export const CASAS_SEM_LIMITE = 6

/** As formas que pegam mais de uma ficha pela casa (a área); `alvo` e `si` são de alvo escolhido. */
export function formaDeArea(forma: FormaDoAlcance): boolean {
  return forma.tipo !== 'alvo' && forma.tipo !== 'si'
}

/** Onde a área cai: a direção (a linha, o leque, o quadrado à frente), a casa do centro ou a ficha do centro. */
export interface OndeDaArea {
  ponto?: Casa
  centroId?: string
  direcao?: LadoDaMira
}

export interface ColocacaoDaArea extends OndeDaArea {
  /** Quem a área pega e o robô marca: só inimigos (na que pega todos, a colocação já veio sem aliado). */
  tokenIds: string[]
}

/** Quem a área pega entre as `fichas`; `null` = a colocação pega aliado na técnica que pega todos, ou não pega inimigo. */
function quemPega(casas: readonly Casa[], fichas: readonly CandidatoNaForma[], pegaTodos: boolean): string[] | null {
  const dentro = new Set(fichasNaForma(casas, fichas, 'todos'))
  const inimigos: string[] = []
  for (const ficha of fichas) {
    if (!dentro.has(ficha.tokenId)) continue
    if (ficha.inimigo) inimigos.push(ficha.tokenId)
    else if (pegaTodos) return null
  }
  return inimigos.length === 0 ? null : inimigos
}

/**
 * A colocação da área de `forma`, saindo de `quemUsa`, que pega mais inimigos entre `fichas` (as de pé, menos quem usa).
 * Empate: a que pega o `preferido` (o alvo sugerido), depois a primeira (as direções na ordem da mira, os centros na ordem
 * das fichas). `pegaTodos`: a técnica que pega todos (aliado inclusive) não cai em cima de aliado. `null` = nenhuma pega
 * inimigo.
 */
export function melhorColocacao(forma: FormaDoAlcance, quemUsa: PegadaNaGrade, fichas: readonly CandidatoNaForma[], pegaTodos: boolean, mapa: MapaDoAlcance, preferido: string | null): ColocacaoDaArea | null {
  let melhor: ColocacaoDaArea | null = null
  let nota = 0
  const pesar = (tokenIds: string[] | null, onde: OndeDaArea): void => {
    if (tokenIds === null) return
    const essa = tokenIds.length * 2 + (preferido !== null && tokenIds.includes(preferido) ? 1 : 0)
    if (essa <= nota) return
    nota = essa
    melhor = { tokenIds, ...onde }
  }
  if (forma.tipo === 'ponto' || forma.tipo === 'ficha') {
    const acesas = conjuntoDasCasas(casasDaFormaDeQuemUsa(forma, quemUsa, null, mapa))
    for (const centro of fichas) {
      // O centro na ficha de um inimigo que o alcance deixa (colado em quem usa também vale, como a granada aos pés).
      if (!centro.inimigo || (distanciaEntreFichas(quemUsa, centro.ficha) > 0 && !fichaNasCasas(acesas, centro.ficha))) continue
      const onde: OndeDaArea = forma.tipo === 'ponto' ? { ponto: { col: centro.ficha.col, row: centro.ficha.row } } : { centroId: centro.tokenId }
      pesar(quemPega(casasDaExplosao({ forma, centro: centro.ficha, ...mapa }), fichas, pegaTodos), onde)
    }
    return melhor
  }
  if (!usaDirecao(forma) && !olhaNaDiagonal(forma)) {
    pesar(quemPega(casasDaFormaDeQuemUsa(forma, quemUsa, null, mapa), fichas, pegaTodos), {})
    return melhor
  }
  for (const direcao of olhaNaDiagonal(forma) ? LADOS_DA_MIRA : DIRECOES) pesar(quemPega(casasDaFormaDeQuemUsa(forma, quemUsa, direcao, mapa), fichas, pegaTodos), { direcao })
  return melhor
}

/**
 * O golpe de alvo escolhido alcança `alvo` saindo de `quemUsa`? A conta do host (`foraDasCasas`), com o atalho da distância
 * para a forma `alvo` (sem parede, a casa do alvo está acesa quando a distância do xadrez está entre `de` e `ate`: a mesma
 * conta de `naForma` em `alcance/casas.ts`), porque a busca do andar pergunta isso para cada casa da grade.
 */
export function alcancaOAlvo(forma: FormaDoAlcance, quemUsa: PegadaNaGrade, alvo: { tokenId: string; ficha: PegadaNaGrade }, mapa: MapaDoAlcance): boolean {
  if (forma.tipo === 'alvo' && mapa.segmentos.length === 0) {
    const distancia = distanciaEntreFichas(quemUsa, alvo.ficha)
    return distancia >= (forma.de ?? 1) && distancia <= forma.ate
  }
  return foraDasCasas({ forma, quemUsa, quemUsaTokenId: '', direcao: null, mapa, centro: null, alvos: [alvo] }) === null
}

export interface PedidoDoAndar {
  /** A casa de quem anda. */
  de: Casa
  /** As casas que sobram do limite da vez (já descontado o que andou). */
  restante: number
  colunas: number
  linhas: number
  /** Outra ficha está nesta casa (a de quem anda não conta). */
  ocupada: (casa: Casa) => boolean
  /** Os golpes, na ordem do robô: saindo desta casa, ele alcança o alvo dele? */
  golpes: readonly ((de: PegadaNaGrade) => boolean)[]
  /** A casa do alvo sugerido, para onde ir quando nenhum golpe alcança no limite; `null` = sem alvo. */
  alvo: Casa | null
}

/** As casas livres a até `restante` da casa `de` (sem ela), da mais perto à mais longe; empate linha a linha. */
function casasNoLimite(pedido: Pick<PedidoDoAndar, 'de' | 'restante' | 'colunas' | 'linhas' | 'ocupada'>): Casa[] {
  const { de, restante } = pedido
  const casas: Casa[] = []
  for (let row = Math.max(0, de.row - restante); row <= Math.min(pedido.linhas - 1, de.row + restante); row += 1) {
    for (let col = Math.max(0, de.col - restante); col <= Math.min(pedido.colunas - 1, de.col + restante); col += 1) {
      const casa = { col, row }
      if ((col !== de.col || row !== de.row) && !pedido.ocupada(casa)) casas.push(casa)
    }
  }
  // `sort` é estável: no empate da distância fica a ordem da grade (linha a linha, da esquerda para a direita).
  return casas.sort((a, b) => distanciaEmCasas(a, de) - distanciaEmCasas(b, de))
}

/** Para onde a ficha anda nesta vez; `null` = fica (já alcança, sem limite, sem casa melhor). Ver o topo. */
export function destinoDoAndar(pedido: PedidoDoAndar): Casa | null {
  if (pedido.restante <= 0 || pedido.golpes.length === 0) return null
  const aqui = pegadaDaCasa(pedido.de)
  const casas = casasNoLimite(pedido)
  for (const alcanca of pedido.golpes) {
    if (alcanca(aqui)) return null
    const achada = casas.find((casa) => alcanca(pegadaDaCasa(casa)))
    if (achada !== undefined) return achada
  }
  const { alvo } = pedido
  if (alvo === null) return null
  let melhor: Casa | null = null
  let perto = distanciaEmCasas(pedido.de, alvo)
  for (const casa of casas) {
    const distancia = distanciaEmCasas(casa, alvo)
    if (distancia < perto) {
      perto = distancia
      melhor = casa
    }
  }
  return melhor
}

/** A grade do treino não tem paredes (como a Arena do app). */
const SEM_PAREDES: readonly ParedeDoPasso[] = []

/** O andar pelo passo da batalha do app, na grade de 1 unidade por casa: as casas andadas e os blocos. `null` = não anda. */
export function caminhoDoAndar(de: Casa, para: Casa, colunas: number, linhas: number, ocupada: (casa: Casa) => boolean): { caminho: readonly Casa[]; blocos: number; para: Casa } | null {
  const centro = (casa: Casa): { x: number; y: number } => ({ x: casa.col + 0.5, y: casa.row + 0.5 })
  const passo = passoEmBatalha({
    grid: 1,
    colunas,
    linhas,
    de: centro(de),
    para: centro(para),
    tamanho: 1,
    passoMaximo: null,
    // A mesma lista nos dois: o passo monta o mapa dos blocos uma vez só.
    paredesDoHost: SEM_PAREDES,
    paredesDoJogador: SEM_PAREDES,
    noChao: () => true,
    ocupada: (ponto) => ocupada({ col: Math.floor(ponto.x), row: Math.floor(ponto.y) }),
  })
  if (!passo.ok || passo.blocos === 0) return null
  return { caminho: passo.caminho, blocos: passo.blocos, para: { col: Math.floor(passo.x), row: Math.floor(passo.y) } }
}
