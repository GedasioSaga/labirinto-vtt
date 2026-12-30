import { oQueHaNoPasso, ponteDepoisDoPasso, type FichaNoRelevo, type LugarLivre } from '../../regras/relevo/altura'
import type { MapaComAlturas } from '../../regras/relevo/dePe'
import type { RegionPoint } from '../../types/map'
import { distanciaEmCasas, type Casa } from './area'
import type { MoverDoGolpe, TrechoDaFicha } from './combate'

/**
 * O DESLOCAMENTO (kit magnético, docs/design/kit-magnetico/PLANO.md D6, E3): um caminho só para o empurrão do item,
 * o Mover da técnica, a resposta da Pergunta que puxa ou empurra e o Impacto com casas. Casa por casa (na diagonal
 * quando estão na diagonal), parando antes da parede, da outra ficha e da borda do mapa; no "perto", para colado em
 * quem puxa (sem colisão). A mesa (`MesaDaBatalha.deslocarToken`), a mira e o papel do editor passam por aqui.
 *
 * Puro: sem store, sem mapa (o `passo` diz o que há na próxima casa).
 */

/** A QUEDA NO RELEVO (29/12/2026): a ficha passou da beira e caiu `queda` de altura (1 = 1 quadrado = 1,5 m) até a casa `em`. */
export interface QuedaNoRelevo {
  queda: number
  em: Casa
}

/** O que há na próxima casa: livre, parede no meio, fora do mapa, a própria referência (quem puxa), outra ficha (o token dela) ou a beira de uma queda. */
export type PassoDoDeslocamento = 'livre' | 'parede' | 'borda' | 'colado' | { ficha: string } | QuedaNoRelevo

/** Onde parou: no fim das casas, colado em quem puxa, antes da parede, na borda, antes de outra ficha (o token dela), ou no pé de onde caiu. */
export type ParadaDoDeslocamento = 'fim' | Exclude<PassoDoDeslocamento, 'livre'>

export interface CaminhoDoDeslocamento {
  /** As casas por onde passou, da primeira à última; vazia = ficou onde estava. */
  casas: Casa[]
  parou: ParadaDoDeslocamento
}

/**
 * Para longe de quem usa (o empurrão) ou na direção dele (o puxão). L7 (MOV): `ate` = anda casa por casa até ENTRAR na
 * casa de referência (o "pelo chão" da casa escolhida); `salto` = vai direto à casa de referência, sem passar pelas do
 * meio (o salto, o teleporte e a troca de lugar): só a casa de chegada conta, e a ficha de referência que está nela não
 * barra (a troca).
 */
export type RumoDoDeslocamento = 'longe' | 'perto' | 'ate' | 'salto'

/** Teto das casas de um deslocamento (o mesmo do empurrão do item). */
export const DESLOCAMENTO_MAX = 12

/** Coladas: a mesma casa ou uma das 8 em volta (a distância do xadrez). */
export function casasColadas(a: Casa, b: Casa): boolean {
  return Math.max(Math.abs(a.col - b.col), Math.abs(a.row - b.row)) <= 1
}

/** Um passo de `de` para longe de `referencia` (ou na direção dela, `perto`); `null` = na mesma casa. */
export function passoDoRumo(referencia: Casa, de: Casa, rumo: RumoDoDeslocamento): { col: number; row: number } | null {
  const sinal = rumo === 'longe' ? 1 : -1
  const col = Math.sign(de.col - referencia.col) * sinal
  const row = Math.sign(de.row - referencia.row) * sinal
  return col === 0 && row === 0 ? null : { col: col === 0 ? 0 : col, row: row === 0 ? 0 : row }
}

/**
 * O caminho de `movido` até `casas` casas para longe de `referencia` (ou na direção dela). O lado é refeito a cada
 * casa: no "longe" dá a mesma reta do empurrão de antes (o sinal não muda andando para longe); no "perto" a ficha
 * corrige a diagonal até ficar colada. `passo(de, para)` diz o que há na próxima casa; o primeiro que não for
 * `livre` para o caminho ANTES dela.
 */
export function caminhoDoDeslocamento(referencia: Casa, movido: Casa, casas: number, rumo: RumoDoDeslocamento, passo: (de: Casa, para: Casa) => PassoDoDeslocamento): CaminhoDoDeslocamento {
  const caminho: Casa[] = []
  let atual = movido
  const teto = Math.max(0, Math.min(Math.trunc(casas), DESLOCAMENTO_MAX))
  if (rumo === 'salto') return saltoAte(referencia, movido, teto, passo)
  for (let n = 0; n < teto; n += 1) {
    if (rumo === 'ate' && mesmaCasa(atual, referencia)) return { casas: caminho, parou: 'fim' }
    if (rumo === 'perto' && casasColadas(atual, referencia)) return { casas: caminho, parou: 'colado' }
    const lado = passoDoRumo(referencia, atual, rumo)
    if (lado === null) return { casas: caminho, parou: rumo === 'perto' ? 'colado' : 'fim' }
    const proxima = { col: atual.col + lado.col, row: atual.row + lado.row }
    const ha = passo(atual, proxima)
    if (ehQueda(ha)) return { casas: [...caminho, ha.em], parou: ha }
    if (ha !== 'livre') return { casas: caminho, parou: ha }
    caminho.push(proxima)
    atual = proxima
  }
  return { casas: caminho, parou: rumo === 'perto' && casasColadas(atual, referencia) ? 'colado' : 'fim' }
}

export interface PassosNoRelevo {
  /** O que o relevo faz com quem é levado de um ponto ao vizinho (o meio da `casa`): para cima bate, para baixo cai até o pé. */
  passo: (de: RegionPoint, para: RegionPoint, casa: Casa) => PassoDoDeslocamento
  /** Neste ponto do caminho ela está em cima de uma ponte ou no chão? */
  camada: (p: RegionPoint) => 'cima' | 'baixo'
}

/** A `ficha` levada casa por casa: quem entra na ponte num passo está nela no seguinte. `livre`: dá para cair ali? */
export function passosNoRelevo(map: MapaComAlturas, ficha: FichaNoRelevo, grade: number, livre?: LugarLivre): PassosNoRelevo {
  const lugar = ({ x, y }: RegionPoint): string => `${x},${y}`
  const pontes = new Map([[lugar(ficha), ficha.naPonte]])
  return {
    passo: (de, para, casa) => {
      const agora: FichaNoRelevo = { ...ficha, x: de.x, y: de.y, naPonte: pontes.get(lugar(de)) }
      const ha = oQueHaNoPasso(map, agora, para, livre)
      if (ha === 'sobe') return 'parede'
      if (ha !== 'nada') return { queda: ha.cai, em: { col: casa.col + Math.round((ha.para.x - para.x) / grade), row: casa.row + Math.round((ha.para.y - para.y) / grade) } }
      pontes.set(lugar(para), ponteDepoisDoPasso(map, agora, para))
      return 'livre'
    },
    camada: (p) => (pontes.get(lugar(p)) === undefined ? 'baixo' : 'cima'),
  }
}

export const ehQueda = (parou: ParadaDoDeslocamento | PassoDoDeslocamento): parou is QuedaNoRelevo => typeof parou === 'object' && 'queda' in parou

/** Os dois caminhos deram no mesmo, com a mesma parada? A queda se compara pelo que ela é: duas contas nunca dão o mesmo objeto. */
export function mesmoFim(a: CaminhoDoDeslocamento, b: CaminhoDoDeslocamento): boolean {
  if (a.casas.length !== b.casas.length) return false
  if (typeof a.parou === 'string' || typeof b.parou === 'string') return a.parou === b.parou
  if (ehQueda(a.parou)) return ehQueda(b.parou) && a.parou.queda === b.parou.queda && mesmaCasa(a.parou.em, b.parou.em)
  return !ehQueda(b.parou) && a.parou.ficha === b.parou.ficha
}

const METROS_POR_CASA = 1.5
/** "caiu 6 (9 m)". */
const textoDaQueda = ({ queda }: QuedaNoRelevo): string => `caiu ${queda} (${(queda * METROS_POR_CASA).toLocaleString('pt-BR')} m)`

function mesmaCasa(a: Casa, b: Casa): boolean {
  return a.col === b.col && a.row === b.row
}

/**
 * L7 (MUR): o `passo` da mesa com as casas da Muralha como parede: o empurrão e o puxão batem nela (a colisão), o
 * "pelo chão" para antes, e o salto não cai nela. Sem Muralha = o mesmo `passo`.
 */
export function passoComAMuralha(passo: (de: Casa, para: Casa) => PassoDoDeslocamento, muralha: readonly Casa[] | undefined): (de: Casa, para: Casa) => PassoDoDeslocamento {
  if (muralha === undefined || muralha.length === 0) return passo
  const paredes = new Set(muralha.map((casa) => `${casa.col},${casa.row}`))
  return (de, para) => (paredes.has(`${para.col},${para.row}`) ? 'parede' : passo(de, para))
}

/**
 * L7 (MOV): o salto até `destino`, a até `teto` casas (a distância do xadrez): só a casa de chegada conta. `colado` (a
 * ficha de referência está nela: a troca de lugar) deixa chegar; parede, borda ou outra ficha param antes, sem sair do
 * lugar. Longe demais = não sai do lugar (`fim`, 0 casas): quem chama confere a distância antes, para a nota.
 */
function saltoAte(destino: Casa, movido: Casa, teto: number, passo: (de: Casa, para: Casa) => PassoDoDeslocamento): CaminhoDoDeslocamento {
  if (mesmaCasa(destino, movido) || distanciaEmCasas(destino, movido) > teto) return { casas: [], parou: 'fim' }
  const ha = passo(movido, destino)
  return ha === 'livre' || ha === 'colado' ? { casas: [destino], parou: 'fim' } : { casas: [], parou: ha }
}

/** "1 casa", "2 casas". */
function casasEmTexto(casas: number): string {
  return `${casas} ${casas === 1 ? 'casa' : 'casas'}`
}

/** O plano do Mover ("puxa 2 casas", "empurra 1 casa", "anda até 3 casas até o alvo"): a nota sem mapa, a mira e o resumo. */
export function textoDoMover(mover: Pick<MoverDoGolpe, 'quem' | 'rumo' | 'casas' | 'ate' | 'de'>): string {
  // L7 (MOV): os rumos novos.
  if (mover.ate === 'troca') return `troca de lugar com o alvo (até ${casasEmTexto(mover.casas)})`
  if (mover.ate === 'casa') return `quem usa vai até a casa escolhida (até ${casasEmTexto(mover.casas)})`
  if (mover.quem === 'quemUsa') return mover.rumo === 'longe' ? `quem usa recua até ${casasEmTexto(mover.casas)}` : `quem usa anda até ${casasEmTexto(mover.casas)} até o alvo`
  const centro = mover.de === 'centro' ? (mover.rumo === 'perto' ? ' para o centro' : ' do centro') : ''
  return `${mover.rumo === 'perto' ? 'puxa' : 'empurra'} ${casasEmTexto(mover.casas)}${centro}`
}

/**
 * Quem não andou nada, seja por parede, borda ou outra ficha (29/12/2026): uma frase só, para o mestre e para as jogadoras. Uma por motivo
 * contaria a elas o que a tela não mostra.
 */
const NAO_SAIU_DO_LUGAR = 'não saiu do lugar'

/** O que o deslocamento fez, para a linha do golpe: "puxado 2 casas, fica colado", "empurrado 1 casa (parede)", "Vagn anda 3 casas até o Goblin". */
export function textoDoDeslocamento(mover: Pick<MoverDoGolpe, 'quem' | 'rumo'>, casas: number, parou: ParadaDoDeslocamento, quemUsa: string, alvo: string): string {
  if (mover.quem === 'quemUsa' && casas === 0) return `${quemUsa} ${NAO_SAIU_DO_LUGAR}`
  const caiu = ehQueda(parou) ? ` e ${textoDaQueda(parou)}` : ''
  if (mover.quem === 'quemUsa') return mover.rumo === 'longe' ? `${quemUsa} recua ${casasEmTexto(casas)} de ${alvo}${caiu}` : `${quemUsa} anda ${casasEmTexto(casas)} até ${alvo}${caiu}`
  if (casas === 0) return parou === 'colado' ? 'já estava colado' : NAO_SAIU_DO_LUGAR
  const feito = mover.rumo === 'perto' ? 'puxado' : 'empurrado'
  const onde = parou === 'colado' ? ', fica colado' : parou === 'parede' ? ' (parede)' : parou === 'borda' ? ' (borda do mapa)' : ''
  return `${feito} ${casasEmTexto(casas)}${onde}${caiu}`
}

/** A parada bate em algo (parede, ficha ou o chão de uma queda): quem andou toma a colisão. Borda, colado e fim não batem. */
export function paradaBate(parou: ParadaDoDeslocamento): parou is 'parede' | { ficha: string } | QuedaNoRelevo {
  return parou === 'parede' || typeof parou === 'object'
}

/**
 * Kit magnético (PLANO.md E3, "Área"): a ordem em que os alvos acertados andam no Mover do golpe. No puxão ("perto")
 * anda antes o mais perto de quem usa; no empurrão ("longe"), o mais longe: assim ninguém bate em quem ainda ia sair
 * do lugar. Empate, alvo fora do mapa, quem usa fora do mapa, Mover de quem usa ou sem Mover: a MESMA ordem.
 */
export function naOrdemDoMover<T extends { tokenId: string }>(alvos: readonly T[], mover: Pick<MoverDoGolpe, 'quem' | 'rumo'> | undefined, deQuemUsa: Casa | null, casaDe: (tokenId: string) => Casa | null): readonly T[] {
  if (mover === undefined || mover.quem !== 'alvo' || deQuemUsa === null || alvos.length < 2) return alvos
  const sentido = mover.rumo === 'perto' ? 1 : -1
  const medidos = alvos.map((alvo, indice) => {
    const casa = casaDe(alvo.tokenId)
    return { alvo, indice, distancia: casa === null ? null : distanciaEmCasas(casa, deQuemUsa) }
  })
  // O alvo sem casa fica onde estava em relação aos outros sem casa, e depois dos que têm (não há como medir).
  medidos.sort((a, b) => {
    if (a.distancia === null || b.distancia === null) return a.distancia === b.distancia ? a.indice - b.indice : a.distancia === null ? 1 : -1
    return a.distancia === b.distancia ? a.indice - b.indice : (a.distancia - b.distancia) * sentido
  })
  return medidos.map((medido) => medido.alvo)
}

/** "bateu no chão: 10": a colisão de quem caiu. */
export const textoDaBatidaNoChao = (colisao: number): string => `bateu no chão: ${colisao}`

/** "bateu na parede: 10": a colisão de quem parou nela. */
export const textoDaBatidaNaParede = (colisao: number): string => `bateu na parede: ${colisao}`

/** O dono dos trechos que só o mestre lê (`TrechoDaFicha.de`): não é ficha de ninguém, então nenhuma jogadora os lê. */
const SO_O_MESTRE = 'mestre'

/**
 * A PAREDE ESCONDIDA NO REGISTRO (28/12/2026): a ficha para na parede da sala secreta, ou cai do relevo que nenhuma delas conhece, mas o
 * que as jogadoras leem não diz que há algo ali. `frase` é o que o deslocamento disse; `colisao`, o dano da batida (0 = sem).
 */
export function trechosDaParedeEscondida(frase: string, colisao: number, parou: ParadaDoDeslocamento): TrechoDaFicha[] {
  const caiu = ehQueda(parou)
  const publico = frase.replace(caiu ? ` e ${textoDaQueda(parou)}` : ' (parede)', '')
  const batida = caiu ? textoDaBatidaNoChao(colisao) : textoDaBatidaNaParede(colisao)
  return [...(publico === frase ? [] : [{ trecho: frase, publico, de: SO_O_MESTRE }]), ...(colisao > 0 ? [{ trecho: batida, publico: '', de: SO_O_MESTRE }] : [])]
}
