/*
 * GERADO por `scripts/importar-moveis-de-imagem.cjs`: não edite à mão (mude a curadoria,
 * `scripts/importar-moveis-de-imagem.curadoria.cjs`, e rode o script). Os móveis de imagem da adega (o estúdio em `~/jogos/texturas-labirinto/exportado/adega-lote1` e `-lote2`): a pegada, a imagem e o lado que encosta vêm do `.json` do estúdio; o nome, o grupo, a época, as palavras e o uso, da curadoria.
 */
import type { DadosDoMovelDeImagem } from './forma'
import type { IdDaAdega } from './ids'

export const MOVEIS_DA_ADEGA: Readonly<Record<IdDaAdega, DadosDoMovelDeImagem>> = {
  barrilMesa: {
    rotulo: 'Barril-mesa', artigo: 'um barril-mesa', tamanho: { largura: 0.8, altura: 0.8 }, redonda: true,
    arquivo: 'barrilMesa.png', casasDaImagem: { largura: 0.8, altura: 0.8 }, encosta: null, onde: 'mesa',
    grupo: 'armazenagem', epoca: 'ambas', glifo: 'barril', lote: 'adega-lote1', estudio: 'barrilMesa',
    palavras: ['barril', 'mesa', 'provar', 'vinho', 'adega'],
    uso: { papel: 'mesa', frente: ['norte', 'leste', 'sul', 'oeste'] },
  },
  barrisEmDuasCamadas: {
    rotulo: 'Barris em duas camadas', artigo: 'uns barris em duas camadas', tamanho: { largura: 2, altura: 1 }, redonda: false,
    arquivo: 'barrisEmDuasCamadas.png', casasDaImagem: { largura: 2, altura: 1 }, encosta: 'norte', onde: 'parede',
    grupo: 'armazenagem', epoca: 'ambas', glifo: 'barrisDeitados', lote: 'adega-lote1', estudio: 'barrisEmDuasCamadas',
    palavras: ['barril', 'barris', 'tonel', 'adega', 'vinho'],
  },
  cadeiraDeBarril: {
    rotulo: 'Cadeira de barril', artigo: 'uma cadeira de barril', tamanho: { largura: 0.6, altura: 0.6 }, redonda: true,
    arquivo: 'cadeiraDeBarril.png', casasDaImagem: { largura: 0.6, altura: 0.6 }, encosta: null, onde: 'chao',
    grupo: 'armazenagem', epoca: 'ambas', glifo: 'cadeira', lote: 'adega-lote1', estudio: 'cadeiraDeBarril',
    palavras: ['cadeira', 'barril', 'assento', 'adega'],
    uso: { papel: 'assento', frente: ['sul'], lugares: 1 },
  },
  cestoDeGarrafas: {
    rotulo: 'Cesto de garrafas', artigo: 'um cesto de garrafas', tamanho: { largura: 0.5, altura: 0.4 }, redonda: false,
    arquivo: 'cestoDeGarrafas.png', casasDaImagem: { largura: 0.5, altura: 0.4 }, encosta: null, onde: 'chao',
    grupo: 'armazenagem', epoca: 'ambas', glifo: 'cestoDeVime', lote: 'adega-lote1', estudio: 'cestoDeGarrafas',
    palavras: ['cesto', 'garrafa', 'vime', 'vinho'],
  },
  garrafeira: {
    rotulo: 'Garrafeira', artigo: 'uma garrafeira', tamanho: { largura: 1.5, altura: 0.5 }, redonda: false,
    arquivo: 'garrafeira.png', casasDaImagem: { largura: 1.5, altura: 0.5 }, encosta: 'norte', onde: 'parede',
    grupo: 'armazenagem', epoca: 'ambas', glifo: 'prateleiraDeDeposito', lote: 'adega-lote1', estudio: 'garrafeira',
    palavras: ['garrafeira', 'garrafa', 'vinho', 'adega', 'estante'],
  },
  garrafeiraB: {
    rotulo: 'Garrafeira (B)', artigo: 'uma garrafeira (B)', tamanho: { largura: 1.5, altura: 0.5 }, redonda: false,
    arquivo: 'garrafeiraB.png', casasDaImagem: { largura: 1.5, altura: 0.5 }, encosta: 'norte', onde: 'parede',
    grupo: 'armazenagem', epoca: 'ambas', glifo: 'prateleiraDeDeposito', lote: 'adega-lote1', estudio: 'garrafeiraB',
    palavras: ['garrafeira', 'garrafa', 'vinho', 'adega', 'estante'],
  },
  garrafeiraDupla: {
    rotulo: 'Garrafeira dupla', artigo: 'uma garrafeira dupla', tamanho: { largura: 3, altura: 0.8 }, redonda: false,
    arquivo: 'garrafeiraDupla.png', casasDaImagem: { largura: 3, altura: 0.8 }, encosta: null, onde: 'chao',
    grupo: 'armazenagem', epoca: 'ambas', glifo: 'prateleiraDeDeposito', lote: 'adega-lote1', estudio: 'garrafeiraDupla',
    palavras: ['garrafeira', 'garrafa', 'vinho', 'adega', 'estante'],
  },
  prensaDeVara: {
    rotulo: 'Prensa de vara', artigo: 'uma prensa de vara', tamanho: { largura: 4, altura: 2 }, redonda: false,
    arquivo: 'prensaDeVara.png', casasDaImagem: { largura: 4, altura: 2 }, encosta: 'norte', onde: 'parede',
    grupo: 'fazenda', epoca: 'medieval', glifo: 'lagarDeUva', lote: 'adega-lote1', estudio: 'prensaDeVara',
    palavras: ['prensa', 'lagar', 'uva', 'vinho', 'fuso'],
  },
  barrilNoCavaleteNS: {
    rotulo: 'Barril no cavalete (de frente)', artigo: 'um barril no cavalete (de frente)', tamanho: { largura: 0.8, altura: 1.2 }, redonda: false,
    arquivo: 'barrilNoCavaleteNS.png', casasDaImagem: { largura: 0.8, altura: 1.2 }, encosta: 'norte', onde: 'parede',
    grupo: 'armazenagem', epoca: 'ambas', glifo: 'barrilNoCavalete', lote: 'adega-lote2', estudio: 'barrilNoCavaleteNS',
    palavras: ['barril', 'cavalete', 'torneira', 'tonel', 'vinho', 'cerveja'],
  },
  escadaDePedra: {
    rotulo: 'Escada de pedra de porão', artigo: 'uma escada de pedra de porão', tamanho: { largura: 1.6, altura: 5 }, redonda: false,
    arquivo: 'escadaDePedra.png', casasDaImagem: { largura: 1.6, altura: 5 }, encosta: 'oeste', onde: 'parede',
    grupo: 'armazenagem', epoca: 'ambas', glifo: 'lanceDeDegraus', lote: 'adega-lote2', estudio: 'escadaDePedra',
    palavras: ['escada', 'degraus', 'porão', 'pedra'],
  },
  garrafeiraC: {
    rotulo: 'Garrafeira (C)', artigo: 'uma garrafeira (C)', tamanho: { largura: 1.5, altura: 0.5 }, redonda: false,
    arquivo: 'garrafeiraC.png', casasDaImagem: { largura: 1.5, altura: 0.5 }, encosta: 'norte', onde: 'parede',
    grupo: 'armazenagem', epoca: 'ambas', glifo: 'prateleiraDeDeposito', lote: 'adega-lote2', estudio: 'garrafeiraC',
    palavras: ['garrafeira', 'garrafa', 'vinho', 'adega', 'estante'],
  },
  moinhoDeMalte: {
    rotulo: 'Moinho de malte', artigo: 'um moinho de malte', tamanho: { largura: 1, altura: 1 }, redonda: false,
    arquivo: 'moinhoDeMalte.png', casasDaImagem: { largura: 1, altura: 1 }, encosta: null, onde: 'chao',
    grupo: 'armazenagem', epoca: 'ambas', glifo: 'moDePedra', lote: 'adega-lote2', estudio: 'moinhoDeMalte',
    palavras: ['moinho', 'malte', 'cerveja', 'cervejaria', 'moega'],
  },
  nichoDeCopos: {
    rotulo: 'Nicho de copos', artigo: 'um nicho de copos', tamanho: { largura: 1, altura: 0.3 }, redonda: false,
    arquivo: 'nichoDeCopos.png', casasDaImagem: { largura: 1, altura: 0.3 }, encosta: 'norte', onde: 'parede',
    grupo: 'armazenagem', epoca: 'ambas', glifo: 'prateleiraDePotes', lote: 'adega-lote2', estudio: 'nichoDeCopos',
    palavras: ['nicho', 'copos', 'vela', 'parede'],
  },
  suporteDeFunis: {
    rotulo: 'Suporte de funis do teto', artigo: 'um suporte de funis do teto', tamanho: { largura: 1, altura: 1 }, redonda: true,
    arquivo: 'suporteDeFunis.png', casasDaImagem: { largura: 1, altura: 1 }, encosta: null, onde: 'chao',
    grupo: 'armazenagem', epoca: 'ambas', glifo: 'lustreDeVelas', lote: 'adega-lote2', estudio: 'suporteDeFunis',
    palavras: ['funil', 'funis', 'jarros', 'conchas', 'teto', 'pendurado'],
  },
}

/** Um valor por móvel da adega, com a chave exata de cada um (sem cast). */
export function porMovelDaAdega<T>(valor: (m: DadosDoMovelDeImagem) => T): Readonly<Record<IdDaAdega, T>> {
  const m = MOVEIS_DA_ADEGA
  return {
    barrilMesa: valor(m.barrilMesa),
    barrisEmDuasCamadas: valor(m.barrisEmDuasCamadas),
    cadeiraDeBarril: valor(m.cadeiraDeBarril),
    cestoDeGarrafas: valor(m.cestoDeGarrafas),
    garrafeira: valor(m.garrafeira),
    garrafeiraB: valor(m.garrafeiraB),
    garrafeiraDupla: valor(m.garrafeiraDupla),
    prensaDeVara: valor(m.prensaDeVara),
    barrilNoCavaleteNS: valor(m.barrilNoCavaleteNS),
    escadaDePedra: valor(m.escadaDePedra),
    garrafeiraC: valor(m.garrafeiraC),
    moinhoDeMalte: valor(m.moinhoDeMalte),
    nichoDeCopos: valor(m.nichoDeCopos),
    suporteDeFunis: valor(m.suporteDeFunis),
  }
}
