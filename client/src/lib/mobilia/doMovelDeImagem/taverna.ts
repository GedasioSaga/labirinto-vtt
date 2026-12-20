/*
 * GERADO por `scripts/importar-moveis-de-imagem.cjs`: não edite à mão (mude a curadoria,
 * `scripts/importar-moveis-de-imagem.curadoria.cjs`, e rode o script). Os móveis de imagem da taverna (o estúdio em `~/jogos/texturas-labirinto/exportado/taverna-lote1` e `-lote2`): a pegada, a imagem e o lado que encosta vêm do `.json` do estúdio; o nome, o grupo, a época, as palavras e o uso, da curadoria.
 */
import type { DadosDoMovelDeImagem } from './forma'
import type { IdDaTaverna } from './ids'

export const MOVEIS_DA_TAVERNA: Readonly<Record<IdDaTaverna, DadosDoMovelDeImagem>> = {
  bancoDeEncostoAltoV2: {
    rotulo: 'Banco de espaldar alto', artigo: 'um banco de espaldar alto', tamanho: { largura: 2, altura: 0.5 }, redonda: false,
    arquivo: 'bancoDeEncostoAltoV2.png', casasDaImagem: { largura: 2, altura: 0.5 }, encosta: 'norte', onde: 'parede',
    grupo: 'tavernaEFesta', epoca: 'medieval', glifo: 'bancoDeEncosto', lote: 'taverna-lote2', estudio: 'banco-de-encosto-alto-v2',
    palavras: ['banco', 'banco de taverna', 'assento', 'espaldar', 'encosto'],
    uso: { papel: 'assento', frente: ['sul'], lugares: 2 },
  },
  canecasEJarro: {
    rotulo: 'Canecas e jarro', artigo: 'umas canecas e um jarro', tamanho: { largura: 0.5, altura: 0.5 }, redonda: false,
    arquivo: 'canecasEJarro.png', casasDaImagem: { largura: 0.5, altura: 0.5 }, encosta: null, onde: 'chao',
    grupo: 'tavernaEFesta', epoca: 'ambas', glifo: 'pratos', lote: 'taverna-lote2', estudio: 'canecas-e-jarro',
    palavras: ['caneca', 'jarro', 'cerveja', 'bebida', 'copo'],
  },
  cestoDoTeto: {
    rotulo: 'Cesto pendurado no teto', artigo: 'um cesto pendurado no teto', tamanho: { largura: 0.7, altura: 0.7 }, redonda: true,
    arquivo: 'cestoDoTeto.png', casasDaImagem: { largura: 0.95, altura: 0.95 }, encosta: null, onde: 'chao',
    grupo: 'tavernaEFesta', epoca: 'ambas', glifo: 'cestoDeVime', lote: 'taverna-lote2', estudio: 'cesto-do-teto',
    palavras: ['cesto', 'vime', 'pendurado', 'teto', 'corda'],
  },
  chapeuECapaNoPrego: {
    rotulo: 'Chapéu e capa no prego', artigo: 'um chapéu e uma capa no prego', tamanho: { largura: 1, altura: 0.25 }, redonda: false,
    arquivo: 'chapeuECapaNoPrego.png', casasDaImagem: { largura: 1, altura: 0.25 }, encosta: 'norte', onde: 'parede',
    grupo: 'tavernaEFesta', epoca: 'medieval', glifo: 'varalDeRoupa', lote: 'taverna-lote2', estudio: 'chapeu-e-capa-no-prego',
    palavras: ['chapéu', 'capa', 'prego', 'cabide', 'roupa'],
  },
  estanteDeAdega: {
    rotulo: 'Estante de barris em baias', artigo: 'uma estante de barris em baias', tamanho: { largura: 3, altura: 1.5 }, redonda: false,
    arquivo: 'estanteDeAdega.png', casasDaImagem: { largura: 3, altura: 1.5 }, encosta: 'norte', onde: 'parede',
    grupo: 'tavernaEFesta', epoca: 'ambas', glifo: 'barrisDeitados', lote: 'taverna-lote2', estudio: 'estante-de-adega',
    palavras: ['barril', 'barris', 'estante', 'adega', 'tonel', 'vinho'],
  },
  reservadoMedieval: {
    rotulo: 'Reservado de taverna', artigo: 'um reservado de taverna', tamanho: { largura: 2, altura: 2 }, redonda: false,
    arquivo: 'reservadoMedieval.png', casasDaImagem: { largura: 2, altura: 2 }, encosta: 'norte', onde: 'mesa',
    grupo: 'tavernaEFesta', epoca: 'medieval', glifo: 'mesaDePatio', lote: 'taverna-lote2', estudio: 'reservado-medieval',
    palavras: ['reservado', 'mesa', 'banco', 'divisória', 'cabine'],
    uso: { papel: 'mesa', frente: ['leste', 'oeste'], lugares: 4 },
  },
  soleiraDeLareira: {
    rotulo: 'Soleira de lareira', artigo: 'uma soleira de lareira', tamanho: { largura: 2, altura: 1 }, redonda: false,
    arquivo: 'soleiraDeLareira.png', casasDaImagem: { largura: 2, altura: 1 }, encosta: 'norte', onde: 'parede',
    grupo: 'tavernaEFesta', epoca: 'ambas', glifo: 'lareira', lote: 'taverna-lote2', estudio: 'soleira-de-lareira',
    palavras: ['soleira', 'lareira', 'laje', 'pedra'],
  },
}

/** Um valor por móvel da taverna, com a chave exata de cada um (sem cast). */
export function porMovelDaTaverna<T>(valor: (m: DadosDoMovelDeImagem) => T): Readonly<Record<IdDaTaverna, T>> {
  const m = MOVEIS_DA_TAVERNA
  return {
    bancoDeEncostoAltoV2: valor(m.bancoDeEncostoAltoV2),
    canecasEJarro: valor(m.canecasEJarro),
    cestoDoTeto: valor(m.cestoDoTeto),
    chapeuECapaNoPrego: valor(m.chapeuECapaNoPrego),
    estanteDeAdega: valor(m.estanteDeAdega),
    reservadoMedieval: valor(m.reservadoMedieval),
    soleiraDeLareira: valor(m.soleiraDeLareira),
  }
}
