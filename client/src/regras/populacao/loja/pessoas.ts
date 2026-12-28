import { segmentsIntersect } from '../../../lib/collision'
import { pisoDe } from '../../../lib/pisoDaEntidade'
import type { MapData, Periodo, Prop } from '../../../types/map'
import type { LojaAberta } from '../../../types/mapa/moradia'
import { ehRenteAoPiso } from '../../interior/rentesAoPiso'
import { pontoNoLugar } from '../../moradia/lugares'
import { chaveDoMorador, moradiaDaCena, type LojaComDono, type Morador, type PostoDoBalcao } from '../../moradia/quemMoraOnde'
import { LOJA_COMPLETA } from './chave'
import { FILA_MAX } from './limites'

/*
 * QUEM ESTÁ NA LOJA (População, fatia 2): quem atende, a equipe e a fila, todos moradores das casas da cena. Cada um ganha o lugar dele no
 * balcão, e o passo dos moradores (`lib/vida/moradores/passo.ts`) o leva até lá como leva o lojista: sai de casa, abre a porta, espera e
 * volta. A fila anda: de tempo em tempo o primeiro vai embora e entra outro. Puro: a mesma hora dá a mesma fila.
 */

/** De quanto em quanto tempo a fila anda um lugar. */
export const FILA_ANDA_MS = 40_000
/** Em casas: a beira do balcão até o primeiro, e um atrás do outro. */
const PRIMEIRO_DA_FILA_CASAS = 0.6
const PASSO_DA_FILA_CASAS = 0.8
const COLUNA_DA_FILA_CASAS = 0.95
/** O corpo de quem espera: parede mais perto que isto não deixa ninguém ali. */
const FOLGA_DO_CORPO_CASAS = 0.4
/** As colunas da fila: a do meio do balcão, depois os lados. */
const COLUNAS = [0, 1, -1, 2, -2] as const
const FUNDO_DA_FILA = 12

export type PapelNaLoja = 'atende' | 'ajuda' | 'vigia' | 'fila'

export interface PessoaDaLoja {
  readonly quem: Morador
  readonly papel: PapelNaLoja
  readonly lojaId: string
  /** O lugar na fila, do balcão para trás; 0 em quem não espera. */
  readonly lugar: number
  /** A loja com o lugar DELA (o posto) e as horas em que ela fica lá: é o que o passo dos moradores lê. */
  readonly loja: LojaComDono
}

interface Ponto {
  readonly x: number
  readonly y: number
}

/** O ponto do referencial do balcão (a frente é +y) no mapa. */
function noMapa(balcao: Prop, x: number, y: number): Ponto {
  const giro = ((balcao.rotation ?? 0) * Math.PI) / 180
  return { x: balcao.x + Math.cos(giro) * x - Math.sin(giro) * y, y: balcao.y + Math.sin(giro) * x + Math.cos(giro) * y }
}

type MapaDaFila = Pick<MapData, 'walls' | 'props' | 'grid'>

/** Só o que está em volta do balcão: a cena grande não pesa em cada lugar da fila. */
function emVolta(map: MapaDaFila, balcao: Prop): MapaDaFila {
  const raio = Math.max(balcao.width, balcao.height) + (FUNDO_DA_FILA * PASSO_DA_FILA_CASAS + 2) * map.grid
  const longe = (min: number, max: number, meio: number): boolean => max < meio - raio || min > meio + raio
  return {
    grid: map.grid,
    walls: map.walls.filter((w) => w.blocksMove && !longe(Math.min(w.x1, w.x2), Math.max(w.x1, w.x2), balcao.x) && !longe(Math.min(w.y1, w.y2), Math.max(w.y1, w.y2), balcao.y)),
    props: map.props.filter((p) => p.mobilia !== undefined && Math.hypot(p.x - balcao.x, p.y - balcao.y) < raio + Math.max(p.width, p.height)),
  }
}

/** Quem para ali cabe: nenhuma parede corta o caminho vindo de `de` nem encosta, e nenhum móvel está em cima. */
function cabe(map: MapaDaFila, piso: number, de: Ponto, p: Ponto): boolean {
  const folga = FOLGA_DO_CORPO_CASAS * map.grid
  const cruz = [{ a: { x: p.x - folga, y: p.y }, b: { x: p.x + folga, y: p.y } }, { a: { x: p.x, y: p.y - folga }, b: { x: p.x, y: p.y + folga } }, { a: de, b: p }]
  const daParede = map.walls.some((w) => w.blocksMove && pisoDe(w) === piso && cruz.some(({ a, b }) => segmentsIntersect(a, b, { x: w.x1, y: w.y1 }, { x: w.x2, y: w.y2 })))
  if (daParede) return false
  return !map.props.some((m) => {
    if (m.mobilia === undefined || pisoDe(m) !== piso || ehRenteAoPiso(m.mobilia)) return false
    const giro = ((m.rotation ?? 0) * Math.PI) / 180
    const [dx, dy] = [p.x - m.x, p.y - m.y]
    return Math.abs(Math.cos(giro) * dx + Math.sin(giro) * dy) < m.width / 2 && Math.abs(Math.cos(giro) * dy - Math.sin(giro) * dx) < m.height / 2
  })
}

/** Os `n` primeiros lugares da fila, do balcão para trás; a coluna que bate na parede continua ao lado. Pode dar menos que `n`. */
export function lugaresDaFila(map: MapaDaFila, balcao: Prop, n: number): Ponto[] {
  const piso = pisoDe(balcao)
  const { grid } = map
  const lugares: Ponto[] = []
  for (const coluna of COLUNAS) {
    let de: Ponto = noMapa(balcao, coluna * COLUNA_DA_FILA_CASAS * grid, balcao.height / 2)
    for (let k = 0; k < FUNDO_DA_FILA && lugares.length < n; k += 1) {
      const p = noMapa(balcao, coluna * COLUNA_DA_FILA_CASAS * grid, balcao.height / 2 + (PRIMEIRO_DA_FILA_CASAS + k * PASSO_DA_FILA_CASAS) * grid)
      if (!cabe(map, piso, de, p)) break
      lugares.push(p)
      de = p
    }
    if (lugares.length >= n) break
  }
  return lugares
}

/** Onde fica cada um da equipe: o ajudante ao lado de quem atende, o segurança na frente, de olho na porta. */
function postosDaEquipe(map: MapaDaFila, loja: LojaComDono, balcao: Prop): { papel: 'ajuda' | 'vigia'; posto: PostoDoBalcao }[] {
  const { equipe } = loja.loja
  const { lugar, posto } = loja
  if (equipe === undefined || lugar === null || posto === null) return []
  const { grid } = map
  const piso = pisoDe(balcao)
  const atras = -(balcao.height / 2 + 0.45 * grid)
  const naFrente = balcao.height / 2 + 0.55 * grid
  const serve = (p: Ponto): boolean => pontoNoLugar(lugar, piso, p.x, p.y) && Math.hypot(p.x - posto.x, p.y - posto.y) > 0.6 * grid && cabe(map, piso, p, p)
  const livres = (candidatos: readonly Ponto[], n: number): Ponto[] => candidatos.filter(serve).slice(0, n)
  const dosLados = [1, -1, 2, -2, 3, -3].map((k) => noMapa(balcao, k * 0.95 * grid, atras))
  const daPonta = [1, -1].flatMap((k) => [naFrente, 0].map((y) => noMapa(balcao, k * (balcao.width / 2 + 0.6 * grid), y)))
  const em = (papel: 'ajuda' | 'vigia') => (p: Ponto) => ({ papel, posto: { ...posto, x: p.x, y: p.y } })
  return [...livres(dosLados, equipe.ajudantes ?? 0).map(em('ajuda')), ...(equipe.vigia === true ? livres(daPonta, 1).map(em('vigia')) : [])]
}

/** Quem vai à fila neste momento, do primeiro ao último: a roda dos candidatos anda um a cada `FILA_ANDA_MS`. */
export function quemEstaNaVez<T>(candidatos: readonly T[], n: number, agora: number): T[] {
  // Uns a mais que a fila: senão sairia da frente e voltaria para o fim sempre a mesma gente.
  const roda = candidatos.slice(0, Math.max(n * 2, n + 2))
  const vez = Math.floor(Math.max(0, agora) / FILA_ANDA_MS)
  return roda.length === 0 ? [] : Array.from({ length: Math.min(n, roda.length) }, (_, k) => roda[(vez + k) % roda.length]).flatMap((q) => (q === undefined ? [] : [q]))
}

/** Os lugares que uma loja tem para os seus: a conta das paredes e dos móveis, uma vez por loja enquanto a planta é a mesma. */
interface LugaresDaLoja {
  readonly props: MapData['props']
  /** Até quantos lugares de fila a conta procurou: a tela pergunta pela fila da loja, e o passo pela da feira. */
  readonly pedida: number
  readonly equipe: ReturnType<typeof postosDaEquipe>
  readonly fila: readonly Ponto[]
}
const prontos = new WeakMap<LojaComDono, LugaresDaLoja>()

function lugaresDaLoja(map: MapData, loja: LojaComDono, balcao: Prop, pedida: number): LugaresDaLoja {
  // A mesma loja da mesma moradia é o mesmo objeto (`moradiaDaCena`), que já muda com as paredes; o móvel que andou não a muda.
  const antes = prontos.get(loja)
  if (antes?.props === map.props && antes.pedida >= pedida) return antes
  const perto = emVolta(map, balcao)
  const agora: LugaresDaLoja = { props: map.props, pedida, equipe: postosDaEquipe(perto, loja, balcao), fila: lugaresDaFila(perto, balcao, pedida) }
  prontos.set(loja, agora)
  return agora
}

const temExtras = (loja: LojaAberta): boolean => loja.fila !== undefined || loja.equipe !== undefined

/**
 * Todos os que trabalham ou esperam nas lojas da cena, cada um com o seu lugar. Quem atende e a equipe valem nas horas da loja (e dormem na
 * hora em que ela fecha); a fila só com a loja aberta agora. Ninguém está em dois lugares. `filaDaFeira` (os eventos da cidade) é o mínimo
 * da fila de toda loja aberta: a loja que já tem fila maior fica com a dela.
 */
export function pessoasDasLojas(map: MapData, periodo: Periodo, agora: number, filaDaFeira = 0): PessoaDaLoja[] {
  const { casas, lojas } = moradiaDaCena(map)
  const pessoas = lojas.flatMap((loja): PessoaDaLoja[] => (loja.dono === null ? [] : [{ quem: loja.dono, papel: 'atende', lojaId: loja.loja.id, lugar: 0, loja }]))
  if (!LOJA_COMPLETA || (filaDaFeira <= 0 && !lojas.some((l) => temExtras(l.loja)))) return pessoas
  const filaPedida = (loja: LojaAberta): number => Math.min(FILA_MAX, Math.max(loja.fila ?? 0, filaDaFeira))
  const ocupados = new Set(pessoas.map((p) => chaveDoMorador(p.quem)))
  const prontas = lojas.flatMap((loja) => {
    const balcao = loja.falta === null && (filaDaFeira > 0 || temExtras(loja.loja)) ? map.props.find((p) => p.id === loja.posto?.propId) : undefined
    return balcao === undefined ? [] : [{ loja, balcao, perto: candidatos(casas, balcao) }]
  })
  const chamar = (perto: readonly Morador[]): Morador | undefined => perto.find((m) => !ocupados.has(chaveDoMorador(m)))
  for (const { loja, balcao, perto } of prontas) {
    for (const { papel, posto } of lugaresDaLoja(map, loja, balcao, filaPedida(loja.loja)).equipe) {
      const quem = chamar(perto)
      if (quem === undefined) break
      ocupados.add(chaveDoMorador(quem))
      pessoas.push({ quem, papel, lojaId: loja.loja.id, lugar: 0, loja: { ...loja, posto } })
    }
  }
  for (const { loja, balcao, perto } of prontas) {
    const pedida = filaPedida(loja.loja)
    if (pedida === 0 || !loja.abre.includes(periodo)) continue
    const lugares = lugaresDaLoja(map, loja, balcao, pedida).fila.slice(0, pedida)
    const olha = ((balcao.rotation ?? 0) * Math.PI) / 180 - Math.PI / 2
    const naVez = quemEstaNaVez(perto.filter((m) => !ocupados.has(chaveDoMorador(m))), lugares.length, agora)
    naVez.forEach((quem, k) => {
      const p = lugares[k]
      if (p === undefined) return
      ocupados.add(chaveDoMorador(quem))
      pessoas.push({ quem, papel: 'fila', lojaId: loja.loja.id, lugar: k, loja: { ...loja, abre: [periodo], posto: { propId: balcao.id, piso: pisoDe(balcao), x: p.x, y: p.y, olha } } })
    })
  }
  return pessoas
}

/** Os moradores da cena, os das casas mais perto do balcão primeiro. */
function candidatos(casas: ReturnType<typeof moradiaDaCena>['casas'], balcao: Prop): Morador[] {
  return casas
    .flatMap((c) => {
      const cama = c.lugar?.leitos[0]
      return c.lugar === null ? [] : [{ c, d: cama === undefined ? Number.MAX_VALUE : Math.hypot(cama.x - balcao.x, cama.y - balcao.y) }]
    })
    .sort((a, b) => a.d - b.d)
    .flatMap(({ c }) => c.quem.map((n) => ({ casa: c.casa.id, n })))
}
