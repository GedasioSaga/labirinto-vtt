/*
 * A TABELA DA RÉGUA DO MOBILIAR (22/12/2026, pedido do dono: melhorar o Mobiliar "se realmente melhorar"): cada regra
 * liga, desliga e tem UM valor, e o valor pode mudar por modelo. Os números saem de `docs/design/referencias-casas/`
 * (a `fonte` diz a regra e o arquivo); onde nenhuma referência dá número, a fonte diz "ajustado pelas fotos" (as 30
 * salas de 22/12 julgadas a olho antes da régua). Tudo em casas do catálogo (1 casa = 1,5 m).
 */

/** Os 17 modelos que a régua conhece (`MODELOS_DE_INTERIOR`). A Casa inteira não entra: ela é uma sala por zona. */
export type ModeloDaRegua =
  | 'quarto'
  | 'salaDeEstar'
  | 'cozinha'
  | 'banheiro'
  | 'taverna'
  | 'loja'
  | 'ferraria'
  | 'escritorio'
  | 'delegacia'
  | 'cela'
  | 'templo'
  | 'salaDeRadio'
  | 'hospital'
  | 'deposito'
  | 'estabulo'
  | 'paiol'
  | 'quintal'

export type IdDaRegra =
  | 'foraDoLugar'
  | 'semEssencial'
  | 'assentoSemAlvo'
  | 'cadeiraLongeDaMesa'
  | 'mesaSemAssento'
  | 'costasLonge'
  | 'frenteTapada'
  | 'portaTapada'
  | 'camaNaPorta'
  | 'semCaminho'
  | 'pequenaSolta'
  | 'ocupacaoMinima'
  | 'ocupacaoMaxima'
  | 'maiorVazio'
  | 'mesasEmGrade'
  | 'duasIguais'
  | 'repeticao'
  | 'simetria'

export interface RegraDaRegua {
  /** O que a falta diz, em português simples. */
  readonly nome: string
  readonly ligada: boolean
  readonly valor: number
  /** O que o `valor` e o número da falta medem. */
  readonly unidade: string
  /** Abaixo disto a regra se cala: a sala é pequena demais ou tem peças de menos para ela dizer algo. */
  readonly aPartirDe?: number
  /** O valor de um modelo, quando não é o de todos. */
  readonly porModelo?: Readonly<Partial<Record<ModeloDaRegua, number>>>
  readonly fonte: string
}

export type TabelaDaRegua = Readonly<Record<IdDaRegra, RegraDaRegua>>

export const REGRAS_DA_REGUA: TabelaDaRegua = {
  foraDoLugar: {
    nome: 'peça fora do lugar dela',
    ligada: true,
    valor: 0,
    unidade: 'casas² de peça que não é deste cômodo (acima do valor, falta)',
    fonte: 'como-se-mobilia-um-comodo.md (as peças de cada cômodo); a lista é `comodos.ts`, `LUGAR_DA_FAMILIA`',
  },
  semEssencial: {
    nome: 'falta a peça que diz o que o cômodo é',
    ligada: true,
    valor: 1,
    unidade: 'quantas peças essenciais de cada grupo, no mínimo',
    fonte: 'as arrumações típicas (§2 de cada cômodo); a lista é `comodos.ts`, `ESSENCIAIS`',
  },
  assentoSemAlvo: {
    nome: 'assento que não olha para nada',
    ligada: true,
    valor: 3,
    unidade: 'casas da frente do assento até o que ele olha',
    // Os bancos do templo olham o altar do outro lado da nave, e os da espera do hospital, o balcão do fundo.
    porModelo: { templo: 12, hospital: 8 },
    fonte: 'sala-de-estar.md S3 (assento a 1,5 a 2,5 casas da boca ou da tela) mais meia casa',
  },
  cadeiraLongeDaMesa: {
    nome: 'cadeira longe da mesa',
    ligada: true,
    valor: 0.5,
    unidade: 'casas da cadeira à beira da mesa',
    // As cadeiras de visita ficam atrás da de quem escreve.
    porModelo: { escritorio: 1.3 },
    fonte: 'cozinha.md C-10 (0,25 a 0,5) e objetos-e-paredes.md regra 8 (0 a 0,25)',
  },
  mesaSemAssento: {
    nome: 'mesa de sentar sem assento',
    ligada: true,
    valor: 1,
    unidade: 'assentos colados na mesa, no mínimo',
    fonte: 'objetos-e-paredes.md regra 8 ao contrário: nenhuma referência mostra mesa de comer ou de escrever sem lugar',
  },
  costasLonge: {
    nome: 'costas longe da parede',
    ligada: true,
    valor: 0.25,
    unidade: 'casas das costas do móvel de parede à face dela',
    fonte: 'objetos-e-paredes.md regra 1 (0 a 0,1) e sala-de-estar.md S1 (0 a 0,25); quarto.md Q-1',
  },
  frenteTapada: {
    nome: 'frente do móvel tapada',
    ligada: true,
    valor: 0.35,
    unidade: 'parte da frente livre do móvel ocupada por outro (0 a 1)',
    fonte: 'quarto.md Q-7, cozinha.md C-2 e C-5, banheiro.md B-1 (a fundura de cada móvel é `moveis.ts`, `FRENTE_DO_MOVEL`)',
  },
  portaTapada: {
    nome: 'frente da porta tapada',
    ligada: true,
    valor: 1,
    unidade: 'casas livres para dentro da porta',
    fonte: 'objetos-e-paredes.md regra 2 e como-se-mobilia-um-comodo.md G1',
  },
  camaNaPorta: {
    nome: 'cama na frente da porta',
    ligada: true,
    valor: 2,
    unidade: 'casas livres de cama para dentro da porta',
    // A cela tem 3 casas de fundo: só o arco da porta fica livre. A fila de leitos do hospital enche a parede, porta incluída.
    porModelo: { cela: 1, hospital: 1 },
    fonte: 'quarto.md Q-8 (o arco e mais 1 casa)',
  },
  semCaminho: {
    nome: 'não se chega a pé da porta até a peça',
    ligada: true,
    valor: 0.5,
    unidade: 'largura do caminho, em casas (0,5 casa = 0,75 m)',
    fonte: 'medidas-e-folgas.md §1.1 e §1.2 (passagem de 0,75 a 0,91 m)',
  },
  pequenaSolta: {
    nome: 'coisa pequena solta no meio do chão',
    ligada: true,
    valor: 0.5,
    unidade: 'casas até a parede ou o móvel maior mais perto',
    fonte: 'objetos-e-paredes.md regra 12',
  },
  ocupacaoMinima: {
    nome: 'chão vazio demais',
    ligada: true,
    valor: 0.2,
    unidade: 'parte do chão com móvel (0 a 1)',
    // O depósito: 16 peças por 100 casas na adega de verdade (adega.md §6), de uma casa cada ou menos; o paiol vai com ele.
    // O hospital deixa a volta dos leitos e da mesa de cirurgia livre para a maca passar.
    porModelo: { ferraria: 0.12, templo: 0.12, hospital: 0.12, salaDeRadio: 0.12, quintal: 0.12, taverna: 0.15, loja: 0.15, cela: 0.15, delegacia: 0.15, deposito: 0.15, paiol: 0.15 },
    fonte: 'como-se-mobilia-um-comodo.md G4 (25% a 45%) e a §6 de cada cômodo; ajustado pelas fotos',
  },
  ocupacaoMaxima: {
    nome: 'chão cheio demais',
    ligada: true,
    valor: 0.5,
    unidade: 'parte do chão com móvel (0 a 1)',
    // A cela de 3x3 com beliche é apertada mesmo; no quintal a horta e o canteiro são chão plantado.
    porModelo: { cela: 0.65, quintal: 0.6 },
    fonte: 'como-se-mobilia-um-comodo.md G4 (25% a 45%) e a §6 de cada cômodo; ajustado pelas fotos',
  },
  maiorVazio: {
    nome: 'vazio grande demais num lugar só',
    ligada: true,
    valor: 0.35,
    unidade: 'parte do chão que é um retângulo só sem nada (0 a 1), quando ele passa de 12 casas²',
    // O maior vazio medido num cômodo de morar é 4x3 (E33): até ele, é o giro do cômodo, por menor que a sala seja.
    aPartirDe: 12,
    // A taverna vai até 4x4 (R12); a oficina, o celeiro, o depósito, o hospital e a sala de rádio vivem nas paredes, com o meio livre (O-13).
    porModelo: { taverna: 0.25, ferraria: 0.5, hospital: 0.5, salaDeRadio: 0.5, estabulo: 0.5, quintal: 0.5, deposito: 0.65, paiol: 0.65 },
    fonte: 'o "maior vazio" da §6 de cada cômodo (E33 4x3 em 42 = 0,29; C32 3x3 em 36 = 0,25; R12 4x4 em 208); a parte, ajustada pelas fotos',
  },
  mesasEmGrade: {
    nome: 'mesas iguais em grade',
    ligada: true,
    valor: 0.15,
    unidade: 'casas de desalinho entre mesas iguais (menos que isto na linha e na coluna = grade)',
    fonte: 'objetos-e-paredes.md regra 9',
  },
  duasIguais: {
    nome: 'duas de uma peça que a sala tem uma só',
    ligada: true,
    valor: 1,
    unidade: 'quantas iguais cabem numa sala (a lista é `moveis.ts`, `UMA_POR_SALA`)',
    fonte: 'a foto de 22/12 (duas peças de cozinha iguais ao lado da porta) e as plantas das referências, que têm um fogo e um piano',
  },
  repeticao: {
    nome: 'a mesma peça repetida demais',
    ligada: true,
    valor: 0.6,
    unidade: 'parte dos móveis (sem assento e sem cama) que são do mesmo tipo (0 a 1), com 4 ou mais iguais',
    aPartirDe: 4,
    // O estoque se repete; a sala dos copistas e a repartição são fileiras da mesma mesa.
    porModelo: { deposito: 1, paiol: 1, estabulo: 1, taverna: 0.8, escritorio: 0.8 },
    fonte: 'objetos-e-paredes.md, "Desgaste" (nada é igual); ajustado pelas fotos',
  },
  simetria: {
    nome: 'simetria de vitrine',
    ligada: true,
    valor: 0.95,
    unidade: 'parte dos móveis com par espelhado no eixo da sala (0 a 1), com 6 ou mais móveis',
    aPartirDe: 6,
    // No templo o par dos dois lados da nave é a regra.
    porModelo: { templo: 1 },
    fonte: 'objetos-e-paredes.md, "Uso visível" (alinhado demais diz "loja de móveis"); no rico o par é regra (S10, Q-11)',
  },
}

/** A ordem em que as faltas saem: primeiro a peça errada, depois o uso, a passagem, o espaço e a repetição. */
export const ORDEM_DAS_REGRAS: readonly IdDaRegra[] = [
  'foraDoLugar', 'semEssencial', 'assentoSemAlvo', 'cadeiraLongeDaMesa', 'mesaSemAssento', 'costasLonge', 'frenteTapada', 'portaTapada', 'camaNaPorta',
  'semCaminho', 'pequenaSolta', 'ocupacaoMinima', 'ocupacaoMaxima', 'maiorVazio', 'mesasEmGrade', 'duasIguais', 'repeticao', 'simetria',
]

/** O valor que vale para o modelo: o dele, ou o de todos. */
export function valorDaRegra(regra: RegraDaRegua, modelo: ModeloDaRegua): number {
  return regra.porModelo?.[modelo] ?? regra.valor
}
