/**
 * MATERIAIS dos móveis no lugar da cor livre (tabela de
 * `docs/design/objetos/README.md:44-58`, decisão do usuário de 20/10/2026).
 *
 * Cada material tem dois tons:
 * - `hex`: o tom OFICIAL do protótipo de objetos (linha 58 do README). É o
 *   que o painel grava nos campos de cor que já existem (`mobiliaCor`,
 *   `mobiliaCorDaLinha`, os 3 da cama), sem campo novo no arquivo;
 * - `tom`: o mesmo material na paleta do Meio-Termo, mais claro e quente
 *   (tabela TROCA de `docs/design/vila-meio-termo/prototipo/meio.js:153-158`).
 *   É o que o desenho pinta.
 *
 * Mapa antigo guarda cor livre: `materialMaisPerto` troca a cor pelo material
 * de `hex` mais perto em OKLab DENTRO da lista do lugar (madeira, aros,
 * cobertor...). Assim o mapa migra no desenho e o arquivo não é regravado.
 */
import { porMovelDasSalas } from '../../lib/mobilia/doMovelDeImagem/todos'
import type { TipoMobilia } from '../../lib/mobilia/tipos'
import { PALETA_MEIO_TERMO, type TokenDaPaleta } from './paleta'

export type ClasseDoMaterial = 'madeira' | 'metal' | 'tecido' | 'pedra' | 'palha' | 'corda' | 'casca' | 'folha'

export type IdDoMaterial =
  | 'carvalho' | 'nogueira' | 'pinho' | 'cerejeira' | 'velha'
  | 'ferro' | 'latao' | 'arame'
  | 'linho' | 'vinho' | 'azul' | 'musgo' | 'ocre' | 'roxo' | 'cinza'
  | 'granito' | 'arenito' | 'ardosia' | 'barro'
  | 'palha' | 'corda'
  | 'lenhaCarvalho' | 'lenhaPinho' | 'lenhaBetula'
  | 'buxo' | 'alfeneiro'
  | 'inox' | 'marmore'
  | 'obsidiana' | 'gelo' | 'osso' | 'cobre'
  | 'rochaParda' | 'rochaVulcanica' | 'rochaCristal'
  | 'ferroNegro' | 'cobreVerde'

/** Opções que usam a madeira do próprio móvel: o assento "Madeira" da cadeira e as "Varas" da cerca. Não têm cor própria. */
export type ReferenciaAMadeira = 'mesma' | 'varas'

export type OpcaoDeMaterial = IdDoMaterial | ReferenciaAMadeira

export interface Material {
  readonly id: IdDoMaterial
  readonly nome: string
  readonly classe: ClasseDoMaterial
  /** Tom oficial (`#rrggbb`), o que vai para o arquivo. */
  readonly hex: string
  /** Tom do Meio-Termo (`#rrggbb`), o que o desenho pinta. */
  readonly tom: string
}

const COR_HEX = /^#[0-9a-f]{6}$/i

function hexDoRgb(r: number, g: number, b: number): string {
  return '#' + [r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('')
}

function canalDoHex(hex: string, posicao: 0 | 1 | 2): number {
  return parseInt(hex.slice(1 + posicao * 2, 3 + posicao * 2), 16)
}

/** A cor da paleta do Meio-Termo com a luz multiplicada por `fator`, como `corDe` em `meio.js:164`. */
export function tomDoMeio(token: TokenDaPaleta, fator: number): string {
  const base = PALETA_MEIO_TERMO[token].base
  const canal = (posicao: 0 | 1 | 2): number => Math.min(255, Math.max(0, Math.round(canalDoHex(base, posicao) * fator)))
  return hexDoRgb(canal(0), canal(1), canal(2))
}

function material(id: IdDoMaterial, nome: string, classe: ClasseDoMaterial, hex: string, token: TokenDaPaleta, fator: number): Material {
  return { id, nome, classe, hex, tom: tomDoMeio(token, fator) }
}

/**
 * Tom PRÓPRIO do material no móvel, fora da regra "token x fator": a cerejeira
 * como nogueira x 1,12 saía igual à nogueira (diferença OKLab 0,025 a 0,035) e
 * a lã azul como a telha azul saturava demais. Revisão de design da MT2.
 */
const TOM_DA_CEREJEIRA = '#926149'
const TOM_DA_LA_AZUL = '#4b648e'
/** Barro do vaso: a terracota (#b56e50) saturava 0,56 antes da textura; este fica em 0,46. */
const TOM_DO_BARRO = '#a8735a'
/** Folhas da sebe (MT5): o buxo é o verde escuro da vila mais calmo; o alfeneiro, o claro. */
const TOM_DO_BUXO = '#557f57'
const TOM_DO_ALFENEIRO = '#74955c'
/**
 * O inox e o mármore (16/11/2026, lista do que faltava nas referências: a bancada de inox, a mesa de metal e a coluna
 * de mármore). O inox pinta o aço escovado da geladeira (`INOX` em `moveis/geladeira.ts`); o mármore é o branco
 * quebrado e frio do chão de mármore, sem chegar ao branco do papel.
 */
const TOM_DO_INOX = '#a9adaf'
const TOM_DO_MARMORE = '#cfcabf'
/**
 * Lava, gelo e inferno como MATERIAL (I0-d do plano de arte por tema, 28/11/2026, `docs/design/arte-temas/PLANO.md`,
 * Decisão 4): todo objeto de pedra ganha a cara de obsidiana, gelo ou osso, e todo de metal a de cobre, sem desenho
 * novo. Os tons de partida do plano, na régua "não estoura" (canal até 245, saturação contida): a obsidiana é o escuro
 * puxado para o violeta frio (o `#2a2630` do plano saía chapado na folha de 28/11: o grão e o epitáfio sumiam; subiu
 * para `#45424a`, com o violeta contido); o gelo, o azul acinzentado sem chegar ao branco; o osso, o creme gasto; o cobre,
 * o marrom avermelhado sem o brilho de moeda nova.
 */
const TOM_DA_OBSIDIANA = '#45424a'
const TOM_DO_GELO = '#b9cfd8'
const TOM_DO_OSSO = '#cfc3a6'
const TOM_DO_COBRE = '#9a5f3c'
const TOM_DA_LA_ROXA = '#5f4c74'
const TOM_DA_LA_CINZA = '#7d7a74'
/** A rocha da caverna (29/12/2026), nas três cores que as pedras ainda não tinham: a parda, a da lava fria e a do cristal. */
const TOM_DA_ROCHA_PARDA = '#9c836b'
const TOM_DA_ROCHA_VULCANICA = '#6c5f65'
const TOM_DA_ROCHA_DE_CRISTAL = '#7a769e'
/** O ferro pintado de preto e o cobre de sereno (29/12/2026, o céu steampunk): a chapa da máquina e o verde que o tempo põe no cobre. */
const TOM_DO_FERRO_NEGRO = '#4a4c52'
const TOM_DO_COBRE_VERDE = '#6b9a8a'

/**
 * Carvalho e madeira velha no MÓVEL ficam mais escuros que o token da vila
 * (que segue como está): com o tom do token, a mesa de carvalho (L 0,603) e a
 * velha (0,592) sumiam no chão do app (L 0,615).
 */
const LUZ_DO_CARVALHO_NO_MOVEL = 0.91
const LUZ_DA_VELHA_NO_MOVEL = 0.78

function materialDeTomProprio(id: IdDoMaterial, nome: string, classe: ClasseDoMaterial, hex: string, tom: string): Material {
  return { id, nome, classe, hex, tom }
}

export const MATERIAIS: Readonly<Record<IdDoMaterial, Material>> = {
  carvalho: material('carvalho', 'Carvalho', 'madeira', '#8b6b47', 'carvalho', LUZ_DO_CARVALHO_NO_MOVEL),
  nogueira: material('nogueira', 'Nogueira', 'madeira', '#5f4532', 'nogueira', 1),
  pinho: material('pinho', 'Pinho', 'madeira', '#a3875f', 'pinho', 1),
  cerejeira: materialDeTomProprio('cerejeira', 'Cerejeira', 'madeira', '#7c4b37', TOM_DA_CEREJEIRA),
  velha: material('velha', 'Madeira velha', 'madeira', '#7b776e', 'granito', LUZ_DA_VELHA_NO_MOVEL),
  ferro: material('ferro', 'Ferro', 'metal', '#4c4e51', 'ferro', 1),
  latao: material('latao', 'Latão', 'metal', '#9c8044', 'latao', 1),
  arame: material('arame', 'Arame', 'metal', '#56585b', 'ferro', 1.05),
  linho: material('linho', 'Linho cru', 'tecido', '#c1b59c', 'linho', 1),
  vinho: material('vinho', 'Lã vinho', 'tecido', '#6d3337', 'vinho', 1),
  azul: materialDeTomProprio('azul', 'Lã azul', 'tecido', '#41526a', TOM_DA_LA_AZUL),
  musgo: material('musgo', 'Lã musgo', 'tecido', '#5a6344', 'musgo', 1),
  ocre: material('ocre', 'Lã ocre', 'tecido', '#977842', 'ocre', 1),
  granito: material('granito', 'Granito', 'pedra', '#7e7b76', 'granito', 1),
  arenito: material('arenito', 'Arenito', 'pedra', '#9a8669', 'pinho', 0.95),
  ardosia: material('ardosia', 'Ardósia', 'pedra', '#585d61', 'ardosia', 1),
  // O vaso de planta (MT4): o barro do protótipo da vila (#8a5a46) é o oficial; o tom
  // pintado é a telha de terracota do Meio-Termo mais clara e menos viva.
  barro: materialDeTomProprio('barro', 'Barro', 'pedra', '#8a5a46', TOM_DO_BARRO),
  palha: material('palha', 'Palha', 'palha', '#b0995f', 'palha', 1),
  corda: material('corda', 'Corda', 'corda', '#a08a62', 'corda', 1),
  lenhaCarvalho: material('lenhaCarvalho', 'Carvalho', 'casca', '#55453a', 'lenha', 1),
  lenhaPinho: material('lenhaPinho', 'Pinho', 'casca', '#6c4c3a', 'lenha', 1.1),
  lenhaBetula: material('lenhaBetula', 'Bétula', 'casca', '#cbc4b4', 'linho', 1),
  // As folhas da sebe (MT5). O verde da vila (#55ae74, #469a63) dá saturação HSV 0,51 a 0,55
  // antes da sombra; estes tons ficam em 0,35 e 0,40, contidos como o resto do mapa.
  buxo: materialDeTomProprio('buxo', 'Buxo', 'folha', '#3d5e40', TOM_DO_BUXO),
  alfeneiro: materialDeTomProprio('alfeneiro', 'Alfeneiro', 'folha', '#5a7a48', TOM_DO_ALFENEIRO),
  // 16/11/2026: o inox entra nos metais e o mármore nas pedras, no FIM de cada lista (o padrão de cada lugar não muda).
  inox: materialDeTomProprio('inox', 'Inox', 'metal', '#9da2a5', TOM_DO_INOX),
  marmore: materialDeTomProprio('marmore', 'Mármore', 'pedra', '#d3cec4', TOM_DO_MARMORE),
  // 28/11/2026 (I0-d): obsidiana, gelo e osso no FIM das pedras; cobre no FIM dos metais. O tom oficial (o que o
  // painel grava) é o vizinho escuro do tom pintado, como no inox e no mármore, e nenhum bate com um de antes.
  obsidiana: materialDeTomProprio('obsidiana', 'Obsidiana', 'pedra', '#38353d', TOM_DA_OBSIDIANA),
  gelo: materialDeTomProprio('gelo', 'Gelo', 'pedra', '#adc4ce', TOM_DO_GELO),
  osso: materialDeTomProprio('osso', 'Osso', 'pedra', '#c4b89a', TOM_DO_OSSO),
  cobre: materialDeTomProprio('cobre', 'Cobre', 'metal', '#8c5535', TOM_DO_COBRE),
  // 22/12/2026 (item 16): os dois tecidos dos tapetes novos. Só eles os oferecem; nenhuma peça de antes muda de cor.
  roxo: materialDeTomProprio('roxo', 'Lã roxa', 'tecido', '#57456b', TOM_DA_LA_ROXA),
  cinza: materialDeTomProprio('cinza', 'Lã cinza', 'tecido', '#73706a', TOM_DA_LA_CINZA),
  // 29/12/2026 (a mina e a caverna): as três rochas que faltavam. Só as peças do subsolo as oferecem (`ROCHAS`).
  rochaParda: materialDeTomProprio('rochaParda', 'Rocha parda', 'pedra', '#917a63', TOM_DA_ROCHA_PARDA),
  rochaVulcanica: materialDeTomProprio('rochaVulcanica', 'Rocha vulcânica', 'pedra', '#61555b', TOM_DA_ROCHA_VULCANICA),
  rochaCristal: materialDeTomProprio('rochaCristal', 'Rocha de cristal', 'pedra', '#6e6a92', TOM_DA_ROCHA_DE_CRISTAL),
  // 29/12/2026 (o céu steampunk): só as máquinas a vapor, a engrenagem e os canos os oferecem (`METAIS_DO_VAPOR`).
  ferroNegro: materialDeTomProprio('ferroNegro', 'Ferro negro', 'metal', '#3e4046', TOM_DO_FERRO_NEGRO),
  cobreVerde: materialDeTomProprio('cobreVerde', 'Cobre esverdeado', 'metal', '#5c8a7a', TOM_DO_COBRE_VERDE),
}

/** A opção é um material com cor própria (e não a madeira do móvel)? */
export function ehMaterial(opcao: OpcaoDeMaterial): opcao is IdDoMaterial {
  return opcao !== 'mesma' && opcao !== 'varas'
}

/** Um lugar de material num móvel (a madeira, os aros, o cobertor...), com as opções e o padrão. */
export interface LugarDeMaterial {
  readonly id: string
  readonly nome: string
  readonly opcoes: readonly OpcaoDeMaterial[]
  readonly padrao: OpcaoDeMaterial
  /**
   * As opções em que uma cor LIVRE pode cair (`materialMaisPerto`): as que o lugar já tinha antes de 16/11/2026. As
   * outras opções da lista só valem pelo tom oficial exato, que é o que o painel grava ao escolhê-las.
   */
  readonly opcoesDaCorLivre: readonly OpcaoDeMaterial[]
}

/**
 * Os materiais que entraram em 16/11/2026 em listas que já existiam: o inox nos metais e o mármore nas pedras. A cor
 * livre de mapa antigo (a "Cor da linha" de 29/09 a 20/10) não cai neles, senão o mapa salvo mudaria de cara (o
 * puxador #c0c0c0 de latão viraria inox, o poço #e0e0e0 de arenito viraria mármore: auditoria de 16/11/2026).
 */
// Obsidiana, gelo, osso e cobre (28/11/2026, I0-d) pela mesma regra: a cor livre de antes não cai neles.
const SO_PELO_TOM_OFICIAL: ReadonlySet<OpcaoDeMaterial> = new Set<OpcaoDeMaterial>(['inox', 'marmore', 'obsidiana', 'gelo', 'osso', 'cobre', 'rochaParda', 'rochaVulcanica', 'rochaCristal', 'ferroNegro', 'cobreVerde'])

const MADEIRAS: readonly OpcaoDeMaterial[] = ['carvalho', 'nogueira', 'pinho', 'cerejeira', 'velha']
// O inox (16/11/2026) e o mármore entram no fim: o mapa que já escolheu ferro, latão, granito, arenito ou ardósia
// grava o tom oficial dele, que continua voltando a ele mesmo (`materialMaisPerto`), e o padrão de cada lugar é o de antes.
const METAIS: readonly OpcaoDeMaterial[] = ['ferro', 'latao', 'inox', 'cobre']
/** Os metais da casa de máquinas: os de sempre, mais o ferro preto e o cobre que o tempo esverdeou. */
const METAIS_DO_VAPOR: readonly OpcaoDeMaterial[] = [...METAIS, 'ferroNegro', 'cobreVerde']
const TECIDOS: readonly OpcaoDeMaterial[] = ['linho', 'vinho', 'azul', 'musgo', 'ocre']
const TECIDOS_DE_TAPETE: readonly OpcaoDeMaterial[] = [...TECIDOS, 'roxo', 'cinza']
/** A tinta da lataria, a mesma lista da moto e do caminhão de hoje, mais o cinza de guerra. */
const TINTAS_DE_LATARIA: readonly OpcaoDeMaterial[] = ['inox', 'marmore', 'ardosia', 'vinho', 'azul', 'musgo', 'ocre', 'linho', 'cinza']
/** A máquina a diesel sai pintada ou no metal. */
const DA_MAQUINA_A_DIESEL: readonly OpcaoDeMaterial[] = [...METAIS_DO_VAPOR, 'vinho', 'azul', 'musgo', 'ocre', 'cinza']
const PEDRAS: readonly OpcaoDeMaterial[] = ['granito', 'arenito', 'ardosia', 'marmore', 'obsidiana', 'gelo', 'osso']
/** As seis cores da rocha da caverna, na ordem do painel: cinza, parda, vulcânica, de gelo, de deserto e de cristal. */
const ROCHAS: readonly OpcaoDeMaterial[] = ['granito', 'rochaParda', 'rochaVulcanica', 'gelo', 'arenito', 'rochaCristal']

function lugar(
  id: string,
  nome: string,
  opcoes: readonly OpcaoDeMaterial[],
  padrao: OpcaoDeMaterial,
  opcoesDaCorLivre: readonly OpcaoDeMaterial[] = opcoes.filter((opcao) => !SO_PELO_TOM_OFICIAL.has(opcao)),
): LugarDeMaterial {
  return { id, nome, opcoes, padrao, opcoesDaCorLivre }
}

/** As quatro cores de quem voa: o que muda de um para outro é a tinta do casco de fábrica. */
const doDirigivel = (casco: (typeof TECIDOS_DE_TAPETE)[number]): readonly LugarDeMaterial[] => [
  lugar('balao', 'Balão', TECIDOS_DE_TAPETE, 'linho'), lugar('casco', 'Casco', TECIDOS_DE_TAPETE, casco), lugar('detalhes', 'Detalhes', METAIS_DO_VAPOR, 'latao'), lugar('gondola', 'Gôndola', MADEIRAS, 'nogueira'),
]

/** Os lugares de material de cada móvel (a cama tem as 3 cores de hoje: madeira, cobertor e travesseiro). */
export const LUGARES_DE_MATERIAL: Readonly<Record<TipoMobilia, readonly LugarDeMaterial[]>> = {
  barril: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho'), lugar('aros', 'Aros', METAIS, 'ferro')],
  caixa: [lugar('madeira', 'Madeira', MADEIRAS, 'pinho')],
  bau: [lugar('madeira', 'Madeira', MADEIRAS, 'nogueira'), lugar('ferragens', 'Ferragens', METAIS, 'latao')],
  catre: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho'), lugar('cobertor', 'Cobertor', TECIDOS, 'vinho'), lugar('travesseiro', 'Travesseiro', TECIDOS, 'linho')],
  mesa: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho')],
  // O assento ESTOFADO (16/11/2026): os tecidos entram depois da palha, que segue o padrão; a cadeira sem cor gravada
  // no assento (todas as de antes: só a palha dava para gravar) abre de palha como sempre. A cor livre de antes também
  // fica na palha (o preto não vira lã vinho): os tecidos só valem pelo tom oficial exato.
  cadeira: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho'), lugar('assento', 'Assento', ['mesma', 'palha', ...TECIDOS], 'palha', ['mesma', 'palha'])],
  cerca: [lugar('madeira', 'Mourões', MADEIRAS, 'carvalho'), lugar('ligacao', 'Entre os mourões', ['varas', 'corda', 'arame'], 'varas')],
  armario: [lugar('madeira', 'Madeira', MADEIRAS, 'pinho'), lugar('puxadores', 'Puxadores', METAIS, 'ferro')],
  aparador: [lugar('madeira', 'Madeira', MADEIRAS, 'nogueira'), lugar('puxadores', 'Puxadores', METAIS, 'latao')],
  fogueira: [lugar('pedras', 'Pedras', ['granito', 'arenito', 'ardosia'], 'granito'), lugar('lenha', 'Lenha', ['lenhaCarvalho', 'lenhaPinho', 'lenhaBetula'], 'lenhaCarvalho')],
  tapete: [lugar('tecido', 'Tecido', TECIDOS, 'azul')],
  // Peças novas do lote 1 (MT4). O primeiro lugar vai na "Cor" do arquivo; o segundo, na "Cor da linha".
  mesaQuadrada: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho')],
  mesaRedonda: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho')],
  lapide: [lugar('pedra', 'Pedra', PEDRAS, 'granito')],
  vaso: [lugar('vaso', 'Vaso', ['barro', 'arenito', 'granito'], 'barro')],
  lampiao: [lugar('metal', 'Metal', METAIS, 'ferro')],
  quadroDeAvisos: [lugar('madeira', 'Madeira', MADEIRAS, 'nogueira')],
  poco: [lugar('pedras', 'Pedras', PEDRAS, 'granito'), lugar('madeira', 'Madeira', MADEIRAS, 'carvalho')],
  barraca: [lugar('toldo', 'Toldo', TECIDOS, 'vinho'), lugar('madeira', 'Madeira', MADEIRAS, 'pinho')],
  carroca: [lugar('madeira', 'Madeira', MADEIRAS, 'nogueira'), lugar('aros', 'Aros', METAIS, 'ferro')],
  // Lote 2 (MT5). As flores da sebe e da jardineira são fixas (tons contidos da vila).
  sebe: [lugar('folhas', 'Folhas', ['buxo', 'alfeneiro'], 'buxo')],
  jardineira: [lugar('madeira', 'Madeira', MADEIRAS, 'nogueira')],
  arcoDoPortao: [lugar('madeira', 'Madeira', MADEIRAS, 'nogueira'), lugar('placa', 'Placa', MADEIRAS, 'pinho')],
  placaDeSeta: [lugar('madeira', 'Madeira', MADEIRAS, 'pinho')],
  tapeteLongo: [lugar('tecido', 'Tecido', TECIDOS, 'vinho')],
  // Objeto Fogo: sem material (o chão queimado e as brasas têm cor própria, como a chama da fogueira).
  fogo: [],
  // Muro de fogo (15/11/2026): sem material, como o Fogo.
  muroDeFogo: [],
  // Móveis de casa (28/10/2026). O primeiro lugar vai na "Cor"; o segundo, na "Cor da linha".
  fogao: [lugar('metal', 'Corpo', METAIS, 'ferro'), lugar('puxadores', 'Puxadores', METAIS, 'latao')],
  // A geladeira de inox (15/11/2026) não tem escolha: o aço é fixo, como a louça dos pratos. O mapa antigo com
  // madeira e latão escolhidos para a caixa de gelo de antes abre de inox.
  geladeira: [],
  // A pia moderna (15/11/2026): a pedra é a da bancada (era a da cuba) e a madeira, a do armário de baixo (era a do
  // tampo de tábuas); os nomes dizem onde cada uma aparece. A cuba e a torneira são de inox fixo, como a geladeira. O
  // mapa antigo abre com a pedra e a madeira que já tinha escolhido, agora na bancada e no armário.
  pia: [lugar('pedra', 'Bancada', PEDRAS, 'granito'), lugar('madeira', 'Armário', MADEIRAS, 'carvalho')],
  balcao: [lugar('madeira', 'Madeira', MADEIRAS, 'nogueira'), lugar('barra', 'Barra de pé', METAIS, 'latao')],
  // A mesa posta: a louça, a comida e a caneca têm cor própria (como as flores da jardineira); o que muda é a forma.
  pratos: [],
  privada: [lugar('madeira', 'Madeira', MADEIRAS, 'nogueira'), lugar('ferragens', 'Puxador', METAIS, 'latao')],
  sofa: [lugar('tecido', 'Estofado', TECIDOS, 'vinho'), lugar('madeira', 'Madeira', MADEIRAS, 'nogueira')],
  poltrona: [lugar('tecido', 'Estofado', TECIDOS, 'vinho'), lugar('madeira', 'Madeira', MADEIRAS, 'nogueira')],
  // Lareira e oficina (29/10/2026). A brasa, a cinza, a lenha da lareira e o couro do fole são fixos.
  lareira: [lugar('pedra', 'Pedra', PEDRAS, 'arenito'), lugar('madeira', 'Consolo', MADEIRAS, 'nogueira')],
  fornalha: [lugar('pedra', 'Pedra', PEDRAS, 'granito'), lugar('madeira', 'Fole', MADEIRAS, 'carvalho')],
  bigorna: [lugar('metal', 'Bigorna', METAIS, 'ferro'), lugar('madeira', 'Toco', MADEIRAS, 'carvalho')],
  balde: [lugar('madeira', 'Madeira', MADEIRAS, 'pinho'), lugar('aros', 'Aros', METAIS, 'ferro')],
  // Troncos e feno (29/10/2026). Os troncos têm a madeira da lenha da fogueira (a casca; o corte com os
  // anéis sai dela). O feno é a palha e a corda, fixas: um tom só, contido, sem escolha que não muda nada.
  troncos: [lugar('lenha', 'Madeira', ['lenhaCarvalho', 'lenhaPinho', 'lenhaBetula'], 'lenhaCarvalho')],
  feno: [],
  // O chafariz (02/11/2026): a pedra da bacia, da coluna e do prato, no arenito claro da praça (a água
  // azul-petróleo lê melhor sobre a pedra clara). A água é fixa, a mesma do poço e do balde.
  chafariz: [lugar('pedra', 'Pedra', PEDRAS, 'arenito')],
  // Os objetos de vento (02/11/2026): a madeira da torre (fazenda), a pedra e o telhado (moinho). As pás
  // em pé (a roda, as velas, o papel) têm cor própria, contida, como a água do chafariz.
  cataVento: [lugar('madeira', 'Torre', MADEIRAS, 'velha')],
  moinho: [lugar('pedra', 'Paredes', PEDRAS, 'arenito'), lugar('madeira', 'Telhado', MADEIRAS, 'nogueira')],
  cataVentoBrinquedo: [],
  // A ponte (03/11/2026): a madeira das tábuas, do corrimão e dos postes (Madeira e Corda) e a pedra do arco e
  // da mureta (Pedra). O painel mostra só o lugar da forma escolhida (`lib/mobilia/ponte.ts`); a corda é fixa.
  ponte: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho'), lugar('pedra', 'Pedra', PEDRAS, 'granito')],
  // O cemitério (07/11/2026), nos lugares da arte do estúdio (`godot/desenhado/exportado/movel-*`, que o
  // raster confere): a cova é terra de cor própria; o caixão fechado tem a madeira e as alças; no aberto as
  // alças e o forro são fixos.
  cova: [],
  caixao: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho'), lugar('ferragens', 'Alças', METAIS, 'ferro')],
  caixaoAberto: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho')],
  // Destroços e sucata (10/11/2026). Os destroços têm a madeira das tábuas (o carvalho, de partida: a velha,
  // cinza, ao lado da sucata lia como ferro); a quebra lascada sai dela, puxada para o cerne claro. O metal
  // das sucatas, a ferrugem e a tinta gasta dos tambores são fixos: escolher "latão" numa pilha de
  // ferro-velho não mudaria nada que se leia.
  destrocosDeMadeira: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho')],
  sucataChapas: [],
  sucataEngrenagens: [],
  sucataTambores: [],
  // O campinho (10/11/2026): o gramado, a terra batida, a cal das linhas e as traves têm cor própria.
  campinho: [],
  // Lote 1 dos 95 objetos novos (11/11/2026). O primeiro lugar vai na "Cor"; o segundo, na "Cor da linha".
  // Fixos: a palha, a corda e o saco do boneco; no altar, o latão dos castiçais e da tigela, a cera, a água e
  // a barra ocre do pano; as capas, os filetes e as folhas dos livros da estante; o pano cru, a corda e o
  // grão dos sacos (como no feno); a argamassa e o pó dos escombros (saem da pedra escolhida); as ferragens,
  // a corda e as balas do canhão (o cano de latão lê como canhão de bronze).
  bonecoDeTreino: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho')],
  pilar: [lugar('pedra', 'Pedra', PEDRAS, 'granito')],
  altar: [lugar('pedra', 'Pedra', PEDRAS, 'granito'), lugar('pano', 'Pano', TECIDOS, 'vinho')],
  estanteDeLivros: [lugar('madeira', 'Madeira', MADEIRAS, 'nogueira')],
  sacosDeGrao: [],
  bancoDePraca: [lugar('madeira', 'Ripas', MADEIRAS, 'carvalho'), lugar('ferragens', 'Pés e braços', METAIS, 'ferro')],
  escombrosDePedra: [lugar('pedra', 'Pedra', PEDRAS, 'granito')],
  canhao: [lugar('metal', 'Cano', METAIS, 'ferro'), lugar('madeira', 'Carreta', MADEIRAS, 'carvalho')],
  // Lote 2 dos 95 objetos novos (11/11/2026). O primeiro lugar vai na "Cor"; o segundo, na "Cor da linha".
  // Os puxadores do guarda-roupa levam junto as dobradiças e o espelho da fechadura. Fixos: no caldeirão, a
  // lenha, a cinza, a brasa, o caldo, os legumes e a concha (o latão dá um caldeirão de cobre); no forno, o
  // barro da cúpula, o tijolo, a fuligem, a lenha e os pães; a carga da prateleira (o pinho dos caixotes, o
  // barro, a estopa, a corda); o musgo e o líquen das pedras; a palha, a tinta dos anéis, a corda e as
  // flechas do alvo. A porta do mausoléu é de metal: de latão, lê como porta de bronze.
  guardaRoupa: [lugar('madeira', 'Madeira', MADEIRAS, 'cerejeira'), lugar('puxadores', 'Puxadores', METAIS, 'latao')],
  caldeirao: [lugar('metal', 'Caldeirão', METAIS, 'ferro'), lugar('pedras', 'Pedras', PEDRAS, 'granito')],
  fornoDePao: [lugar('pedra', 'Soleira', PEDRAS, 'granito'), lugar('madeira', 'Pá e tábua', MADEIRAS, 'pinho')],
  prateleiraDeDeposito: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho')],
  estatua: [lugar('pedra', 'Pedra', PEDRAS, 'granito')],
  pedrasERochas: [lugar('pedra', 'Pedra', PEDRAS, 'granito')],
  mausoleu: [lugar('pedra', 'Pedra', PEDRAS, 'granito'), lugar('porta', 'Porta', METAIS, 'ferro')],
  alvoDeArcoEFlecha: [lugar('madeira', 'Cavalete', MADEIRAS, 'carvalho')],
  // Lote 3 dos 95 objetos novos (11/11/2026). O primeiro lugar vai na "Cor"; o segundo, na "Cor da linha".
  // Fixos: na banca, o pinho dos caixotes, as frutas e verduras e a balança; as listras do toldo (de linho
  // cru, ou de vinho no toldo de linho, a regra da barraca), a corda e o latão dos ilhoses; o ferro das
  // ferramentas e da morsa da bancada e os cabos (trocam de madeira sozinhos, para não sumir no tampo); o
  // ferro e a água da pedra de amolar; o aço, o latão, o couro, as hastes e a pintura do escudo do suporte; a
  // palha, os panos, a corda e o corvo do espantalho; a água, a palha e o molhado do cocho (a casca é a dos
  // troncos, e o cerne lavrado sai dela). Os ossos e a antena não têm lugar: não existe osso na tabela, e o
  // alumínio da tela, o aço do mastro, o concreto e o cabo são fixos.
  bancaDeFrutas: [lugar('madeira', 'Mesa', MADEIRAS, 'carvalho')],
  toldoListrado: [lugar('toldo', 'Toldo', TECIDOS, 'vinho'), lugar('madeira', 'Estacas', MADEIRAS, 'pinho')],
  bancadaDeFerramentas: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho')],
  pedraDeAmolar: [lugar('pedra', 'Roda', PEDRAS, 'granito'), lugar('madeira', 'Cavalete', MADEIRAS, 'carvalho')],
  suporteDeArmas: [lugar('madeira', 'Madeira', MADEIRAS, 'nogueira')],
  espantalho: [lugar('madeira', 'Poste', MADEIRAS, 'nogueira')],
  cocho: [lugar('lenha', 'Madeira', ['lenhaCarvalho', 'lenhaPinho', 'lenhaBetula'], 'lenhaCarvalho')],
  ossos: [],
  antenaParabolica: [],
  // Lote 4 dos 95 objetos novos (11/11/2026). O primeiro lugar vai na "Cor"; o segundo, na "Cor da linha". A
  // cama de casal tem os três lugares da cama de solteiro, com os mesmos ids e na mesma ordem, e guarda o
  // cobertor (a colcha) e o travesseiro nos campos próprios dela (`ehCama` em `lib/mobilia.ts`). Fixos: na
  // escrivaninha, o couro verde do forro e o filete dourado, o papel, a tinta, a pena, o lacre e o castiçal;
  // no criado-mudo, o pires de latão, a cera, a chama e o halo e os livros; o lençol da cama e o do berço (o
  // `LENCOL` de `contexto.ts`), as listras cruas da manta e o coelho de pano; no biombo, o latão das
  // dobradiças e a linha do bordado (sai do próprio pano); no piano, o marfim e o ébano das teclas, o feltro,
  // o latão, a cera e a partitura; a cera, o pavio, as chamas e os halos do candelabro.
  escrivaninha: [lugar('madeira', 'Madeira', MADEIRAS, 'cerejeira'), lugar('puxadores', 'Puxadores', METAIS, 'latao')],
  criadoMudo: [lugar('madeira', 'Madeira', MADEIRAS, 'nogueira'), lugar('puxadores', 'Puxador', METAIS, 'latao')],
  camaDeCasal: [lugar('madeira', 'Madeira', MADEIRAS, 'nogueira'), lugar('cobertor', 'Cobertor', TECIDOS, 'azul'), lugar('travesseiro', 'Travesseiro', TECIDOS, 'linho')],
  berco: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho'), lugar('manta', 'Manta', TECIDOS, 'azul')],
  banqueta: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho')],
  biombo: [lugar('madeira', 'Moldura', MADEIRAS, 'nogueira'), lugar('pano', 'Pano', TECIDOS, 'linho')],
  piano: [lugar('madeira', 'Madeira', MADEIRAS, 'nogueira'), lugar('assento', 'Assento', TECIDOS, 'vinho')],
  candelabroDeChao: [lugar('metal', 'Metal', METAIS, 'ferro')],
  // Lote 5 dos 95 objetos novos (11/11/2026), a cozinha e o banheiro. O primeiro lugar vai na "Cor"; o
  // segundo, na "Cor da linha". Os metais da banheira são a torneira, as cruzetas, a correntinha e os pés; a
  // madeira da tina é a das aduelas e a do banquinho (os mesmos lugares do barril e do balde). Fixos: a louça,
  // a água, a espuma, o sabão e o tampão da banheira; o pano de linho, a água, o vapor e a escova da tina (um
  // objeto só guarda duas cores, e o pano não virou lugar); a louça com o filete azul, a água, o sabão e o
  // latão da barra do lavatório; o vidro, o barro, os panos, as conservas, o barbante, o ferro do varão, as
  // ervas e o alho da prateleira de potes; o aço, o ferro, o latão dos rebites, o peixe, os legumes e o pano
  // da mesa de corte (os cabos trocam de madeira sozinhos, para não sumir no tampo); o ferro dos ganchos, a
  // corda e as carnes do gancho.
  banheira: [lugar('metais', 'Metais', METAIS, 'latao'), lugar('toalha', 'Toalha', TECIDOS, 'vinho')],
  tinaDeMadeira: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho'), lugar('aros', 'Aros', METAIS, 'ferro')],
  lavatorioComJarro: [lugar('madeira', 'Madeira', MADEIRAS, 'nogueira'), lugar('toalha', 'Toalha', TECIDOS, 'azul')],
  prateleiraDePotes: [lugar('madeira', 'Madeira', MADEIRAS, 'nogueira')],
  mesaDeCorte: [lugar('madeira', 'Madeira', MADEIRAS, 'pinho')],
  ganchoComCarne: [lugar('madeira', 'Armação', MADEIRAS, 'carvalho')],
  // Lote 6 dos 95 objetos novos (11/11/2026), a armazenagem. O primeiro lugar vai na "Cor"; o segundo, na "Cor
  // da linha". Os barris deitados e o tonel têm os lugares do barril: a madeira das aduelas, do cavalete e da
  // caneca dos barris, e a das aduelas, dos berços e da escadinha (mais clara) do tonel; os aros e a cinta da
  // caneca. As listras do pano do cesto saem do pano escolhido. As ferragens do cofre levam junto o espelho da
  // fechadura, a plaqueta, a seta do segredo e a cabeça do pino da dobradiça; os rebites, as cantoneiras e as
  // dobradiças são do metal do cofre, num tom mais claro. Fixos: a corda, a tinta do estêncil e os ilhoses da
  // pilha de caixas; o latão das torneiras e a espuma dos barris (um objeto só guarda duas cores); o latão da
  // torneira, a cortiça do batoque e o giz do tonel; o barro, o engobe da faixa, o óxido do zigue-zague, a
  // cortiça, o pano cru e a corda das ânforas (como nos sacos de grão, nenhum lugar); o vime e as maçãs do
  // cesto; a ferrugem das chapas do cofre.
  pilhaDeCaixas: [lugar('madeira', 'Madeira', MADEIRAS, 'pinho'), lugar('lona', 'Lona', TECIDOS, 'linho')],
  barrisDeitados: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho'), lugar('aros', 'Aros', METAIS, 'ferro')],
  tonelDeAdega: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho'), lugar('aros', 'Aros', METAIS, 'ferro')],
  anforasDeBarro: [],
  cestoDeVime: [lugar('pano', 'Pano', TECIDOS, 'linho')],
  cofre: [lugar('metal', 'Cofre', METAIS, 'ferro'), lugar('ferragens', 'Roda e alavanca', METAIS, 'latao')],
  // Lote 7 dos 95 objetos novos (11/11/2026), a rua e o jardim. O primeiro lugar vai na "Cor"; o segundo, na
  // "Cor da linha". O pano do varal é só o pano listrado de franja (as listras são de linho cru; no pano de
  // linho, de vinho, como no toldo listrado). A madeira da horta vale para as tábuas, as estacas de canto, a
  // estaca do tomateiro e o cabo da pá. O toco tem o lugar dos troncos e do cocho: o cerne do corte sai da casca
  // escolhida. Fixos: a corda, os pregadores, a camisa, o lençol e a calça do varal; a terra, as verduras, o
  // tomateiro, o zinco e a água do regador e o ferro da pá da horta; a terra, as folhas, as flores e as
  // borboletas do canteiro; o musgo e o líquen do muro; o musgo e os cogumelos do toco; o ferro e as abóboras
  // do carrinho; o ferro forjado, as pedras do calço e a pintura da tabuleta da placa.
  varalDeRoupa: [lugar('madeira', 'Postes', MADEIRAS, 'carvalho'), lugar('pano', 'Pano listrado', TECIDOS, 'vinho')],
  horta: [lugar('madeira', 'Tábuas', MADEIRAS, 'carvalho')],
  canteiroDeFlores: [lugar('pedras', 'Pedras', PEDRAS, 'granito')],
  muroBaixoDePedra: [lugar('pedra', 'Pedra', PEDRAS, 'granito')],
  tocoDeArvore: [lugar('lenha', 'Madeira', ['lenhaCarvalho', 'lenhaPinho', 'lenhaBetula'], 'lenhaCarvalho')],
  carrinhoDeMao: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho')],
  placaDeLoja: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho')],
  // Lote 8 dos 95 objetos novos (11/11/2026), o cemitério. O primeiro lugar vai na "Cor"; o segundo, na "Cor da
  // linha". A madeira da cruz pinta o poste e a travessa; a da árvore seca é pintada como casca fendida em toda a
  // copa e nas raízes (a lasca do galho quebrado mostra o miolo no veio dela). A pedra do anjo pinta a figura e o
  // pedestal, com as manchas de chuva. O metal da pá vale para a lâmina e para o lampião apagado no pé dela. O
  // escuro das velas sai do pano escolhido. Fixos: a amarra de corda, a coroa de flores, a terra, as pedras e o
  // capim da cruz; o musgo e o líquen do anjo; a ferrugem, o líquen dos pilaretes e o capim da cerca; a terra, os
  // torrões, o vidro e o toco de vela da pá; a cera, as chamas, a tigela com água, o pão, as moedas, as flores e
  // a renda das velas; o corvo e o miolo podre do oco da árvore.
  cruzDeMadeira: [lugar('madeira', 'Madeira', MADEIRAS, 'velha')],
  anjoDePedra: [lugar('pedra', 'Pedra', PEDRAS, 'granito')],
  cercaDeFerro: [lugar('grade', 'Grade', METAIS, 'ferro'), lugar('pedra', 'Pilaretes', PEDRAS, 'granito')],
  paCravada: [lugar('madeira', 'Cabo', MADEIRAS, 'velha'), lugar('metal', 'Lâmina e lampião', METAIS, 'ferro')],
  velasEOferendas: [lugar('pano', 'Pano', TECIDOS, 'vinho')],
  arvoreSeca: [lugar('madeira', 'Madeira', MADEIRAS, 'velha')],
  // Lote 9 dos 95 objetos novos (11/11/2026), a feira. O primeiro lugar vai na "Cor"; o segundo, na "Cor da
  // linha". A madeira da balança vale para o caixote e o pé torneado da coluna, e o pano dela é a faixa que
  // corre de trás para a frente e cai pela beira; a da tenda, para as quatro estacas e o mastro; a da gaiola,
  // para as ripas, a moldura, o teto, o cocho e a bandeja da gaiolinha; a dos rolos, para a mesa, e o pano
  // deles é o pano desenrolado (o rolo dele, o que corre na mesa, o que cai da beira e o monte no chão); a do
  // palco, para o tablado, o degrau, os postes, a trave e o banquinho. O barril de peixe tem os lugares do
  // barril. Fixos: o latão da balança e das correntes, os pesos de bronze, o saco de estopa com o tempero, as
  // moedas e o galão; o pano roxo e anil com as estrelas e luas de ocre, o forro das abas, o escuro de dentro,
  // o tapete, a toalha da mesinha, as cartas, a flâmula, a corda e o latão do mastro da tenda; a palha, o
  // arame, o milho, as aves e as penas da gaiola; os outros panos, o caixote de pinho, a fita de medir e a
  // tesoura dos rolos; o alaúde, as bandeirolas, o chapéu, a pena e as moedas do palco; a salmoura, os peixes,
  // o sal, o puçá e os respingos do barril de peixe.
  balancaDeMercador: [lugar('madeira', 'Caixote', MADEIRAS, 'nogueira'), lugar('pano', 'Pano', TECIDOS, 'vinho')],
  tendaDeAdivinha: [lugar('madeira', 'Estacas', MADEIRAS, 'pinho')],
  gaiolaComAves: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho')],
  rolosDeTecido: [lugar('madeira', 'Mesa', MADEIRAS, 'nogueira'), lugar('pano', 'Pano', TECIDOS, 'azul')],
  palcoDeBardo: [lugar('madeira', 'Madeira', MADEIRAS, 'pinho'), lugar('cortina', 'Cortina', TECIDOS, 'vinho')],
  barrilDePeixe: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho'), lugar('aros', 'Aros', METAIS, 'ferro')],
  // Lote 10 dos 95 objetos novos (11/11/2026), a oficina e a fazenda. O primeiro lugar vai na "Cor"; o segundo,
  // na "Cor da linha". A madeira do fole vale para as tábuas, a cabeça, a alavanca e o cavalete; a do manequim,
  // para o poste, a travessa e a base; o metal da pilha de lingotes pinta as barras de ferro (o latão daria uma
  // pilha de bronze) e a madeira dela, o estrado; a madeira da serra vale para os cavaletes, as duas tábuas e os
  // cabos do traçador, e a lenha dela é a casca da tora (os cortes saem dela, com os cernes de `troncos.ts`); a
  // do galinheiro, para a casinha, o telhado e a rampa; a da colmeia, só para o banco; a do arado, para o timão,
  // o balancim, as rabiças e a travessa. O toco com machado tem o lugar dos troncos, do cocho e do toco de
  // árvore: o cepo, as achas e os cavacos saem da lenha escolhida. Fixos: o couro, o ferro do bico, das cintas e
  // da corrente e o latão das tachas do fole; o aço da armadura, o couro das correias e do cinto, o latão das
  // fivelas e o escudo do manequim; o cobre da fileira da frente e o estanho das duas barras claras da pilha (a
  // tabela não tem nenhum dos dois); o aço da lâmina, o ferro das virolas e a serragem da serra; as varas da
  // cerca, a terra, as galinhas, o ninho e o prato do galinheiro; a palha, a cana, o favo, o mel e as abelhas da
  // colmeia; o ferro, o aço da aiveca e a terra (a da horta) do arado; a cabeça e o cabo do machado. A plantação
  // não tem lugar: a terra arada e o milho são fixos.
  fole: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho')],
  manequimComArmadura: [lugar('madeira', 'Madeira', MADEIRAS, 'nogueira')],
  pilhaDeLingotes: [lugar('metal', 'Lingotes', METAIS, 'ferro'), lugar('madeira', 'Estrado', MADEIRAS, 'pinho')],
  serra: [lugar('madeira', 'Madeira', MADEIRAS, 'pinho'), lugar('lenha', 'Tora', ['lenhaCarvalho', 'lenhaPinho', 'lenhaBetula'], 'lenhaCarvalho')],
  galinheiro: [lugar('madeira', 'Madeira', MADEIRAS, 'pinho')],
  colmeia: [lugar('madeira', 'Banco', MADEIRAS, 'carvalho')],
  arado: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho')],
  tocoComMachado: [lugar('lenha', 'Madeira', ['lenhaCarvalho', 'lenhaPinho', 'lenhaBetula'], 'lenhaCarvalho')],
  plantacaoEmFileiras: [],
  // Lote 11 dos 95 objetos novos (11/11/2026), os destroços e o esporte. A carroça quebrada e o barril quebrado
  // têm os lugares dos pais (`carroca` e `barril`): a madeira da carroça vale para a caçamba, os varais, a
  // travessa, as tábuas soltas, as rodas e o caixote, e os aros, para o aro das duas rodas e o ferro do eixo; a
  // madeira do barril, para as aduelas, o fundo e as metades da tampa, e os aros, para o aro torto e os dois
  // soltos. A madeira da viga vale para a viga e a trave (a nogueira é a madeira de telhado). A da mesa de jogo,
  // para a mesa e os dois banquinhos. No balanço, a madeira são os assentos e a lenha (a da fogueira e dos
  // troncos), a casca dos troncos dos cavaletes e da trave. No ringue, a madeira vale para o tablado, a
  // passarela, o friso, os postes, o banquinho e o balde, e a lona, para o pano do meio (o círculo pintado troca
  // de tinta sozinho: vermelho-terra na lona clara, creme na escura). Na mesa de sinuca, a madeira vale para a
  // moldura, a saia, o friso e os pés. Fixos: o linho dos sacos, o grão, as couves e os pregos da carroça; o
  // vinho derramado do barril; as telhas, o pó e o ferro das cavilhas da viga; o tabuleiro, as pedras, as
  // cartas, os dados, as moedas e as canecas da mesa de jogo; as cordas e a terra batida do balanço; a corda de
  // cânhamo, as almofadas, a toalha, a água, a esponja e o ferro do ringue; o pano verde, as tabelas, o couro
  // das caçapas, as bolas, os tacos e o giz da sinuca. A armadura enferrujada não tem lugar: o aço, a ferrugem,
  // o couro das correias e o capim são fixos.
  carrocaQuebrada: [lugar('madeira', 'Madeira', MADEIRAS, 'nogueira'), lugar('aros', 'Aros', METAIS, 'ferro')],
  barrilQuebrado: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho'), lugar('aros', 'Aros', METAIS, 'ferro')],
  // Os lugares da caixa: a quebrada no minigame guarda a madeira que a caixa tinha.
  caixaQuebrada: [lugar('madeira', 'Madeira', MADEIRAS, 'pinho')],
  vigaCaida: [lugar('madeira', 'Madeira', MADEIRAS, 'nogueira')],
  armaduraEnferrujada: [],
  mesaDeJogo: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho')],
  ringueDeLuta: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho'), lugar('lona', 'Lona', TECIDOS, 'linho')],
  balanco: [lugar('madeira', 'Assentos', MADEIRAS, 'carvalho'), lugar('lenha', 'Troncos', ['lenhaCarvalho', 'lenhaPinho', 'lenhaBetula'], 'lenhaCarvalho')],
  mesaDeSinuca: [lugar('madeira', 'Madeira', MADEIRAS, 'nogueira')],
  // Lote 12 dos 95 objetos novos (11/11/2026), o porto e o navio. Na âncora a madeira é só o cepo; no timão, a
  // roda e o pedestal, e as ferragens, a cinta do aro com os parafusos, a tampa do cubo e o botão do eixo; no
  // bote, o casco; na rede de pesca, as estacas e a vara; no píer, o tabuado; no caixote de peixe, o caixote.
  // Fixos: o ferro, a ferrugem, as cracas e a corrente da âncora (de latão, uma âncora comida de ferrugem não
  // faria sentido); o cânhamo, o cabo alcatroado, a falcaça e o ferro do cabeço das cordas enroladas, que não têm
  // lugar; o cabo da pinha do timão; o ferro, os remos, o couro, a água e a corda do bote; o fio, a cortiça, o
  // chumbo, a boia de vidro e os peixes da rede; a água, os pregos, o cunho e as amarras do píer; os peixes, o
  // caranguejo, o sal, as algas e a faca do caixote.
  ancora: [lugar('madeira', 'Cepo', MADEIRAS, 'carvalho')],
  cordasEnroladas: [],
  timao: [lugar('madeira', 'Madeira', MADEIRAS, 'cerejeira'), lugar('ferragens', 'Ferragens', METAIS, 'latao')],
  bote: [lugar('madeira', 'Casco', MADEIRAS, 'carvalho')],
  redeDePesca: [lugar('madeira', 'Estacas e vara', MADEIRAS, 'pinho')],
  pier: [lugar('madeira', 'Tabuado', MADEIRAS, 'velha')],
  caixoteDePeixe: [lugar('madeira', 'Caixote', MADEIRAS, 'pinho')],
  // Lote 15 (11/11/2026). A armadura despedaçada não tem lugar: o aço, o couro, o latão, o escudo e o pó são
  // fixos. Na armadura de pé, a pedra é a do pedestal (o desenho lê `c.m.pedra`); o aço, o latão e a pluma são
  // fixos.
  armaduraDespedacada: [],
  armadura: [lugar('pedra', 'Pedra', PEDRAS, 'granito')],
  // Lotes 13 e 16 dos 95 objetos novos (11/11/2026), o templo e a masmorra. No braseiro o metal é a bacia e o
  // tripé (de latão fica um braseiro de templo); na cela, o ferro da grade, da porta e da argola do chão, e o
  // piso, as lajes de dentro (de ardósia fica um chão escuro de masmorra); na corrente, a placa, os elos, os
  // grilhões e o cadeado; na armadilha, a pedra da moldura e da soleira, e o metal dos espinhos. Fixos: o
  // carvão, a brasa, a cinza e o fogo do braseiro; a palha, a madeira da tigela, o mingau e o rejunte da cela; o
  // chumbo e a chave de latão da corrente; a ferrugem, o escuro dos furos e o reflexo dos espinhos. O círculo
  // mágico (o giz azul pálido) e os três blocos de inscrições (a pedra, o ouro e os sulcos de cada cor) não têm
  // lugar.
  braseiro: [lugar('metal', 'Braseiro', METAIS, 'ferro')],
  celaComGrade: [lugar('grade', 'Grade', METAIS, 'ferro'), lugar('piso', 'Piso', PEDRAS, 'granito')],
  corrente: [lugar('metal', 'Corrente', METAIS, 'ferro')],
  armadilhaDeEspinhos: [lugar('pedra', 'Pedra', PEDRAS, 'granito'), lugar('metal', 'Espinhos', METAIS, 'ferro')],
  circuloMagico: [],
  blocoDeInscricoesAzul: [],
  blocoDeInscricoesVermelho: [],
  blocoDeInscricoesDourado: [],
  // Lote 14 dos objetos novos (11/11/2026), a sala de tortura. No potro e no tronco, a madeira do quadro e das
  // pranchas e as ferragens (cintas, cantoneiras, dobradiça, ferrolho); na dama de ferro, o ferro do corpo e a
  // pedra do plinto; na gaiola suspensa, a madeira do poste, do braço e da cruz; na cadeira de interrogatório, a
  // dos postes, dos braços e do assento; na mesa de instrumentos, a do tampo e das pernas. Fixos: a corda e o
  // couro do potro; o ferro, a corrente e o cadeado da gaiola; a chapa, as cintas e as algemas da cadeira; o
  // couro, o ferro dos instrumentos, a corda e a ampulheta da mesa. O sangue no chão não tem lugar.
  potroDeTortura: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho'), lugar('ferragens', 'Ferragens', METAIS, 'ferro')],
  damaDeFerro: [lugar('metal', 'Ferro', METAIS, 'ferro'), lugar('pedra', 'Plinto', PEDRAS, 'granito')],
  troncoDePrisioneiro: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho'), lugar('ferragens', 'Ferragens', METAIS, 'ferro')],
  gaiolaSuspensa: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho')],
  cadeiraDeInterrogatorio: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho')],
  mesaDeInstrumentos: [lugar('madeira', 'Madeira', MADEIRAS, 'nogueira')],
  sangueNoChao: [],
  // Os três últimos do lote 13 (11/11/2026), a magia e a alquimia: a madeira da estante de poções (como a
  // estante de livros) e a pedra do pedestal (como o pilar). Fixos: os vidros, os líquidos, o barro e o latão da
  // estante; o couro, as folhas, a fita, o latão e a corrente do livro. A bola de cristal não tem lugar: o veludo
  // (o pano da tenda de adivinha), o latão do suporte, o quartzo do pêndulo e o vidro são fixos.
  estanteDePocoes: [lugar('madeira', 'Madeira', MADEIRAS, 'nogueira')],
  bolaDeCristal: [],
  pedestalComLivro: [lugar('pedra', 'Pedra', PEDRAS, 'granito')],
  // Lote 17 dos objetos novos (12/11/2026). O tesouro não tem lugar: o ouro, as pedras, as pérolas e o brilho
  // são cor fixa (a tabela não tem ouro nem pedra preciosa). A teia de aranha (o fio, o pó e os casulos) e o
  // crânio (o osso dos ossos) também não. Na tocha de parede, o metal da chapa, do braço e da argola e a madeira
  // do cabo; na tocha de pé, o metal do tripé, da haste e do cesto; fixos: o pano com óleo, a brasa e a fuligem.
  // Na tenda, a lona (as águas, as empenas, a fita da cumeeira e as abas) e a madeira dos mastros e das estacas;
  // fixos: a corda, a esteira, a manta e o escuro de dentro. Na torre de pedra, a pedra das fiadas, do parapeito
  // e do rodapé e a madeira da porta, do alçapão e do mastro; fixos: as cintas e a argola de ferro do alçapão e
  // a bandeira vinho. Na
  // torre de vigia, a madeira dos esteios, do assoalho e da escada e o telhado, de palha (o desenho) ou de tábua
  // de uma das madeiras; fixos: a pedra das sapatas, a água e a corneta.
  barraDeOuro: [],
  monteDeOuro: [],
  moedaDeOuro: [],
  monteDeMoedasDeOuro: [],
  diamante: [],
  monteDeDiamantes: [],
  joia: [],
  monteDeJoias: [],
  teiaDeAranha: [],
  tochaDeParede: [lugar('metal', 'Metal', METAIS, 'ferro'), lugar('madeira', 'Cabo', MADEIRAS, 'carvalho')],
  tochaDePe: [lugar('metal', 'Metal', METAIS, 'ferro')],
  cranio: [],
  tenda: [lugar('lona', 'Lona', TECIDOS, 'linho'), lugar('madeira', 'Mastros e estacas', MADEIRAS, 'nogueira')],
  torreDePedra: [lugar('pedra', 'Pedra', PEDRAS, 'granito'), lugar('madeira', 'Madeira', MADEIRAS, 'carvalho')],
  torreDeVigia: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho'), lugar('telhado', 'Telhado', ['palha', ...MADEIRAS], 'palha')],
  // Lote L01 de 14/11/2026, o castelo, na ordem das fichas (o primeiro lugar vai na "Cor", o segundo na "Cor da
  // linha"). O pano do estandarte é a cor trocável do pedido, por isso vem primeiro. O escudo da panóplia é um
  // tecido da tabela pintado como madeira em tábuas. Fixos: o rubi do trono; o lençol e os travesseiros da cama;
  // o aço das lâminas e o couro dos cabos da panóplia; a cera, o pavio e as chamas do lustre.
  tronoReal: [lugar('madeira', 'Madeira', MADEIRAS, 'nogueira'), lugar('almofada', 'Almofada', TECIDOS, 'vinho'), lugar('metal', 'Metal', METAIS, 'latao')],
  camaDeDossel: [lugar('madeira', 'Madeira', MADEIRAS, 'nogueira'), lugar('cortina', 'Cortina', TECIDOS, 'vinho'), lugar('cobertor', 'Colcha', TECIDOS, 'ocre')],
  estandarteDePe: [lugar('pano', 'Pano', TECIDOS, 'azul'), lugar('metal', 'Metal', METAIS, 'latao'), lugar('madeira', 'Mastro', MADEIRAS, 'nogueira')],
  tapecariaDeParede: [lugar('pano', 'Pano', TECIDOS, 'vinho'), lugar('metal', 'Fio e metal', METAIS, 'latao'), lugar('madeira', 'Vara', MADEIRAS, 'nogueira')],
  lustreDeVelas: [lugar('metal', 'Metal', METAIS, 'ferro')],
  panoplia: [lugar('escudo', 'Escudo', TECIDOS, 'azul'), lugar('metal', 'Metal', METAIS, 'latao')],
  // Lote L02 de 14/11/2026, o resto do castelo, na ordem das fichas (a ponte levadiça fica no fim, na ordem da lista
  // do dia). O caminho de mesa do banquete é a chave `toalha`, como a da banheira; as almofadas dos genuflexórios da
  // capela, a chave `estofado`. Fixos: o bordado, os pratos, as taças e a comida do banquete; o livro de orações da
  // capela; o mapa, as peças, o compasso e a adaga da mesa de guerra; o falcão e a corda do poleiro; o couro, o latão,
  // as hastes e as penas das aljavas, que não trocam nada.
  mesaDeBanquete: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho'), lugar('toalha', 'Caminho de mesa', TECIDOS, 'vinho')],
  bancosDeCapela: [lugar('madeira', 'Madeira', MADEIRAS, 'nogueira'), lugar('estofado', 'Almofadas', TECIDOS, 'vinho')],
  mesaDeGuerra: [lugar('madeira', 'Madeira', MADEIRAS, 'nogueira')],
  poleiroDeFalcao: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho')],
  aljavasEFlechas: [],
  // Lote L03 de 14/11/2026, o cerco e a defesa: os quatro só deixam trocar a madeira. Fixos: o ferro, a corda, o
  // couro, o pano, a pedra da concha e o virote. A escada de cerco sai de pinho (o claro destaca a escada fina no
  // chão de terra a 1x); as outras três, de carvalho.
  catapulta: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho')],
  balista: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho')],
  arieteComTeto: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho')],
  escadaDeCerco: [lugar('madeira', 'Madeira', MADEIRAS, 'pinho')],
  // Lote L04 de 14/11/2026. Fixos: a casca das estacas, as pontas cruas e as cintas do cavalo de frisa; as balas e as
  // cantoneiras da pilha; o óleo, as bolhas e a fumaça do tacho; a amarra, a poeira e a costura dos sacos. Os sacos
  // de areia só vêm nos tecidos de saco (vinho e azul não fazem sentido). As caixas de munição (o verde-oliva que o
  // mestre pediu, como os sacos de grão) não trocam nada. O ouriço troca o aço desde 31/12/2026.
  cavaloDeFrisa: [lugar('madeira', 'Viga', MADEIRAS, 'carvalho')],
  pilhaDeBalasDeCanhao: [lugar('madeira', 'Quadro', MADEIRAS, 'carvalho')],
  tachoDeOleoQuente: [lugar('metal', 'Tacho', METAIS, 'ferro'), lugar('madeira', 'Postes', MADEIRAS, 'carvalho')],
  sacosDeAreia: [lugar('pano', 'Sacos', ['ocre', 'musgo', 'linho'], 'ocre')],
  caixasDeMunicao: [],
  ouricoAntitanque: [lugar('corpo', 'Aço', METAIS_DO_VAPOR, 'ferro')],
  // Lote L05 de 14/11/2026. A cancela tem as cores fixas da vara vermelha e branca. O arame, a barreira e o armário trocam a cor desde
  // 31/12/2026 (`moveis/dieselpunk/deAntes.ts`): sem escolha, seguem com a tinta deles, que não é de nenhum material da tabela. O beliche troca a estrutura (metal ou madeira: com metal, tubos; com
  // madeira, postes), o cobertor e o travesseiro, como a cama; o lençol é fixo. O rádio de campanha só troca o tampo da
  // mesa; o rádio, os fones, o papel e a caneca são fixos.
  arameFarpado: [lugar('corpo', 'Arame', METAIS_DO_VAPOR, 'inox')],
  barreiraDeConcreto: [lugar('corpo', 'Concreto', PEDRAS, 'granito')],
  cancelaListrada: [],
  beliche: [lugar('estrutura', 'Estrutura', [...METAIS, ...MADEIRAS], 'ferro'), lugar('cobertor', 'Cobertor', TECIDOS, 'musgo'), lugar('travesseiro', 'Travesseiro', TECIDOS, 'linho')],
  armarioDeFerro: [lugar('pintura', 'Pintura', TINTAS_DE_LATARIA, 'musgo')],
  radioDeCampanha: [lugar('madeira', 'Tampo', MADEIRAS, 'pinho')],
  // Lote L06 de 14/11/2026. O holofote, a metralhadora e o gerador têm as cores fixas da tinta oliva, do aço e da
  // borracha. A rede de camuflagem e os paletes só trocam a madeira (as varas e as estacas; as tábuas); a rede tem
  // as manchas fixas. O mastro com bandeira troca o pano, o mastro (madeira ou metal: o desenho pinta qualquer
  // material, e o desenhista conferiu o de ferro) e a pedra dos degraus; o botão do topo é dourado fixo.
  holofote: [],
  redeDeCamuflagem: [lugar('madeira', 'Varas e estacas', MADEIRAS, 'pinho')],
  metralhadoraNoTripe: [],
  paletesDeMadeira: [lugar('madeira', 'Madeira', MADEIRAS, 'pinho')],
  gerador: [lugar('pintura', 'Pintura', TINTAS_DE_LATARIA, 'musgo')],
  mastroComBandeira: [lugar('bandeira', 'Bandeira', TECIDOS, 'vinho'), lugar('mastro', 'Mastro', [...MADEIRAS, ...METAIS], 'carvalho'), lugar('pedra', 'Pedra', PEDRAS, 'granito')],
  // Lote L07 de 14/11/2026, o mar e os piratas. Os três caracóis não trocam nada: a casca, a pele e o fone são as
  // cores que dizem qual versão é. A fruta de espirais troca a cor da casca (qualquer tecido; o cabo e a folha são
  // fixos). O cartaz, a bandeira, a mesa de navegação e a laranjeira só trocam a madeira (o poste, o mastro, a mesa,
  // o canteiro); o papel, o pano preto, a carta, o latão, a folhagem e as laranjas são fixos.
  caracolTelefone: [],
  caracolTelefoneCamera: [],
  caracolTelefoneDourado: [],
  cartazDeProcurado: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho')],
  frutaDeEspirais: [lugar('fruta', 'Fruta', TECIDOS, 'vinho')],
  bandeiraPirata: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho')],
  mesaDeNavegacao: [lugar('madeira', 'Madeira', MADEIRAS, 'nogueira')],
  laranjeiraEmCanteiro: [lugar('madeira', 'Madeira', MADEIRAS, 'pinho')],
  // Lote L08 de 14/11/2026, o resto do mar e dos piratas. O prato de carne, o esqueleto de peixe e a concha mágica não
  // trocam nada (a comida, os ossos e a casca são as cores que dizem o que são). A prancha troca a madeira das tábuas e
  // das travessas (o ferro é fixo); o navio na garrafa, a da tábua e dos berços (o vidro, o mar, o navio e o latão são
  // fixos); a lanterna, a pedra.
  pratoDeCarne: [],
  pranchaDoNavio: [lugar('madeira', 'Tábuas', MADEIRAS, 'carvalho')],
  esqueletoDePeixe: [],
  navioNaGarrafa: [lugar('madeira', 'Base', MADEIRAS, 'nogueira')],
  conchaMagica: [],
  lanternaDePedra: [lugar('pedra', 'Pedra', PEDRAS, 'granito')],
  // Lote L09 de 14/11/2026, a taverna e a festa. Todos trocam a madeira (o balcão e as banquetas, o armário do alvo, a
  // mesa e as banquetas, os mastros dos varais, o mastro de fitas); o balcão troca também o metal da barra de pé. O
  // barril da chopeira, as canecas, o alvo, o couro, as bandeirinhas, o papel aceso e as fitas são fixos.
  balcaoDeTaverna: [lugar('madeira', 'Madeira', MADEIRAS, 'nogueira'), lugar('barra', 'Barra de pé', METAIS, 'latao')],
  alvoDeDardos: [lugar('madeira', 'Armário', MADEIRAS, 'nogueira')],
  mesaDeQuedaDeBraco: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho')],
  varalDeBandeirinhas: [lugar('madeira', 'Mastros', MADEIRAS, 'pinho')],
  varalDeLanternas: [lugar('madeira', 'Mastros', MADEIRAS, 'nogueira')],
  mastroDeFitas: [lugar('madeira', 'Mastro', MADEIRAS, 'pinho')],
  // Lote L10 de 14/11/2026, o resto da taverna e da festa. As duas barracas trocam o toldo (as listras saem dele, como na
  // barraca de feira) e a madeira; a caixa de fogos e a harpa, a madeira; os tambores, a madeira dos aros. A churrasqueira
  // não lê material, como o fogo: o tijolo, o granito, a grelha e a brasa são fixos. Os papéis dos fogos, o fogareiro, a
  // comida, os prêmios, as cordas da harpa e os cascos pintados dos tambores também.
  caixaDeFogosDeArtificio: [lugar('madeira', 'Madeira', MADEIRAS, 'pinho')],
  barracaDeJogosDaFeira: [lugar('toldo', 'Toldo', TECIDOS, 'vinho'), lugar('madeira', 'Madeira', MADEIRAS, 'pinho')],
  barracaDeEspetinho: [lugar('toldo', 'Lona', TECIDOS, 'ocre'), lugar('madeira', 'Madeira', MADEIRAS, 'carvalho')],
  churrasqueira: [],
  harpa: [lugar('madeira', 'Madeira', MADEIRAS, 'cerejeira')],
  tambores: [lugar('madeira', 'Aros', MADEIRAS, 'nogueira')],
  // Lote L11 de 14/11/2026, o descanso e a brincadeira. A rede troca o pano e a lenha dos postes (as listras, a varanda
  // de crochê e as cordas são fixas); o guarda-sol, o pano do guarda-sol e da lona e a madeira; a toalha, a cor do
  // xadrez vichy (o fundo de linho, a cesta e a comida são fixos); o xadrez, a pedra das casas escuras e a madeira das
  // peças escuras (as claras são fixas); o boliche, a madeira dos pinos e a da bola; a gangorra, a madeira e as
  // ferragens.
  redeDeDormir: [lugar('pano', 'Pano', TECIDOS, 'azul'), lugar('lenha', 'Postes', ['lenhaCarvalho', 'lenhaPinho', 'lenhaBetula'], 'lenhaCarvalho')],
  guardaSolComEspreguicadeira: [lugar('pano', 'Pano', TECIDOS, 'azul'), lugar('madeira', 'Madeira', MADEIRAS, 'pinho')],
  toalhaDePiquenique: [lugar('pano', 'Xadrez', TECIDOS, 'vinho')],
  xadrezDeJardim: [lugar('pedra', 'Casas escuras', PEDRAS, 'ardosia'), lugar('madeira', 'Peças escuras', MADEIRAS, 'nogueira')],
  bolicheDeGrama: [lugar('madeira', 'Pinos', MADEIRAS, 'pinho'), lugar('bola', 'Bola', MADEIRAS, 'nogueira')],
  gangorra: [lugar('madeira', 'Madeira', MADEIRAS, 'pinho'), lugar('metal', 'Ferragens', METAIS, 'ferro')],
  // Lote L12 de 14/11/2026, o resto do descanso e da brincadeira. Todos trocam a madeira (a escada e a plataforma, o
  // móvel do aquário, as tábuas do ofurô, o tripé, o anel e as pernas do globo, a caixa do pebolim); o escorregador
  // troca também a chapa da calha, o aquário a moldura, o telescópio o tubo e o globo o meridiano. A água, o vidro, os
  // peixes, o vapor, a carta do céu, o mapa do globo, o campo e os bonecos do pebolim são fixos.
  escorregador: [lugar('madeira', 'Madeira', MADEIRAS, 'pinho'), lugar('calha', 'Calha', METAIS, 'ferro')],
  aquario: [lugar('madeira', 'Móvel', MADEIRAS, 'nogueira'), lugar('moldura', 'Moldura', METAIS, 'latao')],
  ofuro: [lugar('madeira', 'Madeira', MADEIRAS, 'pinho')],
  telescopio: [lugar('madeira', 'Tripé', MADEIRAS, 'nogueira'), lugar('tubo', 'Tubo', METAIS, 'latao')],
  globoTerrestre: [lugar('madeira', 'Madeira', MADEIRAS, 'nogueira'), lugar('meridiano', 'Meridiano', METAIS, 'latao')],
  pebolim: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho')],
  // Lote L13 de 14/11/2026, o torneio e a cidade. A arquibancada e a liça trocam a madeira e o pano (a listra clara e as
  // borlas são de linho fixo); o poste de amarrar, só a madeira (o ferro, a corda e a palha são fixos); o bueiro, a
  // pedra da moldura e a grade; o relógio de sol, a pedra e o mostrador; o sino, a madeira do suporte e o metal do sino.
  arquibancadaDeTorneio: [lugar('madeira', 'Madeira', MADEIRAS, 'pinho'), lugar('pano', 'Pano', TECIDOS, 'vinho')],
  licaDeJusta: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho'), lugar('pano', 'Pano', TECIDOS, 'azul')],
  posteDeAmarrarCavalos: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho')],
  bueiro: [lugar('pedra', 'Pedra', PEDRAS, 'granito'), lugar('grade', 'Grade', METAIS, 'ferro')],
  relogioDeSol: [lugar('pedra', 'Pedra', PEDRAS, 'granito'), lugar('metal', 'Mostrador', METAIS, 'latao')],
  sinoNoSuporte: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho'), lugar('sino', 'Sino', METAIS, 'latao')],
  // Lote L14 de 14/11/2026, o resto da cidade e vila. O tear troca a madeira, o fio do urdume e o pano tecido; a roca, a
  // madeira e a lã; o lagar, a madeira e as ferragens (o mosto e a uva são fixos); a mó, a pedra, a madeira do estrado
  // e o saco; a liteira, a madeira, o forro e os metais (o vidro da janela é fixo).
  tearDePedal: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho'), lugar('fio', 'Fio', TECIDOS, 'linho'), lugar('pano', 'Pano', TECIDOS, 'vinho')],
  rocaDeFiar: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho'), lugar('fio', 'Lã', TECIDOS, 'linho')],
  lagarDeUva: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho'), lugar('metal', 'Ferragens', METAIS, 'ferro')],
  moDePedra: [lugar('pedra', 'Pedra', PEDRAS, 'granito'), lugar('madeira', 'Madeira', MADEIRAS, 'pinho'), lugar('saco', 'Saco', TECIDOS, 'linho')],
  liteira: [lugar('madeira', 'Madeira', MADEIRAS, 'nogueira'), lugar('pano', 'Forro', TECIDOS, 'vinho'), lugar('metal', 'Metais', METAIS, 'latao')],
  // A ponte levadiça (lote L02, item 81 da lista do dia): as ferragens valem para as cintas, os rebites, as chapas, as
  // dobradiças, as pontas do eixo e as correntes.
  ponteLevadica: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho'), lugar('ferragens', 'Ferragens', METAIS, 'ferro')],
  // As construções de 14/11/2026, na ordem das fichas. Lote L15, o castelo: a pedra do portão, da estátua equestre e do
  // obelisco é granito (o arenito lia como madeira), a torre do sino troca a pedra e a madeira, e a torre de cerco e a
  // forca, a madeira. Fixos: o ferro da grade e o escuro da abóbada do portão; o bronze e a pátina da estátua; a placa
  // e a ponta dourada do obelisco; a corda e o ferro da forca; o bronze do sino; os cubos das rodas da torre de cerco.
  portaoComGradeLevadica: [lugar('pedra', 'Pedra', PEDRAS, 'granito')],
  torreDeCerco: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho')],
  estatuaEquestre: [lugar('pedra', 'Pedestal', PEDRAS, 'granito')],
  obelisco: [lugar('pedra', 'Pedra', PEDRAS, 'granito')],
  forcaComCadafalso: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho')],
  torreDoSino: [lugar('pedra', 'Pedra', PEDRAS, 'granito'), lugar('madeira', 'Madeira', MADEIRAS, 'carvalho')],
  // Lote L16, a base militar. O contêiner troca a pintura (um tecido da tabela pintado como metal, como o escudo da
  // panóplia: vinho é o óxido de porto, musgo o do exército), a tenda militar a lona (musgo é o verde-oliva) e a caixa
  // d'água a madeira dos postes, do assoalho, das aduelas e da escada. A guarita, o bunker, a torre de rádio e o tanque
  // têm as cores fixas do concreto, da caiação, da chapa, do aço e das listras.
  guarita: [],
  bunkerDeConcreto: [],
  conteiner: [lugar('pintura', 'Pintura', TECIDOS, 'vinho')],
  tendaMilitar: [lugar('lona', 'Lona', TECIDOS, 'musgo')],
  caixaDAguaElevada: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho')],
  torreDeRadio: [],
  tanqueDeCombustivel: [],
  // Lote L17, a cidade e porto. O farol troca a pedra da torre, o pano das faixas e o metal da lanterna; o coreto, a
  // pedra do pódio, a madeira do assoalho e o telhado (um tecido da tabela pintado como chapa lisa); o quiosque, a
  // pintura da parede e da cúpula (só a cor do pano, pintada como madeira), o toldo (as listras claras são linho fixo) e
  // a pedra do pedestal. Fixos: a corda e o ferro do gancho do guindaste; o mostrador, as marcas e os ponteiros do
  // relógio; o latão, o vidro, os jornais e os cartazes do quiosque.
  farol: [lugar('pedra', 'Pedra', PEDRAS, 'granito'), lugar('faixa', 'Faixas', TECIDOS, 'vinho'), lugar('metal', 'Lanterna', METAIS, 'ferro')],
  coreto: [lugar('pedra', 'Pódio', PEDRAS, 'granito'), lugar('madeira', 'Assoalho', MADEIRAS, 'pinho'), lugar('telhado', 'Telhado', TECIDOS, 'vinho')],
  guindasteDePorto: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho'), lugar('pedra', 'Cais', PEDRAS, 'granito')],
  posteComRelogio: [lugar('metal', 'Poste', METAIS, 'ferro'), lugar('pedra', 'Base', PEDRAS, 'granito')],
  quiosque: [lugar('pintura', 'Pintura', TECIDOS, 'musgo'), lugar('toldo', 'Toldo', TECIDOS, 'vinho'), lugar('pedra', 'Pedestal', PEDRAS, 'granito')],
  // Lote L18, a vila e campo. A cal da parede do pombal é fixa (a pedra é a soleira e os pousos); o silo troca a parede
  // (barro ou pedra) e a cúpula (chapa ou madeira), e o ferro dos aros, da escada e da porta, os sacos, a corda e o grão
  // são fixos; no chiqueiro, os porcos, a lama, a palha, a lavagem e os restos são fixos.
  rodaDagua: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho'), lugar('pedra', 'Pedra', PEDRAS, 'granito')],
  pombal: [lugar('pedra', 'Pedra', PEDRAS, 'granito'), lugar('telhado', 'Telhado', ['barro', 'ardosia', ...MADEIRAS], 'barro')],
  baiaDeCavalo: [lugar('madeira', 'Madeira', MADEIRAS, 'pinho'), lugar('telhado', 'Telhado', [...MADEIRAS, 'ardosia'], 'nogueira')],
  siloDeGraos: [lugar('pedra', 'Parede', ['barro', ...PEDRAS], 'barro'), lugar('telhado', 'Cúpula', ['ferro', 'latao', ...MADEIRAS], 'ferro')],
  chiqueiroCercado: [lugar('madeira', 'Madeira', MADEIRAS, 'velha')],
  // Lote L19, o parque. O carrossel e a roda gigante trocam a madeira e o pano (as listras claras são creme fixo); a
  // tenda de circo, a lona e a madeira dos mastros e das estacas; a casa na árvore, a madeira (a casca, a folha e a
  // telha são fixas); a pérgola, a madeira e a pedra das lajes do caminho. O portal torii não troca nada: o zarcão, a
  // laca preta, o dourado da placa e a pedra da base são o que faz um torii.
  carrossel: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho'), lugar('pano', 'Pano', TECIDOS, 'azul')],
  tendaDeCirco: [lugar('pano', 'Lona', TECIDOS, 'vinho'), lugar('madeira', 'Mastros e estacas', MADEIRAS, 'pinho')],
  rodaGigante: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho'), lugar('pano', 'Toldos', TECIDOS, 'vinho')],
  casaNaArvore: [lugar('madeira', 'Madeira', MADEIRAS, 'pinho')],
  pergolaComTrepadeira: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho'), lugar('pedra', 'Lajes', PEDRAS, 'arenito')],
  portalTorii: [],
  // O banheiro moderno (15/11/2026), lote A. A louça branca, o cromo, o vidro verde-água e a pedra clara do box são
  // fixos (o estilo moderno, como o inox da geladeira): o vaso, o bidê e o box não trocam nada. A banheira troca a
  // toalha dobrada; o gabinete, a madeira das portas; o armário, a madeira e as toalhas do nicho.
  vasoSanitarioModerno: [],
  bide: [],
  boxDeChuveiro: [],
  banheiraModerna: [lugar('toalha', 'Toalha', TECIDOS, 'azul')],
  gabineteDeBanheiro: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho')],
  armarioDeBanheiro: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho'), lugar('toalha', 'Toalhas', TECIDOS, 'linho')],
  // Lote B. O toalheiro troca a toalha de banho (e a barra da de rosto); o cesto, a corda da trama (também de palha) e
  // a camisa que escapa da tampa; o tapete, a cor do pelo. A prateleira de frascos, a lixeira de pedal e o suporte de
  // papel não trocam nada: o vidro, o cromo, o inox, o papel e as cores dos frascos são fixos.
  toalheiro: [lugar('toalha', 'Toalha', TECIDOS, 'azul')],
  cestoDeRoupa: [lugar('trama', 'Trama', [...TECIDOS, 'palha'], 'linho'), lugar('roupa', 'Roupa', TECIDOS, 'azul')],
  prateleiraDeFrascos: [],
  lixeiraDePedal: [],
  tapeteDeBanheiro: [lugar('tecido', 'Tecido', TECIDOS, 'azul')],
  portaPapel: [],
  // As referências (16/11/2026), lote L1: o necrotério e o laboratório não trocam nada (o inox, o esmalte, a tinta de
  // hospital, o lençol, a borracha, o níquel, o latão, o vidro e a laca são fixos, como a geladeira).
  mesaDeAutopsia: [],
  macaComLencol: [],
  camaraFrigorifica: [],
  esterilizador: [],
  luminariaArticulada: [],
  bandejaDeInstrumentos: [],
  mesaDeLaboratorio: [],
  panelasEBacias: [],
  cadeiraGiratoria: [],
  maquinaDeEscrever: [],
  // Lote L2. O elevador troca a madeira da cabine e o metal da gaiola (o latão do mostrador é fixo); o alçapão, a
  // madeira da tampa e as ferragens; o deck, a madeira; a coluna, o altar, a laje, o túmulo e a lápide, a pedra (o
  // mármore também: a coluna de mármore da lista); o carro, a pintura da carroceria (vale o tom do material, pintado
  // liso: o vinho, o verde do musgo, o azul e o cinza-escuro da ardósia; o preto, o níquel e os raios são fixos); a
  // prateleira, a madeira e as toalhas coloridas (as brancas são fixas); a cadeira de espaldar alto, a madeira e o
  // estofado; o centro de mesa, o metal da bandeja, da fruteira e dos castiçais.
  elevadorAntigo: [lugar('madeira', 'Cabine', MADEIRAS, 'nogueira'), lugar('grade', 'Grade', METAIS, 'ferro')],
  alcapao: [lugar('madeira', 'Madeira', MADEIRAS, 'velha'), lugar('ferragens', 'Ferragens', METAIS, 'ferro')],
  deckDeMadeira: [lugar('madeira', 'Madeira', MADEIRAS, 'pinho')],
  colunaQuebrada: [lugar('pedra', 'Pedra', PEDRAS, 'granito')],
  altarRedondo: [lugar('pedra', 'Pedra', PEDRAS, 'granito')],
  lajeDeSacrificio: [lugar('pedra', 'Pedra', PEDRAS, 'granito')],
  tumuloDePedra: [lugar('pedra', 'Pedra', PEDRAS, 'granito')],
  carroAntigo: [lugar('pintura', 'Pintura', ['vinho', 'musgo', 'azul', 'ardosia'], 'vinho')],
  prateleiraDeToalhas: [lugar('madeira', 'Madeira', MADEIRAS, 'pinho'), lugar('toalha', 'Toalhas', TECIDOS, 'azul')],
  cadeiraDeEspaldarAlto: [lugar('madeira', 'Madeira', MADEIRAS, 'nogueira'), lugar('estofado', 'Estofado', TECIDOS, 'vinho')],
  centroDeMesa: [lugar('metal', 'Metal', METAIS, 'latao')],
  lapideTorta: [lugar('pedra', 'Pedra', PEDRAS, 'granito')],
  torreDoDragao: [lugar('pedra', 'Pedra', PEDRAS, 'granito'), lugar('madeira', 'Madeira', MADEIRAS, 'carvalho'), lugar('dragao', 'Dragão', [...METAIS, ...PEDRAS], 'latao')],
  montanhaPequena: [lugar('pedra', 'Rocha', PEDRAS, 'granito')],
  montanhaMedia: [lugar('pedra', 'Rocha', PEDRAS, 'granito')],
  montanhaGrande: [lugar('pedra', 'Rocha', PEDRAS, 'granito')],
  // A estátua de cavalo (21/11/2026): a pedra é a da cabeça e a do pedestal; o verde do tempo por cima é fixo.
  estatuaDeCavalo: [lugar('pedra', 'Pedra', PEDRAS, 'granito')],
  estatuaDeCavaloSemPedestal: [lugar('pedra', 'Pedra', PEDRAS, 'granito')],
  // A leva de 24/11/2026 (lotes L01 a L11 da lista dos 8 mapas, docs/design/objetos-24-11/LISTA.md).
  cadeiraDeFerro: [],
  mesaDeFerro: [],
  catreDeFerro: [],
  esteiraDePalha: [],
  baldeDeDejetos: [],
  grilhoesDeParede: [],
  bolaDeFerroComCorrente: [],
  latrinaDeCela: [lugar('pedra', 'Pedra', PEDRAS, 'granito')],
  bancoDePedra: [lugar('pedra', 'Pedra', PEDRAS, 'granito')],
  mesaDoCarcereiro: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho'), lugar('ferragens', 'Ferragens', METAIS, 'ferro')],
  quadroDeChaves: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho'), lugar('chaves', 'Chaves', METAIS, 'ferro')],
  jaulaDeChao: [lugar('grade', 'Grade', METAIS, 'ferro')],
  raloDeMasmorra: [lugar('grade', 'Grade', METAIS, 'ferro')],
  bauDeFerro: [lugar('chapa', 'Chapa', METAIS, 'ferro'), lugar('ferragens', 'Ferragens', METAIS, 'ferro')],
  tabuaDePregos: [lugar('madeira', 'Madeira', MADEIRAS, 'nogueira'), lugar('ferragens', 'Ferragens', METAIS, 'ferro')],
  cepoDoCarrasco: [lugar('madeira', 'Madeira', MADEIRAS, 'nogueira')],
  posteDeAcoite: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho'), lugar('ferragens', 'Ferragens', METAIS, 'ferro')],
  gradeDeCorredor: [lugar('grade', 'Grade', METAIS, 'ferro')],
  corpoAmortalhado: [],
  pranchaDeTortura: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho'), lugar('ferragens', 'Ferragens', METAIS, 'ferro')],
  braseiroComFerros: [lugar('metal', 'Tacho', METAIS, 'ferro')],
  fossoDeBrasas: [lugar('pedra', 'Borda', PEDRAS, 'granito'), lugar('metal', 'Grade', METAIS, 'ferro')],
  rodaDeTortura: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho'), lugar('ferragens', 'Ferragens', METAIS, 'ferro')],
  guilhotina: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho'), lugar('ferragens', 'Ferragens', METAIS, 'ferro')],
  pertencesConfiscados: [],
  guinchoDeCorrente: [lugar('metal', 'Ferro', METAIS, 'ferro'), lugar('madeira', 'Tábua', MADEIRAS, 'nogueira')],
  fossoDoSalao: [lugar('pedra', 'Pedra', PEDRAS, 'granito'), lugar('grade', 'Grade', METAIS, 'ferro')],
  pilarComBraseiro: [lugar('pedra', 'Pedra', PEDRAS, 'granito'), lugar('metal', 'Metal', METAIS, 'ferro')],
  lanternaGradeada: [lugar('metal', 'Metal', METAIS, 'ferro')],
  globoDeLuzRubra: [lugar('metal', 'Metal', METAIS, 'ferro')],
  seloDeOrbitas: [],
  plataformaDeRitual: [lugar('pedra', 'Pedra', PEDRAS, 'granito'), lugar('metal', 'Metal', METAIS, 'ferro')],
  gargula: [lugar('pedra', 'Pedra', PEDRAS, 'granito')],
  estatuaDeBesta: [lugar('pedra', 'Pedra', PEDRAS, 'granito')],
  estatuaEncapuzada: [lugar('pedra', 'Pedra', PEDRAS, 'granito')],
  ponteDeCorrente: [lugar('madeira', 'Madeira', MADEIRAS, 'nogueira'), lugar('metal', 'Metal', METAIS, 'ferro')],
  sarcofagoEntreaberto: [lugar('pedra', 'Pedra', PEDRAS, 'granito')],
  sarcofagoDeBronze: [lugar('pedra', 'Base', PEDRAS, 'granito')],
  caixaoDeFerro: [lugar('chapa', 'Chapa', METAIS, 'ferro'), lugar('ferragens', 'Cintas', METAIS, 'ferro')],
  lajeTumular: [lugar('pedra', 'Pedra', PEDRAS, 'granito')],
  nichoFunerario: [lugar('pedra', 'Pedra', PEDRAS, 'granito')],
  colunaLisa: [lugar('pedra', 'Pedra', PEDRAS, 'granito')],
  pilastraQuadrada: [lugar('pedra', 'Pedra', PEDRAS, 'granito')],
  urnaFuneraria: [lugar('pedra', 'Pedra', PEDRAS, 'marmore')],
  columbario: [lugar('pedra', 'Pedra', PEDRAS, 'granito')],
  estradoEmMeiaLua: [lugar('pedra', 'Pedra', PEDRAS, 'marmore')],
  sarcofagoDeCristais: [lugar('pedra', 'Pedra', PEDRAS, 'granito')],
  relicarioDeCristal: [lugar('pedra', 'Pedra', PEDRAS, 'granito')],
  lajeTumularAcesa: [lugar('pedra', 'Pedra', PEDRAS, 'granito')],
  pedestalComCristal: [lugar('pedra', 'Pedra', PEDRAS, 'granito')],
  arandelaDeCristal: [lugar('metal', 'Metal', METAIS, 'ferro')],
  braseiroDeChamaFria: [lugar('metal', 'Metal', METAIS, 'ferro')],
  ossario: [lugar('pedra', 'Pedra', PEDRAS, 'granito')],
  arcossolio: [lugar('pedra', 'Pedra', PEDRAS, 'granito')],
  seloDeCristal: [lugar('pedra', 'Pedra', PEDRAS, 'granito')],
  ponteDePedraQuebrada: [lugar('pedra', 'Pedra', PEDRAS, 'arenito')],
  ponteDeTabuasQuebrada: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho')],
  calcadaSobreAgua: [lugar('pedra', 'Pedra', PEDRAS, 'arenito')],
  muroEmRuina: [lugar('pedra', 'Pedra', PEDRAS, 'arenito')],
  pedestalEntalhado: [lugar('pedra', 'Pedra', PEDRAS, 'arenito')],
  colunaComGlifos: [lugar('pedra', 'Pedra', PEDRAS, 'arenito')],
  estelaMaia: [lugar('pedra', 'Pedra', PEDRAS, 'arenito')],
  cabanaDeLajes: [lugar('pedra', 'Pedra', PEDRAS, 'arenito')],
  tanqueComBorda: [lugar('pedra', 'Pedra', PEDRAS, 'arenito')],
  piramideEmDegraus: [lugar('pedra', 'Pedra', PEDRAS, 'arenito')],
  topoDoTemplo: [lugar('pedra', 'Pedra', PEDRAS, 'arenito')],
  cabecaColossal: [lugar('pedra', 'Pedra', PEDRAS, 'granito')],
  idoloDourado: [lugar('pedra', 'Pedestal', PEDRAS, 'arenito')],
  cascataEmDegraus: [lugar('pedra', 'Pedras', PEDRAS, 'granito')],
  ponteSobrePilares: [lugar('pedra', 'Pedra', PEDRAS, 'granito')],
  catreDesarrumado: [lugar('madeira', 'Madeira', MADEIRAS, 'velha'), lugar('cobertor', 'Coberta', TECIDOS, 'vinho'), lugar('travesseiro', 'Travesseiro', TECIDOS, 'linho')],
  camaDeCaixotes: [lugar('madeira', 'Madeira', MADEIRAS, 'pinho'), lugar('colchao', 'Colchão', TECIDOS, 'linho')],
  mesaDeCaixote: [lugar('madeira', 'Madeira', MADEIRAS, 'pinho'), lugar('pano', 'Pano', TECIDOS, 'linho')],
  cadeiraRemendada: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho')],
  bancoCorrido: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho')],
  cortinaDePassagem: [lugar('pano', 'Pano', TECIDOS, 'linho')],
  trouxaDeRoupa: [lugar('pano', 'Pano da trouxa', TECIDOS, 'linho')],
  passarelaDeTabuas: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho')],
  vasoComPiaDeAco: [],
  mesinhaDeCela: [],
  mesaDePatio: [],
  chuveiroColetivo: [],
  armarioDeVestiario: [],
  cadeiraDePlastico: [],
  maquinaDeLavar: [],
  leitoHospitalar: [],
  mesaComComputador: [],
  cercaDeAlambrado: [],
  arquibancadaDePedra: [lugar('pedra', 'Pedra', PEDRAS, 'granito')],
  fossoDeArena: [lugar('pedra', 'Pedra', PEDRAS, 'granito')],
  balaustradaDeCamarote: [lugar('madeira', 'Madeira', MADEIRAS, 'nogueira'), lugar('pano', 'Pano', TECIDOS, 'vinho')],
  pocoDeSangue: [lugar('pedra', 'Pedra', PEDRAS, 'granito')],
  velaNoPires: [lugar('metal', 'Metal', METAIS, 'inox')],
  salamandra: [lugar('metal', 'Metal', METAIS, 'ferro')],
  monteDeEntulho: [lugar('madeira', 'Madeira', MADEIRAS, 'velha')],
  camaDeTrapos: [lugar('pano', 'Pano', ['linho', 'vinho', 'azul', 'musgo'], 'musgo')],
  // O plano de arte por tema de 28/11/2026 (os padrões sugeridos pelos desenhistas do L01 a L03).
  placaDePressao: [lugar('pedra', 'Pedra', PEDRAS, 'granito')],
  escadaDeMao: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho')],
  correntePendurada: [lugar('metal', 'Corrente', METAIS, 'ferro')],
  portaoDeJaula: [lugar('grade', 'Grade', METAIS, 'ferro'), lugar('piso', 'Soleira', PEDRAS, 'granito')],
  laminaPendular: [lugar('metal', 'Lâmina', METAIS, 'ferro'), lugar('madeira', 'Viga', MADEIRAS, 'carvalho')],
  pecaDeXadrez: [lugar('pedra', 'Pedra', PEDRAS, 'marmore')],
  // A onda 2 (L04 a L06), os lugares que os desenhistas leem (`c.m.<lugar>`). O L04 não mandou os padrões: a madeira
  // da mina é o carvalho e o ferro de sempre (escolha do integrador). O cano é de ferro, latão, inox, cobre ou barro.
  carrinhoDeMina: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho'), lugar('ferragens', 'Ferragens', METAIS, 'ferro')],
  trilhoDeMina: [lugar('madeira', 'Dormentes', MADEIRAS, 'carvalho'), lugar('trilhos', 'Trilhos', METAIS, 'ferro')],
  escoraDeMina: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho')],
  pilhaDeMinerio: [lugar('pedra', 'Pedra', PEDRAS, 'granito')],
  cano: [lugar('cano', 'Cano', [...METAIS, 'barro', 'ferroNegro', 'cobreVerde'], 'ferro')],
  saidaDeEsgoto: [lugar('cano', 'Cano', [...METAIS, 'barro'], 'ferro'), lugar('pedra', 'Pedra', PEDRAS, 'granito')],
  comporta: [lugar('madeira', 'Folha', MADEIRAS, 'carvalho'), lugar('metal', 'Ferragens', METAIS, 'ferro'), lugar('pedra', 'Pilares', PEDRAS, 'granito')],
  fonteDeParede: [lugar('pedra', 'Pedra', PEDRAS, 'arenito')],
  // A onda 3 (L07), os lugares e os padrões que o lote mandou.
  rodaDeCarroca: [lugar('madeira', 'Madeira', MADEIRAS, 'nogueira'), lugar('aros', 'Aros', METAIS, 'ferro')],
  bancoDeTronco: [lugar('lenha', 'Tronco', ['lenhaCarvalho', 'lenhaPinho', 'lenhaBetula'], 'lenhaCarvalho'), lugar('madeira', 'Madeira', MADEIRAS, 'carvalho')],
  casinhaDeCachorro: [lugar('madeira', 'Paredes', MADEIRAS, 'pinho'), lugar('telhado', 'Telhado', MADEIRAS, 'nogueira')],
  // L08: a neve tem cor fixa; o boneco só troca o cachecol, e o iglu não tem lugar.
  bonecoDeNeve: [lugar('cachecol', 'Cachecol', TECIDOS, 'vinho')],
  iglu: [],
  treno: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho'), lugar('patins', 'Patins', METAIS, 'ferro'), lugar('carga', 'Carga', TECIDOS, 'linho')],
  // L09, com os padrões das folhas do lote: a ardósia no portal (a obsidiana e o gelo de I0-d dão as outras caras), a
  // madeira velha na estaca e o granito no pilar de ossos. O respiradouro é rocha e lava de cor fixa.
  portalMagico: [lugar('pedra', 'Pedra', PEDRAS, 'ardosia')],
  respiradouroVulcanico: [],
  estacaComCranio: [lugar('madeira', 'Estaca', MADEIRAS, 'velha')],
  pilarDeOssos: [lugar('pedra', 'Pedra', PEDRAS, 'granito')],
  // L10, com os padrões das folhas do lote. A engrenagem aceita metal e madeira (a de madeira vira a roda de tábuas
  // com cavilhas, o clockpunk); o autômato também (o A vapor fica melhor em ferro e cobre).
  engrenagem: [lugar('engrenagem', 'Engrenagem', [...METAIS, ...MADEIRAS, 'ferroNegro', 'cobreVerde'], 'latao'), lugar('base', 'Base', METAIS_DO_VAPOR, 'ferro')],
  relogioDePe: [lugar('madeira', 'Madeira', MADEIRAS, 'nogueira'), lugar('metal', 'Metal', METAIS, 'latao')],
  caldeiraAVapor: [lugar('corpo', 'Corpo', METAIS, 'cobre'), lugar('ferragens', 'Ferragens', METAIS, 'latao'), lugar('fornalha', 'Fornalha', METAIS, 'ferro')],
  automato: [lugar('corpo', 'Corpo', [...MADEIRAS, ...METAIS], 'nogueira'), lugar('metal', 'Metal', METAIS, 'latao')],
  mostradorDeRelogio: [lugar('aro', 'Aro', METAIS, 'latao'), lugar('ponteiros', 'Ponteiros', METAIS, 'ferro')],
  esferaArmilar: [lugar('aneis', 'Anéis', METAIS, 'latao'), lugar('base', 'Base', MADEIRAS, 'nogueira')],
  painelDeValvulas: [lugar('painel', 'Painel', METAIS, 'ferro'), lugar('canos', 'Canos', METAIS, 'cobre'), lugar('ferragens', 'Ferragens', METAIS, 'latao')],
  // L11, com os lugares do desenhista. A lataria do carro é a "Cor do móvel" do plano (a viatura e a ambulância ficam
  // certas no mármore); a placa e o cone têm as cores fixas da sinalização.
  posteDeLuzModerno: [lugar('metal', 'Metal', METAIS, 'inox')],
  semaforo: [lugar('metal', 'Poste', METAIS, 'inox')],
  hidrante: [lugar('pintura', 'Pintura', ['vinho', 'ocre', 'musgo', 'azul', 'ardosia'], 'vinho')],
  placaDeTransito: [],
  lixeiraDeRua: [lugar('pintura', 'Pintura', ['musgo', 'azul', 'ardosia', 'ocre', 'vinho'], 'musgo')],
  carroModerno: [lugar('pintura', 'Lataria', ['inox', 'marmore', 'ardosia', 'vinho', 'azul', 'musgo', 'ocre', 'linho'], 'inox')],
  coneDeTransito: [],
  pontoDeOnibus: [lugar('metal', 'Metal', METAIS, 'inox')],
  // L12, com os padrões das folhas do lote: o arenito na esfinge e na coluna, o toldo azul e o pinho na banca, o osso
  // na ossada (a obsidiana e o granito de I0-d dão a ossada de pedra do inferno).
  esfinge: [lugar('pedra', 'Pedra', PEDRAS, 'arenito')],
  colunaEgipcia: [lugar('pedra', 'Pedra', PEDRAS, 'arenito')],
  barracaDeEspeciarias: [lugar('toldo', 'Toldo', TECIDOS, 'azul'), lugar('madeira', 'Madeira', MADEIRAS, 'pinho')],
  ossadaGigante: [lugar('ossos', 'Ossos', PEDRAS, 'osso')],
  // A pintura (28/11/2026): a moldura é escolha do painel do objeto (madeira escura, dourada, ferro, `lib/mobilia/pintura.ts`).
  pintura: [],
  // As alavancas (07/12/2026): o ferro gasto é o padrão de tudo; o punho da alavanca de chão é de madeira. O latão das
  // plaquinhas do painel e a madeira do manípulo da manivela são fixos.
  alavancaDeParede: [lugar('placa', 'Placa', METAIS, 'ferro'), lugar('alavanca', 'Alavanca', METAIS, 'ferro')],
  alavancaDeChao: [lugar('metal', 'Metal', METAIS, 'ferro'), lugar('punho', 'Punho', MADEIRAS, 'nogueira')],
  painelDeAlavancas: [lugar('placa', 'Placa', METAIS, 'ferro'), lugar('alavancas', 'Alavancas', METAIS, 'ferro')],
  manivelaDeValvula: [lugar('roda', 'Roda', METAIS, 'ferro'), lugar('canos', 'Canos', METAIS, 'ferro')],
  // O esgoto (08/12/2026): os fungos têm a cor deles (o bege-pálido e o úmido em volta), sem material; os degraus e a
  // cisterna são de pedra (o granito escuro do esgoto é o padrão).
  fungosPequenos: [],
  fungosMedios: [],
  fungosGrandes: [],
  degrausParaOCanal: [lugar('pedra', 'Pedra', PEDRAS, 'granito')],
  cisterna: [lugar('pedra', 'Pedra', PEDRAS, 'granito')],
  // A leva de 14/12/2026. A fábrica é de ferro velho com o cobre nas partes de ligação; a tarja do tambor é tinta: do tecido
  // só se usa a cor.
  tubulao: [lugar('corpo', 'Corpo', METAIS, 'ferro'), lugar('flanges', 'Flanges', METAIS, 'cobre')],
  tubulaoVertical: [lugar('corpo', 'Corpo', METAIS, 'ferro'), lugar('cinta', 'Cinta', METAIS, 'cobre')],
  feixeDeCanos: [lugar('canos', 'Canos', METAIS, 'cobre'), lugar('bracadeiras', 'Braçadeiras', METAIS, 'ferro')],
  chamineIndustrial: [lugar('corpo', 'Corpo', METAIS, 'ferro'), lugar('cinta', 'Cinta', METAIS, 'cobre')],
  caldeiraColossal: [lugar('corpo', 'Corpo', METAIS, 'ferro'), lugar('cintas', 'Cintas', METAIS, 'cobre')],
  tamborQuimico: [lugar('tambor', 'Tambor', METAIS, 'ferro'), lugar('tarja', 'Tarja', TECIDOS, 'vinho')],
  vigaTrelicada: [lugar('aco', 'Aço', METAIS, 'ferro')],
  guardaCorpoDeAco: [lugar('ferro', 'Ferro', METAIS, 'ferro')],
  respiroBlindado: [lugar('grade', 'Grade', METAIS, 'cobre'), lugar('moldura', 'Moldura', METAIS, 'ferro')],
  guindasteDeTorre: [lugar('trelica', 'Treliça', METAIS, 'ferro'), lugar('contrapeso', 'Contrapeso', METAIS, 'cobre')],
  // A fortaleza: a pedra é a ardósia (o mármore na fachada do templo); as chapas pintadas (a gola, o escudo, o domo, a
  // cúpula) e o reboco do prédio também pegam do tecido só a cor.
  canhaoColossal: [lugar('cano', 'Cano', METAIS, 'ferro'), lugar('berco', 'Berço', METAIS, 'cobre')],
  canhaoColossalDeFrente: [lugar('cano', 'Cano', METAIS, 'ferro'), lugar('moldura', 'Gola da fenda', TECIDOS, 'vinho')],
  canhaoDeCasamata: [lugar('cano', 'Cano', METAIS, 'ferro'), lugar('escudo', 'Escudo', TECIDOS, 'azul')],
  canhaoDeMuralha: [lugar('cano', 'Cano', METAIS, 'ferro'), lugar('carreta', 'Carreta', MADEIRAS, 'velha')],
  torretaEmDomo: [lugar('domo', 'Domo', TECIDOS, 'azul'), lugar('canos', 'Canos', METAIS, 'ferro')],
  torreaoComCanhao: [lugar('pedra', 'Pedra', PEDRAS, 'ardosia'), lugar('cupula', 'Cúpula', TECIDOS, 'vinho')],
  parapeitoComAmeias: [lugar('pedra', 'Pedra', PEDRAS, 'ardosia')],
  lanceDeDegraus: [lugar('pedra', 'Pedra', PEDRAS, 'ardosia')],
  frontaoDeTemplo: [lugar('pedra', 'Pedra', PEDRAS, 'marmore')],
  predioDeJanelas: [lugar('reboco', 'Reboco', TECIDOS, 'azul'), lugar('cobertura', 'Cobertura', METAIS, 'ferro')],
  estufaDeVidro: [lugar('caixilho', 'Caixilho', METAIS, 'ferro')],
  // A leva de 15/12/2026, com os lugares de material que cada ficha pediu.
  bombaDePistao: [lugar('corpo', 'Corpo', METAIS, 'ferro'), lugar('cilindro', 'Cilindro', METAIS, 'latao')],
  cadinhoDeFundicao: [lugar('corpo', 'Corpo', METAIS, 'ferro')],
  colunaDeDescarga: [lugar('bobina', 'Bobina', METAIS, 'cobre'), lugar('isolador', 'Isolador', PEDRAS, 'marmore')],
  cubaDeComposto: [lugar('borda', 'Borda', METAIS, 'ferro'), lugar('cintas', 'Cintas', METAIS, 'cobre')],
  destiladorIndustrial: [lugar('corpo', 'Corpo', METAIS, 'cobre'), lugar('tubos', 'Tubos', METAIS, 'latao')],
  dinamoGigante: [lugar('carcaca', 'Carcaça', TECIDOS, 'azul'), lugar('bobinas', 'Bobinas', METAIS, 'cobre')],
  escadaDeMarinheiro: [lugar('ferro', 'Ferro', METAIS, 'cobre')],
  quadroDeDisjuntores: [lugar('painel', 'Painel', PEDRAS, 'ardosia'), lugar('chaves', 'Chaves', METAIS, 'cobre')],
  rodaDeEmpurrar: [lugar('barras', 'Barras', MADEIRAS, 'velha'), lugar('eixo', 'Eixo', METAIS, 'ferro')],
  ventiladorGigante: [lugar('pas', 'Pás', METAIS, 'ferro'), lugar('anel', 'Anel', TECIDOS, 'azul')],
  canhaoAntiaereo: [lugar('canos', 'Canos', METAIS, 'ferro'), lugar('base', 'Base', TECIDOS, 'musgo')],
  canhaoDeJato: [lugar('corpo', 'Corpo', METAIS, 'cobre'), lugar('tanque', 'Tanque', METAIS, 'ferro')],
  canhaoLongo: [lugar('cano', 'Cano', METAIS, 'ferro'), lugar('cintas', 'Cintas', METAIS, 'cobre')],
  canhaoOrgao: [lugar('canos', 'Canos', METAIS, 'latao'), lugar('carreta', 'Carreta', MADEIRAS, 'nogueira')],
  cupulaBlindada: [lugar('chapas', 'Chapas', TECIDOS, 'vinho'), lugar('nervuras', 'Nervuras', METAIS, 'ferro')],
  morteiroDeCerco: [lugar('corpo', 'Corpo', METAIS, 'ferro'), lugar('base', 'Base', MADEIRAS, 'velha')],
  prateleiraDeCanos: [lugar('canos', 'Canos', METAIS, 'ferro'), lugar('estrutura', 'Estrutura', METAIS, 'cobre')],
  bussolaDeAmpulheta: [lugar('armacao', 'Armação', MADEIRAS, 'cerejeira'), lugar('ponteiras', 'Ponteiras', METAIS, 'latao')],
  bussolaDeEsfera: [lugar('pulseira', 'Pulseira', TECIDOS, 'vinho'), lugar('aro', 'Aro', METAIS, 'latao')],
  bussolaDePedestal: [lugar('esfera', 'Esfera e aros', METAIS, 'latao'), lugar('pedestal', 'Pedestal', PEDRAS, 'marmore')],
  estanteDeBussolas: [lugar('madeira', 'Madeira', MADEIRAS, 'nogueira'), lugar('metal', 'Metal', METAIS, 'latao')],
  mesaDeCalibragem: [lugar('tampo', 'Tampo', MADEIRAS, 'nogueira'), lugar('instrumentos', 'Instrumentos', METAIS, 'latao')],
  mastroDeSinais: [lugar('mastro', 'Mastro', METAIS, 'ferro'), lugar('mirante', 'Pintura do mirante', TECIDOS, 'vinho')],
  relogioEmblema: [lugar('pedra', 'Pedra', PEDRAS, 'marmore'), lugar('ferragem', 'Ferragem', METAIS, 'latao')],
  sobradoDeArdosia: [lugar('telhado', 'Telhado', PEDRAS, 'ardosia'), lugar('parede', 'Parede', TECIDOS, 'azul')],
  tanqueDeVidro: [lugar('base', 'Base', METAIS, 'latao')],
  // Os móveis de imagem (20/12/2026, a taverna, lote 1, e as 8 salas): a cor vem pintada no PNG do estúdio, não tinge.
  prateleiraDeGarrafas: [], bancoDeEncosto: [], barrilNoCavalete: [], lareiraDeCoifa: [], lareiraCentral: [], mesaRedondaDeSeis: [],
  ...porMovelDasSalas(() => []),
  // A arte nova (22/12/2026, item 16). Sem lugar de material: a cor é a do desenho (o papel, o vidro, a seda, o bicho).
  caixaReforcada: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho'), lugar('ferragens', 'Ferragens', METAIS, 'ferro')],
  pilhaTortaDeCaixotes: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho'), lugar('madeiraEscura', 'Madeira escura', MADEIRAS, 'nogueira')],
  caixoteNevado: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho')],
  sacosEmPilha: [lugar('pano', 'Pano', TECIDOS, 'linho')],
  vasosDeBarro: [lugar('vaso', 'Vaso', ['barro', 'arenito', 'granito', 'marmore'], 'barro')],
  caixoteAberto: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho')],
  fardoAmarrado: [lugar('pano', 'Pano', TECIDOS, 'linho')],
  tapeteRedondo: [lugar('tecido', 'Tecido', TECIDOS_DE_TAPETE, 'vinho')],
  tapeteLiso: [lugar('tecido', 'Tecido', TECIDOS_DE_TAPETE, 'musgo')],
  tapeteRasgado: [lugar('tecido', 'Tecido', TECIDOS_DE_TAPETE, 'vinho')],
  peleDeAnimal: [],
  lampiaoDeMesa: [lugar('metal', 'Metal', METAIS, 'latao')],
  garrafas: [],
  cestaDePao: [lugar('pano', 'Pano', TECIDOS, 'linho')],
  papeisETinteiro: [],
  pilhaDeLivros: [lugar('capa', 'Livro de cima', TECIDOS, 'azul')],
  livroAberto: [lugar('capa', 'Capa', TECIDOS, 'vinho')],
  mapaAberto: [],
  ferramentasSoltas: [lugar('cabo', 'Cabos', MADEIRAS, 'carvalho')],
  moedasEmPilha: [],
  pedraDesabada: [lugar('pedra', 'Pedra', ['granito', 'arenito', 'ardosia'], 'granito'), lugar('madeira', 'Tábuas', MADEIRAS, 'carvalho')],
  teiaEsticada: [],
  casuloDeTeia: [],
  frascosDeRemedio: [],
  bocaDeCaverna: [lugar('pedra', 'Pedra', ['granito', 'arenito', 'ardosia'], 'granito'), lugar('madeira', 'Pórtico e tábuas', MADEIRAS, 'carvalho')],
  troncoComprido: [lugar('lenha', 'Madeira', ['lenhaCarvalho', 'lenhaPinho', 'lenhaBetula'], 'lenhaCarvalho')],
  camaDesfeita: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho'), lugar('cobertor', 'Cobertor', TECIDOS, 'azul'), lugar('travesseiro', 'Travesseiro', TECIDOS, 'linho')],
  mesaVelha: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho')],
  cadeiraTombada: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho'), lugar('assento', 'Assento', ['mesma', 'palha', ...TECIDOS], 'palha', ['mesma', 'palha'])],
  velasEmPunhado: [],
  casticalDeTresVelas: [lugar('metal', 'Metal', METAIS, 'latao')],
  lareiraDeCima: [lugar('pedra', 'Pedra', PEDRAS, 'granito')],
  pilarComTampa: [lugar('pedra', 'Pedra', ['granito', 'arenito', 'ardosia'], 'granito')],
  muroQuebrado: [lugar('pedra', 'Pedra', ['granito', 'arenito', 'ardosia'], 'granito')],
  colunaTombada: [lugar('pedra', 'Pedra', ['granito', 'arenito', 'ardosia'], 'granito')],
  cercaDeViga: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho')],
  guardaCorpoDeMadeira: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho')],
  palicadaDeToras: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho')],
  pierTorto: [lugar('madeira', 'Tabuado', MADEIRAS, 'carvalho'), lugar('lenha', 'Casca das estacas', ['lenhaCarvalho', 'lenhaPinho', 'lenhaBetula'], 'lenhaCarvalho')],
  posteDeTora: [lugar('lenha', 'Casca', ['lenhaCarvalho', 'lenhaPinho', 'lenhaBetula'], 'lenhaCarvalho')],
  cordaSolta: [],
  cordaEsticada: [],
  picaretaEPa: [lugar('cabo', 'Cabos', MADEIRAS, 'carvalho')],
  vagoneteTombado: [lugar('ferragens', 'Ferragens', METAIS, 'ferro'), lugar('madeira', 'Madeira', MADEIRAS, 'carvalho')],
  sacoDeDormir: [lugar('manta', 'Manta', TECIDOS, 'vinho'), lugar('lona', 'Lona', TECIDOS, 'linho')],
  fogueiraApagada: [lugar('pedras', 'Pedras', ['granito', 'arenito', 'ardosia'], 'granito'), lugar('lenha', 'Lenha', ['lenhaCarvalho', 'lenhaPinho', 'lenhaBetula'], 'lenhaCarvalho')],
  barcoNaufragado: [lugar('madeira', 'Madeira', MADEIRAS, 'velha')],
  mastroDeCima: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho'), lugar('pano', 'Pano', TECIDOS, 'linho'), lugar('ferragens', 'Ferragens', METAIS, 'ferro')],
  mesaDeAlquimia: [lugar('madeira', 'Madeira', MADEIRAS, 'nogueira'), lugar('metal', 'Alambique', METAIS, 'cobre')],
  // A cena do crime (28/12/2026): as cores são o que a peça é (o amarelo da fita, o giz, o latão, o brilho). Só a casca da maleta troca.
  fitaDeIsolamento: [],
  marcadorDeProva: [],
  contornoDeGiz: [],
  capsulasNoChao: [],
  pegadasNoChao: [],
  maletaDePericia: [lugar('casca', 'Casca', METAIS, 'inox')],
  marcaDeArrasto: [],
  manchaDeLuminol: [],
  pistolaNoChao: [],
  celularNoChao: [],
  // O escritório e a delegacia (28/12/2026).
  mesaDeEscritorio: [lugar('tampo', 'Tampo', MADEIRAS, 'carvalho')],
  gaveteiroDeArquivo: [lugar('metal', 'Chapa', METAIS, 'inox')],
  quadroDeInvestigacao: [lugar('moldura', 'Moldura', MADEIRAS, 'pinho')],
  mesaDeInterrogatorio: [lugar('metal', 'Aço', METAIS, 'inox')],
  quadroBranco: [lugar('metal', 'Moldura', METAIS, 'inox')],
  balcaoDeAtendimento: [lugar('tampo', 'Tampo', MADEIRAS, 'carvalho')],
  bancoDeEspera: [lugar('estofado', 'Estofado', TECIDOS, 'azul')],
  armarioDeEvidencias: [lugar('metal', 'Chapa', METAIS, 'inox')],
  porticoDetector: [lugar('metal', 'Painéis', METAIS, 'inox')],
  bebedouro: [],
  extintor: [],
  celaModerna: [lugar('grade', 'Grade', METAIS, 'inox'), lugar('estofado', 'Cobertor', TECIDOS, 'azul')],
  // O transporte e os aparelhos (28/12/2026).
  viaturaDePolicia: [lugar('pintura', 'Lataria', ['inox', 'marmore', 'ardosia', 'vinho', 'azul', 'musgo', 'ocre', 'linho'], 'marmore')],
  ambulancia: [lugar('pintura', 'Lataria', ['inox', 'marmore', 'ardosia', 'vinho', 'azul', 'musgo', 'ocre', 'linho'], 'marmore')],
  moto: [lugar('pintura', 'Pintura', ['inox', 'marmore', 'ardosia', 'vinho', 'azul', 'musgo', 'ocre', 'linho'], 'vinho')],
  bicicleta: [lugar('pintura', 'Pintura', ['inox', 'marmore', 'ardosia', 'vinho', 'azul', 'musgo', 'ocre', 'linho'], 'azul')],
  onibus: [lugar('pintura', 'Lataria', ['inox', 'marmore', 'ardosia', 'vinho', 'azul', 'musgo', 'ocre', 'linho'], 'azul')],
  furgao: [lugar('pintura', 'Lataria', ['inox', 'marmore', 'ardosia', 'vinho', 'azul', 'musgo', 'ocre', 'linho'], 'marmore')],
  caminhao: [lugar('pintura', 'Cabine', ['inox', 'marmore', 'ardosia', 'vinho', 'azul', 'musgo', 'ocre', 'linho'], 'azul')],
  carroBatido: [lugar('pintura', 'Lataria', ['inox', 'marmore', 'ardosia', 'vinho', 'azul', 'musgo', 'ocre', 'linho'], 'inox')],
  foodTruck: [lugar('pintura', 'Lataria', ['inox', 'marmore', 'ardosia', 'vinho', 'azul', 'musgo', 'ocre', 'linho'], 'marmore')],
  televisao: [],
  notebook: [],
  telefoneDeMesa: [lugar('pintura', 'Aparelho', ['inox', 'marmore', 'ardosia', 'vinho', 'azul', 'musgo', 'ocre', 'linho'], 'ardosia')],
  monitorComTeclado: [],
  impressora: [],
  copiadora: [],
  cameraDeSeguranca: [],
  caixaEletronico: [lugar('pintura', 'Cabeça', ['inox', 'marmore', 'ardosia', 'vinho', 'azul', 'musgo', 'ocre', 'linho'], 'azul')],
  rackDeServidor: [],
  painelDeMonitores: [],
  // A loja, a lanchonete e a rua (28/12/2026).
  balcaoComCaixa: [lugar('tampo', 'Tampo', MADEIRAS, 'carvalho')],
  freezerHorizontal: [],
  carrinhoDeCompras: [lugar('pintura', 'Barra e assento', ['inox', 'marmore', 'ardosia', 'vinho', 'azul', 'musgo', 'ocre', 'linho'], 'vinho')],
  prateleiraDeLoja: [],
  araraDeRoupas: [],
  provador: [lugar('cortina', 'Cortina', TECIDOS, 'vinho')],
  manequimDeLoja: [lugar('roupa', 'Roupa', TECIDOS, 'vinho')],
  letreiroLuminoso: [lugar('pintura', 'Moldura', ['inox', 'marmore', 'ardosia', 'vinho', 'azul', 'musgo', 'ocre', 'linho'], 'vinho')],
  mesaDeLanchonete: [lugar('estofado', 'Estofado', TECIDOS, 'vinho')],
  maquinaDeCafe: [],
  bancaDeJornal: [lugar('pintura', 'Lataria', ['inox', 'marmore', 'ardosia', 'vinho', 'azul', 'musgo', 'ocre', 'linho'], 'musgo')],
  conteinerDeLixo: [lugar('pintura', 'Tampas', ['inox', 'marmore', 'ardosia', 'vinho', 'azul', 'musgo', 'ocre', 'linho'], 'musgo')],
  posteDeRede: [],
  faixaDePedestre: [],
  parquimetro: [lugar('pintura', 'Pintura', ['inox', 'marmore', 'ardosia', 'vinho', 'azul', 'musgo', 'ocre', 'linho'], 'ardosia')],
  caixaDeCorreio: [lugar('pintura', 'Pintura', ['inox', 'marmore', 'ardosia', 'vinho', 'azul', 'musgo', 'ocre', 'linho'], 'ocre')],
  fradinho: [lugar('pintura', 'Pintura', ['inox', 'marmore', 'ardosia', 'vinho', 'azul', 'musgo', 'ocre', 'linho'], 'ardosia')],
  bicicletario: [lugar('pintura', 'Arcos', ['inox', 'marmore', 'ardosia', 'vinho', 'azul', 'musgo', 'ocre', 'linho'], 'inox')],
  quiosqueDePraca: [lugar('pintura', 'Listras', ['inox', 'marmore', 'ardosia', 'vinho', 'azul', 'musgo', 'ocre', 'linho'], 'vinho')],
  placaDeRua: [lugar('pintura', 'Chapa', ['inox', 'marmore', 'ardosia', 'vinho', 'azul', 'musgo', 'ocre', 'linho'], 'azul')],
  // A casa de hoje e o hospital (28/12/2026).
  microOndas: [],
  camaBox: [lugar('colcha', 'Colcha', TECIDOS, 'azul')],
  ventiladorDePe: [],
  arCondicionado: [],
  luminariaDeChao: [],
  estanteModerna: [lugar('madeira', 'Madeira', MADEIRAS, 'pinho')],
  mesaDeCentroDeVidro: [],
  sofaModerno: [lugar('estofado', 'Estofado', TECIDOS_DE_TAPETE, 'cinza')],
  poltronaReclinavel: [lugar('estofado', 'Estofado', TECIDOS_DE_TAPETE, 'ocre')],
  suporteDeSoro: [],
  monitorCardiaco: [],
  cadeiraDeRodas: [],
  biomboHospitalar: [lugar('pano', 'Pano', TECIDOS, 'linho')],
  armarioDeRemedios: [],
  carrinhoDeEmergencia: [],
  mesaDeCirurgia: [],
  cilindroDeOxigenio: [],
  lixeiraHospitalar: [],
  // O laboratório e a obra de hoje (28/12/2026).
  microscopio: [],
  centrifuga: [],
  capelaDeExaustao: [],
  estanteDeReagentes: [],
  geladeiraDeAmostras: [],
  mesaDeLuz: [],
  armarioDeInflamaveis: [],
  lavaOlhos: [],
  andaime: [],
  betoneira: [],
  cacambaDeEntulho: [lugar('pintura', 'Chapa', ['inox', 'marmore', 'ardosia', 'vinho', 'azul', 'musgo', 'ocre', 'linho'], 'ocre')],
  tapume: [],
  pilhaDeTijolos: [],
  sacosDeCimento: [],
  cavaleteDeObra: [],
  banheiroQuimico: [],
  // A transmissão e a sala de rádio (29/12/2026).
  bancadaDeRadio: [lugar('madeira', 'Madeira', MADEIRAS, 'nogueira')],
  radioDeMesa: [],
  gravadorDeRolo: [],
  telegrafo: [],
  microfoneDeMesa: [],
  foneDeOuvido: [],
  telefoneConcha: [],
  cornetaDeSom: [],
  radarDeParede: [],
  consoleDeControle: [],
  antenaGiratoria: [],
  torreDeHastes: [],
  mapaDeParede: [],
  mesaDeMapas: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho')],
  estanteDeRolos: [lugar('madeira', 'Madeira', MADEIRAS, 'nogueira')],
  bauDeViagem: [lugar('madeira', 'Madeira', MADEIRAS, 'cerejeira')],
  papeisPregados: [],
  luminariaDeLatao: [],
  lustreDeLanternas: [],
  lanternaDeLatao: [],
  feixeDeCabos: [],
  escadaLarga: [lugar('tecido', 'Passadeira', TECIDOS_DE_TAPETE, 'azul')],
  tapeteComBarra: [lugar('tecido', 'Tecido', TECIDOS_DE_TAPETE, 'azul')],
  bandeiraComprida: [lugar('tecido', 'Tecido', TECIDOS_DE_TAPETE, 'azul')],
  veioDeMinerio: [lugar('pedra', 'Pedra', ROCHAS, 'granito')],
  guinchoDeMina: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho'), lugar('ferragens', 'Ferragens', METAIS, 'ferro')],
  elevadorDeMina: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho'), lugar('ferragens', 'Ferragens', METAIS, 'ferro')],
  britador: [lugar('ferragens', 'Ferro', METAIS, 'ferro')],
  barrilDePolvora: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho'), lugar('aros', 'Aros', METAIS, 'ferro'), lugar('pintura', 'Pintura da tampa', TECIDOS, 'vinho')],
  dinamite: [],
  detonador: [lugar('madeira', 'Madeira', MADEIRAS, 'carvalho')],
  lampiaoDeMineiro: [lugar('ferragens', 'Metal', METAIS, 'latao')],
  capaceteDeMineiro: [lugar('couro', 'Couro', MADEIRAS, 'nogueira')],
  caixoteDeFerramentas: [lugar('madeira', 'Madeira', MADEIRAS, 'pinho')],
  placaDePerigo: [lugar('madeira', 'Madeira', MADEIRAS, 'velha')],
  andaimeDeMadeira: [lugar('madeira', 'Madeira', MADEIRAS, 'velha')],
  plataformaDeMadeira: [lugar('madeira', 'Madeira', MADEIRAS, 'velha')],
  tabuasTortas: [lugar('madeira', 'Madeira', MADEIRAS, 'velha')],
  colunaDeCaverna: [lugar('pedra', 'Pedra', ROCHAS, 'granito')],
  rachaduraNoChao: [],
  buracoComLuz: [lugar('pedra', 'Pedra', ROCHAS, 'granito')],
  pocaQuePinga: [],
  cristaisQueBrilham: [lugar('pedra', 'Pedra', ROCHAS, 'granito')],
  cogumeloGigante: [],
  cogumelosQueBrilham: [],
  ninhoDeGalhos: [lugar('galho', 'Galhos', ['lenhaCarvalho', 'lenhaPinho', 'lenhaBetula'], 'lenhaCarvalho')],
  ossoGigante: [lugar('osso', 'Osso', ['osso', 'marmore', 'arenito', 'granito', 'obsidiana'], 'osso')],
  pinturaRupestre: [lugar('pedra', 'Pedra', ROCHAS, 'arenito')],
  arcoNatural: [lugar('pedra', 'Pedra', ROCHAS, 'granito')],
  portaoDeRocha: [lugar('pedra', 'Pedra', ROCHAS, 'granito')],
  ponteDeRochas: [lugar('pedra', 'Pedra', ROCHAS, 'granito')],
  mochilaDeCouro: [lugar('pano', 'Coberta', TECIDOS, 'ocre')],
  // O céu steampunk (29/12/2026): o metal de cada parte da máquina.
  caldeiraDeFornalha: [lugar('corpo', 'Corpo', METAIS_DO_VAPOR, 'ferroNegro'), lugar('friso', 'Friso', METAIS_DO_VAPOR, 'latao'), lugar('canos', 'Canos', METAIS_DO_VAPOR, 'cobre')],
  motorAVapor: [lugar('corpo', 'Corpo', METAIS_DO_VAPOR, 'ferroNegro'), lugar('friso', 'Friso', METAIS_DO_VAPOR, 'latao')],
  turbinaAVapor: [lugar('corpo', 'Corpo', METAIS_DO_VAPOR, 'ferroNegro'), lugar('friso', 'Friso', METAIS_DO_VAPOR, 'latao')],
  geradorDeCobre: [lugar('corpo', 'Corpo', METAIS_DO_VAPOR, 'ferroNegro'), lugar('friso', 'Friso', METAIS_DO_VAPOR, 'latao'), lugar('bobina', 'Bobina', METAIS_DO_VAPOR, 'cobre')],
  compressorDeAr: [lugar('corpo', 'Corpo', METAIS_DO_VAPOR, 'ferroNegro'), lugar('friso', 'Friso', METAIS_DO_VAPOR, 'latao'), lugar('canos', 'Canos', METAIS_DO_VAPOR, 'cobre')],
  prensaAVapor: [lugar('corpo', 'Corpo', METAIS_DO_VAPOR, 'ferroNegro'), lugar('friso', 'Friso', METAIS_DO_VAPOR, 'latao')],
  pistoesEmFila: [lugar('corpo', 'Corpo', METAIS_DO_VAPOR, 'ferroNegro'), lugar('friso', 'Friso', METAIS_DO_VAPOR, 'latao'), lugar('canos', 'Canos', METAIS_DO_VAPOR, 'cobre')],
  tanqueDeVapor: [lugar('corpo', 'Corpo', METAIS_DO_VAPOR, 'ferroNegro'), lugar('friso', 'Friso', METAIS_DO_VAPOR, 'latao'), lugar('canos', 'Canos', METAIS_DO_VAPOR, 'cobre')],
  torreDeResfriamento: [lugar('corpo', 'Corpo', METAIS_DO_VAPOR, 'ferroNegro'), lugar('friso', 'Friso', METAIS_DO_VAPOR, 'latao'), lugar('canos', 'Canos', METAIS_DO_VAPOR, 'cobre')],
  condensador: [lugar('corpo', 'Corpo', METAIS_DO_VAPOR, 'ferroNegro'), lugar('friso', 'Friso', METAIS_DO_VAPOR, 'latao'), lugar('canos', 'Serpentina', METAIS_DO_VAPOR, 'cobre')],
  mesaDeComando: [lugar('madeira', 'Madeira', MADEIRAS, 'nogueira'), lugar('corpo', 'Chapa', METAIS_DO_VAPOR, 'ferroNegro'), lugar('friso', 'Friso', METAIS_DO_VAPOR, 'latao')],
  telegrafoDeOrdens: [lugar('corpo', 'Corpo', METAIS_DO_VAPOR, 'ferroNegro'), lugar('friso', 'Friso', METAIS_DO_VAPOR, 'latao'), lugar('madeira', 'Punho', MADEIRAS, 'nogueira')],
  bobinaDeCobre: [lugar('madeira', 'Madeira', MADEIRAS, 'nogueira'), lugar('bobina', 'Bobina', METAIS_DO_VAPOR, 'cobre'), lugar('friso', 'Friso', METAIS_DO_VAPOR, 'latao')],
  paraRaios: [lugar('corpo', 'Corpo', METAIS_DO_VAPOR, 'ferroNegro'), lugar('friso', 'Friso', METAIS_DO_VAPOR, 'latao'), lugar('canos', 'Cabo', METAIS_DO_VAPOR, 'cobre')],
  holofoteGiratorio: [lugar('corpo', 'Corpo', METAIS_DO_VAPOR, 'ferroNegro'), lugar('friso', 'Friso', METAIS_DO_VAPOR, 'latao')],
  relogioDeEngrenagens: [lugar('corpo', 'Corpo', METAIS_DO_VAPOR, 'ferroNegro'), lugar('friso', 'Friso', METAIS_DO_VAPOR, 'latao'), lugar('canos', 'Rodas pequenas', METAIS_DO_VAPOR, 'cobre')],
  guindasteDeCorrente: [lugar('corpo', 'Corpo', METAIS_DO_VAPOR, 'ferroNegro'), lugar('friso', 'Friso', METAIS_DO_VAPOR, 'latao'), lugar('madeira', 'Carga', MADEIRAS, 'pinho')],
  bancadaDeInventor: [lugar('madeira', 'Madeira', MADEIRAS, 'nogueira'), lugar('corpo', 'Pés', METAIS_DO_VAPOR, 'ferroNegro'), lugar('friso', 'Peças', METAIS_DO_VAPOR, 'latao'), lugar('canos', 'Peças pequenas', METAIS_DO_VAPOR, 'cobre')],
  elevadorDeGrade: [lugar('corpo', 'Corpo', METAIS_DO_VAPOR, 'ferroNegro'), lugar('friso', 'Gaiola', METAIS_DO_VAPOR, 'latao')],
  ventiladorDeChao: [lugar('corpo', 'Corpo', METAIS_DO_VAPOR, 'ferroNegro'), lugar('friso', 'Friso', METAIS_DO_VAPOR, 'latao'), lugar('pas', 'Pás', METAIS_DO_VAPOR, 'latao')],
  canoGrosso: [lugar('cano', 'Cano', METAIS_DO_VAPOR, 'latao')],
  engrenagemDeParede: [lugar('engrenagem', 'Engrenagem', [...METAIS_DO_VAPOR, ...MADEIRAS], 'latao'), lugar('base', 'Chapa', METAIS_DO_VAPOR, 'ferroNegro')],
  // O céu e os dirigíveis (30/12/2026): o pano do balão, a tinta do casco, o metal dos detalhes e a madeira da gôndola.
  dirigivelDeGomos: doDirigivel('azul'),
  dirigivelPequeno: doDirigivel('vinho'),
  dirigivelDeCarga: doDirigivel('musgo'),
  dirigivelDeGuerra: doDirigivel('vinho'),
  balaoDeCesto: [lugar('balao', 'Balão', TECIDOS_DE_TAPETE, 'linho'), lugar('casco', 'Gomos de cor', TECIDOS_DE_TAPETE, 'vinho'), lugar('detalhes', 'Detalhes', METAIS_DO_VAPOR, 'latao'), lugar('gondola', 'Cesto', MADEIRAS, 'nogueira')],
  planadorAVapor: [lugar('balao', 'Asas', TECIDOS_DE_TAPETE, 'linho'), lugar('casco', 'Casco', TECIDOS_DE_TAPETE, 'azul'), lugar('detalhes', 'Detalhes', METAIS_DO_VAPOR, 'latao'), lugar('gondola', 'Banco e hélice', MADEIRAS, 'nogueira')],
  torreDeAtracar: [lugar('ferro', 'Ferro', METAIS_DO_VAPOR, 'ferroNegro'), lugar('madeira', 'Piso', MADEIRAS, 'carvalho'), lugar('latao', 'Detalhes', METAIS_DO_VAPOR, 'latao')],
  heliceDeAeronave: [lugar('pas', 'Pás', [...MADEIRAS, ...METAIS_DO_VAPOR], 'nogueira'), lugar('cubo', 'Cubo', METAIS_DO_VAPOR, 'latao')],
  motorDeAeronave: [lugar('casco', 'Casco', TECIDOS_DE_TAPETE, 'azul'), lugar('latao', 'Detalhes', METAIS_DO_VAPOR, 'latao'), lugar('madeira', 'Hélice', MADEIRAS, 'nogueira')],
  ancoraDeCeu: [lugar('ferro', 'Metal', METAIS_DO_VAPOR, 'ferroNegro'), lugar('argola', 'Argola', METAIS_DO_VAPOR, 'latao')],
  escadaDeCorda: [lugar('corda', 'Corda', TECIDOS_DE_TAPETE, 'linho'), lugar('madeira', 'Degraus', MADEIRAS, 'carvalho')],
  sacosDeLastro: [lugar('pano', 'Pano', TECIDOS_DE_TAPETE, 'linho'), lugar('corda', 'Corda', TECIDOS_DE_TAPETE, 'ocre')],
  // As bases no céu (30/12/2026): a pedra do tambor, o cobre da cobertura e o latão dos frisos; na água e na nuvem, a cor delas.
  cupulaDeCobre: [lugar('cobre', 'Cúpula', METAIS_DO_VAPOR, 'cobreVerde'), lugar('latao', 'Frisos', METAIS_DO_VAPOR, 'latao'), lugar('pedra', 'Tambor', [...PEDRAS, ...METAIS_DO_VAPOR], 'arenito')],
  predioRedondo: [lugar('cobre', 'Telhado', METAIS_DO_VAPOR, 'cobreVerde'), lugar('latao', 'Frisos', METAIS_DO_VAPOR, 'latao'), lugar('pedra', 'Pedra', [...PEDRAS, ...METAIS_DO_VAPOR], 'arenito')],
  campanario: [lugar('pedra', 'Torre', [...PEDRAS, ...METAIS_DO_VAPOR], 'arenito'), lugar('cobre', 'Telhado', METAIS_DO_VAPOR, 'cobreVerde'), lugar('latao', 'Frisos', METAIS_DO_VAPOR, 'latao'), lugar('sino', 'Sino', METAIS_DO_VAPOR, 'latao')],
  balaoDeSustentacao: [lugar('balao', 'Pano', TECIDOS_DE_TAPETE, 'linho'), lugar('faixa', 'Faixas', TECIDOS_DE_TAPETE, 'vinho'), lugar('detalhes', 'Detalhes', METAIS_DO_VAPOR, 'latao'), lugar('passadico', 'Passadiço', MADEIRAS, 'nogueira')],
  turbinaDeSustentacao: [lugar('corpo', 'Duto', METAIS_DO_VAPOR, 'ferroNegro'), lugar('friso', 'Friso', METAIS_DO_VAPOR, 'latao'), lugar('pas', 'Pás', METAIS_DO_VAPOR, 'latao')],
  escadaEmCaracol: [lugar('degrau', 'Degraus', [...METAIS_DO_VAPOR, ...MADEIRAS], 'ferro'), lugar('friso', 'Corrimão', METAIS_DO_VAPOR, 'latao')],
  jardimSuspenso: [lugar('caixa', 'Jardineira', [...METAIS_DO_VAPOR, ...MADEIRAS], 'ferroNegro'), lugar('friso', 'Friso e correntes', METAIS_DO_VAPOR, 'latao')],
  cascataDoCeu: [lugar('agua', 'Água', TECIDOS_DE_TAPETE, 'azul'), lugar('metal', 'Bica', METAIS_DO_VAPOR, 'latao')],
  nuvemSolta: [lugar('nuvem', 'Tom', TECIDOS_DE_TAPETE, 'linho')],
  passarosLonge: [],
  // A base de transmissão por fora (30/12/2026). O que é branco com faixa não tem lugar de material: a cor dele são as duas tintas do mestre
  // (`lib/mobilia/pinturaDoObjeto.ts`), que o índice dos móveis entrega como `corpo` e `faixa`.
  torreFarol: [], torreaoComFaixa: [], guaritaDePedra: [], antenaMastro: [], geradorDeFora: [], caixaDeForca: [], posteDeAltoFalantes: [], holofoteDeVigia: [],
  heliceDeVento: [], portaoDaBase: [], muretaDaBase: [], circuloDePouso: [],
  posteComCorrente: [lugar('pedra', 'Poste', [...PEDRAS, ...METAIS_DO_VAPOR], 'marmore'), lugar('metal', 'Corrente e tampa', METAIS_DO_VAPOR, 'latao')],
  trepadeiraDeParede: [lugar('folhas', 'Folhas', ['alfeneiro', 'buxo', 'musgo', 'ocre', 'vinho'], 'alfeneiro'), lugar('flor', 'Flores', TECIDOS_DE_TAPETE, 'vinho')],
  canosDeParede: [lugar('cano', 'Canos', METAIS_DO_VAPOR, 'cobre'), lugar('friso', 'Braçadeiras', METAIS_DO_VAPOR, 'latao')],
  radiografia: [lugar('moldura', 'Moldura', METAIS_DO_VAPOR, 'ferro')],
  // Os pontos turísticos (30/12/2026): o pano (a lona, a tinta, o veludo) e a estrutura de cada peça.
  montanhaRussa: [lugar('pano', 'Trilho e lona', TECIDOS_DE_TAPETE, 'vinho'), lugar('estrutura', 'Estrutura', [...MADEIRAS, ...METAIS], 'pinho')],
  barcoQueBalanca: [lugar('pano', 'Casco', TECIDOS_DE_TAPETE, 'azul'), lugar('estrutura', 'Madeira', [...MADEIRAS, ...METAIS], 'carvalho')],
  carrinhoDeDoces: [lugar('pano', 'Pintura', TECIDOS_DE_TAPETE, 'vinho'), lugar('estrutura', 'Rodas e alça', [...MADEIRAS, ...METAIS], 'nogueira')],
  bilheteria: [lugar('pano', 'Telhado', TECIDOS_DE_TAPETE, 'vinho'), lugar('estrutura', 'Paredes', [...MADEIRAS, ...PEDRAS], 'pinho')],
  portalDoPasseio: [lugar('pano', 'Letreiro e lona', TECIDOS_DE_TAPETE, 'vinho'), lugar('estrutura', 'Torres', [...MADEIRAS, ...PEDRAS], 'pinho')],
  picadeiro: [lugar('pano', 'Mureta', TECIDOS_DE_TAPETE, 'vinho'), lugar('estrutura', 'Mureta da areia', [...MADEIRAS, ...PEDRAS], 'arenito')],
  arquibancadaEmArco: [lugar('pano', 'Bancos', TECIDOS_DE_TAPETE, 'vinho'), lugar('estrutura', 'Degraus', [...MADEIRAS, ...PEDRAS], 'pinho')],
  jaulaDoCirco: [lugar('pano', 'Moldura', TECIDOS_DE_TAPETE, 'vinho'), lugar('estrutura', 'Carroção', [...MADEIRAS, ...METAIS], 'nogueira')],
  fonteDancante: [lugar('pano', 'Enfeite do meio', [...TECIDOS_DE_TAPETE, ...METAIS_DO_VAPOR], 'cobreVerde'), lugar('estrutura', 'Bacia', [...PEDRAS, ...METAIS], 'arenito')],
  palcoDeTeatro: [lugar('pano', 'Cortina', TECIDOS_DE_TAPETE, 'vinho'), lugar('estrutura', 'Assoalho', MADEIRAS, 'carvalho')],
  poltronasDeTeatro: [lugar('pano', 'Estofado', TECIDOS_DE_TAPETE, 'vinho'), lugar('estrutura', 'Braços', [...MADEIRAS, ...METAIS], 'nogueira')],
  // O vulcão (30/12/2026): a pedra é a da lava fria, menos na estátua, que é de vidro negro. A cor da lava é a da lava.
  geiserDeVapor: [lugar('pedra', 'Pedra', ROCHAS, 'rochaVulcanica')],
  pocaDeLava: [lugar('pedra', 'Beira', ROCHAS, 'rochaVulcanica')],
  bombaVulcanica: [lugar('pedra', 'Pedra', ROCHAS, 'rochaVulcanica')],
  colunaDeBasalto: [lugar('pedra', 'Pedra', ROCHAS, 'rochaVulcanica')],
  pedraEmCorda: [lugar('pedra', 'Pedra', ROCHAS, 'rochaVulcanica')],
  altarDeLava: [lugar('pedra', 'Pedra', ROCHAS, 'rochaVulcanica')],
  forjaDeLava: [lugar('pedra', 'Pedra', ROCHAS, 'rochaVulcanica'), lugar('metal', 'Metal', METAIS_DO_VAPOR, 'ferroNegro')],
  canalDeLava: [lugar('pedra', 'Pedra', ROCHAS, 'rochaVulcanica'), lugar('metal', 'Comporta', METAIS_DO_VAPOR, 'ferroNegro')],
  estatuaDePedraNegra: [lugar('pedra', 'Pedra', PEDRAS, 'obsidiana'), lugar('metal', 'Espada', METAIS_DO_VAPOR, 'ferro')],
  // A Marinha de guerra (31/12/2026): tudo nela usa as duas tintas do mestre, como a base de transmissão por fora.
  muralhaReta: [], muralhaQuina: [], muralhaTorre: [], muralhaPortao: [], porticoDeEntrada: [], bateriaEmArco: [], canhaoGiratorioDuplo: [], casamata: [],
  torreDeComando: [], docaSeca: [], guindasteDeCais: [], portaoDoMar: [], correnteDoPorto: [], estatuaDoAlmirante: [], obstaculosDeTreino: [],
  arquibancadaDeFormatura: [], armarioDeArmas: [], bancadaDeRancho: [], painelDeComando: [],
  minaMaritima: [], periscopio: [], quadroDePatentes: [], rampaDeBarcos: [], celaDoMar: [], sireneDeAlarme: [], boiaDeAmarrar: [],
  // As megaestruturas (31/12/2026): as duas tintas do mestre também.
  ponteDeTrelica: [], sombraDeColosso: [], barragemReta: [], barragemTorre: [], paramentoDaBarragem: [], canhaoDeBarragem: [], rostoDoColosso: [], maoDoColosso: [], cidadeQueAnda: [],
  casaNaCinza: [lugar('telha', 'Telhado', ['barro', 'ardosia', ...MADEIRAS], 'barro'), lugar('madeira', 'Vigas', MADEIRAS, 'nogueira'), lugar('pedra', 'Pedra', ROCHAS, 'granito')],
  // O dieselpunk (31/12/2026).
  chamineDeFabrica: [lugar('corpo', 'Tijolo', ['barro', ...PEDRAS], 'barro'), lugar('friso', 'Cintas', METAIS_DO_VAPOR, 'ferroNegro')],
  turbogerador: [lugar('corpo', 'Corpo', DA_MAQUINA_A_DIESEL, 'cobreVerde'), lugar('friso', 'Friso', METAIS_DO_VAPOR, 'inox'), lugar('canos', 'Canos', METAIS_DO_VAPOR, 'ferro')],
  motorADiesel: [lugar('corpo', 'Corpo', DA_MAQUINA_A_DIESEL, 'musgo'), lugar('friso', 'Friso', METAIS_DO_VAPOR, 'inox'), lugar('canos', 'Canos', METAIS_DO_VAPOR, 'ferro')],
  esteiraDeCarga: [lugar('corpo', 'Armação', METAIS_DO_VAPOR, 'ferro'), lugar('friso', 'Roletes', METAIS_DO_VAPOR, 'inox'), lugar('pintura', 'Pintura', TINTAS_DE_LATARIA, 'ocre')],
  prensaHidraulica: [lugar('pintura', 'Pintura', TINTAS_DE_LATARIA, 'vinho'), lugar('corpo', 'Corpo', METAIS_DO_VAPOR, 'ferro'), lugar('friso', 'Colunas', METAIS_DO_VAPOR, 'inox')],
  fornoDeFundicao: [lugar('tijolo', 'Tijolo', ['barro', ...PEDRAS], 'barro'), lugar('corpo', 'Cintas e calha', METAIS_DO_VAPOR, 'ferroNegro'), lugar('friso', 'Friso', METAIS_DO_VAPOR, 'ferro')],
  ponteRolante: [lugar('pintura', 'Vigas', TINTAS_DE_LATARIA, 'ocre'), lugar('corpo', 'Trilhos', METAIS_DO_VAPOR, 'ferro'), lugar('friso', 'Gancho', METAIS_DO_VAPOR, 'inox')],
  letreiroDeco: [lugar('corpo', 'Fundo', [...PEDRAS, ...METAIS_DO_VAPOR, 'vinho', 'azul', 'musgo', 'ocre', 'cinza'], 'arenito'), lugar('friso', 'Moldura', METAIS_DO_VAPOR, 'latao')],
  sirene: [lugar('pintura', 'Cornetas', TINTAS_DE_LATARIA, 'vinho'), lugar('corpo', 'Motor', METAIS_DO_VAPOR, 'ferro'), lugar('friso', 'Rebites', METAIS_DO_VAPOR, 'inox')],
  relogioDePonto: [lugar('corpo', 'Caixa de aço', DA_MAQUINA_A_DIESEL, 'ferro'), lugar('madeira', 'Caixa de madeira', MADEIRAS, 'nogueira'), lugar('friso', 'Aro', METAIS_DO_VAPOR, 'latao')],
  bombaDePetroleo: [lugar('pintura', 'Viga', TINTAS_DE_LATARIA, 'ocre'), lugar('corpo', 'Cavalete', METAIS_DO_VAPOR, 'ferro'), lugar('canos', 'Canos', METAIS_DO_VAPOR, 'ferro'), lugar('friso', 'Mancal', METAIS_DO_VAPOR, 'inox')],
  bombaDeGasolina: [lugar('pintura', 'Pintura', TINTAS_DE_LATARIA, 'vinho'), lugar('friso', 'Friso', METAIS_DO_VAPOR, 'inox')],
  caminhaoAntigo: [lugar('pintura', 'Lataria', TINTAS_DE_LATARIA, 'ardosia'), lugar('lona', 'Lona', TECIDOS_DE_TAPETE, 'ocre'), lugar('madeira', 'Carroceria', MADEIRAS, 'carvalho'), lugar('friso', 'Grade', METAIS_DO_VAPOR, 'inox')],
  meiaLagarta: [lugar('pintura', 'Blindagem', TINTAS_DE_LATARIA, 'cinza'), lugar('lona', 'Lona', TECIDOS_DE_TAPETE, 'musgo'), lugar('madeira', 'Bancos', MADEIRAS, 'carvalho'), lugar('friso', 'Grade', METAIS_DO_VAPOR, 'ferro')],
  tanqueDeGuerra: [lugar('pintura', 'Blindagem', TINTAS_DE_LATARIA, 'musgo'), lugar('friso', 'Ferragens', METAIS_DO_VAPOR, 'ferro')],
  aviaoAHelice: [lugar('pintura', 'Fuselagem', TINTAS_DE_LATARIA, 'inox'), lugar('friso', 'Detalhes', METAIS_DO_VAPOR, 'latao')],
  // A 2ª parte (31/12/2026).
  torreDoRelogio: [lugar('pano', 'Telhado', [...TECIDOS_DE_TAPETE, ...METAIS_DO_VAPOR], 'cobreVerde'), lugar('estrutura', 'Torre', [...PEDRAS, ...MADEIRAS], 'arenito')],
  lunetaDeMirante: [lugar('pano', 'Capa e faixa', TECIDOS_DE_TAPETE, 'azul'), lugar('estrutura', 'Metal', METAIS_DO_VAPOR, 'latao')],
  piscinaDeTermas: [lugar('pano', 'Mosaico', TECIDOS_DE_TAPETE, 'azul'), lugar('estrutura', 'Borda', [...PEDRAS, ...MADEIRAS], 'marmore')],
  trampolim: [lugar('pano', 'Prancha', TECIDOS_DE_TAPETE, 'vinho'), lugar('estrutura', 'Armação', [...MADEIRAS, ...METAIS], 'pinho')],
  quadraDeAreia: [lugar('pano', 'Fitas', TECIDOS_DE_TAPETE, 'azul'), lugar('estrutura', 'Postes', [...MADEIRAS, ...METAIS], 'pinho')],
  quiosqueDePalha: [lugar('pano', 'Listra e toldo', TECIDOS_DE_TAPETE, 'vinho'), lugar('estrutura', 'Balcão', MADEIRAS, 'pinho')],
  bichoDoZoologico: [lugar('estrutura', 'Tronco e cocho', MADEIRAS, 'nogueira')],
  abrigoDoBicho: [lugar('pano', 'Telhado', TECIDOS_DE_TAPETE, 'vinho'), lugar('estrutura', 'Paredes', [...MADEIRAS, ...PEDRAS], 'nogueira')],
  esqueletoGigante: [lugar('pano', 'Estrado', [...TECIDOS_DE_TAPETE, ...MADEIRAS], 'nogueira'), lugar('estrutura', 'Osso', PEDRAS, 'osso')],
  vitrineDeMuseu: [lugar('pano', 'Almofada', TECIDOS_DE_TAPETE, 'vinho'), lugar('estrutura', 'Móvel', [...MADEIRAS, ...METAIS], 'nogueira')],
  barracaDaFeira: [lugar('pano', 'Toldo', TECIDOS_DE_TAPETE, 'vinho'), lugar('estrutura', 'Madeira', MADEIRAS, 'pinho')],
  arcoDeLanternas: [lugar('pano', 'Lanternas', TECIDOS_DE_TAPETE, 'vinho'), lugar('estrutura', 'Postes', [...MADEIRAS, ...METAIS], 'nogueira')],
  arquibancadaLonga: [lugar('pano', 'Bancos', TECIDOS_DE_TAPETE, 'vinho'), lugar('estrutura', 'Degraus', [...MADEIRAS, ...PEDRAS], 'pinho')],
  campoDoEstadio: [lugar('pano', 'Gols e bandeirolas', TECIDOS_DE_TAPETE, 'vinho')],
  torreDeLuz: [lugar('pano', 'Faixa', TECIDOS_DE_TAPETE, 'vinho'), lugar('estrutura', 'Armação', [...METAIS_DO_VAPOR, ...MADEIRAS], 'inox')],
  placarDoEstadio: [lugar('pano', 'Moldura', TECIDOS_DE_TAPETE, 'vinho'), lugar('estrutura', 'Armação', [...METAIS_DO_VAPOR, ...MADEIRAS], 'nogueira')],
  corridaDeAnimais: [lugar('pano', 'Cerca e chegada', TECIDOS_DE_TAPETE, 'vinho'), lugar('estrutura', 'Box de largada', [...MADEIRAS, ...METAIS], 'pinho')],
  // O frostpunk (31/12/2026). O gelo pendurado só troca a beirada: o gelo é sempre azul.
  geradorCentral: [lugar('corpo', 'Anéis', METAIS_DO_VAPOR, 'ferroNegro'), lugar('friso', 'Engrenagem e grades', METAIS_DO_VAPOR, 'ferro')],
  torreDeCalor: [lugar('corpo', 'Corpo', METAIS_DO_VAPOR, 'ferroNegro'), lugar('friso', 'Aletas', METAIS_DO_VAPOR, 'ferro')],
  siloComFaixa: [lugar('corpo', 'Corpo', METAIS_DO_VAPOR, 'ferro'), lugar('faixa', 'Faixa', TINTAS_DE_LATARIA, 'vinho')],
  tuboGigante: [lugar('corpo', 'Tubo', METAIS_DO_VAPOR, 'ferro'), lugar('friso', 'Cintas', METAIS_DO_VAPOR, 'ferroNegro')],
  portaoDeEngrenagem: [lugar('corpo', 'Colunas', METAIS_DO_VAPOR, 'ferroNegro'), lugar('folha', 'Folha', METAIS_DO_VAPOR, 'ferro'), lugar('friso', 'Engrenagens', METAIS_DO_VAPOR, 'cobre')],
  postoDeCarvao: [lugar('madeira', 'Madeira', MADEIRAS, 'velha'), lugar('metal', 'Ferragens', METAIS_DO_VAPOR, 'ferro')],
  serrariaAVapor: [lugar('madeira', 'Madeira', MADEIRAS, 'velha'), lugar('metal', 'Máquina', METAIS_DO_VAPOR, 'ferro')],
  trenoAVapor: [lugar('pintura', 'Lataria', TINTAS_DE_LATARIA, 'vinho'), lugar('metal', 'Caldeira', METAIS_DO_VAPOR, 'ferro')],
  casaDeLata: [lugar('corpo', 'Lata', METAIS_DO_VAPOR, 'ferro'), lugar('friso', 'Cumeeira e remendos', METAIS_DO_VAPOR, 'ferroNegro'), lugar('madeira', 'Paredes', MADEIRAS, 'velha')],
  panelaoDoRefeitorio: [lugar('metal', 'Panelão', METAIS_DO_VAPOR, 'ferro'), lugar('madeira', 'Beirada', MADEIRAS, 'velha')],
  sinoDeTurno: [lugar('metal', 'Sino', METAIS_DO_VAPOR, 'latao'), lugar('madeira', 'Cavalete', MADEIRAS, 'velha')],
  geloPendurado: [lugar('madeira', 'Beirada', MADEIRAS, 'velha')],
  automatoDeQuatroPatas: [lugar('corpo', 'Couraça', METAIS_DO_VAPOR, 'ferroNegro'), lugar('friso', 'Pistões e engrenagens', METAIS_DO_VAPOR, 'cobre')],
}

/** [L, a, b] do OKLab: L de 0 (preto) a 1 (branco). */
export type Oklab = readonly [number, number, number]

function linearDoCanal(c8: number): number {
  const u = c8 / 255
  return u <= 0.04045 ? u / 12.92 : ((u + 0.055) / 1.055) ** 2.4
}

/** OKLab (Björn Ottosson, 2020) de um `#rrggbb` válido. */
export function oklabDoHex(hex: string): Oklab {
  return oklabDoRgb(canalDoHex(hex, 0), canalDoHex(hex, 1), canalDoHex(hex, 2))
}

/** OKLab de uma cor sRGB de 8 bits por canal. */
export function oklabDoRgb(r8: number, g8: number, b8: number): Oklab {
  const r = linearDoCanal(r8)
  const g = linearDoCanal(g8)
  const b = linearDoCanal(b8)
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ]
}

const oklabDosMateriais = new Map<IdDoMaterial, Oklab>()

function oklabDoMaterial(id: IdDoMaterial): Oklab {
  const pronto = oklabDosMateriais.get(id)
  if (pronto !== undefined) return pronto
  const calculado = oklabDoHex(MATERIAIS[id].hex)
  oklabDosMateriais.set(id, calculado)
  return calculado
}

/**
 * O material do lugar mais perto da cor, em OKLab (distância euclidiana),
 * comparando com o tom OFICIAL de cada opção. Cor ausente ou que não é
 * `#rrggbb` vira o padrão do lugar. As opções sem cor própria (`mesma`,
 * `varas`) não entram na conta. Empate: vale a primeira da lista. A opção
 * fora de `opcoesDaCorLivre` (as de 16/11/2026) só vale com a cor IGUAL ao
 * tom oficial dela: a cor livre de mapa antigo segue no material de antes.
 */
export function materialMaisPerto(cor: string | undefined, lugarDoMaterial: LugarDeMaterial): OpcaoDeMaterial {
  if (cor === undefined || !COR_HEX.test(cor)) return lugarDoMaterial.padrao
  const hex = cor.toLowerCase()
  const [L, a, b] = oklabDoHex(hex)
  let melhor: OpcaoDeMaterial = lugarDoMaterial.padrao
  let menorDistancia = Infinity
  for (const opcao of lugarDoMaterial.opcoes) {
    if (!ehMaterial(opcao)) continue
    if (!lugarDoMaterial.opcoesDaCorLivre.includes(opcao) && MATERIAIS[opcao].hex !== hex) continue
    const [Lm, am, bm] = oklabDoMaterial(opcao)
    const distancia = (L - Lm) ** 2 + (a - am) ** 2 + (b - bm) ** 2
    if (distancia < menorDistancia) {
      menorDistancia = distancia
      melhor = opcao
    }
  }
  return melhor
}
