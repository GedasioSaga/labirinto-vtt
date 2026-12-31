import type { JeitoDaLoja, NoticiaDaLoja } from '../../types/mapa/loja'

/** COMO A LOJA NEGOCIA, e as notícias que mexem no preço. O jeito é do mestre: ela só lê os bilhetes. */

/**
 * `cede`: a fração do caminho que anda por oferta. `folga`: soma no corte máximo. `paciencia`: soma na vela. `aguenta`: quanto abaixo da
 * etiqueta uma oferta chega sem ofender. `elogio`, `blefe`: o quanto cada fala funciona. `magoa`, `perdoa`: o que a ofensa custa.
 */
export interface Jeito {
  nome: string
  nota: string
  cede: number
  folga: number
  paciencia: number
  aguenta: number
  elogio: number
  blefe: number
  magoa: number
  perdoa: number
}

export const JEITOS: Readonly<Record<JeitoDaLoja, Jeito>> = {
  generoso: { nome: 'Generosa', nota: 'Cede fácil e perdoa.', cede: 0.42, folga: 0.03, paciencia: 1, aguenta: 0.44, elogio: 12, blefe: 0.55, magoa: 20, perdoa: 0.6 },
  avarento: { nome: 'Avarenta', nota: 'Conta cada moeda.', cede: 0.26, folga: -0.03, paciencia: 0, aguenta: 0.34, elogio: 5, blefe: 0.45, magoa: 30, perdoa: 0.35 },
  orgulhoso: { nome: 'Orgulhosa', nota: 'Elogio abre a porta, defeito fecha.', cede: 0.33, folga: 0, paciencia: 0, aguenta: 0.28, elogio: 24, blefe: 0.15, magoa: 45, perdoa: 0.15 },
  medroso: { nome: 'Insegura', nota: 'Tem medo de perder a venda.', cede: 0.42, folga: 0.02, paciencia: 0, aguenta: 0.4, elogio: 12, blefe: 0.85, magoa: 28, perdoa: 0.45 },
  apressado: { nome: 'Apressada', nota: 'Quer resolver logo.', cede: 0.46, folga: 0, paciencia: -1, aguenta: 0.34, elogio: 4, blefe: 0.7, magoa: 30, perdoa: 0.25 },
}

export const JEITOS_DA_LOJA: readonly JeitoDaLoja[] = ['generoso', 'avarento', 'orgulhoso', 'medroso', 'apressado']
export const JEITO_DE_FABRICA: JeitoDaLoja = 'generoso'
/** O humor com que a loja amanhece, de 0 a 100. */
export const HUMOR_DE_SEMPRE = 58

/** As notícias de fábrica: o mestre muda o nome, a categoria e a porcentagem, tira e põe outras. */
export const NOTICIAS_DE_FABRICA: readonly NoticiaDaLoja[] = [
  { id: 'estrada', nome: 'A estrada fechou', categoria: 'Consumível', pct: 50 },
  { id: 'guerra', nome: 'Rumor de guerra', categoria: 'Arma', pct: 40 },
  { id: 'colheita', nome: 'Colheita farta', categoria: 'Fruta', pct: -30 },
  { id: 'nobres', nome: 'Nobres de passagem', categoria: 'Tesouro', pct: 25 },
  { id: 'carga', nome: 'Chegou carga demais', categoria: 'Munição', pct: -25 },
]
