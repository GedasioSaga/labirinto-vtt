/**
 * O fio puxado no modo pares (tirado de `PainelDosFios.tsx` na Fase 3 da
 * arrumação): a trilha em coordenadas da grade, um passo do fio (recolhe, corta,
 * avança ou é barrado), a vizinha no rumo do dedo e a comparação de dois fios.
 */
import type { FiosNaVista } from '../../tipos'
import { preverCaminho } from '../fios'

/** O caminho de um fio em coordenadas da grade (casa = 1). */
export function trilhaDoFio(caminho: readonly number[], lado: number): string {
  return caminho.map((casa, k) => `${k === 0 ? 'M' : 'L'}${(casa % lado) + 0.5} ${Math.floor(casa / lado) + 0.5}`).join('')
}

/** Um passo do fio do par até a vizinha `alvo`: recolhe, corta, avança, ou para (e diz se foi outro fio que barrou). */
export function passoDoFio(vista: FiosNaVista, par: number, caminho: readonly number[], alvo: number): { caminho: number[]; barrada: number | null } {
  const n = caminho.length
  if (n >= 2 && caminho[n - 2] === alvo) return { caminho: caminho.slice(0, -1), barrada: null }
  const ja = caminho.indexOf(alvo)
  if (ja >= 0) return { caminho: caminho.slice(0, ja + 1), barrada: null }
  const novo = [...caminho, alvo]
  const previsto = preverCaminho(vista, par, novo)
  if (previsto === 'ocupado') return { caminho: [...caminho], barrada: alvo }
  if (previsto === null) return { caminho: [...caminho], barrada: null }
  return { caminho: novo, barrada: null }
}

/** A vizinha de `de` no rumo de `para` (o eixo mais longe primeiro); `null` = já chegou. */
export function vizinhaRumo(de: number, para: number, lado: number): number | null {
  const dx = (para % lado) - (de % lado)
  const dy = Math.floor(para / lado) - Math.floor(de / lado)
  if (dx === 0 && dy === 0) return null
  return Math.abs(dx) >= Math.abs(dy) ? de + Math.sign(dx) : de + Math.sign(dy) * lado
}

export function mesmoCaminho(a: readonly number[], b: readonly number[]): boolean {
  return a.length === b.length && a.every((casa, k) => casa === b[k])
}
