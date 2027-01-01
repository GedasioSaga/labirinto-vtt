/**
 * A CENA PRONTA "BAIRRO DO GERADOR" (31/12/2026): a praça do gerador no fundo de uma cratera de neve, com três passagens na beira dela, a casa das
 * caldeiras de um lado e a estufa do outro, os silos e os tubos ao norte e a muralha com o portão ao sul. Os três lugares entram na lista dos lugares
 * prontos: o mestre muda o estado, a neve, refaz ou tira cada um. A cena entra por cima do que existe e nada sai; o mapa só cresce. Pura.
 */
import { buildWallFromDraft } from '../../lib/drawingFactory'
import { buildCorridorShape, buildFormaLivre } from '../../lib/floorTool'
import type { Carimbo, FloorPiece, FloorShape, MapData, Prop, RiscoDeBarranco, Wall } from '../../types/map'
import type { EscolhasDoLugar } from '../../types/mapa/lugares'
import { comFundoEHora, naGrade, objetoNoMapa, xy, type CenaFeita, type HoraDaCena, type ObjetoDaCena, type Ponto } from '../cenaPronta/apoio'
import { corDaTinta } from '../dieselpunk/cores'
import { LADOS_DA_CENA } from '../cenaPronta/lados'
import { comOLugar } from '../lugares/montar'
import { chaoComOLugar } from '../lugares/ordemDoChao'
import { MURALHA } from './cara'
import { comNeveCaindo, NEVE_FINA } from './nevasca'

const [LARGURA_DO_BAIRRO, ALTURA_DO_BAIRRO] = LADOS_DA_CENA.bairroDoGerador

const CENTRO: Ponto = [54, 39]
/** Meio lado da cratera, e o quanto ela é quadrada: 2 é um círculo. */
const RAIO_DA_CRATERA = 25
const CANTO_DA_CRATERA = 3.4
const PORTAO_X = 54
const MURALHA_Y = 74.6
const PORTAO_VEZES = 1.35
/** Meia largura do portão nesse tamanho, com um fio de folga para a muralha. */
const MEIO_PORTAO = 3 * PORTAO_VEZES + 0.06

const LUGARES: readonly { readonly escolhas: EscolhasDoLugar; readonly em: Ponto; readonly nome: string }[] = [
  { escolhas: { tipo: 'pracaDoGerador', tamanho: 'grande', cor: 'vinho', entrada: 0, gente: 'media', semente: 7, neve: 'media' }, em: [30, 15], nome: 'PRAÇA DO CALOR' },
  { escolhas: { tipo: 'casaDasCaldeiras', tamanho: 'pequeno', cor: 'vinho', entrada: 3, gente: 'pouca', semente: 21, neve: 'media' }, em: [1, 23], nome: 'CALDEIRAS' },
  { escolhas: { tipo: 'estufaERefeitorio', tamanho: 'pequeno', cor: 'verde', entrada: 1, gente: 'media', semente: 12, neve: 'media' }, em: [82, 23], nome: 'ESTUFA' },
]

const livre = (...pontos: readonly Ponto[]): FloorShape | null => buildFormaLivre(pontos.map(xy))
const caminho = (meia: number, ...pontos: readonly Ponto[]): FloorShape | null => buildCorridorShape(pontos.map(xy), meia * 2)

/** Uma mancha de contorno torto, em vez de um polígono de quina viva. */
const mancha = (x: number, y: number, rx: number, ry: number, fase: number): FloorShape | null =>
  livre(...Array.from({ length: 24 }, (_nada, i): Ponto => {
    const a = (i / 24) * Math.PI * 2
    const r = 1 + 0.13 * Math.sin(a * 2 + fase) + 0.08 * Math.sin(a * 5 + fase * 2)
    return [x + Math.cos(a) * rx * r, y + Math.sin(a) * ry * r]
  }))

interface ChaoDoBairro {
  readonly forma: FloorShape | null
  readonly material: string
  readonly borda?: number
}

/** A neve que forra tudo, por baixo dos lugares. */
const FORRO = livre([0, 0], [LARGURA_DO_BAIRRO, 0], [LARGURA_DO_BAIRRO, ALTURA_DO_BAIRRO], [0, ALTURA_DO_BAIRRO])
/** O resto do chão, do de baixo para o de cima. */
const CHAOS: readonly ChaoDoBairro[] = [
  { forma: mancha(11, 9, 8.4, 5.4, 1), material: 'terra-congelada-com-geada', borda: 1 },
  { forma: mancha(96, 10, 9, 5.6, 2.4), material: 'terra-congelada-com-geada', borda: 1 },
  { forma: mancha(56, 7, 19, 5.6, 4), material: 'patio-de-carvao', borda: 1 },
  { forma: mancha(20, 72, 8, 2.6, 5), material: 'neve-de-cacos', borda: 1 },
  { forma: mancha(73, 70, 6.4, 3, 0.6), material: 'gelo-rachado-com-neve', borda: 1 },
  // As ruas: a do portão, a que liga as casas ao pé da muralha e as duas que descem para a cratera.
  { forma: caminho(1.5, [54, ALTURA_DO_BAIRRO - 0.6], [54.4, 71], [54, 61.4]), material: 'neve-de-rua-com-treno', borda: 0.8 },
  { forma: caminho(0.9, [6, 69.6], [22, 69], [40, 70], [54, 68.6], [72, 69.8], [90, 69.2], [102, 70]), material: 'neve-de-rua', borda: 0.8 },
  { forma: caminho(1.1, [27, 43.9], [30, 43], [35, 41]), material: 'neve-de-rua', borda: 0.8 },
  { forma: caminho(1.1, [82, 43.9], [78, 43.2], [73, 41.6]), material: 'neve-de-rua', borda: 0.8 },
  { forma: caminho(0.7, [14, 8], [25, 10.4], [38, 8.6]), material: 'passarela-com-neve', borda: 0.2 },
  { forma: caminho(0.7, [72, 8.4], [82, 10], [94, 9.4]), material: 'passarela-com-neve', borda: 0.2 },
]

const OBJETOS: readonly ObjetoDaCena[] = [
  // Ao norte, os silos de alturas diferentes e os tubos que saem deles.
  { tipo: 'siloComFaixa', em: [44.4, 7.4], vezes: [1.8, 1.8] },
  { tipo: 'siloComFaixa', em: [52.2, 5.2], versao: 'gasto', giro: 90, vezes: [1.5, 1.5] },
  { tipo: 'siloComFaixa', em: [61.4, 7], giro: 180, vezes: [2, 2] },
  { tipo: 'siloComFaixa', em: [69, 4.4], versao: 'gasto', giro: 270, vezes: [1.3, 1.3] },
  { tipo: 'tuboGigante', em: [53.9, 14.6], versao: 'inteiro', giro: 90, vezes: [1.05, 1] },
  { tipo: 'tuboGigante', em: [33.6, 13.2], versao: 'comGelo', giro: 148, vezes: [1.4, 1.1] },
  { tipo: 'tuboGigante', em: [78.6, 12.6], versao: 'vazando', giro: 30, vezes: [1.5, 1.1] },
  { tipo: 'esteiraDeCarga', em: [64.8, 12.6], versao: 'carvao', giro: -8 },
  { tipo: 'postoDeCarvao', em: [40, 2.6], versao: 'cheio', giro: 4, vezes: [0.9, 0.9] },
  // As casas de lata de fora da cratera, cada uma num ângulo.
  { tipo: 'casaDeLata', em: [6.4, 6.4], giro: -8 },
  { tipo: 'casaDeLata', em: [13, 4], versao: 'gasta', giro: 6 },
  { tipo: 'casaDeLata', em: [21.4, 5], giro: 14 },
  { tipo: 'casaDeLata', em: [7.4, 13], versao: 'gasta', giro: 172 },
  { tipo: 'casaDeLata', em: [7.8, 65.8], giro: 5 },
  { tipo: 'casaDeLata', em: [16.6, 65.2], versao: 'gasta', giro: -7 },
  { tipo: 'casaDeLata', em: [27.2, 65.4], versao: 'soterrada', giro: 3 },
  { tipo: 'casaDeLata', em: [40.4, 66.2], giro: -4 },
  { tipo: 'casaDeLata', em: [92.6, 65.4], giro: -5 },
  { tipo: 'casaDeLata', em: [101.4, 66], versao: 'gasta', giro: 9 },
  // Do lado do frio da cidade: a serraria, o balão e o autômato que anda entre as casas.
  { tipo: 'serrariaAVapor', em: [88.4, 5.4], versao: 'serrando', giro: -6 },
  { tipo: 'balaoDeCesto', em: [100.4, 7.8], versao: 'deExploracao', giro: 0, vezes: [1.2, 1.2] },
  { tipo: 'automatoDeQuatroPatas', em: [83.4, 66.2], versao: 'andando', giro: -18 },
  { tipo: 'trenoAVapor', em: [63.4, 66.4], giro: 8 },
  { tipo: 'treno', em: [47.6, 72], versao: 'deCarga', giro: 84 },
  { tipo: 'torreDeCalor', em: [21.6, 71.8], versao: 'gasta', giro: 0 },
  { tipo: 'torreDeCalor', em: [95.4, 71.9], versao: 'nova', giro: 90 },
  { tipo: 'sinoDeTurno', em: [48.4, 66.4], versao: 'tocando' },
  // A muralha: o portão e as duas torres de vigia.
  { tipo: 'portaoDeEngrenagem', em: [PORTAO_X, MURALHA_Y], versao: 'aberto', vezes: [PORTAO_VEZES, PORTAO_VEZES] },
  { tipo: 'torreDeVigia', em: [46, 77.4], versao: 'comNeve', vezes: [1.2, 1.2] },
  { tipo: 'torreDeVigia', em: [62.4, 77.2], versao: 'comNeve', giro: 90, vezes: [1.2, 1.2] },
  { tipo: 'geloPendurado', em: [12, MURALHA_Y + 0.9], versao: 'grosso' },
  { tipo: 'geloPendurado', em: [35.4, MURALHA_Y + 0.9], versao: 'naBeirada' },
  { tipo: 'geloPendurado', em: [80.6, MURALHA_Y + 0.9], versao: 'grosso' },
  { tipo: 'geloPendurado', em: [98, MURALHA_Y + 0.9], versao: 'naBeirada' },
  // Os postes, cada um num passo diferente.
  ...([[13.4, 71.2], [35.8, 67.8], [51.2, 70.8], [58, 63.6], [73.4, 67.6], [87.6, 71.4], [17.6, 11.4], [82.6, 6.6], [50.4, 78.6]] satisfies Ponto[]).map((em): ObjetoDaCena => ({ tipo: 'lampiao', em, versao: 'gasComNeve', vezes: [1.5, 1.5] })),
  // O que ficou do lado de fora, na neve.
  { tipo: 'caixoteNevado', em: [26, 13.4], versao: 'trio', giro: 20, vezes: [1.4, 1.4] },
  { tipo: 'caixoteNevado', em: [11.6, 69.2], versao: 'barril', vezes: [1.2, 1.2] },
  { tipo: 'pilhaDeMinerio', em: [49, 10.4], versao: 'carvaoComNeve', vezes: [2.4, 2.4] },
  { tipo: 'pilhaDeMinerio', em: [56.6, 3], versao: 'carvao', giro: 70, vezes: [2, 2] },
  { tipo: 'arvoreSeca', em: [3, 18], versao: 'comGelo', vezes: [1.4, 1.4] },
  { tipo: 'arvoreSeca', em: [105, 15.4], versao: 'comGelo', giro: 80, vezes: [1.4, 1.4] },
  { tipo: 'arvoreSeca', em: [70.4, 79], versao: 'comGelo', giro: 160, vezes: [1.3, 1.3] },
  { tipo: 'cerca', em: [92.6, 12.4], versao: 'comNeve', giro: 8, vezes: [1.4, 1.4] },
  { tipo: 'cerca', em: [34.6, 79], versao: 'comNeve', giro: -12, vezes: [1.4, 1.4] },
  { tipo: 'treno', em: [65, 79.6], versao: 'deCacadores', giro: 66 },
  { tipo: 'bonecoDeNeve', em: [35.6, 71.6] },
]

/** O rochedo, o pinheiro e o mato gelado da beira, `[tipo, x, y, casas]`. */
const NATUREZA: readonly (readonly [tipo: string, x: number, y: number, casas: number])[] = [
  ['rochedo-nevado', 2.4, 1.8, 3.2], ['rochedo-nevado-comprido', 32.4, 1.8, 3.4], ['pinheiro-de-cima-nevado', 3, 22.4, 3.4], ['rochedo-nevado', 105.6, 1.6, 3], ['pinheiro-de-cima-nevado', 80.4, 2.4, 3.6], ['galhos-nus-nevados', 84.4, 14, 2.4],
  ['pinheiro-de-cima-nevado', 4, 79.4, 4], ['pinheiro-de-cima-nevado-coberto', 8.4, 78, 3.2], ['rochedo-nevado-comprido', 17.6, 79.4, 3.6], ['pedra-nevada-trio', 24, 78, 2], ['pinheiro-de-cima-nevado', 85, 79, 3.8], ['rochedo-nevado', 91, 78.6, 3], ['pinheiro-de-cima-nevado-coberto', 102.6, 79, 4],
  ['capim-em-estrela-nevado', 40.4, 78.4, 1.4], ['capim-em-estrela-nevado', 79, 77.8, 1.3], ['placa-de-neve', 24.2, 7.6, 2.4], ['placa-de-neve-comprida', 17, 14.8, 2.6], ['placa-de-neve-angulosa', 96.2, 14.6, 2.2], ['monte-de-neve', 3, 69, 2], ['placa-de-neve', 58.6, 71.6, 2],
  ['placa-de-neve-furada', 43.8, 71.8, 2.2], ['monte-de-neve', 105, 71, 2.2], ['placa-de-neve-redonda', 97.4, 67.6, 1.6], ['placa-de-neve-comprida', 70, 72.4, 2.4],
]

/** A beira da cratera, de um ângulo ao outro, em graus a partir do leste; os vãos entre um risco e o outro são as três passagens. */
const BEIRAS: readonly Ponto[] = [[13, 81], [99, 167], [193, 347]]
const naCratera = (graus: number): Ponto => {
  const a = (graus * Math.PI) / 180
  const [c, s] = [Math.cos(a), Math.sin(a)]
  const r = (RAIO_DA_CRATERA * (1 + 0.018 * Math.sin(a * 5) + 0.012 * Math.sin(a * 9 + 1))) / (Math.abs(c) ** CANTO_DA_CRATERA + Math.abs(s) ** CANTO_DA_CRATERA) ** (1 / CANTO_DA_CRATERA)
  return [CENTRO[0] + c * r, CENTRO[1] + s * r]
}

const FUNDO: Readonly<Record<HoraDaCena, NonNullable<MapData['ladoDeFora']>>> = {
  dia: { paisagem: 'neve', altura: 'rente' },
  noite: { paisagem: 'neve', altura: 'rente', hora: 'noite' },
}

/** De dia o poste tem a versão sem chama e o farol do trenó nasce apagado, como nos lugares. */
const naHora = (prop: Prop, hora: HoraDaCena): Prop => {
  if (hora === 'noite') return prop
  if (prop.mobilia === 'lampiao') return { ...prop, mobiliaVersao: 'gasApagado' }
  return prop.mobilia === 'trenoAVapor' ? { ...prop, efeitos: { ...prop.efeitos, janela: { desligado: true } } } : prop
}

/** O mapa com o bairro por cima, no andar dado, com o canto em `canto` (em casas). */
export function comOBairro(map: MapData, piso: number, hora: HoraDaCena, novoId: () => string, canto: Ponto = [0, 0]): CenaFeita {
  const { grid } = map
  const [cx, cy] = canto
  const doPiso = piso === 0 ? {} : { piso }
  const no = (p: Ponto): { x: number; y: number } => ({ x: (cx + p[0]) * grid, y: (cy + p[1]) * grid })
  const doChao = ({ forma, material, borda }: ChaoDoBairro): FloorPiece[] => (forma === null ? [] : [{ id: novoId(), op: 'add', modifiers: {}, shape: naGrade(forma, grid, canto), ...doPiso, material, ...(borda === undefined ? {} : { borda }) }])
  const props = OBJETOS.map((o): Prop => naHora(objetoNoMapa(o, grid, piso, novoId, canto), hora))
  const walls = ([[[0.6, MURALHA_Y], [PORTAO_X - MEIO_PORTAO, MURALHA_Y]], [[PORTAO_X + MEIO_PORTAO, MURALHA_Y], [LARGURA_DO_BAIRRO - 0.6, MURALHA_Y]]] satisfies [Ponto, Ponto][]).map(([de, ate]): Wall => ({
    ...buildWallFromDraft(novoId(), no(de), no(ate)), material: MURALHA.material, thickness: MURALHA.espessura, color: corDaTinta('vinho'), ...doPiso,
  }))
  const carimbos = NATUREZA.map(([tipo, x, y, casas]): Carimbo => ({ id: novoId(), tipo, ...no([x, y]), tamanho: casas * grid, giro: 0, ...doPiso }))
  const riscos = BEIRAS.map(([de, ate]): RiscoDeBarranco => {
    const passos = Math.ceil((ate - de) / 4)
    return { id: novoId(), pontos: Array.from({ length: passos + 1 }, (_nada, i) => no(naCratera(de + ((ate - de) * i) / passos))), lado: 1, altura: 'alto', material: 'neve', ...doPiso }
  })
  const barranco = map.barranco ?? { quadrado: grid, origem: { x: 0, y: 0 }, riscos: [], quadrados: [], rampas: [] }
  const comMuralha: MapData = {
    ...map, width: Math.max(map.width, cx + LARGURA_DO_BAIRRO), height: Math.max(map.height, cy + ALTURA_DO_BAIRRO), floor: [...map.floor, ...doChao({ forma: FORRO, material: 'neve' })], walls: [...map.walls, ...walls], props: [...map.props, ...props],
    carimbos: [...(map.carimbos ?? []), ...carimbos], barranco: { ...barranco, riscos: [...barranco.riscos, ...riscos] },
  }
  // As ruas e as manchas chegam depois dos lugares: cada um traz a neve dele, e ela subiria por cima de tudo o que já estivesse ali.
  const comLugares = LUGARES.reduce((m, { escolhas, em, nome }) => comOLugar(m, piso, { ...escolhas, hora }, { em: [cx + em[0], cy + em[1]] }, novoId, { nome })?.map ?? m, comMuralha)
  const comRuas: MapData = { ...comLugares, floor: chaoComOLugar(comLugares.floor, CHAOS.flatMap(doChao), grid) }
  const nevando = comNeveCaindo(comRuas, NEVE_FINA)
  const feita = comFundoEHora(nevando ?? comRuas, hora, FUNDO[hora], 'Nesta cena só se anda e se vê no Chão. Para os jogadores verem a neve em volta, deixe "Fora do Chão" livre na página Cena.')
  return nevando !== null ? feita : { ...feita, avisos: [...feita.avisos, 'A cena já tinha a neve do Ambiente, e ela ficou.'] }
}
