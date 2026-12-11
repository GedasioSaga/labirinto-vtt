import { DANO_MAX, NOME_DO_SELO_MAX, TURNOS_DO_SELO_MAX } from '../../combate'
import { ATRIBUTO_MAX, CASAS_MAX, CD_MAX, type CustoEmItem, type EvolucaoDaMecanica, type GolpeDaMecanica, ID_DA_PASSIVA_MAX, ITENS_POR_USO_MAX, type MecanicaV2, type ReacaoDaMecanica, REGRA_DE_PARTIDA, type RegraQuePoeCondicao, TESTE_DO_TIPO_DE_PARTIDA, type TesteDoTipo, type TipoComRegra, type TipoQueBate, type TipoQueCausa, TIPOS_QUE_BATEM, TIPOS_QUE_CAUSAM } from './tipos'
import { aindaNaoRoda, inteiro, lista, registro, soChaves, texto, torta, umDe } from './leitor'
import { categoriaDoTeste, cd } from './leituraDoAlvoEDoTeste'
import { golpeQueVale } from './versoes'

/** A leitura do custo em item, da reação, do tipo do golpe (versão 4) e da evolução. */

/** Fase 5: o item da mochila que cada uso gasta (pelo nome; o `itemId` do Acervo conta junto). */
export function custoEmItemDaPeca(valor: unknown): CustoEmItem {
  const peca = registro(valor, 'custo em item')
  soChaves(peca, ['nome', 'itemId', 'quantos'], 'custo em item')
  const lido: CustoEmItem = { nome: texto(peca.nome, NOME_DO_SELO_MAX, 'o item que gasta'), quantos: inteiro(peca.quantos ?? 1, 1, ITENS_POR_USO_MAX, 'quantos itens por uso') }
  if (peca.itemId !== undefined) lido.itemId = texto(peca.itemId, NOME_DO_SELO_MAX * 2, 'o id do item')
  return lido
}

/** Teto de atributos da reação que rola (o maior modificador entre eles). */
export const ATRIBUTOS_DA_REACAO_MAX = 4
/** Teto do "devolve dividido por" (2 = metade). */
export const DEVOLVE_DIVIDIDO_MAX = 3

function defesaDaReacao(valor: unknown): ReacaoDaMecanica['defesa'] {
  const onde = 'defesa da reação'
  const peca = registro(valor, onde)
  const tipo = umDe(peca.tipo, ['anula', 'fica', 'rola', 'nenhuma'] as const, onde)
  switch (tipo) {
    case 'anula':
    case 'nenhuma':
      soChaves(peca, ['tipo'], onde)
      return { tipo }
    case 'fica':
      soChaves(peca, ['tipo', 'porcento'], onde)
      return { tipo, porcento: inteiro(peca.porcento, 1, 99, 'a parte do dano que fica (%)') }
    case 'rola': {
      soChaves(peca, ['tipo', 'atributos', 'anulaCom'], onde)
      const atributos = lista(peca.atributos, ATRIBUTOS_DA_REACAO_MAX, 'atributos da reação').map((atributo, indice) => texto(atributo, ATRIBUTO_MAX, `atributo ${indice + 1} da reação`))
      if (atributos.length === 0) torta('a reação que rola o dado precisa de um atributo')
      return { tipo, atributos, anulaCom: inteiro(peca.anulaCom, 1, CD_MAX, 'o total que anula') }
    }
  }
}

/** Fase 4: a técnica no lugar da reação. Devolver por fórmula fica para depois (o motor só divide o que ficou). */
export function reacaoDaPeca(valor: unknown): ReacaoDaMecanica {
  const peca = registro(valor, 'reação')
  soChaves(peca, ['defesa', 'devolve', 'curaDoQueChegava', 'valeContra', 'soOMestre'], 'reação')
  const lida: ReacaoDaMecanica = { defesa: defesaDaReacao(peca.defesa) }
  if (peca.devolve !== undefined) {
    const devolve = registro(peca.devolve, 'devolve')
    if ('formula' in devolve) aindaNaoRoda('devolver dano por fórmula')
    soChaves(devolve, ['divididoPor'], 'devolve')
    lida.devolve = { divididoPor: inteiro(devolve.divididoPor, 1, DEVOLVE_DIVIDIDO_MAX, 'devolve dividido por') }
  }
  if (peca.curaDoQueChegava !== undefined) lida.curaDoQueChegava = inteiro(peca.curaDoQueChegava, 1, 100, 'a cura do dano que chegava (%)')
  if (peca.valeContra !== undefined) {
    const contra = lista(peca.valeContra, 2, 'vale contra').map((item) => umDe(item, ['overload', 'surpresa'] as const, 'vale contra'))
    if (new Set(contra).size !== contra.length) torta('vale contra repetido')
    lida.valeContra = contra
  }
  if (peca.soOMestre !== undefined) {
    if (peca.soOMestre !== true) torta('só o mestre só aceita "sim"')
    lida.soOMestre = true
  }
  // A reação que rola resolve pelo dado (anula ou toma inteiro): o motor ainda não devolve nem cura nela.
  if (lida.defesa.tipo === 'rola' && (lida.devolve !== undefined || lida.curaDoQueChegava !== undefined)) aindaNaoRoda('devolver ou curar na reação que rola o dado')
  return lida
}

/** As regras da reação com o resto (seção 2 do SISTEMA): uma pede a outra; o selo em quem atacou só existe nela. */
export function conferirReacao(mecanica: Pick<MecanicaV2, 'uso' | 'reacao' | 'efeitos' | 'pecas'>): void {
  const deReacao = mecanica.uso === 'reacao' || mecanica.uso === 'ativaOuReacao'
  if (mecanica.reacao !== undefined && !deReacao) torta('a reação montada precisa de "Quando usa": no lugar da reação')
  // P10 (migração das habilidades): o rebate já diz o que a técnica faz com o golpe (quem reage não o toma, e ele volta).
  const rebate = (mecanica.pecas ?? []).some((peca) => peca.tipo === 'devolve' && peca.doQueChega !== undefined)
  // M3 (rodada 2): o Reage como sempre também diz: as saídas de partida de toda técnica de reação (uma coisa, um lugar: sem a defesa montada).
  const comoSempre = (mecanica.pecas ?? []).some((peca) => peca.tipo === 'reageComoSempre')
  if (comoSempre && mecanica.reacao !== undefined) torta('o Reage como sempre não junta com a defesa montada (cada um diz o que a técnica faz com o golpe)')
  if (deReacao && mecanica.reacao === undefined && !rebate && !comoSempre) torta('"no lugar da reação" precisa dizer o que a técnica faz com o golpe')
  if (!deReacao && mecanica.efeitos.some((efeito) => efeito.tipo === 'selo' && efeito.em === 'atacante')) torta('selo em quem atacou só vale na técnica de reação')
  // Só no lugar da reação, a técnica nunca roda na vez: efeito da vez nela não faria nada (só o selo em quem atacou e o lembrete à mão).
  if (mecanica.uso === 'reacao' && mecanica.efeitos.some((efeito) => !(efeito.tipo === 'aMao' || (efeito.tipo === 'selo' && efeito.em === 'atacante')))) aindaNaoRoda('efeito da vez numa técnica só de reação')
}

// ─── Leitura da versão 4: o tipo do golpe ───────────────────────────────────

/** O teste do "com teste": o atributo e a CD, como no teste da técnica. */
export function testeDoTipo(valor: unknown, onde: string): TesteDoTipo {
  const ondeDoTeste = `${onde} (teste)`
  const peca = registro(valor, ondeDoTeste)
  soChaves(peca, ['atributo', 'cd', 'contra'], ondeDoTeste)
  return { atributo: texto(peca.atributo, ATRIBUTO_MAX, `${ondeDoTeste} (atributo)`), cd: cd(peca.cd), ...categoriaDoTeste(peca.contra, ondeDoTeste) }
}

/** Quando pega e por quantas vezes; o que faltar vem da regra de partida do tipo. O teste só existe no "com teste". */
function regraQuePoeCondicao(peca: Record<string, unknown>, partida: RegraQuePoeCondicao, onde: string): RegraQuePoeCondicao {
  const quando = umDe(peca.quando ?? partida.quando, ['sempre', 'teste', 'soTipo'] as const, `${onde} (quando pega)`)
  const lida: RegraQuePoeCondicao = { quando, vezes: inteiro(peca.vezes ?? partida.vezes, 1, TURNOS_DO_SELO_MAX, `${onde} (vezes)`) }
  if (quando === 'teste') lida.teste = testeDoTipo(peca.teste ?? partida.teste ?? TESTE_DO_TIPO_DE_PARTIDA, onde)
  else if (peca.teste !== undefined) torta(`${onde}: o teste só vale no "com teste"`)
  // Versão 7 (§1 linha 8): "Só o que o tipo diz"; o "só dá o nome" não põe condição, então não tem o que cortar.
  if (peca.soOQueOTipoDiz !== undefined) {
    if (peca.soOQueOTipoDiz !== true) torta(`${onde} (só o que o tipo diz): só "sim"`)
    if (quando === 'soTipo') torta(`${onde}: o "só o que o tipo diz" não vale no "só dá o nome", que não põe condição`)
    lida.soOQueOTipoDiz = true
  }
  return lida
}

/** As chaves da regra de todo tipo que põe condição (`RegraQuePoeCondicao`), para o `soChaves` de cada tipo. */
const CHAVES_DA_REGRA_QUE_POE: readonly string[] = ['quando', 'teste', 'vezes', 'soOQueOTipoDiz']

/** O HP ou o SP por vez. Sangrando e Queimando tiram pelo nome se a peça não disser, então neles e no Choque o mínimo é 1. */
function porVezDoTipo(peca: Record<string, unknown>, partida: number, minimo: 0 | 1, onde: string): number {
  return inteiro(peca.porVez ?? partida, minimo, DANO_MAX, `${onde} (por vez)`)
}

/** A peça de um tipo: `tipo` e `regra` (sem `regra` = a de partida). */
function pecaDoTipo(valor: unknown, onde: string): { peca: Record<string, unknown>; regra: Record<string, unknown> } {
  const peca = registro(valor, onde)
  soChaves(peca, ['tipo', 'regra'], onde)
  return { peca, regra: registro(peca.regra ?? {}, `${onde} (regra)`) }
}

/** Como o golpe bate: Impacto, Cortante ou Perfurante. */
function tipoQueBate(valor: unknown): TipoComRegra<TipoQueBate> {
  const { peca, regra } = pecaDoTipo(valor, 'como o golpe bate')
  const tipo = umDe(peca.tipo, TIPOS_QUE_BATEM, 'como o golpe bate')
  const onde = `o golpe ${tipo}`
  switch (tipo) {
    case 'impacto': {
      soChaves(regra, [...CHAVES_DA_REGRA_QUE_POE, 'casas'], onde)
      const partida = REGRA_DE_PARTIDA.impacto
      return { tipo, regra: { ...regraQuePoeCondicao(regra, partida, onde), casas: inteiro(regra.casas ?? partida.casas, 0, CASAS_MAX, `${onde} (casas que empurra)`) } }
    }
    case 'cortante': {
      soChaves(regra, [...CHAVES_DA_REGRA_QUE_POE, 'porVez'], onde)
      const partida = REGRA_DE_PARTIDA.cortante
      return { tipo, regra: { ...regraQuePoeCondicao(regra, partida, onde), porVez: porVezDoTipo(regra, partida.porVez, 1, onde) } }
    }
    case 'perfurante':
      soChaves(regra, ['porcento'], onde)
      return { tipo, regra: { porcento: inteiro(regra.porcento ?? REGRA_DE_PARTIDA.perfurante.porcento, 1, 100, `${onde} (% que passa o Escudo)`) } }
  }
}

/** O que o golpe causa: uma condição por tipo (o Outro com o nome do mestre). */
function tipoQueCausa(valor: unknown, indice: number): TipoComRegra<TipoQueCausa> {
  const { peca, regra } = pecaDoTipo(valor, `o que o golpe causa ${indice + 1}`)
  const tipo = umDe(peca.tipo, TIPOS_QUE_CAUSAM, `o que o golpe causa ${indice + 1}`)
  const onde = `o golpe de ${tipo}`
  switch (tipo) {
    case 'queimadura':
    case 'choque': {
      soChaves(regra, [...CHAVES_DA_REGRA_QUE_POE, 'porVez'], onde)
      const partida = REGRA_DE_PARTIDA[tipo]
      return { tipo, regra: { ...regraQuePoeCondicao(regra, partida, onde), porVez: porVezDoTipo(regra, partida.porVez, 1, onde) } }
    }
    case 'veneno': {
      soChaves(regra, [...CHAVES_DA_REGRA_QUE_POE, 'porVez'], onde)
      const partida = REGRA_DE_PARTIDA.veneno
      return { tipo, regra: { ...regraQuePoeCondicao(regra, partida, onde), porVez: porVezDoTipo(regra, partida.porVez, 0, onde) } }
    }
    case 'congelamento': {
      soChaves(regra, [...CHAVES_DA_REGRA_QUE_POE, 'casas'], onde)
      const partida = REGRA_DE_PARTIDA.congelamento
      return { tipo, regra: { ...regraQuePoeCondicao(regra, partida, onde), casas: inteiro(regra.casas ?? partida.casas, 1, CASAS_MAX, `${onde} (casas a menos no alcance)`) } }
    }
    case 'cegueira':
      soChaves(regra, [...CHAVES_DA_REGRA_QUE_POE], onde)
      return { tipo, regra: regraQuePoeCondicao(regra, REGRA_DE_PARTIDA.cegueira, onde) }
    case 'enfraquecer': {
      soChaves(regra, [...CHAVES_DA_REGRA_QUE_POE, 'forca', 'dano'], onde)
      const partida = REGRA_DE_PARTIDA.enfraquecer
      const forca = inteiro(regra.forca ?? partida.forca, 0, DANO_MAX, `${onde} (Força a menos)`)
      return { tipo, regra: { ...regraQuePoeCondicao(regra, partida, onde), forca, dano: inteiro(regra.dano ?? partida.dano, 0, DANO_MAX, `${onde} (Dano a menos)`) } }
    }
    case 'outro': {
      soChaves(regra, [...CHAVES_DA_REGRA_QUE_POE, 'nome', 'porVez'], onde)
      const partida = REGRA_DE_PARTIDA.outro
      const nome = texto(regra.nome ?? partida.nome, NOME_DO_SELO_MAX, `${onde} (nome da condição)`)
      return { tipo, regra: { ...regraQuePoeCondicao(regra, partida, onde), nome, porVez: porVezDoTipo(regra, partida.porVez, 0, onde) } }
    }
  }
}

/**
 * Versão 4: o tipo do golpe, lido como escolha. Vale só no golpe da vez em quem não é aliado (a ajuda
 * não tem tipo); o Perfurante precisa de dano e fica só aqui (não também no dano). Sem tipo nenhum =
 * `undefined`. O teto de 3 condições no mesmo golpe (tipo e Efeitos somados, sem repetir o nome) é
 * conferido quando o motor monta as peças (`pecasParaOMotor`), pela mesma leitura das peças.
 */
export function golpeDaPeca(valor: unknown, mecanica: Pick<MecanicaV2, 'alvo' | 'uso' | 'dano'>): GolpeDaMecanica | undefined {
  const peca = registro(valor, 'tipo do golpe')
  soChaves(peca, ['bate', 'causa'], 'tipo do golpe')
  const lido: GolpeDaMecanica = {}
  if (peca.bate !== undefined) lido.bate = tipoQueBate(peca.bate)
  if (peca.causa !== undefined) {
    const causa = lista(peca.causa, TIPOS_QUE_CAUSAM.length, 'o que o golpe causa').map(tipoQueCausa)
    if (new Set(causa.map((item) => item.tipo)).size !== causa.length) torta('o mesmo tipo duas vezes no que o golpe causa')
    lido.causa = causa
  }
  const golpe = golpeQueVale(lido)
  if (golpe === undefined) return undefined
  if (mecanica.alvo.quem === 'aliados' || mecanica.alvo.quem === 'si') torta('o tipo do golpe não vale em aliado nem em quem usa')
  if (mecanica.uso === 'reacao') torta('o tipo do golpe não vale na técnica só de reação')
  if (golpe.bate?.tipo === 'perfurante') {
    if (mecanica.dano === undefined) torta('o golpe perfurante precisa de dano')
    if (mecanica.dano.perfurante === true || mecanica.dano.perfuracao !== undefined) torta('o perfurante fica só no tipo do golpe, não também no dano')
  }
  return golpe
}

/** P12 (migração das habilidades): a passiva pedida para evoluir (o id dela) e o "volta depois do Overload"; vazio = torto. */
export function evolucaoLida(valor: unknown): EvolucaoDaMecanica {
  const peca = registro(valor, 'evolução')
  soChaves(peca, ['pedeOSeloDe', 'voltaDepoisDoOverload'], 'evolução')
  const lida: EvolucaoDaMecanica = {}
  if (peca.pedeOSeloDe !== undefined) lida.pedeOSeloDe = texto(peca.pedeOSeloDe, ID_DA_PASSIVA_MAX, 'a passiva que a evolução pede').trim()
  if (peca.voltaDepoisDoOverload !== undefined) {
    if (peca.voltaDepoisDoOverload !== true) torta('o "volta depois do Overload" da evolução é sim ou ausente')
    lida.voltaDepoisDoOverload = true
  }
  if (lida.pedeOSeloDe === undefined && lida.voltaDepoisDoOverload === undefined) torta('a evolução da mecânica precisa pedir a passiva ou voltar depois do Overload')
  return lida
}
