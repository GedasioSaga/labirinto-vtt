/**
 * A SALA DE RÁDIO (29/12/2026, pedido do dono): as fichas das doze peças que montam a sala em volta dos aparelhos de `transmissao.ts`: os
 * mapas, a estante, a luz de latão, a escada, o tapete e a bandeira. A lista está em `docs/planos/transmissao/LISTA.md`.
 *
 * DECISÕES DO CLAUDE (29/12/2026): a escada, o tapete e os dois panos com o emblema nosso saem por versão; a "Imagem sua" recebe a imagem do
 * mestre com zoom e enquadramento, como a pintura (`../pintura.ts`). A escada e o tapete moram no chão: a ficha passa por cima.
 */
import type { IdDaSalaDeRadio } from './ids'
import type { MovelDaArteNova } from './moveis'
import { anel, linha } from './riscos'

const DA_SALA = { redonda: false, epoca: 'ambas', grupo: 'radioETransmissao' } as const

export const FICHAS_DA_SALA_DE_RADIO: Readonly<Record<IdDaSalaDeRadio, MovelDaArteNova>> = {
  mapaDeParede: {
    ...DA_SALA,
    rotulo: 'Mapa de parede',
    artigo: 'um mapa de parede',
    tamanho: { largura: 2.4, altura: 1.4 },
    alturaDaSombra: 0.1,
    palavras: ['mapa', 'mapa de parede', 'mapa-múndi', 'mundo', 'mares', 'ilhas', 'rota', 'navegação', 'quadro', 'plano', 'escritório', 'quartel', 'capitão', 'alfinetes'],
    versoes: [{ id: 'mares', nome: 'Dos mares' }, { id: 'antigo', nome: 'Antigo' }, { id: 'comAlfinetes', nome: 'Com alfinetes' }],
    riscos: [linha(-0.96, -0.92, 0.96, -0.92, 0.96, 0.92, -0.96, 0.92, -0.96, -0.92), linha(-0.7, -0.4, -0.4, -0.6, -0.16, -0.3, -0.4, 0.1, -0.66, 0, -0.7, -0.4), linha(0.1, 0, 0.5, -0.4, 0.76, 0, 0.5, 0.5, 0.2, 0.4, 0.1, 0), anel(-0.6, 0.56, 0.12, 0.2)],
  },
  mesaDeMapas: {
    ...DA_SALA,
    rotulo: 'Mesa de mapas',
    artigo: 'uma mesa de mapas',
    tamanho: { largura: 3.6, altura: 2 },
    alturaDaSombra: 0.75,
    palavras: ['mesa', 'mesa de mapas', 'mapa', 'plano', 'estratégia', 'navegação', 'compasso', 'régua', 'reunião', 'general', 'capitão', 'quartel', 'escritório'],
    versoes: [{ id: 'completa', nome: 'Completa' }, { id: 'soOMapa', nome: 'Só o mapa' }, { id: 'deMetal', nome: 'De metal' }, { id: 'deGuerra', nome: 'De guerra, com navios' }],
    riscos: [linha(-0.98, -0.96, 0.98, -0.96, 0.98, 0.96, -0.98, 0.96, -0.98, -0.96), linha(-0.7, -0.66, 0.72, -0.7, 0.7, 0.68, -0.72, 0.66, -0.7, -0.66), linha(-0.4, -0.2, -0.1, -0.4, 0.1, 0, -0.2, 0.3, -0.4, -0.2), anel(0.46, 0.3, 0.12, 0.22)],
  },
  estanteDeRolos: {
    ...DA_SALA,
    rotulo: 'Estante de rolos',
    artigo: 'uma estante de rolos',
    tamanho: { largura: 1.6, altura: 0.5 },
    alturaDaSombra: 1,
    palavras: ['estante', 'estante de rolos', 'rolos', 'mapas enrolados', 'pergaminhos', 'papel', 'arquivo', 'escaninho', 'documentos', 'escritório', 'biblioteca'],
    versoes: [{ id: 'cheia', nome: 'Cheia' }, { id: 'pelaMetade', nome: 'Pela metade' }, { id: 'revirada', nome: 'Revirada', tamanho: { largura: 1.6, altura: 1.1 } }],
    riscos: [linha(-0.96, -0.86, 0.96, -0.86, 0.96, 0.86, -0.96, 0.86, -0.96, -0.86), linha(-0.6, -0.6, -0.6, 0.6), linha(-0.3, -0.6, -0.3, 0.6), linha(0, -0.6, 0, 0.6), linha(0.3, -0.6, 0.3, 0.6), linha(0.6, -0.6, 0.6, 0.6)],
  },
  bauDeViagem: {
    ...DA_SALA,
    rotulo: 'Baú de viagem',
    artigo: 'um baú de viagem',
    tamanho: { largura: 1.2, altura: 0.7 },
    alturaDaSombra: 0.45,
    palavras: ['baú', 'baú de viagem', 'mala', 'maleta', 'bagagem', 'viagem', 'navio', 'marinheiro', 'couro', 'quarto', 'roupa'],
    versoes: [{ id: 'fechado', nome: 'Fechado' }, { id: 'aberto', nome: 'Aberto', tamanho: { largura: 1.2, altura: 1 } }, { id: 'comMaletas', nome: 'Com maletas' }],
    riscos: [linha(-0.94, -0.9, 0.94, -0.9, 0.94, 0.9, -0.94, 0.9, -0.94, -0.9), linha(-0.5, -0.9, -0.5, 0.9), linha(0, -0.9, 0, 0.9), linha(0.5, -0.9, 0.5, 0.9), linha(-0.1, 0.7, 0.1, 0.7)],
  },
  papeisPregados: {
    ...DA_SALA,
    rotulo: 'Papéis pregados',
    artigo: 'uns papéis pregados na parede',
    tamanho: { largura: 0.9, altura: 0.5 },
    alturaDaSombra: 0,
    palavras: ['papéis', 'papéis pregados', 'folhas', 'bilhete', 'anotação', 'recado', 'aviso', 'tachinha', 'parede', 'mural', 'documento', 'pista', 'escritório'],
    versoes: [{ id: 'novos', nome: 'Novos' }, { id: 'velhos', nome: 'Velhos' }],
    riscos: [linha(-0.96, -0.7, -0.4, -0.8, -0.36, 0.6, -0.9, 0.7, -0.96, -0.7), linha(-0.4, -0.84, 0.36, -0.8, 0.34, 0.3, -0.42, 0.26, -0.4, -0.84), linha(0.4, -0.72, 0.94, -0.6, 0.9, 0.82, 0.36, 0.7, 0.4, -0.72)],
  },
  luminariaDeLatao: {
    ...DA_SALA,
    rotulo: 'Luminária de latão',
    artigo: 'uma luminária de latão',
    tamanho: { largura: 0.5, altura: 0.5 },
    alturaDaSombra: 0.4,
    mora: 'cima',
    palavras: ['luminária', 'luminária de latão', 'abajur', 'lâmpada', 'luz', 'latão', 'mesa', 'escrivaninha', 'escritório', 'leitura'],
    versoes: [{ id: 'deCupula', nome: 'De cúpula' }, { id: 'deBraco', nome: 'De braço' }, { id: 'tombada', nome: 'Tombada', semLuz: true }],
    riscos: [anel(0, -0.12, 0.74, 0.74), anel(0, -0.12, 0.16, 0.16), anel(0, 0.4, 0.5, 0.5)],
  },
  lustreDeLanternas: {
    ...DA_SALA,
    rotulo: 'Lustre de lanternas',
    artigo: 'um lustre de lanternas',
    tamanho: { largura: 2, altura: 2 },
    alturaDaSombra: 0.4,
    palavras: ['lustre', 'lustre de lanternas', 'lanternas', 'teto', 'luz', 'latão', 'salão', 'navio', 'castelo', 'corrente'],
    versoes: [{ id: 'pendurado', nome: 'Pendurado' }, { id: 'caido', nome: 'Caído', semLuz: true }],
    riscos: [anel(0, 0, 0.76, 0.76), anel(0, 0, 0.16, 0.16), anel(0.72, 0.2, 0.18, 0.18), anel(-0.72, -0.2, 0.18, 0.18), anel(0.2, 0.72, 0.18, 0.18), anel(-0.2, -0.72, 0.18, 0.18), linha(-0.7, -0.2, 0.7, 0.2), linha(-0.2, -0.7, 0.2, 0.7)],
  },
  lanternaDeLatao: {
    ...DA_SALA,
    rotulo: 'Lanterna de latão',
    artigo: 'uma lanterna de latão',
    tamanho: { largura: 0.5, altura: 0.6 },
    alturaDaSombra: 0.4,
    palavras: ['lanterna', 'lanterna de latão', 'arandela', 'luz', 'latão', 'parede', 'corredor', 'navio', 'lampião', 'vidro'],
    versoes: [{ id: 'naParede', nome: 'Na parede' }, { id: 'pendurada', nome: 'Pendurada' }, { id: 'quebrada', nome: 'Quebrada', semLuz: true }],
    riscos: [linha(-0.4, -0.94, 0.4, -0.94), linha(0, -0.94, 0, -0.4), anel(0, 0.22, 0.7, 0.62), anel(0, 0.22, 0.26, 0.22)],
  },
  feixeDeCabos: {
    ...DA_SALA,
    rotulo: 'Feixe de cabos',
    artigo: 'um feixe de cabos',
    tamanho: { largura: 1, altura: 1 },
    alturaDaSombra: 1.3,
    palavras: ['cabos', 'feixe de cabos', 'fios', 'cabo', 'fiação', 'canos', 'cobre', 'energia', 'eletricidade', 'transmissão', 'máquina', 'fábrica'],
    versoes: [{ id: 'doTetoAoChao', nome: 'Do teto ao chão' }, { id: 'comCanos', nome: 'Com canos de cobre' }, { id: 'partido', nome: 'Partido' }],
    riscos: [anel(0, 0, 0.5, 0.5), linha(-0.4, -0.3, -0.94, -0.6), linha(0.4, -0.3, 0.94, -0.5), linha(-0.4, 0.3, -0.86, 0.8), linha(0.4, 0.3, 0.9, 0.7), anel(-0.12, -0.12, 0.14, 0.14), anel(0.18, 0.1, 0.14, 0.14)],
  },
  escadaLarga: {
    ...DA_SALA,
    rotulo: 'Escada larga',
    artigo: 'uma escada larga',
    tamanho: { largura: 3, altura: 3 },
    alturaDaSombra: 0,
    mora: 'chao',
    palavras: ['escada', 'escada larga', 'escadaria', 'degraus', 'mármore', 'passadeira', 'tapete', 'corrimão', 'corrimão de latão', 'latão', 'palácio', 'salão', 'subir', 'andar'],
    versoes: [{ id: 'comPassadeira', nome: 'Com passadeira' }, { id: 'semPassadeira', nome: 'Sem passadeira' }, { id: 'gasta', nome: 'Gasta' }],
    riscos: [linha(-0.98, -0.98, 0.98, -0.98, 0.98, 0.98, -0.98, 0.98, -0.98, -0.98), linha(-0.98, -0.6, 0.98, -0.6), linha(-0.98, -0.2, 0.98, -0.2), linha(-0.98, 0.2, 0.98, 0.2), linha(-0.98, 0.6, 0.98, 0.6), linha(-0.46, -0.98, -0.46, 0.98), linha(0.46, -0.98, 0.46, 0.98)],
  },
  tapeteComBarra: {
    ...DA_SALA,
    rotulo: 'Tapete com barra',
    artigo: 'um tapete com barra',
    tamanho: { largura: 4, altura: 2.8 },
    alturaDaSombra: 0,
    mora: 'chao',
    palavras: ['tapete', 'tapete com barra', 'emblema', 'brasão', 'símbolo', 'logotipo', 'imagem', 'azul', 'dourado', 'salão', 'escritório', 'quartel', 'chão'],
    versoes: [{ id: 'comEmblema', nome: 'Com emblema' }, { id: 'liso', nome: 'Liso' }, { id: 'gasto', nome: 'Gasto' }, { id: 'imagemSua', nome: 'Imagem sua' }],
    riscos: [linha(-0.98, -0.96, 0.98, -0.96, 0.98, 0.96, -0.98, 0.96, -0.98, -0.96), linha(-0.86, -0.8, 0.86, -0.8, 0.86, 0.8, -0.86, 0.8, -0.86, -0.8), anel(0, 0, 0.36, 0.5), linha(0, -0.4, 0.06, -0.08, 0.28, 0, 0.06, 0.08, 0, 0.4, -0.06, 0.08, -0.28, 0, -0.06, -0.08, 0, -0.4)],
  },
  bandeiraComprida: {
    ...DA_SALA,
    rotulo: 'Bandeira comprida',
    artigo: 'uma bandeira comprida',
    tamanho: { largura: 0.8, altura: 2 },
    alturaDaSombra: 0.1,
    palavras: ['bandeira', 'bandeira comprida', 'estandarte', 'flâmula', 'pano', 'emblema', 'brasão', 'símbolo', 'logotipo', 'imagem', 'parede', 'reino', 'quartel', 'salão'],
    versoes: [{ id: 'comEmblema', nome: 'Com emblema' }, { id: 'lisa', nome: 'Lisa' }, { id: 'gasta', nome: 'Gasta' }, { id: 'imagemSua', nome: 'Imagem sua' }],
    riscos: [linha(-0.98, -0.9, 0.98, -0.9), linha(-0.86, -0.9, -0.86, 0.96, 0, 0.76, 0.86, 0.96, 0.86, -0.9), anel(0, -0.38, 0.54, 0.22), linha(0, -0.54, 0.1, -0.42, 0.4, -0.38, 0.1, -0.34, 0, -0.22, -0.1, -0.34, -0.4, -0.38, -0.1, -0.42, 0, -0.54)],
  },
}
