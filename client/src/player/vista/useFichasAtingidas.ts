import { useEffect, useRef } from 'react'
import { clarearFicha } from '../../pixi/claraoNaFicha'
import { recuarFicha } from '../../pixi/impactoNasFichas'
import type { Ponto } from '../../regras/canhao'
import type { MapData } from '../../types/map'
import type { AvisoDoCanhao } from '../conexao/canhaoNaConexao'
import { prefersReducedMotion } from './constantes'

/** O recado mais velho que isto (a tela remontou, a aba voltou) não empurra ninguém. */
const AINDA_AGORA_MS = 1000

/** As fichas do recado, pelo nome, que é tudo o que o fio traz. Com mais fichas daquele nome à vista do que pegas, nenhuma. */
function fichasDoRecado(map: MapData, pegos: readonly string[]) {
  return map.tokens.filter((t) => {
    const comONome = map.tokens.filter((x) => x.name === t.name).length
    return comONome <= pegos.filter((nome) => nome === t.name).length
  })
}

/**
 * O TIRO PEGOU: quando o mestre aplica, a ficha que ela viu ser pega recua para longe do canhão e clareia, junto do "O seu
 * tiro pegou Orc.". Sem número: quanto doeu é do mestre. Com movimento reduzido, só clareia.
 */
export function useFichasAtingidas(aviso: AvisoDoCanhao | undefined, map: MapData | null, grid: number, boca: Ponto | null): void {
  const agora = useRef({ map, grid, boca })
  // Largar o canhão antes de o mestre decidir não apaga de onde o tiro veio.
  agora.current = { map, grid, boca: boca ?? agora.current.boca }
  useEffect(() => {
    if (aviso === undefined || !('resultado' in aviso.recado) || aviso.recado.resultado.decisao !== 'valeu') return
    if (performance.now() - aviso.em > AINDA_AGORA_MS || agora.current.map === null) return
    const de = agora.current.boca
    const reduzido = prefersReducedMotion()
    for (const ficha of fichasDoRecado(agora.current.map, aviso.recado.resultado.pegos)) {
      recuarFicha(ficha.id, de === null ? null : { x: ficha.x - de.x, y: ficha.y - de.y }, reduzido)
      clarearFicha(ficha.id, (ficha.size * agora.current.grid) / 2, reduzido)
    }
  }, [aviso])
}
