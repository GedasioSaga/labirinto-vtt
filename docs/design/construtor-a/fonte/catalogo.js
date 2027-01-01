/**
 * O CATÁLOGO: os tipos de rua, de zona, de estilo, de telhado e de peça. Só dado. Tudo o que aparece numa gaveta da barra
 * sai daqui, e trocar um número daqui muda a cidade inteira.
 */
import { PALETAS } from '../../cidades/fonte/cidade.js'
import { PALETAS_DO_IMPERIO } from '../../cidades/fonte/imperio/estilos.js'

/** As medidas de casa que têm planta por dentro (frente x fundo, em quadrados). A ordem é a das plantas prontas. */
export const FRENTES = [[4, 5], [4, 6], [5, 5], [5, 6], [5, 8], [6, 6], [6, 7], [6, 8], [7, 6], [7, 8], [8, 6], [10, 8], [12, 8], [14, 8], [12, 11], [14, 12], [16, 14]]
export const plantaDaMedida = (w, d) => FRENTES.findIndex(([a, b]) => a === w && b === d)

export const RUAS = [
  { id: 'beco', nome: 'Beco de terra', largura: 1.6, chao: 'terra-batida' },
  { id: 'estrada', nome: 'Estrada de terra', largura: 3, chao: 'terra-batida' },
  { id: 'cascalho', nome: 'Rua de cascalho', largura: 2.6, chao: 'cascalho' },
  { id: 'pedra', nome: 'Rua de pedra', largura: 3.2, chao: 'paralelepipedo' },
  { id: 'avenida', nome: 'Avenida', largura: 5.4, chao: 'lajotas' },
  { id: 'asfalto', nome: 'Asfalto', largura: 5, chao: 'asfalto' },
]
export const tipoDeRua = (id) => RUAS.find((r) => r.id === id) || RUAS[3]
export const PONTES = [['auto', 'Automática'], ['madeira', 'Madeira'], ['pedra', 'Pedra'], ['castelo', 'Com torres'], ['nada', 'Sem ponte']]
export const CHAOS = [['terra-batida', 'Terra'], ['cascalho', 'Cascalho'], ['paralelepipedo', 'Pedra'], ['lajotas', 'Lajota'], ['asfalto', 'Asfalto']]

/** `onde`: em que zona aquele ofício trabalha. `rua`: anda pela cidade o dia todo. `casa`: trabalha onde mora. */
export const OFICIOS = {
  lavrador: { nome: ['lavrador', 'lavradora'], onde: 'plantacao', sai: 5, volta: 17 },
  pastor: { nome: ['pastor', 'pastora'], onde: 'plantacao', sai: 5, volta: 18 },
  moleiro: { nome: ['moleiro', 'moleira'], onde: 'plantacao', sai: 5, volta: 17 },
  pescador: { nome: ['pescador', 'pescadora'], onde: 'porto', sai: 4, volta: 14 },
  estivador: { nome: ['estivador', 'estivadora'], onde: 'porto', sai: 6, volta: 17 },
  calafate: { nome: ['calafate', 'calafate'], onde: 'porto', sai: 7, volta: 17 },
  marinheiro: { nome: ['marinheiro', 'marinheira'], onde: 'porto', sai: 6, volta: 20 },
  ferreiro: { nome: ['ferreiro', 'ferreira'], onde: 'oficina', sai: 6, volta: 18 },
  carpinteiro: { nome: ['carpinteiro', 'carpinteira'], onde: 'oficina', sai: 6, volta: 17 },
  curtidor: { nome: ['curtidor', 'curtidora'], onde: 'oficina', sai: 7, volta: 17 },
  oleiro: { nome: ['oleiro', 'oleira'], onde: 'oficina', sai: 7, volta: 17 },
  aprendiz: { nome: ['aprendiz', 'aprendiz'], onde: 'oficina', sai: 6, volta: 18 },
  pedreiro: { nome: ['pedreiro', 'pedreira'], onde: 'oficina', sai: 6, volta: 17 },
  padeiro: { nome: ['padeiro', 'padeira'], onde: 'comercio', sai: 3, volta: 13 },
  taverneiro: { nome: ['taverneiro', 'taverneira'], onde: 'comercio', sai: 11, volta: 25 },
  acougueiro: { nome: ['açougueiro', 'açougueira'], onde: 'comercio', sai: 5, volta: 15 },
  peixeiro: { nome: ['peixeiro', 'peixeira'], onde: 'comercio', sai: 4, volta: 13 },
  boticario: { nome: ['boticário', 'boticária'], onde: 'comercio', sai: 8, volta: 19 },
  vendedor: { nome: ['vendedor', 'vendedora'], onde: 'comercio', sai: 7, volta: 19 },
  alfaiate: { nome: ['alfaiate', 'costureira'], onde: 'comercio', sai: 8, volta: 18 },
  mercador: { nome: ['mercador', 'mercadora'], onde: 'comercio', sai: 7, volta: 18 },
  carregador: { nome: ['carregador', 'carregadora'], onde: 'comercio', sai: 6, volta: 18 },
  curandeiro: { nome: ['curandeiro', 'curandeira'], onde: 'casa', sai: 8, volta: 20 },
  lavadeira: { nome: ['lavadeiro', 'lavadeira'], onde: 'rua', sai: 6, volta: 15 },
  guarda: { nome: ['guarda', 'guarda'], onde: 'rua', sai: 7, volta: 19 },
  capitao: { nome: ['capitão da guarda', 'capitã da guarda'], onde: 'rua', sai: 8, volta: 20 },
  mensageiro: { nome: ['mensageiro', 'mensageira'], onde: 'rua', sai: 7, volta: 19 },
  ambulante: { nome: ['ambulante', 'ambulante'], onde: 'rua', sai: 6, volta: 18 },
  sacerdote: { nome: ['sacerdote', 'sacerdotisa'], onde: 'templo', sai: 5, volta: 20 },
  acolito: { nome: ['acólito', 'acólita'], onde: 'templo', sai: 5, volta: 19 },
  coveiro: { nome: ['coveiro', 'coveira'], onde: 'templo', sai: 7, volta: 17 },
  criado: { nome: ['criado', 'criada'], onde: 'nobre', sai: 5, volta: 21 },
  escrivao: { nome: ['escrivão', 'escrivã'], onde: 'nobre', sai: 8, volta: 17 },
  juiz: { nome: ['juiz', 'juíza'], onde: 'nobre', sai: 9, volta: 16 },
  nobre: { nome: ['fidalgo', 'fidalga'], onde: 'casa', sai: 10, volta: 22 },
  mendigo: { nome: ['mendigo', 'mendiga'], onde: 'rua', sai: 8, volta: 21 },
}

/** O que uma cidade pede: um para cada tantos moradores. É a lista dos ofícios que faltam. */
export const PRECISA = { padeiro: 130, taverneiro: 220, ferreiro: 200, carpinteiro: 180, curandeiro: 200, guarda: 90, sacerdote: 350, alfaiate: 260, acougueiro: 260, lavrador: 30 }

/** O que funciona numa casa: `[artigo, nome, ofício do dono, tipo de casa]`. Sem escolha dele, a casa sorteia uma das que cabem ali. */
export const LOJAS = {
  padaria: ['a', 'Padaria', 'padeiro', 'comercio'], taverna: ['a', 'Taverna', 'taverneiro', 'comercio'], acougue: ['o', 'Açougue', 'acougueiro', 'comercio'], peixaria: ['a', 'Peixaria', 'peixeiro', 'comercio'],
  alfaiataria: ['a', 'Alfaiataria', 'alfaiate', 'comercio'], botica: ['a', 'Botica', 'boticario', 'comercio'], emporio: ['o', 'Empório', 'mercador', 'comercio'], livraria: ['a', 'Livraria', 'escrivao', 'comercio'],
  ferraria: ['a', 'Ferraria', 'ferreiro', 'oficina'], carpintaria: ['a', 'Carpintaria', 'carpinteiro', 'oficina'], olaria: ['a', 'Olaria', 'oleiro', 'oficina'], curtume: ['o', 'Curtume', 'curtidor', 'oficina'],
  armazem: ['o', 'Armazém', 'estivador', 'porto'], estaleiro: ['o', 'Estaleiro', 'calafate', 'porto'], cura: ['a', 'Casa de cura', 'curandeiro', 'simples'], guarda: ['a', 'Casa da guarda', 'guarda', 'simples'], moinho: ['o', 'Moinho', 'moleiro', 'oficina'],
}
/** As que se sorteiam sozinhas em cada tipo de bairro. */
export const LOJAS_DO_USO = { comercio: ['padaria', 'taverna', 'acougue', 'peixaria', 'alfaiataria', 'botica', 'emporio', 'emporio', 'livraria'], oficina: ['ferraria', 'carpintaria', 'olaria', 'curtume'], porto: ['armazem', 'armazem', 'peixaria', 'estaleiro'] }

const gente = (porCasa, oficios, movimento, riqueza, perigo) => ({ porCasa, oficios, sai: 0, volta: 0, movimento, riqueza, perigo })

/**
 * As zonas. `frentes`: as medidas de casa que nascem, da menor à maior. `recuo` até a rua, `vao` entre vizinhas, `fundo` de
 * quintal. `limite`: até que distância da rua o quarteirão vai antes de ganhar outra rua. `chao`: a zona que ocupa o chão
 * desenhado em vez dos lotes da rua. A gente mora na mesma ficha.
 */
export const ZONAS = {
  simples: { nome: 'Casas simples', cor: '#9cc06c', frentes: [[4, 5], [5, 5], [4, 6], [5, 6], [6, 6], [6, 7]], recuo: 0.7, vao: 1.1, fundo: 5, limite: 13, andares: [1, 2], verde: 0.6, gente: gente([3, 6], { lavrador: 6, pescador: 3, lavadeira: 3, carregador: 3, pedreiro: 2, carpinteiro: 2, estivador: 3, curandeiro: 1, guarda: 2, mendigo: 1 }, 0.5, 0.3, 0.35) },
  densas: { nome: 'Casas densas', cor: '#d9c25a', frentes: [[4, 6], [5, 6], [5, 8], [6, 8], [4, 5]], recuo: 0.35, vao: 0.12, fundo: 2.5, limite: 11.5, andares: [2, 3], verde: 0.2, gente: gente([6, 11], { carregador: 4, lavadeira: 3, estivador: 4, carpinteiro: 2, padeiro: 1, alfaiate: 2, guarda: 2, criado: 3, mensageiro: 1, mendigo: 2 }, 0.8, 0.2, 0.55) },
  nobre: { nome: 'Nobre', cor: '#b48ad0', frentes: [[10, 8], [12, 11], [8, 6], [14, 12], [10, 8]], recuo: 2, vao: 2.6, fundo: 6, limite: 19, andares: [2, 3], verde: 0.9, gente: gente([4, 9], { nobre: 4, criado: 5, escrivao: 2, guarda: 1 }, 0.3, 0.95, 0.1) },
  comercio: { nome: 'Comércio', cor: '#e08a4e', frentes: [[6, 6], [7, 6], [5, 6], [6, 8], [8, 6]], recuo: 1.3, vao: 0.2, fundo: 2.5, limite: 12.5, andares: [2, 2], verde: 0.1, gente: gente([3, 6], { mercador: 5, padeiro: 2, taverneiro: 2, acougueiro: 1, alfaiate: 2, carregador: 2, guarda: 1 }, 1, 0.65, 0.3) },
  oficina: { nome: 'Oficina', cor: '#c96a5a', frentes: [[7, 8], [8, 6], [6, 8], [10, 8]], recuo: 1, vao: 1.4, fundo: 5, limite: 15, andares: [1, 2], verde: 0.1, gente: gente([3, 7], { ferreiro: 3, carpinteiro: 3, curtidor: 2, oleiro: 2, pedreiro: 2, carregador: 1 }, 0.6, 0.45, 0.35) },
  porto: { nome: 'Porto', cor: '#5fa3c4', frentes: [[12, 8], [14, 8], [10, 8], [7, 8]], recuo: 1.6, vao: 2, fundo: 3, limite: 14, andares: [1, 1], verde: 0, gente: gente([2, 5], { estivador: 5, pescador: 4, marinheiro: 4, calafate: 2, taverneiro: 1, guarda: 1 }, 0.8, 0.4, 0.6) },
  templo: { nome: 'Templo', cor: '#e8e2c6', frentes: [[16, 14], [14, 12], [12, 11]], recuo: 4, vao: 5, fundo: 5, limite: 24, andares: [2, 2], verde: 1, gente: gente([4, 9], { sacerdote: 3, acolito: 4, coveiro: 1, criado: 1 }, 0.7, 0.6, 0.05) },
  plantacao: { nome: 'Plantação', cor: '#cfa64a', chao: true, gente: null },
  praca: { nome: 'Praça', cor: '#c9c3b4', chao: true, gente: null },
  vazio: { nome: 'Deixar vazio', cor: '#7f8b6a', vazia: true, frentes: [[5, 6]], recuo: 0.7, vao: 1, fundo: 2, limite: 13, andares: [1, 1], verde: 0, gente: gente([0, 0], {}, 0, 0.3, 0.2) },
}
export const zonaDeLote = (tipo) => Boolean(ZONAS[tipo]) && !ZONAS[tipo].chao && !ZONAS[tipo].vazia
/** Como as ruas de dentro de um bairro nascem. */
export const TRACADOS = [['torto', 'Torto'], ['grade', 'Em grade'], ['anel', 'Em anel'], ['nenhum', 'Sem ruas']]
/** O jeito de cada zona aparecer na tela enquanto ele não escreve um nome: o que ela é. */
export const tituloDaZona = (z) => z.nome || ZONAS[z.tipo].nome

/** Os estilos. `cores`: as paletas de cada um; `formas`: os telhados que nascem sozinhos nele, com o peso de cada um. */
const doImperio = (estilo) => {
  const paletas = PALETAS_DO_IMPERIO.filter((p) => p.estilo === estilo && p.classe !== 'estrangeiros')
  return paletas.flatMap((p) => p.tons.map(([, cor]) => ['telhas', cor])).slice(0, 14)
}
const medieval = Object.fromEntries(PALETAS.map((p) => [p.id, p.tons]))
export const ESTILOS = {
  medieval: {
    nome: 'Medieval', formas: { duas: 6, meia: 2, quatro: 2 }, rua: 'pedra',
    cores: { barro: ['Barro', medieval.barro], vinho: ['Vinho', medieval.vinho], ardosia: ['Ardósia', medieval.ardosia], musgo: ['Musgo', medieval.musgo], palha: ['Palha', medieval.palha] },
  },
  costeiro: {
    nome: 'Costeiro', formas: { cubo: 6, cupula: 2, cone: 1, abobada: 2 }, rua: 'pedra',
    cores: { azul: ['Branca e azul', [['cal', '#4270b0'], ['cal', '#3f689f'], ['cal', '#4a7cc0']], [237, 232, 221]], agua: ['Verde-água', [['cal', '#3f9a94'], ['cal', '#4aa59c']], [237, 232, 221]], terracota: ['Terracota', [['cal', '#b8613f'], ['cal', '#a9573a']], [236, 222, 192]] },
  },
  imperio: {
    nome: 'Império', formas: { quatro: 3, duas: 4 }, rua: 'avenida',
    cores: { classico: ['Clássico', doImperio('classico')], oriental: ['Oriental', doImperio('oriental').map(([, c]) => ['curva', c])], deserto: ['Do deserto', doImperio('deserto').map(([, c]) => ['terraco', c])] },
  },
  moderno: {
    nome: 'Moderno', formas: { laje: 1 }, rua: 'asfalto',
    cores: { concreto: ['Concreto', [['laje', '#a9a89f'], ['laje', '#8f9594'], ['laje', '#b7ab98'], ['laje', '#c9c4b8'], ['laje', '#7f868c'], ['laje', '#9c8d7c']]], tijolo: ['Tijolo', [['laje', '#a07a66'], ['laje', '#8d6656'], ['laje', '#b49a86'], ['laje', '#9b948a']]] },
  },
}
export const paletaPadrao = (estilo) => Object.keys(ESTILOS[estilo].cores)[0]

/** As formas de telhado que ele escolhe à mão, em qualquer estilo. */
export const TELHADOS = [
  ['duas', 'Duas águas'], ['quatro', 'Quatro águas'], ['meia', 'Meia água cortada'], ['curvo', 'Curvo'], ['terraco', 'Terraço'], ['patio', 'Pátio no meio'],
  ['cubo', 'Cal e terraço'], ['cupula', 'Cúpula'], ['cone', 'Cone'], ['abobada', 'Abóbada'], ['laje', 'Laje'],
]
export const MATERIAIS = [['telhas', 'Telha'], ['ardosia', 'Ardósia'], ['tabuinhas', 'Tabuinha'], ['palha', 'Palha']]
export const CORES_DE_TELHADO = ['#a1654a', '#8a5a46', '#b0755a', '#85443a', '#5b6670', '#7f8789', '#6b7455', '#b39a5e', '#7f7062', '#587a70', '#d8c39a', '#4270b0', '#3f9a94', '#a9a89f']

/** O que nasce à mão, com um clique. `casa` vira casa de verdade; `solta` é peça do chão. */
export const PREDIOS = [
  { id: 'casinha', nome: 'Casa pequena', casa: { w: 5, d: 5, uso: 'simples' } },
  { id: 'casa', nome: 'Casa comprida', casa: { w: 6, d: 8, uso: 'simples' } },
  { id: 'sobrado', nome: 'Sobrado', casa: { w: 5, d: 8, uso: 'densas', andares: 3 } },
  { id: 'loja', nome: 'Loja', casa: { w: 7, d: 6, uso: 'comercio', andares: 2 } },
  { id: 'taverna', nome: 'Taverna', casa: { w: 10, d: 8, uso: 'comercio', andares: 2, loja: 'taverna' } },
  { id: 'ferraria', nome: 'Ferraria', casa: { w: 7, d: 8, uso: 'oficina', loja: 'ferraria' } },
  { id: 'armazem', nome: 'Armazém', casa: { w: 14, d: 8, uso: 'porto', loja: 'armazem' } },
  { id: 'casarao', nome: 'Casarão', casa: { w: 14, d: 12, uso: 'nobre', andares: 2, telhado: 'patio' } },
  { id: 'templo', nome: 'Templo', casa: { w: 16, d: 14, uso: 'templo', andares: 3, telhado: 'quatro' } },
  { id: 'predio', nome: 'Prédio de hoje', casa: { w: 12, d: 11, uso: 'densas', andares: 8, estilo: 'moderno' } },
]
/** As peças soltas do chão: `raio` é o que cada uma ocupa. */
export const SOLTAS = [
  { id: 'chafariz', nome: 'Chafariz', peca: 'chafariz', raio: 2 },
  { id: 'poco', nome: 'Poço', peca: 'poco', raio: 1 },
  { id: 'estatua', nome: 'Estátua', peca: 'estatua', raio: 1 },
  { id: 'barraca', nome: 'Barraca', peca: 'barraca0', raio: 1.1 },
  { id: 'carroca', nome: 'Carroça', peca: 'carroca', raio: 1.3 },
  { id: 'caixas', nome: 'Caixas', peca: 'caixas', raio: 1 },
  { id: 'horta', nome: 'Horta', peca: 'horta0', raio: 1.4 },
  { id: 'torre', nome: 'Torre', peca: 'torre', raio: 2.2 },
]

/** O que se planta. `raio`: o do desenho em tamanho 1; `cor`: a do botão. */
export const PLANTAS = {
  arvore: { nome: 'Árvores', pecas: ['copa0', 'copa1', 'copa2', 'copa3', 'copa4', 'copa5', 'copa6'], raio: 1.7, passo: 3.1 },
  palmeira: { nome: 'Palmeiras', pecas: ['palmeira0', 'palmeira1'], raio: 1.5, passo: 3.2 },
  oliveira: { nome: 'Oliveiras', pecas: ['copaOliva0', 'copaOliva1', 'copaManso0', 'copaManso1'], raio: 1.5, passo: 3 },
  moita: { nome: 'Moitas', pecas: ['moita0', 'moita1', 'moita2'], raio: 0.8, passo: 1.9 },
  flor: { nome: 'Flores', pecas: ['moitaFlor0', 'moitaFlor1', 'moitaFlor2'], raio: 0.8, passo: 1.8 },
  pedra: { nome: 'Pedras', pecas: ['rochaDoMar0', 'rochaDoMar1', 'rochedo0', 'pedraDaPraia'], raio: 0.8, passo: 2.6 },
}
export const LAVOURAS = [['trigo', 'Trigo'], ['verdura', 'Verdura'], ['arada', 'Terra arada'], ['pasto', 'Pasto']]
export const MEIOS_DE_PRACA = [['chafariz', 'Chafariz'], ['poco', 'Poço'], ['estatua', 'Estátua'], ['nada', 'Nada']]

export const OBRAS = {
  quebramar: { nome: 'Quebra-mar', largura: 4, chao: 'cascalho' },
  pier: { nome: 'Píer', largura: 2.6, chao: 'terra-batida' },
  cais: { nome: 'Cais', largura: 5, chao: 'lajotas' },
}
export const AGUAS = { mar: 'Mar', rio: 'Rio', lago: 'Lago', terra: 'Terra' }
export const BEIRAS = [['praia', 'Praia'], ['falesia', 'Pedra'], ['cais', 'Cais']]

/** As vistas: a rampa de cor de cada uma, do pouco ao muito. O trabalho usa a cor da zona. */
export const VISTAS = {
  moradores: { nome: 'Moradores', pouco: 'casa vazia', muito: 'casa cheia', rampa: ['#2c4258', '#3f7391', '#6fb0a8', '#cfd88a', '#f6e3a0'] },
  trabalho: { nome: 'Trabalho', categorias: true },
  riqueza: { nome: 'Riqueza', pouco: 'pobre', muito: 'rico', rampa: ['#4a3b52', '#7a4f64', '#b06f5a', '#dda24c', '#ffe08a'] },
  perigo: { nome: 'Perigo', pouco: 'seguro', muito: 'perigoso', rampa: ['#3d6b5e', '#7f9a62', '#d6b45a', '#cf7440', '#b0332f'] },
  movimento: { nome: 'Movimento', pouco: 'rua parada', muito: 'rua cheia', rampa: ['#3a4a63', '#4f7fa0', '#8fbf9a', '#efc457', '#e8683c'] },
}
