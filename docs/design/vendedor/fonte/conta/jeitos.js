// COMO A LOJA NEGOCIA, o que mexe no preço dela e a amizade em palavras.

/** `cede`: a fração do caminho que anda por oferta. `folga`: soma no corte máximo. `paciencia`: soma na vela. `aguenta`: quanto abaixo da
 * etiqueta uma oferta chega sem ofender. `elogio`, `blefe`: o quanto cada fala funciona. `magoa`, `perdoa`: o que a ofensa custa. */
export const JEITOS = {
  generoso: { nome: 'Generosa', nota: 'Cede fácil e perdoa.', cede: 0.42, folga: 0.03, paciencia: 1, aguenta: 0.44, elogio: 12, blefe: 0.55, magoa: 20, perdoa: 0.6 },
  avarento: { nome: 'Avarenta', nota: 'Conta cada moeda.', cede: 0.26, folga: -0.03, paciencia: 0, aguenta: 0.34, elogio: 5, blefe: 0.45, magoa: 30, perdoa: 0.35 },
  orgulhoso: { nome: 'Orgulhosa', nota: 'Elogio abre a porta, defeito fecha.', cede: 0.33, folga: 0, paciencia: 0, aguenta: 0.28, elogio: 24, blefe: 0.15, magoa: 45, perdoa: 0.15 },
  medroso: { nome: 'Insegura', nota: 'Tem medo de perder a venda.', cede: 0.42, folga: 0.02, paciencia: 0, aguenta: 0.4, elogio: 12, blefe: 0.85, magoa: 28, perdoa: 0.45 },
  apressado: { nome: 'Apressada', nota: 'Quer resolver logo.', cede: 0.46, folga: 0, paciencia: -1, aguenta: 0.34, elogio: 4, blefe: 0.7, magoa: 30, perdoa: 0.25 },
}

/** O dia da loja: o que o mestre pode anunciar. `pct` é o de fábrica e se troca. */
export const EVENTOS = [
  { id: 'estrada', nome: 'A estrada fechou', categoria: 'remedio', pct: 50 },
  { id: 'guerra', nome: 'Rumor de guerra', categoria: 'arma', pct: 40 },
  { id: 'colheita', nome: 'Colheita farta', categoria: 'comida', pct: -30 },
  { id: 'festa', nome: 'Festa na vila', categoria: 'bebida', pct: 35 },
  { id: 'nobres', nome: 'Nobres de passagem', categoria: 'joia', pct: 25 },
  { id: 'frio', nome: 'Frio fora de época', categoria: 'tecido', pct: 30 },
  { id: 'naufragio', nome: 'Chegou carga demais', categoria: 'ferramenta', pct: -25 },
]

/** A amizade em palavras: é só isto que ela lê. */
const DEGRAUS_DA_AMIZADE = [[0, 'Desconhecida'], [20, 'Já veio aqui'], [40, 'Freguesa'], [65, 'Amiga da casa'], [90, 'Da família']]
export const degrauDaAmizade = (n) => DEGRAUS_DA_AMIZADE.filter(([de]) => n >= de).at(-1)[1]
