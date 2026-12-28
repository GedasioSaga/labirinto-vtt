/*
 * GERADO por `scripts/importar-moveis-de-imagem.cjs`: não edite à mão (mude a curadoria,
 * `scripts/importar-moveis-de-imagem.curadoria.cjs`, e rode o script). Os móveis de imagem da loja (o estúdio em `~/jogos/texturas-labirinto/exportado/loja-lote1` e `-lote2`): a pegada, a imagem e o lado que encosta vêm do `.json` do estúdio; o nome, o grupo, a época, as palavras e o uso, da curadoria.
 */
import type { DadosDoMovelDeImagem } from './forma'
import type { IdDaLoja } from './ids'

export const MOVEIS_DA_LOJA: Readonly<Record<IdDaLoja, DadosDoMovelDeImagem>> = {
  armarioVitrine: {
    rotulo: 'Armário-vitrine', artigo: 'um armário-vitrine', tamanho: { largura: 1.5, altura: 0.5 }, redonda: false,
    arquivo: 'armarioVitrine.png', casasDaImagem: { largura: 1.5, altura: 0.5 }, encosta: 'norte', onde: 'parede',
    grupo: 'lojaEMercado', epoca: 'moderno', glifo: 'armario', lote: 'loja-lote1', estudio: 'armarioVitrine',
    palavras: ['vitrine', 'armário', 'mostruário', 'loja'],
  },
  balancaDeMostrador: {
    rotulo: 'Balança de mostrador', artigo: 'uma balança de mostrador', tamanho: { largura: 0.5, altura: 0.5 }, redonda: false,
    arquivo: 'balancaDeMostrador.png', casasDaImagem: { largura: 0.5, altura: 0.5 }, encosta: null, onde: 'chao',
    grupo: 'lojaEMercado', epoca: 'moderno', glifo: 'balancaDeMercador', lote: 'loja-lote1', estudio: 'balancaDeMostrador',
    palavras: ['balança', 'pesar', 'mostrador', 'mercearia'],
  },
  balcaoVitrine: {
    rotulo: 'Balcão-vitrine', artigo: 'um balcão-vitrine', tamanho: { largura: 2, altura: 0.6 }, redonda: false,
    arquivo: 'balcaoVitrine.png', casasDaImagem: { largura: 2, altura: 0.6 }, encosta: null, onde: 'chao',
    grupo: 'lojaEMercado', epoca: 'moderno', glifo: 'balcao', lote: 'loja-lote1', estudio: 'balcaoVitrine',
    palavras: ['balcão', 'vitrine', 'vitrine de balcão', 'loja', 'mostruário', 'vidro'],
    uso: { papel: 'balcao', frente: ['sul'] },
  },
  balcaoVitrineB: {
    rotulo: 'Balcão-vitrine (B)', artigo: 'um balcão-vitrine (B)', tamanho: { largura: 2, altura: 0.6 }, redonda: false,
    arquivo: 'balcaoVitrineB.png', casasDaImagem: { largura: 2, altura: 0.6 }, encosta: null, onde: 'chao',
    grupo: 'lojaEMercado', epoca: 'moderno', glifo: 'balcao', lote: 'loja-lote1', estudio: 'balcaoVitrineB',
    palavras: ['balcão', 'vitrine', 'vitrine de balcão', 'loja', 'mostruário', 'vidro'],
    uso: { papel: 'balcao', frente: ['sul'] },
  },
  gaveteiroDeBoticario: {
    rotulo: 'Gaveteiro de boticário', artigo: 'um gaveteiro de boticário', tamanho: { largura: 2, altura: 0.5 }, redonda: false,
    arquivo: 'gaveteiroDeBoticario.png', casasDaImagem: { largura: 2, altura: 0.5 }, encosta: 'norte', onde: 'parede',
    grupo: 'lojaEMercado', epoca: 'ambas', glifo: 'estanteDePocoes', lote: 'loja-lote1', estudio: 'gaveteiroDeBoticario',
    palavras: ['boticário', 'gaveteiro', 'farmácia', 'gavetinhas', 'frascos'],
  },
  gondola: {
    rotulo: 'Gôndola de mercado', artigo: 'uma gôndola de mercado', tamanho: { largura: 2, altura: 1 }, redonda: false,
    arquivo: 'gondola.png', casasDaImagem: { largura: 2, altura: 1 }, encosta: null, onde: 'chao',
    grupo: 'lojaEMercado', epoca: 'moderno', glifo: 'prateleiraDeDeposito', lote: 'loja-lote1', estudio: 'gondola',
    palavras: ['gôndola', 'prateleira', 'mercado', 'supermercado', 'mercadoria'],
  },
  gondolaB: {
    rotulo: 'Gôndola de mercado (B)', artigo: 'uma gôndola de mercado (B)', tamanho: { largura: 2, altura: 1 }, redonda: false,
    arquivo: 'gondolaB.png', casasDaImagem: { largura: 2, altura: 1 }, encosta: null, onde: 'chao',
    grupo: 'lojaEMercado', epoca: 'moderno', glifo: 'prateleiraDeDeposito', lote: 'loja-lote1', estudio: 'gondolaB',
    palavras: ['gôndola', 'prateleira', 'mercado', 'supermercado', 'mercadoria'],
  },
  pontaDeGondola: {
    rotulo: 'Ponta de gôndola', artigo: 'uma ponta de gôndola', tamanho: { largura: 1, altura: 0.5 }, redonda: false,
    arquivo: 'pontaDeGondola.png', casasDaImagem: { largura: 1, altura: 0.5 }, encosta: 'norte', onde: 'parede',
    grupo: 'lojaEMercado', epoca: 'moderno', glifo: 'pilhaDeCaixas', lote: 'loja-lote1', estudio: 'pontaDeGondola',
    palavras: ['gôndola', 'oferta', 'latas', 'promoção'],
  },
  tabuaDeJanela: {
    rotulo: 'Tábua de janela', artigo: 'uma tábua de janela', tamanho: { largura: 2, altura: 0.4 }, redonda: false,
    arquivo: 'tabuaDeJanela.png', casasDaImagem: { largura: 2, altura: 0.4 }, encosta: 'norte', onde: 'parede',
    grupo: 'lojaEMercado', epoca: 'medieval', glifo: 'bancaDeFrutas', lote: 'loja-lote1', estudio: 'tabuaDeJanela',
    palavras: ['tábua de janela', 'balcão', 'peitoril', 'toldo', 'loja'],
  },
  vitrineRefrigerada: {
    rotulo: 'Vitrine refrigerada', artigo: 'uma vitrine refrigerada', tamanho: { largura: 2, altura: 0.8 }, redonda: false,
    arquivo: 'vitrineRefrigerada.png', casasDaImagem: { largura: 2, altura: 0.8 }, encosta: 'norte', onde: 'parede',
    grupo: 'lojaEMercado', epoca: 'moderno', glifo: 'geladeira', lote: 'loja-lote1', estudio: 'vitrineRefrigerada',
    palavras: ['vitrine', 'refrigerada', 'geladeira', 'frios'],
  },
  vitrineRefrigeradaB: {
    rotulo: 'Vitrine refrigerada (B)', artigo: 'uma vitrine refrigerada (B)', tamanho: { largura: 2, altura: 0.8 }, redonda: false,
    arquivo: 'vitrineRefrigeradaB.png', casasDaImagem: { largura: 2, altura: 0.8 }, encosta: 'norte', onde: 'parede',
    grupo: 'lojaEMercado', epoca: 'moderno', glifo: 'geladeira', lote: 'loja-lote1', estudio: 'vitrineRefrigeradaB',
    palavras: ['vitrine', 'refrigerada', 'geladeira', 'frios'],
  },
  almofarizDeChao: {
    rotulo: 'Almofariz de bronze', artigo: 'um almofariz de bronze', tamanho: { largura: 0.6, altura: 0.6 }, redonda: true,
    arquivo: 'almofarizDeChao.png', casasDaImagem: { largura: 0.6, altura: 0.6 }, encosta: null, onde: 'chao',
    grupo: 'lojaEMercado', epoca: 'ambas', glifo: 'caldeirao', lote: 'loja-lote2', estudio: 'almofarizDeChao',
    palavras: ['almofariz', 'pilão', 'bronze', 'boticário'],
  },
  balcaoDeSoda: {
    rotulo: 'Balcão de soda', artigo: 'um balcão de soda', tamanho: { largura: 3, altura: 0.8 }, redonda: false,
    arquivo: 'balcaoDeSoda.png', casasDaImagem: { largura: 3, altura: 0.8 }, encosta: null, onde: 'chao',
    grupo: 'lanchonete', epoca: 'moderno', glifo: 'balcaoDeTaverna', lote: 'loja-lote2', estudio: 'balcaoDeSoda',
    palavras: ['balcão', 'soda', 'lanchonete', 'sorvete', 'refrigerante'],
    uso: { papel: 'balcao', frente: ['sul'] },
  },
  banquetaDeSoda: {
    rotulo: 'Banqueta de lanchonete', artigo: 'uma banqueta de lanchonete', tamanho: { largura: 0.5, altura: 0.5 }, redonda: true,
    arquivo: 'banquetaDeSoda.png', casasDaImagem: { largura: 0.5, altura: 0.5 }, encosta: null, onde: 'chao',
    grupo: 'lanchonete', epoca: 'moderno', glifo: 'banqueta', lote: 'loja-lote2', estudio: 'banquetaDeSoda',
    palavras: ['banqueta', 'banquinho', 'banco', 'assento', 'lanchonete'],
    uso: { papel: 'assento', frente: ['norte', 'leste', 'sul', 'oeste'], lugares: 1 },
  },
  banquetaDeSodaMadeira: {
    rotulo: 'Banqueta de palhinha', artigo: 'uma banqueta de palhinha', tamanho: { largura: 0.5, altura: 0.5 }, redonda: true,
    arquivo: 'banquetaDeSodaMadeira.png', casasDaImagem: { largura: 0.5, altura: 0.5 }, encosta: null, onde: 'chao',
    grupo: 'lanchonete', epoca: 'ambas', glifo: 'banqueta', lote: 'loja-lote2', estudio: 'banquetaDeSodaMadeira',
    palavras: ['banqueta', 'banquinho', 'banco', 'palhinha', 'assento'],
    uso: { papel: 'assento', frente: ['norte', 'leste', 'sul', 'oeste'], lugares: 1 },
  },
  engradados: {
    rotulo: 'Engradados', artigo: 'uns engradados', tamanho: { largura: 1, altura: 0.7 }, redonda: false,
    arquivo: 'engradados.png', casasDaImagem: { largura: 1, altura: 0.7 }, encosta: null, onde: 'chao',
    grupo: 'lanchonete', epoca: 'moderno', glifo: 'pilhaDeCaixas', lote: 'loja-lote2', estudio: 'engradados',
    palavras: ['engradado', 'refrigerante', 'garrafas', 'caixote'],
  },
  escadaDeTrilho: {
    rotulo: 'Escada de trilho', artigo: 'uma escada de trilho', tamanho: { largura: 1, altura: 0.6 }, redonda: false,
    arquivo: 'escadaDeTrilho.png', casasDaImagem: { largura: 1, altura: 0.6 }, encosta: 'norte', onde: 'parede',
    grupo: 'lojaEMercado', epoca: 'ambas', glifo: 'escadaDeMao', lote: 'loja-lote2', estudio: 'escadaDeTrilho',
    palavras: ['escada', 'trilho', 'estante', 'biblioteca'],
  },
  escrivaninhaAlta: {
    rotulo: 'Escrivaninha do caixeiro', artigo: 'uma escrivaninha do caixeiro', tamanho: { largura: 1, altura: 0.6 }, redonda: false,
    arquivo: 'escrivaninhaAlta.png', casasDaImagem: { largura: 1, altura: 0.6 }, encosta: 'norte', onde: 'mesa',
    grupo: 'lojaEMercado', epoca: 'ambas', glifo: 'escrivaninha', lote: 'loja-lote2', estudio: 'escrivaninhaAlta',
    palavras: ['escrivaninha', 'livro-caixa', 'caixeiro', 'tinteiro'],
    uso: { papel: 'mesa', frente: ['sul'], lugares: 1 },
  },
  expositorGiratorio: {
    rotulo: 'Expositor de cartões', artigo: 'um expositor de cartões', tamanho: { largura: 0.6, altura: 0.6 }, redonda: true,
    arquivo: 'expositorGiratorio.png', casasDaImagem: { largura: 0.6, altura: 0.6 }, encosta: null, onde: 'chao',
    grupo: 'lojaEMercado', epoca: 'moderno', glifo: 'globoTerrestre', lote: 'loja-lote2', estudio: 'expositorGiratorio',
    palavras: ['expositor', 'cartões', 'postais', 'giratório'],
  },
  fatiador: {
    rotulo: 'Fatiador de frios', artigo: 'um fatiador de frios', tamanho: { largura: 0.5, altura: 0.5 }, redonda: false,
    arquivo: 'fatiador.png', casasDaImagem: { largura: 0.5, altura: 0.5 }, encosta: null, onde: 'chao',
    grupo: 'lanchonete', epoca: 'moderno', glifo: 'mesaDeCorte', lote: 'loja-lote2', estudio: 'fatiador',
    palavras: ['fatiador', 'frios', 'salame', 'presunto'],
  },
  geladeiraDePortaDeVidro: {
    rotulo: 'Geladeira de porta de vidro', artigo: 'uma geladeira de porta de vidro', tamanho: { largura: 0.8, altura: 0.7 }, redonda: false,
    arquivo: 'geladeiraDePortaDeVidro.png', casasDaImagem: { largura: 0.8, altura: 0.7 }, encosta: 'norte', onde: 'parede',
    grupo: 'lojaEMercado', epoca: 'moderno', glifo: 'geladeira', lote: 'loja-lote2', estudio: 'geladeiraDePortaDeVidro',
    palavras: ['geladeira', 'refrigerador', 'bebidas', 'refrigerante', 'cerveja', 'garrafas'],
  },
  pontaDeBalcaoVitrineLeste: {
    rotulo: 'Ponta do balcão-vitrine (leste)', artigo: 'uma ponta do balcão-vitrine (leste)', tamanho: { largura: 0.25, altura: 0.6 }, redonda: false,
    arquivo: 'pontaDeBalcaoVitrineLeste.png', casasDaImagem: { largura: 0.25, altura: 0.6 }, encosta: null, onde: 'chao',
    grupo: 'lojaEMercado', epoca: 'moderno', glifo: 'balcao', lote: 'loja-lote2', estudio: 'pontaDeBalcaoVitrineLeste',
    palavras: ['balcão', 'vitrine', 'ponta'],
  },
  pontaDeBalcaoVitrineOeste: {
    rotulo: 'Ponta do balcão-vitrine (oeste)', artigo: 'uma ponta do balcão-vitrine (oeste)', tamanho: { largura: 0.25, altura: 0.6 }, redonda: false,
    arquivo: 'pontaDeBalcaoVitrineOeste.png', casasDaImagem: { largura: 0.25, altura: 0.6 }, encosta: null, onde: 'chao',
    grupo: 'lojaEMercado', epoca: 'moderno', glifo: 'balcao', lote: 'loja-lote2', estudio: 'pontaDeBalcaoVitrineOeste',
    palavras: ['balcão', 'vitrine', 'ponta'],
  },
  pontaDeVitrineRefrigeradaLeste: {
    rotulo: 'Ponta da vitrine refrigerada (leste)', artigo: 'uma ponta da vitrine refrigerada (leste)', tamanho: { largura: 0.2, altura: 0.8 }, redonda: false,
    arquivo: 'pontaDeVitrineRefrigeradaLeste.png', casasDaImagem: { largura: 0.2, altura: 0.8 }, encosta: 'norte', onde: 'parede',
    grupo: 'lojaEMercado', epoca: 'moderno', glifo: 'geladeira', lote: 'loja-lote2', estudio: 'pontaDeVitrineRefrigeradaLeste',
    palavras: ['vitrine', 'refrigerada', 'ponta'],
  },
  pontaDeVitrineRefrigeradaOeste: {
    rotulo: 'Ponta da vitrine refrigerada (oeste)', artigo: 'uma ponta da vitrine refrigerada (oeste)', tamanho: { largura: 0.2, altura: 0.8 }, redonda: false,
    arquivo: 'pontaDeVitrineRefrigeradaOeste.png', casasDaImagem: { largura: 0.2, altura: 0.8 }, encosta: 'norte', onde: 'parede',
    grupo: 'lojaEMercado', epoca: 'moderno', glifo: 'geladeira', lote: 'loja-lote2', estudio: 'pontaDeVitrineRefrigeradaOeste',
    palavras: ['vitrine', 'refrigerada', 'ponta'],
  },
  varaDePendurar: {
    rotulo: 'Vara de pendurar', artigo: 'uma vara de pendurar', tamanho: { largura: 2, altura: 0.4 }, redonda: false,
    arquivo: 'varaDePendurar.png', casasDaImagem: { largura: 2, altura: 0.4 }, encosta: null, onde: 'chao',
    grupo: 'lojaEMercado', epoca: 'ambas', glifo: 'ganchoComCarne', lote: 'loja-lote2', estudio: 'varaDePendurar',
    palavras: ['vara', 'presunto', 'cebola', 'ervas', 'linguiça', 'pendurado'],
  },
}

/** Um valor por móvel da loja, com a chave exata de cada um (sem cast). */
export function porMovelDaLoja<T>(valor: (m: DadosDoMovelDeImagem) => T): Readonly<Record<IdDaLoja, T>> {
  const m = MOVEIS_DA_LOJA
  return {
    armarioVitrine: valor(m.armarioVitrine),
    balancaDeMostrador: valor(m.balancaDeMostrador),
    balcaoVitrine: valor(m.balcaoVitrine),
    balcaoVitrineB: valor(m.balcaoVitrineB),
    gaveteiroDeBoticario: valor(m.gaveteiroDeBoticario),
    gondola: valor(m.gondola),
    gondolaB: valor(m.gondolaB),
    pontaDeGondola: valor(m.pontaDeGondola),
    tabuaDeJanela: valor(m.tabuaDeJanela),
    vitrineRefrigerada: valor(m.vitrineRefrigerada),
    vitrineRefrigeradaB: valor(m.vitrineRefrigeradaB),
    almofarizDeChao: valor(m.almofarizDeChao),
    balcaoDeSoda: valor(m.balcaoDeSoda),
    banquetaDeSoda: valor(m.banquetaDeSoda),
    banquetaDeSodaMadeira: valor(m.banquetaDeSodaMadeira),
    engradados: valor(m.engradados),
    escadaDeTrilho: valor(m.escadaDeTrilho),
    escrivaninhaAlta: valor(m.escrivaninhaAlta),
    expositorGiratorio: valor(m.expositorGiratorio),
    fatiador: valor(m.fatiador),
    geladeiraDePortaDeVidro: valor(m.geladeiraDePortaDeVidro),
    pontaDeBalcaoVitrineLeste: valor(m.pontaDeBalcaoVitrineLeste),
    pontaDeBalcaoVitrineOeste: valor(m.pontaDeBalcaoVitrineOeste),
    pontaDeVitrineRefrigeradaLeste: valor(m.pontaDeVitrineRefrigeradaLeste),
    pontaDeVitrineRefrigeradaOeste: valor(m.pontaDeVitrineRefrigeradaOeste),
    varaDePendurar: valor(m.varaDePendurar),
  }
}
