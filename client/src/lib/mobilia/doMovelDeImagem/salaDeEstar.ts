/*
 * GERADO por `scripts/importar-moveis-de-imagem.cjs`: não edite à mão (mude a curadoria,
 * `scripts/importar-moveis-de-imagem.curadoria.cjs`, e rode o script). Os móveis de imagem da sala de estar (o estúdio em `~/jogos/texturas-labirinto/exportado/sala-de-estar-lote1` e `-lote2`): a pegada, a imagem e o lado que encosta vêm do `.json` do estúdio; o nome, o grupo, a época, as palavras e o uso, da curadoria.
 */
import type { DadosDoMovelDeImagem } from './forma'
import type { IdDaSalaDeEstar } from './ids'

export const MOVEIS_DA_SALA_DE_ESTAR: Readonly<Record<IdDaSalaDeEstar, DadosDoMovelDeImagem>> = {
  aparadorDeBaixela: {
    rotulo: 'Aparador de baixela', artigo: 'um aparador de baixela', tamanho: { largura: 2, altura: 0.6 }, redonda: false,
    arquivo: 'aparadorDeBaixela.png', casasDaImagem: { largura: 2, altura: 0.6 }, encosta: 'norte', onde: 'parede',
    grupo: 'sala', epoca: 'medieval', glifo: 'aparador', lote: 'sala-de-estar-lote1', estudio: 'aparadorDeBaixela',
    palavras: ['aparador', 'baixela', 'prataria', 'louça', 'credência'],
  },
  cadeiraDeBalanco: {
    rotulo: 'Cadeira de balanço', artigo: 'uma cadeira de balanço', tamanho: { largura: 0.6, altura: 0.9 }, redonda: false,
    arquivo: 'cadeiraDeBalanco.png', casasDaImagem: { largura: 0.6, altura: 0.9 }, encosta: null, onde: 'chao',
    grupo: 'sala', epoca: 'ambas', glifo: 'cadeira', lote: 'sala-de-estar-lote1', estudio: 'cadeiraDeBalanco',
    palavras: ['cadeira', 'balanço', 'cadeira de balanço', 'assento'],
    uso: { papel: 'assento', frente: ['sul'], lugares: 1 },
  },
  mesaComTapete: {
    rotulo: 'Mesa com tapete turco', artigo: 'uma mesa com tapete turco', tamanho: { largura: 1.25, altura: 1 }, redonda: false,
    arquivo: 'mesaComTapete.png', casasDaImagem: { largura: 1.25, altura: 1 }, encosta: null, onde: 'mesa',
    grupo: 'sala', epoca: 'medieval', glifo: 'mesa', lote: 'sala-de-estar-lote1', estudio: 'mesaComTapete',
    palavras: ['mesa', 'tapete', 'toalha', 'solar'],
    uso: { papel: 'mesa', frente: ['norte', 'leste', 'sul', 'oeste'] },
  },
  mesaDeCentro: {
    rotulo: 'Mesa de centro', artigo: 'uma mesa de centro', tamanho: { largura: 1.25, altura: 0.6 }, redonda: false,
    arquivo: 'mesaDeCentro.png', casasDaImagem: { largura: 1.25, altura: 0.6 }, encosta: null, onde: 'mesa',
    grupo: 'sala', epoca: 'moderno', glifo: 'mesaQuadrada', lote: 'sala-de-estar-lote1', estudio: 'mesaDeCentro',
    palavras: ['mesa', 'mesa de centro', 'mesinha', 'sala'],
    uso: { papel: 'mesa', frente: ['norte', 'sul'] },
  },
  mesinhaComAbajur: {
    rotulo: 'Mesinha com abajur', artigo: 'uma mesinha com abajur', tamanho: { largura: 0.6, altura: 0.6 }, redonda: false,
    arquivo: 'mesinhaComAbajur.png', casasDaImagem: { largura: 0.6, altura: 0.6 }, encosta: null, onde: 'chao',
    grupo: 'sala', epoca: 'moderno', glifo: 'criadoMudo', lote: 'sala-de-estar-lote1', estudio: 'mesinhaComAbajur',
    palavras: ['mesinha', 'abajur', 'luminária', 'mesa de canto', 'lâmpada'],
  },
  paraFogo: {
    rotulo: 'Para-fogo', artigo: 'um para-fogo', tamanho: { largura: 1, altura: 0.3 }, redonda: false,
    arquivo: 'paraFogo.png', casasDaImagem: { largura: 1, altura: 0.3 }, encosta: 'norte', onde: 'parede',
    grupo: 'sala', epoca: 'ambas', glifo: 'biombo', lote: 'sala-de-estar-lote1', estudio: 'paraFogo',
    palavras: ['para-fogo', 'lareira', 'tela', 'grade da lareira'],
  },
  tvComRack: {
    rotulo: 'TV com rack', artigo: 'uma TV com rack', tamanho: { largura: 1.5, altura: 0.5 }, redonda: false,
    arquivo: 'tvComRack.png', casasDaImagem: { largura: 1.5, altura: 0.5 }, encosta: 'norte', onde: 'parede',
    grupo: 'sala', epoca: 'moderno', glifo: 'aparador', lote: 'sala-de-estar-lote1', estudio: 'tvComRack',
    palavras: ['tv', 'televisão', 'televisor', 'rack'],
  },
  abajurDePe: {
    rotulo: 'Abajur de pé', artigo: 'um abajur de pé', tamanho: { largura: 0.5, altura: 0.5 }, redonda: true,
    arquivo: 'abajurDePe.png', casasDaImagem: { largura: 0.5, altura: 0.5 }, encosta: null, onde: 'chao',
    grupo: 'enfeites', epoca: 'moderno', glifo: 'candelabroDeChao', lote: 'sala-de-estar-lote2', estudio: 'abajurDePe',
    palavras: ['abajur', 'luminária', 'lâmpada', 'luz', 'luminária de chão'],
  },
  dosselDoSenhor: {
    rotulo: 'Dossel do senhor', artigo: 'um dossel do senhor', tamanho: { largura: 2, altura: 0.8 }, redonda: false,
    arquivo: 'dosselDoSenhor.png', casasDaImagem: { largura: 2, altura: 0.8 }, encosta: 'norte', onde: 'parede',
    grupo: 'sala', epoca: 'medieval', glifo: 'tronoReal', lote: 'sala-de-estar-lote2', estudio: 'dosselDoSenhor',
    palavras: ['dossel', 'cadeira de honra', 'trono', 'estrado', 'senhor'],
    uso: { papel: 'assento', frente: ['sul'], lugares: 1 },
  },
  espelhoDeParede: {
    rotulo: 'Espelho de parede', artigo: 'um espelho de parede', tamanho: { largura: 0.8, altura: 0.15 }, redonda: false,
    arquivo: 'espelhoDeParede.png', casasDaImagem: { largura: 0.8, altura: 0.15 }, encosta: 'norte', onde: 'parede',
    grupo: 'enfeites', epoca: 'ambas', glifo: 'pintura', lote: 'sala-de-estar-lote2', estudio: 'espelhoDeParede',
    palavras: ['espelho', 'moldura', 'parede'],
  },
  pianoDeCauda: {
    rotulo: 'Piano de cauda', artigo: 'um piano de cauda', tamanho: { largura: 2, altura: 1.5 }, redonda: false,
    arquivo: 'pianoDeCauda.png', casasDaImagem: { largura: 2, altura: 1.5 }, encosta: null, onde: 'chao',
    grupo: 'sala', epoca: 'moderno', glifo: 'piano', lote: 'sala-de-estar-lote2', estudio: 'pianoDeCauda',
    palavras: ['piano', 'piano de cauda', 'música', 'instrumento'],
  },
  radioComRetratos: {
    rotulo: 'Rádio com porta-retratos', artigo: 'um rádio com porta-retratos', tamanho: { largura: 0.5, altura: 0.4 }, redonda: false,
    arquivo: 'radioComRetratos.png', casasDaImagem: { largura: 0.5, altura: 0.4 }, encosta: null, onde: 'chao',
    grupo: 'enfeites', epoca: 'moderno', glifo: 'maquinaDeEscrever', lote: 'sala-de-estar-lote2', estudio: 'radioComRetratos',
    palavras: ['rádio', 'porta-retrato', 'retrato', 'foto'],
  },
  sofaDeCanto: {
    rotulo: 'Sofá de canto', artigo: 'um sofá de canto', tamanho: { largura: 1, altura: 1 }, redonda: false,
    arquivo: 'sofaDeCanto.png', casasDaImagem: { largura: 1, altura: 1 }, encosta: 'norte', onde: 'parede',
    grupo: 'sala', epoca: 'moderno', glifo: 'sofa', lote: 'sala-de-estar-lote2', estudio: 'sofaDeCanto',
    palavras: ['sofá', 'sofá de canto', 'estofado', 'assento'],
    uso: { papel: 'assento', frente: ['sul', 'leste'], lugares: 1 },
  },
}

/** Um valor por móvel da sala de estar, com a chave exata de cada um (sem cast). */
export function porMovelDaSalaDeEstar<T>(valor: (m: DadosDoMovelDeImagem) => T): Readonly<Record<IdDaSalaDeEstar, T>> {
  const m = MOVEIS_DA_SALA_DE_ESTAR
  return {
    aparadorDeBaixela: valor(m.aparadorDeBaixela),
    cadeiraDeBalanco: valor(m.cadeiraDeBalanco),
    mesaComTapete: valor(m.mesaComTapete),
    mesaDeCentro: valor(m.mesaDeCentro),
    mesinhaComAbajur: valor(m.mesinhaComAbajur),
    paraFogo: valor(m.paraFogo),
    tvComRack: valor(m.tvComRack),
    abajurDePe: valor(m.abajurDePe),
    dosselDoSenhor: valor(m.dosselDoSenhor),
    espelhoDeParede: valor(m.espelhoDeParede),
    pianoDeCauda: valor(m.pianoDeCauda),
    radioComRetratos: valor(m.radioComRetratos),
    sofaDeCanto: valor(m.sofaDeCanto),
  }
}
