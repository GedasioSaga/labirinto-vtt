/**
 * RASTROS: a regra, igual para o mestre e o jogador (`types/mapa/rastros.ts`).
 * Pura: entra dado, sai resposta. Quem chama está no `CLAUDE.md` desta pasta.
 *
 * - `marcarPasso`: as marcas que um passo deixa (uma por casa a cada passagem,
 *   teto de `TETO_DE_MARCAS` por cena, a mais velha sai primeiro);
 * - `rastrosQueValem`: as marcas que ainda aparecem agora, com o desbotar;
 * - `alfaDaMarca`: o desbotar de uma marca pela idade (o desenho dos dois lados);
 * - `rastroDaFicha`/`comRastro`: o que a ficha diz do rastro dela, lido e gravado num lugar só;
 * - `marcaViva`: a marca ainda à vista pela idade (a loja do mestre e `rastrosQueValem`).
 */
import type { Token } from '../types/map'
import type { LiquidoDaPoca, Poca } from '../types/mapa/pocas'
import type { MarcaDeRastro, QuemDeixaRastro, RastrosDoMapa, TipoDeMarca } from '../types/mapa/rastros'
import { limitarNaFaixa, type Faixa } from './faixa'
import { pocaEm } from './pocas'

export const DURACAO_MINIMA_MIN = 1
export const DURACAO_MAXIMA_MIN = 120
export const DURACAO_PADRAO_MIN = 20
export const LIMIAR_PADRAO_DA_VIDA = 30
/** Marcas por cena: passou disso, a mais velha sai (o peso do desenho e do fio fica parado). */
export const TETO_DE_MARCAS = 600
/** Quantas casas a pegada molhada segue depois de sair da poça (`RastrosDoMapa.casasMolhadas`, opção do mestre). */
export const CASAS_MOLHADAS: Faixa = { minimo: 1, maximo: 20, padrao: 6 }
/** Passo maior que isto é um salto do mestre (arrastou a ficha longe): só a casa de chegada ganha marca. */
export const PASSO_MAXIMO_CASAS = 8
/** Até esta fração da duração a marca fica inteira; depois desbota até sumir. */
export const INTEIRA_ATE = 0.3

const MS_POR_MINUTO = 60_000

/** A configuração com os padrões, como o painel, o recorte e o desenho a leem. */
export interface RastrosResolvidos {
  ligado: boolean
  duracaoMin: number
  pegadas: boolean
  sangue: boolean
  limiarDaVida: number
  arrasto: boolean
  molhada: boolean
  /** As casas que a pegada molhada segue fora da poça (`CASAS_MOLHADAS`). */
  casasMolhadas: number
  quem: QuemDeixaRastro
}

export function limitarDuracao(min: number): number {
  if (!Number.isFinite(min)) return DURACAO_PADRAO_MIN
  return Math.min(DURACAO_MAXIMA_MIN, Math.max(DURACAO_MINIMA_MIN, Math.round(min)))
}

export function limitarLimiar(porcento: number): number {
  if (!Number.isFinite(porcento)) return LIMIAR_PADRAO_DA_VIDA
  return Math.min(100, Math.max(0, Math.round(porcento)))
}

/** Quem deixa, lido do arquivo ou da cena: valor torto ou ausente é "Só jogadores". */
export function lerQuemDeixa(valor: unknown): QuemDeixaRastro {
  return valor === 'todos' || valor === 'escolhidas' ? valor : 'jogadores'
}

/** A configuração da cena com os padrões. Ausente = desligado. */
export function rastrosDe(rastros: RastrosDoMapa | undefined): RastrosResolvidos {
  return {
    ligado: rastros?.ligado === true,
    duracaoMin: limitarDuracao(rastros?.duracaoMin ?? DURACAO_PADRAO_MIN),
    pegadas: rastros?.pegadas === true,
    sangue: rastros?.sangue?.ligado === true,
    limiarDaVida: limitarLimiar(rastros?.sangue?.limiarDaVida ?? LIMIAR_PADRAO_DA_VIDA),
    arrasto: rastros?.arrasto === true,
    molhada: rastros?.molhada === true,
    casasMolhadas: limitarNaFaixa(rastros?.casasMolhadas ?? CASAS_MOLHADAS.padrao, CASAS_MOLHADAS),
    quem: lerQuemDeixa(rastros?.quem),
  }
}

/** Os rastros como nascem quando o mestre liga a primeira vez: pegadas, 20 minutos, só os jogadores. */
export function rastrosNovos(): RastrosDoMapa {
  return { ligado: true, duracaoMin: DURACAO_PADRAO_MIN, pegadas: true, quem: 'jogadores' }
}

/** O tipo está ligado na configuração? (`rastrosQueValem` e o painel) */
export function tipoLigado(config: RastrosResolvidos, tipo: TipoDeMarca): boolean {
  if (tipo === 'pegada') return config.pegadas
  if (tipo === 'sangue') return config.sangue
  if (tipo === 'arrasto') return config.arrasto
  return config.molhada
}

/** O rastro de UMA ficha: segue a cena, sempre deixa (mesmo com "Só jogadores") ou nunca deixa. */
export type RastroDaFicha = 'cena' | 'sempre' | 'nunca'
type CamposDoRastro = Pick<Token, 'semRastro' | 'rastroSempre'>

/** O que a ficha diz. O `semRastro` do mapa antigo é "nunca", e vence o par torto que só um arquivo mexido à mão teria. */
export function rastroDaFicha(ficha: CamposDoRastro): RastroDaFicha {
  if (ficha.semRastro === true) return 'nunca'
  return ficha.rastroSempre === true ? 'sempre' : 'cena'
}

/** A mesma ficha com outro rastro. "Segue a cena" não grava campo nenhum: a ficha que ninguém mexeu continua igual no arquivo. */
export function comRastro<T extends CamposDoRastro>(ficha: T, rastro: RastroDaFicha): T {
  const nova = { ...ficha }
  delete nova.semRastro
  delete nova.rastroSempre
  if (rastro === 'nunca') nova.semRastro = true
  if (rastro === 'sempre') nova.rastroSempre = true
  return nova
}

/** O que a regra precisa saber da ficha que andou. */
export interface FichaQueAnda {
  id: string
  rastro: RastroDaFicha
  deJogador: boolean
  caida: boolean
  /** A vida em porcento (0 a 100), ou `null` sem ficha do sistema: aí não há sangue. */
  vida: number | null
}

/** A pegada molhada que a ficha ainda leva consigo. */
export interface Molhada {
  casas: number
  liquido: LiquidoDaPoca
}

export interface Passo {
  ficha: FichaQueAnda
  antes: { x: number; y: number }
  depois: { x: number; y: number }
  piso: number
}

export interface MundoDoPasso {
  grid: number
  pocas?: readonly Poca[]
  agora: number
  /** O número da próxima marca (a sessão conta). */
  proximoId: number
  /** A molhada que a ficha trazia antes do passo, ou `null`. */
  molhada: Molhada | null
}

export interface ResultadoDoPasso {
  /** A mesma lista (mesma referência) quando o passo não deixou marca. */
  marcas: readonly MarcaDeRastro[]
  proximoId: number
  molhada: Molhada | null
}

/** Esta ficha deixa rastro com esta configuração? */
export function deixaRastro(config: RastrosResolvidos, ficha: FichaQueAnda): boolean {
  if (!config.ligado || ficha.rastro === 'nunca') return false
  if (ficha.rastro === 'sempre' || config.quem === 'todos') return true
  return config.quem === 'jogadores' && ficha.deJogador
}

function tipoDaMarca(config: RastrosResolvidos, ficha: FichaQueAnda, molhada: Molhada | null): TipoDeMarca | null {
  if (ficha.caida) return config.arrasto ? 'arrasto' : null
  if (config.sangue && ficha.vida !== null && ficha.vida < config.limiarDaVida) return 'sangue'
  if (config.molhada && molhada !== null && molhada.casas > 0) return 'molhada'
  return config.pegadas ? 'pegada' : null
}

/** Os pontos do passo, um por casa cruzada (a casa de saída não conta). */
function pontosDoPasso(antes: { x: number; y: number }, depois: { x: number; y: number }, grid: number): { x: number; y: number }[] {
  const casa = (v: number): number => Math.floor(v / grid)
  const dx = depois.x - antes.x
  const dy = depois.y - antes.y
  const casas = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / grid)
  if (casas > PASSO_MAXIMO_CASAS) return [{ x: depois.x, y: depois.y }]
  const pontos: { x: number; y: number }[] = []
  let ultima = `${casa(antes.x)},${casa(antes.y)}`
  for (let i = 1; i <= casas; i++) {
    const p = { x: antes.x + (dx * i) / casas, y: antes.y + (dy * i) / casas }
    const chave = `${casa(p.x)},${casa(p.y)}`
    if (chave === ultima) continue
    ultima = chave
    pontos.push(p)
  }
  return pontos
}

/**
 * As marcas da cena depois de um passo. Nada muda (mesma lista) quando a ficha
 * não deixa rastro ou ficou na mesma casa. A molhada é contada aqui: entrou
 * numa poça, recarrega; cada casa fora dela gasta uma.
 */
export function marcarPasso(
  marcas: readonly MarcaDeRastro[],
  passo: Passo,
  config: RastrosResolvidos,
  mundo: MundoDoPasso,
): ResultadoDoPasso {
  const semMudar: ResultadoDoPasso = { marcas, proximoId: mundo.proximoId, molhada: mundo.molhada }
  if (!deixaRastro(config, passo.ficha) || mundo.grid <= 0) return semMudar
  const pontos = pontosDoPasso(passo.antes, passo.depois, mundo.grid)
  if (pontos.length === 0) return semMudar
  const ang = Math.atan2(passo.depois.y - passo.antes.y, passo.depois.x - passo.antes.x)
  const novas: MarcaDeRastro[] = []
  let molhada = mundo.molhada
  let id = mundo.proximoId
  for (const ponto of pontos) {
    const poca = config.molhada ? pocaEm(mundo.pocas, ponto, mundo.grid, passo.piso) : null
    if (poca !== null) {
      // Dentro da poça não há pegada: a água a apaga. Ao sair, a molhada segue.
      molhada = { casas: config.casasMolhadas, liquido: poca.liquido }
      continue
    }
    const tipo = tipoDaMarca(config, passo.ficha, molhada)
    const liquido = molhada?.liquido
    if (molhada !== null) molhada = molhada.casas > 1 ? { ...molhada, casas: molhada.casas - 1 } : null
    if (tipo === null) continue
    novas.push({
      id: id++,
      x: ponto.x,
      y: ponto.y,
      ang,
      tipo,
      nasceu: mundo.agora,
      piso: passo.piso,
      fichaId: passo.ficha.id,
      ...(tipo === 'molhada' && liquido !== undefined ? { liquido } : {}),
    })
  }
  if (novas.length === 0) return { marcas, proximoId: id, molhada }
  const todas = [...marcas, ...novas]
  return { marcas: todas.length > TETO_DE_MARCAS ? todas.slice(todas.length - TETO_DE_MARCAS) : todas, proximoId: id, molhada }
}

/** A marca ainda à vista: idade menor que a duração (é quando o `alfaDaMarca` passa de 0). */
export function marcaViva(idadeMs: number, duracaoMin: number): boolean {
  return idadeMs < limitarDuracao(duracaoMin) * MS_POR_MINUTO
}

/** O desbotar: 1 inteira, 0 sumiu. Inteira até `INTEIRA_ATE` da duração, depois cai em linha reta. */
export function alfaDaMarca(idadeMs: number, duracaoMin: number): number {
  if (!marcaViva(idadeMs, duracaoMin)) return 0
  const duracaoMs = limitarDuracao(duracaoMin) * MS_POR_MINUTO
  const t = Math.max(0, idadeMs) / duracaoMs
  if (t <= INTEIRA_ATE) return 1
  return 1 - (t - INTEIRA_ATE) / (1 - INTEIRA_ATE)
}

/**
 * As marcas que ainda aparecem agora: rastros ligados, tipo ligado (o mestre
 * que desliga um tipo esconde as marcas dele já feitas), no piso pedido e com
 * idade menor que a duração.
 */
export function rastrosQueValem(
  marcas: readonly MarcaDeRastro[],
  agora: number,
  opcoes: { config: RastrosResolvidos; piso?: number },
): MarcaDeRastro[] {
  const { config, piso } = opcoes
  if (!config.ligado) return []
  return marcas.filter((m) => (piso === undefined || m.piso === piso) && tipoLigado(config, m.tipo) && marcaViva(agora - m.nasceu, config.duracaoMin))
}
