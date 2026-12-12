/**
 * A grade na tela e os nomes para quem lê (tirados de `PainelDosFios.tsx` na
 * Fase 3 da arrumação): a casa em % do quadro, a cor de cada fio, a luz da
 * corrente, os lados ligados, o nome de uma peça e a linha e a coluna.
 */
import type { CSSProperties } from 'react'
import type { PecaDeFioNaVista } from '../../tipos'
import { ALTURA_DO_QUADRO, CORES_DOS_FIOS_NA_TELA, GRADE, LARGURA_DO_QUADRO, LUZ_DO_CURTO, LUZ_SEM_COR } from '../arte'
import { NOME_DA_COR_DO_FIO, NOME_DA_FORMA_DO_FIO, SEM_COR } from '../fios'

const LADOS = ['cima', 'direita', 'baixo', 'esquerda'] as const

export function px(valor: number): string {
  return `${((valor / LARGURA_DO_QUADRO) * 100).toFixed(3)}%`
}
export function py(valor: number): string {
  return `${((valor / ALTURA_DO_QUADRO) * 100).toFixed(3)}%`
}

/** A caixa de uma casa da grade, em % do quadro. */
export function lugarDaCasa(casa: number, lado: number): CSSProperties {
  const passo = GRADE.lado / lado
  return { left: px(GRADE.x + (casa % lado) * passo), top: py(GRADE.y + Math.floor(casa / lado) * passo), width: px(passo), height: py(passo) }
}

export function corDoFio(cor: number) {
  return CORES_DOS_FIOS_NA_TELA[cor] ?? CORES_DOS_FIOS_NA_TELA[0] ?? { isolante: '#888', claro: '#bbb', escuro: '#333', luz: '#ffc86b', miolo: '#fff6dc' }
}

/** A luz da corrente: a cor da rede, a sem cor ou a do curto. */
export function luzDa(cor: number, curto: boolean): { luz: string; miolo: string } {
  if (curto) return LUZ_DO_CURTO
  if (cor === SEM_COR) return LUZ_SEM_COR
  const fio = corDoFio(cor)
  return { luz: fio.luz, miolo: fio.miolo }
}

/** "cima e direita", "cima, direita e baixo". */
export function ladosLigados(bits: number): string {
  const nomes = LADOS.filter((_, i) => (bits & (1 << i)) !== 0)
  if (nomes.length <= 1) return nomes[0] ?? 'nenhum lado'
  return `${nomes.slice(0, -1).join(', ')} e ${nomes[nomes.length - 1] ?? ''}`
}

/** O nome de uma peça para quem lê: "Curva 3", "Lâmpada azul", "Terminal verde". */
export function nomeDaPecaDeFio(peca: Pick<PecaDeFioNaVista, 'forma' | 'movel' | 'cor'>, cores: boolean): string {
  const nome = NOME_DA_FORMA_DO_FIO[peca.forma]
  if (peca.forma === 'terminal' || (cores && (peca.forma === 'fonte' || peca.forma === 'destino'))) return `${nome} ${NOME_DA_COR_DO_FIO[peca.cor] ?? ''}`.trim()
  return peca.movel === null ? nome : `${nome} ${peca.movel + 1}`
}

export function ondeNaGrade(casa: number, lado: number): string {
  return `linha ${Math.floor(casa / lado) + 1}, coluna ${(casa % lado) + 1}`
}
