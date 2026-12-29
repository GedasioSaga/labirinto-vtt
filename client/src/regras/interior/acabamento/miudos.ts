import type { FormaDosPratos } from '../../../types/map'
import type { Epoca } from '../../../types/mapa/epoca'
import { epocaDoObjeto } from '../../../lib/mobilia/epocaDoObjeto'
import type { TipoMobilia } from '../../../lib/mobilia/tipos'

/*
 * AS MIUDEZAS (22/12/2026, item 15): o que vai em cima dos móveis e o que combina com cada sala. A lista diz o que uma
 * pessoa deixaria ali (o livro aberto na escrivaninha, a faca na mesa de preparo), na ordem do mais provável.
 */

/** Uma peça que serve para a miudeza: o id do catálogo e o tamanho em cima do móvel, em casas. */
export interface PecaDaMiudeza {
  readonly id: TipoMobilia
  readonly largura: number
  readonly altura: number
  /** Só nesta época, mesmo que o catálogo a deixe nas duas. */
  readonly epoca?: Epoca
  /** As versões que combinam (`mobiliaVersao`); a vazia é a de fábrica. */
  readonly versoes?: readonly string[]
  /** As formas do prato (`mobiliaForma`). */
  readonly formas?: readonly FormaDosPratos[]
  /** Até onde ela pode encolher para caber, do tamanho dela para baixo (0 a 1). Ausente = o tanto das outras. */
  readonly menorEscala?: number
  /** Ela vai até a beira do móvel, e não só do tampo livre: o micro-ondas é tão fundo quanto a bancada. */
  readonly noMovelInteiro?: true
}

const p = (id: TipoMobilia, largura: number, altura: number, resto: Omit<PecaDaMiudeza, 'id' | 'largura' | 'altura'> = {}): PecaDaMiudeza => ({ id, largura, altura, ...resto })

/** Cada miudeza com as peças que servem, da preferida à reserva. Peça nova: o desenho dela é medido em `tintaEmCima.test.ts`. */
export const MIUDEZAS = {
  prato: [p('pratos', 0.44, 0.44, { formas: ['cheio', 'cheio', 'vazio'] })],
  pratoVazio: [p('pratos', 0.42, 0.42, { formas: ['vazio'] })],
  pilhaDePratos: [p('pratos', 0.42, 0.42, { formas: ['pilha'] })],
  canecas: [p('canecasEJarro', 0.44, 0.44)],
  assado: [p('pratoDeCarne', 0.68, 0.51)],
  centro: [p('centroDeMesa', 0.9, 0.45)],
  vela: [p('velaNoPires', 0.36, 0.36)],
  microOndas: [p('microOndas', 0.55, 0.45, { menorEscala: 0.9, noMovelInteiro: true })],
  // A luz de trabalho: na época moderna a sala já tem lâmpada.
  luz: [p('lampiaoDeMesa', 0.35, 0.35, { epoca: 'medieval', versoes: ['', 'vela'] })],
  lampiao: [p('lampiaoDeMesa', 0.35, 0.35, { versoes: ['', 'navio', 'vela'] })],
  garrafas: [p('garrafas', 0.42, 0.37, { versoes: ['', 'deitada', 'caneca', 'monte'] })],
  pao: [p('cestaDePao', 0.45, 0.4, { versoes: ['', 'queijo', 'macas', 'uvas'] })],
  frutas: [p('cestaDePao', 0.45, 0.4, { versoes: ['macas', 'uvas'] })],
  papeis: [p('papeisETinteiro', 0.6, 0.4, { versoes: ['', 'lacre', 'espalhadas', 'pergaminho'] })],
  livros: [p('pilhaDeLivros', 0.48, 0.38, { versoes: ['', 'cinco', 'leque'] })],
  livroAberto: [p('livroAberto', 0.5, 0.4, { versoes: ['', 'oculos', 'mapa'] })],
  livroSagrado: [p('livroAberto', 0.5, 0.4, { versoes: ['', 'grimorio'] })],
  mapa: [p('mapaAberto', 0.7, 0.4, { versoes: ['', 'nautica', 'castelo', 'enrolado'] })],
  ferramentas: [p('ferramentasSoltas', 0.6, 0.4, { versoes: ['', 'carpinteiro'] })],
  ferramentasDeFerreiro: [p('ferramentasSoltas', 0.6, 0.4, { versoes: ['ferreiro', ''] })],
  facas: [p('ferramentasSoltas', 0.6, 0.4, { versoes: ['cozinha'] })],
  remedios: [p('frascosDeRemedio', 0.45, 0.35, { versoes: ['', 'enfermaria'] })],
  moedas: [p('moedasEmPilha', 0.4, 0.3, { versoes: ['', 'prata', 'saquinho'] })],
  jogo: [p('moedasEmPilha', 0.4, 0.3, { versoes: ['jogo'] })],
  cranio: [p('cranio', 0.34, 0.34)],
  globo: [p('globoTerrestre', 0.5, 0.5)],
  navio: [p('navioNaGarrafa', 0.74, 0.33)],
  bussola: [p('bussolaDeEsfera', 0.38, 0.38)],
  vaso: [p('vaso', 0.36, 0.36)],
  balde: [p('balde', 0.38, 0.38)],
  almofariz: [p('almofarizDeChao', 0.38, 0.38)],
  panelas: [p('panelasEBacias', 0.62, 0.5)],
  cesto: [p('cestoDeVime', 0.44, 0.44)],
  mala: [p('mala', 0.64, 0.4)],
  caixote: [p('caixa', 0.42, 0.42)],
  lingotes: [p('pilhaDeLingotes', 0.5, 0.35)],
  balanca: [p('balancaDeMostrador', 0.44, 0.44), p('balancaDeMercador', 0.6, 0.42)],
  radio: [p('radioComRetratos', 0.5, 0.4)],
  maquina: [p('maquinaDeEscrever', 0.5, 0.4)],
  // Os aparelhos da sala de rádio (29/12/2026).
  telefone: [p('telefoneConcha', 0.6, 0.51, { versoes: ['', 'buzio', 'nautilo'] })],
  telegrafo: [p('telegrafo', 0.54, 0.45, { versoes: ['', 'comFita'] })],
  // Só o de fábrica: o braço do de haste sai 0,07 casa da caixa (`tintaEmCima.test.ts`).
  microfone: [p('microfoneDeMesa', 0.42, 0.42)],
  fone: [p('foneDeOuvido', 0.42, 0.42, { versoes: ['', 'naMesa'] })],
  radioDeMesa: [p('radioDeMesa', 0.7, 0.48, { versoes: ['', 'deMadeira'] })],
  gravador: [p('gravadorDeRolo', 0.6, 0.52, { versoes: ['', 'deMadeira'] })],
  luminaria: [p('luminariaDeLatao', 0.44, 0.44, { versoes: ['', 'deBraco'] })],
} satisfies Readonly<Record<string, readonly PecaDaMiudeza[]>>

export type NomeDaMiudeza = keyof typeof MIUDEZAS

/** As que acendem: a sala não vira um altar de velas (`emCima.ts` limita). */
export const ACENDEM: ReadonlySet<NomeDaMiudeza> = new Set<NomeDaMiudeza>(['vela', 'luz', 'lampiao', 'luminaria'])

/** O que ninguém tem dois na mesma sala: repetido em duas estantes, parece carimbo. */
export const UMA_POR_SALA: ReadonlySet<NomeDaMiudeza> = new Set<NomeDaMiudeza>(['globo', 'navio', 'bussola', 'cranio', 'radio', 'balanca', 'maquina', 'centro', 'assado', 'livroSagrado', 'jogo', 'almofariz', 'microOndas', 'telefone', 'telegrafo', 'gravador'])

/** A peça do catálogo para a miudeza nesta época, ou `null` (a máquina de escrever na sala medieval). */
export function miudezaDaEpoca(nome: NomeDaMiudeza, epoca: Epoca): PecaDaMiudeza | null {
  const lista: readonly PecaDaMiudeza[] = MIUDEZAS[nome]
  return lista.find((peca) => (peca.epoca === undefined || peca.epoca === epoca) && [epoca, 'ambas'].includes(epocaDoObjeto(peca.id))) ?? null
}

/** O que combina com a sala, por lugar. */
export interface TemaDaSala {
  /** Na frente de quem senta. */
  readonly lugar: readonly NomeDaMiudeza[]
  /** No meio da mesa. */
  readonly meio: readonly NomeDaMiudeza[]
  /** Na bancada, no balcão e na mesa sem cadeira. */
  readonly fila: readonly NomeDaMiudeza[]
  /** Em cima da estante, do armário e do aparador. */
  readonly alto: readonly NomeDaMiudeza[]
  /** Na caixa e no barril, de vez em quando. */
  readonly baixo: readonly NomeDaMiudeza[]
  /** Mesa de comer: um prato por cadeira. Ausente = mesa de trabalho, um lugar só. */
  readonly come?: true
}

const CASA: TemaDaSala = {
  lugar: ['prato', 'canecas'],
  meio: ['pao', 'vela', 'garrafas', 'vaso'],
  fila: ['pao', 'garrafas', 'pilhaDePratos', 'vaso', 'livros'],
  alto: ['vaso', 'livros', 'cesto', 'navio', 'radio', 'mala'],
  baixo: ['cesto', 'garrafas', 'lampiao'],
  come: true,
}

/** Um tema por modelo; o que não está aqui (a Casa inteira) usa o da casa. */
const TEMAS: Readonly<Partial<Record<string, TemaDaSala>>> = {
  quarto: {
    lugar: ['livroAberto', 'papeis', 'canecas'],
    meio: ['luz', 'vaso', 'livros', 'canecas'],
    fila: ['vaso', 'luz', 'livros', 'canecas'],
    alto: ['mala', 'cesto', 'livros', 'vaso', 'navio', 'radio'],
    baixo: ['livros', 'vela', 'canecas'],
  },
  salaDeEstar: {
    lugar: ['canecas', 'prato', 'livroAberto'],
    meio: ['vaso', 'pao', 'livros', 'garrafas'],
    fila: ['vaso', 'radio', 'livros', 'garrafas', 'canecas'],
    alto: ['navio', 'livros', 'vaso', 'globo', 'radio', 'cranio'],
    baixo: ['livros', 'garrafas'],
    come: true,
  },
  cozinha: {
    lugar: ['prato', 'canecas'],
    meio: ['pao', 'garrafas', 'assado', 'canecas'],
    fila: ['facas', 'pao', 'almofariz', 'pilhaDePratos', 'panelas', 'garrafas', 'assado'],
    alto: ['panelas', 'pilhaDePratos', 'cesto', 'garrafas', 'almofariz'],
    baixo: ['pao', 'cesto', 'garrafas'],
    come: true,
  },
  banheiro: {
    lugar: ['remedios', 'vaso'],
    meio: ['remedios', 'vaso', 'luz'],
    fila: ['remedios', 'vaso', 'luz', 'balde'],
    alto: ['remedios', 'vaso', 'cesto', 'luz'],
    baixo: ['remedios', 'luz'],
  },
  taverna: {
    lugar: ['prato', 'canecas'],
    meio: ['vela', 'garrafas', 'pao', 'jogo', 'assado'],
    fila: ['canecas', 'garrafas', 'pilhaDePratos', 'moedas', 'pao', 'lampiao'],
    alto: ['garrafas', 'canecas', 'pilhaDePratos', 'cesto', 'navio'],
    baixo: ['canecas', 'garrafas', 'jogo', 'vela'],
    come: true,
  },
  loja: {
    lugar: ['papeis', 'moedas', 'livroAberto'],
    meio: ['moedas', 'papeis', 'luz', 'balanca'],
    fila: ['balanca', 'moedas', 'papeis', 'garrafas', 'cesto', 'vaso'],
    alto: ['caixote', 'cesto', 'garrafas', 'vaso', 'mala', 'remedios'],
    baixo: ['frutas', 'garrafas', 'cesto'],
  },
  ferraria: {
    lugar: ['ferramentasDeFerreiro', 'canecas', 'papeis'],
    meio: ['lingotes', 'canecas', 'lampiao'],
    fila: ['ferramentasDeFerreiro', 'lingotes', 'lampiao', 'balde', 'canecas'],
    alto: ['lingotes', 'ferramentasDeFerreiro', 'caixote', 'balde', 'garrafas'],
    baixo: ['ferramentasDeFerreiro', 'canecas', 'lingotes'],
  },
  escritorio: {
    lugar: ['livroAberto', 'papeis', 'maquina', 'mapa'],
    meio: ['papeis', 'luz', 'livros', 'mapa', 'canecas'],
    fila: ['livros', 'papeis', 'maquina', 'globo', 'luz', 'bussola'],
    alto: ['globo', 'livros', 'navio', 'vaso', 'cranio', 'bussola', 'radio'],
    baixo: ['livros', 'papeis'],
  },
  delegacia: {
    lugar: ['maquina', 'papeis', 'livroAberto'],
    meio: ['papeis', 'lampiao', 'canecas', 'livros'],
    fila: ['papeis', 'lampiao', 'livros', 'canecas'],
    alto: ['caixote', 'livros', 'papeis', 'mala', 'garrafas'],
    baixo: ['papeis', 'canecas', 'lampiao'],
  },
  cela: {
    lugar: ['pratoVazio', 'canecas'],
    meio: ['vela', 'canecas'],
    fila: ['pratoVazio', 'vela', 'canecas'],
    alto: ['balde', 'vela', 'pratoVazio'],
    baixo: ['vela', 'pratoVazio'],
  },
  templo: {
    lugar: ['livroSagrado', 'vela'],
    meio: ['vela', 'livroSagrado', 'vaso'],
    fila: ['livroSagrado', 'vela', 'vaso', 'frutas', 'moedas'],
    alto: ['vela', 'vaso', 'livros', 'cranio'],
    baixo: ['vela', 'vaso'],
  },
  hospital: {
    lugar: ['papeis', 'remedios', 'livroAberto'],
    meio: ['remedios', 'papeis'],
    fila: ['remedios', 'papeis', 'livros'],
    alto: ['remedios', 'livros', 'vaso'],
    baixo: ['remedios'],
  },
  salaDeRadio: {
    lugar: ['fone', 'papeis', 'microfone'],
    meio: ['papeis', 'luminaria', 'canecas'],
    fila: ['microfone', 'telefone', 'papeis', 'radioDeMesa', 'telegrafo', 'fone', 'luminaria', 'gravador', 'canecas'],
    alto: ['radioDeMesa', 'livros', 'mapa', 'globo'],
    baixo: ['fone', 'papeis'],
  },
  deposito: {
    lugar: ['papeis', 'canecas'],
    meio: ['papeis', 'lampiao', 'moedas'],
    fila: ['papeis', 'lampiao', 'caixote', 'ferramentas', 'cesto'],
    alto: ['caixote', 'cesto', 'garrafas', 'mala', 'balde', 'ferramentas'],
    baixo: ['caixote', 'cesto', 'lampiao', 'garrafas', 'ferramentas'],
  },
  estabulo: {
    lugar: ['canecas', 'ferramentas'],
    meio: ['lampiao', 'ferramentas', 'balde'],
    fila: ['balde', 'ferramentas', 'lampiao', 'cesto'],
    alto: ['balde', 'ferramentas', 'cesto', 'lampiao'],
    baixo: ['balde', 'lampiao', 'frutas'],
  },
  paiol: {
    lugar: ['canecas', 'pao'],
    meio: ['frutas', 'lampiao', 'cesto'],
    fila: ['cesto', 'frutas', 'ferramentas', 'balde'],
    alto: ['cesto', 'balde', 'ferramentas', 'garrafas', 'frutas'],
    baixo: ['frutas', 'cesto', 'balde'],
  },
  quintal: {
    lugar: ['prato', 'canecas'],
    meio: ['frutas', 'garrafas', 'vaso'],
    fila: ['vaso', 'frutas', 'ferramentas', 'cesto', 'garrafas'],
    alto: ['vaso', 'cesto', 'balde', 'ferramentas'],
    baixo: ['vaso', 'frutas', 'cesto'],
    come: true,
  },
}

/** O que a loja e o bar de hoje não põem em cima dos móveis (28/12/2026): são de taverna medieval. */
const FORA_DO_BALCAO_DE_HOJE: ReadonlySet<NomeDaMiudeza> = new Set<NomeDaMiudeza>(['cesto', 'navio', 'lampiao'])
const semOsDeTaverna = (nomes: readonly NomeDaMiudeza[]): readonly NomeDaMiudeza[] => nomes.filter((nome) => !FORA_DO_BALCAO_DE_HOJE.has(nome))

/** O tema da sala na época moderna: o balcão sem as coisas de taverna, e a bancada da cozinha com o micro-ondas no lugar do cesto de vime. */
function temaDeHoje(modeloId: string, tema: TemaDaSala): TemaDaSala {
  const semCesto = (nomes: readonly NomeDaMiudeza[]): readonly NomeDaMiudeza[] => nomes.filter((nome) => nome !== 'cesto')
  if (modeloId === 'cozinha') return { ...tema, fila: ['microOndas', ...tema.fila], alto: ['microOndas', ...semCesto(tema.alto)], baixo: semCesto(tema.baixo) }
  if (modeloId !== 'loja' && modeloId !== 'taverna') return tema
  const { lugar, meio, fila, alto, baixo } = tema
  return { ...tema, lugar: semOsDeTaverna(lugar), meio: semOsDeTaverna(meio), fila: semOsDeTaverna(fila), alto: semOsDeTaverna(alto), baixo: semOsDeTaverna(baixo) }
}

/** O tema do modelo na época; a lista medieval não muda, nem de ordem: a ordem entra na sorte. */
export function temaDoModelo(modeloId: string, epoca: Epoca): TemaDaSala {
  const tema = TEMAS[modeloId] ?? CASA
  return epoca === 'moderno' ? temaDeHoje(modeloId, tema) : tema
}
