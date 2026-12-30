import type { MapData, Prop, Token } from '../types/map'
import type { Point } from '../pixi/world'
import { abreEFechaLigado, comPassagem, passagemFechada } from '../regras/abreEFecha/estado'
import { frasePassagemFechada } from '../regras/abreEFecha/textos'
import { dentroDoMapa, noMapaMaisPerto, type TamanhoComGrade } from '../regras/bordaDoMapa'
import { beiraDoMapa, caminhoConhecido, destinoConhecidoForaDoChao, isPointKnown, type KnownArea } from './knownPath'
import { disputamACasa } from '../regras/movimento/altura'
import { quemAPonteSepara } from '../regras/relevo/altura'
import { mapaParaAndarDaFicha, objetoSeguraNoPonto } from '../regras/movimento/paredes'
import { casaLeveNoPonto } from '../regras/cidade/paredes'
import { mapaEmQueElaAnda } from '../regras/veiculo/noAr'
import { MAX_PATH_SAMPLES } from './moveValidation'
import { findOccupant, tokensOccupy } from './movementRules'

/**
 * CLICAR PARA ANDAR (CAMINHOS F2). O jogador clica no chão e a ficha anda até
 * lá pelo que ele conhece; o caminho sai daqui (cliente) e o host valida cada
 * trecho, que vai MARCADO (`caminhada: true`). A marca só acrescenta recusas
 * no host: a chave da cena desligada e o trecho fora do conhecido.
 *
 * A chave é do mestre, por cena (`MapData.cliqueParaAndar`): ausente = ligada.
 */

/** As recusas que só o trecho marcado recebe do host. */
export type MotivoDaCaminhada = 'caminhada_desligada' | 'nevoa'

/**
 * Por que o clique não virou caminhada (o aviso do rodapé). `outside_floor` é
 * o destino que ele vê, mas fica fora do Chão de uma cena em "Fora do Chão:
 * bloqueado" (`lib/offFloor.ts`): a mesma recusa que o arrasto recebe do host.
 * `objeto` é o destino dentro de um objeto que barra (`lib/obstaculosDeObjeto.ts`). `casa_trancada` é a porta da casa do bairro.
 * `passagem_fechada` é a grade, a cancela ou a ponte à vista no meio do
 * caminho (`passagemNoCaminho`), com a frase dela.
 */
export type AvisoDoClique = 'caminhada_desligada' | 'caminho_desconhecido' | 'occupied' | 'outside_floor' | 'objeto' | 'casa_trancada' | 'passagem_fechada'

export type PlanoDaCaminhada =
  | { tipo: 'andar'; trechos: Point[]; destino: Point }
  | { tipo: 'aviso'; motivo: Exclude<AvisoDoClique, 'passagem_fechada'> }
  | { tipo: 'aviso'; motivo: 'passagem_fechada'; texto: string }

/** Casas em volta do destino ocupado onde se procura uma livre (anel quadrado). */
const RAIO_DA_BUSCA_EM_CASAS = 2
/** Teto de buscas de caminho para as casas livres: cada uma custa uma consulta ao motor. */
const MAX_CASAS_TENTADAS = 8
/** Amostras do trecho por casa: o passo com que o host confere o chão (`moveValidation`). */
const AMOSTRAS_POR_CASA = 4

/** Quantas peças fechadas se testa uma a uma para achar a que barra: cada uma é uma busca de caminho. */
const MAX_PASSAGENS_TENTADAS = 6

/**
 * "VOCÊ NÃO CONHECE O CAMINHO" COM A GRADE À VISTA (29/12/2026): sem caminho, a conta é refeita com as peças fechadas da tela dela
 * abertas. Chegou: a frase da que barra ("A grade está fechada."). A conta é a mesma do clique, pelo mapa e pela área que ela conhece:
 * com o destino ou a volta no escuro ela continua sem chegar, e a frase de sempre não conta que há algo além da grade.
 */
export function passagemNoCaminho(map: MapData, quemAnda: Token, destino: Point, area: KnownArea): string | null {
  const longe = (p: Prop): number => Math.hypot(p.x - quemAnda.x, p.y - quemAnda.y)
  const fechadas = map.props.filter((p) => abreEFechaLigado(p) && passagemFechada(p)).sort((a, b) => longe(a) - longe(b))
  if (fechadas.length === 0) return null
  const chegaCom = (abertas: readonly Prop[]): boolean => {
    const aberto = { ...map, props: map.props.map((p) => (abertas.includes(p) ? comPassagem(p, true) : p)) }
    return caminhoConhecido(mapaParaAndarDaFicha(aberto, quemAnda), quemAnda, destino, area).tipo === 'caminho'
  }
  if (!chegaCom(fechadas)) return null
  return frasePassagemFechada(fechadas.slice(0, MAX_PASSAGENS_TENTADAS).find((p) => chegaCom([p])) ?? fechadas[0])
}

/** Ausente = ligada: só `false` desliga. */
export function cliqueParaAndarLigado(map: Pick<MapData, 'cliqueParaAndar'>): boolean {
  return map.cliqueParaAndar !== false
}

/**
 * A cena com a chave em `ligado`. Ligar TIRA o campo (o mapa volta ao de
 * antes, e o arquivo salva igual); o mesmo valor devolve o mesmo mapa (sem
 * passo vazio no desfazer).
 */
export function comCliqueParaAndar(map: MapData, ligado: boolean): MapData {
  if (ligado) {
    if (map.cliqueParaAndar === undefined) return map
    const { cliqueParaAndar: _antes, ...resto } = map
    return resto
  }
  return map.cliqueParaAndar === false ? map : { ...map, cliqueParaAndar: false }
}

/**
 * O trecho de `de` até `para` fica todo no que o jogador conhece (visão de
 * agora ou memória, fora de zona oculta)? É a conferência do HOST no trecho
 * marcado: amostra no mesmo passo do chão (`moveValidation`), sem a origem
 * (a ficha já está lá). Mais frouxa que a máscara do cliente (que confere os
 * cantos de cada amostra), então trecho que o cliente calculou passa. A ficha
 * que ficou além da borda do mapa volta: do lado de fora não há o que conhecer.
 */
export function trechoNoConhecido(map: TamanhoComGrade, de: Point, para: Point, area: KnownArea): boolean {
  if (![de.x, de.y, para.x, para.y].every(Number.isFinite)) return false
  const passo = Math.max(map.grid / AMOSTRAS_POR_CASA, 1)
  const querido = Math.ceil(Math.hypot(para.x - de.x, para.y - de.y) / passo)
  // Coordenada hostil (longe demais) não vira laço gigante no host: além do teto, recusa.
  if (!Number.isFinite(querido) || querido > MAX_PATH_SAMPLES) return false
  const amostras = Math.max(1, querido)
  const voltando = !dentroDoMapa(map, de)
  const beira = beiraDoMapa(map)
  for (let k = 1; k <= amostras; k += 1) {
    const t = k / amostras
    const p = { x: de.x + (para.x - de.x) * t, y: de.y + (para.y - de.y) * t }
    if (!(voltando && !dentroDoMapa(map, p)) && !isPointKnown(area, noMapaMaisPerto(beira, p))) return false
  }
  return true
}

/**
 * Centros das casas a até `RAIO_DA_BUSCA_EM_CASAS` da casa do `alvo`, do mais
 * perto ao mais longe do ponto clicado (empate: a ordem da varredura, de cima
 * para baixo e da esquerda para a direita).
 */
function casasEmVolta(map: Pick<MapData, 'grid' | 'width' | 'height'>, alvo: Point): Point[] {
  const coluna = Math.floor(alvo.x / map.grid)
  const linha = Math.floor(alvo.y / map.grid)
  const casas: Point[] = []
  for (let dy = -RAIO_DA_BUSCA_EM_CASAS; dy <= RAIO_DA_BUSCA_EM_CASAS; dy += 1) {
    for (let dx = -RAIO_DA_BUSCA_EM_CASAS; dx <= RAIO_DA_BUSCA_EM_CASAS; dx += 1) {
      const c = coluna + dx
      const l = linha + dy
      if (c < 0 || l < 0 || c >= map.width || l >= map.height) continue
      casas.push({ x: (c + 0.5) * map.grid, y: (l + 0.5) * map.grid })
    }
  }
  return casas.sort((a, b) => Math.hypot(a.x - alvo.x, a.y - alvo.y) - Math.hypot(b.x - alvo.x, b.y - alvo.y))
}

/**
 * O plano do clique em `alvo` para a ficha `quemAnda`, só com o que a tela
 * conhece. Chave desligada: aviso. Destino ocupado (a cena liga "Fichas ocupam
 * espaço" e há ficha VISTA ali): a casa livre mais próxima do clique que tem
 * caminho conhecido, em vez da recusa `occupied` do host.
 */
export function planejarCaminhada(naTela: MapData, quemAnda: Token, alvo: Point, area: KnownArea): PlanoDaCaminhada {
  // NO AR (30/12/2026): quem dirige o que voa clica por cima de parede, casa e objeto; só a borda e o que ela não conhece seguram.
  const map = mapaEmQueElaAnda(naTela, quemAnda)
  // CASA DO BAIRRO (P30): bater na porta responde antes de tudo, até com a caminhada desligada. A que contém a ficha não a segura.
  const casa = casaLeveNoPonto(map, alvo)
  if (casa !== null && casa.lugar !== casaLeveNoPonto(map, quemAnda)?.lugar) return { tipo: 'aviso', motivo: 'casa_trancada' }
  if (!cliqueParaAndarLigado(map)) return { tipo: 'aviso', motivo: 'caminhada_desligada' }
  // ALTURA (22/12/2026, item 22): a ficha que voa bem acima não ocupa a casa, e a que passa por cima não desvia do móvel.
  const separa = quemAPonteSepara(map, quemAnda)
  const quemDisputa = map.tokens.filter((t) => disputamACasa(t, quemAnda) && separa?.(t) !== true)
  const ocupado = (p: Point): boolean => tokensOccupy(map) && findOccupant(quemDisputa, quemAnda.id, p, map.grid) !== undefined
  const destinoPedido = { x: Math.round(alvo.x), y: Math.round(alvo.y) }
  // BARRANCO: o caminho desvia do barranco que ele vê (rampa e ponta do risco deixam passar).
  // OBJETO QUE BARRA: e contorna o objeto grande que ele vê; a ficha que está dentro de um sai.
  const mapaQueAnda = mapaParaAndarDaFicha(map, quemAnda)
  if (!ocupado(destinoPedido)) {
    const r = caminhoConhecido(mapaQueAnda, quemAnda, destinoPedido, area)
    if (r.tipo === 'caminho') return { tipo: 'andar', trechos: r.trechos, destino: destinoPedido }
    // O destino fica dentro de um objeto que barra (só os que a tela dele recebeu): a frase da recusa do host.
    if (objetoSeguraNoPonto(map, quemAnda, destinoPedido)) return { tipo: 'aviso', motivo: 'objeto' }
    const texto = passagemNoCaminho(map, quemAnda, destinoPedido, area)
    if (texto !== null) return { tipo: 'aviso', motivo: 'passagem_fechada', texto }
    // Ele conhece o ponto; quem barra é a borda do Chão. No escuro, a frase de sempre.
    return { tipo: 'aviso', motivo: destinoConhecidoForaDoChao(mapaQueAnda, destinoPedido, area) ? 'outside_floor' : 'caminho_desconhecido' }
  }
  let tentadas = 0
  for (const casa of casasEmVolta(map, alvo)) {
    if (tentadas >= MAX_CASAS_TENTADAS) break
    const destino = { x: Math.round(casa.x), y: Math.round(casa.y) }
    if (ocupado(destino) || !isPointKnown(area, destino)) continue
    tentadas += 1
    const r = caminhoConhecido(mapaQueAnda, quemAnda, destino, area)
    if (r.tipo === 'caminho') return { tipo: 'andar', trechos: r.trechos, destino }
  }
  return { tipo: 'aviso', motivo: 'occupied' }
}
