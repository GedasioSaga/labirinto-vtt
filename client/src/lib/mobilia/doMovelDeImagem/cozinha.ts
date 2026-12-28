/*
 * GERADO por `scripts/importar-moveis-de-imagem.cjs`: não edite à mão (mude a curadoria,
 * `scripts/importar-moveis-de-imagem.curadoria.cjs`, e rode o script). Os móveis de imagem da cozinha (o estúdio em `~/jogos/texturas-labirinto/exportado/cozinha-lote1` e `-lote2`): a pegada, a imagem e o lado que encosta vêm do `.json` do estúdio; o nome, o grupo, a época, as palavras e o uso, da curadoria.
 */
import type { DadosDoMovelDeImagem } from './forma'
import type { IdDaCozinha } from './ids'

export const MOVEIS_DA_COZINHA: Readonly<Record<IdDaCozinha, DadosDoMovelDeImagem>> = {
  bancadaDeCanto: {
    rotulo: 'Bancada de canto', artigo: 'uma bancada de canto', tamanho: { largura: 0.6, altura: 0.6 }, redonda: false,
    arquivo: 'bancadaDeCanto.png', casasDaImagem: { largura: 0.6, altura: 0.6 }, encosta: 'norte', onde: 'parede',
    grupo: 'cozinha', epoca: 'ambas', glifo: 'balcao', lote: 'cozinha-lote1', estudio: 'bancadaDeCanto',
    palavras: ['bancada', 'canto', 'tampo', 'balcão de cozinha'],
  },
  bancadaModular: {
    rotulo: 'Bancada de cozinha', artigo: 'uma bancada de cozinha', tamanho: { largura: 1, altura: 0.6 }, redonda: false,
    arquivo: 'bancadaModular.png', casasDaImagem: { largura: 1, altura: 0.6 }, encosta: 'norte', onde: 'parede',
    grupo: 'cozinha', epoca: 'ambas', glifo: 'balcao', lote: 'cozinha-lote1', estudio: 'bancadaModular',
    palavras: ['bancada', 'tábua', 'faca', 'tampo', 'balcão de cozinha'],
  },
  bancadaModularB: {
    rotulo: 'Bancada de cozinha (B)', artigo: 'uma bancada de cozinha (B)', tamanho: { largura: 1, altura: 0.6 }, redonda: false,
    arquivo: 'bancadaModularB.png', casasDaImagem: { largura: 1, altura: 0.6 }, encosta: 'norte', onde: 'parede',
    grupo: 'cozinha', epoca: 'ambas', glifo: 'balcao', lote: 'cozinha-lote1', estudio: 'bancadaModularB',
    palavras: ['bancada', 'ovos', 'pano de prato', 'tampo'],
  },
  caixaDeLenha: {
    rotulo: 'Caixa de lenha', artigo: 'uma caixa de lenha', tamanho: { largura: 0.7, altura: 0.5 }, redonda: false,
    arquivo: 'caixaDeLenha.png', casasDaImagem: { largura: 0.7, altura: 0.5 }, encosta: null, onde: 'chao',
    grupo: 'cozinha', epoca: 'ambas', glifo: 'troncos', lote: 'cozinha-lote1', estudio: 'caixaDeLenha',
    palavras: ['lenha', 'achas', 'caixa de lenha', 'cavacos'],
  },
  fogaoAGas: {
    rotulo: 'Fogão a gás', artigo: 'um fogão a gás', tamanho: { largura: 0.8, altura: 0.7 }, redonda: false,
    arquivo: 'fogaoAGas.png', casasDaImagem: { largura: 0.8, altura: 0.7 }, encosta: 'norte', onde: 'parede',
    grupo: 'cozinha', epoca: 'moderno', glifo: 'fogao', lote: 'cozinha-lote1', estudio: 'fogaoAGas',
    palavras: ['fogão', 'gás', 'panela', 'bocas'],
  },
  fogaoALenhaDeFerro: {
    rotulo: 'Fogão a lenha de ferro', artigo: 'um fogão a lenha de ferro', tamanho: { largura: 1, altura: 0.7 }, redonda: false,
    arquivo: 'fogaoALenhaDeFerro.png', casasDaImagem: { largura: 1, altura: 0.7 }, encosta: 'norte', onde: 'parede',
    grupo: 'cozinha', epoca: 'moderno', glifo: 'fogao', lote: 'cozinha-lote1', estudio: 'fogaoALenhaDeFerro',
    palavras: ['fogão', 'fogão a lenha', 'forno', 'ferro fundido'],
  },
  ilhaDeCozinha: {
    rotulo: 'Ilha de cozinha', artigo: 'uma ilha de cozinha', tamanho: { largura: 2, altura: 1 }, redonda: false,
    arquivo: 'ilhaDeCozinha.png', casasDaImagem: { largura: 2, altura: 1 }, encosta: null, onde: 'mesa',
    grupo: 'cozinha', epoca: 'moderno', glifo: 'balcao', lote: 'cozinha-lote1', estudio: 'ilhaDeCozinha',
    palavras: ['ilha', 'bancada', 'banqueta', 'granito'],
    uso: { papel: 'mesa', frente: ['sul'], lugares: 2 },
  },
  prateleiraDePratos: {
    rotulo: 'Prateleira de pratos', artigo: 'uma prateleira de pratos', tamanho: { largura: 2, altura: 0.3 }, redonda: false,
    arquivo: 'prateleiraDePratos.png', casasDaImagem: { largura: 2, altura: 0.3 }, encosta: 'norte', onde: 'parede',
    grupo: 'cozinha', epoca: 'medieval', glifo: 'prateleiraDePotes', lote: 'cozinha-lote1', estudio: 'prateleiraDePratos',
    palavras: ['prateleira', 'pratos', 'louça', 'canecas', 'estanho'],
  },
  aroDeCaca: {
    rotulo: 'Aro de caça do teto', artigo: 'um aro de caça do teto', tamanho: { largura: 1, altura: 1 }, redonda: true,
    arquivo: 'aroDeCaca.png', casasDaImagem: { largura: 1, altura: 1 }, encosta: null, onde: 'chao',
    grupo: 'cozinha', epoca: 'medieval', glifo: 'ganchoComCarne', lote: 'cozinha-lote2', estudio: 'aroDeCaca',
    palavras: ['caça', 'faisão', 'presunto', 'pendurado', 'teto', 'alho'],
  },
  barraDePanelas: {
    rotulo: 'Barra de panelas', artigo: 'uma barra de panelas', tamanho: { largura: 1.5, altura: 0.3 }, redonda: false,
    arquivo: 'barraDePanelas.png', casasDaImagem: { largura: 1.5, altura: 0.3 }, encosta: 'norte', onde: 'parede',
    grupo: 'cozinha', epoca: 'ambas', glifo: 'prateleiraDePotes', lote: 'cozinha-lote2', estudio: 'barraDePanelas',
    palavras: ['panela', 'panelas de cobre', 'frigideira', 'concha', 'ganchos'],
  },
  cadeiraDeBebe: {
    rotulo: 'Cadeira alta de bebê', artigo: 'uma cadeira alta de bebê', tamanho: { largura: 0.5, altura: 0.6 }, redonda: false,
    arquivo: 'cadeiraDeBebe.png', casasDaImagem: { largura: 0.5, altura: 0.6 }, encosta: null, onde: 'chao',
    grupo: 'mesasEAssentos', epoca: 'ambas', glifo: 'cadeira', lote: 'cozinha-lote2', estudio: 'cadeiraDeBebe',
    palavras: ['cadeira de bebê', 'cadeirão', 'bebê', 'papinha'],
  },
  cepoDeCortar: {
    rotulo: 'Cepo de cortar', artigo: 'um cepo de cortar', tamanho: { largura: 0.6, altura: 0.6 }, redonda: true,
    arquivo: 'cepoDeCortar.png', casasDaImagem: { largura: 0.6, altura: 0.6 }, encosta: null, onde: 'chao',
    grupo: 'cozinha', epoca: 'ambas', glifo: 'tocoComMachado', lote: 'cozinha-lote2', estudio: 'cepoDeCortar',
    palavras: ['cepo', 'cutelo', 'tronco', 'açougue', 'cortar carne'],
  },
  espetoDaLareira: {
    rotulo: 'Espeto da lareira', artigo: 'um espeto da lareira', tamanho: { largura: 1.6, altura: 0.5 }, redonda: false,
    arquivo: 'espetoDaLareira.png', casasDaImagem: { largura: 1.6, altura: 0.5 }, encosta: 'norte', onde: 'parede',
    grupo: 'cozinha', epoca: 'medieval', glifo: 'churrasqueira', lote: 'cozinha-lote2', estudio: 'espetoDaLareira',
    palavras: ['espeto', 'assado', 'grelha', 'lareira', 'pernil'],
  },
  fogaoVitoriano: {
    rotulo: 'Fogão vitoriano', artigo: 'um fogão vitoriano', tamanho: { largura: 1.6, altura: 0.7 }, redonda: false,
    arquivo: 'fogaoVitoriano.png', casasDaImagem: { largura: 1.6, altura: 0.7 }, encosta: 'norte', onde: 'parede',
    grupo: 'cozinha', epoca: 'moderno', glifo: 'fogao', lote: 'cozinha-lote2', estudio: 'fogaoVitoriano',
    palavras: ['fogão', 'fogão de ferro', 'forno', 'vitoriano'],
  },
  fornoDePaoDeParede: {
    rotulo: 'Forno de pão de parede', artigo: 'um forno de pão de parede', tamanho: { largura: 1.5, altura: 1.2 }, redonda: false,
    arquivo: 'fornoDePaoDeParede.png', casasDaImagem: { largura: 1.5, altura: 1.2 }, encosta: 'norte', onde: 'parede',
    grupo: 'cozinha', epoca: 'medieval', glifo: 'fornoDePao', lote: 'cozinha-lote2', estudio: 'fornoDePaoDeParede',
    palavras: ['forno', 'pão', 'padeiro', 'forno de barro'],
  },
  trempeComPanela: {
    rotulo: 'Trempe com panela', artigo: 'uma trempe com panela', tamanho: { largura: 0.6, altura: 0.6 }, redonda: false,
    arquivo: 'trempeComPanela.png', casasDaImagem: { largura: 0.6, altura: 0.6 }, encosta: null, onde: 'chao',
    grupo: 'cozinha', epoca: 'medieval', glifo: 'caldeirao', lote: 'cozinha-lote2', estudio: 'trempeComPanela',
    palavras: ['trempe', 'panela', 'caçarola', 'fogo de chão', 'brasa'],
  },
}

/** Um valor por móvel da cozinha, com a chave exata de cada um (sem cast). */
export function porMovelDaCozinha<T>(valor: (m: DadosDoMovelDeImagem) => T): Readonly<Record<IdDaCozinha, T>> {
  const m = MOVEIS_DA_COZINHA
  return {
    bancadaDeCanto: valor(m.bancadaDeCanto),
    bancadaModular: valor(m.bancadaModular),
    bancadaModularB: valor(m.bancadaModularB),
    caixaDeLenha: valor(m.caixaDeLenha),
    fogaoAGas: valor(m.fogaoAGas),
    fogaoALenhaDeFerro: valor(m.fogaoALenhaDeFerro),
    ilhaDeCozinha: valor(m.ilhaDeCozinha),
    prateleiraDePratos: valor(m.prateleiraDePratos),
    aroDeCaca: valor(m.aroDeCaca),
    barraDePanelas: valor(m.barraDePanelas),
    cadeiraDeBebe: valor(m.cadeiraDeBebe),
    cepoDeCortar: valor(m.cepoDeCortar),
    espetoDaLareira: valor(m.espetoDaLareira),
    fogaoVitoriano: valor(m.fogaoVitoriano),
    fornoDePaoDeParede: valor(m.fornoDePaoDeParede),
    trempeComPanela: valor(m.trempeComPanela),
  }
}
