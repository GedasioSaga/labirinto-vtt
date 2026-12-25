import type { FrascoQueEstourou } from '../lib/batalha/mesa'
import { pegadaDaCasa } from '../lib/batalha/area'
import { pegadaDaFichaEm } from '../lib/batalha/movimentoEmBatalha'
import { pisoDe } from '../lib/pisos'
import { nuvemDoFrasco } from '../regras/alquimia/livre/nuvem'
import { comNuvem, semNuvem, type NuvemDoGas } from '../regras/nuvemDoGas'
import type { MapData } from '../types/map'
import type { GasDaCena } from '../types/mapa/gas'
import { alquimiaDoGrupo } from './alquimiaDoGrupoStore'

/**
 * A NUVEM DO FRASCO DE GÁS no mapa (25/12/2026): o gás que estourou na batalha é pintado nas casas que o golpe pegou e se desfaz
 * sozinho. Só desenho, com o liga e desliga, a força e o tempo de Livro › Alquimia › Números e regras.
 */

/** Depois do tempo, a nuvem se desfaz aos poucos (a força vai a zero) antes de sair do mapa. */
const DESFAZER_MS = 1600

const comGas = (map: MapData, gas: GasDaCena | undefined): MapData => {
  if (gas === map.gas) return map
  if (gas !== undefined) return { ...map, gas }
  const { gas: _saiu, ...semGas } = map
  return semGas
}

/** `mudar` = a troca fora do Ctrl+Z do mestre, na cena certa mesmo que ele já tenha aberto outra. */
export function estourarNoMapa(mapa: MapData, { itemId, centro, casas, quemTokenId }: FrascoQueEstourou, mudar: (transformar: (map: MapData) => MapData) => void): void {
  const cara = nuvemDoFrasco(itemId, alquimiaDoGrupo()?.ajustes)
  const ficha = typeof centro === 'string' ? mapa.tokens.find(({ id }) => id === centro) : undefined
  const meio = typeof centro !== 'string' ? pegadaDaCasa(centro) : ficha === undefined ? null : pegadaDaFichaEm(ficha, ficha.size, mapa.grid)
  const quem = ficha ?? mapa.tokens.find(({ id }) => id === quemTokenId)
  if (cara === null || meio === null || quem === undefined || !(mapa.grid > 0)) return
  const nuvem: NuvemDoGas = {
    id: `nuvem-${crypto.randomUUID()}`,
    cor: cara.cor,
    forca: cara.forca,
    piso: pisoDe(quem),
    area: { x: (meio.col - casas) * mapa.grid, y: (meio.row - casas) * mapa.grid, lado: (meio.tamanho + casas * 2) * mapa.grid },
  }
  const medida = { casa: mapa.grid, largura: mapa.width * mapa.grid, altura: mapa.height * mapa.grid }
  mudar((map) => comGas(map, comNuvem(map.gas, nuvem, medida)))
  // Só a força muda na que já está no mapa: a que o mestre desfez no meio não volta a nascer.
  setTimeout(() => mudar((map) => (map.gas?.gases.some(({ id }) => id === nuvem.id) === true ? comGas(map, comNuvem(map.gas, { ...nuvem, forca: 0 }, medida)) : map)), cara.segundos * 1000)
  setTimeout(() => mudar((map) => comGas(map, semNuvem(map.gas, nuvem.id))), cara.segundos * 1000 + DESFAZER_MS)
}
