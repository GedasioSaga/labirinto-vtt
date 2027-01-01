/**
 * O MAPA QUE USA TUDO (goal de 22/12/2026, `docs/planos/goal-2026-12-22/CONTRATO.md` §9): a aventura `adv_visual`, com três
 * cenas cheias dos campos novos (Torre coberta, Vila a céu aberto, Farol da luz) e a cena Antiga, sem nenhum. Todo valor
 * foge do padrão: campo que se perde na gravação volta diferente, nunca igual por acaso.
 *
 * Os casos moram em `lib/campanhaInteira.idaEVolta.test.ts` (a trava de publicação). Campo novo do mapa ou da aventura
 * entra aqui, na cena do assunto dele.
 */
import { CENARIO_PADRAO } from '../../cenario/catalogo'
import { conjuntoNovo, type ConjuntoSalvo } from '../../conjuntos/conjuntosSalvos'
import { documentoNovo } from '../../documentos/biblioteca'
import { VIVA_DE_FABRICA } from '../agua/viva'
import type { Documento } from '../../documentos/tipos'
import type { ChatEntry } from '../../net/protocol'
import type { CalendarioDaCampanha } from '../../regras/calendario/tipos'
import { AJUSTES_PADRAO, type ArranjoSalvo } from '../../regras/interior/meusArranjos'
import type { Agua, Carimbo, CondicaoPropria, FloorPiece, Light, MapData, Pin, Prop, Region, RegionPoint, Token, Trilho, Wall } from '../../types/map'
import { APARENCIA_PADRAO } from '../../regras/caverna/aparencia'
import { ABISMO, ALTO, CHAO, DESCONHECIDA, LADO_DO_BLOCO, ROCHA, SEM, blocoLiso, gravarBloco } from '../../regras/caverna/malha'
import { TIRADO } from '../../regras/caverna/enfeites'
import { ESCOLHAS_DE_FABRICA } from '../../regras/caverna/pronta/escolhas'
import { deFabrica, deFabricaNoTamanho } from '../../regras/mundo/escolhas'
import { gravarQuintal } from '../../regras/cidade/blocoDoQuintal'
import { TIRADA, comEmVolta, marcarAPeca } from '../../regras/cidade/doLugar/marcas'
import { MARCAS_DO_MOINHO } from '../../regras/cidade/moinho'
import { asObras, cenaDoMapa } from '../../regras/cidade/noMapa'
import type { AtmosferaPorHora } from '../../types/mapa/atmosfera'
import type { AreaDeRaios } from '../../types/mapa/raiosNaArea'
import type { CavernaDoMapa } from '../../types/mapa/caverna'
import type { MundoDaCena } from '../../types/mapa/mundo'
import type { AlturasDoPiso, ManchaDeCelulas, MontanhaDoRelevo } from '../../types/mapa/relevo'
import { moldeDaIntencao, pinoDoMolde } from '../../regras/pinos/molde'
import { celula, gravarMancha } from '../../regras/relevo/celulas'
import { CARA_PADRAO } from '../../regras/relevo/medidas'
import { linhaDaAgua } from '../../regras/relevo/noMapa'
import type { ConstrutorNoMapa } from '../../regras/construtor/guardado'
import type { CidadeDoMapa } from '../../types/mapa/cidade'
import type { ObraDaRua } from '../../types/mapa/cidadeDoMar'
import type { LugarNoMapa } from '../../types/mapa/lugares'
import type { EcoDoMecanismo } from '../../types/mapa/eco'
import type { Estacao } from '../../types/mapa/estacoes'
import type { Trem } from '../../types/mapa/trens'
import { ADVENTURE_VERSION, sceneFileFor, type Adventure } from '../adventure'
import type { CasaDaBarra } from '../barraDoMestre/tipos'
import { REGRAS_DE_FABRICA, type Baralho, type MesaDeCartas } from '../cartas/tipos'
import { porCondicao } from '../condicoes/naFicha'
import { createExploration, encodeExploration, markRings } from '../exploration'
import { buildPin, createEmptyMap } from '../mapFactory'
import { novoCartao, novoPersonagem, type Personagem } from '../personagem'
import { SAVED_EXPLORATION_VERSION, type SavedGroupScene } from '../savedTable'
import { SISTEMA_ONE_PIECE } from '../sistemaOnePiece'

const CASA = 64
const LARGURA = 20 * CASA
const ALTURA = 16 * CASA

export const TORRE = 's_torre'
export const VILA_NOVA = 's_vila_nova'
export const FAROL = 's_farol'
export const ANTIGA = 's_antiga'
export const MUNDO = 's_mundo'

/** Os nomes que só o mestre lê: nenhum pode chegar à jogadora. */
export const NOME_DA_NUVEM = 'Nuvem de veneno'
export const NOME_DO_OLHO = 'Olho do capitão'

function retangulo(x: number, y: number, largura: number, altura: number): RegionPoint[] {
  const [oeste, norte, leste, sul] = [x * CASA, y * CASA, (x + largura) * CASA, (y + altura) * CASA]
  return [{ x: oeste, y: norte }, { x: leste, y: norte }, { x: leste, y: sul }, { x: oeste, y: sul }]
}

function ficha(id: string, nome: string, coluna: number, linha: number, extra: Partial<Token> = {}): Token {
  return { id, characterId: null, name: nome, x: (coluna + 0.5) * CASA, y: (linha + 0.5) * CASA, size: 1, image: null, ...extra }
}

function movel(id: string, mobilia: NonNullable<Prop['mobilia']>, coluna: number, linha: number, extra: Partial<Prop> = {}): Prop {
  return { id, src: '', x: (coluna + 0.5) * CASA, y: (linha + 0.5) * CASA, width: CASA, height: CASA, linkedMapPath: null, mobilia, ...extra }
}

function carimbo(id: string, tipo: string, coluna: number, linha: number, extra: Partial<Carimbo> = {}): Carimbo {
  return { id, tipo, x: (coluna + 0.5) * CASA, y: (linha + 0.5) * CASA, tamanho: CASA, giro: 15, ...extra }
}

function parede(id: string, de: readonly [number, number], ate: readonly [number, number], extra: Partial<Wall> = {}): Wall {
  return { id, x1: de[0] * CASA, y1: de[1] * CASA, x2: ate[0] * CASA, y2: ate[1] * CASA, blocksLight: true, blocksMove: true, door: null, ...extra }
}

function sala(id: string, nome: string, points: RegionPoint[], extra: Partial<Region> = {}): Region {
  return { id, points, tag: 'sala', fillColor: '#5a4a3a', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: nome }, ...extra }
}

// ------------------------------------------------------------------ a Torre: sombra, cobertura, altura, moldura e área presa

/** A dona vê a própria ficha a 3 casas do chão; o jeito e o que ela pode ligar são do guarda. */
export const HEROINA = ficha('t_nara', 'Nara', 4, 12, { characterId: 'p_nara', movimento: { altura: 3 } })

export const GUARDA = ficha('t_guarda', 'Guarda', 6, 12, {
  moldura: { id: 'osso', sai: false },
  movimento: { jeito: 'voar', altura: 2.5, doDono: ['nadar', 'voar'] },
  areas: [
    {
      id: 'area_nuvem',
      nome: NOME_DA_NUVEM,
      cor: '#6fa452',
      forca: 0.55,
      forma: { tipo: 'raio', casas: 2, aDedo: { mais: [{ frente: 3, lado: 1 }], furos: [{ frente: 0, lado: 0 }, { frente: 1, lado: -1 }] } },
      gira: true,
      paredes: true,
      aoEntrar: { ligada: true, tipo: 'dano', dano: 10, condicao: 'envenenado' },
    },
    { id: 'area_olho', nome: NOME_DO_OLHO, cor: '#aa3311', forca: 0.8, forma: { tipo: 'leque', casas: 3 }, secret: true },
  ],
})

/** O muro partido pela porta: os dois pedaços e a porta com a mesma altura. */
const MURO_DA_TORRE: Wall[] = [
  parede('w_muro_1', [2, 8], [6, 8], { alturaDaSombra: 1.25 }),
  parede('w_muro_porta', [6, 8], [7, 8], { alturaDaSombra: 1.25, door: { open: false, locked: false, kind: 'normal' } }),
  parede('w_muro_2', [7, 8], [12, 8], { alturaDaSombra: 1.25 }),
]

const SALA_DO_TRONO = sala('r_trono', 'Sala do trono', retangulo(14, 2, 4, 4), {
  room: { shape: 'rect', name: 'Sala do trono', roof: true, modeloDoTeto: 'palha', corDoTeto: '#9a8155' },
})

export function cenaDaTorre(): MapData {
  return {
    ...createEmptyMap('map_torre', 'Torre', LARGURA, ALTURA, CASA),
    sombras: {
      ligado: true,
      pe: { largura: 0.8, forca: 0.55 },
      sol: { modo: 'fixo', direcao: 210, comprimento: 1.2, desfoque: 0.4, forca: 0.35 },
      fichas: { ligado: false, forca: 0.45 },
      luzes: { ligado: true, forca: 0 },
    },
    coberturas: { telhado: { ligado: true, forca: 85 }, copa: { ligada: true, forca: 90, clareira: 4, esconde: true } },
    movement: { maxStepCells: 7, tokensOccupy: true, terreno: { agua: 2.5, escalar: 3 } },
    efeitosNasFichas: { visao: true, luz: true },
    visualDasFichas: { ligado: true, moldura: 'ferro', grossura: 130, sai: 40, segundaBarra: { ligada: true, recurso: 'sp', soMestre: true } },
    golpes: { quais: 'todos', tamanho: 3 },
    tokens: [HEROINA, GUARDA],
    walls: MURO_DA_TORRE,
    regions: [SALA_DO_TRONO],
    props: [movel('p_estatua', 'armario', 3, 10, { alturaDaSombra: 3.5 })],
    carimbos: [
      carimbo('c_folhas', 'folhas', 2, 14, { alturaDaSombra: 0 }),
      carimbo('c_pedras', 'pedras', 8, 13, { copa: true }),
      carimbo('c_arvore', 'arvore', 10, 14, { copa: false }),
    ],
  }
}

// ------------------------------------------------------------------ a Vila: bordas, interior com estado, em cima, vídeo e fundo

const CADEIRA = movel('p_cadeira', 'cadeira', 4, 9)
/** A cadeira como o estado da sala a deixou. */
export const CADEIRA_QUEIMADA: Prop = { ...CADEIRA, desgaste: 'queimado' }
const BANCO_TIRADO = movel('p_banco', 'bancoCorrido', 6, 9, { width: 2 * CASA })
/** A mesa escondida e o vaso em cima dela: sozinho no ar, o vaso denunciaria a mesa. */
export const MESA_ESCONDIDA = movel('p_mesa_escondida', 'mesa', 9, 12, { secret: true })
export const VASO_DA_ESCONDIDA = movel('p_vaso', 'vaso', 9, 12, { width: CASA / 2, height: CASA / 2, emCima: true })

const CASA_QUEIMADA = sala('r_casa_queimada', 'Casa queimada', retangulo(2, 7, 6, 4), {
  estadoDoInterior: {
    estado: 'queimada',
    forca: 70,
    vez: 2,
    sujeira: false,
    mexidas: [CADEIRA],
    tiradas: [BANCO_TIRADO],
    postas: [{ kind: 'prop', id: 'entulho-1' }, { kind: 'carimbo', id: 'fuligem-1' }],
  },
})

/** TRILHOS (28/12/2026): a linha que a Nara vê, com ponte e nome, e a secreta que a cruza. */
export const NOME_DA_LINHA = 'Rota do contrabando'
const TRILHO_DA_VILA: Trilho = {
  id: 'trilho_da_vila',
  pontos: [{ x: 1 * CASA, y: 14 * CASA }, { x: 4 * CASA, y: 14 * CASA }, { x: 7 * CASA, y: 14.2 * CASA }, { x: 10 * CASA, y: 14 * CASA }],
  tipo: 'metro',
  bitola: 1.2,
  trechos: [{ jeito: 'ponte', de: 0.5, ate: 1.25 }],
}
const TRILHO_SECRETO: Trilho = { id: 'trilho_secreto', pontos: [{ x: 6 * CASA, y: 12 * CASA }, { x: 6 * CASA, y: 15 * CASA }], tipo: 'mina', bitola: 0.6, nome: NOME_DA_LINHA, secret: true }
/** O trem que ela não vê: parado na linha, oculto, com tudo o que o mestre escolheu. */
export const NOME_DO_TREM = 'Cargueiro da fuga'
const TREM_DO_PORTO: Trem = {
  id: 'trem_do_porto', nome: NOME_DO_TREM, trilho: 'trilho_da_vila', pos: 1.5, sentido: -1, velocidade: 7, sozinho: { esperaS: 9 }, secret: true, passa: true, aviso: { antesS: 3, tremor: 25 }, efeitos: { fumaca: 20, apito: 0 },
  vagoes: [{ id: 'vagao_maquina', tipo: 'diesel', cor: '#3f5d73' }, { id: 'vagao_do_ferro', tipo: 'minerio', carga: 'ferro' }, { id: 'vagao_do_oleo', tipo: 'tanque' }],
}
/** O METRÔ E AS ESTAÇÕES (28/12/2026): a composição que passa direto, oculta, com mapa de dentro; a estação que a Nara vê, com a placa, e a oculta. */
const METRO_DA_VILA: Trem = {
  id: 'metro_da_vila', trilho: 'trilho_da_vila', pos: 2, sentido: 1, velocidade: 4, passaDireto: true, secret: true, dentro: 'cena_do_metro_por_dentro', saiAndando: true, viagem: { fundo: 80, balanco: 0 },
  vagoes: [{ id: 'carro_da_ponta', tipo: 'metroPonta', sala: 'sala_do_carro_da_ponta' }, { id: 'carro_da_cauda', tipo: 'metroCauda' }],
}
export const NOME_DA_ESTACAO = 'Largo da Vila'
export const NOME_DA_ESTACAO_OCULTA = 'Parada do contrabando'
const ESTACAO_DA_VILA: Estacao = { id: 'estacao_da_vila', nome: NOME_DA_ESTACAO, trilho: 'trilho_da_vila', pos: 1.5, lado: -1, esperaS: 20, plataforma: 8 }
const ESTACAO_OCULTA: Estacao = { id: 'estacao_oculta', nome: NOME_DA_ESTACAO_OCULTA, trilho: 'trilho_da_vila', pos: 2.5, lado: 1, esperaS: 3, plataforma: 0, secret: true }

/** A CIDADE (P30): o bairro com o nome no teto que o cartão deixa digitar, um lote vazio, uma casa que a Nara vê e outra que ela nunca viu, mexida pelo mestre. Com a praça, a muralha com portão e a zona da População que mora nele (P32). */
export const NOME_DO_BAIRRO = 'Beco dos contrabandistas, entre o cais velho e o velho farol'
/** O morro cavado no canto da vila: uma câmara de 1,5 x 1 quadrado, com um quadrado de pedra em volta. */
const CAVERNA_DA_VILA: CavernaDoMapa = {
  grade: CASA,
  grao: 41,
  aparencia: { rocha: 'arenito', enrugada: 0.35, pedras: 0.2, plantas: 0.65, umidade: 0.45, corDaPedra: '#8a5a3c', corDoChao: '#5d4a33' },
  blocos: [gravarBloco('0,0', Uint8Array.from({ length: LADO_DO_BLOCO * LADO_DO_BLOCO }, (_, q) => {
    const [i, j] = [q % LADO_DO_BLOCO, Math.floor(q / LADO_DO_BLOCO)]
    if (i < 23 || i > 29 || j < 26 || j > 31) return SEM
    return i >= 25 && i <= 27 && j >= 28 && j <= 29 ? CHAO : ROCHA
  }))],
}
/** Um retângulo de células da caverna. */
function manchaDaCaverna(i0: number, j0: number, L: number, A: number): ManchaDeCelulas {
  const mancha = gravarMancha(Array.from({ length: L * A }, (_, k) => celula(i0 + (k % L), j0 + Math.floor(k / L))))
  if (mancha === null) throw new Error('a mancha da caverna saiu vazia')
  return mancha
}
/** A do andar de cima, com os NÍVEIS: um salão mais alto, a fenda, uma ponte e uma rampa, nascida do botão das cavernas prontas. */
const CAVERNA_DO_ANDAR: CavernaDoMapa = {
  ...CAVERNA_DA_VILA, piso: 1, grao: 42, aparencia: { rocha: 'gelo', enrugada: 1, pedras: 0, plantas: 0, umidade: 1, escuro: 0.6, corDoEscuro: '#101820', patamares: 0.75, cogumelos: 0.2, estalagmites: 0 },
  degrau: 1,
  casca: 4,
  enfeites: { plantas: [gravarBloco('0,0', Uint8Array.from({ length: LADO_DO_BLOCO * LADO_DO_BLOCO }, (_, q) => (q % LADO_DO_BLOCO < 8 ? TIRADO : 0)))] },
  blocos: [gravarBloco('0,0', Uint8Array.from({ length: LADO_DO_BLOCO * LADO_DO_BLOCO }, (_, q) => {
    const [i, j] = [q % LADO_DO_BLOCO, Math.floor(q / LADO_DO_BLOCO)]
    if (i > 27 || j > 11) return SEM
    if (i < 2 || i > 25 || j < 2 || j > 9) return ROCHA
    if (i >= 10 && i <= 15) return ABISMO
    return i > 21 ? ALTO : CHAO
  }))],
  // O salão alto que ele mexeu e trancou, e o túnel com a linha dele; embaixo do alto há rocha.
  partes: [{ id: 'p1', que: 'tunel', celulas: manchaDaCaverna(2, 2, 8, 8), linha: [[1, 3], [5, 3]], largura: 4 }, { id: 'p3', que: 'nivel', nivel: ALTO, trancada: true, celulas: manchaDaCaverna(22, 2, 4, 8) }],
  embaixo: [gravarBloco('0,0', Uint8Array.from({ length: LADO_DO_BLOCO * LADO_DO_BLOCO }, (_, q) => {
    const [i, j] = [q % LADO_DO_BLOCO, Math.floor(q / LADO_DO_BLOCO)]
    return j >= 2 && j <= 9 && ((i >= 2 && i <= 9) || (i >= 22 && i <= 25)) ? ROCHA : DESCONHECIDA
  }))],
  ligacoes: [{ id: 'c1', que: 'corda', a: [4.25, 3], b: [8.75, 3], largura: 1, cor: '#8a6a3a' }, { id: 'c2', que: 'rampa', a: [9.5, 3], b: [11.5, 3], largura: 1.5 }],
  pronta: { tipo: 'toca', semente: 7, escolhas: { ...ESCOLHAS_DE_FABRICA, teias: 2 }, pecas: ['p_tocha_da_caverna'], aguas: ['agua_da_caverna'], marca: 11, nasceu: { aparencia: { rocha: 'cinza', enrugada: 0.5, pedras: 0.4, plantas: 0.3, umidade: 0.2, escuro: 0.4 }, degrau: 3, ligacoes: [{ id: 'c1', que: 'corda', a: [4.25, 3], b: [8.75, 3], largura: 1 }], blocos: [gravarBloco('0,0', blocoLiso(ROCHA)), gravarBloco('1,0', blocoLiso(SEM))] } },
}

/** Um retângulo de células do relevo, em quadrados. */
function manchaDe(x: number, y: number, largura: number, altura: number): ManchaDeCelulas {
  const mancha = gravarMancha(Array.from({ length: largura * altura * 4 }, (_, k) => celula(x * 2 + (k % (largura * 2)), y * 2 + Math.floor(k / (largura * 2)))))
  if (mancha === null) throw new Error('a mancha do relevo saiu vazia')
  return mancha
}
/** Dois rios que descem pelo relevo: o que corta a montanha e cai, com o som da queda, e um secreto. */
const RIO_QUE_DESCE: Agua = {
  id: 'agua_que_desce', tipo: 'rio', pontos: [{ x: 38 * CASA, y: 9 * CASA }, { x: 30 * CASA, y: 9 * CASA }, { x: 22 * CASA, y: 10 * CASA }], cor: '#4b87a8', largura: 2, barra: true,
  som: { fonte: 'pronto:agua', volume: 0.6, alcance: 12 },
  ...VIVA_DE_FABRICA,
}
const RIO_SECRETO: Agua = { id: 'agua_rio_secreto', tipo: 'rio', pontos: [{ x: 0, y: 960 }, { x: 1280, y: 960 }], cor: '#4a7f9a', largura: 1, secret: true, ...VIVA_DE_FABRICA }

/** O RELEVO COM ALTURA: uma forma de cada, e o degrau que a Nara pisa. O resto fica longe dela. */
const ALTURAS_DA_VILA: AlturasDoPiso = {
  grade: CASA,
  proximo: 13,
  formas: [
    { id: '1', tipo: 'pincel', sobe: 1, celulas: manchaDe(6, 11, 3, 2) },
    { id: '2', tipo: 'montanha', x: 30, y: 9, raio: 6.5, altura: 8, andares: 2, irregular: 0.35, beira: 'emDegraus', material: 'neve', escadas: true, semente: 77 },
    { id: '3', tipo: 'penhasco', linha: [[22, 20], [30, 21], [38, 20]], lado: -1, altura: 5, fundo: 9, beira: 'aPique', material: 'vulcanica' },
    { id: '4', tipo: 'pincel', sobe: 5, celulas: manchaDe(24, 26, 10, 3) },
    { id: '5', tipo: 'ponte', que: 'corda', a: [28, 20], b: [28, 26.5], largura: 1.5 },
    { id: '6', tipo: 'passagem', que: 'rampa', a: [36, 24], b: [36, 20], largura: 2, de: 0, para: 5 },
    { id: '7', tipo: 'tinta', celulas: manchaDe(24, 27, 2, 1), material: 'gelo' },
    { id: '8', tipo: 'tinta', celulas: manchaDe(28, 27, 2, 1) },
    { id: '9', tipo: 'rio', agua: RIO_QUE_DESCE.id, linha: linhaDaAgua(RIO_QUE_DESCE, CASA), largura: 2 },
    { id: '10', tipo: 'rio', agua: RIO_SECRETO.id, linha: linhaDaAgua(RIO_SECRETO, CASA), largura: 1 },
    // As que o mestre mexeu à mão depois de prontas: os andares dela com contorno próprio, e o penhasco que virou área.
    {
      id: '11', tipo: 'montanha', x: 16, y: 26, raio: 5, altura: 4, andares: 2, irregular: 0.2, beira: 'rochosa', escadas: false, semente: 12, trancada: true, plantas: { arvores: 0, mato: 0.4, pedras: 1 },
      andaresDaMao: [{ voltas: [[[13, 23.5], [19, 23.5], [19, 28.5], [13, 28.5]]], altura: 2, meio: [16, 26, 5] }, { voltas: [[[14.5, 24.5], [18, 24.5], [18, 27.5], [14.5, 27.5]]], altura: 4, daMao: true }],
    },
    { id: '12', tipo: 'penhasco', linha: [[36, 28], [39, 28]], lado: 1, altura: 2, fundo: 4, beira: 'rochosa', area: [[[36, 28], [39, 28], [39, 29.5], [36, 29.5]]] },
  ],
  // Em quadrados: as árvores que ele tirou uma por uma, e as que pôs.
  plantasDaMao: { tira: { arvores: manchaDe(8, 13, 2, 1) }, poe: { pedras: manchaDe(10, 14, 1, 1) } },
  patamares: [{ h: 0, celulas: manchaDe(12, 9, 4, 4), sala: 'r_porao_da_vila' }, { h: 5, celulas: manchaDe(30, 26, 2, 2) }, { semRio: true, celulas: manchaDe(24, 26, 2, 2) }],
  base: 'terra',
  cara: { sombra: 0.8, beiraClara: 0.3, mato: 0.15, arvores: 0, pedras: 0.7, nevoa: 0.6, neveAcimaDe: 7, veLonge: false, corDaPedra: '#8a5a3c' },
}
/** Em cima, um vulcão em erupção, com tudo o que o mestre pode mudar nela. */
const VULCAO_DO_ANDAR: MontanhaDoRelevo = {
  id: '2', tipo: 'montanha', x: 30, y: 20, raio: 7, altura: 6, andares: 3, irregular: 0.45, beira: 'rochosa', escadas: true, material: 'cinza', semente: 31,
  vulcao: {
    cratera: 0.66, fundo: 2, rios: 3, larguraDoRio: 2.5, cinza: 1.6, atividade: 'erupcao', partes: ['agua_do_vulcao'], partesDaMao: ['agua_do_vulcao'], bocaDaMao: [[[28.5, 18.5], [31.5, 18.5], [31.5, 21.5], [28.5, 21.5]]],
    erupcao: { forca: 80, duracao: 20, intervalo: 60, desde: 1_767_000_000_000, corDaFumaca: '#333333', tempoDaMarca: 12, longe: false, dano: true, quantoDano: 5, umaVez: true },
  },
}
const ALTURAS_DO_ANDAR: AlturasDoPiso = {
  piso: 1,
  grade: CASA,
  proximo: 3,
  formas: [
    { id: '1', tipo: 'pincel', sobe: -2, celulas: manchaDe(2, 2, 3, 3) },
    VULCAO_DO_ANDAR,
  ],
  cara: CARA_PADRAO,
}

const CIDADE_DA_VILA: CidadeDoMapa = {
  grade: CASA,
  proximo: 9,
  bairros: [{
    id: 1, nome: NOME_DO_BAIRRO, contorno: [[0, 0], [20, 0], [20, 13], [0, 13]], semente: 5150, escolhas: { aperto: 0.4, torto: 0.2, tamanho: 0.5, becos: true, patio: false, praca: true }, paleta: 'ardosia',
    vazios: [[9, 3, 0, 3, 3]], ruasDele: [['rua_do_bairro', 2, '1x2y']], praca: { x: 10.5, y: 6, raio: 5 }, quemMora: { zona: 'zona_do_cais', porCasa: 50 },
  }],
  muralhas: [{
    id: 6, p: [[1, 14.5], [11, 14.5]], fechada: false, largura: 1.6, cadaTorre: 22, quina: 35,
    pecas: [[1, 1, 14.5, 0, 3.4, 3.4], [0, 3.5, 14.5, 0, 5, 1.6], [2, 7, 14.5, 0, 2, 1.6], [0, 9.5, 14.5, 0, 3, 1.6]],
    portoes: [['portao_da_vila', 7, 14.5, 6, 2]],
  }],
  casas: [[3, 1.8, 11.4, 0, 0, 2, 4, 1, 0], [4, 18, 2.5, 1.57, 1, 1, 0, 1, 2]],
  // A casa que o mestre abriu, com o telhado posto de volta para ele, e que a mesa já viu por dentro.
  abertas: [{ c: [5, 14, 9, 0, 0, 1, 0, 1, 0], sala: 'casa_aberta_da_vila', jaEstavam: ['placa_da_vila'], telhado: 'fechado', mostrada: true }],
  quintal: gravarQuintal([{ tipo: 'objeto', peca: 'poco', x: 3.9, y: 10.6, giro: 0, tam: 1 }]),
}

export function cenaDaVilaNova(): MapData {
  return {
    // Em quadrados: o relevo é uma malha do mapa inteiro.
    ...createEmptyMap('map_vila_nova', 'Vila nova', 40, 30, CASA),
    background: { type: 'image', src: 'data:image/webp;base64,UklGRg==' },
    fundoDoJogador: { ligado: true },
    bordas: {
      semente: 4242,
      beira: { ligado: true, valor: 70, folhas: false },
      parede: { ligado: true, valor: 55, teias: false },
      encontro: { ligado: true, valor: 65, texturas: { grama: 'quebrada', conves: 'reta' } },
      margem: { ligado: false, valor: 40, pedras: false },
    },
    // O terreno vazio é "ligado, com os padrões": tem de voltar vazio, não sumir.
    movement: { terreno: {} },
    aguas: [
      { id: 'agua_rio', tipo: 'rio', pontos: [{ x: 0, y: 160 }, { x: 640, y: 192 }, { x: 1280, y: 160 }], cor: '#4a7f9a', largura: 1.5 },
      RIO_SECRETO,
      RIO_QUE_DESCE,
      { id: 'agua_da_caverna', tipo: 'lago', pontos: [{ x: 128, y: 640 }, { x: 320, y: 640 }, { x: 320, y: 768 }], cor: '#c65a28', liquido: 'lava', barra: true, daCaverna: true, margemMolhada: 70, brilhoDaLava: 55, dano: { ligado: true, quanto: 7, aCadaS: 15 }, ilhas: [[200, 660, 240, 660, 240, 690, 200, 690]] },
      { id: 'rio_da_caverna', tipo: 'rio', pontos: [{ x: 128, y: 900 }, { x: 420, y: 900 }], cor: '#2f6670', largura: 1, daCaverna: true, cai: true, veios: 50, beiraQuebrada: 40, nevoaDaQueda: 30, som: { fonte: 'pronto:cachoeira', volume: 0.6, alcance: 12 } },
    ],
    trilhos: [{ ...TRILHO_DA_VILA, nome: 'Linha do porto' }, TRILHO_SECRETO],
    trens: [TREM_DO_PORTO, METRO_DA_VILA],
    estacoes: [ESTACAO_DA_VILA, ESTACAO_OCULTA],
    cidade: CIDADE_DA_VILA,
    cavernas: [CAVERNA_DA_VILA, CAVERNA_DO_ANDAR],
    alturas: [ALTURAS_DA_VILA, ALTURAS_DO_ANDAR],
    tokens: [ficha('t_nara', 'Nara', 5, 12, { characterId: 'p_nara' }), ficha('t_guarda_da_ponte', 'Guarda da ponte', 27.5, 23, { naPonte: '5' })],
    regions: [CASA_QUEIMADA, sala('r_porao_da_vila', 'Porão', retangulo(12, 9, 4, 4), { custoDeAndar: 1.5 })],
    props: [
      movel('p_mesa', 'mesa', 3, 8),
      movel('p_caveira', 'cranio', 3, 8, { width: CASA / 2, height: CASA / 2, emCima: true }),
      CADEIRA_QUEIMADA,
      movel('entulho-1', 'monteDeEntulho', 6, 8),
      movel('p_tocha_da_caverna', 'tochaDeParede', 9, 8, { daCaverna: true, luz: { cor: '#88ccff', alcance: 6.5, forca: 0.7 } }),
      MESA_ESCONDIDA,
      VASO_DA_ESCONDIDA,
      { id: 'p_cachoeira', src: '', x: 640, y: 480, width: 128, height: 128, linkedMapPath: null, video: { midia: `midia:${'e'.repeat(64)}.webm`, pausadoEm: 2.5, opacidade: 0.8 } },
      { id: 'p_fogueira_filmada', src: '', x: 832, y: 480, width: 128, height: 128, linkedMapPath: null, video: { midia: `midia:${'f'.repeat(64)}.mp4` } },
    ],
    carimbos: [carimbo('fuligem-1', 'fuligem', 5, 8)],
  }
}

// ------------------------------------------------------------------ o Farol: luz viva, forma da luz e a janela de perto

export const LAMPADA: Light = { id: 'l_lampada', x: 6.5 * CASA, y: 6.5 * CASA, radius: 5 * CASA, color: '#ffcc88', intensity: 0.8, forma: { claro: 40, cone: 90, giro: 45 }, ritmo: { tipo: 'redemoinho', velocidade: 'lenta', forca: 40 } }
const JANELA_DO_FAROL = parede('w_janela', [3, 5], [5, 5], { blocksLight: false, janela: true, janelaDePerto: 3 })
export const PORTA_SECRETA = parede('w_porta_secreta', [5, 5], [6, 5], { door: { open: false, locked: false, kind: 'normal', secret: true } })

/** O ECO DO MECANISMO (27/12/2026): ligado na manivela, com tudo o que o mestre escolhe; desligado na alavanca, com a frase guardada. */
export const FRASES_DO_ECO = {
  manivela: { semLugar: true, frase: 'A corrente estica e algo responde longe', alcance: 20, oQue: 'A pedra raspou', poeira: 0.4, tremor: 0, som: 0.5, npcs: true },
  alavanca: { desligado: true, semPerto: true, frase: 'Algo cede atrás do muro' },
} as const satisfies Record<string, EcoDoMecanismo> // as const: as frases são os literais que o recorte não pode levar
/** O AVISO DE QUE DÁ PARA USAR (23/12/2026): o da cena, o da manivela já usada e o da alavanca, que diz "Nada". */
export const MANIVELA_COM_AVISO: Prop = {
  ...movel('p_manivela', 'manivelaDeValvula', 5, 7),
  automacao: { quem: 'sozinho', soDePerto: true, deNovo: 'repete', travaS: 0, efeitos: [{ ligado: true, tipo: 'avisar', alvo: '', valor: 'quemTocou', frase: 'A lâmpada range.' }] },
  avisoDeUso: { jeito: 'ambos', cor: '#7cc8ff', perto: 4, someDepois: true },
  avisoUsado: true,
  eco: FRASES_DO_ECO.manivela,
}
/** O COFRE COM SENHA (23/12/2026): os dois tipos de fechadura, com tudo o que o mestre escolhe e o erro que já houve. */
export const COFRE_COM_SENHA: Prop = {
  ...movel('p_cofre', 'cofre', 7, 8),
  conteudo: {
    itens: [{ item: { itemId: 'i_mapa', nome: 'Mapa do tesouro' }, quantidade: 1 }],
    moedas: 45,
    armadilha: { tipo: 'cobra', dano: 4, efeito: 'Envenenado', turnos: 5, porVez: 2 },
    documentos: ['doc_do_cofre'],
    fechadura: { tipo: 'senha', dificuldade: 'dificil', senha: 'farol1887', dica: 'O ano da lâmpada', travaApos: 4, travaS: 90, erros: 2 },
  },
}
export const COFRE_DE_DISCO: Prop = {
  ...movel('p_cofre_de_disco', 'cofre', 8, 8),
  conteudo: { itens: [], moedas: 0, armadilha: null, minigame: false, fechadura: { tipo: 'cofre', dificuldade: 'facil', combinacao: [18, 8, 37], travaApos: 5, travaRodadas: 2 } },
}
export const ALAVANCA_SEM_AVISO: Pin = { ...buildPin('pin_alavanca', { x: 6 * CASA, y: 7 * CASA }, 'alavanca'), portaLigada: PORTA_SECRETA.id, avisoDeUso: { jeito: 'nada' }, eco: FRASES_DO_ECO.alavanca }

/** O pino por intenção (31/12/2026) com tudo o que ele guarda: a cara trocada, a regra do mestre e o andamento da Nara. */
const TESOURO_NO_FAROL = ((): Pin => {
  const base = pinoDoMolde(moldeDaIntencao('tesouro'), 'pin_tesouro', { x: 9 * CASA, y: 6 * CASA })
  return {
    ...base,
    nome: 'Baú do faroleiro',
    description: 'A tampa está inchada de sal.',
    // A animação de lugar (31/12/2026) com todas as escolhas trocadas.
    cenario: {
      ...CENARIO_PADRAO, quando: 'sempre', duracaoS: 4.2,
      lugar: { animacao: 'tocha-na-caverna', linha: 'Debaixo da escada', texto: true, forca: 1.4, cor: '#c99a3c', letreiro: 'brasa', particulas: 1.6, volume: 0.5, camera: 'cima', volta: 'inteira' },
    },
    ...(base.estilo === undefined ? {} : { estilo: { ...base.estilo, forma: 'cristal', material: 'vidro', icone: 'chave', semSombra: true } }),
    regra: { ...base.regra, lembrete: 'O mapa está no fundo falso', grupo: 'segredos', soPara: ['p_nara'], escondido: { casas: 3 }, depois: 'lembranca', pedeItem: 'Chave de latão' },
    mesa: { acharam: ['p_nara'], abriram: ['p_nara'], destrancado: true, notas: { p_nara: 'Voltar com a chave' } },
  }
})()

/** A cidade com mar (30/12/2026): a terra dentro do mar, a ponte e o cais, um armazém, as luzes, o que o cartão sabe da ilha e o que o mestre
 * escolheu. Fica na areia de ferro e tem o que é da capital: as escolhas, um templo com o nome escondido, o que está de pé nele e o aqueduto. */
const MAR_DO_FAROL: Agua = {
  id: 'mar_do_farol', tipo: 'mar', cor: '#3f7f9a', corPronta: 'mar', reto: true, barra: true, pontos: [{ x: 0, y: 0 }, { x: 1280, y: 0 }, { x: 1280, y: 320 }, { x: 0, y: 320 }],
  ilhas: [[64, 64, 320, 64, 320, 256, 64, 256], [640, 64, 900, 64, 900, 256, 640, 256]], bancos: [[56, 56, 328, 56, 328, 264, 56, 264]],
}
const SO_A_COSTA: CidadeDoMapa = {
  grade: CASA, proximo: 6,
  // O que o mestre mexeu à mão (01/01/2027): uma árvore e as plantas em volta de um bairro tiradas, e um moinho virado e parado.
  tirado: comEmVolta(marcarAPeca(undefined, [2.5, 2.5], 'arvores', TIRADA), 1, true),
  moinhos: { vento: 0.6, tamanho: 1, lugares: [[3, 15, 9, 0.8, 1.2, MARCAS_DO_MOINHO.parado]] },
  bairros: [{ id: 1, nome: 'Cais velho', contorno: [[1.5, 1.5], [4.5, 1.5], [4.5, 3.5], [1.5, 3.5]], semente: 77, escolhas: { aperto: 0.6, torto: 0.2, tamanho: 0.5, becos: false, patio: false }, paleta: 'barro', vazios: [], ruasDele: [], classe: 'nobres' }],
  casas: [[2, 12, 2.5, 0, 12, 0, 1, 1, 0]],
  quintal: gravarQuintal([{ tipo: 'objeto', peca: 'bote90', x: 5.6, y: 2.5, giro: 0, tam: 1 }]),
  mar: { agua: MAR_DO_FAROL.id, navio: true, barcos: 7, mata: 0.8, rochas: 0.25, terras: [{ x: 12, y: 2.5, r: 3.5, forma: 'lua', giro: 0.3, k: 4, tem: 'farol' }] },
  luzes: 0.45,
  imperio: { estilo: 'oriental', muralhas: 2, avenida: 'cruz', monumentos: 9, quais: 'templo+arena', tamanho: 120, aqueduto: true, canal: false, mata: 0.3, riqueza: 0.4, bandeiras: 0.7, bandeira: 'azul' },
  monumentos: [{ id: 4, tipo: 'templo', x: 9, y: 13, giro: 0.5, w: 7, d: 6, nome: 'Templo do Farol', nomeEscondido: true }],
  aquedutos: [{ id: 5, p: [[2, 18], [14, 18]], largura: 2 }],
  terreno: { qual: 'ferro', dunas: 0.7, invade: 0.2, oasis: 0.5, plantas: 0.6, ossadas: 0.1, espinhos: 0.8, imas: 0.3, brilho: 0.9, ferrugem: 0.4 },
}
/** O Construtor de cidade (31/12/2026), só do mestre: a casa com a loja e quem mora nela, a beira pintada, a praça, a planta e a rua com nome. */
export const SEGREDOS_DO_CONSTRUTOR = { casa: 'Casa do faroleiro', pessoa: 'Dona Firmina', rua: 'Ladeira do Sal', praca: 'Largo das Redes', nota: 'Esconde a chave no poço', veio: 'Bento Maré' } as const // as const: os nomes são os literais que o recorte não pode levar
const CONSTRUTOR_DO_FAROL: ConstrutorNoMapa = {
  dados: {
    versao: 1, largura: LARGURA, altura: ALTURA, semente: 77, proximo: 20,
    tabelas: {
      ruas: [{ id: 10, p: [[1, 4], [6, 4]], tipo: 'pedra', largura: 2, chao: 'paralelepipedo', travessia: 'auto', faixas: { e: [[0, 0.5, 11, 0]], d: [] }, nome: SEGREDOS_DO_CONSTRUTOR.rua }],
      zonas: [
        { id: 1, tipo: 'nobre', nome: 'Cais velho', estilo: 'medieval', cores: 'barro', andares: [1, 3], tamanho: 0.5, aperto: 0.6, quintal: 0.4, semente: 77, gente: { porCasa: [2, 5], contava: 50, oficios: { pescador: 3 }, riqueza: 0.8 }, verde: 0.6, torto: 0.2, p: [[1.5, 1.5], [4.5, 1.5], [4.5, 3.5], [1.5, 3.5]], curva: false, tracado: 'torto', ordem: 1 },
        { id: 11, tipo: 'comercio', nome: '', estilo: 'costeiro', cores: 'branca', andares: null, tamanho: 0.5, aperto: 0.5, quintal: 0.5, semente: 5, gente: null },
      ],
      casas: [{ id: 2, rua: 10, lado: 'e', t: 0.3, x: 12, y: 2.5, giro: 0, w: 2, d: 2, q: 1, zona: 1, uso: 'nobre', semente: 9, mao: true, trancada: true, aberta: false, andares: 2, telhado: { forma: 'duas', cor: '#8a5a44', material: 'telhas', atraves: false, chamine: true, mansarda: false, h: 1 }, loja: 'taverna', ponto: 'pin_taverna', nome: SEGREDOS_DO_CONSTRUTOR.casa, pessoas: { semente: 31, quantos: 1, mudou: { 0: { nome: SEGREDOS_DO_CONSTRUTOR.pessoa, ela: true, idade: 62, sai: 6, nota: SEGREDOS_DO_CONSTRUTOR.nota } }, fora: ['3'], vieram: { '9.1': { nome: SEGREDOS_DO_CONSTRUTOR.veio, ela: false, oficio: 'pescador', jeito: 'calado', idade: 30, sai: 5, volta: 17 } } } }],
      areas: [{ id: 12, tipo: 'praca', p: [[7, 7], [10, 7], [10, 10], [7, 10]], semente: 4, meio: 'fonte', barracas: true, nome: SEGREDOS_DO_CONSTRUTOR.praca }],
      aguas: [{ id: 13, qual: 'terra', faz: 'terra', p: [[1, 1], [5, 1], [5, 4]], folga: 0, beira: 'falesia', ordem: 1 }], obras: [{ id: 14, feitio: 'pier', p: [[2, 4], [2, 6]], largura: 1, chao: 'terra-batida', reta: true }], muros: [],
      plantas: [{ id: 15, grupo: 'arvore', peca: 'copa1', x: 8, y: 8, giro: 0.2, tam: 1, r: 0.8, mao: true }], npcs: [{ id: 16, nome: 'Seu Tonho', oficio: 'pescador', ela: false, jeito: 'calado', casa: 2 }],
    },
  },
  elo: { pecas: [[10, 'rua_da_ponte', 'a1'], [14, 'rua_do_cais', 'b2']], aguas: [[13, MAR_DO_FAROL.id, 0, 'c3']], pracas: [], bairros: [[1, 'd4']], muros: [], nascidos: [] },
  marca: '9.zz',
}
const CIDADE_DA_COSTA: CidadeDoMapa = { ...SO_A_COSTA, construtor: CONSTRUTOR_DO_FAROL, ...asObras(cenaDoMapa({ ...createEmptyMap('map_farol', 'Farol', LARGURA, ALTURA, CASA), cidade: SO_A_COSTA })) }
const obraDoFarol = (id: string, pontos: readonly RegionPoint[], obra: ObraDaRua): FloorPiece => ({
  id, op: 'add', material: 'cascalho', rua: true, soPintura: true, modifiers: {}, shape: { kind: 'corridor', points: pontos.map((p) => ({ ...p, width: 128 })) }, obra,
})
const PONTE_DO_FAROL = obraDoFarol('rua_da_ponte', [{ x: 200, y: 160 }, { x: 760, y: 160 }], { travessia: 'pedra', deAntes: 'auto', trechos: [['pedra', 110, 450]] })
const CAIS_DO_FAROL = obraDoFarol('rua_do_cais', [{ x: 64, y: 256 }, { x: 320, y: 256 }], { feitio: 'cais', mar: -1, trechos: [['cais', 0, 256]] })

/** A atmosfera (31/12/2026): a de sempre com o que o mestre mexeu e o que muda no jogo, e outra só para a noite. */
const ATMOSFERA_DO_FAROL: AtmosferaPorHora = {
  sempre: { pronta: 'tempestadeRoxa', ajustes: { forca: 1.2, corDaNevoa: '#8090a0', alturaDaNevoa: 'acima', raiosPorMinuto: 11 }, onde: 'mestre', jogo: { visao: 0.6, escuro: true, passo: 2.5, raioFere: { dano: 9, casas: 2 } } },
  noite: { pronta: 'aurora' },
}
/** O mapa do mundo (31/12/2026): um planeta com tudo o que o mestre pode desenhar, trocar, esconder e andar. */
const PLANETA: MundoDaCena = {
  semente: 1_884, estilo: 'atlas', pele: 777_001,
  escolhas: { ...deFabricaNoTamanho('mundi'), reinos: 9, borda: 'leste', marInterior: true, redemoinho: false, sotaque: 'norte', largura: 21_000 },
  ligas: { grade: true, navios: false },
  gestos: [
    { tipo: 'terra', pts: [160, 160, 230, 190], raio: 60 }, { tipo: 'clima', pts: [700, 640], raio: 40, bioma: 'deserto' }, { tipo: 'fronteira', reino: 2, pts: [900, 700], raio: 60 },
    { tipo: 'serra', id: 'serra-dele-1', pts: [900, 500, 1000, 540], largura: 46, altura: 0.8 }, { tipo: 'rio', pts: [940, 560, 930, 700] }, { tipo: 'lago', x: 820, y: 600, raio: 34, a: 0.6 },
    { tipo: 'ilha', x: 260, y: 1180, raio: 70 }, { tipo: 'vulcao', id: 'vulcao-dele-1', x: 1040, y: 860, raio: 70 }, { tipo: 'lugar', id: 'lugar-dele-1', qual: 'fortaleza', x: 760, y: 700 },
    { tipo: 'mover', id: 'lugar-dele-1', x: 764, y: 708 }, { tipo: 'tirar', id: 'vulcao-dele-1' }, { tipo: 'unir', a: 1, b: 3 }, { tipo: 'separar', x: 1200, y: 700 },
    { tipo: 'pedaco', qual: 'ilha', k: 41_210, x: 1_500, y: 320, raio: 36, escala: 1.25, copia: true }, { tipo: 'pedaco', qual: 'lago', k: 222_105, x: 900, y: 610, raio: 14, escala: 1, fora: true }, { tipo: 'mata', id: 'regiao-mata-2', x: 1_020, y: 640, raio: 90, escala: 0.8, bioma: 'selva' },
  ],
  soltos: [{ id: 'navio-0', qual: 'navio', x: 300.5, y: 900, escala: 1.4 }, { id: 'monstro-dele', qual: 'monstro', x: 180, y: 420, escala: 0.7 }],
  nomes: { titulo: 'O mundo do farol', 'lugar-dele-1': 'Forte da Maré' }, reinos: { 2: { cor: '#aa3322', tema: 'fogo' } }, pecas: { rosa: { x: 300, y: 310 } },
  segredos: { 'lugar-dele-1': true }, notas: { 'lugar-dele-1': 'O mapa verdadeiro está aqui.' }, brasoes: { 2: 'data:image/webp;base64,UklGRg==' },
  conhecido: [{ tipo: 'abriu', pts: [760, 700], raio: 120 }, { tipo: 'reino', id: 2 }, { tipo: 'andou', pts: [760, 700, 800, 720], raio: 64 }], grupo: { x: 800, y: 720 }, minutos: 4_320, faixa: 80, ritmo: { pe: 28, carroca: 36 },
  pinos: { 'lugar-dele-1': 'pin_do_forte' }, sementesDasCidades: { 'lugar-dele-1': 4_321 },
  consulta: true, visitado: true, ritmoDosVeiculos: { t_no_mundo: 210 },
  transporte: { ficha: 't_no_mundo', modo: 'navio', arte: 'data:image/webp;base64,UklGRk5BVklP', frente: 90, rumo: 45, escondido: true },
}
/** Os raios numa área (31/12/2026): as três formas, com cada escolha numa delas. */
const AREAS_DO_FAROL: AreaDeRaios[] = [
  { id: 'raios_no_mar', forma: { tipo: 'retangulo', x: 64, y: 64, largura: 320, altura: 192 }, porMinuto: 30, forca: 0.4, duraS: 90, soNosAltos: true },
  { id: 'raios_no_farol', forma: { tipo: 'circulo', x: 640, y: 512, raio: 160 }, porMinuto: 6, forca: 1, fere: { dano: 12, casas: 2 }, semSom: true },
  { id: 'raios_no_terraco', piso: 1, forma: { tipo: 'mao', pontos: [{ x: 0, y: 0 }, { x: 128, y: 32 }, { x: 64, y: 160 }] }, porMinuto: 12, forca: 0.9 },
]
export const NOME_DA_ATMOSFERA_GUARDADA = 'O dia em que o farol apagou'

/** O frostpunk (31/12/2026): o gerador com o calor da ficha, a neve no telhado e o lugar pronto com a neve e o calor que o mestre pediu. */
const GERADOR_DO_FRIO = movel('p_gerador_do_frio', 'geradorCentral', 14, 3, { mobiliaVersao: 'baixo', efeitos: { calor: { valor: 7 } } })
const CASA_NEVADA = sala('r_casa_nevada', 'Casa nevada', retangulo(11, 6, 3, 3), { room: { shape: 'rect', name: 'Casa nevada', telhado: { forma: 'duasAguas', neve: 45 } } })
const LUGAR_DO_FRIO: LugarNoMapa = {
  id: 'lugar_do_frio', tipo: 'postoNaNevasca', tamanho: 'pequeno', cor: 'azul', entrada: 1, gente: 'pouca', semente: 77, estado: 'parada', hora: 'noite', neve: 'pouca', calor: 7,
  x: 11 * CASA, y: 2 * CASA, largura: 6 * CASA, altura: 8 * CASA, pecas: [{ tipo: 'sala', id: 'r_casa_nevada' }, { tipo: 'objeto', id: 'p_gerador_do_frio' }],
}

/** Uma cena pronta na lista, com tudo o que só ela guarda. */
const CENA_DA_COSTA: LugarNoMapa = {
  id: 'cena_da_costa', tipo: 'baseDeTransmissao', tamanho: 'medio', cor: 'vinho', entrada: 0, gente: 'media', semente: 31, hora: 'noite', nome: 'Vigia da costa', dentro: ['lugar_do_frio'], pos: ['fundo', 'hora', 'ar'], cresceu: { de: [30, 20], para: [60, 46] },
  x: 2 * CASA, y: 2 * CASA, largura: 60 * CASA, altura: 46 * CASA, pecas: [{ tipo: 'agua', id: 'mar_do_farol' }, { tipo: 'risco', id: 'risco_da_costa' }],
}

export function cenaDoFarol(): MapData {
  return {
    ...createEmptyMap('map_farol', 'Farol', LARGURA, ALTURA, CASA),
    luzViva: { realce: { ligado: true, valor: 45 }, brilho: { ligado: false, valor: 35 }, janelas: { ligado: true, valor: 80 }, anoitecer: { ligado: true, valor: 8 } },
    tokens: [ficha('t_nara', 'Nara', 5, 8, { characterId: 'p_nara' })],
    atmosfera: ATMOSFERA_DO_FAROL,
    areasDeRaios: AREAS_DO_FAROL,
    walls: [JANELA_DO_FAROL, PORTA_SECRETA],
    lights: [LAMPADA],
    avisosDeUso: { jeito: 'contorno', cor: '#8fd694', perto: 2, someDepois: true },
    props: [MANIVELA_COM_AVISO, COFRE_COM_SENHA, COFRE_DE_DISCO, GERADOR_DO_FRIO],
    regions: [CASA_NEVADA],
    lugares: [LUGAR_DO_FRIO, CENA_DA_COSTA],
    pins: [ALAVANCA_SEM_AVISO, TESOURO_NO_FAROL],
    pinosDoMapa: { grupos: { segredos: { oculto: true }, comercio: { semEles: true } }, semMontes: true },
    trilhasDePinos: [{ id: 'trilha_do_farol', nome: 'As luzes do farol', cor: '#4d8a93', mostrar: 'conta', passos: [{ pinId: ALAVANCA_SEM_AVISO.id, n: 2 }, { pinId: TESOURO_NO_FAROL.id, n: 3 }] }],
    // O mato na beira só desta água, desta trilha, deste caminho e das pintadas (24/12/2026).
    bordas: { beira: { ligado: true, valor: 50 }, pintada: { ligado: false, valor: 50 } },
    cidade: CIDADE_DA_COSTA,
    ambiente: { tempestadeDeFerro: { ligada: true, forca: 0.7, velocidade: 0.2, faiscas: 0.9 } },
    aguas: [MAR_DO_FAROL, { id: 'agua_do_farol', tipo: 'lago', cor: '#3b4c3c', corPronta: 'esgoto', pontos: [{ x: 960, y: 960 }, { x: 1152, y: 960 }, { x: 1152, y: 1152 }], mato: { ligado: false, valor: 50 } }],
    floor: [PONTE_DO_FAROL, CAIS_DO_FAROL, { id: 'f_trilha', op: 'add', material: 'terra', borda: 0.4, soPintura: true, modifiers: {}, shape: { kind: 'corridor', points: [{ x: 0, y: 1216, width: 64 }, { x: 640, y: 1216, width: 64 }] }, mato: { ligado: true, valor: 85, pedras: false, semente: 909 } }],
    drawings: [{ id: 'd_caminho', kind: 'path', points: [{ x: 0, y: 1088 }, { x: 640, y: 1088 }], color: '#8a6a45', width: 48, mato: { ligado: true, valor: 20, capim: false, folhas: false } }],
  }
}

export function cenaDoMundo(): MapData {
  return { ...createEmptyMap('map_mundo', 'Mapa do mundo', 57, 40, 36), mundo: PLANETA, tokens: [ficha('t_no_mundo', 'Caravana', 4, 4)] }
}

/** Nada de novo: a prova de que a cena de antes continua gravando o arquivo de antes. */
export function cenaAntiga(): MapData {
  return {
    ...createEmptyMap('map_antiga', 'Antiga', LARGURA, ALTURA, CASA),
    tokens: [ficha('t_velho', 'Velho', 3, 3)],
    // Já presa à sala, como a abertura do app a deixa: regravar tem de dar o mesmo texto.
    walls: [parede('w_antiga', [2, 2], [6, 2], { regionId: 'r_antiga', regionEdgeIndex: 0 })],
    regions: [sala('r_antiga', 'Salão', retangulo(2, 2, 4, 4))],
    props: [movel('p_antigo', 'mesa', 4, 4)],
    lights: [{ id: 'l_antiga', x: 256, y: 256, radius: 192, color: '#ffcc88', intensity: 0.8 }],
  }
}

// ------------------------------------------------------------------ as fichas: a condição que mexe na ficha e a mecânica 17

export const CONDICAO_NA_FICHA: CondicaoPropria = {
  id: 'cond_encolhido',
  nome: 'Encolhido',
  cor: '#8a5acf',
  simbolo: 'olho',
  naFicha: { visao: 2.5, tamanho: 0.5, luz: { cor: '#66ccff', alcanceEmCasas: 3, forca: 0.6, crepita: true } },
}

/** A habilidade com tudo o que pede a versão 17: a área a dedo, o poupar, a zona que gira e para na parede, e o visual. */
export const MECANICA_17 = {
  versao: 17,
  acao: 'completa',
  custos: [],
  limite: {},
  alvo: { quem: 'inimigos', forma: { tipo: 'raio', casas: 2, aDedo: { mais: [{ frente: 3, lado: 0 }], furos: [{ frente: 1, lado: -1 }], so: true } }, poupa: 3 },
  teste: { tipo: 'naoErra' },
  efeitos: [{ tipo: 'zona', rodadas: 3, presa: 'quemUsa', pegas: [{ quem: 'inimigos', condicao: { nome: 'Lento', turnos: 1 } }], gira: true, paredes: true }],
  visual: { tipo: 'flecha', cor: '#c94f2f', tamanho: 3, velocidade: 'rapida' },
}

function fichaDaNara(): Personagem {
  const base = novoPersonagem(SISTEMA_ONE_PIECE, 'jogador', 'Nara')
  const comHabilidade: Personagem = {
    ...base,
    id: 'p_nara',
    recursos: { ...base.recursos, hp: 120, sp: 35 },
    maximos: { ...base.maximos, hp: 200, sp: 60 },
    abas: { ...base.abas, habilidades: [{ ...novoCartao('Chuva de flechas'), id: 'cart_chuva', mecanica: MECANICA_17 }] },
  }
  return porCondicao(comHabilidade, { condId: CONDICAO_NA_FICHA.id, duracao: 2 }, [CONDICAO_NA_FICHA], () => 'posta_encolhido')
}

// ------------------------------------------------------------------ a aventura: calendário, barra, cartas, arranjo e a névoa do grupo

const CALENDARIO: CalendarioDaCampanha = {
  meses: [{ nome: 'Brumas', dias: 28 }, { nome: 'Marés', dias: 31 }, { nome: 'Cinzas', dias: 25 }],
  semana: ['Vela', 'Âncora', 'Leme', 'Corda', 'Porto'],
  luas: [
    { id: 'lua_branca', nome: 'Alva', ciclo: 28, deslocamento: 5, cor: '#e0e8ff' },
    { id: 'lua_rubra', nome: 'Rubra', ciclo: 41, deslocamento: 12, cor: '#c0504a' },
  ],
  estacoes: [
    { nome: 'Cheia', mes: 0, dia: 10, cor: '#4a8f6b', nascer: 330, por: 1140 },
    { nome: 'Seca', mes: 2, dia: 3, cor: '#c98f3a', nascer: 420, por: 1020 },
  ],
  inicio: { ano: 1522, mes: 1, dia: 9, semana: 3 },
  sufixoDoAno: ' da Terceira Era',
  mudaALuz: true,
  forcaDaLua: 0.3,
  dataParaTodos: true,
}

/** Uma casa de cada ação, na ordem da barra (a leitura devolve nela). */
const BARRA: CasaDaBarra[] = [
  { pagina: 0, casa: 0, nome: 'Trovão', acao: { tipo: 'som', somId: 'som_trovao' } },
  { pagina: 0, casa: 4, nome: 'Farol', acao: { tipo: 'cena', cenaId: FAROL } },
  { pagina: 0, casa: 9, nome: 'Nara', acao: { tipo: 'personagem', personagemId: 'p_nara' } },
  { pagina: 1, casa: 2, nome: 'Guarda', acao: { tipo: 'peca', cenaId: TORRE, peca: 'ficha', id: GUARDA.id } },
  { pagina: 3, casa: 7, nome: 'Alavanca', acao: { tipo: 'automacao', cenaId: VILA_NOVA, onde: 'objeto', id: 'p_mesa' } },
  { pagina: 4, casa: 1, nome: 'Percepção', acao: { tipo: 'rolagem', formula: '2d6+1d4', escondida: true } },
]

const BARALHO: Baralho = {
  id: 'bar_destino',
  nome: 'Destino',
  verso: '#3a2f55',
  cartas: [
    { id: 'c_dama', nome: 'Dama de copas', figura: { tipo: 'naipe', naipe: 'copas', valor: 'Q' } },
    { id: 'c_louco', nome: 'Louco', figura: { tipo: 'curinga' }, copias: 2 },
    { id: 'c_aviso', nome: 'Aviso', figura: { tipo: 'texto', texto: 'O capitão mente' } },
  ],
}

/** Uma carta em cada lugar: monte, mão, mão do mestre, fechada na mesa e descarte. */
const MESA_DE_CARTAS: MesaDeCartas = {
  id: 'mesa_destino',
  baralhoId: BARALHO.id,
  nome: 'Mesa do capitão',
  aberta: true,
  monte: [{ n: 'n1', carta: 'c_dama' }],
  maos: [{ dono: 'jogador_nara', nome: 'Nara', cartas: [{ n: 'n2', carta: 'c_louco' }] }],
  maoDoMestre: [{ n: 'n3', carta: 'c_aviso' }],
  mesa: [{ n: 'n4', carta: 'c_louco', aberta: false, de: 'jogador_nara' }],
  descarte: [{ n: 'n5', carta: 'c_dama' }],
  regras: { ...REGRAS_DE_FABRICA, jogadorPassa: false, mostraQuantas: false, maximoNaMao: 7 },
}

const ARRANJO_COM_ACABAMENTO: ArranjoSalvo = {
  id: 'arranjo_cheio',
  nome: 'Taverna cheia',
  modeloId: 'taverna',
  variante: 'base',
  vez: 3,
  epoca: 'medieval',
  padrao: 'rico',
  ajustes: { ...AJUSTES_PADRAO, acabamento: { emCima: false, emCimaQuantos: 5, encher: false, encherPorCento: 120 } },
}

function abertaPeloGrupo(mapa: MapData, piso: number, mexidaEm: number, extra: Partial<SavedGroupScene> = {}): SavedGroupScene {
  const exploracao = createExploration({ width: mapa.width * mapa.grid, height: mapa.height * mapa.grid, grid: mapa.grid })
  markRings(exploracao, [retangulo(0, 0, 5, 5)])
  return { mapId: mapa.id, piso, width: mapa.width, height: mapa.height, grid: mapa.grid, explored: encodeExploration(exploracao), mexidaEm, ...extra }
}

export function aventuraDoVisualNovo(): Adventure {
  return {
    version: ADVENTURE_VERSION,
    id: 'adv_visual',
    name: 'Ilha do visual novo',
    startSceneId: TORRE,
    scenes: [
      { id: TORRE, name: 'Torre', file: 'map.json' },
      { id: VILA_NOVA, name: 'Vila nova', file: sceneFileFor(VILA_NOVA) },
      { id: FAROL, name: 'Farol', file: sceneFileFor(FAROL) },
      { id: ANTIGA, name: 'Antiga', file: sceneFileFor(ANTIGA) },
      { id: MUNDO, name: 'Mapa do mundo', file: sceneFileFor(MUNDO) },
    ],
    sistemaDeRpg: SISTEMA_ONE_PIECE.id,
    atmosfera: { sempre: { pronta: 'pantano', ajustes: { som: 0.4 } }, tarde: { pronta: 'entardecer' } },
    atmosferas: [{ id: 'atm_farol', nome: NOME_DA_ATMOSFERA_GUARDADA, escolha: { pronta: 'eclipse', ajustes: { vinheta: 0.2 } } }],
    personagens: [fichaDaNara()],
    mochilaMigrada: 2,
    periodo: 'tarde',
    agenda: { agora: { dia: 12, apito: 'brasa', minuto: 1110 }, eventos: [{ id: 'ev_feira', titulo: 'Feira da vila', quando: { dia: 14, apito: 'meio', minuto: 720 } }], calendario: CALENDARIO },
    nevoaDoGrupo: { quemFaltouRecebe: true },
    baralhos: [BARALHO],
    barra: BARRA,
    arranjos: [ARRANJO_COM_ACABAMENTO],
    mesa: {
      explorado: {
        version: SAVED_EXPLORATION_VERSION,
        seats: [],
        grupo: {
          cenas: [abertaPeloGrupo(cenaDaTorre(), 0, 5_000, { secretas: [{ id: 'r_trono', points: SALA_DO_TRONO.points }] }), abertaPeloGrupo(cenaDaVilaNova(), 1, 9_000)],
          saidas: [{ name: 'Nara', em: 4_000, pendentes: ['map_vila_nova|1'] }],
        },
      },
      cartas: [MESA_DE_CARTAS],
    },
  }
}

export function cenasDoVisualNovo(): { file: string; map: MapData }[] {
  return [
    { file: 'map.json', map: cenaDaTorre() },
    { file: sceneFileFor(VILA_NOVA), map: cenaDaVilaNova() },
    { file: sceneFileFor(FAROL), map: cenaDoFarol() },
    { file: sceneFileFor(ANTIGA), map: cenaAntiga() },
    { file: sceneFileFor(MUNDO), map: cenaDoMundo() },
  ]
}

// ------------------------------------------------------------------ o que mora na pasta do app: conjunto, documento com PDF e chat

function conjuntoDaTaverna(): ConjuntoSalvo {
  const conjunto = conjuntoNovo(
    'Mesa da taverna',
    [
      { tipo: 'objeto', dx: 0, dy: 0, largura: 2, altura: 1, visual: { mobilia: 'mesa', rotation: 90, alturaDaSombra: 0.75 } },
      { tipo: 'objeto', dx: 0.25, dy: 0, largura: 0.5, altura: 0.5, visual: { mobilia: 'vaso', emCima: true, desgaste: 'velho' } },
      { tipo: 'carimbo', dx: 1.5, dy: -1, tamanho: 1, visual: { tipo: 'pedras', giro: 30, copa: true } },
    ],
    new Date('2026-12-22T10:00:00.000Z'),
    'conjunto_taverna',
  )
  if (conjunto === null) throw new Error('o conjunto da taverna não nasceu')
  return conjunto
}
export const CONJUNTO = conjuntoDaTaverna()

export const DOCUMENTO_COM_PDF: Documento = {
  ...documentoNovo(1_000, 'doc_regras'),
  titulo: 'Regras da casa',
  pdf: { arquivo: `${'d'.repeat(64)}.pdf`, nome: 'regras.pdf', paginas: 12, marcadores: { '7': 'Combate no mar' } },
}

export const FALA_DO_NPC: ChatEntry = {
  id: 'chat_npc',
  at: 1_000,
  from: 'Mestre',
  fromMaster: true,
  npc: 'Velho do Farol',
  text: 'Não suba à noite.',
  mentions: [],
  imagem: { grande: `midia:${'a'.repeat(64)}.webp`, mini: `midia:${'b'.repeat(64)}.webp`, largura: 1067, altura: 1600 },
}

/** A NARRAÇÃO (26/12/2026): a voz do Narrador volta do disco; "Mostrar na tela" nunca vai para lá. */
export const FALA_DO_NARRADOR: ChatEntry = { id: 'chat_narrador', at: 2_000, from: 'Mestre', fromMaster: true, narrador: true, text: 'A porta range.\nNinguém a tocou. 👻', mentions: [] }

// ------------------------------------------------------------------ o torto: um valor mexido à mão por campo, e o que tem de sobrar

/** Os campos de fio, que só o recorte da jogadora tem: num arquivo eles são jogados fora. */
const MARCAS_DE_FIO_NA_FICHA = { molduraNaTela: { id: 'ouro', grossura: 100, sai: 0 }, segundaBarra: { proporcao: { atual: 1, maximo: 2 }, tom: 'energia' } }

/** A cena como alguém a editou à mão. `unknown` de propósito: nada disto cabe nos tipos do mapa. */
export function cenaTorta(): Record<string, unknown> {
  const [nuvem, olho] = GUARDA.areas ?? []
  return {
    ...cenaDaTorre(),
    versaoDoFormato: 8,
    sombras: 'forte',
    luzViva: { realce: { ligado: true, valor: 900 }, brilho: { ligado: 'sim', valor: 35 } },
    // O gesto torto cai sozinho; semente e chave boas ficam.
    mundo: { semente: 77, pele: 5, estilo: 'aquarela', escolhas: { mar: 9, reinos: 'muitos' }, gestos: [{ tipo: 'terra', pts: [1, 'x'], raio: 9 }, { tipo: 'rio', pts: [10, 10, 40, 60] }], ligas: { grade: 'sim', papel: false }, grupo: { x: 'longe', y: 2 }, minutos: -3 },
    bordas: { semente: 'sorte', beira: { ligado: true, valor: 140, folhas: 0 }, encontro: { ligado: true, valor: 65, texturas: { grama: 'torta', conves: 'reta' } } },
    coberturas: { telhado: { ligado: true, forca: 5 }, copa: 7 },
    visualDasFichas: 'ouro',
    golpes: { quais: 'alguns' },
    avisosDeUso: { jeito: 'piscar', someDepois: true },
    fundoDoJogador: true,
    efeitosNasFichas: {},
    movement: { maxStepCells: 7, terreno: { agua: 99, escalar: 'muito' } },
    bordasVistas: [{ id: '0,0', p: 'AAAA' }],
    trilhosVistos: [{ id: '0,0', p: 'AAAA' }],
    casasVistas: [{ id: '0_0', c: [1, 1, 0, 0, 0, 0] }],
    quintalVisto: [{ id: '0,0', p: 'AAAA' }],
    gradeDasCasas: 64,
    cavernaVista: [{ id: '0,0', p: 'AAAA' }],
    caraDaCaverna: { grade: 64, grao: 1, aparencia: {} },
    alturasVistas: [{ id: '0,0', p: 'AAAA' }],
    caraDasAlturas: { grade: 64, cara: {}, nevoaDe: 0, passagens: [] },
    erupcaoNaTela: [{ grade: 64, boca: { x: 1, y: 1, raio: 1 }, tremor: 1 }],
    alturas: [
      7,
      {
        ...ALTURAS_DA_VILA, grade: -3, proximo: 'muitos', base: 'queijo', cara: { sombra: 9, beiraClara: 'forte', nevoa: -1, neveAcimaDe: 99, veLonge: 'sim', corDaPedra: 'marrom' }, plantasDaMao: { tira: { arvores: 'todas' }, poe: 7 },
        formas: [{ id: '20', tipo: 'nuvem' }, { ...ALTURAS_DA_VILA.formas[1], altura: 900, trancada: 'sim', plantas: { mato: 'muito' }, andaresDaMao: [{ voltas: 'redonda' }], beira: 'mole', material: 'queijo', semente: 'sorte' }, { ...ALTURAS_DA_VILA.formas[0], id: '2' }, { ...ALTURAS_DA_VILA.formas[0], celulas: { i: 0, j: 0, w: 1, p: '!' } }],
        patamares: [{ h: 1 }],
      },
      { ...ALTURAS_DO_ANDAR, piso: 0 },
      { ...ALTURAS_DO_ANDAR, piso: 2, formas: [{ ...VULCAO_DO_ANDAR, vulcao: { cratera: 'enorme', atividade: 'brava', partes: 'todas', erupcao: { forca: 'muita', dano: 'sim', corDaFumaca: 'preta' } } }] },
    ],
    cavernas: [
      7,
      { ...CAVERNA_DA_VILA, grade: -3, grao: 'sorte', aparencia: { rocha: 'queijo', enrugada: 9, pedras: -1, plantas: 'muitas', umidade: 0.45, corDaPedra: 'marrom', corDoChao: '#5d4a33', escuro: 7, corDoEscuro: 'breu', patamares: 'dois', cogumelos: 'muitos' }, degrau: 9, casca: 'grossa', enfeites: { plantas: 3, pedras: [{ id: '0,0', p: '!' }] }, ligacoes: [{ id: 'ponte', que: 'tabua', a: [1, 1], b: [2, 1] }, { id: 'c1', que: 'teleférico', a: [1, 1], b: [2, 1] }, { id: 'c2', que: 'corda', a: [1], b: [2, 1] }], pronta: { tipo: 'castelo', semente: 1 }, blocos: [{ id: 'nada', p: 'AAAA' }, { id: '1,0', p: '!' }, ...CAVERNA_DA_VILA.blocos] },
      { ...CAVERNA_DO_ANDAR, piso: 0, partes: ['torta', { id: 'p1', que: 'poço' }, { id: 7, que: 'salao', celulas: CAVERNA_DO_ANDAR.partes?.[0]?.celulas }, { ...CAVERNA_DO_ANDAR.partes?.[0], id: 'p2', linha: [[1]], largura: 'larga' }, ...(CAVERNA_DO_ANDAR.partes ?? [])], embaixo: [{ id: 'nada', p: 'AAAA' }, ...(CAVERNA_DO_ANDAR.embaixo ?? [])] },
    ],
    cidade: {
      grade: CASA, proximo: 'muitos',
      bairros: [{ id: 'sem numero' }, { ...CIDADE_DA_VILA.bairros[0], nome: 7, semente: 'sorte', paleta: 'ouro', escolhas: { ...CIDADE_DA_VILA.bairros[0].escolhas, aperto: 9 }, vazios: [[1, 2]] }],
      casas: [CIDADE_DA_VILA.casas[0], [5, 3, 3, 0, 900, 0, 0, 1, 0], [6, 3, 3, 0, 0, 0, 0, 44, 0]],
      muralhas: ['torta', { id: 3, p: [[1, 1]], pecas: [] }],
      abertas: ['torta', { c: [8, 3, 3, 0, 0, 0, 0, 1, 0], sala: 12 }],
      quintal: [{ id: 'nada', p: 'AAAA' }],
    },
    trilhos: [{ id: 'sem_pontos', pontos: [] }, { ...TRILHO_DA_VILA, nome: 7, bitola: 99, trechos: [{ jeito: 'voar', de: 0, ate: 0.25 }, { jeito: 'ponte', de: 0.5, ate: 99 }] }],
    estacoesVistas: { fatias: [], placas: [{ x: 0, y: 0, ang: 0, nome: 'de fio' }] },
    nomesVistos: [{ nome: 'de fio', x: 0, y: 0, lado: 1 }],
    estacoes: [{ id: 'estacao_sem_linha', nome: 'Perdida', trilho: 'sem_pontos', pos: 1 }, { ...ESTACAO_DA_VILA, nome: 7, pos: -4, lado: 'direita', esperaS: 900, plataforma: 500, secret: 'sim' }],
    areasVistas: [{ id: 'area-0', cor: '#ffffff', forca: 1, faixas: [[0, 0, 1]] }],
    moveisLembrados: [{ id: 'movel-de-fio', x: 32, y: 32, width: 64, height: 64, src: '', linkedMapPath: null, mobilia: 'bau' }],
    tokens: [
      { ...HEROINA, movimento: 'voa' },
      { ...GUARDA, ...MARCAS_DE_FIO_NA_FICHA, naPonte: 7, moldura: { id: 'gelo' }, movimento: { jeito: 'correr', altura: 99 }, areas: [{ ...nuvem, forma: { tipo: 'bola' } }, { ...olho, forma: { tipo: 'leque', casas: 50 } }] },
    ],
    walls: [{ ...MURO_DA_TORRE[0], alturaDaSombra: 'alta' }, { ...JANELA_DO_FAROL, janelaDePerto: 'longe' }],
    lights: [{ ...LAMPADA, forma: { claro: 'muito', cone: 3, giro: 45 } }],
    regions: [{ ...SALA_DO_TRONO, room: { ...SALA_DO_TRONO.room, tetoAberto: true } }, { ...CASA_QUEIMADA, custoDeAndar: 'caro', estadoDoInterior: { estado: 'inundada' } }],
    props: [
      movel('p_estatua', 'armario', 3, 10, { alturaDaSombra: 99, avisoDeUso: { jeito: 'seta' }, avisoNaTela: { jeito: 'seta' }, eco: { alcance: 9 } }),
      { ...movel('p_roda', 'manivelaDeValvula', 7, 10), avisoDeUso: { jeito: 'seta', cor: 'azul', perto: 99 }, avisoUsado: 'sim', eco: { alcance: 99, poeira: 'muita', tremor: -2, frase: 7, oQue: ' ', npcs: 'sim', lugar: [3, 10] } },
      { ...VASO_DA_ESCONDIDA, emCima: 'sim' },
      { ...CADEIRA, desgaste: 'mofado' },
      { ...movel('p_filme', 'mesa', 5, 10), video: { midia: '../fora.mp4' } },
      { ...movel('p_tocha', 'tochaDeParede', 9, 8), daCaverna: 'sim', luz: { cor: 'azul', alcance: 99, forca: 'forte' } },
      { ...movel('p_escura', 'mesa', 11, 8), luz: { cor: '#88ccff' } },
    ],
    carimbos: [{ ...carimbo('c_pedras', 'pedras', 8, 13), copa: 'sim', alturaDaSombra: -3 }],
  }
}

/** O que sobra da `cenaTorta`: o que não se entende some, o número fora da faixa vai ao limite e as peças ficam. */
export function cenaTortaAberta(): Partial<MapData> {
  const [, olho] = GUARDA.areas ?? []
  if (olho === undefined) throw new Error('o guarda perdeu a segunda área')
  const { movimento: _daNara, ...nara } = HEROINA
  const { moldura: _doGuarda, ...guarda } = GUARDA
  const { alturaDaSombra: _doMuro, ...muro } = MURO_DA_TORRE[0]
  const { janelaDePerto: _daJanela, ...janela } = JANELA_DO_FAROL
  const { estadoDoInterior: _daCasa, ...casa } = CASA_QUEIMADA
  const { emCima: _doVaso, ...vaso } = VASO_DA_ESCONDIDA
  const { nome: _doBairro, ...bairro } = CIDADE_DA_VILA.bairros[0]
  return {
    luzViva: { realce: { ligado: true, valor: 100 } },
    bordas: { beira: { ligado: true, valor: 100 }, encontro: { ligado: true, valor: 65, texturas: { conves: 'reta' } } },
    coberturas: { telhado: { ligado: true, forca: 20 } },
    movement: { maxStepCells: 7, terreno: { agua: 5 } },
    trilhos: [{ ...TRILHO_DA_VILA, bitola: 2, trechos: [{ jeito: 'ponte', de: 0.5, ate: 3 }] }],
    cidade: { grade: CASA, proximo: 4, bairros: [{ ...bairro, semente: 1, paleta: 'barro', escolhas: { ...bairro.escolhas, aperto: 1 }, vazios: [] }], casas: [CIDADE_DA_VILA.casas[0]], quintal: [] },
    cavernas: [{ grade: CASA, grao: 1, aparencia: { rocha: APARENCIA_PADRAO.rocha, enrugada: 1, pedras: 0, plantas: APARENCIA_PADRAO.plantas, umidade: 0.45, corDoChao: '#5d4a33', escuro: 1 }, blocos: CAVERNA_DA_VILA.blocos }],
    alturas: [{
      grade: CASA, proximo: 3,
      formas: [{ id: '2', tipo: 'montanha', x: 30, y: 9, raio: 6.5, altura: 20, andares: 2, irregular: 0.35, beira: 'rochosa', escadas: true, semente: 1 }],
      cara: { ...CARA_PADRAO, sombra: 1, nevoa: 0, neveAcimaDe: 20 },
    }, {
      // O vulcão torto volta aos valores de fábrica e só fumega: valor quebrado nunca começa uma erupção.
      ...ALTURAS_DO_ANDAR, piso: 2,
      formas: [{ ...VULCAO_DO_ANDAR, vulcao: { cratera: 0.66, fundo: 2, rios: 3, larguraDoRio: 2.5, cinza: 1.6, atividade: 'fumegando', partes: [] } }],
    }],
    mundo: { semente: 77, pele: 5, estilo: 'ilustrado', escolhas: { ...deFabrica(), mar: 0.9 }, gestos: [{ tipo: 'rio', pts: [10, 10, 40, 60] }], ligas: { papel: false } },
    estacoes: [{ id: ESTACAO_DA_VILA.id, nome: '', trilho: ESTACAO_DA_VILA.trilho, pos: 0, lado: 1, esperaS: 120, plataforma: 80 }],
    tokens: [nara, { ...guarda, movimento: { altura: 20 }, areas: [{ ...olho, forma: { tipo: 'leque', casas: 10 } }] }],
    walls: [muro, janela],
    lights: [{ ...LAMPADA, forma: { cone: 10, giro: 45 } }],
    regions: [SALA_DO_TRONO, casa],
    props: [movel('p_estatua', 'armario', 3, 10, { alturaDaSombra: 8 }), movel('p_roda', 'manivelaDeValvula', 7, 10, { avisoDeUso: { jeito: 'seta', perto: 10 }, eco: { alcance: 30, tremor: 0 } }), vaso, CADEIRA, movel('p_filme', 'mesa', 5, 10), movel('p_tocha', 'tochaDeParede', 9, 8, { luz: { alcance: 20 } }), movel('p_escura', 'mesa', 11, 8)],
    carimbos: [carimbo('c_pedras', 'pedras', 8, 13, { alturaDaSombra: 0 })],
  }
}

/** A aventura torta: em cada lista, uma entrada quebrada antes da boa. */
export function aventuraTorta(): Record<string, unknown> {
  const boa = aventuraDoVisualNovo()
  const grupo = boa.mesa?.explorado?.grupo
  return {
    ...boa,
    id: 'adv_visual_torta',
    scenes: boa.scenes.slice(0, 1),
    periodo: 'madrugada',
    atmosfera: { sempre: { pronta: 'inventada' }, noite: { pronta: 'nevasca', ajustes: { neve: 9, corDaLuz: 'azul' } } },
    atmosferas: [{ id: 'sem_nome', escolha: { pronta: 'areia' } }, { id: 'boa', nome: 'Deserto', escolha: { pronta: 'areia' } }],
    agenda: { agora: { dia: 12, apito: 'brasa', minuto: 'tarde' }, eventos: [], calendario: { ...CALENDARIO, luas: [{ id: 'sem_ciclo', nome: 'Torta' }, CALENDARIO.luas[0]], forcaDaLua: 9 } },
    nevoaDoGrupo: { quemFaltouRecebe: 'sim' },
    baralhos: [{ id: 7 }, BARALHO],
    barra: [{ ...BARRA[0], pagina: 9 }, { ...BARRA[1], acao: { tipo: 'explodir' } }, BARRA[2]],
    arranjos: [{ ...ARRANJO_COM_ACABAMENTO, ajustes: { ...ARRANJO_COM_ACABAMENTO.ajustes, acabamento: { emCima: false, emCimaQuantos: 99, encher: false, encherPorCento: 1 } } }],
    mesa: {
      explorado: { ...boa.mesa?.explorado, grupo: { cenas: [{ mapId: 'map_torre' }, grupo?.cenas[1]], saidas: [{ name: '', em: 1 }, { name: 'Nara', em: 4_000, pendentes: [7, '', 'map_vila_nova|1'] }] } },
      cartas: [{ id: 'sem_baralho' }, { ...MESA_DE_CARTAS, monte: [{ n: 'n1' }], regras: { ...MESA_DE_CARTAS.regras, maximoNaMao: 999 } }],
    },
  }
}

/** O que sobra da `aventuraTorta`. */
export function aventuraTortaAberta(): Partial<Adventure> {
  const boa = aventuraDoVisualNovo()
  const explorado = boa.mesa?.explorado
  const vila = explorado?.grupo?.cenas[1]
  if (explorado === undefined || vila === undefined) throw new Error('a névoa do grupo perdeu a segunda cena')
  return {
    periodo: undefined,
    atmosfera: { noite: { pronta: 'nevasca', ajustes: { neve: 1 } } },
    atmosferas: [{ id: 'boa', nome: 'Deserto', escolha: { pronta: 'areia' } }],
    agenda: { agora: { dia: 12, apito: 'brasa' }, eventos: [], calendario: { ...CALENDARIO, luas: [CALENDARIO.luas[0]], forcaDaLua: 1 } },
    nevoaDoGrupo: undefined,
    baralhos: [BARALHO],
    barra: [BARRA[2]],
    arranjos: [{ ...ARRANJO_COM_ACABAMENTO, ajustes: { ...ARRANJO_COM_ACABAMENTO.ajustes, acabamento: { emCima: false, emCimaQuantos: 6, encher: false, encherPorCento: 50 } } }],
    mesa: { explorado: { ...explorado, grupo: { cenas: [vila], saidas: [{ name: 'Nara', em: 4_000, pendentes: ['map_vila_nova|1'] }] } }, cartas: [{ ...MESA_DE_CARTAS, monte: [], regras: { ...MESA_DE_CARTAS.regras, maximoNaMao: 60 } }] },
  }
}
