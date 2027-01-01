/**
 * ONDE ELA PODE CONHECER ALGO (P35): a cena em quadras de 16 casas, marcadas pelo que ela vê, lembra e explorou e pelo que o mestre
 * pintou. Numa cidade de 10.000 casas são duas mil ruas, e perguntar ponto a ponto por todas custava 370 ms por passo da ficha;
 * aqui a rua longe de tudo sai numa conta só. A resposta `false` é certeza; `true` é "pergunte ponto a ponto". Pura.
 */
import type { MapData, RegionPoint } from '../../types/map'
import { cellCenter } from '../concealBrush'
import type { Exploration } from '../exploration'
import type { Box } from './caixas'

const CASAS_DA_QUADRA = 16
const BITS_DO_BYTE = 8

/** Para saber até onde vai o que ela conhece de uma peça, a conta é mais fina. */
const CASAS_DA_QUADRA_FINA = 4

const centros = new WeakMap<ReadonlySet<string>, readonly RegionPoint[]>()
/** O meio de cada casa pintada, contado uma vez por lista. */
function centrosDe(casas: ReadonlySet<string>): readonly RegionPoint[] {
  const antes = centros.get(casas)
  if (antes !== undefined) return antes
  const agora = [...casas].flatMap((casa) => cellCenter(casa) ?? [])
  centros.set(casas, agora)
  return agora
}

export type OndeConhece = (caixa: Box) => boolean
/** A menor caixa, em quadras de quatro casas, com tudo o que ela conhece dentro desta; `null` = nada. */
export type CaixaDoConhecido = (caixa: Box) => Box | null
type Cena = Pick<MapData, 'width' | 'height' | 'grid'>

/** As quadras que ela pode conhecer, e as que uma caixa toca. O que passa da borda conta na da beira: nunca vira "não conhece". */
function quadrasMarcadas(map: Cena, explored: Exploration | undefined, caixas: readonly Box[], casas: number): { lado: number; colunas: number; marcadas: Uint8Array; toca: (b: Box) => [i0: number, i1: number, j0: number, j1: number] } {
  const lado = casas * (explored?.cell ?? map.grid)
  const colunas = Math.max(1, Math.ceil((map.width * map.grid) / lado))
  const linhas = Math.max(1, Math.ceil((map.height * map.grid) / lado))
  const marcadas = new Uint8Array(colunas * linhas)
  const naColuna = (v: number): number => Math.min(colunas - 1, Math.max(0, v))
  const naLinha = (v: number): number => Math.min(linhas - 1, Math.max(0, v))
  const toca = (b: Box): [number, number, number, number] => [naColuna(Math.floor(b.minX / lado)), naColuna(Math.floor(b.maxX / lado)), naLinha(Math.floor(b.minY / lado)), naLinha(Math.floor(b.maxY / lado))]
  const marcarCaixa = (b: Box): void => {
    const [de, ate, j0, j1] = toca(b)
    for (let j = j0; j <= j1; j += 1) marcadas.fill(1, j * colunas + de, j * colunas + ate + 1)
  }
  caixas.forEach(marcarCaixa)
  if (explored !== undefined) {
    explored.rings.forEach(marcarCaixa)
    // A fileira de quadras que já está toda marcada não tem mais o que dizer: num mapa grande e explorado, é quase tudo.
    let [vista, cheia] = [-1, false]
    const naoDizNada = (linha: number): boolean => {
      const quadra = naLinha(Math.floor(linha / casas))
      if (cheia && quadra === vista) return true
      vista = quadra
      const falta = marcadas.indexOf(0, quadra * colunas)
      cheia = falta === -1 || falta >= (quadra + 1) * colunas
      return cheia
    }
    marcarExplorado(explored, naoDizNada, (coluna, linha) => {
      marcadas[naLinha(Math.floor(linha / casas)) * colunas + naColuna(Math.floor(coluna / casas))] = 1
    })
  }
  return { lado, colunas, marcadas, toca }
}

/** `caixas`: os anéis da visão, os cômodos que ela conhece e as zonas pintadas pelo pincel de revelar. */
export function ondeConhece(map: Cena, explored: Exploration | undefined, caixas: readonly Box[]): OndeConhece {
  const { colunas, marcadas, toca } = quadrasMarcadas(map, explored, caixas, CASAS_DA_QUADRA)
  return (b) => {
    if (!(b.minX <= b.maxX && b.minY <= b.maxY)) return true
    const [i0, i1, j0, j1] = toca(b)
    for (let j = j0; j <= j1; j += 1) for (let i = i0; i <= i1; i += 1) if (marcadas[j * colunas + i] === 1) return true
    return false
  }
}

/** O pincel de revelar: as casas pintadas de cada zona, e se o ponto pintado aparece para ela. */
interface Pintado {
  readonly zonas: readonly { readonly unveiled: ReadonlySet<string> }[]
  readonly aVista: (p: RegionPoint) => boolean
}

/** Idem, para a pergunta "até onde ela conhece esta peça?". Aqui a resposta vai para a tela: `caixas` são só as do que ela vê e lembra, e o pintado responde casa por casa. */
export function caixaDoConhecido(map: Cena, explored: Exploration | undefined, caixas: readonly Box[], { zonas, aVista }: Pintado): CaixaDoConhecido {
  const { lado, colunas, marcadas, toca } = quadrasMarcadas(map, explored, caixas, CASAS_DA_QUADRA_FINA)
  for (const { unveiled } of zonas) {
    for (const p of centrosDe(unveiled)) {
      const [i, , j] = toca({ minX: p.x, maxX: p.x, minY: p.y, maxY: p.y })
      if (marcadas[j * colunas + i] === 0 && aVista(p)) marcadas[j * colunas + i] = 1
    }
  }
  return (b) => {
    const [i0, i1, j0, j1] = toca(b)
    let [minI, maxI, minJ, maxJ] = [Infinity, -Infinity, Infinity, -Infinity]
    for (let j = j0; j <= j1; j += 1) {
      for (let i = i0; i <= i1; i += 1) {
        if (marcadas[j * colunas + i] !== 1) continue
        ;[minI, maxI, minJ, maxJ] = [Math.min(minI, i), Math.max(maxI, i), Math.min(minJ, j), Math.max(maxJ, j)]
      }
    }
    return minI > maxI ? null : { minX: minI * lado, maxX: (maxI + 1) * lado, minY: minJ * lado, maxY: (maxJ + 1) * lado }
  }
}

const BYTE_CHEIO = 0xff
/** Da fileira cheia bastam estas: nenhuma quadra que ela toca, a partir de quatro casas, fica sem marca. */
const PONTAS_E_MEIO = [0, 4, 7]

/** As células exploradas, e nenhuma a mais: a resposta vai para a tela, e com a mesma vista tem de ser sempre a mesma. */
function marcarExplorado({ bits, cols, rows }: Exploration, naoDizNada: (linha: number) => boolean, marcar: (coluna: number, linha: number) => void): void {
  for (let linha = 0; linha < rows; linha += 1) {
    if (naoDizNada(linha)) continue
    const comeco = linha * cols
    const fim = comeco + cols
    for (let casa = comeco; casa < fim; ) {
      const byte = bits[casa >> 3]
      const bit = casa & 7
      const inteiro = bit === 0 && casa + BITS_DO_BYTE <= fim
      if (inteiro && byte === BYTE_CHEIO) for (const ponta of PONTAS_E_MEIO) marcar(casa - comeco + ponta, linha)
      else if ((byte & (1 << bit)) !== 0) marcar(casa - comeco, linha)
      casa += inteiro && (byte === 0 || byte === BYTE_CHEIO) ? BITS_DO_BYTE : 1
    }
  }
}
