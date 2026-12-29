/**
 * ONDE ELA PODE CONHECER ALGO (P35): a cena em quadras de 16 casas, marcadas pelo que ela vê, lembra e explorou e pelo que o mestre
 * pintou. Numa cidade de 10.000 casas são duas mil ruas, e perguntar ponto a ponto por todas custava 370 ms por passo da ficha;
 * aqui a rua longe de tudo sai numa conta só. A resposta `false` é certeza; `true` é "pergunte ponto a ponto". Pura.
 */
import type { MapData } from '../../types/map'
import type { Exploration } from '../exploration'
import type { Box } from './caixas'

const CASAS_DA_QUADRA = 16
const BITS_DO_BYTE = 8

export type OndeConhece = (caixa: Box) => boolean

/** `caixas`: os anéis da visão, os cômodos que ela conhece e as zonas pintadas pelo pincel de revelar. */
export function ondeConhece(map: Pick<MapData, 'width' | 'height' | 'grid'>, explored: Exploration | undefined, caixas: readonly Box[]): OndeConhece {
  const lado = CASAS_DA_QUADRA * (explored?.cell ?? map.grid)
  const colunas = Math.max(1, Math.ceil((map.width * map.grid) / lado))
  const linhas = Math.max(1, Math.ceil((map.height * map.grid) / lado))
  const marcadas = new Uint8Array(colunas * linhas)
  // O que passa da borda conta na quadra da beira, na marca e na pergunta: nunca vira "não conhece".
  const naColuna = (v: number): number => Math.min(colunas - 1, Math.max(0, v))
  const naLinha = (v: number): number => Math.min(linhas - 1, Math.max(0, v))
  const marcarCaixa = (b: Box): void => {
    const [de, ate] = [naColuna(Math.floor(b.minX / lado)), naColuna(Math.floor(b.maxX / lado))]
    for (let j = naLinha(Math.floor(b.minY / lado)); j <= naLinha(Math.floor(b.maxY / lado)); j += 1) marcadas.fill(1, j * colunas + de, j * colunas + ate + 1)
  }
  caixas.forEach(marcarCaixa)
  if (explored !== undefined) {
    explored.rings.forEach(marcarCaixa)
    marcarExplorado(explored, (coluna, linha) => {
      marcadas[naLinha(Math.floor(linha / CASAS_DA_QUADRA)) * colunas + naColuna(Math.floor(coluna / CASAS_DA_QUADRA))] = 1
    })
  }
  return (b) => {
    if (!(b.minX <= b.maxX && b.minY <= b.maxY)) return true
    const [i0, i1] = [naColuna(Math.floor(b.minX / lado)), naColuna(Math.floor(b.maxX / lado))]
    const j1 = naLinha(Math.floor(b.maxY / lado))
    for (let j = naLinha(Math.floor(b.minY / lado)); j <= j1; j += 1) for (let i = i0; i <= i1; i += 1) if (marcadas[j * colunas + i] === 1) return true
    return false
  }
}

/** As células exploradas, de oito em oito: as duas pontas do byte bastam, porque ele é menor que a quadra. */
function marcarExplorado(exp: Exploration, marcar: (coluna: number, linha: number) => void): void {
  const ultima = exp.cols * exp.rows - 1
  for (let i = 0; i < exp.bits.length; i += 1) {
    if (exp.bits[i] === 0) continue
    const de = i * BITS_DO_BYTE
    const ate = Math.min(ultima, de + BITS_DO_BYTE - 1)
    const [linhaDe, linhaAte] = [Math.floor(de / exp.cols), Math.floor(ate / exp.cols)]
    marcar(de - linhaDe * exp.cols, linhaDe)
    marcar(ate - linhaAte * exp.cols, linhaAte)
    // O byte que vira a linha do mapa: a ponta de uma e o começo da outra.
    if (linhaDe !== linhaAte) {
      marcar(exp.cols - 1, linhaDe)
      marcar(0, linhaAte)
    }
  }
}
