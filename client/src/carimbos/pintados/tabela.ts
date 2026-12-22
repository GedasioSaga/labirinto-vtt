/**
 * A TABELA DAS PEÇAS VISTAS DE CIMA (22/12/2026, item 16): o que o app precisa saber de cada uma sem carregar o desenho,
 * que mora no arquivo da família (`indice.ts` junta todos) e só entra em cena na hora de pintar.
 *
 * Uma família é um azulejo do painel; as peças dela são as versões, e a primeira é a cara da família. Peça nova: o
 * arquivo dela, uma linha aqui e o arquivo em `indice.ts`. O teste (`pintados.test.ts`) confere cada linha com a ficha.
 *
 * - `casas`: o lado natural, em casas do mapa. - `altura`: em casas, para a sombra; 0 = rente ao chão.
 * - `busca`: palavras do dia a dia que o nome não tem, sem acento.
 */
import type { TracoDoCarimbo } from '../../lib/carimbos'
import type { SombraDoCarimbo } from '../embutidos'

export interface PecaVistaDeCima {
  readonly nome: string
  readonly casas: number
  readonly altura: number
  readonly sombra: SombraDoCarimbo
  /** Como ela anda no Traço; ausente = o passo comum. */
  readonly traco?: TracoDoCarimbo
  /**
   * Encosta em algo (a parede no alto, a água embaixo, o meio da árvore): nasce sempre no giro 0, e quem gira é o mestre.
   * Ausente = o giro é sorteado no clique.
   */
  readonly ladoCerto?: true
}

export interface FamiliaVistaDeCima {
  /** O nome curto, o do azulejo do painel. O nome inteiro é o de cada peça. */
  readonly nome: string
  readonly grupo: GrupoVistoDeCima
  /**
   * A vez dela no desenho e no clique, quando a altura não basta para dizer: `mancha` é do próprio chão, e a folha cai em
   * cima; `plato` tem altura, mas os outros ficam em cima dele; `copa` cobre todos. Ver `regras/carimbosDeCima.ts`.
   */
  readonly andar?: 'mancha' | 'plato' | 'copa'
  readonly busca: string
  readonly pecas: Readonly<Record<string, PecaVistaDeCima>>
}

export type GrupoVistoDeCima = 'copas' | 'moitas' | 'capim' | 'folhas' | 'trepadeiras' | 'pedras' | 'chao' | 'achados'

/** Os grupos do painel, na ordem em que aparecem. */
export const GRUPOS_VISTOS_DE_CIMA: ReadonlyArray<{ readonly id: GrupoVistoDeCima; readonly nome: string }> = [
  { id: 'copas', nome: 'Copas de árvore' },
  { id: 'moitas', nome: 'Moitas e plantas' },
  { id: 'capim', nome: 'Capim e mato' },
  { id: 'folhas', nome: 'Folhas e flores' },
  { id: 'trepadeiras', nome: 'Hera, musgo e raiz' },
  { id: 'pedras', nome: 'Pedras e rochas' },
  { id: 'chao', nome: 'Chão gasto e entulho' },
  { id: 'achados', nome: 'Ossos, moedas e papéis' },
]

/** A peça que vira linha no Traço: uma emenda na outra e segue o rumo da mão. */
const FITA: TracoDoCarimbo = { espaco: 0.8, emenda: true, rumo: true, preferido: true }
/** A mesma emenda, na peça que também se põe sozinha: escolhê-la não liga o Traço. */
const FITA_LARGA: TracoDoCarimbo = { espaco: 0.8, emenda: true, rumo: true, preferido: false }

export const FAMILIAS_VISTAS_DE_CIMA: readonly FamiliaVistaDeCima[] = [
  {
    nome: 'Copa redonda',
    grupo: 'copas',
    andar: 'copa',
    busca: 'arvore mata floresta bosque copa folha outono neve geada inverno',
    pecas: {
      'copa-redonda': { nome: 'Copa redonda', casas: 3.5, altura: 2, sombra: 'deitada' },
      'copa-redonda-meia-luz': { nome: 'Copa redonda de meia-luz', casas: 3.5, altura: 2, sombra: 'deitada' },
      'copa-redonda-aneis': { nome: 'Copa redonda de folha miúda', casas: 3.5, altura: 2, sombra: 'deitada' },
      'copa-redonda-oliva': { nome: 'Copa redonda oliva', casas: 3.5, altura: 2, sombra: 'deitada' },
      'copa-redonda-outono': { nome: 'Copa redonda de outono', casas: 3.5, altura: 2, sombra: 'deitada' },
      'copa-redonda-outono-mostarda': { nome: 'Copa redonda de outono mostarda', casas: 3.5, altura: 2, sombra: 'deitada' },
      'copa-redonda-outono-vermelha': { nome: 'Copa redonda de outono vermelha', casas: 3.5, altura: 2, sombra: 'deitada' },
      'copa-redonda-nevada': { nome: 'Copa redonda nevada', casas: 3, altura: 2, sombra: 'deitada' },
      'copa-redonda-nevada-pouca': { nome: 'Copa redonda com pouca neve', casas: 3, altura: 2, sombra: 'deitada' },
      'copa-redonda-geada': { nome: 'Copa redonda geada', casas: 3, altura: 2, sombra: 'deitada' },
    },
  },
  {
    nome: 'Copa aberta',
    grupo: 'copas',
    andar: 'copa',
    busca: 'arvore grande mata floresta bosque copa galho outono neve inverno',
    pecas: {
      'copa-aberta': { nome: 'Copa aberta', casas: 5, altura: 3, sombra: 'deitada' },
      'copa-aberta-oliva': { nome: 'Copa aberta oliva', casas: 5, altura: 3, sombra: 'deitada' },
      'copa-aberta-outono': { nome: 'Copa aberta de outono', casas: 5, altura: 3, sombra: 'deitada' },
      'copa-aberta-outono-mostarda': { nome: 'Copa aberta de outono mostarda', casas: 5, altura: 3, sombra: 'deitada' },
      'copa-aberta-outono-vermelha': { nome: 'Copa aberta de outono vermelha', casas: 5, altura: 3, sombra: 'deitada' },
      'copa-aberta-outono-rala': { nome: 'Copa aberta de outono rala', casas: 5, altura: 3, sombra: 'deitada' },
      'copa-aberta-nevada': { nome: 'Copa aberta com neve', casas: 4.5, altura: 3, sombra: 'deitada' },
      'copa-aberta-nevada-pouca': { nome: 'Copa aberta com pouca neve', casas: 4.5, altura: 3, sombra: 'deitada' },
      'copa-aberta-nevada-coberta': { nome: 'Copa aberta toda nevada', casas: 4.5, altura: 3, sombra: 'deitada' },
    },
  },
  {
    nome: 'Árvore grande',
    grupo: 'copas',
    andar: 'copa',
    busca: 'arvore antiga gigante carvalho mata floresta bosque raiz tronco neve inverno',
    pecas: {
      'copa-grande': { nome: 'Copa grande', casas: 5.5, altura: 3.5, sombra: 'deitada' },
      'copa-grande-oliva': { nome: 'Copa grande oliva', casas: 5.5, altura: 3.5, sombra: 'deitada' },
      'copa-grande-rosca': { nome: 'Copa grande em rosca', casas: 5.5, altura: 3.5, sombra: 'deitada' },
      'copa-grande-ferradura': { nome: 'Copa grande em ferradura', casas: 5.5, altura: 3.5, sombra: 'deitada' },
      'copa-grande-dois-bracos': { nome: 'Copa grande de dois braços', casas: 5.5, altura: 3.5, sombra: 'deitada' },
      'copa-grande-tres-lobulos': { nome: 'Copa grande de três lóbulos', casas: 5.5, altura: 3.5, sombra: 'deitada' },
      'copa-grande-nevada': { nome: 'Copa grande com neve', casas: 6, altura: 3.5, sombra: 'deitada' },
      'copa-grande-nevada-pouca': { nome: 'Copa grande com pouca neve', casas: 6, altura: 3.5, sombra: 'deitada' },
      'copa-grande-nevada-coberta': { nome: 'Copa grande toda nevada', casas: 6, altura: 3.5, sombra: 'deitada' },
      'copa-grande-nevada-degelo': { nome: 'Copa grande no degelo', casas: 6, altura: 3.5, sombra: 'deitada' },
    },
  },
  {
    nome: 'Pinheiro',
    grupo: 'copas',
    andar: 'copa',
    busca: 'arvore pinho abeto cipreste mata floresta montanha neve inverno',
    pecas: {
      'pinheiro-de-cima': { nome: 'Pinheiro visto de cima', casas: 3, altura: 3.5, sombra: 'deitada' },
      'pinheiro-de-cima-esmeralda': { nome: 'Pinheiro esmeralda visto de cima', casas: 3, altura: 3.5, sombra: 'deitada' },
      'pinheiro-de-cima-fino': { nome: 'Pinheiro fino visto de cima', casas: 2.2, altura: 3.5, sombra: 'deitada' },
      'pinheiro-de-cima-largo': { nome: 'Pinheiro velho visto de cima', casas: 3.5, altura: 3.5, sombra: 'deitada' },
      'pinheiro-de-cima-nevado': { nome: 'Pinheiro com neve visto de cima', casas: 3, altura: 3.5, sombra: 'deitada' },
      'pinheiro-de-cima-nevado-pouca': { nome: 'Pinheiro com pouca neve visto de cima', casas: 3, altura: 3.5, sombra: 'deitada' },
      'pinheiro-de-cima-nevado-coberto': { nome: 'Pinheiro coberto de neve visto de cima', casas: 3, altura: 3.5, sombra: 'deitada' },
    },
  },
  {
    nome: 'Palmeira',
    grupo: 'copas',
    andar: 'copa',
    busca: 'arvore coqueiro praia ilha tropical oasis',
    pecas: {
      'palmeira-de-cima': { nome: 'Palmeira vista de cima', casas: 4, altura: 3, sombra: 'deitada' },
      'palmeira-de-cima-petroleo': { nome: 'Palmeira de sombra vista de cima', casas: 4, altura: 3, sombra: 'deitada' },
      'palmeira-de-cima-larga': { nome: 'Bananeira vista de cima', casas: 4, altura: 3, sombra: 'deitada' },
      'palmeira-de-cima-seca': { nome: 'Palmeira seca vista de cima', casas: 4, altura: 3, sombra: 'deitada' },
    },
  },
  {
    nome: 'Copa encantada',
    grupo: 'copas',
    andar: 'copa',
    busca: 'arvore magica magia fada feitico encanto floresta brilho',
    pecas: {
      'copa-encantada': { nome: 'Copa de cerejeira em flor', casas: 4.5, altura: 3, sombra: 'deitada' },
      'copa-encantada-petalas': { nome: 'Copa de cerejeira com pétalas no chão', casas: 4.5, altura: 3, sombra: 'deitada' },
      'copa-encantada-bola': { nome: 'Copa de cerejeira em bola', casas: 4, altura: 3, sombra: 'deitada' },
      'copa-encantada-ciano': { nome: 'Copa de encanto ciano', casas: 4.5, altura: 3, sombra: 'deitada' },
      'copa-encantada-dourada': { nome: 'Copa de encanto dourada', casas: 4.5, altura: 3, sombra: 'deitada' },
      'copa-encantada-congelada': { nome: 'Copa de encanto congelada', casas: 4.5, altura: 3, sombra: 'deitada' },
    },
  },
  {
    nome: 'Árvore nua',
    grupo: 'copas',
    andar: 'copa',
    busca: 'arvore seca morta galho inverno sem folha pantano cemiterio',
    pecas: {
      'arvore-nua-de-cima': { nome: 'Árvore nua de cima', casas: 5, altura: 2.5, sombra: 'deitada' },
      'arvore-nua-de-cima-densa': { nome: 'Árvore nua de galhos finos', casas: 5, altura: 2.5, sombra: 'deitada' },
      'arvore-nua-de-cima-grossa': { nome: 'Árvore nua de galhos enrolados', casas: 4, altura: 2.5, sombra: 'deitada' },
      'arvore-nua-de-cima-canto': { nome: 'Árvore nua de canto', casas: 5, altura: 2.5, sombra: 'deitada' },
      'arvore-nua-de-cima-marrom': { nome: 'Árvore nua marrom', casas: 5, altura: 2.5, sombra: 'deitada' },
      'arvore-nua-de-cima-nevada': { nome: 'Árvore nua com neve', casas: 5, altura: 2.5, sombra: 'deitada' },
    },
  },
  {
    nome: 'Galhos nus',
    grupo: 'copas',
    andar: 'copa',
    busca: 'galho ramo arvore seca graveto inverno neve',
    pecas: {
      'galhos-nus': { nome: 'Forquilha que sai da copa', casas: 1.8, altura: 1, sombra: 'deitada' },
      'galhos-nus-comprido': { nome: 'Galho comprido que sai da copa', casas: 2, altura: 1, sombra: 'deitada' },
      'galhos-nus-feixe': { nome: 'Feixe de galhos que sai da copa', casas: 1.8, altura: 1, sombra: 'deitada' },
      'galhos-nus-raminhos': { nome: 'Raminhos que saem da copa', casas: 1.8, altura: 1, sombra: 'deitada' },
      'galhos-nus-nevados': { nome: 'Galhos com neve que saem da copa', casas: 2, altura: 1, sombra: 'deitada' },
    },
  },
  {
    nome: 'Moita pontuda',
    grupo: 'moitas',
    busca: 'arbusto mato planta folha raminho',
    pecas: {
      'moita-pontuda': { nome: 'Moita de folhas pontudas', casas: 1.4, altura: 0.2, sombra: 'deitada' },
      'moita-pontuda-raminho': { nome: 'Raminho de folhas pontudas', casas: 0.6, altura: 0.1, sombra: 'deitada' },
      'moita-pontuda-em-l': { nome: 'Moita pontuda de quina', casas: 1.8, altura: 0.2, sombra: 'deitada', ladoCerto: true },
      'moita-pontuda-hastes': { nome: 'Duas hastes de folhas pontudas', casas: 1.4, altura: 0.2, sombra: 'deitada', ladoCerto: true },
      'moita-pontuda-oliva': { nome: 'Moita pontuda oliva', casas: 1.4, altura: 0.2, sombra: 'deitada' },
      'moita-pontuda-outono': { nome: 'Moita pontuda de outono', casas: 1.4, altura: 0.2, sombra: 'deitada' },
      'moita-pontuda-geada': { nome: 'Moita pontuda com geada', casas: 1.4, altura: 0.2, sombra: 'deitada' },
    },
  },
  {
    nome: 'Moita fechada',
    grupo: 'moitas',
    busca: 'arbusto sebe jardim bola cerca viva',
    pecas: {
      'moita-densa': { nome: 'Moita fechada', casas: 1.8, altura: 0.5, sombra: 'deitada' },
      'moita-densa-comprida': { nome: 'Moita fechada comprida', casas: 2, altura: 0.5, sombra: 'deitada', ladoCerto: true },
      'moita-densa-bolinha': { nome: 'Bolinha de jardim', casas: 1, altura: 0.5, sombra: 'deitada' },
      'moita-densa-petroleo': { nome: 'Moita fechada na sombra', casas: 1.8, altura: 0.5, sombra: 'deitada' },
      'moita-densa-cinza': { nome: 'Moita fechada cinza-oliva', casas: 1.8, altura: 0.5, sombra: 'deitada' },
    },
  },
  {
    nome: 'Moita em leque',
    grupo: 'moitas',
    busca: 'arbusto samambaia palmeirinha planta',
    pecas: {
      'moita-em-roseta': { nome: 'Moita em leque de folhas', casas: 1.3, altura: 0.3, sombra: 'deitada' },
      'moita-em-roseta-trio': { nome: 'Moita em leque comprida', casas: 2, altura: 0.3, sombra: 'deitada', ladoCerto: true },
      'moita-em-roseta-garrafa': { nome: 'Moita em leque verde-garrafa', casas: 1.3, altura: 0.3, sombra: 'deitada' },
      'moita-em-roseta-azulada': { nome: 'Moita em leque azulada', casas: 1.3, altura: 0.3, sombra: 'deitada' },
      'moita-em-roseta-seca': { nome: 'Moita em leque seca', casas: 1.3, altura: 0.3, sombra: 'deitada' },
    },
  },
  {
    nome: 'Folha larga',
    grupo: 'moitas',
    busca: 'folhagem tropical bananeira selva broto muda',
    pecas: {
      'planta-de-folha-larga': { nome: 'Planta de folha larga', casas: 1.2, altura: 0.4, sombra: 'deitada' },
      'planta-de-folha-larga-recortada': { nome: 'Planta de folha recortada', casas: 1.2, altura: 0.4, sombra: 'deitada' },
      'planta-de-folha-larga-espada': { nome: 'Planta de folha em espada', casas: 1.2, altura: 0.4, sombra: 'deitada' },
      'planta-de-folha-larga-broto': { nome: 'Broto de folha larga', casas: 0.5, altura: 0.15, sombra: 'deitada' },
      'planta-de-folha-larga-trio': { nome: 'Três plantas de folha larga', casas: 1.9, altura: 0.4, sombra: 'deitada' },
      'planta-de-folha-larga-petroleo': { nome: 'Planta de folha larga na sombra', casas: 1.2, altura: 0.4, sombra: 'deitada' },
      'planta-de-folha-larga-mostarda': { nome: 'Planta de folha larga secando', casas: 1.2, altura: 0.4, sombra: 'deitada' },
    },
  },
  {
    nome: 'Tufo de capim',
    grupo: 'capim',
    busca: 'grama mato fresta quina junta',
    pecas: {
      'tufo-de-capim': { nome: 'Tufo de capim', casas: 0.7, altura: 0, sombra: 'nenhuma' },
      'tufo-de-capim-oliva': { nome: 'Tufo de capim oliva', casas: 0.7, altura: 0, sombra: 'nenhuma' },
      'tufo-de-capim-de-quina': { nome: 'Capim de quina', casas: 0.9, altura: 0, sombra: 'nenhuma', ladoCerto: true },
      'tufo-de-capim-na-junta': { nome: 'Capim na junta', casas: 1, altura: 0, sombra: 'nenhuma', ladoCerto: true },
    },
  },
  {
    nome: 'Capim em estrela',
    grupo: 'capim',
    busca: 'grama mato tufo',
    pecas: {
      'capim-em-estrela': { nome: 'Capim em estrela', casas: 0.7, altura: 0, sombra: 'nenhuma' },
      'capim-em-estrela-limao': { nome: 'Capim em estrela limão', casas: 0.7, altura: 0, sombra: 'nenhuma' },
      'capim-em-estrela-nevado': { nome: 'Capim em estrela com geada', casas: 0.7, altura: 0, sombra: 'nenhuma' },
    },
  },
  {
    nome: 'Leque de capim',
    grupo: 'capim',
    busca: 'grama mato tufo risco',
    pecas: {
      'leque-de-capim': { nome: 'Leque de capim', casas: 0.7, altura: 0, sombra: 'nenhuma' },
      'leque-de-capim-apagado': { nome: 'Riscos de capim', casas: 0.7, altura: 0, sombra: 'nenhuma' },
      'leque-de-capim-fileira': { nome: 'Fileira de capim', casas: 1.6, altura: 0, sombra: 'nenhuma', ladoCerto: true },
    },
  },
  {
    nome: 'Touceira',
    grupo: 'capim',
    busca: 'grama mato alto moita',
    pecas: {
      'touceira-de-capim': { nome: 'Touceira de capim', casas: 1, altura: 0.4, sombra: 'deitada' },
      'touceira-de-capim-espinhenta': { nome: 'Touceira espinhenta', casas: 1, altura: 0.4, sombra: 'deitada' },
      'touceira-de-capim-tripla': { nome: 'Touceira tripla', casas: 1.8, altura: 0.4, sombra: 'deitada' },
      'touceira-de-capim-palha': { nome: 'Touceira de ponta palha', casas: 1, altura: 0.4, sombra: 'deitada' },
      'touceira-de-capim-ferrugem': { nome: 'Touceira de ponta ferrugem', casas: 1, altura: 0.4, sombra: 'deitada' },
    },
  },
  {
    nome: 'Capim seco',
    grupo: 'capim',
    busca: 'grama palha seca queimada deserto savana',
    pecas: {
      'capim-seco': { nome: 'Capim seco', casas: 0.6, altura: 0, sombra: 'nenhuma' },
      'capim-seco-leque': { nome: 'Leque de capim seco', casas: 0.6, altura: 0, sombra: 'nenhuma' },
      'capim-seco-dobrado': { nome: 'Capim seco dobrado', casas: 0.6, altura: 0, sombra: 'nenhuma' },
      'capim-seco-queimado': { nome: 'Fiapos de capim queimado', casas: 0.6, altura: 0, sombra: 'nenhuma' },
    },
  },
  {
    nome: 'Franja de grama',
    grupo: 'capim',
    busca: 'borda beira barranco emenda',
    pecas: {
      'franja-de-grama': { nome: 'Franja de grama', casas: 1.2, altura: 0, sombra: 'nenhuma', traco: FITA },
      'franja-de-grama-comprida': { nome: 'Franja comprida', casas: 1.2, altura: 0, sombra: 'nenhuma', traco: FITA },
      'franja-de-grama-tufo': { nome: 'Franja com tufo', casas: 1.2, altura: 0, sombra: 'nenhuma', traco: FITA },
      'franja-de-grama-rala': { nome: 'Franja rala', casas: 1.2, altura: 0, sombra: 'nenhuma', traco: FITA },
      'franja-de-grama-raiz': { nome: 'Franja com raízes', casas: 1.2, altura: 0, sombra: 'nenhuma', traco: FITA },
      'franja-de-grama-seca': { nome: 'Franja de grama seca', casas: 1.2, altura: 0, sombra: 'nenhuma', traco: FITA },
    },
  },
  {
    nome: 'Capim da margem',
    grupo: 'capim',
    busca: 'rio lago brejo pantano agua beira',
    pecas: {
      'capim-da-margem': { nome: 'Capim da margem', casas: 1.1, altura: 0, sombra: 'nenhuma', ladoCerto: true },
      'capim-da-margem-no-raso': { nome: 'Capim no raso', casas: 1.1, altura: 0, sombra: 'nenhuma', ladoCerto: true },
      'capim-da-margem-afundado': { nome: 'Capim meio afundado', casas: 1.1, altura: 0, sombra: 'nenhuma', ladoCerto: true },
      'capim-da-margem-junco': { nome: 'Junco avulso', casas: 1.1, altura: 0, sombra: 'nenhuma', ladoCerto: true },
      'capim-da-margem-seco': { nome: 'Capim da margem seco', casas: 1.1, altura: 0, sombra: 'nenhuma', ladoCerto: true },
    },
  },
  {
    nome: 'Ilha de mato',
    grupo: 'capim',
    busca: 'moita folhagem chao mancha',
    pecas: {
      'ilha-de-mato': { nome: 'Mato rasteiro', casas: 1.6, altura: 0, sombra: 'nenhuma' },
      'ilha-de-mato-comprida': { nome: 'Mato rasteiro comprido', casas: 1.6, altura: 0, sombra: 'nenhuma', ladoCerto: true },
      'ilha-de-mato-grande': { nome: 'Mato rasteiro grande', casas: 3, altura: 0, sombra: 'nenhuma' },
      'ilha-de-mato-respingos': { nome: 'Respingos de mato', casas: 1.2, altura: 0, sombra: 'nenhuma' },
      'ilha-de-mato-petroleo': { nome: 'Mato rasteiro na sombra', casas: 1.6, altura: 0, sombra: 'nenhuma' },
      'ilha-de-mato-palha': { nome: 'Mato rasteiro seco', casas: 1.6, altura: 0, sombra: 'nenhuma' },
    },
  },
  {
    nome: 'Folhagem na sombra',
    grupo: 'capim',
    busca: 'mata fechada chao da mata',
    pecas: {
      'folhagem-na-sombra': { nome: 'Folhagem escura', casas: 2.5, altura: 0, sombra: 'nenhuma' },
      'folhagem-na-sombra-miuda': { nome: 'Folhagem escura miúda', casas: 1.2, altura: 0, sombra: 'nenhuma' },
      'folhagem-na-sombra-comprida': { nome: 'Folhagem escura do vão', casas: 2.5, altura: 0, sombra: 'nenhuma', ladoCerto: true },
      'folhagem-na-sombra-franja': { nome: 'Franja de folhagem escura', casas: 3, altura: 0, sombra: 'nenhuma', ladoCerto: true },
      'folhagem-na-sombra-rala': { nome: 'Folhagem rala', casas: 2, altura: 0, sombra: 'nenhuma' },
    },
  },
  {
    nome: 'Folha avulsa',
    grupo: 'folhas',
    busca: 'folha caida solta outono',
    pecas: {
      'folha-avulsa': { nome: 'Folhas avulsas', casas: 0.8, altura: 0, sombra: 'nenhuma' },
    },
  },
  {
    nome: 'Folhas miúdas',
    grupo: 'folhas',
    busca: 'folha caida chao da mata outono',
    pecas: {
      'folhico-miudo': { nome: 'Folhas caídas miúdas', casas: 2.4, altura: 0, sombra: 'nenhuma' },
      'folhico-miudo-apagado': { nome: 'Folhas caídas miúdas na sombra', casas: 2.4, altura: 0, sombra: 'nenhuma' },
    },
  },
  {
    nome: 'Anel de folhas',
    grupo: 'folhas',
    busca: 'folha caida arvore outono',
    pecas: {
      'anel-de-folhas': { nome: 'Folhas em volta da copa', casas: 2.4, altura: 0, sombra: 'nenhuma', ladoCerto: true },
      'anel-de-folhas-verde': { nome: 'Folhas verdes em volta da copa', casas: 2.4, altura: 0, sombra: 'nenhuma', ladoCerto: true },
      'anel-de-folhas-vinho': { nome: 'Folhas cor de vinho em volta da copa', casas: 2.4, altura: 0, sombra: 'nenhuma', ladoCerto: true },
      'anel-de-folhas-frio': { nome: 'Folhas azuladas em volta da copa', casas: 2.4, altura: 0, sombra: 'nenhuma', ladoCerto: true },
      'anel-de-folhas-cacho': { nome: 'Cacho de folhas caídas', casas: 0.9, altura: 0, sombra: 'nenhuma' },
    },
  },
  {
    nome: 'Trevinho',
    grupo: 'folhas',
    busca: 'trevo folhinha plantinha',
    pecas: {
      'trevinho': { nome: 'Trevinho', casas: 0.6, altura: 0, sombra: 'nenhuma' },
      'trevinho-sozinho': { nome: 'Trevinho de um pé só', casas: 0.6, altura: 0, sombra: 'nenhuma' },
      'trevinho-amarelado': { nome: 'Trevinho amarelado', casas: 0.6, altura: 0, sombra: 'nenhuma' },
      'trevinho-petroleo': { nome: 'Trevinho na sombra', casas: 0.6, altura: 0, sombra: 'nenhuma' },
      'trevinho-folha-redonda': { nome: 'Folha redonda', casas: 0.6, altura: 0, sombra: 'nenhuma' },
      'trevinho-folha-franzida': { nome: 'Folha franzida', casas: 0.6, altura: 0, sombra: 'nenhuma' },
    },
  },
  {
    nome: 'Florzinhas',
    grupo: 'folhas',
    busca: 'flor flores jardim campo canteiro primavera',
    pecas: {
      'florzinhas-soltas': { nome: 'Florzinhas brancas', casas: 1.3, altura: 0, sombra: 'nenhuma' },
      'florzinhas-soltas-amarela': { nome: 'Florzinhas amarelas', casas: 1.3, altura: 0, sombra: 'nenhuma' },
      'florzinhas-soltas-lilas': { nome: 'Florzinhas lilases', casas: 1.3, altura: 0, sombra: 'nenhuma' },
      'florzinhas-soltas-rosa': { nome: 'Florzinhas cor-de-rosa', casas: 1.3, altura: 0, sombra: 'nenhuma' },
      'florzinhas-soltas-misturada': { nome: 'Florzinhas misturadas', casas: 1.3, altura: 0, sombra: 'nenhuma' },
      'florzinhas-soltas-seca': { nome: 'Florzinhas secas', casas: 1.3, altura: 0, sombra: 'nenhuma' },
      'florzinhas-soltas-tapete': { nome: 'Tapete de florzinhas lilases', casas: 1.5, altura: 0, sombra: 'nenhuma' },
      'florzinhas-soltas-tapete-rosa': { nome: 'Tapete de florzinhas cor-de-rosa', casas: 1.5, altura: 0, sombra: 'nenhuma' },
    },
  },
  {
    nome: 'Nuvem de folhinhas',
    grupo: 'folhas',
    busca: 'plantinha rasteira',
    pecas: {
      'nuvem-de-folhinhas': { nome: 'Nuvem de folhinhas', casas: 1.5, altura: 0, sombra: 'nenhuma' },
      'nuvem-de-folhinhas-redonda': { nome: 'Folhinhas em roda', casas: 1.5, altura: 0, sombra: 'nenhuma' },
      'nuvem-de-folhinhas-rala': { nome: 'Folhinhas ralas', casas: 1.5, altura: 0, sombra: 'nenhuma' },
      'nuvem-de-folhinhas-meia-lua': { nome: 'Folhinhas em meia-lua', casas: 1.5, altura: 0, sombra: 'nenhuma', ladoCerto: true },
      'nuvem-de-folhinhas-faixa': { nome: 'Faixa de folhinhas', casas: 2, altura: 0, sombra: 'nenhuma', traco: FITA },
    },
  },
  {
    nome: 'Hera no muro',
    grupo: 'trepadeiras',
    busca: 'trepadeira parede ruina folha',
    pecas: {
      'hera-em-cacho': { nome: 'Hera sobre o muro', casas: 1.8, altura: 0, sombra: 'nenhuma', ladoCerto: true },
      'hera-em-cacho-tufo': { nome: 'Tufo de hera', casas: 1.2, altura: 0, sombra: 'nenhuma', ladoCerto: true },
      'hera-em-cacho-pontas': { nome: 'Hera de pontas soltas', casas: 1.8, altura: 0, sombra: 'nenhuma', ladoCerto: true },
      'hera-em-cacho-no-piso': { nome: 'Hera que invade o piso', casas: 2.6, altura: 0, sombra: 'nenhuma', ladoCerto: true },
      'hera-em-cacho-petroleo': { nome: 'Hera azulada sobre o muro', casas: 1.8, altura: 0, sombra: 'nenhuma', ladoCerto: true },
      'hera-em-cacho-seca': { nome: 'Hera seca sobre o muro', casas: 1.8, altura: 0, sombra: 'nenhuma', ladoCerto: true },
      'hera-em-cacho-faixa': { nome: 'Faixa de hera no muro', casas: 2, altura: 0, sombra: 'nenhuma', traco: FITA },
    },
  },
  {
    nome: 'Cordão de hera',
    grupo: 'trepadeiras',
    busca: 'trepadeira cipo muro parede ruina folha',
    pecas: {
      'hera-em-cordao': { nome: 'Cordão de hera', casas: 1.2, altura: 0, sombra: 'nenhuma', traco: FITA },
      'hera-em-cordao-tres-pontas': { nome: 'Cordão de hera de três pontas', casas: 1.2, altura: 0, sombra: 'nenhuma', traco: FITA },
      'hera-em-cordao-cheio': { nome: 'Cordão de hera cheio no meio', casas: 2, altura: 0, sombra: 'nenhuma', traco: FITA_LARGA },
      'hera-em-cordao-falhado': { nome: 'Cordão de hera falhado', casas: 1.2, altura: 0, sombra: 'nenhuma', traco: FITA },
      'hera-em-cordao-ramo': { nome: 'Cordão de hera com ramo', casas: 2, altura: 0, sombra: 'nenhuma', traco: FITA_LARGA },
      'hera-em-cordao-seca': { nome: 'Cordão de hera seca', casas: 1.2, altura: 0, sombra: 'nenhuma', traco: FITA },
    },
  },
  {
    nome: 'Musgo',
    grupo: 'trepadeiras',
    andar: 'mancha',
    busca: 'limo umido verde',
    pecas: {
      'tapete-de-musgo': { nome: 'Tapete de musgo', casas: 2, altura: 0, sombra: 'nenhuma' },
      'tapete-de-musgo-fita': { nome: 'Fita de musgo', casas: 3, altura: 0, sombra: 'nenhuma' },
      'tapete-de-musgo-almofada': { nome: 'Almofada de musgo', casas: 1.5, altura: 0, sombra: 'nenhuma' },
      'tapete-de-musgo-ralo': { nome: 'Musgo ralo', casas: 2, altura: 0, sombra: 'nenhuma' },
      'tapete-de-musgo-escuro': { nome: 'Musgo escuro', casas: 2, altura: 0, sombra: 'nenhuma' },
      'tapete-de-musgo-seco': { nome: 'Musgo seco', casas: 2, altura: 0, sombra: 'nenhuma' },
    },
  },
  {
    nome: 'Raiz comprida',
    grupo: 'trepadeiras',
    busca: 'arvore cipo',
    pecas: {
      'raiz-comprida': { nome: 'Raiz comprida', casas: 3, altura: 0, sombra: 'nenhuma' },
      'raiz-comprida-fina': { nome: 'Raiz comprida fina', casas: 3, altura: 0, sombra: 'nenhuma' },
      'raiz-comprida-musgo': { nome: 'Raiz comprida com musgo', casas: 3, altura: 0, sombra: 'nenhuma' },
      'raiz-comprida-espinhenta': { nome: 'Raiz comprida espinhenta', casas: 3, altura: 0, sombra: 'nenhuma' },
    },
  },
  {
    nome: 'Pedra média',
    grupo: 'pedras',
    busca: 'rocha pedregulho',
    pecas: {
      'pedra-media': { nome: 'Pedra solta média', casas: 1.1, altura: 0.4, sombra: 'deitada' },
      'pedra-media-areia': { nome: 'Pedra solta de arenito', casas: 1.1, altura: 0.4, sombra: 'deitada' },
      'pedra-media-ardosia': { nome: 'Pedra solta de ardósia', casas: 1.1, altura: 0.4, sombra: 'deitada' },
      'pedra-media-terra': { nome: 'Pedra solta de terra', casas: 1.1, altura: 0.4, sombra: 'deitada' },
    },
  },
  {
    nome: 'Pedra grande',
    grupo: 'pedras',
    busca: 'rocha pedregulho',
    pecas: {
      'pedra-grande': { nome: 'Pedra grande', casas: 3, altura: 1.2, sombra: 'deitada' },
      'pedra-grande-ardosia': { nome: 'Pedra grande de ardósia', casas: 3, altura: 1.2, sombra: 'deitada' },
      'pedra-grande-terra': { nome: 'Pedra grande de terra', casas: 3, altura: 1.2, sombra: 'deitada' },
      'pedra-grande-areia': { nome: 'Pedra grande de arenito', casas: 3, altura: 1.2, sombra: 'deitada' },
      'pedra-grande-gasta': { nome: 'Pedra grande com musgo', casas: 3, altura: 1.2, sombra: 'deitada' },
    },
  },
  {
    nome: 'Pedrinha',
    grupo: 'pedras',
    busca: 'seixo cascalho',
    pecas: {
      'pedra-miuda': { nome: 'Pedrinha solta', casas: 0.6, altura: 0, sombra: 'nenhuma' },
      'pedra-miuda-ardosia': { nome: 'Pedrinha de ardósia', casas: 0.6, altura: 0, sombra: 'nenhuma' },
      'pedra-miuda-terra': { nome: 'Pedrinha de terra', casas: 0.6, altura: 0, sombra: 'nenhuma' },
      'pedra-miuda-areia': { nome: 'Pedrinha de arenito', casas: 0.6, altura: 0, sombra: 'nenhuma' },
      'pedra-miuda-capim': { nome: 'Pedrinha com capim', casas: 0.6, altura: 0, sombra: 'nenhuma' },
    },
  },
  {
    nome: 'Pedrisco',
    grupo: 'pedras',
    busca: 'cascalho pedrinha brita torrao',
    pecas: {
      'pedrisco-ralo': { nome: 'Pedrisco espalhado', casas: 1.3, altura: 0, sombra: 'nenhuma' },
      'pedrisco-ralo-terra': { nome: 'Torrões espalhados', casas: 1.3, altura: 0, sombra: 'nenhuma' },
      'pedrisco-ralo-areia': { nome: 'Pedrisco de areia', casas: 1.3, altura: 0, sombra: 'nenhuma' },
    },
  },
  {
    nome: 'Rochedo',
    grupo: 'pedras',
    busca: 'pedra grande montanha',
    pecas: {
      'rochedo-facetado': { nome: 'Rochedo facetado', casas: 3.2, altura: 1.5, sombra: 'deitada' },
      'rochedo-facetado-ardosia': { nome: 'Rochedo de ardósia', casas: 3.2, altura: 1.5, sombra: 'deitada' },
      'rochedo-facetado-terra': { nome: 'Rochedo de terra', casas: 3.2, altura: 1.5, sombra: 'deitada' },
      'rochedo-facetado-areia': { nome: 'Rochedo de arenito', casas: 3.2, altura: 1.5, sombra: 'deitada' },
      'rochedo-facetado-capim': { nome: 'Rochedo com capim seco', casas: 3.2, altura: 1.5, sombra: 'deitada' },
    },
  },
  {
    nome: 'Platô de rocha',
    grupo: 'pedras',
    andar: 'plato',
    busca: 'pedra penhasco morro plataforma',
    pecas: {
      'plato-de-rocha': { nome: 'Platô de rocha', casas: 6, altura: 1.5, sombra: 'deitada' },
      'plato-de-rocha-ardosia': { nome: 'Platô de ardósia', casas: 6, altura: 1.5, sombra: 'deitada' },
      'plato-de-rocha-terra': { nome: 'Platô de terra', casas: 6, altura: 1.5, sombra: 'deitada' },
      'plato-de-rocha-areia': { nome: 'Platô de arenito', casas: 6, altura: 1.5, sombra: 'deitada' },
      'plato-de-rocha-nevado': { nome: 'Platô com neve', casas: 6, altura: 1.5, sombra: 'deitada' },
    },
  },
  {
    nome: 'Rocha rente',
    grupo: 'pedras',
    andar: 'mancha',
    busca: 'pedra laje chao',
    pecas: {
      'rocha-rente': { nome: 'Rocha rente ao chão', casas: 2.2, altura: 0, sombra: 'nenhuma' },
      'rocha-rente-na-areia': { nome: 'Rocha rente na areia', casas: 2.2, altura: 0, sombra: 'nenhuma' },
    },
  },
  {
    nome: 'Pedras na parede',
    grupo: 'pedras',
    busca: 'rocha muro caverna',
    pecas: {
      'pedras-no-pe-da-parede': { nome: 'Pedras encostadas na parede', casas: 1.6, altura: 0.3, sombra: 'deitada', ladoCerto: true },
      'pedras-no-pe-da-parede-ardosia': { nome: 'Pedras de ardósia na parede', casas: 1.6, altura: 0.3, sombra: 'deitada', ladoCerto: true },
      'pedras-no-pe-da-parede-terra': { nome: 'Pedras de terra na parede', casas: 1.6, altura: 0.3, sombra: 'deitada', ladoCerto: true },
      'pedras-no-pe-da-parede-nevado': { nome: 'Pedras nevadas na parede', casas: 1.6, altura: 0.3, sombra: 'deitada', ladoCerto: true },
    },
  },
  {
    nome: 'Pedra na água',
    grupo: 'pedras',
    busca: 'rocha rio lago beira agua',
    pecas: {
      'pedra-de-margem': { nome: 'Pedra de margem', casas: 1.2, altura: 0.4, sombra: 'deitada', ladoCerto: true },
      'pedra-de-margem-ardosia': { nome: 'Pedra de margem de ardósia', casas: 1.2, altura: 0.4, sombra: 'deitada', ladoCerto: true },
      'pedra-de-margem-terra': { nome: 'Pedra de margem de terra', casas: 1.2, altura: 0.4, sombra: 'deitada', ladoCerto: true },
    },
  },
  {
    nome: 'Pedra no fundo',
    grupo: 'pedras',
    andar: 'mancha',
    busca: 'rocha rio lago fundo',
    pecas: {
      'pedra-submersa': { nome: 'Pedra debaixo da água', casas: 1.2, altura: 0, sombra: 'nenhuma', ladoCerto: true },
    },
  },
  {
    nome: 'Entulho miúdo',
    grupo: 'chao',
    busca: 'escombro caco detrito ruina',
    pecas: {
      'entulho-miudo': { nome: 'Entulho miúdo', casas: 1.4, altura: 0, sombra: 'nenhuma', ladoCerto: true },
      'entulho-miudo-ardosia': { nome: 'Entulho miúdo de ardósia', casas: 1.4, altura: 0, sombra: 'nenhuma', ladoCerto: true },
      'entulho-miudo-marrom': { nome: 'Entulho miúdo pardo', casas: 1.4, altura: 0, sombra: 'nenhuma', ladoCerto: true },
    },
  },
  {
    nome: 'Tijolos caídos',
    grupo: 'chao',
    busca: 'entulho escombro ruina parede quebrada',
    pecas: {
      'tijolos-caidos': { nome: 'Tijolos e blocos caídos', casas: 1.1, altura: 0.2, sombra: 'deitada' },
      'tijolos-caidos-areia': { nome: 'Blocos de arenito caídos', casas: 1.1, altura: 0.2, sombra: 'deitada' },
      'tijolos-caidos-barro': { nome: 'Tijolos de barro caídos', casas: 1.1, altura: 0.2, sombra: 'deitada' },
    },
  },
  {
    nome: 'Lajes soltas',
    grupo: 'chao',
    busca: 'entulho ruina piso quebrado',
    pecas: {
      'lajes-soltas': { nome: 'Lajes soltas do piso', casas: 1.45, altura: 0, sombra: 'nenhuma' },
      'lajes-soltas-areia': { nome: 'Lajes soltas de arenito', casas: 1.45, altura: 0, sombra: 'nenhuma' },
    },
  },
  {
    nome: 'Rombo no piso',
    grupo: 'chao',
    andar: 'mancha',
    busca: 'buraco quebrado piso madeira ruina',
    pecas: {
      'rombo-no-piso': { nome: 'Rombo no piso', casas: 1.9, altura: 0, sombra: 'nenhuma' },
      'rombo-no-piso-assoalho': { nome: 'Rombo no assoalho', casas: 1.9, altura: 0, sombra: 'nenhuma' },
    },
  },
  {
    nome: 'Tábuas soltas',
    grupo: 'chao',
    busca: 'tabua madeira prancha quebrada entulho ruina destroco naufragio boiando agua',
    pecas: {
      'tabuas-soltas': { nome: 'Tábuas soltas', casas: 1.8, altura: 0, sombra: 'nenhuma' },
      'tabuas-soltas-uma': { nome: 'Tábua solta', casas: 1.8, altura: 0, sombra: 'nenhuma' },
      'tabuas-soltas-em-v': { nome: 'Duas tábuas em V', casas: 1.8, altura: 0, sombra: 'nenhuma' },
      'tabuas-soltas-em-cruz': { nome: 'Duas tábuas em cruz', casas: 1.8, altura: 0, sombra: 'nenhuma' },
      'tabuas-soltas-em-leque': { nome: 'Três tábuas em leque', casas: 1.8, altura: 0, sombra: 'nenhuma' },
      'tabuas-soltas-grupo': { nome: 'Monte de tábuas', casas: 2.2, altura: 0, sombra: 'nenhuma' },
      'tabuas-soltas-velhas': { nome: 'Tábuas velhas', casas: 1.8, altura: 0, sombra: 'nenhuma' },
      'tabuas-soltas-boiando': { nome: 'Tábuas boiando', casas: 1.8, altura: 0, sombra: 'nenhuma' },
    },
  },
  {
    nome: 'Lascas de madeira',
    grupo: 'chao',
    busca: 'farpa lasca madeira quebrada porta arrombada prego serragem',
    pecas: {
      'lascas-de-madeira': { nome: 'Lascas de madeira', casas: 1, altura: 0, sombra: 'nenhuma' },
      'lascas-de-madeira-farelo': { nome: 'Farpas miúdas', casas: 1, altura: 0, sombra: 'nenhuma' },
      'lascas-de-madeira-rastro': { nome: 'Rastro de lascas', casas: 1, altura: 0, sombra: 'nenhuma' },
      'lascas-de-madeira-de-um-lado': { nome: 'Lascas encostadas', casas: 1, altura: 0, sombra: 'nenhuma' },
      'lascas-de-madeira-com-pregos': { nome: 'Lascas com pregos', casas: 1, altura: 0, sombra: 'nenhuma' },
    },
  },
  {
    nome: 'Ossos soltos',
    grupo: 'achados',
    busca: 'esqueleto osso morto resto costela cranio rastro trilha cemiterio toca caverna masmorra bicho',
    pecas: {
      'osso-avulso': { nome: 'Osso solto', casas: 0.65, altura: 0, sombra: 'nenhuma' },
      'osso-avulso-em-x': { nome: 'Dois ossos cruzados', casas: 0.7, altura: 0, sombra: 'nenhuma' },
      'osso-avulso-trio': { nome: 'Três ossos soltos', casas: 0.8, altura: 0, sombra: 'nenhuma' },
      'osso-avulso-punhado': { nome: 'Punhado de ossos', casas: 0.8, altura: 0, sombra: 'nenhuma' },
      'osso-avulso-costela': { nome: 'Costela solta', casas: 0.65, altura: 0, sombra: 'nenhuma' },
      'osso-avulso-enterrado': { nome: 'Osso meio enterrado', casas: 0.9, altura: 0, sombra: 'nenhuma' },
    },
  },
  {
    nome: 'Caveiras',
    grupo: 'achados',
    busca: 'cranio esqueleto osso morto cemiterio necromante ritual masmorra pirata',
    pecas: {
      'caveira-solta': { nome: 'Caveira de cocuruto', casas: 0.5, altura: 0.1, sombra: 'deitada' },
      'caveira-solta-de-lado': { nome: 'Caveira de lado', casas: 0.5, altura: 0.1, sombra: 'deitada' },
      'caveira-solta-tombada': { nome: 'Caveira tombada', casas: 0.5, altura: 0.1, sombra: 'deitada' },
      'caveira-solta-duas': { nome: 'Duas caveiras', casas: 0.75, altura: 0.1, sombra: 'deitada' },
    },
  },
  {
    nome: 'Moedas soltas',
    grupo: 'achados',
    busca: 'dinheiro ouro prata tesouro rastro trilha mercado ladrao saque masmorra',
    pecas: {
      'moedas-soltas': { nome: 'Moedas soltas', casas: 1.3, altura: 0, sombra: 'nenhuma' },
      'moedas-soltas-punhado': { nome: 'Punhado de moedas', casas: 0.8, altura: 0, sombra: 'nenhuma' },
      'moedas-soltas-rastro': { nome: 'Rastro de moedas', casas: 1.3, altura: 0, sombra: 'nenhuma' },
      'moedas-soltas-gemas': { nome: 'Moedas e pedras preciosas', casas: 1, altura: 0, sombra: 'nenhuma' },
    },
  },
  {
    nome: 'Papéis soltos',
    grupo: 'achados',
    busca: 'papel folha carta documento bilhete pagina nota escritorio biblioteca arquivo escola lixo amassado molhado',
    pecas: {
      'papeis-soltos': { nome: 'Papéis soltos', casas: 1, altura: 0, sombra: 'nenhuma' },
      'papeis-soltos-uma': { nome: 'Folha solta', casas: 0.45, altura: 0, sombra: 'nenhuma' },
      'papeis-soltos-em-cruz': { nome: 'Duas folhas em cruz', casas: 0.6, altura: 0, sombra: 'nenhuma' },
      'papeis-soltos-leque': { nome: 'Leque de papéis', casas: 0.75, altura: 0, sombra: 'nenhuma' },
      'papeis-soltos-tapete': { nome: 'Tapete de papéis', casas: 1.3, altura: 0, sombra: 'nenhuma' },
      'papeis-soltos-amassada': { nome: 'Papel amassado', casas: 0.65, altura: 0, sombra: 'nenhuma' },
      'papeis-soltos-molhada': { nome: 'Papéis molhados', casas: 0.75, altura: 0, sombra: 'nenhuma' },
    },
  },
  {
    nome: 'Livros caídos',
    grupo: 'achados',
    busca: 'livro tomo grimorio pagina estante biblioteca escritorio estudo leitura',
    pecas: {
      'livro-caido': { nome: 'Livros caídos', casas: 0.9, altura: 0.05, sombra: 'deitada' },
      'livro-caido-um': { nome: 'Livro caído', casas: 0.45, altura: 0.05, sombra: 'deitada' },
      'livro-caido-em-angulo': { nome: 'Dois livros caídos', casas: 0.7, altura: 0.05, sombra: 'deitada' },
      'livro-caido-trio': { nome: 'Três livros ao pé da estante', casas: 1, altura: 0.05, sombra: 'deitada' },
      'livro-caido-aberto': { nome: 'Livro caído aberto', casas: 0.6, altura: 0.05, sombra: 'deitada' },
      'livro-caido-de-brucos': { nome: 'Livro caído de bruços', casas: 0.6, altura: 0.05, sombra: 'deitada' },
    },
  },
  {
    nome: 'Mancha úmida',
    grupo: 'chao',
    andar: 'mancha',
    busca: 'molhado infiltracao sujeira caverna porao',
    pecas: {
      'mancha-de-umidade': { nome: 'Mancha de umidade', casas: 1.9, altura: 0, sombra: 'nenhuma' },
      'mancha-de-umidade-escura': { nome: 'Mancha de umidade escura', casas: 1.9, altura: 0, sombra: 'nenhuma' },
      'mancha-de-umidade-molhado': { nome: 'Chão molhado com limo', casas: 1.9, altura: 0, sombra: 'nenhuma' },
      'mancha-de-umidade-mofo': { nome: 'Mancha de mofo', casas: 1.9, altura: 0, sombra: 'nenhuma' },
    },
  },
  {
    nome: 'Falha de terra',
    grupo: 'chao',
    andar: 'mancha',
    busca: 'buraco chao pelado grama',
    pecas: {
      'falha-de-terra': { nome: 'Falha de terra na grama', casas: 2, altura: 0, sombra: 'nenhuma' },
      'falha-de-terra-escura': { nome: 'Terra de folha podre', casas: 2, altura: 0, sombra: 'nenhuma' },
    },
  },
  {
    nome: 'Sujeira de canto',
    grupo: 'chao',
    andar: 'mancha',
    busca: 'poeira parede',
    pecas: {
      'sujeira-de-canto': { nome: 'Sujeira de canto', casas: 1.4, altura: 0, sombra: 'nenhuma', ladoCerto: true },
      'sujeira-de-canto-barro': { nome: 'Barro de canto', casas: 1.4, altura: 0, sombra: 'nenhuma', ladoCerto: true },
    },
  },
  {
    nome: 'Teia de canto',
    grupo: 'chao',
    busca: 'aranha poeira abandonado porao',
    pecas: {
      'teia-de-canto': { nome: 'Teia de canto', casas: 1.2, altura: 0, sombra: 'nenhuma', ladoCerto: true },
      'teia-de-canto-gasta': { nome: 'Teia de canto rasgada', casas: 1.2, altura: 0, sombra: 'nenhuma', ladoCerto: true },
      'teia-de-canto-miuda': { nome: 'Teia miúda', casas: 0.6, altura: 0, sombra: 'nenhuma', ladoCerto: true },
    },
  },
]
