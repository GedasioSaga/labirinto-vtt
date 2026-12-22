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
  readonly grupo: GrupoVistoDeCima
  /**
   * A vez dela no desenho e no clique, quando a altura não basta para dizer: `mancha` é do próprio chão, e a folha cai em
   * cima; `plato` tem altura, mas os outros ficam em cima dele; `copa` cobre todos. Ver `regras/carimbosDeCima.ts`.
   */
  readonly andar?: 'mancha' | 'plato' | 'copa'
  readonly busca: string
  readonly pecas: Readonly<Record<string, PecaVistaDeCima>>
}

export type GrupoVistoDeCima = 'copas' | 'moitas' | 'capim' | 'folhas' | 'trepadeiras' | 'pedras' | 'chao'

/** Os grupos do painel, na ordem em que aparecem. */
export const GRUPOS_VISTOS_DE_CIMA: ReadonlyArray<{ readonly id: GrupoVistoDeCima; readonly nome: string }> = [
  { id: 'copas', nome: 'Copas de árvore' },
  { id: 'moitas', nome: 'Moitas e plantas' },
  { id: 'capim', nome: 'Capim e mato' },
  { id: 'folhas', nome: 'Folhas e flores' },
  { id: 'trepadeiras', nome: 'Hera, musgo e raiz' },
  { id: 'pedras', nome: 'Pedras e rochas' },
  { id: 'chao', nome: 'Chão gasto e entulho' },
]

/** A peça que vira linha no Traço: uma emenda na outra e segue o rumo da mão. */
const FITA: TracoDoCarimbo = { espaco: 0.8, emenda: true, rumo: true, preferido: true }
/** A mesma emenda, na peça que também se põe sozinha: escolhê-la não liga o Traço. */
const FITA_LARGA: TracoDoCarimbo = { espaco: 0.8, emenda: true, rumo: true, preferido: false }

export const FAMILIAS_VISTAS_DE_CIMA: readonly FamiliaVistaDeCima[] = [
  {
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
    grupo: 'capim',
    busca: 'grama mato tufo',
    pecas: {
      'capim-em-estrela': { nome: 'Capim em estrela', casas: 0.7, altura: 0, sombra: 'nenhuma' },
      'capim-em-estrela-limao': { nome: 'Capim em estrela limão', casas: 0.7, altura: 0, sombra: 'nenhuma' },
      'capim-em-estrela-nevado': { nome: 'Capim em estrela com geada', casas: 0.7, altura: 0, sombra: 'nenhuma' },
    },
  },
  {
    grupo: 'capim',
    busca: 'grama mato tufo risco',
    pecas: {
      'leque-de-capim': { nome: 'Leque de capim', casas: 0.7, altura: 0, sombra: 'nenhuma' },
      'leque-de-capim-apagado': { nome: 'Riscos de capim', casas: 0.7, altura: 0, sombra: 'nenhuma' },
      'leque-de-capim-fileira': { nome: 'Fileira de capim', casas: 1.6, altura: 0, sombra: 'nenhuma', ladoCerto: true },
    },
  },
  {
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
    grupo: 'folhas',
    busca: 'folha caida solta outono',
    pecas: {
      'folha-avulsa': { nome: 'Folhas avulsas', casas: 0.8, altura: 0, sombra: 'nenhuma' },
    },
  },
  {
    grupo: 'folhas',
    busca: 'folha caida chao da mata outono',
    pecas: {
      'folhico-miudo': { nome: 'Folhas caídas miúdas', casas: 2.4, altura: 0, sombra: 'nenhuma' },
      'folhico-miudo-apagado': { nome: 'Folhas caídas miúdas na sombra', casas: 2.4, altura: 0, sombra: 'nenhuma' },
    },
  },
  {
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
    grupo: 'pedras',
    busca: 'cascalho pedrinha brita torrao',
    pecas: {
      'pedrisco-ralo': { nome: 'Pedrisco espalhado', casas: 1.3, altura: 0, sombra: 'nenhuma' },
      'pedrisco-ralo-terra': { nome: 'Torrões espalhados', casas: 1.3, altura: 0, sombra: 'nenhuma' },
      'pedrisco-ralo-areia': { nome: 'Pedrisco de areia', casas: 1.3, altura: 0, sombra: 'nenhuma' },
    },
  },
  {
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
    grupo: 'pedras',
    busca: 'rocha rio lago beira agua',
    pecas: {
      'pedra-de-margem': { nome: 'Pedra de margem', casas: 1.2, altura: 0.4, sombra: 'deitada', ladoCerto: true },
      'pedra-de-margem-ardosia': { nome: 'Pedra de margem de ardósia', casas: 1.2, altura: 0.4, sombra: 'deitada', ladoCerto: true },
      'pedra-de-margem-terra': { nome: 'Pedra de margem de terra', casas: 1.2, altura: 0.4, sombra: 'deitada', ladoCerto: true },
    },
  },
  {
    grupo: 'pedras',
    andar: 'mancha',
    busca: 'rocha rio lago fundo',
    pecas: {
      'pedra-submersa': { nome: 'Pedra debaixo da água', casas: 1.2, altura: 0, sombra: 'nenhuma', ladoCerto: true },
    },
  },
  {
    grupo: 'chao',
    busca: 'escombro caco detrito ruina',
    pecas: {
      'entulho-miudo': { nome: 'Entulho miúdo', casas: 1.4, altura: 0, sombra: 'nenhuma', ladoCerto: true },
      'entulho-miudo-ardosia': { nome: 'Entulho miúdo de ardósia', casas: 1.4, altura: 0, sombra: 'nenhuma', ladoCerto: true },
      'entulho-miudo-marrom': { nome: 'Entulho miúdo pardo', casas: 1.4, altura: 0, sombra: 'nenhuma', ladoCerto: true },
    },
  },
  {
    grupo: 'chao',
    busca: 'entulho escombro ruina parede quebrada',
    pecas: {
      'tijolos-caidos': { nome: 'Tijolos e blocos caídos', casas: 1.1, altura: 0.2, sombra: 'deitada' },
      'tijolos-caidos-areia': { nome: 'Blocos de arenito caídos', casas: 1.1, altura: 0.2, sombra: 'deitada' },
      'tijolos-caidos-barro': { nome: 'Tijolos de barro caídos', casas: 1.1, altura: 0.2, sombra: 'deitada' },
    },
  },
  {
    grupo: 'chao',
    busca: 'entulho ruina piso quebrado',
    pecas: {
      'lajes-soltas': { nome: 'Lajes soltas do piso', casas: 1.45, altura: 0, sombra: 'nenhuma' },
      'lajes-soltas-areia': { nome: 'Lajes soltas de arenito', casas: 1.45, altura: 0, sombra: 'nenhuma' },
    },
  },
  {
    grupo: 'chao',
    andar: 'mancha',
    busca: 'buraco quebrado piso madeira ruina',
    pecas: {
      'rombo-no-piso': { nome: 'Rombo no piso', casas: 1.9, altura: 0, sombra: 'nenhuma' },
      'rombo-no-piso-assoalho': { nome: 'Rombo no assoalho', casas: 1.9, altura: 0, sombra: 'nenhuma' },
    },
  },
  {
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
    grupo: 'chao',
    andar: 'mancha',
    busca: 'buraco chao pelado grama',
    pecas: {
      'falha-de-terra': { nome: 'Falha de terra na grama', casas: 2, altura: 0, sombra: 'nenhuma' },
      'falha-de-terra-escura': { nome: 'Terra de folha podre', casas: 2, altura: 0, sombra: 'nenhuma' },
    },
  },
  {
    grupo: 'chao',
    andar: 'mancha',
    busca: 'poeira parede',
    pecas: {
      'sujeira-de-canto': { nome: 'Sujeira de canto', casas: 1.4, altura: 0, sombra: 'nenhuma', ladoCerto: true },
      'sujeira-de-canto-barro': { nome: 'Barro de canto', casas: 1.4, altura: 0, sombra: 'nenhuma', ladoCerto: true },
    },
  },
  {
    grupo: 'chao',
    busca: 'aranha poeira abandonado porao',
    pecas: {
      'teia-de-canto': { nome: 'Teia de canto', casas: 1.2, altura: 0, sombra: 'nenhuma', ladoCerto: true },
      'teia-de-canto-gasta': { nome: 'Teia de canto rasgada', casas: 1.2, altura: 0, sombra: 'nenhuma', ladoCerto: true },
      'teia-de-canto-miuda': { nome: 'Teia miúda', casas: 0.6, altura: 0, sombra: 'nenhuma', ladoCerto: true },
    },
  },
]
