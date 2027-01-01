/**
 * A CENA PRONTA "QUADRA DIESELPUNK" (31/12/2026): a fábrica e o arranha-céu inteiros, a avenida, a linha de carga com o trem que cruza e o pátio
 * das chaminés. Os dois lugares entram na lista dos lugares prontos: o mestre muda o estado, refaz ou tira cada um. A cena entra por cima do que
 * existe e nada sai; o mapa só cresce, e só se for menor que ela. Pura.
 */
import { buildFormaLivre } from '../../lib/floorTool'
import { MATERIAIS } from '../../texturas/meioTermo/materiais'
import type { FloorPiece, FloorShape, MapData, Prop, TipoMobilia } from '../../types/map'
import type { EscolhasDoLugar } from '../../types/mapa/lugares'
import { comFundoEHora, naGrade, objetoNoMapa, xy, type CenaFeita, type DeAntesDaCena, type HoraDaCena, type ObjetoDaCena, type Ponto } from '../cenaPronta/apoio'
import { LADOS_DA_CENA } from '../cenaPronta/lados'
import { comOLugar, O_TREM_NAO_COUBE } from '../lugares/montar'
import type { PlantaDoLugar } from '../lugares/planta'
import { ligacoesDaPlanta } from './extras'

const [LARGURA_DA_QUADRA, ALTURA_DA_QUADRA] = LADOS_DA_CENA.quadraDieselpunk

/** A rua que passa entre os dois prédios, e a avenida em que ela dá. */
const RUA_X = 39.8
const AVENIDA_Y = 33.2
const LINHA_Y = 41.4

const LUGARES: readonly { readonly escolhas: EscolhasDoLugar; readonly em: Ponto; readonly nome: string }[] = [
  { escolhas: { tipo: 'fabricaDeMotores', tamanho: 'medio', cor: 'vinho', entrada: 0, gente: 'media', semente: 41, chamines: 4 }, em: [0, 0], nome: 'MOTORES' },
  { escolhas: { tipo: 'arranhaCeu', tamanho: 'medio', cor: 'ocre', entrada: 0, gente: 'media', semente: 12 }, em: [44, 2], nome: 'A TORRE' },
]

const livre = (...pontos: readonly Ponto[]): FloorShape | null => buildFormaLivre(pontos.map(xy))

/** O chão, do de baixo para o de cima. */
const CHAOS: readonly { readonly forma: FloorShape | null; readonly material: string; readonly borda?: number }[] = [
  // As ruas e o pátio de cada prédio são o mesmo asfalto: o terreno do lugar some dentro dele.
  { forma: livre([0, 0], [LARGURA_DA_QUADRA, 0], [LARGURA_DA_QUADRA, ALTURA_DA_QUADRA], [0, ALTURA_DA_QUADRA]), material: 'asfalto-com-oleo' },
  { forma: livre([0, 37.2], [RUA_X - 3, 37.2], [RUA_X - 3.4, ALTURA_DA_QUADRA], [0, ALTURA_DA_QUADRA]), material: 'patio-de-carvao', borda: 0.8 },
  { forma: livre([RUA_X + 3, 37.2], [LARGURA_DA_QUADRA, 37.2], [LARGURA_DA_QUADRA, ALTURA_DA_QUADRA], [RUA_X + 3.3, ALTURA_DA_QUADRA]), material: 'patio-de-carvao', borda: 0.8 },
  // As calçadas, nos dois lados da rua e da avenida, e a laje onde o dirigível pousa.
  { forma: livre([0, 29.1], [36.2, 29.1], [36.2, 0], [37.3, 0], [37.3, 30.2], [0, 30.2]), material: 'concreto', borda: 0.2 },
  { forma: livre([42.3, 0], [43.4, 0], [43.4, 29.1], [LARGURA_DA_QUADRA, 29.1], [LARGURA_DA_QUADRA, 30.2], [42.3, 30.2]), material: 'concreto', borda: 0.2 },
  { forma: livre([0, 36.2], [37.3, 36.2], [37.3, 38], [0, 37.8]), material: 'concreto', borda: 0.2 },
  { forma: livre([42.3, 36.2], [LARGURA_DA_QUADRA, 36.2], [LARGURA_DA_QUADRA, 37.8], [42.3, 38]), material: 'concreto', borda: 0.2 },
  { forma: livre([44.4, 45.4], [69.6, 44.8], [71.4, 52.8], [45.6, 53]), material: 'concreto', borda: 0.8 },
  // A rua gasta: três trechos remendados, cada um do seu tamanho.
  ...[
    livre([8.2, AVENIDA_Y - 2.6], [15.4, AVENIDA_Y - 2.3], [14.8, AVENIDA_Y + 1.4], [8.8, AVENIDA_Y + 1.9]),
    livre([52.6, AVENIDA_Y - 0.6], [57.8, AVENIDA_Y - 1], [58.4, AVENIDA_Y + 2.6], [53.2, AVENIDA_Y + 2.7]),
    livre([RUA_X - 2.1, 14.8], [RUA_X + 1.8, 15.2], [RUA_X + 2, 20.6], [RUA_X - 1.8, 20.2]),
  ].map((forma) => ({ forma, material: 'asfalto-com-oleo-remendado', borda: 0.5 })),
  { forma: livre([RUA_X - 2.4, 27.4], [RUA_X + 2.4, 27.4], [RUA_X + 2.4, 29.8], [RUA_X - 2.4, 29.8]), material: 'faixa-de-pedestres' },
]

const OBJETOS: readonly ObjetoDaCena[] = [
  // A avenida: cada lampião num passo diferente, e o que está de passagem.
  { tipo: 'lampiao', em: [6.4, 37], versao: 'posteDeRua', vezes: [1.4, 1.4] },
  { tipo: 'lampiao', em: [22.6, 36.8], versao: 'posteDeRua', vezes: [1.4, 1.4] },
  { tipo: 'lampiao', em: [43.2, 29.6], versao: 'posteDeRua', vezes: [1.4, 1.4] },
  { tipo: 'lampiao', em: [58, 37], versao: 'posteDeRua', vezes: [1.4, 1.4] },
  { tipo: 'lampiao', em: [71.4, 36.9], versao: 'posteDeRua', vezes: [1.4, 1.4] },
  { tipo: 'meiaLagarta', em: [15.4, 34.6], giro: 2 },
  { tipo: 'caminhaoAntigo', em: [63.4, 31.9], versao: 'deCarga', giro: 181 },
  { tipo: 'carroAntigo', em: [49.4, 34.8], giro: -2, vezes: [1.2, 1.2] },
  { tipo: 'caminhaoAntigo', em: [40.9, 13.4], giro: 89 },
  { tipo: 'letreiroDeco', em: [31.2, 37], versao: 'gasto', giro: -3, vezes: [0.8, 0.8] },
  { tipo: 'hidrante', em: [36.7, 29.7] },
  // A linha: a cancela dos dois lados da rua e os postes de fio, desencontrados.
  { tipo: 'cancelaListrada', em: [35.4, 38.6], giro: 0 },
  { tipo: 'cancelaListrada', em: [44.6, 44], giro: 180 },
  { tipo: 'posteDeFio', em: [12.6, 38.8], giro: 90, vezes: [1.2, 1.2] },
  { tipo: 'posteDeFio', em: [27.4, 38.9], giro: 90, vezes: [1.2, 1.2] },
  { tipo: 'posteDeFio', em: [51, 38.7], giro: 90, vezes: [1.2, 1.2] },
  { tipo: 'posteDeFio', em: [66.6, 38.9], giro: 90, vezes: [1.2, 1.2] },
  // O pátio das chaminés, cada uma de uma altura.
  { tipo: 'chamineDeFabrica', em: [4.6, 47.2], versao: 'alta' },
  { tipo: 'chamineDeFabrica', em: [9.8, 50.6], giro: 40 },
  { tipo: 'chamineDeFabrica', em: [16.2, 46.4], versao: 'baixa', giro: 80 },
  { tipo: 'chamineDeFabrica', em: [23, 50.4], versao: 'alta', giro: 120 },
  { tipo: 'chamineDeFabrica', em: [31.2, 46.4], giro: 200 },
  { tipo: 'tanqueDeCombustivel', em: [16.2, 50.8], versao: 'rebitado', giro: -5, vezes: [1.4, 1.4] },
  { tipo: 'siloDeGraos', em: [31.6, 51], versao: 'bateria', vezes: [1.3, 1.3] },
  { tipo: 'pilhaDeMinerio', em: [10.4, 46], versao: 'carvao', vezes: [1.9, 1.9] },
  { tipo: 'pilhaDeMinerio', em: [27.2, 45], versao: 'carvao', giro: 60, vezes: [1.4, 1.4] },
  { tipo: 'conteiner', em: [21.4, 45.6], giro: 7 },
  { tipo: 'tamborQuimico', em: [19.4, 48.4], giro: 20 },
  { tipo: 'tamborQuimico', em: [20.3, 48.9], giro: 75, versao: 'tombado' },
  // O campo de pouso do outro lado da rua, com o dirigível no chão.
  { tipo: 'dirigivelDeGuerra', em: [58.6, 48.9], giro: -3 },
  { tipo: 'holofoteDeVigia', em: [46.8, 51], versao: 'deBusca', giro: 150 },
  { tipo: 'geradorDeFora', em: [68.6, 45.6], versao: 'enferrujado', giro: 8 },
  { tipo: 'pilhaTortaDeCaixotes', em: [47.2, 46.6], giro: -14 },
  { tipo: 'barril', em: [70.8, 51.2] },
]

/** O dirigível é o de guerra pintado de cinza, e o carro da avenida é de outra cor que a do carro da torre. */
const PINTURA: Readonly<Partial<Record<TipoMobilia, Pick<Prop, 'mobiliaCor' | 'mobiliaCorDaLinha'>>>> = {
  dirigivelDeGuerra: { mobiliaCorDaLinha: MATERIAIS.cinza.hex },
  carroAntigo: { mobiliaCor: MATERIAIS.ardosia.hex },
}
/** De dia, o que só faz sentido aceso de noite nasce apagado, como nos lugares. O poste tem a versão dele, sem a chama no vidro. */
const SO_DE_NOITE: ReadonlySet<Prop['mobilia']> = new Set<Prop['mobilia']>(['letreiroDeco', 'holofoteDeVigia', 'caminhaoAntigo', 'meiaLagarta'])

const A_LINHA: Pick<PlantaDoLugar, 'trilhos' | 'trem'> = {
  trilhos: [{ tipo: 'carga', pontos: [[0.5, LINHA_Y + 0.7], [20, LINHA_Y + 0.2], [RUA_X, LINHA_Y], [56, LINHA_Y - 0.1], [LARGURA_DA_QUADRA - 0.5, LINHA_Y + 0.4]] }],
  trem: { trilho: 0, em: [18, LINHA_Y + 0.2], vagoes: [{ tipo: 'diesel' }, { tipo: 'minerio' }, { tipo: 'tanque' }, { tipo: 'fechado' }], sozinho: true },
}

const FUNDO: Readonly<Record<HoraDaCena, NonNullable<MapData['ladoDeFora']>>> = {
  dia: { paisagem: 'cidade', altura: 'rente', cor: '#5b574e' },
  noite: { paisagem: 'cidade', altura: 'rente', cor: '#5b574e', hora: 'noite' },
}
/** A fumaça fina que fica no ar, da cor da que sai das chaminés. */
const FUMACA_NO_AR = { ligada: true, intensidade: 22 }

const naHora = (prop: Prop, hora: HoraDaCena): Prop => {
  if (hora === 'noite') return prop
  if (prop.mobilia === 'lampiao') return { ...prop, mobiliaVersao: 'posteApagado' }
  return SO_DE_NOITE.has(prop.mobilia) ? { ...prop, efeitos: { ...prop.efeitos, janela: { desligado: true } } } : prop
}

/** O mapa com a quadra por cima, no andar dado, com o canto em `canto` (em casas). `linhas` = as da quadra que esta refaz. */
export function comAQuadra(map: MapData, piso: number, hora: HoraDaCena, novoId: () => string, canto: Ponto = [0, 0], { linhas }: DeAntesDaCena = {}): CenaFeita {
  const { grid } = map
  const [cx, cy] = canto
  const doPiso = piso === 0 ? {} : { piso }
  const floor = CHAOS.flatMap(({ forma, material, borda }): FloorPiece[] => (forma === null ? [] : [{ id: novoId(), op: 'add', modifiers: {}, shape: naGrade(forma, grid, canto), ...doPiso, material, ...(borda === undefined ? {} : { borda }) }]))
  const props = OBJETOS.map((o): Prop => ({ ...naHora(objetoNoMapa(o, grid, piso, novoId, canto), hora), ...PINTURA[o.tipo] }))
  const comRuas: MapData = { ...map, width: Math.max(map.width, cx + LARGURA_DA_QUADRA), height: Math.max(map.height, cy + ALTURA_DA_QUADRA), floor: [...map.floor, ...floor], props: [...map.props, ...props] }
  const { trilhos, trens } = ligacoesDaPlanta(comRuas, A_LINHA, { piso, no: ([x, y]) => ({ x: (cx + x) * grid, y: (cy + y) * grid }), novoId, ...(linhas === undefined ? {} : { linhas }) })
  const comTrem: MapData = { ...comRuas, trilhos: [...(map.trilhos ?? []), ...trilhos], ...(trens.length === 0 ? {} : { trens: [...(map.trens ?? []), ...trens] }) }
  const comLugares = LUGARES.reduce((m, { escolhas, em, nome }) => comOLugar(m, piso, { ...escolhas, hora }, { em: [cx + em[0], cy + em[1]] }, novoId, { nome })?.map ?? m, comTrem)
  const semFumaca = map.ambiente?.fumaca === undefined
  const comAr: MapData = semFumaca ? { ...comLugares, ambiente: { ...map.ambiente, fumaca: FUMACA_NO_AR } } : comLugares
  const feita = comFundoEHora(comAr, hora, FUNDO[hora], 'Nesta cena só se anda e se vê no Chão. Para os jogadores verem a cidade em volta, deixe "Fora do Chão" livre na página Cena.')
  return { ...feita, avisos: [...feita.avisos, ...(semFumaca ? [] : ['A cena já tinha a fumaça do Ambiente, e ela ficou.']), ...(trens.length === 0 ? [O_TREM_NAO_COUBE] : [])] }
}
