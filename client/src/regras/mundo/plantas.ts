/** DO MUNDO PARA A CIDADE: qual planta combina com o lugar. A receita sai pronta para o gerador de cidades. */
import type { TipoDeLugar } from '../../types/mapa/mundo'
import type { Lugar, Mundo } from './tipos'
import { GROSSA } from './base'
import { N } from './clima'

export const TEM_PLANTA: readonly TipoDeLugar[] = ['capital', 'cidade', 'porto', 'vila', 'fortaleza']
export type PlantaDeCidade = 'murada' | 'costeira' | 'montanhosa' | 'imperio' | 'arquipelago' | 'deserto' | 'neve' | 'costaDeNeve'
/** `receita`: o começo da linha do gerador de cidades e o que vem depois da semente. A da encosta é a murada em degraus: é o morro que o gerador faz. */
export const PLANTAS: Record<PlantaDeCidade, { nome: string; receita: [string, string] }> = {
  murada: { nome: 'Cidade murada', receita: ['murada', ''] }, costeira: { nome: 'Cidade de porto', receita: ['costeira', ''] }, montanhosa: { nome: 'Cidade na encosta', receita: ['murada', ' formato=degraus'] }, imperio: { nome: 'Capital de império', receita: ['imperio', ''] },
  arquipelago: { nome: 'Cidade em ilhas', receita: ['arquipelago', ''] }, deserto: { nome: 'Cidade do deserto', receita: ['murada', ' terreno=deserto'] }, neve: { nome: 'Cidade na neve', receita: ['murada', ' terreno=neve'] }, costaDeNeve: { nome: 'Porto gelado', receita: ['costeira', ' terreno=neve'] },
}
/** `semente` é a que o mestre guardou para este lugar; sem ela, a cidade sai da semente do mundo. */
export function plantaDoLugar(mundo: Pick<Mundo, 'terra' | 'serra' | 'bioma' | 'T' | 'reinos'>, l: Lugar, guardada?: number): { id: PlantaDeCidade; nome: string; semente: number; receita: string } {
  const { w, passo } = GROSSA, k = Math.floor(l.y / passo) * w + Math.floor(l.x / passo), tema = mundo.reinos.lista.find((r) => r.id === l.reino)?.tema, b = mundo.bioma[k] || l.bioma
  let perto = 0, alta = 0, terra = 0
  for (let j = -9; j <= 9; j += 1) for (let i = -9; i <= 9; i += 1) { const q = k + j * w + i; if (q < 0 || q >= mundo.terra.length) continue; if (mundo.terra[q]) terra += 1; if (mundo.serra[q] > 0.35) alta += 1; if (Math.abs(i) < 5 && Math.abs(j) < 5 && !mundo.terra[q]) perto += 1 }
  const fria = b === N.gelo || b === N.tundra || tema === 'neve' || mundo.T[k] < -3, seca = b === N.deserto || tema === 'areia'
  const id: PlantaDeCidade = terra < 150 ? 'arquipelago' : perto > 6 || l.tipo === 'porto' ? (fria ? 'costaDeNeve' : 'costeira') : l.tipo === 'capital' && mundo.reinos.lista.every((r) => r.id === l.reino || r.area <= (mundo.reinos.lista.find((q) => q.id === l.reino)?.area ?? 0)) ? 'imperio' : alta > 40 ? 'montanhosa' : seca ? 'deserto' : fria ? 'neve' : 'murada'
  const p = PLANTAS[id], semente = guardada ?? 1 + (l.semente % 9000)
  return { id, nome: p.nome, semente, receita: `${p.receita[0]} ${semente}${p.receita[1]}` }
}
