import type { PessoaDoCenso } from './censo'

/*
 * O OFÍCIO COMBINA COM A PESSOA (Cidade viva, B5): o censo sorteia o ofício do uso da zona sem olhar quem é, e saía "Caetano,
 * costureira". Aqui a palavra vai para a forma dele ou dela, depois do sorteio: a ordem e a conta dos sorteios não mudam, então o
 * nome, o rosto e o ofício de cada pessoa seguem os mesmos.
 *
 * O ofício guardado de quem o grupo já conhece é o do dia em que falaram, e antes do B5 ele podia não combinar: as telas o leem por
 * `oficioNaTela`. O arquivo não muda. O que não está na lista serve aos dois ("estudante").
 */

/** `[dele, dela]`, com as palavras de `TABELA_DOS_USOS` (`zonas.ts`). */
const PARES: readonly (readonly [string, string])[] = [
  // Moradia.
  ['mordomo', 'governanta'], ['camareiro', 'dama de companhia'], ['cocheiro', 'cocheira'], ['preceptor', 'preceptora'], ['jardineiro', 'jardineira'],
  ['cozinheiro do solar', 'cozinheira do solar'], ['catador', 'catadora'], ['lavadeiro', 'lavadeira'], ['curandeiro', 'curandeira'],
  ['menino de recado', 'menina de recado'], ['costureiro', 'costureira'], ['porteiro', 'porteira'], ['aposentado', 'aposentada'],
  ['cuidador de idosos', 'cuidadora de idosos'], ['entregador', 'entregadora'], ['desempregado', 'desempregada'], ['dono de casa', 'dona de casa'],
  // Comércio.
  ['quitandeiro', 'quitandeira'], ['açougueiro', 'açougueira'], ['tecelão', 'tecelã'], ['carregador', 'carregadora'],
  ['vendedor de especiarias', 'vendedora de especiarias'], ['oleiro', 'oleira'], ['vendedor de loja', 'vendedora de loja'], ['repositor', 'repositora'],
  // Porto.
  ['estivador', 'estivadora'], ['pescador', 'pescadora'], ['remendeiro de redes', 'remendeira de redes'], ['marinheiro de folga', 'marinheira de folga'],
  ['vendedor de sal', 'vendedora de sal'], ['barqueiro', 'barqueira'], ['contrabandista (diz que é pescador)', 'contrabandista (diz que é pescadora)'],
  ['operador de guindaste', 'operadora de guindaste'], ['despachante aduaneiro', 'despachante aduaneira'], ['marinheiro', 'marinheira'], ['caminhoneiro', 'caminhoneira'],
  // Obra e parque.
  ['pedreiro', 'pedreira'], ['carpinteiro', 'carpinteira'], ['mestre de obras', 'mestra de obras'], ['canteiro', 'canteira'], ['aguadeiro', 'aguadeira'],
  ['engenheiro civil', 'engenheira civil'], ['armador', 'armadora'], ['vendedor de castanhas', 'vendedora de castanhas'],
  ['tratador de cavalos', 'tratadora de cavalos'], ['pipoqueiro', 'pipoqueira'], ['passeador de cães', 'passeadora de cães'],
  // Indústria.
  ['ferreiro', 'ferreira'], ['curtidor', 'curtidora'], ['tintureiro', 'tintureira'], ['moleiro', 'moleira'], ['vidreiro', 'vidreira'],
  ['fundidor', 'fundidora'], ['cordoeiro', 'cordoeira'], ['operário', 'operária'], ['soldador', 'soldadora'], ['torneiro mecânico', 'torneira mecânica'],
  ['operador de máquina', 'operadora de máquina'], ['técnico de manutenção', 'técnica de manutenção'], ['supervisor de turno', 'supervisora de turno'],
  // Templo.
  ['acólito', 'acólita'], ['peregrino', 'peregrina'], ['coveiro', 'coveira'], ['irmão de caridade', 'irmã de caridade'], ['sineiro', 'sineira'],
  ['mendigo da escadaria', 'mendiga da escadaria'], ['sacristão', 'sacristã'], ['zelador da igreja', 'zeladora da igreja'],
  // Quartel.
  ['ferrador', 'ferradora'], ['cozinheiro do quartel', 'cozinheira do quartel'], ['escrivão da guarda', 'escrivã da guarda'],
  // Campo.
  ['lavrador', 'lavradora'], ['pastor', 'pastora'], ['ceifeiro', 'ceifeira'], ['vaqueiro', 'vaqueira'], ['colhedor de uvas', 'colhedora de uvas'],
  ['servo da gleba', 'serva da gleba'], ['agricultor', 'agricultora'], ['veterinário', 'veterinária'], ['caseiro de sítio', 'caseira de sítio'],
  // Serviço.
  ['escrivão', 'escrivã'], ['cobrador de impostos', 'cobradora de impostos'], ['boticário', 'boticária'], ['mestre-escola', 'mestra-escola'],
  ['pregoeiro', 'pregoeira'], ['carcereiro', 'carcereira'], ['físico', 'física'], ['enfermeiro', 'enfermeira'], ['médico plantonista', 'médica plantonista'],
  ['professor', 'professora'], ['escrivão de polícia', 'escrivã de polícia'], ['investigador', 'investigadora'], ['servidor da prefeitura', 'servidora da prefeitura'],
]

const DELE = new Map([...PARES.map(([dele, dela]) => [dela, dele] as const), ['freira', 'frade'] as const])
const DELA = new Map([...PARES, ['padre', 'freira'] as const])

/** O ofício na forma da pessoa: "costureira" para ela, "costureiro" para ele. */
export function oficioNoGenero(oficio: string, dela: boolean): string {
  return (dela ? DELA : DELE).get(oficio) ?? oficio
}

/**
 * O ofício como o mestre o lê ao lado do nome. `nomeDaFicha`: o da ficha que a pessoa virou; se o mestre deu outro nome a ela, o ofício fica
 * como está guardado, porque só ele sabe quem ela é agora.
 */
export function oficioNaTela(pessoa: Pick<PessoaDoCenso, 'nome' | 'primeiro' | 'dela' | 'oficio'>, nomeDaFicha = ''): string {
  const nome = nomeDaFicha.trim()
  const renomeada = nome !== '' && nome !== pessoa.nome && nome !== pessoa.primeiro
  return renomeada ? pessoa.oficio : oficioNoGenero(pessoa.oficio, pessoa.dela)
}
