/**
 * A corrente desenhada (tirada de `PainelDosFios.tsx` na Fase 3 da arrumação):
 * as linhas de luz por cor, da borda do casco de uma peça à da outra, e as
 * pontas soltas com faísca.
 */
import type { FiosNaVista } from '../../tipos'
import type { EnergiaDaPlaca } from '../fios'
import { luzDa } from './naTela'

/** Para onde cada lado aponta, em casas: cima, direita, baixo, esquerda. */
const RUMOS = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
] as const

/** As linhas da corrente, por cor: uma `path` por camada e por cor, nunca uma por casa. */
export function linhasDaCorrente(vista: FiosNaVista, energia: EnergiaDaPlaca) {
  const lado = vista.lado
  const formaNa = new Map(vista.pecas.map((peca) => [peca.casa, peca.forma]))
  const centro = (casa: number) => [(casa % lado) + 0.5, Math.floor(casa / lado) + 0.5] as const
  // Fonte e lâmpada têm casco: a luz para na borda dele.
  const borda = (casa: number, para: readonly [number, number]) => {
    const [cx, cy] = centro(casa)
    const forma = formaNa.get(casa)
    const recuo = forma === 'fonte' ? 0.3 : forma === 'destino' ? 0.22 : 0
    const [dx, dy] = [para[0] - cx, para[1] - cy]
    const d = Math.hypot(dx, dy) || 1
    return [cx + (dx / d) * recuo, cy + (dy / d) * recuo] as const
  }
  const grupos = new Map<string, { luz: string; miolo: string; curto: boolean; d: string[] }>()
  const grupo = (cor: number, curto: boolean) => {
    const chave = curto ? 'curto' : String(cor)
    let g = grupos.get(chave)
    if (g === undefined) {
      g = { ...luzDa(cor, curto), curto, d: [] }
      grupos.set(chave, g)
    }
    return g
  }
  const n = (v: number) => (Math.round(v * 1000) / 1000).toString()
  const vistas = new Set<string>()
  for (const ligacao of energia.ligacoes) {
    const chave = ligacao.de < ligacao.para ? `${ligacao.de}-${ligacao.para}` : `${ligacao.para}-${ligacao.de}`
    if (vistas.has(chave)) continue
    vistas.add(chave)
    const [a, b] = [borda(ligacao.de, centro(ligacao.para)), borda(ligacao.para, centro(ligacao.de))]
    grupo(ligacao.cor, ligacao.curto).d.push(`M${n(a[0])} ${n(a[1])}L${n(b[0])} ${n(b[1])}`)
  }
  const pontas: { x: number; y: number; chave: string; luz: string }[] = []
  for (const solta of energia.soltas) {
    const [cx, cy] = centro(solta.casa)
    const [dx, dy] = RUMOS[solta.lado] ?? [0, 0]
    const fim = [cx + dx * 0.46, cy + dy * 0.46] as const
    const ini = borda(solta.casa, fim)
    const g = grupo(solta.cor, solta.curto)
    g.d.push(`M${n(ini[0])} ${n(ini[1])}L${n(fim[0])} ${n(fim[1])}`)
    pontas.push({ x: fim[0], y: fim[1], chave: `${solta.casa}-${solta.lado}`, luz: g.miolo })
  }
  return { grupos: [...grupos.values()].map((g) => ({ ...g, d: g.d.join('') })), pontas }
}
