/**
 * A RUA DE HOJE (28/12/2026, lote M3 da Cidade viva): as fichas das dez peças da calçada e do asfalto, no molde das de
 * `delegacia.ts`. Medidas e fontes em `docs/planos/cidade-viva/lote-M3/LISTA.md`.
 *
 * DECISÕES DO CLAUDE (28/12/2026): só a banca, o quiosque e o contêiner barram a passagem de fábrica, porque são do tamanho de um
 * carro ou de uma casinha; por entre fradinhos, arcos e postes se passa. O nome que o mestre escreve na placa mora em
 * `Prop.luminoso.texto`, como o do letreiro de néon (`../letreiros.ts`).
 */
import type { IdDaRuaModerna } from './ids'
import type { MovelDaArteNova } from './moveis'
import { anel, linha } from './riscos'

const DA_RUA = { redonda: false, grupo: 'ruaECalcada', epoca: 'moderno' } as const

export const FICHAS_DA_RUA_MODERNA: Readonly<Record<IdDaRuaModerna, MovelDaArteNova>> = {
  bancaDeJornal: {
    ...DA_RUA,
    rotulo: 'Banca de jornal',
    artigo: 'uma banca de jornal',
    tamanho: { largura: 3, altura: 2 },
    alturaDaSombra: 1.2,
    barra: true,
    palavras: ['banca', 'jornal', 'revista', 'jornaleiro', 'notícia', 'calçada', 'rua', 'cidade'],
    versoes: [{ id: 'aberta', nome: 'Aberta' }, { id: 'fechada', nome: 'Fechada' }],
    riscos: [linha(-0.78, -0.96, 0.78, -0.96, 0.78, 0.24, -0.78, 0.24, -0.78, -0.96), linha(-0.74, 0.24, -0.74, 0.96, 0.74, 0.96, 0.74, 0.24), linha(-0.74, 0.56, 0.74, 0.56), linha(-0.78, -0.6, -0.97, -0.6, -0.97, 0.5, -0.78, 0.5), linha(0.78, -0.6, 0.97, -0.6, 0.97, 0.5, 0.78, 0.5), linha(-0.37, 0.56, -0.37, 0.96), linha(0, 0.56, 0, 0.96), linha(0.37, 0.56, 0.37, 0.96)],
  },
  conteinerDeLixo: {
    ...DA_RUA,
    rotulo: 'Contêiner de lixo',
    artigo: 'um contêiner de lixo',
    tamanho: { largura: 1.4, altura: 1.1 },
    alturaDaSombra: 0.7,
    barra: true,
    palavras: ['contêiner', 'lixo', 'lixeira', 'caçamba', 'beco', 'saco de lixo', 'esconderijo', 'rua', 'cidade'],
    versoes: [{ id: 'fechado', nome: 'Fechado' }, { id: 'cheio', nome: 'Cheio' }, { id: 'tombado', nome: 'Tombado', tamanho: { largura: 1.8, altura: 1.4 } }, { id: 'fileira', nome: 'Fileira de três', tamanho: { largura: 4.4, altura: 1.1 } }],
    riscos: [linha(-0.92, -0.9, 0.92, -0.9, 0.92, 0.9, -0.92, 0.9, -0.92, -0.9), linha(0, -0.9, 0, 0.9), linha(-0.6, -0.6, -0.6, 0.6), linha(-0.32, -0.6, -0.32, 0.6), linha(0.32, -0.6, 0.32, 0.6), linha(0.6, -0.6, 0.6, 0.6)],
  },
  posteDeRede: {
    ...DA_RUA,
    rotulo: 'Poste de rede elétrica',
    artigo: 'um poste de rede elétrica',
    tamanho: { largura: 1, altura: 1 },
    alturaDaSombra: 1.4,
    palavras: ['poste', 'rede elétrica', 'luz', 'fio', 'energia', 'eletricidade', 'transformador', 'apagão', 'rua', 'cidade'],
    versoes: [{ id: 'simples', nome: 'Simples' }, { id: 'comTransformador', nome: 'Com transformador' }, { id: 'quebrado', nome: 'Travessa partida' }],
    riscos: [linha(-0.86, -0.36, 0.86, -0.36, 0.86, -0.16, -0.86, -0.16, -0.86, -0.36), linha(-0.14, -0.16, -0.16, 0.5), linha(0.14, -0.16, 0.16, 0.5), anel(0, 0.52, 0.32, 0.3), anel(-0.7, -0.26, 0.1, 0.1), anel(-0.4, -0.26, 0.1, 0.1), anel(0.4, -0.26, 0.1, 0.1), anel(0.7, -0.26, 0.1, 0.1)],
  },
  faixaDePedestre: {
    ...DA_RUA,
    rotulo: 'Faixa de pedestre',
    artigo: 'uma faixa de pedestre',
    tamanho: { largura: 4.5, altura: 2 },
    alturaDaSombra: 0,
    mora: 'chao',
    palavras: ['faixa', 'pedestre', 'zebra', 'travessia', 'atravessar', 'asfalto', 'trânsito', 'rua', 'cidade'],
    versoes: [{ id: 'nova', nome: 'Pintura nova' }, { id: 'gasta', nome: 'Gasta' }, { id: 'comRetencao', nome: 'Com linha de parada', tamanho: { largura: 4.5, altura: 2.7 } }],
    riscos: [linha(-0.98, -0.96, -0.78, -0.96, -0.78, 0.96, -0.98, 0.96, -0.98, -0.96), linha(-0.54, -0.96, -0.34, -0.96, -0.34, 0.96, -0.54, 0.96, -0.54, -0.96), linha(-0.1, -0.96, 0.1, -0.96, 0.1, 0.96, -0.1, 0.96, -0.1, -0.96), linha(0.34, -0.96, 0.54, -0.96, 0.54, 0.96, 0.34, 0.96, 0.34, -0.96), linha(0.78, -0.96, 0.98, -0.96, 0.98, 0.96, 0.78, 0.96, 0.78, -0.96)],
  },
  parquimetro: {
    ...DA_RUA,
    rotulo: 'Parquímetro',
    artigo: 'um parquímetro',
    tamanho: { largura: 0.5, altura: 0.5 },
    alturaDaSombra: 0.7,
    palavras: ['parquímetro', 'estacionamento', 'moeda', 'vaga', 'carro', 'multa', 'rua', 'cidade'],
    versoes: [{ id: 'classico', nome: 'De moeda' }, { id: 'digital', nome: 'Digital' }, { id: 'quebrado', nome: 'Arrombado' }],
    riscos: [anel(0, -0.1, 0.72, 0.54), anel(0, -0.1, 0.5, 0.36), linha(0, 0.06, 0.3, -0.24), anel(0, 0.78, 0.2, 0.16)],
  },
  caixaDeCorreio: {
    ...DA_RUA,
    rotulo: 'Caixa de correio',
    artigo: 'uma caixa de correio',
    tamanho: { largura: 0.6, altura: 0.6 },
    alturaDaSombra: 0.7,
    palavras: ['caixa', 'correio', 'carta', 'cartas', 'postal', 'carteiro', 'bilhete', 'pista', 'rua', 'cidade'],
    versoes: [{ id: 'deRua', nome: 'De rua' }, { id: 'abarrotada', nome: 'Abarrotada' }, { id: 'arrombada', nome: 'Arrombada' }],
    riscos: [linha(-0.76, -0.8, 0.76, -0.8, 0.76, 0.76, -0.76, 0.76, -0.76, -0.8), linha(-0.44, -0.5, 0.44, -0.5, 0.44, 0.12, -0.44, 0.12, -0.44, -0.5), linha(-0.44, -0.5, 0, -0.14, 0.44, -0.5), linha(-0.5, 0.46, 0.5, 0.46)],
  },
  fradinho: {
    ...DA_RUA,
    rotulo: 'Fradinho',
    artigo: 'um fradinho',
    tamanho: { largura: 0.4, altura: 0.4 },
    alturaDaSombra: 0.5,
    palavras: ['fradinho', 'balizador', 'poste baixo', 'pilarete', 'calçada', 'estacionar', 'obstáculo', 'rua', 'cidade'],
    versoes: [{ id: 'ferro', nome: 'De ferro' }, { id: 'concreto', nome: 'De concreto' }, { id: 'amassado', nome: 'Amassado' }, { id: 'fileira', nome: 'Fileira de quatro', tamanho: { largura: 3, altura: 0.4 } }],
    riscos: [anel(0, 0, 0.8, 0.8), anel(0, 0, 0.56, 0.56), anel(0, 0, 0.22, 0.22)],
  },
  bicicletario: {
    ...DA_RUA,
    rotulo: 'Bicicletário',
    artigo: 'um bicicletário',
    tamanho: { largura: 2, altura: 0.6 },
    alturaDaSombra: 0.4,
    palavras: ['bicicletário', 'bicicleta', 'paraciclo', 'suporte', 'roda', 'corrente', 'cadeado', 'escola', 'rua', 'cidade'],
    versoes: [{ id: 'vazio', nome: 'Vazio' }, { id: 'comBicicletas', nome: 'Com bicicletas', tamanho: { largura: 2.2, altura: 1.4 } }, { id: 'soARoda', nome: 'Só a roda' }],
    riscos: [linha(-0.96, -0.7, 0.96, -0.7), linha(-0.96, 0.7, 0.96, 0.7), linha(-0.75, -0.82, -0.75, 0.82), linha(-0.25, -0.82, -0.25, 0.82), linha(0.25, -0.82, 0.25, 0.82), linha(0.75, -0.82, 0.75, 0.82)],
  },
  quiosqueDePraca: {
    ...DA_RUA,
    rotulo: 'Quiosque de praça',
    artigo: 'um quiosque de praça',
    tamanho: { largura: 2.4, altura: 2.4 },
    alturaDaSombra: 1.2,
    barra: true,
    palavras: ['quiosque', 'lanche', 'cachorro-quente', 'flores', 'floricultura', 'sorvete', 'praça', 'ambulante', 'toldo', 'rua', 'cidade', 'diversão', 'passeio', 'ponto turístico'],
    versoes: [{ id: 'lanche', nome: 'De lanche' }, { id: 'flores', nome: 'De flores' }, { id: 'fechado', nome: 'Fechado' }],
    riscos: [linha(-0.95, -0.95, 0.95, -0.95, 0.95, 0.82, -0.95, 0.82, -0.95, -0.95), linha(-0.95, -0.95, 0.95, 0.82), linha(0.95, -0.95, -0.95, 0.82), linha(-0.66, 0.82, -0.66, 0.98, 0.66, 0.98, 0.66, 0.82), linha(-0.26, 0.02, 0.26, -0.14)],
  },
  placaDeRua: {
    ...DA_RUA,
    rotulo: 'Placa com nome de rua',
    artigo: 'uma placa com nome de rua',
    tamanho: { largura: 1.8, altura: 0.8 },
    alturaDaSombra: 0.3,
    palavras: ['placa', 'nome de rua', 'rua', 'avenida', 'esquina', 'endereço', 'praça', 'bairro', 'texto', 'cidade'],
    versoes: [{ id: 'noPoste', nome: 'No poste' }, { id: 'naParede', nome: 'Na parede' }, { id: 'torta', nome: 'Torta' }],
    riscos: [linha(-0.96, -0.9, 0.96, -0.9, 0.96, 0.46, -0.96, 0.46, -0.96, -0.9), linha(-0.9, -0.76, 0.9, -0.76, 0.9, 0.32, -0.9, 0.32, -0.9, -0.76), linha(-0.5, -0.22, 0.5, -0.22), anel(0, 0.74, 0.1, 0.22)],
  },
}
