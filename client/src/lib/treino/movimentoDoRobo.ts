import { casasDaExplosao } from '../batalha/alcance/casas'
import { olhaNaDiagonal, usaDirecao, type FormaDoAlcance } from '../batalha/alcance/forma'
import { casasDaFormaDeQuemUsa, conjuntoDasCasas, fichaNasCasas, fichasNaForma, foraDasCasas, type CandidatoNaForma, type MapaDoAlcance } from '../batalha/alcance/quemEntra'
import { DIRECOES, distanciaEmCasas, distanciaEntreFichas, LADOS_DA_MIRA, pegadaDaCasa, type Casa, type LadoDaMira, type PegadaNaGrade } from '../batalha/area'
import { menorCaminhoEmBlocos, montarMapaDosBlocos, type ParedeDoPasso } from '../batalha/blocos'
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
  /**
   * Quem a área pega e o robô marca: os inimigos e, na que pega todos com o aliado de ganho (`ganha`), os aliados dentro
   * (depois dos inimigos). Na `evita`, a colocação já veio sem aliado.
   */
  tokenIds: string[]
}

/**
 * B7c (d): como a área trata o aliado dentro dela, pelo "em quem" de cada efeito (L4, EMQ). `fora` = a técnica só pega
 * inimigos (o aliado nem entra); `evita` = pega todos e o dano (ou um efeito sem lado) cai no aliado: não cai em cima
 * dele; `neutro` = pega todos, mas nada cai no aliado (conta como ninguém); `ganha` = pega todos, o dano só nos
 * inimigos e algo bom só nos aliados (a cura da Luz Sagrada): o aliado dentro conta como ganho, o mesmo peso de um inimigo.
 */
export type AliadoNaArea = 'fora' | 'evita' | 'neutro' | 'ganha'

/** Quem a área pega entre as `fichas`; `null` = a colocação pega aliado na técnica que o evita, ou não pega inimigo. */
function quemPega(casas: readonly Casa[], fichas: readonly CandidatoNaForma[], aliado: AliadoNaArea): string[] | null {
  const dentro = new Set(fichasNaForma(casas, fichas, 'todos'))
  const inimigos: string[] = []
  const aliados: string[] = []
  for (const ficha of fichas) {
    if (!dentro.has(ficha.tokenId)) continue
    if (ficha.inimigo) inimigos.push(ficha.tokenId)
    else if (aliado === 'evita') return null
    else if (aliado === 'ganha') aliados.push(ficha.tokenId)
  }
  return inimigos.length === 0 ? null : [...inimigos, ...aliados]
}

/**
 * A colocação da área de `forma`, saindo de `quemUsa`, que pega mais inimigos entre `fichas` (as de pé, menos quem usa).
 * Empate: a que pega o `preferido` (o alvo sugerido), depois a primeira (as direções na ordem da mira, os centros na ordem
 * das fichas). `aliado` (B7c (d)): a técnica que pega todos e machuca o aliado não cai em cima dele; a que só faz bem a
 * ele conta o aliado dentro como ganho (`AliadoNaArea`). `null` = nenhuma pega inimigo.
 */
export function melhorColocacao(forma: FormaDoAlcance, quemUsa: PegadaNaGrade, fichas: readonly CandidatoNaForma[], aliado: AliadoNaArea, mapa: MapaDoAlcance, preferido: string | null): ColocacaoDaArea | null {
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
      pesar(quemPega(casasDaExplosao({ forma, centro: centro.ficha, ...mapa }), fichas, aliado), onde)
    }
    return melhor
  }
  if (!usaDirecao(forma) && !olhaNaDiagonal(forma)) {
    pesar(quemPega(casasDaFormaDeQuemUsa(forma, quemUsa, null, mapa), fichas, aliado), {})
    return melhor
  }
  for (const direcao of olhaNaDiagonal(forma) ? LADOS_DA_MIRA : DIRECOES) pesar(quemPega(casasDaFormaDeQuemUsa(forma, quemUsa, direcao, mapa), fichas, aliado), { direcao })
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
  /** B7c (b2): só as casas que passam aqui (quem pôs a Guarda fica perto do guardado). Ausente = todas. */
  permitida?: (casa: Casa) => boolean
  /** L7 (MUR): as paredes da Muralha (1 unidade por casa): só vale a casa que o andar alcança, dando a volta, no `restante`. Ausente = sem paredes. */
  paredes?: readonly ParedeDoPasso[]
  /**
   * Bloco 18 (a opção `contornar`): nenhuma casa do limite fica mais perto do alvo na conta do xadrez (as do meio
   * ocupadas, a ficha caída inclusive): anda pela distância a pé, dando a volta (`passosAteOAlvo`). Ausente = fica.
   */
  contornar?: boolean
}

/** As 8 vizinhas de uma casa (as do xadrez: a diagonal custa 1, como `distanciaEmCasas`). */
const VIZINHAS: readonly Casa[] = [
  { col: -1, row: -1 },
  { col: 0, row: -1 },
  { col: 1, row: -1 },
  { col: -1, row: 0 },
  { col: 1, row: 0 },
  { col: -1, row: 1 },
  { col: 0, row: 1 },
  { col: 1, row: 1 },
]

/**
 * Bloco 18 (o robô parado no mapa, "Para o bloco 18" do plano do balanceador): quantos passos a pé de cada casa até o
 * alvo, dando a volta nas casas ocupadas (a ficha caída segue na casa dela, como na Arena: `casaOcupadaNaArena`). A
 * conta do xadrez não vê quem está no meio: a Presa de 1 casa por vez, com caídos entre ela e o Bastião, não achava casa
 * "mais perto" e passava a vez até o teto. Busca em largura a partir do alvo, 8 vizinhas, a casa ocupada não passa (a
 * Muralha já é ocupada na `ocupada` do robô). `Infinity` = não chega.
 */
function passosAteOAlvo(alvo: Casa, colunas: number, linhas: number, ocupada: (casa: Casa) => boolean): (casa: Casa) => number {
  const chave = (casa: Casa): number => casa.row * colunas + casa.col
  const passos = new Map<number, number>([[chave(alvo), 0]])
  const fila: Casa[] = [alvo]
  for (let i = 0; i < fila.length; i += 1) {
    const casa = fila[i]
    if (casa === undefined) break
    const daqui = (passos.get(chave(casa)) ?? 0) + 1
    for (const passo of VIZINHAS) {
      const vizinha = { col: casa.col + passo.col, row: casa.row + passo.row }
      if (vizinha.col < 0 || vizinha.row < 0 || vizinha.col >= colunas || vizinha.row >= linhas) continue
      if (passos.has(chave(vizinha)) || ocupada(vizinha)) continue
      passos.set(chave(vizinha), daqui)
      fila.push(vizinha)
    }
  }
  return (casa) => passos.get(chave(casa)) ?? Number.POSITIVE_INFINITY
}

/** As casas livres a até `restante` da casa `de` (sem ela, e só as `permitida`), da mais perto à mais longe; empate linha a linha. */
function casasNoLimite(pedido: Pick<PedidoDoAndar, 'de' | 'restante' | 'colunas' | 'linhas' | 'ocupada' | 'permitida' | 'paredes'>): Casa[] {
  const { de, restante } = pedido
  // L7 (MUR): com a Muralha, a casa do outro lado dela só vale se o caminho que dá a volta cabe no limite.
  const comParedes = pedido.paredes === undefined || pedido.paredes.length === 0 ? null : montarMapaDosBlocos(pedido.paredes, 1, pedido.colunas, pedido.linhas)
  const chega = (casa: Casa): boolean => {
    if (comParedes === null) return true
    const caminho = menorCaminhoEmBlocos(comParedes, de, casa, restante)
    return caminho !== null && caminho.blocos <= restante
  }
  const casas: Casa[] = []
  for (let row = Math.max(0, de.row - restante); row <= Math.min(pedido.linhas - 1, de.row + restante); row += 1) {
    for (let col = Math.max(0, de.col - restante); col <= Math.min(pedido.colunas - 1, de.col + restante); col += 1) {
      const casa = { col, row }
      if ((col !== de.col || row !== de.row) && !pedido.ocupada(casa) && (pedido.permitida?.(casa) ?? true) && chega(casa)) casas.push(casa)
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
  if (melhor !== null || pedido.contornar !== true) return melhor
  // Bloco 18: nada fica mais perto no xadrez; a pé, dando a volta, a casa do limite com menos passos até o alvo.
  const passos = passosAteOAlvo(alvo, pedido.colunas, pedido.linhas, pedido.ocupada)
  let menos = passos(pedido.de)
  for (const casa of casas) {
    const n = passos(casa)
    if (n < menos) {
      menos = n
      melhor = casa
    }
  }
  return melhor
}

/** A grade do treino não tem paredes (como a Arena do app). */
const SEM_PAREDES: readonly ParedeDoPasso[] = []

/**
 * O andar pelo passo da batalha do app, na grade de 1 unidade por casa: as casas andadas e os blocos. `null` = não anda.
 * L7 (MUR): `paredes` = as da Muralha (`paredesDaMuralha` com 1 unidade por casa): o andar dá a volta, como no app.
 */
export function caminhoDoAndar(de: Casa, para: Casa, colunas: number, linhas: number, ocupada: (casa: Casa) => boolean, paredes: readonly ParedeDoPasso[] = SEM_PAREDES): { caminho: readonly Casa[]; blocos: number; para: Casa } | null {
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
    paredesDoHost: paredes,
    paredesDoJogador: paredes,
    noChao: () => true,
    ocupada: (ponto) => ocupada({ col: Math.floor(ponto.x), row: Math.floor(ponto.y) }),
  })
  if (!passo.ok || passo.blocos === 0) return null
  return { caminho: passo.caminho, blocos: passo.blocos, para: { col: Math.floor(passo.x), row: Math.floor(passo.y) } }
}
