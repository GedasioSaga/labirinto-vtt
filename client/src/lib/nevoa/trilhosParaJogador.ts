/**
 * OS TRILHOS PARA A JOGADORA (28/12/2026), em dois passos. Primeiro o segredo sai das LINHAS, antes da conta do desvio e do cruzamento:
 * o dormente que falta por causa de uma linha secreta contaria que ela passa ali. Depois saem os BLOCOS prontos, só com o pedaço que
 * ela conhece. Nada diz de que linha é cada pedaço, nem que ela continua. Pura.
 */
import type { MapData, RegionPoint } from '../../types/map'
import type { BlocoDeTrilhos, TrechoDoTrilho, Trilho } from '../../types/mapa/ferrovia'
import { bordaDoMapa, dentroDaBorda, trechoNaBorda, type BordaDoMapa } from '../../regras/bordaDoMapa'
import { CASAS_DO_BLOCO } from '../../regras/bordas/bloco'
import { blocosDosTrilhos } from '../../regras/ferrovia/blocos'
import { gravarBlocoDeTrilhos, lerBlocoDeTrilhos, lugarDoBloco, type TiraDeTrilho } from '../../regras/ferrovia/blocoDeTrilhos'
import { cabemNoMapa } from '../../regras/ferrovia/ligarTraco'
import { linhaDoTrilho, type LinhaDoTrilho } from '../../regras/ferrovia/linha'
import { larguraDoLeito } from '../../regras/ferrovia/tabelas'
import { marcarTrecho, soOPedaco } from '../../regras/ferrovia/trechos'
import { talvezConhecido, type Conhecido } from '../conhecidoPorCaixa'
import { cortesPorLista } from './cortesDaZona'

/** Sobra de linha menor que isto (casas) não é linha. */
const SOBRA_MINIMA = 0.5
/** O meio leito mais largo e o arredondamento do bloco, em casas. */
const FOLGA_DA_CAIXA = 2

/** O maior pedaço seguido fora do escondido, em amostras; na volta fechada ele pode passar pelo começo. */
function maiorPedacoAberto(fora: readonly boolean[]): readonly [number, number] {
  const n = fora.length
  let melhor: readonly [number, number] = [0, 0]
  for (let i = 0; i < n; i += 1) {
    if (!fora[i] || fora[(i + n - 1) % n]) continue
    let ate = i
    while (ate + 1 < i + n && fora[(ate + 1) % n]) ate += 1
    if (ate - i > melhor[1] - melhor[0]) melhor = [i, ate]
  }
  return melhor
}

type Escondido = (p: RegionPoint) => boolean

const daAmostra = ({ xy }: LinhaDoTrilho, i: number): RegionPoint => ({ x: xy[i * 2], y: xy[i * 2 + 1] })

/** O que fica à vista de uma linha, em `pos` (na volta fechada, `ate` pode passar do fim). */
interface PedacoAVista {
  readonly inteira: boolean
  readonly de: number
  readonly ate: number
}

/**
 * A RÉGUA ÚNICA do trilho em lugar escondido, para o recorte e para a sala secreta que o mestre apaga: a que termina lá dentro acaba na
 * entrada; a que só atravessa segue inteira, como o rio e a trilha; a que só passa um pouco das duas paredes mora lá; `null` = nada dela
 * aparece. Vários lugares saem na ordem da lista, cada um do que o anterior deixou: a linha que atravessa a sala e acaba na zona colada
 * nela para na entrada da sala.
 */
function pedacoAVista(linha: LinhaDoTrilho, escondidos: readonly Escondido[], grid: number): PedacoAVista | null {
  const n = linha.pos.length - 1
  const naLista = (i: number): number => (i <= n ? i : i - n)
  const noPos = (i: number): number => linha.pos[naLista(i)] + (i <= n ? 0 : linha.fim)
  const noS = (i: number): number => linha.s[naLista(i)] + (i <= n ? 0 : linha.total)
  let [de, ate, inteira] = [0, n, true]
  for (const escondido of escondidos) {
    const fora = Array.from({ length: ate - de + 1 }, (_, k) => !escondido(daAmostra(linha, naLista(de + k))))
    if (fora.every(Boolean)) continue
    const quantasFora = fora.filter(Boolean).length
    if (quantasFora < 2) return null
    let [a, b] = [fora.indexOf(true), fora.lastIndexOf(true)]
    const volta: boolean = linha.fechada && inteira
    if (volta) {
      // A volta não termina em lugar nenhum: só a que mora mais dentro que fora sai cortada.
      if (quantasFora * 2 >= fora.length) continue
      // A última amostra da volta é a primeira de novo.
      ;[a, b] = maiorPedacoAberto(fora.slice(0, -1))
    } else {
      const [entra, sai] = [fora.indexOf(false), fora.lastIndexOf(false)]
      // De amostra de fora a amostra de fora, como a sobra logo abaixo.
      const pontas = [noS(de + Math.max(0, entra - 1)) - noS(de), noS(ate) - noS(Math.min(ate, de + sai + 1))]
      if (quantasFora * 2 < fora.length && !fora.slice(entra, sai).includes(true) && pontas.every((sobra) => sobra < SOBRA_MINIMA * grid)) return null
    }
    if (noS(de + b) - noS(de + a) < SOBRA_MINIMA * grid) return null
    inteira = inteira && !volta && a === 0 && b === fora.length - 1
    ;[de, ate] = [de + a, de + b]
  }
  return { inteira, de: noPos(de), ate: noPos(ate) }
}

/** As pontes e os túneis que moram no escondido: a boca e o vão apontariam o que há ali. */
function trechosQueMoram(trilho: Trilho, escondido: Escondido, grid: number): TrechoDoTrilho[] {
  const linha = linhaDoTrilho(trilho, grid)
  return (trilho.trechos ?? []).filter(({ de, ate }) => {
    const dentro = linha.pos.flatMap((pos, i) => (pos >= de && pos <= ate ? [escondido(daAmostra(linha, i))] : []))
    return dentro.filter(Boolean).length * 2 > dentro.length
  })
}

/** A linha com esses trechos virados trilho comum. */
const semTrechos = (trilho: Trilho, trechos: readonly TrechoDoTrilho[], grid: number): Trilho => trechos.reduce((t, { de, ate }) => marcarTrecho(t, de, ate, null, grid), trilho)

function semOEscondido(trilho: Trilho, escondido: Escondido, grid: number): Trilho | null {
  if (trilho.secret === true) return null
  const aVista = pedacoAVista(linhaDoTrilho(trilho, grid), [escondido], grid)
  if (aVista === null) return null
  const comum = semTrechos(trilho, trechosQueMoram(trilho, escondido, grid), grid)
  return aVista.inteira ? comum : soOPedaco(comum, aVista.de, aVista.ate, grid)
}

/** Os lugares escondidos de um piso em volta de uma sala secreta que sai do mapa, na ordem em que o recorte os tira. */
export interface EsconderijosDoTrilho {
  readonly zona: Escondido
  /** As salas secretas fechadas, com a que sai. */
  readonly salasDeAntes: Escondido
  readonly salasQueFicam: Escondido
}

/** A linha como ela tem de ficar, sem a sala que saiu, para a tela da jogadora continuar igual. */
function comOQueASalaEscondia(trilho: Trilho, { zona, salasDeAntes, salasQueFicam }: EsconderijosDoTrilho, grid: number): Trilho[] {
  const linha = linhaDoTrilho(trilho, grid)
  const era = pedacoAVista(linha, [zona, salasDeAntes], grid)
  const seria = pedacoAVista(linha, [zona, salasQueFicam], grid)
  if (seria === null || (era !== null && (era.inteira || (seria.de >= era.de && seria.ate <= era.ate)))) return [trilho]
  if (era === null) return [{ ...trilho, secret: true }]
  const { fim, fechada } = linha
  const tamanho = era.ate - era.de
  const cortes = fechada ? [era.de, era.ate % fim] : [era.de, era.ate]
  // A ponte de lá que saía um pouco para fora da entrada: ela via trilho comum ali.
  const naEntrada = trechosQueMoram(trilho, salasDeAntes, grid).filter(({ de, ate }) => cortes.some((c) => de < c && ate > c))
  const sobras: readonly (readonly [number, number])[] = fechada ? [[cortes[1], cortes[1] + fim - tamanho]] : [[0, era.de], [era.ate, fim]]
  return [
    soOPedaco(semTrechos(trilho, naEntrada, grid), era.de, era.ate, grid),
    // As pontas encostam: para o trem, e para o mestre, a linha segue ligada.
    ...sobras.flatMap(([de, ate]): Trilho[] => (ate > de ? [{ ...soOPedaco(trilho, de, ate, grid), id: crypto.randomUUID(), secret: true }] : [])),
  ]
}

/**
 * A SALA SECRETA APAGADA (`regras/salaSecretaApagada.ts`): a linha que ela escondia vira secreta; a que terminava lá é partida na
 * entrada, com o resto secreto; a que só atravessava fica como está. `doLugar`: as linhas a olhar. Nada a esconder = a mesma lista.
 */
export function trilhosSemASalaApagada(trilhos: Trilho[], doLugar: (trilho: Trilho) => boolean, lugar: EsconderijosDoTrilho, grid: number): Trilho[] {
  const partes = trilhos.map((t) => (t.secret === true || !doLugar(t) ? [t] : comOQueASalaEscondia(t, lugar, grid)))
  const depois = partes.flat()
  if (depois.length === trilhos.length && depois.every((t, i) => t === trilhos[i])) return trilhos
  // Partir passaria do teto do arquivo: a linha inteira fica secreta, que é o lado seguro.
  return cabemNoMapa(depois) ? depois : partes.map((da, i) => (da.length === 1 ? da[0] : { ...trilhos[i], secret: true }))
}

/** A linha segue à vista, e a ponte ou o túnel que ela via como trilho comum por causa da sala passa a aparecer: o trecho não tem a chave de secreto. */
export function ficouTrechoAVista(trilho: Trilho, { zona, salasDeAntes, salasQueFicam }: EsconderijosDoTrilho, grid: number): boolean {
  if (trilho.secret === true || trilho.trechos === undefined) return false
  const aindaMoram = [zona, salasQueFicam].flatMap((lugar) => trechosQueMoram(trilho, lugar, grid))
  return trechosQueMoram(trilho, salasDeAntes, grid).some((trecho) => !aindaMoram.includes(trecho))
}

/** As linhas sem as secretas e sem o que termina num lugar escondido. A que só passa por ele fica inteira, como o rio e a trilha. */
export function trilhosSemOSegredo(trilhos: readonly Trilho[], escondido: (p: RegionPoint) => boolean, grid: number): Trilho[] {
  return trilhos.flatMap((t) => semOEscondido(t, escondido, grid) ?? [])
}

/** Os pedaços da linha dentro do mapa, em `pos`: do lugar exato em que ela entra ao lugar exato em que sai. */
function pedacosNaBorda(linha: LinhaDoTrilho, borda: BordaDoMapa, grid: number): readonly (readonly [number, number])[] {
  const n = linha.pos.length - 1
  const naLista = (i: number): number => (i <= n ? i : i - n)
  const noPos = (i: number): number => linha.pos[naLista(i)] + (i <= n ? 0 : linha.fim)
  // A volta começa a ser contada de um ponto de fora: assim nenhum pedaço dela sai partido no começo da lista.
  const inicio = linha.fechada ? Math.max(0, linha.pos.findIndex((_, i) => !dentroDaBorda(borda, daAmostra(linha, i)))) : 0
  const pedacos: { de: number; ate: number; px: number }[] = []
  /** O último pedaço da lista ainda segue para dentro do mapa. */
  let aberto = false
  for (let i = inicio; i < inicio + n; i += 1) {
    const [a, b] = [daAmostra(linha, naLista(i)), daAmostra(linha, naLista(i + 1))]
    const px = Math.hypot(b.x - a.x, b.y - a.y)
    const dentro = trechoNaBorda(borda, { x1: a.x, y1: a.y, x2: b.x, y2: b.y })
    if (dentro === null || px === 0) {
      if (px > 0) aberto = false
      continue
    }
    const fracao = (x: number, y: number): number => Math.hypot(x - a.x, y - a.y) / px
    const lugar = (f: number): number => noPos(i) + (noPos(i + 1) - noPos(i)) * f
    const [entra, sai] = [fracao(dentro.x1, dentro.y1), fracao(dentro.x2, dentro.y2)]
    if (!aberto || entra > 0) pedacos.push({ de: lugar(entra), ate: lugar(entra), px: 0 })
    const pedaco = pedacos[pedacos.length - 1]
    pedaco.ate = lugar(sai)
    pedaco.px += (sai - entra) * px
    aberto = dentroDaBorda(borda, b)
  }
  return pedacos.filter(({ px }) => px >= SOBRA_MINIMA * grid).map(({ de, ate }): readonly [number, number] => [de, ate])
}

const naBorda = cortesPorLista<Trilho>()
/**
 * A LINHA ACABA NA BORDA DO MAPA, antes da conta dos dormentes: eles se ajustam ao tamanho da linha, e o tamanho dela lá fora é
 * assunto do mestre. O trem segue na linha inteira.
 */
export function trilhosAteABorda(trilhos: Trilho[], map: Pick<MapData, 'width' | 'height' | 'grid'>): Trilho[] {
  const { grid } = map
  const borda = bordaDoMapa(map)
  return naBorda(trilhos, `${grid}|${borda.largura}|${borda.altura}`, (lista) => {
    const cortados = lista.flatMap((trilho): Trilho[] => {
      const linha = linhaDoTrilho(trilho, grid)
      if (linha.pos.every((_, i) => dentroDaBorda(borda, daAmostra(linha, i)))) return [trilho]
      return pedacosNaBorda(linha, borda, grid).map(([de, ate], i) => ({ ...soOPedaco(trilho, de, ate, grid), ...(i === 0 ? {} : { id: `${trilho.id}~${i}` }) }))
    })
    return cortados.length === lista.length && cortados.every((trilho, i) => trilho === lista[i]) ? lista : cortados
  })
}

const naZona = cortesPorLista<Trilho>()
const naSala = cortesPorLista<Trilho>()
/** Guardados: a ficha andando não muda as linhas nem o escondido, e a lista cortada tem de voltar a MESMA. */
export const trilhosSemAZona = (trilhos: Trilho[], escondido: (p: RegionPoint) => boolean, chave: string, grid: number): Trilho[] =>
  naZona(trilhos, `${grid}|${chave}`, (lista) => trilhosSemOSegredo(lista, escondido, grid))
export const trilhosSemASala = (trilhos: Trilho[], escondido: (p: RegionPoint) => boolean, chave: string, grid: number): Trilho[] =>
  naSala(trilhos, `${grid}|${chave}`, (lista) => trilhosSemOSegredo(lista, escondido, grid))

/** Os pedaços conhecidos da tira. A mesma tira quando ela conhece todos os pontos. */
function tirasConhecidas(tira: TiraDeTrilho, conhecida: (x: number, y: number, ang: number, bitola: number) => boolean): TiraDeTrilho[] {
  const { xy } = tira
  const n = xy.length / 2
  const angulo = (i: number): number =>
    i === 0 ? tira.angDe : i === n - 1 ? tira.angAte : Math.atan2(xy[i * 2 + 3] - xy[i * 2 - 1], xy[i * 2 + 2] - xy[i * 2 - 2])
  const pedacos: TiraDeTrilho[] = []
  let de = -1
  const fechar = (ate: number): void => {
    if (de >= 0 && ate > de) pedacos.push(de === 0 && ate === n - 1 ? tira : { ...tira, xy: xy.slice(de * 2, ate * 2 + 2), angDe: angulo(de), angAte: angulo(ate) })
    de = -1
  }
  for (let i = 0; i < n; i += 1) {
    if (conhecida(xy[i * 2], xy[i * 2 + 1], angulo(i), tira.bitola)) {
      if (de < 0) de = i
    } else fechar(i - 1)
  }
  fechar(n - 1)
  return pedacos
}

/**
 * Os blocos que ela conhece. O ponto da linha vai com o meio, ou um lado do leito, conhecido: é o que o olho dela alcança. Sem folga
 * nenhuma além disso: o pedaço a mais diria para onde a linha vira na névoa. O bloco todo conhecido volta o MESMO objeto.
 */
export function trilhosParaJogador(trilhos: readonly Trilho[], grid: number, conhece: Conhecido, escondido: (p: RegionPoint) => boolean): BlocoDeTrilhos[] | undefined {
  const lado = CASAS_DO_BLOCO * grid
  const folga = FOLGA_DA_CAIXA * grid
  const conhecida = (x: number, y: number, ang: number, bitola: number): boolean => {
    if (escondido({ x, y })) return false
    if (conhece({ x, y })) return true
    const meio = (larguraDoLeito(bitola) / 2) * grid
    const [nx, ny] = [-Math.sin(ang) * meio, Math.cos(ang) * meio]
    return conhece({ x: x + nx, y: y + ny }) || conhece({ x: x - nx, y: y - ny })
  }
  const blocos = blocosDosTrilhos(trilhos, grid, false).flatMap((bloco) => {
    const lugar = lugarDoBloco(bloco.id)
    if (lugar === null) return []
    const [x, y] = [lugar[0] * lado, lugar[1] * lado]
    if (!talvezConhecido(conhece, { minX: x - folga, minY: y - folga, maxX: x + lado + folga, maxY: y + lado + folga })) return []
    const pecas = lerBlocoDeTrilhos(bloco, grid)
    const tiras = pecas.tiras.flatMap((t) => tirasConhecidas(t, conhecida))
    const dormentes = pecas.dormentes.filter((d) => !escondido(d) && conhece(d))
    const portais = pecas.portais.filter((p) => conhecida(p.x, p.y, p.ang, p.bitola))
    if (tiras.length + dormentes.length + portais.length === 0) return []
    const inteiro = dormentes.length === pecas.dormentes.length && portais.length === pecas.portais.length && tiras.length === pecas.tiras.length && tiras.every((t, i) => t === pecas.tiras[i])
    return [inteiro ? bloco : gravarBlocoDeTrilhos(lugar[0], lugar[1], { tiras, dormentes, portais }, grid)]
  })
  return blocos.length === 0 ? undefined : blocos
}
