import type { CargaDoMinerio, TipoDeVagao, Trem } from '../../types/mapa/trens'

export const NOME_DO_VAGAO: Readonly<Record<TipoDeVagao, string>> = { diesel: 'Locomotiva', fechado: 'Vagão fechado', minerio: 'Vagão de minério', tanque: 'Vagão-tanque' }
export const NOME_DA_CARGA: Readonly<Record<CargaDoMinerio, string>> = { carvao: 'Carvão', ferro: 'Ferro', areia: 'Areia', vazio: 'Vazio' }

/** `i`: o lugar dele na lista do mapa. */
export const nomeDoTrem = (trem: Trem, i: number): string => (trem.nome === undefined || trem.nome.trim() === '' ? `Trem de carga ${i + 1}` : trem.nome)
