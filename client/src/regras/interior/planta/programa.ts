import type { Epoca, PadraoDaZona } from '../../../types/mapa/epoca'
import { FAIXAS_DA_PLANTA, opcoesDaPlanta, type CategoriaDoMinimo, type MinimoEmCasas, type OpcoesDaPlanta, type OpcoesResolvidas } from './limitesDaPlanta'
import { faixaDaArea, idealNaFaixa, ladosMinimos, riquezaDoTamanho } from './areaDoComodo'
import { areaIdeal, IDEAL_DO_HALL } from './tamanhos'

/*
 * O PROGRAMA DE CÔMODOS (§2.2 do plano): a tabela própria por tipo de casa e riqueza, com a BASE e o CRESCIMENTO
 * separados (volta 2, item 1: o crescimento só tem o que não está na base, e nenhum uso se repete entre os dois).
 * `programaDaCasa` encolhe a base até a soma dos mínimos com a circulação caber e cresce enquanto a soma dos tetos mais
 * o corredor não cobre a casa. A ordem do crescimento (P5.1, 18/12/2026, a 1ª folha com os anexos em 70% da 31x15
 * pobre; P5.2, a volta 2 do conselho da folha, com os galpões esticados): os quartos a mais (a família grande, até
 * `quartosAte` do tipo), depois o resto da lista (o jantar, o hall, o escritório); depois UM anexo de trabalho (somado
 * até `anexosAte`, 40%, da área útil, nunca repetido); depois a SOBRA vira cômodos (mais quartos até `quartosNaSobra`,
 * depois mais despensas); só então os tetos esticam (`tetoEsticado`, 1,5 no padrão: nenhum cômodo passa de 1,5 vez o
 * ideal). Nenhum anexo maior que a sala (o ideal dele para em 80% do da sala, o teto no dela). O quintal e o
 * estábulo saíram do crescimento (a planta não abre porta na parede de fora: o cavalo atravessava o hall) e o porão
 * virou despensa (sem escada até a V4). O que os tetos não cobrem é a área descoberta, e acima de `sobraQueAvisa` ela
 * sugere um tipo da mesma riqueza, nunca a Casa do senhor ao pobre. Nunca entra cômodo vazio: só o hall e o corredor
 * ficam sem móvel. Pura: não lê `modelos.ts`; a sala ideal vem de `tamanhos.ts`.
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
  /** O quarto que a família grande ganha antes do resto do crescimento (P5.1), até ter `quartosAte` quartos. */
  readonly quartoAMais?: LinhaDoPrograma
  readonly quartosAte?: number
  /**
   * P5.2: a área que sobra depois do crescimento e do anexo vira mais quartos (o mesmo `quartoAMais`) enquanto a casa
   * tem menos privados (quartos e banheiros) que isto; depois, despensas a mais (`DESPENSAS_ATE`). Sem `quartoAMais`, a
   * sobra não vira cômodo (a casa de um cômodo).
   */
  readonly privadosNaSobra?: number
  /**
   * P5.2, tentativa 3: na casa com quintal a sobra conta só os QUARTOS (o banheiro não toma o lugar de um quarto) e vale
   * no lugar de `privadosNaSobra`. Medido na 31x15 pobre moderna: com 3 quartos e o banheiro, a faixa dos privados do
   * fundo (de parede a parede) não fechava em nenhuma fundura de quintal; com 4 quartos e o banheiro, fecha.
   */
  readonly quartosNaSobra?: number
  /** As despensas da casa depois da sobra, a da base inclusive (ausente = `DESPENSAS_ATE`). */
  readonly despensasNaSobra?: number
  /**
   * P5.2 (decisão do dono, 19/12: "casa menor, resto vira quintal"): a casa fica com a sobra que a riqueza aceita
   * (`quartosNaSobra`, `despensasNaSobra`) e o resto do lote vira o quintal do fundo (`QUINTAL_DA_SOBRA`, no gerador).
   */
  readonly quintalNaSobra?: boolean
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
/** O quarto a mais da família grande (P5.1): o de criança no médio e no rico, o de base no pobre. */
const QUARTO_A_MAIS = linha('quartoAMais', 'quarto', 'quarto', 'quarto', 'quartoDeCrianca', 'quartoDeCrianca')
const QUARTO_A_MAIS_POBRE = linha('quartoAMais', 'quarto', 'quarto', 'quarto', 'base', 'base')
/**
 * Quantos quartos a família tem antes do resto da lista, os da base inclusive (P5.1). O pobre para em 3 aqui, para o
 * jantar e a oficina virem antes; os outros quartos vêm na sobra (P5.2, `PRIVADOS_NA_SOBRA`).
 */
const QUARTOS_DA_FAMILIA = 4
const QUARTOS_DO_POBRE = 3
/**
 * P5.2: na sobra, quartos a mais só até a casa ter tantos privados (quartos e banheiros). Medido na 31x15: cada privado
 * encosta no corredor com um trecho de porta, e com 8 quartos (ou 6 e o banheiro, que prende a faixa dos privados em 4
 * de fundo) o hall central não fechava nenhuma planta; com 6, a sobra que falta vai às despensas.
 */
const PRIVADOS_NA_SOBRA = 6
/** P5.2: a despensa a mais da sobra, depois dos quartos; a casa fica com até `DESPENSAS_ATE` despensas, a da base inclusive. */
const DESPENSA_A_MAIS = linha('despensaAMais', 'despensa', 'despensa', 'deposito', 'despensa', 'despensa')
const DESPENSAS_ATE = 2
/**
 * P5.2 (decisão do dono, 19/12): a casa pobre fica menor e o resto do lote vira o quintal; a sobra que a riqueza aceita
 * antes dele é pouca: até 4 quartos (o banheiro do moderno fica fora da conta, tentativa 3) e 2 despensas.
 */
const QUARTOS_DO_POBRE_NA_SOBRA = 4
const DESPENSAS_DO_POBRE = 1
/**
 * P5.2, tentativa 3 (decisão do dono, 19/12: "quintal também na média"): a casa média fica com até 4 quartos (os da
 * base e o `quartoAMais`) e 2 despensas, e o resto do lote vira o quintal do fundo. Com a sobra em quartos até 6
 * privados, a 31x15 média moderna ficava sem planta em 5 de 10 sementes (2,1 s de mediana).
 */
const QUARTOS_DO_MEDIO_NA_SOBRA = 4
const DESPENSAS_DO_MEDIO = 1
/**
 * P5.2 (decisão do dono, 19/12: "casa menor, resto vira quintal"): o QUINTAL DA SOBRA da casa pobre. A planta cobre o
 * lote inteiro (toda casa tem dono no rascunho), então a casa fica na frente e o fundo do lote, de parede a parede,
 * vira um quintal de muro com a porta pela circulação (`acesso.ts`). Não é cômodo de morar: fica fora do teto de 1,5
 * vez o ideal, da proporção, dos 40% dos anexos e do "nenhum anexo maior que a sala" (`ehQuintalDaSobra`).
 */
export const ID_DO_QUINTAL_DA_SOBRA = 'quintalDaSobra'
const QUINTAL_DA_SOBRA = linha(ID_DO_QUINTAL_DA_SOBRA, 'quintal', 'quintal', 'quintal', 'base', 'base')
export const ehQuintalDaSobra = (c: Pick<ComodoDoPrograma, 'id'>): boolean => c.id === ID_DO_QUINTAL_DA_SOBRA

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
          linha('quartoDeCatre', 'quarto de catre', 'quarto', 'quarto', 'catreEBau', 'catreEBau'),
          linha('quartoDasCriancas', 'quarto das crianças', 'quarto', 'quarto', 'base', 'base'),
          // P5.1: o porão de raízes virou a despensa (sem escada até a V4, os andares).
          linha('despensa', 'despensa', 'despensa', 'deposito', 'despensa', 'despensa'),
          // P5.1: o banheiro (só moderno) é o último da base: na casa pobre de 10x8 e 18x12 que não fecha com ele (o
          // banheiro só abre para o corredor ou o hall), o gerador o tira primeiro e a planta sai com "ficou de fora".
          linha('banheiro', 'banheiro', 'banheiro', 'banheiro', undefined, 'banheiroEmLinha'),
        ],
        quartoAMais: QUARTO_A_MAIS_POBRE,
        quartosAte: QUARTOS_DO_POBRE,
        quartosNaSobra: QUARTOS_DO_POBRE_NA_SOBRA,
        despensasNaSobra: DESPENSAS_DO_POBRE,
        quintalNaSobra: true,
        // P5.1: o estábulo e o quintal saíram (sem porta para fora); o jantar entra antes dos anexos.
        crescimento: [
          linha('jantar', 'sala de jantar', 'jantar', 'salaDeEstar', 'base', 'base'),
          linha('oficina', 'oficina do ferrador', 'oficina', 'ferraria', 'ferrador', 'oficinaDeBanca'),
          linha('paiol', 'paiol', 'paiol', 'paiol', 'base'),
          linha('deposito', 'depósito de caixas e barris', 'deposito', 'deposito', 'base', 'garagem'),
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
        quartoAMais: QUARTO_A_MAIS,
        quartosAte: QUARTOS_DA_FAMILIA,
        quartosNaSobra: QUARTOS_DO_MEDIO_NA_SOBRA,
        despensasNaSobra: DESPENSAS_DO_MEDIO,
        quintalNaSobra: true,
        crescimento: [
          HALL,
          linha('escritorio', 'escritório', 'escritorio', 'escritorio', 'casaDeContas', 'detetive'),
          linha('adega', 'adega', 'adega', 'deposito', 'adega', 'adega'),
          linha('oficina', 'oficina', 'oficina', 'ferraria', 'ferrariaDeVila', 'oficinaDeBanca'),
          // P5.1: o quintal virou o depósito.
          linha('deposito', 'depósito', 'deposito', 'deposito', 'base', 'garagem'),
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
        quartoAMais: QUARTO_A_MAIS,
        quartosAte: QUARTOS_DA_FAMILIA,
        privadosNaSobra: PRIVADOS_NA_SOBRA,
        quintalNaSobra: true,
        // P5.1: o jardim (o quintal) saiu.
        crescimento: [
          linha('escritorio', 'escritório', 'escritorio', 'escritorio', 'casaDeContas', 'detetive'),
          linha('biblioteca', 'biblioteca', 'biblioteca', 'escritorio', 'scriptorium', undefined, true),
          linha('capela', 'capela', 'capela', 'templo', 'capelaSemBancos', undefined, true),
          linha('armazem', 'armazém', 'armazem', 'deposito', 'armazemDoMercador', 'garagem'),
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
        quintalNaSobra: true,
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
          linha('paiol', 'paiol', 'paiol', 'paiol', 'base'),
        ],
        quartoAMais: QUARTO_A_MAIS,
        quartosAte: 4,
        privadosNaSobra: PRIVADOS_NA_SOBRA,
        quintalNaSobra: true,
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
          linha('paiol', 'paiol', 'paiol', 'paiol', 'base'),
        ],
        quartoAMais: QUARTO_A_MAIS,
        quartosAte: 4,
        privadosNaSobra: PRIVADOS_NA_SOBRA,
        quintalNaSobra: true,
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
        ],
        quartoAMais: QUARTO_A_MAIS,
        quartosAte: QUARTOS_DA_FAMILIA,
        privadosNaSobra: PRIVADOS_NA_SOBRA,
        quintalNaSobra: true,
      },
    },
  },
  // O apartamento é um andar de prédio: nunca tem quintal. Até que tamanho ele serve: `CASAS_DO_APARTAMENTO` (`tipoDaCasa.ts`).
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
        quartoAMais: QUARTO_A_MAIS,
        quartosAte: QUARTOS_DA_FAMILIA,
        privadosNaSobra: PRIVADOS_NA_SOBRA,
      },
    },
  },
}

/** Um cômodo do programa, pronto para a planta: o nível, o lugar, o mínimo, o ideal e o teto em casas. */
export interface ComodoDoPrograma {
  /** Único no programa; o quarto a mais ganha `#2`, `#3`... */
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

function resolver(l: LinhaDoPrograma, epoca: Epoca, padrao: PadraoDaZona, opcoes: OpcoesResolvidas, doCrescimento: boolean, repeticao = 1): ComodoDoPrograma | null {
  const variante = l.variante[epoca]
  if (variante === undefined) return null
  const categoria = categoriaDoMinimo(l.uso, variante)
  const deCasal = l.uso === 'quarto' && quartoDeCasal(variante)
  const faixa = faixaDaArea(l.uso, deCasal, padrao)
  const minimo: MinimoEmCasas = categoria === null ? [1, 1] : ladosMinimos(l.uso, deCasal, padrao, opcoes.minimoDoComodo[categoria])
  const ideal = l.modelo === null ? IDEAL_DO_HALL[0] * IDEAL_DO_HALL[1] : idealNaFaixa(areaIdeal(l.modelo, variante) ?? AREA_DA_BASE, minimo, faixa)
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
    teto: Math.min(maximoDoComodo(l.uso, ideal, minimo, opcoes), faixa?.[1] ?? Number.POSITIVE_INFINITY),
    doCrescimento,
  }
}

/** O tipo serve nesta época e riqueza (a casa de um cômodo também pede tamanho: `tiposQueServem`). */
export function serveOTipo(tipo: TipoDeCasa, epoca: Epoca, padrao: PadraoDaZona): boolean {
  const t = PROGRAMAS[tipo]
  return t.epocas.includes(epoca) && t.riquezas[padrao] !== undefined
}

/**
 * Os anexos de trabalho (P5.1): somados até `anexosAte` da área útil, nunca repetidos e nunca maiores que a sala. A
 * cadeia de acesso (`acesso.ts`) conta só eles; o quintal distribui.
 */
export const ANEXOS_DE_TRABALHO: ReadonlySet<UsoDoComodo> = new Set<UsoDoComodo>(['oficina', 'estabulo', 'paiol', 'deposito', 'armazem', 'quintal'])

/**
 * Os cômodos OPCIONAIS, que no moderno saem antes do banheiro (19/12, volta 3 do conselho da folha do P5: a rica
 * moderna de 10x8 saía com a adega e sem banheiro, a pobre moderna de 18x12 com a oficina e sem banheiro). A despensa
 * só conta quando é a a mais (do crescimento ou da sobra); a da base fica.
 */
const USOS_OPCIONAIS: ReadonlySet<UsoDoComodo> = new Set<UsoDoComodo>(['adega', 'escritorio', 'biblioteca', 'capela', 'oficina', 'estabulo', 'paiol', 'deposito', 'armazem'])
export const ehOpcional = (c: Pick<ComodoDoPrograma, 'uso' | 'doCrescimento'>): boolean => USOS_OPCIONAIS.has(c.uso) || (c.uso === 'despensa' && c.doCrescimento)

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
  /** A área que os tetos somados (mais o corredor) não cobrem, em casas (P5.1: nunca vira anexo repetido). */
  readonly descoberta: number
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
  /** O que ainda pode crescer, na ordem: os quartos a mais, o resto da lista e os anexos (o gerador cresce por aqui, com o esticar de `proximoPasso`). */
  readonly proximos: readonly ComodoDoPrograma[]
  /** O que a base perdeu ao encolher, do fim para o começo. */
  readonly ficouDeFora: readonly ComodoDoPrograma[]
  readonly sobra: SobraDoPrograma
  /**
   * Moderno (19/12): os opcionais (`ehOpcional`) saíram para o banheiro caber; o programa não os ganha de volta ao
   * crescer, nem a despensa a mais da sobra. Ausente = não saíram.
   */
  readonly semOpcionais?: boolean
  /** A casa que só completa a tela do lote que pede dois quartos (`comUmQuartoSo`): o crescimento não lhe dá o segundo. */
  readonly umQuartoSo?: boolean
}

const soma = (cs: readonly ComodoDoPrograma[], f: (c: ComodoDoPrograma) => number): number => cs.reduce((s, c) => s + f(c), 0)

export const areaMinima = (c: ComodoDoPrograma): number => c.minimo[0] * c.minimo[1]

/** O corredor que o programa conta antes de haver planta (a 31x15: 35 casas). */
export const corredorEstimado = (casas: number, opcoes: OpcoesResolvidas): number => Math.round((casas * opcoes.corredorEstimado) / 100)

/** A fila do crescimento (P5.1): os quartos a mais até `quartosAte`, depois a lista, os anexos no fim, sem repetir. */
function filaDoCrescimento(tabela: TabelaDaRiqueza, resto: readonly LinhaDoPrograma[], quartosNaBase: number, epoca: Epoca, padrao: PadraoDaZona, opcoes: OpcoesResolvidas): ComodoDoPrograma[] {
  const fila: ComodoDoPrograma[] = []
  if (tabela.quartoAMais !== undefined) {
    for (let k = quartosNaBase + 1; k <= (tabela.quartosAte ?? 0); k += 1) {
      const c = resolver(tabela.quartoAMais, epoca, padrao, opcoes, true, k - quartosNaBase)
      if (c !== null) fila.push(c)
    }
  }
  const resolvidos = resto.map((l) => resolver(l, epoca, padrao, opcoes, true)).filter((c): c is ComodoDoPrograma => c !== null)
  fila.push(...resolvidos.filter((c) => !ANEXOS_DE_TRABALHO.has(c.uso)), ...resolvidos.filter((c) => ANEXOS_DE_TRABALHO.has(c.uso)))
  return fila
}

/** A área útil que o programa conta: a casa sem o corredor estimado. */
const areaUtil = (casas: number, opcoes: OpcoesResolvidas): number => casas - corredorEstimado(casas, opcoes)

/**
 * O anexo cabe no programa (P5.1): o uso não está lá e os tetos dos anexos, com o dele, ficam até `anexosAte` da área
 * útil. O que não é anexo sempre cabe.
 */
function anexoCabe(comodos: readonly ComodoDoPrograma[], c: ComodoDoPrograma, casas: number, opcoes: OpcoesResolvidas): boolean {
  if (!ANEXOS_DE_TRABALHO.has(c.uso)) return true
  const anexos = comodos.filter((x) => ANEXOS_DE_TRABALHO.has(x.uso))
  if (anexos.some((x) => x.uso === c.uso)) return false
  return soma(anexos, (x) => x.teto) + c.teto <= (areaUtil(casas, opcoes) * opcoes.anexosAte) / 100
}

/**
 * O ideal do anexo fica até esta fração do da sala (P5.1): com o mesmo ideal, o enchimento por igual do treemap dava
 * metade das vezes o anexo uma casa maior que a sala, e a planta caía.
 */
const ANEXO_NA_SALA = 0.8

/** O anexo nunca maior que a sala (P5.1): o ideal dele para em 80% do da sala, e o teto no da sala, se ela existe. */
function naMedidaDaSala(comodos: readonly ComodoDoPrograma[]): ComodoDoPrograma[] {
  const sala = comodos.find((c) => c.uso === 'salaDeEstar')
  if (sala === undefined) return [...comodos]
  const idealMaximo = Math.floor(sala.ideal * ANEXO_NA_SALA)
  return comodos.map((c) => {
    if (!ANEXOS_DE_TRABALHO.has(c.uso) || (c.ideal <= idealMaximo && c.teto <= sala.teto)) return c
    const minima = areaMinima(c)
    return { ...c, ideal: Math.max(minima, Math.min(c.ideal, idealMaximo)), teto: Math.max(minima, Math.min(c.teto, sala.teto)) }
  })
}

function sobraDe(comodos: readonly ComodoDoPrograma[], tipo: TipoDeCasa, epoca: Epoca, padrao: PadraoDaZona, casas: number, opcoes: OpcoesResolvidas): SobraDoPrograma {
  const descoberta = Math.max(0, casas - corredorEstimado(casas, opcoes) - soma(comodos, (c) => c.teto))
  const avisa = descoberta > 0 && descoberta > (casas * opcoes.sobraQueAvisa) / 100
  return { descoberta, avisa, sugestao: avisa ? sugestaoDaSobra(tipo, epoca, padrao) : null }
}

/** Os usos que esticam primeiro (o social e a cozinha); o banheiro, o hall e o corredor nunca esticam. */
const ESTICAM_PRIMEIRO: ReadonlySet<UsoDoComodo> = new Set<UsoDoComodo>(['salaDeEstar', 'cozinha', 'jantar'])
const NUNCA_ESTICAM: ReadonlySet<UsoDoComodo> = new Set<UsoDoComodo>(['banheiro', 'lavabo', 'hall', 'corredor'])

/** O teto calibrado do cômodo (`tetoEsticado` vezes o ideal, nunca abaixo do teto de hoje). */
const tetoEsticado = (c: ComodoDoPrograma, padrao: PadraoDaZona, opcoes: OpcoesResolvidas): number =>
  Math.max(c.teto, Math.min(Math.floor(c.ideal * opcoes.tetoEsticado), faixaDaArea(c.uso, quartoDeCasal(c.variante), padrao)?.[1] ?? Number.POSITIVE_INFINITY))

/** Estica o teto dos cômodos que `qual` escolhe; `null` = nenhum muda (já esticados). */
function esticar(comodos: readonly ComodoDoPrograma[], qual: (c: ComodoDoPrograma) => boolean, padrao: PadraoDaZona, opcoes: OpcoesResolvidas): ComodoDoPrograma[] | null {
  let mudou = false
  const novos = comodos.map((c) => {
    if (NUNCA_ESTICAM.has(c.uso) || !qual(c)) return c
    const teto = tetoEsticado(c, padrao, opcoes)
    if (teto === c.teto) return c
    mudou = true
    return { ...c, teto }
  })
  return mudou ? novos : null
}

/** A próxima repetição de uma linha (P5.2): as que já estão no programa ou na fila, mais uma (o id fica único). */
function repeticaoDe(id: string, ...listas: readonly (readonly ComodoDoPrograma[])[]): number {
  let n = 0
  for (const lista of listas) for (const c of lista) if (c.id === id || c.id.startsWith(`${id}#`)) n += 1
  return n + 1
}

/** A casa ainda ganha quarto na sobra: pelos quartos (`quartosNaSobra`, a casa com quintal) ou pelos privados. */
function faltaQuartoNaSobra(comodos: readonly ComodoDoPrograma[], tabela: TabelaDaRiqueza): boolean {
  if (tabela.quartosNaSobra !== undefined) return comodos.filter((c) => c.uso === 'quarto').length < tabela.quartosNaSobra
  return comodos.filter((c) => c.lugar === 'privado').length < (tabela.privadosNaSobra ?? 0)
}

/**
 * O cômodo a mais da sobra (P5.2): o quarto até `quartosNaSobra` (ou `privadosNaSobra`), depois a despensa até
 * `DESPENSAS_ATE`; `null` = nenhum.
 */
function comodoDaSobra(comodos: readonly ComodoDoPrograma[], fila: readonly ComodoDoPrograma[], tabela: TabelaDaRiqueza, epoca: Epoca, padrao: PadraoDaZona, opcoes: OpcoesResolvidas, semOpcionais: boolean): ComodoDoPrograma | null {
  const quarto = tabela.quartoAMais
  if (quarto === undefined) return null
  if (faltaQuartoNaSobra(comodos, tabela)) {
    const c = resolver(quarto, epoca, padrao, opcoes, true, repeticaoDe(quarto.id, comodos, fila))
    if (c !== null) return c
  }
  // A despensa a mais é opcional: com os opcionais fora pelo banheiro, a sobra não a põe de volta.
  if (semOpcionais) return null
  if (comodos.filter((c) => c.uso === 'despensa').length >= (tabela.despensasNaSobra ?? DESPENSAS_ATE)) return null
  return resolver(DESPENSA_A_MAIS, epoca, padrao, opcoes, true, repeticaoDe(DESPENSA_A_MAIS.id, comodos, fila))
}

/** A tabela da casa manda o resto do lote para o quintal do fundo (`quintalNaSobra`, decisão do dono de 19/12). */
export function temQuintalNaSobra(p: Pick<ProgramaDaCasa, 'tipo' | 'padrao'>): boolean {
  return PROGRAMAS[p.tipo].riquezas[p.padrao]?.quintalNaSobra === true
}

/** O quintal da sobra com `area` casas: o teto é a área dele (é o resto do lote, não cômodo de morar). */
export function quintalDaSobra(p: Pick<ProgramaDaCasa, 'epoca' | 'padrao'>, area: number, opcoesParciais: OpcoesDaPlanta = {}): ComodoDoPrograma | null {
  const q = resolver(QUINTAL_DA_SOBRA, p.epoca, p.padrao, opcoesDaPlanta(opcoesParciais), true)
  return q === null ? null : { ...q, teto: Math.max(q.teto, area) }
}

/**
 * O próximo passo do crescimento, na ordem do P5.2 (18/12): o próximo cômodo que não é anexo (os quartos a mais até
 * `quartosAte`, a lista); UM anexo de trabalho do crescimento que cabe; a SOBRA vira cômodos (`comodoDaSobra`: mais
 * quartos, depois mais despensas; na casa com `quintalNaSobra`, o que a riqueza não aceita vira o quintal do fundo, no
 * gerador); só então o teto da sala, da cozinha e do jantar e o dos outros vão ao `tetoEsticado`
 * (no padrão, 1,5, nada estica). `null` = acabou (a área que falta vira a sobra que avisa).
 */
function proximoPasso(comodos: readonly ComodoDoPrograma[], fila: readonly ComodoDoPrograma[], casas: number, tabela: TabelaDaRiqueza, epoca: Epoca, padrao: PadraoDaZona, opcoes: OpcoesResolvidas, semOpcionais: boolean): { comodos: ComodoDoPrograma[]; fila: ComodoDoPrograma[] } | null {
  const k = fila.findIndex((c) => !ANEXOS_DE_TRABALHO.has(c.uso))
  if (k >= 0) return { comodos: [...comodos, fila[k]], fila: fila.filter((_, i) => i !== k) }
  const temAnexo = comodos.some((c) => c.doCrescimento && ANEXOS_DE_TRABALHO.has(c.uso))
  const anexo = temAnexo ? undefined : fila.find((c) => anexoCabe(comodos, c, casas, opcoes))
  if (anexo !== undefined) return { comodos: [...comodos, anexo], fila: [] }
  const daSobra = comodoDaSobra(comodos, fila, tabela, epoca, padrao, opcoes, semOpcionais)
  if (daSobra !== null) return { comodos: [...comodos, daSobra], fila: [...fila] }
  const sociais = esticar(comodos, (c) => ESTICAM_PRIMEIRO.has(c.uso), padrao, opcoes)
  if (sociais !== null) return { comodos: sociais, fila: [...fila] }
  const resto = esticar(comodos, () => true, padrao, opcoes)
  return resto === null ? null : { comodos: resto, fila: [] }
}

/** Quem sai ao encolher: o índice de um cômodo, todos os opcionais de uma vez, ou ninguém (`null`). */
type QuemSai = { readonly k: number } | 'opcionais' | null

/** O lote médio ou rico deste tamanho para cima pede dois quartos (segundo conselho dos cômodos, 24/12/2026, item 2). */
const DOIS_QUARTOS_DE = 200
export const pedeDoisQuartos = (padrao: PadraoDaZona, casas: number): boolean => padrao !== 'pobre' && casas >= DOIS_QUARTOS_DE

/** Se o programa ficou com menos quartos do que o lote dele pede: é falta na régua, e o gerador não encolhe até ali. */
export const faltaQuarto = (p: Pick<ProgramaDaCasa, 'tipo' | 'padrao' | 'casas' | 'comodos'>): boolean =>
  p.tipo !== 'umComodo' && pedeDoisQuartos(p.padrao, p.casas) && p.comodos.filter((c) => c.uso === 'quarto').length < 2

/** O programa com um quarto só, o do casal, e sem outro a caminho: a casa que completa a tela a que faltam plantas. */
export function comUmQuartoSo(p: ProgramaDaCasa): ProgramaDaCasa {
  const primeiro = p.comodos.findIndex((c) => c.uso === 'quarto')
  const sai = (c: ComodoDoPrograma, k: number): boolean => c.uso === 'quarto' && k !== primeiro
  const saiu = p.comodos.filter((c, k) => sai(c, k) && !c.doCrescimento)
  return { ...p, comodos: p.comodos.filter((c, k) => !sai(c, k)), proximos: p.proximos.filter((c) => c.uso !== 'quarto'), ficouDeFora: [...p.ficouDeFora, ...saiu], umQuartoSo: true }
}

/**
 * Quem sai ao encolher (§2.2: do fim para o começo; o da entrada fica). Onde o lote pede dois quartos, o segundo só sai
 * depois de todos os outros: os quartos caíam antes da sala de jantar, e a casa do senhor ficava com um. No moderno o banheiro é obrigatório antes dos
 * opcionais (19/12): quando a vez é dele e há opcional na casa ou na fila (`maisOpcionais`), saem antes TODOS os
 * opcionais. Sem opcional, a casa pobre o perde (o plano, §7: "o banheiro da casa pobre moderna é o último da base:
 * sem lugar para ele, sai primeiro"); a média e a rica nunca: sai o último cômodo antes dele.
 */
/** O lote deste tamanho para cima tem lugar para o banheiro da casa pobre moderna (24/12/2026): ele não sai mais. */
const POBRE_COM_BANHEIRO_DE = 100
/** A sala, a cozinha e o último quarto ficam: sem um deles não é casa (24/12/2026). A casa de um cômodo só tem a sala. */
function ficaSempre(comodos: readonly ComodoDoPrograma[], k: number): boolean {
  const { uso } = comodos[k]
  if (k === 0 || uso === 'salaDeEstar' || uso === 'cozinha') return true
  return uso === 'quarto' && comodos.some((c) => c.uso === 'cozinha') && comodos.filter((c) => c.uso === 'quarto').length === 1
}

function quemSai(comodos: readonly ComodoDoPrograma[], maisOpcionais: boolean, epoca: Epoca, padrao: PadraoDaZona, casas: number): QuemSai {
  // Do fim para o começo; onde o lote pede dois quartos, o segundo só sai depois de todos os outros.
  const podem = comodos.map((_, k) => k).filter((k) => k > 0 && !ficaSempre(comodos, k))
  const segundo = pedeDoisQuartos(padrao, casas) && comodos.filter((c) => c.uso === 'quarto').length === 2
  const fila = segundo ? [...podem.filter((k) => comodos[k].uso === 'quarto'), ...podem.filter((k) => comodos[k].uso !== 'quarto')] : podem
  const ultimo = fila.at(-1)
  if (ultimo === undefined) return null
  if (epoca !== 'moderno' || comodos[ultimo].uso !== 'banheiro') return { k: ultimo }
  if (maisOpcionais || comodos.some(ehOpcional)) return 'opcionais'
  if (padrao === 'pobre' && casas < POBRE_COM_BANHEIRO_DE) return { k: ultimo }
  const k = fila.filter((i) => comodos[i].uso !== 'banheiro').at(-1)
  return k === undefined ? null : { k }
}

/**
 * O programa de cômodos da casa (§2.2): `null` quando o tipo não serve a esta época e riqueza.
 * 1. `trocas`: o último `sai` dá lugar ao `entra` do crescimento, antes de encolher.
 * 2. Encolhe: a base sai do fim para o começo enquanto a soma dos mínimos vezes a `circulacao` não cabe (o primeiro
 *    cômodo, o da entrada, fica sempre).
 * 3. Cresce: enquanto a soma dos tetos mais o corredor estimado não cobre a casa, o próximo passo (`proximoPasso`: os
 *    quartos a mais, o resto da lista, o teto social esticado, um anexo, o resto esticado); o anexo fica na medida da sala.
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
  const dadas = opcoesDaPlanta(opcoesParciais)
  // O cômodo da casa de um cômodo é a casa quase toda: o teto dele é o da faixa do uso.
  const opcoes = tipo === 'umComodo' ? { ...dadas, tetoPeloIdeal: FAIXAS_DA_PLANTA.tetoPeloIdeal.maximo } : dadas
  const casas = Math.max(0, Math.floor(casasLivres))
  const tamanho = riquezaDoTamanho(padrao, casas)
  const baseLinhas = [...tabela.base]
  let crescimento = [...tabela.crescimento]
  for (const t of trocas) {
    const entra = crescimento.find((l) => l.uso === t.entra)
    const k = baseLinhas.map((l, i) => ({ l, i })).filter(({ l }) => l.uso === t.sai && (t.sai !== 'quarto' || !quartoDeCasal(l.variante[epoca] ?? ''))).pop()?.i
    if (entra === undefined || k === undefined) continue
    baseLinhas[k] = entra
    crescimento = crescimento.filter((l) => l !== entra)
  }
  let base = baseLinhas.map((l) => resolver(l, epoca, tamanho, opcoes, false)).filter((c): c is ComodoDoPrograma => c !== null)
  const ficouDeFora: ComodoDoPrograma[] = []
  const opcionalNoCrescimento = crescimento.some((l) => {
    const c = resolver(l, epoca, tamanho, opcoes, true)
    return c !== null && ehOpcional(c)
  })
  let semOpcionais = false
  while (base.length > 1 && soma(base, areaMinima) * opcoes.circulacao > casas) {
    const sai = quemSai(base, !semOpcionais && opcionalNoCrescimento, epoca, padrao, casas)
    if (sai === null) break
    if (sai === 'opcionais') {
      semOpcionais = true
      ficouDeFora.push(...base.filter(ehOpcional))
      base = base.filter((c) => !ehOpcional(c))
      continue
    }
    ficouDeFora.push(...base.splice(sai.k, 1))
  }
  const quartos = base.filter((c) => c.uso === 'quarto').length
  const crescimentoQueVale = filaDoCrescimento(tabela, crescimento, quartos, epoca, tamanho, opcoes).filter((c) => !semOpcionais || !ehOpcional(c))
  let fila = naMedidaDaSala([...base, ...crescimentoQueVale]).slice(base.length, base.length + TETO_DE_COMODOS)
  let comodos = naMedidaDaSala(base)
  const corredor = corredorEstimado(casas, opcoes)
  while (comodos.length < TETO_DE_COMODOS && soma(comodos, (c) => c.teto) + corredor < casas) {
    const passo = proximoPasso(comodos, fila, casas, tabela, epoca, tamanho, opcoes, semOpcionais)
    if (passo === null) break
    comodos = passo.comodos
    fila = passo.fila
  }
  const sobra = sobraDe(comodos, tipo, epoca, padrao, casas, opcoes)
  return semOpcionais
    ? { tipo, epoca, padrao, casas, comodos, proximos: fila, ficouDeFora, sobra, semOpcionais }
    : { tipo, epoca, padrao, casas, comodos, proximos: fila, ficouDeFora, sobra }
}

/**
 * Os anexos de trabalho que a casa ainda não tem e o terreno dela aceita, na ordem da tabela: quem vai ao fundo do quintal
 * quando a casa não enche metade do lote (`anexoNoQuintal.ts`, 24/12/2026).
 */
export function anexosParaOQuintal(p: ProgramaDaCasa, opcoesParciais: OpcoesDaPlanta = {}): ComodoDoPrograma[] {
  const opcoes = opcoesDaPlanta(opcoesParciais)
  const riqueza = riquezaDoTamanho(p.padrao, p.casas)
  const saida: ComodoDoPrograma[] = []
  for (const l of PROGRAMAS[p.tipo].riquezas[p.padrao]?.crescimento ?? []) {
    const c = ANEXOS_DE_TRABALHO.has(l.uso) ? resolver(l, p.epoca, riqueza, opcoes, true) : null
    if (c === null || !anexoCabe([...p.comodos, ...saida], c, p.casas, opcoes)) continue
    saida.push(...naMedidaDaSala([...p.comodos, c]).slice(-1))
  }
  return saida
}

/** A parte dos tetos do programa que a casa enche num terreno grande demais para ela. */
const PARTE_DOS_TETOS = 0.67

/**
 * Quantas casas construídas o lote pede (24/12/2026, o conselho dos cômodos, item 13): metade dele, para o quintal não passar
 * da casa. A casa pobre num terreno enorme (31x15) não tem cômodo para tanto: dela se pede que quase encha os tetos.
 */
export function casaQueOLotePede(p: Pick<ProgramaDaCasa, 'casas' | 'comodos'>): number {
  const tetos = p.comodos.reduce((s, c) => s + (c.uso === 'quintal' ? 0 : c.teto), 0)
  return Math.min(Math.ceil(p.casas / 2), Math.floor(PARTE_DOS_TETOS * tetos))
}

/** O programa com mais um cômodo, o próximo da fila (o gerador cresce quando a faixa passa dos tetos); `null` = acabou. */
export function crescerOPrograma(p: ProgramaDaCasa, opcoesParciais: OpcoesDaPlanta = {}): ProgramaDaCasa | null {
  const opcoes = opcoesDaPlanta(opcoesParciais)
  const tabela = PROGRAMAS[p.tipo].riquezas[p.padrao]
  if (p.comodos.length >= TETO_DE_COMODOS || tabela === undefined) return null
  const passo = proximoPasso(p.comodos, p.proximos, p.casas, p.umQuartoSo === true ? { ...tabela, quartosNaSobra: 1 } : tabela, p.epoca, riquezaDoTamanho(p.padrao, p.casas), opcoes, p.semOpcionais === true)
  if (passo === null) return null
  return { ...p, comodos: passo.comodos, proximos: passo.fila, sobra: sobraDe(passo.comodos, p.tipo, p.epoca, p.padrao, p.casas, opcoes) }
}

/** O programa sem nenhum cômodo opcional (`ehOpcional`): os da base ficam de fora, e os da fila somem. */
export function semOsOpcionais(p: ProgramaDaCasa, opcoesParciais: OpcoesDaPlanta = {}): ProgramaDaCasa {
  const comodos = p.comodos.filter((c) => !ehOpcional(c))
  const daBase = p.comodos.filter((c) => ehOpcional(c) && !c.doCrescimento)
  const proximos = p.proximos.filter((c) => !ehOpcional(c))
  return { ...p, comodos, proximos, ficouDeFora: [...p.ficouDeFora, ...daBase], semOpcionais: true, sobra: sobraDe(comodos, p.tipo, p.epoca, p.padrao, p.casas, opcoesDaPlanta(opcoesParciais)) }
}

/**
 * O programa com um cômodo a menos (o gerador encolhe quando não acha arrumação), escolhido por `quemSai`: o último; no
 * moderno, na vez do banheiro, todos os opcionais antes (os da base vão a `ficouDeFora`, os da fila somem, e o
 * programa fica `semOpcionais`). O da entrada fica. `null` = não há quem tirar.
 */
export function encolherOPrograma(p: ProgramaDaCasa, opcoesParciais: OpcoesDaPlanta = {}): ProgramaDaCasa | null {
  const opcoes = opcoesDaPlanta(opcoesParciais)
  const sai = quemSai(p.comodos, p.proximos.some(ehOpcional), p.epoca, p.padrao, p.casas)
  if (sai === null) return null
  if (sai === 'opcionais') return semOsOpcionais(p, opcoesParciais)
  const fora = p.comodos[sai.k]
  const comodos = p.comodos.filter((_, i) => i !== sai.k)
  const proximos = fora.doCrescimento ? [fora, ...p.proximos] : p.proximos
  const ficouDeFora = fora.doCrescimento ? p.ficouDeFora : [...p.ficouDeFora, fora]
  return { ...p, comodos, proximos, ficouDeFora, sobra: sobraDe(comodos, p.tipo, p.epoca, p.padrao, p.casas, opcoes) }
}
