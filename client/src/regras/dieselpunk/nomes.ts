/** OS NOMES DOS LUGARES DO DIESELPUNK, por semente: gente, rio e número, sem marca de ninguém. O mestre troca no letreiro. */
import type { TipoDoDieselpunk } from '../../types/mapa/lugares'

export const NOME_DA_INDUSTRIA: Readonly<Record<TipoDoDieselpunk, string>> = {
  fabricaDeMotores: 'Fábrica de motores',
  usina: 'Usina',
  refinaria: 'Refinaria',
  estacaoDeManobra: 'Estação e pátio',
  arranhaCeu: 'Arranha-céu',
  bunker: 'Bunker',
}

export const NOMES_DA_INDUSTRIA: Readonly<Record<TipoDoDieselpunk, readonly string[]>> = {
  fabricaDeMotores: ['Motores Aurora', 'Motores do Vale', 'Fábrica Pistão', 'Oficinas Gerais', 'Motores Número 9', 'Fábrica Rolamento'],
  usina: ['Usina Central', 'Usina do Norte', 'Usina Dínamo', 'Usina Faísca', 'Força e Luz', 'Usina da Colina'],
  refinaria: ['Refinaria Rio Verde', 'Óleos da Margem', 'Refinaria Sul', 'Óleo e Graxa', 'Refinaria Lume', 'Tanques do Cais'],
  estacaoDeManobra: ['Estação Norte', 'Pátio Central', 'Estação do Carvão', 'Entroncamento', 'Estação Ferro', 'Pátio Leste'],
  arranhaCeu: ['Torre Zênite', 'Edifício Meridiano', 'Torre do Raio', 'Edifício Cobalto', 'Torre Atlas', 'Edifício Alvorada'],
  bunker: ['Posto 12', 'Abrigo Toupeira', 'Posto da Colina', 'Abrigo Sete', 'Posto Sentinela', 'Abrigo de Ferro'],
}
