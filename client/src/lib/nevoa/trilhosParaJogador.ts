/**
 * OS TRILHOS PARA A JOGADORA (28/12/2026), em dois passos. Primeiro o segredo sai das LINHAS, antes da conta do desvio e do cruzamento:
 * o dormente que falta por causa de uma linha secreta contaria que ela passa ali. Depois saem os BLOCOS prontos, só com o pedaço que
 * ela conhece. Nada diz de que linha é cada pedaço, nem que ela continua. Pura.
 */
import type { RegionPoint } from '../../types/map'
import type { BlocoDeTrilhos, Trilho } from '../../types/mapa/ferrovia'
import { CASAS_DO_BLOCO } from '../../regras/bordas/bloco'
import { blocosDosTrilhos } from '../../regras/ferrovia/blocos'
import { gravarBlocoDeTrilhos, lerBlocoDeTrilhos, lugarDoBloco, type TiraDeTrilho } from '../../regras/ferrovia/blocoDeTrilhos'
import { linhaDoTrilho } from '../../regras/ferrovia/linha'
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

function semOEscondido(trilho: Trilho, escondido: (p: RegionPoint) => boolean, grid: number): Trilho | null {
  if (trilho.secret === true) return null
  const linha = linhaDoTrilho(trilho, grid)
  const fora = linha.pos.map((_, i) => !escondido({ x: linha.xy[i * 2], y: linha.xy[i * 2 + 1] }))
  if (fora.every(Boolean)) return trilho
  const quantasFora = fora.filter(Boolean).length
  if (quantasFora < 2) return null
  // A ponte e o túnel que moram no escondido viram trilho comum: a boca e o vão apontariam o que há ali.
  const comum = (trilho.trechos ?? []).reduce((t, trecho) => {
    const dele = linha.pos.flatMap((pos, i) => (pos >= trecho.de && pos <= trecho.ate ? [fora[i]] : []))
    return dele.filter((f) => !f).length * 2 > dele.length ? marcarTrecho(t, trecho.de, trecho.ate, null, grid) : t
  }, trilho)
  let [de, ate] = [fora.indexOf(true), fora.lastIndexOf(true)]
  if (linha.fechada) {
    // A volta não termina em lugar nenhum: só a que mora mais dentro que fora sai cortada.
    if (quantasFora * 2 >= fora.length) return comum
    // A última amostra da volta é a primeira de novo.
    ;[de, ate] = maiorPedacoAberto(fora.slice(0, -1))
  }
  const n = linha.pos.length - 1
  const noPos = (i: number): number => (i <= n ? linha.pos[i] : linha.pos[i - n] + linha.fim)
  const noS = (i: number): number => (i <= n ? linha.s[i] : linha.s[i - n] + linha.total)
  if (noS(ate) - noS(de) < SOBRA_MINIMA * grid) return null
  // A que termina lá dentro acaba na entrada; a que só atravessa segue inteira.
  return !linha.fechada && de === 0 && ate === n ? comum : soOPedaco(comum, noPos(de), noPos(ate), grid)
}

/** As linhas sem as secretas e sem o que termina num lugar escondido. A que só passa por ele fica inteira, como o rio e a trilha. */
export function trilhosSemOSegredo(trilhos: readonly Trilho[], escondido: (p: RegionPoint) => boolean, grid: number): Trilho[] {
  return trilhos.flatMap((t) => semOEscondido(t, escondido, grid) ?? [])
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
