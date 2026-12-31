/**
 * O MIOLO DA CIDADE MURADA (P61): onde o jardim e os teatros cabem abrindo um quarteirão. Conta quantas casas comuns e quantos becos cada
 * pedaço tem, e recusa o que passa por rua, praça, muro, água, coisa do mestre ou casa em que ele mexeu. Pura.
 */
import type { MapData } from '../../types/map'
import type { CidadeDoMapa } from '../../types/mapa/cidade'
import { cantosDoRetangulo, comprimento, distanciaDoRetangulo, retangulosSeTocam, type Ponto } from '../cidade/contas'
import { MARCAS, N, X, Y, cantosDaCasa } from '../cidade/modelos'
import { cenaDoMapa } from '../cidade/noMapa'
import type { RuaDaCena } from '../cidade/terreno'
import { ATE_O_LUGAR, type PedidoDeAbrir } from './quarteirao'
import { contador, lerACidade, type Ocupacao } from './terrenoLivre'

/** O máximo de casas que um lugar abre, e o máximo dele e de todos em relação à cidade: a pequena não perde um bairro. */
const CASAS_POR_LUGAR = 40
const PARTE_POR_LUGAR = 0.08
const PARTE_DE_TODOS = 0.2
/** O meio de uma casa que encosta no lugar está a até isto da beira dele, em casas. */
const ALCANCE_DA_CASA = 3
/** Entre o lugar e a casa vizinha, em casas. */
const FOLGA_DA_CASA = 0.4
/** O que pesa cada casa aberta e cada quadrado de beco, na mesma conta da distância até o meio. */
const PESO_DA_CASA = 0.7
const PESO_DO_BECO = 0.25

export interface Miolo {
  /** As ruas que ficam: a entrada olha para elas, e não para o beco que o lugar corta. */
  readonly rua: Uint8Array
  /** O preço de um pedaço, com o canto e os lados em casas do mapa; `null` = não abre ali. `naAreia` = a areia da praia serve. Peça outra depois de cada `tomar`. */
  readonly custo: (naAreia?: boolean) => (canto: Ponto, lados: Ponto) => number | null
  /** O pedaço é do lugar `id`: diz o que sai para ele caber, e o que está em volta passa a segurar os próximos. */
  readonly tomar: (id: string, canto: Ponto, lados: Ponto) => PedidoDeAbrir
}

export function lerOMiolo(map: MapData, cidade: CidadeDoMapa): Miolo {
  const daGrade = cidade.grade / map.grid
  const becos = cenaDoMapa(map).ruas.filter((r) => r.beco)
  const idsDosBecos = new Set(becos.map((r) => r.id))
  const comuns = cidade.casas.filter((c) => c[MARCAS] === 0)
  // Sem as casas comuns e sem os becos do bairro sobra o que não abre espaço.
  const soOQueFica: MapData = { ...map, floor: map.floor.filter((p) => !idsDosBecos.has(p.id)), cidade: { ...cidade, casas: cidade.casas.filter((c) => c[MARCAS] !== 0) } }
  const { ocupado: fixo, rua, areia } = lerACidade(soOQueFica)
  const { colunas, linhas } = fixo
  const vazio = (): Ocupacao => ({ colunas, linhas, m: new Uint8Array(colunas * linhas) })
  const [meios, terra] = [vazio(), vazio()]
  const marcar = ({ m }: Ocupacao, x: number, y: number): void => {
    const [c, l] = [Math.floor(x), Math.floor(y)]
    if (c < 0 || l < 0 || c >= colunas || l >= linhas) return
    m[l * colunas + c] = 1
    if (m === fixo.m) areia[l * colunas + c] = 0
  }
  const riscar = (onde: Ocupacao, { linha, largura }: RuaDaCena): void => {
    const meia = (largura / 2) * daGrade
    for (let i = 1; i < linha.length; i += 1) {
      const [a, b] = [linha[i - 1], linha[i]]
      const passos = Math.max(1, Math.ceil(comprimento(b[0] - a[0], b[1] - a[1]) * daGrade * 2))
      for (let k = 0; k <= passos; k += 1) {
        const [x, y] = [(a[0] + ((b[0] - a[0]) * k) / passos) * daGrade, (a[1] + ((b[1] - a[1]) * k) / passos) * daGrade]
        for (const [dx, dy] of [[0, 0], [meia, 0], [-meia, 0], [0, meia], [0, -meia]]) marcar(onde, x + dx, y + dy)
      }
    }
  }
  for (const c of comuns) marcar(meios, c[X] * daGrade, c[Y] * daGrade)
  for (const beco of becos) riscar(terra, beco)

  let sobram = Math.floor(comuns.length * PARTE_DE_TODOS)
  const abertas = new Set<number>()
  return {
    rua,
    custo: (naAreia = false) => {
      const [presas, casas, deTerra] = [contador(naAreia ? { ...fixo, m: fixo.m.map((v, q) => v - areia[q]) } : fixo), contador(meios), contador(terra)]
      const teto = Math.min(CASAS_POR_LUGAR, Math.ceil(comuns.length * PARTE_POR_LUGAR), sobram)
      return ([c, l], [w, h]) => {
        if (presas(c, l, w, h) > 0) return null
        const [c0, l0] = [Math.max(0, c - ALCANCE_DA_CASA), Math.max(0, l - ALCANCE_DA_CASA)]
        const quantas = casas(c0, l0, Math.min(colunas, c + w + ALCANCE_DA_CASA) - c0, Math.min(linhas, l + h + ALCANCE_DA_CASA) - l0)
        return quantas > teto ? null : quantas * PESO_DA_CASA + deTerra(c, l, w, h) * PESO_DO_BECO
      }
    },
    tomar: (id, [c, l], [w, h]) => {
      const caixa = [c / daGrade, l / daGrade, (c + w) / daGrade, (l + h) / daGrade] as const // as const: a caixa como tupla
      const Q = cantosDoRetangulo((caixa[0] + caixa[2]) / 2, (caixa[1] + caixa[3]) / 2, 0, w / daGrade, h / daGrade)
      const casas = comuns.filter((casa) => !abertas.has(casa[N]) && retangulosSeTocam(cantosDaCasa(casa), Q, FOLGA_DA_CASA))
      const cortados = becos.filter(({ linha }) => linha.some((b, i) => i > 0 && distanciaDoRetangulo(Q, linha[i - 1], b) < ATE_O_LUGAR))
      for (const casa of casas) abertas.add(casa[N])
      sobram -= casas.length
      for (let y = l - 1; y <= l + h; y += 1) for (let x = c - 1; x <= c + w; x += 1) marcar(fixo, x, y)
      // O beco cortado segura os próximos: cada um tem um dono só, que o devolve inteiro.
      for (const beco of cortados) riscar(fixo, beco)
      return { lugar: id, caixa, casas, becos: cortados }
    },
  }
}
