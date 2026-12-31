/**
 * O MODELO: um estado só, nunca mudado no lugar. Bairro, zona e população são a mesma coisa aqui: uma área com forma, o que
 * nasce nela, o estilo e a gente dela. Medida em quadrados do mapa.
 *
 * `mao`: ele pôs, moveu ou trocou; o arrumador não desfaz. `tranca`: nem ele mexe sem destrancar.
 */
import { curva, dentroDoContorno, sorte } from '../../cidades/fonte/contas.js'

/** O que uma área faz nascer. Medidas em quadrados; `limite` é até onde o quarteirão cresce antes de ganhar uma rua. */
export const USOS = {
  simples: {
    nome: 'Casas simples', diz: 'Casas soltas, com quintal', cor: '#c98f5e',
    frente: [4.4, 6.4], fundo: [4.8, 6.4], vao: [0.7, 2.4], recuo: [0.4, 1.3], limite: 13, andares: [1, 1, 1, 2],
    quintal: { arvores: 0.5, hortas: 0.45, coisas: 0.4, puxados: 0.35 },
    gente: { porCasa: 4, sai: 6, volta: 18, riqueza: 0.3, perigo: 0.3, trabalho: { lavrador: 4, carregador: 3, lavadeira: 3, pedreiro: 2, costureira: 2, guarda: 1 } },
  },
  densas: {
    nome: 'Casas densas', diz: 'Coladas, altas, pouca árvore', cor: '#b06a52',
    frente: [4, 5.8], fundo: [6, 8], vao: [0.06, 0.24], recuo: [0.2, 0.5], limite: 11.5, andares: [2, 2, 3, 3, 4],
    quintal: { arvores: 0.14, hortas: 0.12, coisas: 0.3, puxados: 0.4 },
    gente: { porCasa: 7, sai: 6, volta: 19, riqueza: 0.25, perigo: 0.55, trabalho: { carregador: 5, aprendiz: 4, criado: 4, ambulante: 3, costureira: 2, guarda: 1 } },
  },
  nobre: {
    nome: 'Nobre', diz: 'Casarões com jardim', cor: '#d8b25a',
    frente: [8, 11], fundo: [7.4, 10], vao: [3, 5.6], recuo: [2, 3.2], limite: 19, andares: [2, 2, 3],
    quintal: { arvores: 0.95, hortas: 0.08, coisas: 0.1, puxados: 0.2, jardim: 1 },
    gente: { porCasa: 6, sai: 9, volta: 17, riqueza: 0.92, perigo: 0.1, trabalho: { mercador: 4, criado: 5, escrivao: 2, juiz: 1, capitao: 1, guarda: 2 } },
  },
  comercio: {
    nome: 'Comércio', diz: 'Lojas com barraca na porta', cor: '#d98a3c',
    frente: [4.8, 7.6], fundo: [6, 8], vao: [0.06, 0.4], recuo: [0.4, 0.8], limite: 13, andares: [1, 2, 2, 2, 3], largaRua: 4,
    quintal: { arvores: 0.15, hortas: 0, coisas: 0.6, puxados: 0.3, feira: 0.42 },
    gente: { porCasa: 4, sai: 7, volta: 20, riqueza: 0.6, perigo: 0.35, trabalho: { vendedor: 6, taverneiro: 2, padeiro: 2, alfaiate: 1, boticario: 1, guarda: 1 } },
    lojas: ['padaria', 'taverna', 'alfaiataria', 'botica', 'peixaria', 'armazem', 'livraria'],
  },
  oficina: {
    nome: 'Oficina', diz: 'Galpões com lenha e carroça', cor: '#8d7a68',
    frente: [7, 10], fundo: [6.4, 8.4], vao: [1.2, 2.8], recuo: [0.8, 1.6], limite: 14.5, andares: [1, 1, 2],
    quintal: { arvores: 0.1, hortas: 0, coisas: 1, puxados: 0.6, lenha: 0.8 },
    gente: { porCasa: 5, sai: 5, volta: 17, riqueza: 0.4, perigo: 0.35, trabalho: { ferreiro: 3, carpinteiro: 3, oleiro: 2, curtidor: 2, aprendiz: 4 } },
    lojas: ['ferraria', 'carpintaria', 'olaria', 'curtume'],
  },
  porto: {
    nome: 'Porto', diz: 'Armazéns, redes e barris', cor: '#5f8f97',
    frente: [8, 12.5], fundo: [6.6, 8.6], vao: [1.4, 3], recuo: [1, 2.2], limite: 15, andares: [1, 1, 2],
    quintal: { arvores: 0.04, hortas: 0, coisas: 1, puxados: 0.3, porto: 1 },
    gente: { porCasa: 5, sai: 4, volta: 16, riqueza: 0.35, perigo: 0.7, trabalho: { pescador: 6, estivador: 5, marinheiro: 4, calafate: 1, vendedor: 1 } },
    lojas: ['peixaria', 'armazem', 'taverna', 'estaleiro'],
  },
  templo: {
    nome: 'Templo', diz: 'Um templo no largo, casas em volta', cor: '#cfc6ae',
    frente: [5, 7], fundo: [5.4, 7], vao: [1.4, 3], recuo: [0.8, 1.6], limite: 17, andares: [1, 2],
    quintal: { arvores: 0.8, hortas: 0.1, coisas: 0.1, puxados: 0.1, jardim: 0.6 },
    gente: { porCasa: 5, sai: 5, volta: 19, riqueza: 0.5, perigo: 0.08, trabalho: { sacerdote: 3, acolito: 5, curandeiro: 2, lavadeira: 1 } },
  },
  plantacao: {
    nome: 'Plantação', diz: 'Roças, celeiro e casa de roça', cor: '#a9a458',
    frente: [5, 7.6], fundo: [5, 7], vao: [26, 48], recuo: [1.4, 3], limite: 34, andares: [1],
    quintal: { arvores: 0.5, hortas: 0.7, coisas: 0.7, puxados: 0.5, lenha: 0.5 },
    gente: { porCasa: 6, sai: 5, volta: 17, riqueza: 0.25, perigo: 0.15, trabalho: { lavrador: 9, pastor: 2, moleiro: 1 } },
  },
  praca: { nome: 'Praça', diz: 'Largo de pedra com chafariz', cor: '#b9a98c', semCasa: true, gente: { porCasa: 0, sai: 8, volta: 20, riqueza: 0.5, perigo: 0.2, trabalho: {} } },
  vazio: { nome: 'Deixar vazio', diz: 'Nada nasce aqui', cor: '#7f8b6a', semCasa: true, gente: { porCasa: 0, sai: 8, volta: 18, riqueza: 0.3, perigo: 0.2, trabalho: {} } },
}
export const LISTA_DOS_USOS = Object.keys(USOS)

export const ESTILOS = {
  medieval: { nome: 'Medieval', cores: ['barro', 'vinho', 'ardosia', 'musgo', 'palha'] },
  costeiro: { nome: 'Costeiro', cores: ['cal', 'creme', 'areia'] },
  imperio: { nome: 'Império', cores: ['curva', 'terraco', 'classica'] },
  moderno: { nome: 'Moderno', cores: ['concreto', 'tijolo', 'clara'] },
}
/** Seis tons por cor, `[telha, cor]`; no costeiro a cor é a da parede e o segundo valor é o do detalhe. */
export const CORES = {
  barro: { nome: 'Barro', mostra: '#a1654a', tons: [['telhas', '#a1654a'], ['telhas', '#8a5a46'], ['telhas', '#b0755a'], ['telhas', '#784635'], ['tabuinhas', '#7f7062'], ['telhas', '#96583f']] },
  vinho: { nome: 'Vinho', mostra: '#85443a', tons: [['telhas', '#85443a'], ['telhas', '#6a3f33'], ['telhas', '#97584a'], ['telhas', '#5f3a36'], ['ardosia', '#6f6963'], ['telhas', '#8f4e3e']] },
  ardosia: { nome: 'Ardósia', mostra: '#5b6670', tons: [['ardosia', '#5b6670'], ['ardosia', '#6f7c88'], ['ardosia', '#4d5762'], ['telhas', '#656b72'], ['ardosia', '#625b69'], ['ardosia', '#7f8789']] },
  musgo: { nome: 'Musgo', mostra: '#6b7455', tons: [['telhas', '#6b7455'], ['telhas', '#606a50'], ['telhas', '#7d8263'], ['telhas', '#525d47'], ['tabuinhas', '#7b7259'], ['telhas', '#6f7a63']] },
  palha: { nome: 'Palha', mostra: '#b39a5e', tons: [['palha', '#b39a5e'], ['palha', '#9a8155'], ['palha', '#c3aa72'], ['palha', '#a39478'], ['tabuinhas', '#745649'], ['palha', '#8c7c54']] },
  cal: { nome: 'Branca e azul', mostra: '#e9e4d8', parede: [237, 232, 221], tinta: [66, 112, 176], tons: [['cal', '#e9e4d8']] },
  creme: { nome: 'Creme e verde', mostra: '#e6d6b0', parede: [236, 222, 192], tinta: [63, 154, 148], tons: [['cal', '#e6d6b0']] },
  areia: { nome: 'Areia e barro', mostra: '#dcc199', parede: [224, 199, 158], tinta: [184, 97, 63], tons: [['cal', '#dcc199']] },
  curva: { nome: 'Telha curva', mostra: '#64867a', tons: [['curva', '#587a70'], ['curva', '#6c747c'], ['curva', '#4f6f68'], ['curva', '#7b7a76'], ['curva', '#6b8a80'], ['curva', '#8a6f52']] },
  terraco: { nome: 'Terraço', mostra: '#d8c39a', tons: [['terraco', '#d8c39a'], ['terraco', '#cdb68c'], ['terraco', '#e0cda8'], ['terraco', '#c6ad82'], ['terraco', '#d3bd96'], ['terraco', '#dcc7a0']] },
  classica: { nome: 'Telha clara', mostra: '#b9805f', tons: [['telhas', '#b9805f'], ['telhas', '#c08c6a'], ['telhas', '#ad7353'], ['telhas', '#b78463'], ['telhas', '#a86f52'], ['telhas', '#c29373']] },
  concreto: { nome: 'Concreto', mostra: '#b4b2aa', tons: [['predio', '#b4b2aa'], ['predio', '#a5a6a2'], ['predio', '#c3bfb4'], ['predio', '#9aa0a2'], ['predio', '#b0a798'], ['predio', '#8f9698']] },
  tijolo: { nome: 'Tijolo', mostra: '#a8745c', tons: [['predio', '#a8745c'], ['predio', '#97654f'], ['predio', '#b5836a'], ['predio', '#a09a90'], ['predio', '#8d6a58'], ['predio', '#b89a80']] },
  clara: { nome: 'Clara', mostra: '#d9d4c6', tons: [['predio', '#d9d4c6'], ['predio', '#cfcabd'], ['predio', '#e0dccf'], ['predio', '#c6c6bd'], ['predio', '#d3cdb8'], ['predio', '#bfc4c2']] },
}
/** O telhado que ele escolhe para uma casa só. */
export const TELHADOS = { telhas: 'Telha', ardosia: 'Ardósia', tabuinhas: 'Madeira', palha: 'Palha', curva: 'Curva', terraco: 'Terraço' }
export const FORMAS_DO_TELHADO = ['Quatro águas', 'Duas águas', 'Meia ponta']

export const TRACADOS = { torto: 'Torto', grade: 'Em grade', anel: 'Em anel', nenhum: 'Sem ruas' }

export const CHAOS = { 'terra-batida': 'Terra', cascalho: 'Cascalho', paralelepipedo: 'Pedra', lajotas: 'Lajota', asfalto: 'Asfalto' }
export const FEITIOS = {
  quebramar: { nome: 'Quebra-mar', largura: 4, chao: 'cascalho' },
  cais: { nome: 'Cais de pedra', largura: 5, chao: 'lajotas' },
  pier: { nome: 'Píer', largura: 2.5, chao: 'terra-batida' },
}

export const LOJAS = {
  padaria: ['Padaria', 'padeiro'], taverna: ['Taverna', 'taverneiro'], alfaiataria: ['Alfaiataria', 'alfaiate'], botica: ['Botica', 'boticario'], peixaria: ['Peixaria', 'peixeiro'],
  armazem: ['Armazém', 'vendedor'], livraria: ['Livraria', 'escrivao'], ferraria: ['Ferraria', 'ferreiro'], carpintaria: ['Carpintaria', 'carpinteiro'], olaria: ['Olaria', 'oleiro'],
  curtume: ['Curtume', 'curtidor'], estaleiro: ['Estaleiro', 'calafate'], templo: ['Templo', 'sacerdote'], guarita: ['Casa da guarda', 'guarda'], curandeiro: ['Casa de cura', 'curandeiro'], moinho: ['Moinho', 'moleiro'],
}

/** As casas que se põem à mão: medida, andares, uso e, se é casa de ofício, qual. */
export const MODELOS_DE_CASA = {
  casa: { nome: 'Casa', w: 5.4, d: 5.6, andares: 1, uso: 'simples' },
  sobrado: { nome: 'Sobrado', w: 5, d: 7, andares: 3, uso: 'densas' },
  casarao: { nome: 'Casarão', w: 10, d: 8.6, andares: 2, uso: 'nobre' },
  loja: { nome: 'Loja', w: 6.2, d: 6.8, andares: 2, uso: 'comercio', loja: 'padaria' },
  oficina: { nome: 'Oficina', w: 9, d: 7.4, andares: 1, uso: 'oficina', loja: 'ferraria' },
  armazem: { nome: 'Armazém', w: 12, d: 8, andares: 1, uso: 'porto', loja: 'armazem' },
  templo: { nome: 'Templo', w: 12, d: 16, andares: 3, uso: 'templo', loja: 'templo' },
}

/** `peca`: o desenho; `raio`: quanto chão ela toma; `alta`: copa que cobre o que está embaixo. */
export const OBJETOS = {
  arvore: { nome: 'Árvore', pecas: ['copa0', 'copa1', 'copa2', 'copa3'], raio: 1.3 },
  arvoreGrande: { nome: 'Árvore grande', pecas: ['copa4', 'copa5', 'copa6'], raio: 2.3 },
  pinheiro: { nome: 'Pinheiro', pecas: ['pinheiro0', 'pinheiro1', 'pinheiro2', 'pinheiro3'], raio: 1.4 },
  palmeira: { nome: 'Palmeira', pecas: ['palmeira0', 'palmeira1'], raio: 1.2 },
  moita: { nome: 'Moita', pecas: ['moita0', 'moita1', 'moita2'], raio: 0.7 },
  florida: { nome: 'Moita florida', pecas: ['moitaFlor0', 'moitaFlor1', 'moitaFlor2'], raio: 0.9 },
  rocha: { nome: 'Pedra', pecas: ['rochedo0', 'rochedo1', 'pedra0', 'pedra1'], raio: 1.2 },
}
export const VERDES = Object.keys(OBJETOS)
const TIPO_DA_PECA = new Map(Object.entries(OBJETOS).flatMap(([tipo, o]) => o.pecas.map((p) => [p, tipo])))
export const tipoDaPeca = (peca) => TIPO_DA_PECA.get(peca) || null
/** Quanto chão tomam as peças de quintal. */
export const RAIO_DA_PECA = { horta0: 1.5, horta90: 1.5, varal0: 1.3, varal90: 1.3, galinheiro0: 1.5, galinheiro90: 1.5, troncos0: 1, troncos90: 1, carroca: 1.3, barril: 0.5, barraca0: 1.05, barraca1: 1.05, banca: 1.1, poco: 1, chafariz: 2.1, estatua: 1.1, laranjeira: 1.2, caixas: 1.1, sacos: 0.6, cordas: 0.6, rede: 1.1, barrilDePeixe: 0.5, caixoteDePeixe: 0.5, toldo: 1.2, feno: 1.2, banco0: 0.9, banco90: 0.9, lixeira0: 0.4, sedaCinza0: 1.4, sedaAzul0: 1.4, hatchVinho0: 1.4, pesqueiro0: 2.6, veleiro0: 2.4, bote0: 1.5, navio0: 5 }
export const NOME_DA_PECA = { horta: 'Horta', varal: 'Varal', galinheiro: 'Galinheiro', troncos: 'Lenha', carroca: 'Carroça', barril: 'Barril', barraca: 'Barraca', banca: 'Banca', poco: 'Poço', chafariz: 'Chafariz', estatua: 'Estátua', laranjeira: 'Laranjeira', caixas: 'Caixas', sacos: 'Sacos', cordas: 'Cordas', rede: 'Rede de pesca', toldo: 'Toldo', feno: 'Feno', banco: 'Banco', seda: 'Carro', hatch: 'Carro', pesqueiro: 'Barco de pesca', veleiro: 'Veleiro', bote: 'Bote', navio: 'Navio', puxado: 'Puxado', lavoura: 'Roça', mureta: 'Cerca', moinho: 'Moinho' }
export const raioDoObjeto = (o) => (o.w ? Math.hypot(o.w, o.d) / 2 : o.peca === 'moinho' ? 3.2 : (OBJETOS[tipoDaPeca(o.peca)]?.raio ?? RAIO_DA_PECA[o.peca] ?? 1) * (o.tam || 1))

export const MURO_PADRAO = { largura: 2, cadaTorre: 20, quina: 25 }

const vazioDeTudo = { areas: [], ruas: [], casas: [], objetos: [], muros: [], vazios: [], capinados: [] }
export function criarEstado(largura, altura, semente) {
  return { largura, altura, semente, proximo: 1, ...vazioDeTudo, agua: { formas: [], cor: 'mar', ondas: 0.5 }, conhecidas: [], ficha: null }
}

/** Uma área nova com os valores de fábrica do uso dela. */
export function novaArea(estado, p, { uso = 'simples', estilo = 'medieval', cor, pai = null, curva: macia = false, tracado = 'torto', nome, banda = false } = {}) {
  const base = USOS[uso]
  return {
    id: estado.proximo, pai, nome: nome || nomeDoBairro(estado, uso, pai), uso, estilo, cor: cor || ESTILOS[estilo].cores[Math.floor(sorte(estado.semente, estado.proximo, 5) * Math.min(2, ESTILOS[estilo].cores.length))],
    p, curva: macia, tracado, banda, torto: 0.45, folga: 0.5, tamanho: 0.5, semente: Math.floor(sorte(estado.semente, estado.proximo, 9) * 1e6),
    gente: { ...base.gente }, quintal: base.quintal ? { ...base.quintal } : {},
  }
}

const NOMES = {
  simples: ['Vila do Poço', 'Rua de Cima', 'Barro Vermelho', 'Vila das Lavadeiras', 'Três Cercas', 'Pedra Mansa', 'Alto do Galo'], densas: ['Beco Fundo', 'Miolo', 'Sete Escadas', 'Vila Apertada', 'Cortiço Velho'],
  nobre: ['Alto dos Jardins', 'Colina Dourada', 'Passeio Real', 'Mirante'], comercio: ['Mercado', 'Rua das Lojas', 'Feira Velha', 'Praça dos Panos'], oficina: ['Rua dos Ferreiros', 'Bigorna', 'Fornos', 'Serra e Prego'],
  porto: ['Cais Velho', 'Porto Novo', 'Ponta das Redes', 'Doca do Sal'], templo: ['Largo do Templo', 'Sino Grande', 'Colina do Sino'], plantacao: ['Roça Grande', 'Campo do Moinho', 'Trigal', 'Várzea'],
  praca: ['Praça do Chafariz', 'Largo Novo', 'Terreiro'], vazio: ['Descampado', 'Clareira'],
}
function nomeDoBairro(estado, uso, pai) {
  const usados = new Set(estado.areas.map((a) => a.nome))
  const lista = NOMES[uso]
  const comeca = Math.floor(sorte(estado.semente, estado.proximo, 77) * lista.length)
  for (let k = 0; k < lista.length; k += 1) if (!usados.has(lista[(comeca + k) % lista.length])) return lista[(comeca + k) % lista.length]
  return `${lista[comeca]} ${estado.areas.filter((a) => a.uso === uso && a.pai === pai).length + 1}`
}

const contornos = new WeakMap()
/** O contorno que vale: suave quando ela foi desenhada à mão. */
export function contornoDaArea(area) {
  let c = contornos.get(area.p)
  if (!c || c.macia !== area.curva) {
    const linha = area.curva && area.p.length > 2 ? curva([...area.p, area.p[0]], 2).slice(0, -1) : area.p
    const [xs, ys] = [linha.map((v) => v[0]), linha.map((v) => v[1])]
    contornos.set(area.p, (c = { macia: area.curva, linha, caixa: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] }))
  }
  return c.linha
}
export const caixaDaArea = (area) => { contornoDaArea(area); return contornos.get(area.p).caixa }
export function naArea(area, x, y) {
  const c = (contornos.get(area.p)?.macia === area.curva ? contornos.get(area.p) : (contornoDaArea(area), contornos.get(area.p))).caixa
  return x > c[0] && x < c[2] && y > c[1] && y < c[3] && dentroDoContorno(contornoDaArea(area), x, y)
}

/** A área que manda neste ponto: o pedaço antes do bairro, a mais nova antes da velha, e a faixa da rua por último. */
export function areaDoPonto(estado, x, y) {
  let achada = null
  for (let i = estado.areas.length - 1; i >= 0; i -= 1) {
    const a = estado.areas[i]
    if (achada && (a.pai === null || achada.pai !== null) && !(achada.banda && !a.banda)) continue
    if (naArea(a, x, y)) achada = a
  }
  return achada
}
export const areaPeloId = (estado, id) => estado.areas.find((a) => a.id === id) || null
export const bairroDe = (estado, area) => (area && area.pai !== null ? areaPeloId(estado, area.pai) || area : area)
export const pedacosDe = (estado, id) => estado.areas.filter((a) => a.pai === id)

/** A cor que a casa mostra: a dela, se ele escolheu; senão a do bairro. */
export function telhaDaCasa(casa, area) {
  if (casa.telha) return casa.telha
  const cor = CORES[area ? area.cor : 'barro'] || CORES.barro
  return cor.tons[casa.tom % cor.tons.length]
}
export const estiloDaCasa = (casa, area) => casa.estilo || (area ? area.estilo : 'medieval')

export const TABELAS = ['casa', 'objeto', 'rua', 'muro', 'area', 'agua']
const LISTA = { casa: 'casas', objeto: 'objetos', rua: 'ruas', muro: 'muros', area: 'areas' }
export const listaDe = (estado, tipo) => (tipo === 'agua' ? estado.agua.formas : estado[LISTA[tipo]])
export function comLista(estado, tipo, lista) {
  return tipo === 'agua' ? { ...estado, agua: { ...estado.agua, formas: lista } } : { ...estado, [LISTA[tipo]]: lista }
}
export const acharCoisa = (estado, ref) => (ref ? listaDe(estado, ref.tipo)?.find((c) => c.id === ref.id) || null : null)
export const trocarCoisa = (estado, tipo, id, mudar) => comLista(estado, tipo, listaDe(estado, tipo).map((c) => (c.id === id ? mudar(c) : c)))
