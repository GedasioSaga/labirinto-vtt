import type { Epoca, PadraoDaZona } from '../../../types/mapa/epoca'
import { opcoesDaPlanta, type CategoriaDoMinimo, type MinimoEmCasas, type OpcoesDaPlanta, type OpcoesResolvidas } from './limitesDaPlanta'
import { areaIdeal, IDEAL_DO_HALL } from './tamanhos'

/*
 * O PROGRAMA DE CÔMODOS (§2.2 do plano): a tabela própria por tipo de casa e riqueza, com a BASE e o CRESCIMENTO
 * separados (volta 2, item 1: o crescimento só tem o que não está na base, e nenhum uso se repete entre os dois).
 * `programaDaCasa` encolhe a base até a soma dos mínimos com a circulação caber e cresce, na ordem da tabela, enquanto
 * a soma dos tetos mais o corredor não cobre a casa: primeiro os cômodos, depois os anexos mobiliados, por fim o
 * quintal. Acabou a lista e ainda falta: os anexos recomeçam (um 2º paiol), e a sobra repetida acima de `sobraQueAvisa`
 * sugere um tipo da mesma riqueza, nunca a Casa do senhor ao pobre. Nunca entra cômodo vazio: só o hall e o corredor
 * ficam sem móvel. Pura: não lê `modelos.ts` (o P4 mexe nele); a sala ideal vem de `tamanhos.ts`.
 */

export type TipoDeCasa = 'familia' | 'umComodo' | 'mercador' | 'senhor' | 'apartamento'

export const TIPOS_DE_CASA: readonly TipoDeCasa[] = ['familia', 'umComodo', 'mercador', 'senhor', 'apartamento']

export type UsoDoComodo =
  | 'salaDeEstar'
  | 'jantar'
  | 'cozinha'
  | 'quarto'
  | 'banheiro'
  | 'lavabo'
  | 'despensa'
  | 'porao'
  | 'adega'
  | 'deposito'
  | 'armazem'
  | 'escritorio'
  | 'biblioteca'
  | 'capela'
  | 'oficina'
  | 'estabulo'
  | 'paiol'
  | 'quintal'
  | 'hall'
  | 'loja'
  | 'corredor'

/** 0 entrada, 1 social e serviço, 2 privado (§2.2). */
export type Nivel = 0 | 1 | 2

/** Onde o cômodo vai na planta: colado à entrada, no fundo do nível 1 (anexo, quintal) ou no privado. */
export type LugarNaPlanta = 'frente' | 'fundo' | 'privado'

export const NIVEL_DO_USO: Readonly<Record<UsoDoComodo, Nivel>> = {
  salaDeEstar: 0, hall: 0, loja: 0,
  jantar: 1, cozinha: 1, lavabo: 1, despensa: 1, porao: 1, adega: 1, deposito: 1, armazem: 1, escritorio: 1,
  biblioteca: 1, capela: 1, oficina: 1, estabulo: 1, paiol: 1, quintal: 1, corredor: 1,
  quarto: 2, banheiro: 2,
}

export const LUGAR_DO_USO: Readonly<Record<UsoDoComodo, LugarNaPlanta>> = {
  salaDeEstar: 'frente', hall: 'frente', loja: 'frente', jantar: 'frente', cozinha: 'frente', lavabo: 'frente',
  despensa: 'frente', porao: 'frente', escritorio: 'frente', corredor: 'frente',
  adega: 'fundo', deposito: 'fundo', armazem: 'fundo', biblioteca: 'fundo', capela: 'fundo', oficina: 'fundo',
  estabulo: 'fundo', paiol: 'fundo', quintal: 'fundo',
  quarto: 'privado', banheiro: 'privado',
}

const CATEGORIA_DO_USO: Readonly<Record<Exclude<UsoDoComodo, 'quarto' | 'corredor'>, CategoriaDoMinimo>> = {
  salaDeEstar: 'sala', jantar: 'sala', capela: 'sala', loja: 'loja', cozinha: 'cozinha',
  banheiro: 'banheiro', lavabo: 'banheiro', escritorio: 'escritorio', biblioteca: 'escritorio', hall: 'hall',
  despensa: 'deposito', porao: 'deposito', adega: 'deposito', deposito: 'deposito', armazem: 'deposito',
  oficina: 'anexo', estabulo: 'anexo', paiol: 'anexo', quintal: 'quintal',
}

/**
 * O tamanho do quarto sai da variante (§2.2): `casal*` e a câmara do nobre são de casal (3x4); o resto, de solteiro
 * (3x3). A chave é a categoria do mínimo em `MINIMO_DO_COMODO`.
 */
export const TAMANHO_DO_QUARTO: Readonly<Record<'casal' | 'solteiro', CategoriaDoMinimo>> = { casal: 'quartoDeCasal', solteiro: 'quartoDeSolteiro' }

export const quartoDeCasal = (variante: string): boolean => variante.startsWith('casal') || variante === 'camaraDoNobre'

/** A categoria do mínimo de um uso; o corredor não tem (tem o `corredorMaximo`). */
export function categoriaDoMinimo(uso: UsoDoComodo, variante: string): CategoriaDoMinimo | null {
  if (uso === 'corredor') return null
  if (uso === 'quarto') return quartoDeCasal(variante) ? TAMANHO_DO_QUARTO.casal : TAMANHO_DO_QUARTO.solteiro
  return CATEGORIA_DO_USO[uso]
}

/** Uma linha da tabela: a variante de preferência por época; sem a da época, a linha não entra nela. */
interface LinhaDoPrograma {
  readonly id: string
  readonly nome: string
  readonly uso: UsoDoComodo
  /** O modelo de interior que mobilia o cômodo; `null` = sem móvel (o hall). */
  readonly modelo: string | null
  readonly variante: Partial<Record<Epoca, string>>
  /** A tabela força a variante (a biblioteca é o Scriptorium, a capela é a R2), como a folha das variantes. */
  readonly forcada?: boolean
}

interface TabelaDaRiqueza {
  readonly base: readonly LinhaDoPrograma[]
  readonly crescimento: readonly LinhaDoPrograma[]
}

interface TabelaDoTipo {
  readonly epocas: readonly Epoca[]
  readonly riquezas: Partial<Record<PadraoDaZona, TabelaDaRiqueza>>
}

function linha(id: string, nome: string, uso: UsoDoComodo, modelo: string | null, medieval?: string, moderno?: string, forcada?: boolean): LinhaDoPrograma {
  const variante: Partial<Record<Epoca, string>> = {}
  if (medieval !== undefined) variante.medieval = medieval
  if (moderno !== undefined) variante.moderno = moderno
  return forcada === true ? { id, nome, uso, modelo, variante, forcada } : { id, nome, uso, modelo, variante }
}

const HALL = linha('hall', 'hall de entrada', 'hall', null, 'nenhum', 'nenhum')
const QUINTAL = linha('quintal', 'quintal', 'quintal', 'quintal', 'base', 'base')

/**
 * As tabelas. A Casa de família medieval é a de §2.2, número por número (a conta da 31x15 sai dela). O moderno troca
 * as variantes pelas modernas que existem; o banheiro da casa pobre e da média só existe no moderno. Os outros tipos
 * seguem as frases de §2.2; o P3b refina o crescimento deles.
 */
export const PROGRAMAS: Readonly<Record<TipoDeCasa, TabelaDoTipo>> = {
  familia: {
    epocas: ['medieval', 'moderno'],
    riquezas: {
      pobre: {
        base: [
          linha('sala', 'sala', 'salaDeEstar', 'salaDeEstar', 'base', 'salaDaTv'),
          linha('cozinha', 'cozinha de chão', 'cozinha', 'cozinha', 'cozinhaDoCampones', 'cozinhaCorredor'),
          linha('banheiro', 'banheiro', 'banheiro', 'banheiro', undefined, 'banheiroEmLinha'),
          linha('quartoDeCatre', 'quarto de catre', 'quarto', 'quarto', 'catreEBau', 'catreEBau'),
          linha('quartoDasCriancas', 'quarto das crianças', 'quarto', 'quarto', 'base', 'base'),
          linha('porao', 'porão de raízes', 'porao', 'deposito', 'poraoDeRaizes', 'poraoDeRaizes'),
        ],
        crescimento: [
          linha('estabulo', 'estábulo', 'estabulo', 'estabulo', 'base'),
          linha('oficina', 'oficina do ferrador', 'oficina', 'ferraria', 'ferrador', 'oficinaMecanica'),
          linha('paiol', 'paiol', 'paiol', 'paiol', 'base'),
          linha('deposito', 'depósito de caixas e barris', 'deposito', 'deposito', 'base', 'garagem'),
          QUINTAL,
          // P3a.1: a despensa entra antes de qualquer anexo repetido (a 31x15 pobre saía com 2 estábulos).
          linha('despensa', 'despensa', 'despensa', 'deposito', 'despensa', 'despensa'),
        ],
      },
      medio: {
        base: [
          linha('sala', 'salão', 'salaDeEstar', 'salaDeEstar', 'salaoDaCasa', 'salaDaTv'),
          linha('cozinha', 'cozinha de fazenda', 'cozinha', 'cozinha', 'cozinhaDeFazenda', 'cozinhaEmU'),
          linha('banheiro', 'banheiro', 'banheiro', 'banheiro', undefined, 'banheiroEmLinha'),
          linha('quartoDoCasal', 'quarto do casal', 'quarto', 'quarto', 'casalComLareira', 'casalModerno'),
          linha('quartoDeCrianca', 'quarto de criança', 'quarto', 'quarto', 'quartoDeCrianca', 'quartoDeCrianca'),
          linha('despensa', 'despensa', 'despensa', 'deposito', 'despensa', 'despensa'),
          linha('terceiroQuarto', '3º quarto', 'quarto', 'quarto', 'quartoDeCrianca', 'quartoDeCrianca'),
          linha('jantar', 'sala de jantar', 'jantar', 'salaDeEstar', 'salaoDaCasa', 'base'),
        ],
        crescimento: [
          HALL,
          linha('escritorio', 'escritório', 'escritorio', 'escritorio', 'casaDeContas', 'detetive'),
          linha('adega', 'adega', 'adega', 'deposito', 'adega', 'adega'),
          linha('oficina', 'oficina', 'oficina', 'ferraria', 'ferrariaDeVila', 'oficinaMecanica'),
          QUINTAL,
        ],
      },
      rico: {
        base: [
          linha('sala', 'salão', 'salaDeEstar', 'salaDeEstar', 'salaoDaCasa', 'salaVitoriana'),
          linha('cozinha', 'cozinha', 'cozinha', 'cozinha', 'cozinhaDeCastelo', 'cozinhaComIlha'),
          linha('quartoDoCasal', 'quarto do casal', 'quarto', 'quarto', 'casalComLareira', 'casalModerno'),
          linha('quartoDeCrianca', 'quarto de criança', 'quarto', 'quarto', 'quartoDeCrianca', 'quartoDeCrianca'),
          linha('adega', 'adega', 'adega', 'deposito', 'adega', 'adega'),
          linha('terceiroQuarto', '3º quarto', 'quarto', 'quarto', 'quartoDeCrianca', 'quartoDeCrianca'),
          linha('banheiro', 'banho de tina', 'banheiro', 'banheiro', 'banhoDeTina', 'suite'),
          linha('camaraDoNobre', 'câmara do nobre', 'quarto', 'quarto', 'camaraDoNobre'),
          linha('jantar', 'sala de jantar', 'jantar', 'salaDeEstar', 'salaoDaCasa', 'base'),
        ],
        crescimento: [
          linha('escritorio', 'escritório', 'escritorio', 'escritorio', 'casaDeContas', 'detetive'),
          linha('biblioteca', 'biblioteca', 'biblioteca', 'escritorio', 'scriptorium', undefined, true),
          linha('capela', 'capela', 'capela', 'templo', 'capelaSemBancos', undefined, true),
          linha('armazem', 'armazém', 'armazem', 'deposito', 'armazemDoMercador', 'garagem'),
          linha('jardim', 'jardim', 'quintal', 'quintal', 'base', 'base'),
        ],
      },
    },
  },
  umComodo: {
    epocas: ['medieval'],
    riquezas: {
      pobre: {
        base: [
          linha('sala', 'cômodo', 'salaDeEstar', 'salaDeEstar', 'casaDeUmComodo'),
          linha('alcova', 'alcova', 'quarto', 'quarto', 'catreEBau'),
          linha('despensa', 'despensa', 'despensa', 'deposito', 'despensa'),
        ],
        crescimento: [],
      },
    },
  },
  mercador: {
    epocas: ['medieval'],
    riquezas: {
      medio: {
        base: [
          linha('loja', 'loja', 'loja', 'loja', 'boticario'),
          linha('deposito', 'depósito da loja', 'deposito', 'deposito', 'base'),
          linha('sala', 'sala', 'salaDeEstar', 'salaDeEstar', 'base'),
          linha('cozinha', 'cozinha', 'cozinha', 'cozinha', 'cozinhaDeFazenda'),
          linha('quartoDoCasal', 'quarto do casal', 'quarto', 'quarto', 'casalComLareira'),
          linha('quartoDeCrianca', 'quarto de criança', 'quarto', 'quarto', 'quartoDeCrianca'),
        ],
        crescimento: [
          linha('escritorio', 'escritório', 'escritorio', 'escritorio', 'casaDeContas'),
          linha('armazem', 'armazém', 'armazem', 'deposito', 'armazemDoMercador'),
          linha('estabulo', 'estábulo', 'estabulo', 'estabulo', 'base'),
          QUINTAL,
        ],
      },
      rico: {
        base: [
          linha('loja', 'loja', 'loja', 'loja', 'armasEArmaduras'),
          linha('deposito', 'depósito da loja', 'deposito', 'deposito', 'base'),
          linha('sala', 'salão', 'salaDeEstar', 'salaDeEstar', 'salaoDaCasa'),
          linha('cozinha', 'cozinha', 'cozinha', 'cozinha', 'cozinhaDeFazenda'),
          linha('quartoDoCasal', 'quarto do casal', 'quarto', 'quarto', 'casalComLareira'),
          linha('quartoDeCrianca', 'quarto de criança', 'quarto', 'quarto', 'quartoDeCrianca'),
          linha('banheiro', 'banho de tina', 'banheiro', 'banheiro', 'banhoDeTina'),
        ],
        crescimento: [
          linha('escritorio', 'escritório', 'escritorio', 'escritorio', 'casaDeContas'),
          linha('armazem', 'armazém', 'armazem', 'deposito', 'armazemDoMercador'),
          linha('estabulo', 'estábulo', 'estabulo', 'estabulo', 'base'),
          QUINTAL,
        ],
      },
    },
  },
  senhor: {
    epocas: ['medieval', 'moderno'],
    riquezas: {
      rico: {
        base: [
          HALL,
          linha('sala', 'salão', 'salaDeEstar', 'salaDeEstar', 'salaoDaCasa', 'salaVitoriana'),
          linha('jantar', 'salão de jantar', 'jantar', 'salaDeEstar', 'salaoDaCasa', 'base'),
          linha('cozinha', 'cozinha', 'cozinha', 'cozinha', 'cozinhaDeCastelo', 'cozinhaComIlha'),
          linha('quartoDoCasal', 'quarto do casal', 'quarto', 'quarto', 'casalComLareira', 'casalModerno'),
          linha('banheiro', 'banheiro', 'banheiro', 'banheiro', 'banhoDeTina', 'suite'),
          linha('camaraDoNobre', 'câmara do nobre', 'quarto', 'quarto', 'camaraDoNobre'),
          linha('quartoDeCrianca', 'quarto de criança', 'quarto', 'quarto', 'quartoDeCrianca', 'quartoDeCrianca'),
        ],
        crescimento: [
          linha('escritorio', 'escritório', 'escritorio', 'escritorio', 'casaDeContas', 'detetive'),
          linha('biblioteca', 'biblioteca', 'biblioteca', 'escritorio', 'scriptorium', undefined, true),
          linha('capela', 'capela', 'capela', 'templo', 'capelaSemBancos', undefined, true),
          linha('armazem', 'armazém', 'armazem', 'deposito', 'armazemDoMercador', 'garagem'),
          linha('jardim', 'jardim', 'quintal', 'quintal', 'base', 'base'),
        ],
      },
    },
  },
  apartamento: {
    epocas: ['moderno'],
    riquezas: {
      pobre: {
        base: [
          linha('sala', 'sala', 'salaDeEstar', 'salaDeEstar', undefined, 'salaDaTv'),
          linha('cozinha', 'cozinha', 'cozinha', 'cozinha', undefined, 'cozinhaCorredor'),
          linha('banheiro', 'banheiro', 'banheiro', 'banheiro', undefined, 'banheiroEmLinha'),
          linha('quarto', 'quarto', 'quarto', 'quarto', undefined, 'base'),
        ],
        crescimento: [
          linha('escritorio', 'escritório', 'escritorio', 'escritorio', undefined, 'detetive'),
          linha('lavabo', 'lavabo', 'lavabo', 'banheiro', undefined, 'banheiroEmLinha'),
          linha('deposito', 'garagem', 'deposito', 'deposito', undefined, 'garagem'),
        ],
      },
      medio: {
        base: [
          linha('sala', 'sala', 'salaDeEstar', 'salaDeEstar', undefined, 'salaDaTv'),
          linha('cozinha', 'cozinha', 'cozinha', 'cozinha', undefined, 'cozinhaEmU'),
          linha('banheiro', 'banheiro', 'banheiro', 'banheiro', undefined, 'banheiroEmLinha'),
          linha('quartoDoCasal', 'quarto do casal', 'quarto', 'quarto', undefined, 'casalModerno'),
          linha('quartoDeCrianca', 'quarto de criança', 'quarto', 'quarto', undefined, 'quartoDeCrianca'),
        ],
        crescimento: [
          linha('escritorio', 'escritório', 'escritorio', 'escritorio', undefined, 'detetive'),
          linha('lavabo', 'lavabo', 'lavabo', 'banheiro', undefined, 'banheiroEmLinha'),
          linha('deposito', 'garagem', 'deposito', 'deposito', undefined, 'garagem'),
        ],
      },
      rico: {
        base: [
          linha('sala', 'sala', 'salaDeEstar', 'salaDeEstar', undefined, 'salaVitoriana'),
          linha('cozinha', 'cozinha', 'cozinha', 'cozinha', undefined, 'cozinhaComIlha'),
          linha('banheiro', 'banheiro de suíte', 'banheiro', 'banheiro', undefined, 'suite'),
          linha('quartoDoCasal', 'quarto do casal', 'quarto', 'quarto', undefined, 'casalModerno'),
          linha('quartoDeCrianca', 'quarto de criança', 'quarto', 'quarto', undefined, 'quartoDeCrianca'),
        ],
        crescimento: [
          linha('escritorio', 'escritório', 'escritorio', 'escritorio', undefined, 'detetive'),
          linha('lavabo', 'lavabo', 'lavabo', 'banheiro', undefined, 'banheiroEmLinha'),
          linha('deposito', 'garagem', 'deposito', 'deposito', undefined, 'garagem'),
        ],
      },
    },
  },
}

/** Um cômodo do programa, pronto para a planta: o nível, o lugar, o mínimo, o ideal e o teto em casas. */
export interface ComodoDoPrograma {
  /** Único no programa; a cópia de um anexo ganha `#2`, `#3`... */
  readonly id: string
  readonly nome: string
  readonly uso: UsoDoComodo
  readonly nivel: Nivel
  readonly lugar: LugarNaPlanta
  /** O modelo de interior; `null` = sem móvel (o hall e o corredor). */
  readonly modelo: string | null
  readonly variante: string
  readonly forcada: boolean
  /** O lado curto e o longo mínimos, em casas. */
  readonly minimo: MinimoEmCasas
  readonly ideal: number
  /** `maximoDoComodo`: bloqueia (cômodo acima do teto tira a candidata). */
  readonly teto: number
  /** Cópia de um anexo: a lista do crescimento tinha acabado. */
  readonly repetido: boolean
  /** Veio do crescimento (não da base): ao encolher, volta para a fila em vez de "ficar de fora". */
  readonly doCrescimento: boolean
}

/** A área da sala de base (6x5), quando a variante não está na tabela de tamanhos (o teste confere que não acontece). */
const AREA_DA_BASE = 30
/** O programa tem no máximo tantos cômodos (o teto do `Region.planta`). */
export const TETO_DE_COMODOS = 40

/**
 * O teto do cômodo (§2.1, o `tetoDoComodo`): 1,5 vez a área ideal, para baixo, nunca abaixo do ideal nem do mínimo;
 * o hall tem o `hallMaximo`. Até a tabela dos tetos calibrados existir (P5), é só isto.
 */
export function maximoDoComodo(uso: UsoDoComodo, ideal: number, minimo: MinimoEmCasas, opcoes: OpcoesResolvidas): number {
  if (uso === 'hall') return opcoes.hallMaximo
  return Math.max(ideal, minimo[0] * minimo[1], Math.floor(ideal * opcoes.tetoPeloIdeal))
}

function resolver(l: LinhaDoPrograma, epoca: Epoca, opcoes: OpcoesResolvidas, doCrescimento: boolean, repeticao = 1): ComodoDoPrograma | null {
  const variante = l.variante[epoca]
  if (variante === undefined) return null
  const categoria = categoriaDoMinimo(l.uso, variante)
  const minimo: MinimoEmCasas = categoria === null ? [1, 1] : opcoes.minimoDoComodo[categoria]
  const ideal = l.modelo === null ? IDEAL_DO_HALL[0] * IDEAL_DO_HALL[1] : areaIdeal(l.modelo, variante) ?? AREA_DA_BASE
  return {
    id: repeticao === 1 ? l.id : `${l.id}#${repeticao}`,
    nome: repeticao === 1 ? l.nome : `${l.nome} ${repeticao}`,
    uso: l.uso,
    nivel: NIVEL_DO_USO[l.uso],
    lugar: LUGAR_DO_USO[l.uso],
    modelo: l.modelo,
    variante,
    forcada: l.forcada === true,
    minimo,
    ideal,
    teto: maximoDoComodo(l.uso, ideal, minimo, opcoes),
    repetido: repeticao > 1,
    doCrescimento,
  }
}

/** O tipo serve nesta época e riqueza (a casa de um cômodo também pede tamanho: `tiposQueServem`). */
export function serveOTipo(tipo: TipoDeCasa, epoca: Epoca, padrao: PadraoDaZona): boolean {
  const t = PROGRAMAS[tipo]
  return t.epocas.includes(epoca) && t.riquezas[padrao] !== undefined
}

/** O que a sobra sugere: um tipo maior da MESMA riqueza; sem ele, dividir em duas casas. */
export type SugestaoDaSobra = TipoDeCasa | 'duasCasas'

const TIPO_MAIOR: Readonly<Partial<Record<TipoDeCasa, Partial<Record<PadraoDaZona, TipoDeCasa>>>>> = {
  familia: { medio: 'mercador', rico: 'senhor' },
  mercador: { rico: 'senhor' },
}

export function sugestaoDaSobra(tipo: TipoDeCasa, epoca: Epoca, padrao: PadraoDaZona): SugestaoDaSobra {
  const maior = TIPO_MAIOR[tipo]?.[padrao]
  return maior !== undefined && serveOTipo(maior, epoca, padrao) ? maior : 'duasCasas'
}

/** A troca do "ficou de fora": o último `sai` (o quarto: o de solteiro) dá lugar ao `entra` do crescimento. */
export interface TrocaNoPrograma {
  readonly sai: UsoDoComodo
  readonly entra: UsoDoComodo
}

export interface SobraDoPrograma {
  /** A área ideal somada dos anexos repetidos, em casas. */
  readonly repetidos: number
  readonly avisa: boolean
  /** Só quando avisa. */
  readonly sugestao: SugestaoDaSobra | null
}

export interface ProgramaDaCasa {
  readonly tipo: TipoDeCasa
  readonly epoca: Epoca
  readonly padrao: PadraoDaZona
  readonly casas: number
  /** A base encolhida e o que cresceu, nesta ordem. */
  readonly comodos: readonly ComodoDoPrograma[]
  /** O que ainda pode crescer, na ordem: o resto da lista e depois os anexos repetidos (o gerador cresce por aqui). */
  readonly proximos: readonly ComodoDoPrograma[]
  /** O que a base perdeu ao encolher, do fim para o começo. */
  readonly ficouDeFora: readonly ComodoDoPrograma[]
  readonly sobra: SobraDoPrograma
}

const soma = (cs: readonly ComodoDoPrograma[], f: (c: ComodoDoPrograma) => number): number => cs.reduce((s, c) => s + f(c), 0)

export const areaMinima = (c: ComodoDoPrograma): number => c.minimo[0] * c.minimo[1]

/** O corredor que o programa conta antes de haver planta (a 31x15: 35 casas). */
export const corredorEstimado = (casas: number, opcoes: OpcoesResolvidas): number => Math.round((casas * opcoes.corredorEstimado) / 100)

/** A fila do crescimento: o resto da lista e, depois, os anexos (nem hall nem quintal) repetidos até o teto. */
function filaDoCrescimento(resto: readonly LinhaDoPrograma[], anexos: readonly LinhaDoPrograma[], epoca: Epoca, opcoes: OpcoesResolvidas, vagas: number): ComodoDoPrograma[] {
  const fila: ComodoDoPrograma[] = []
  for (const l of resto) {
    const c = resolver(l, epoca, opcoes, true)
    if (c !== null) fila.push(c)
  }
  const validos = anexos.filter((l) => l.variante[epoca] !== undefined)
  for (let volta = 2; validos.length > 0 && fila.length < vagas; volta += 1) {
    for (const l of validos) {
      if (fila.length >= vagas) break
      const c = resolver(l, epoca, opcoes, true, volta)
      if (c !== null) fila.push(c)
    }
  }
  return fila.slice(0, Math.max(0, vagas))
}

function sobraDe(comodos: readonly ComodoDoPrograma[], tipo: TipoDeCasa, epoca: Epoca, padrao: PadraoDaZona, casas: number, opcoes: OpcoesResolvidas): SobraDoPrograma {
  const repetidos = soma(comodos.filter((c) => c.repetido), (c) => c.ideal)
  const avisa = repetidos > 0 && repetidos > (casas * opcoes.sobraQueAvisa) / 100
  return { repetidos, avisa, sugestao: avisa ? sugestaoDaSobra(tipo, epoca, padrao) : null }
}

/**
 * O programa de cômodos da casa (§2.2): `null` quando o tipo não serve a esta época e riqueza.
 * 1. `trocas`: o último `sai` dá lugar ao `entra` do crescimento, antes de encolher.
 * 2. Encolhe: a base sai do fim para o começo enquanto a soma dos mínimos vezes a `circulacao` não cabe (o primeiro
 *    cômodo, o da entrada, fica sempre).
 * 3. Cresce: enquanto a soma dos tetos mais o corredor estimado não cobre a casa, entra o próximo da fila.
 */
export function programaDaCasa(
  tipo: TipoDeCasa,
  epoca: Epoca,
  padrao: PadraoDaZona,
  casasLivres: number,
  opcoesParciais: OpcoesDaPlanta = {},
  trocas: readonly TrocaNoPrograma[] = [],
): ProgramaDaCasa | null {
  if (!serveOTipo(tipo, epoca, padrao)) return null
  const tabela = PROGRAMAS[tipo].riquezas[padrao]
  if (tabela === undefined) return null
  const opcoes = opcoesDaPlanta(opcoesParciais)
  const casas = Math.max(0, Math.floor(casasLivres))
  const baseLinhas = [...tabela.base]
  let crescimento = [...tabela.crescimento]
  for (const t of trocas) {
    const entra = crescimento.find((l) => l.uso === t.entra)
    const k = baseLinhas.map((l, i) => ({ l, i })).filter(({ l }) => l.uso === t.sai && (t.sai !== 'quarto' || !quartoDeCasal(l.variante[epoca] ?? ''))).pop()?.i
    if (entra === undefined || k === undefined) continue
    baseLinhas[k] = entra
    crescimento = crescimento.filter((l) => l !== entra)
  }
  const base = baseLinhas.map((l) => resolver(l, epoca, opcoes, false)).filter((c): c is ComodoDoPrograma => c !== null)
  const ficouDeFora: ComodoDoPrograma[] = []
  while (base.length > 1 && soma(base, areaMinima) * opcoes.circulacao > casas) {
    const fora = base.pop()
    if (fora !== undefined) ficouDeFora.push(fora)
  }
  const anexos = tabela.crescimento.filter((l) => l.uso !== 'hall' && l.uso !== 'quintal')
  const fila = filaDoCrescimento(crescimento, anexos, epoca, opcoes, TETO_DE_COMODOS - base.length)
  const comodos = [...base]
  const corredor = corredorEstimado(casas, opcoes)
  while (fila.length > 0 && soma(comodos, (c) => c.teto) + corredor < casas) {
    const proximo = fila.shift()
    if (proximo !== undefined) comodos.push(proximo)
  }
  return { tipo, epoca, padrao, casas, comodos, proximos: fila, ficouDeFora, sobra: sobraDe(comodos, tipo, epoca, padrao, casas, opcoes) }
}

/** O programa com mais um cômodo, o próximo da fila (o gerador cresce quando a faixa passa dos tetos); `null` = acabou. */
export function crescerOPrograma(p: ProgramaDaCasa, opcoesParciais: OpcoesDaPlanta = {}): ProgramaDaCasa | null {
  const [proximo, ...resto] = p.proximos
  if (proximo === undefined) return null
  const comodos = [...p.comodos, proximo]
  return { ...p, comodos, proximos: resto, sobra: sobraDe(comodos, p.tipo, p.epoca, p.padrao, p.casas, opcoesDaPlanta(opcoesParciais)) }
}

/** O programa sem o último cômodo (o gerador encolhe quando não acha arrumação); o da entrada fica. `null` = um só. */
export function encolherOPrograma(p: ProgramaDaCasa, opcoesParciais: OpcoesDaPlanta = {}): ProgramaDaCasa | null {
  if (p.comodos.length <= 1) return null
  const fora = p.comodos[p.comodos.length - 1]
  const comodos = p.comodos.slice(0, -1)
  const proximos = fora.doCrescimento ? [fora, ...p.proximos] : p.proximos
  const ficouDeFora = fora.doCrescimento ? p.ficouDeFora : [...p.ficouDeFora, fora]
  return { ...p, comodos, proximos, ficouDeFora, sobra: sobraDe(comodos, p.tipo, p.epoca, p.padrao, p.casas, opcoesDaPlanta(opcoesParciais)) }
}
