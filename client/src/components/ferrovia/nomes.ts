import { linhaDaFila } from '../../regras/ferrovia/fila'
import type { CargaDoMinerio, LinhaComTrem, TipoDeVagao, Trem } from '../../types/mapa/trens'

export const NOME_DO_VAGAO: Readonly<Record<TipoDeVagao, string>> = {
  diesel: 'Locomotiva',
  fechado: 'Vagão fechado',
  minerio: 'Vagão de minério',
  tanque: 'Vagão-tanque',
  metroPonta: 'Carro da frente',
  metro: 'Carro do meio',
  metroCauda: 'Carro de trás',
}
export const NOME_DA_CARGA: Readonly<Record<CargaDoMinerio, string>> = { carvao: 'Carvão', ferro: 'Ferro', areia: 'Areia', vazio: 'Vazio' }

/** O nome do tipo, como ele aparece no painel da linha. */
export const NOME_DA_LINHA: Readonly<Record<LinhaComTrem, string>> = { carga: 'Trem de carga', metro: 'Metrô' }
export const linhaDoTrem = (trem: Trem): LinhaComTrem => linhaDaFila(trem.vagoes) ?? 'carga'

/** `i`: o lugar dele na lista do mapa. */
export const nomeDoTrem = (trem: Trem, i: number): string => (trem.nome === undefined || trem.nome.trim() === '' ? `${NOME_DA_LINHA[linhaDoTrem(trem)]} ${i + 1}` : trem.nome)
