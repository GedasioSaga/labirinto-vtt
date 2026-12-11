import type { NumeroSimples } from '../modelo'
import { condicao, type Cru, inteiro, lista, registro, simOuNao, soChaves, texto, torta } from './leitor'
import { ATRIBUTO_DO_DESVIO_MAX, CASAS_DO_INVOCADO_MAX, CONDICOES_AO_NASCER_MAX, type DesvioDoInvocado, type ForcaDoUltra, FORMULA_DA_INVOCACAO_MAX, ID_DO_MOLDE_MAX, IMAGEM_DA_PECA, IMAGEM_DA_PECA_MAX, MOD_DO_DESVIO_MAX, type MoldeDoInvocado, type NumeroDaInvocacao, type PecaInvocacao, POR_USO_MAX, type TamanhoDoInvocado, TECNICAS_DO_MOLDE_MAX, VEZES_DO_INVOCADO_MAX, VEZES_DO_ULTRA_MAX } from './tiposDaInvocacaoEDoDevolve'
import { NOME_CURTO_MAX } from './tipos'
import { PECA_DE_PARTIDA } from './padroes'

/** A leitura da peça Invocação (a da versão 7 e as opções da versão 8). */

/** L2: um número simples da invocação (fixo ou fórmula), como o `numeroSimples` de modelo.ts. */
function numeroSimplesDaInvocacao(valor: unknown, minimo: number, maximo: number, onde: string): NumeroSimples {
  const peca = registro(valor, onde)
  if ('fixo' in peca) {
    soChaves(peca, ['fixo'], onde)
    return { fixo: inteiro(peca.fixo, minimo, maximo, onde) }
  }
  soChaves(peca, ['formula'], onde)
  // A fórmula vazia vale (o editor acabou de trocar para fórmula): sem número, o mestre digita ao colocar.
  return { formula: texto(peca.formula, FORMULA_DA_INVOCACAO_MAX, `${onde} (fórmula)`, true) }
}

/** L2: o número da invocação: o puro da v7 ou o Número da v8 (o `{ fixo }` sozinho volta número puro). */
function numeroDaInvocacao(valor: unknown, minimo: number, maximo: number, onde: string): NumeroDaInvocacao {
  if (typeof valor === 'number') return inteiro(valor, minimo, maximo, onde)
  const peca = registro(valor, onde)
  if (!('porCarga' in peca)) {
    const simples = numeroSimplesDaInvocacao(peca, minimo, maximo, onde)
    return 'fixo' in simples ? simples.fixo : simples
  }
  soChaves(peca, ['porCarga'], onde)
  const [zero, um, dois, tres, ...sobra] = lista(peca.porCarga, 4, 4, `${onde} por carga`).map((item, carga) => numeroSimplesDaInvocacao(item, minimo, maximo, `${onde} na carga ${carga}`))
  if (zero === undefined || um === undefined || dois === undefined || tres === undefined || sobra.length > 0) torta(`${onde} por carga precisa de 4 números (carga 0 a 3)`)
  return { porCarga: [zero, um, dois, tres] }
}

/** L2: a imagem própria do token (`data:image/...`, no teto da foto que sai na rede). */
function imagemDaPeca(valor: unknown, onde: string): string {
  if (typeof valor !== 'string' || valor.length > IMAGEM_DA_PECA_MAX || !IMAGEM_DA_PECA.test(valor)) torta(`${onde} não é uma imagem pequena (data:image, até ${IMAGEM_DA_PECA_MAX} caracteres)`)
  return valor
}

/** L2: o tamanho 1, 2 ou 3 (casas por lado). */
function tamanhoDoInvocado(valor: unknown, onde: string): TamanhoDoInvocado {
  const lado = inteiro(valor, 1, 3, onde)
  return lado === 3 ? 3 : lado === 2 ? 2 : 1
}

/** L2: a força do Ultra (N vezes o comum, ou os números próprios). */
function forcaDoUltra(valor: unknown, onde: string): ForcaDoUltra {
  const peca = registro(valor, onde)
  if ('vezes' in peca) {
    soChaves(peca, ['vezes'], onde)
    return { vezes: inteiro(peca.vezes, 2, VEZES_DO_ULTRA_MAX, `${onde} (vezes o comum)`) }
  }
  soChaves(peca, ['vida', 'dano', 'casas'], onde)
  return {
    vida: numeroDaInvocacao(peca.vida, 1, 999, `${onde} (vida do Ultra)`),
    dano: numeroDaInvocacao(peca.dano, 0, 300, `${onde} (dano do Ultra)`),
    casas: inteiro(peca.casas, 0, CASAS_DO_INVOCADO_MAX, `${onde} (quanto o Ultra anda)`),
  }
}

/** L2: as chaves da versão 8 (opcionais; ausente = o de antes). */
function opcoesDaInvocacaoV8(peca: Cru, onde: string): Partial<PecaInvocacao> {
  const lidas: Partial<PecaInvocacao> = {}
  if (peca.imagem !== undefined) lidas.imagem = imagemDaPeca(peca.imagem, `${onde} (imagem)`)
  if (peca.tamanho !== undefined) {
    const lado = tamanhoDoInvocado(peca.tamanho, `${onde} (tamanho)`)
    if (lado === 1) torta(`${onde} (tamanho): o 1x1 é o de sempre, sem a chave`)
    lidas.tamanho = lado
  }
  if (peca.porUso !== undefined) lidas.porUso = inteiro(peca.porUso, 2, POR_USO_MAX, `${onde} (quantas nascem por uso)`)
  if (peca.gastaCarga !== undefined) {
    if (peca.gastaCarga !== false) torta(`${onde} (gasta a carga): só "false" (gastar toda é o de sempre)`)
    lidas.gastaCarga = false
  }
  if (peca.reage !== undefined) {
    const reage = registro(peca.reage, `${onde} (desvia)`)
    soChaves(reage, ['mod', 'atributo'], `${onde} (desvia)`)
    const desvio: DesvioDoInvocado = { mod: inteiro(reage.mod, -MOD_DO_DESVIO_MAX, MOD_DO_DESVIO_MAX, `${onde} (o N do d20 + N)`) }
    if (reage.atributo !== undefined) desvio.atributo = texto(reage.atributo, ATRIBUTO_DO_DESVIO_MAX, `${onde} (o atributo do desvio)`)
    lidas.reage = desvio
  }
  if (peca.aoNascer !== undefined) lidas.aoNascer = lista(peca.aoNascer, 1, CONDICOES_AO_NASCER_MAX, `${onde} (condições ao nascer)`).map((item) => condicao(item, `${onde} (ao nascer)`))
  if (peca.someComODono !== undefined) {
    if (peca.someComODono !== true) torta(`${onde} (some quando o dono cai): só "true"`)
    lidas.someComODono = true
  }
  if (peca.ultraForca !== undefined) lidas.ultraForca = forcaDoUltra(peca.ultraForca, `${onde} (força do Ultra)`)
  if (peca.ultraNome !== undefined) lidas.ultraNome = texto(peca.ultraNome, NOME_CURTO_MAX, `${onde} (nome do Ultra)`)
  if (peca.ultraImagem !== undefined) lidas.ultraImagem = imagemDaPeca(peca.ultraImagem, `${onde} (imagem do Ultra)`)
  if (peca.ultraTamanho !== undefined) lidas.ultraTamanho = tamanhoDoInvocado(peca.ultraTamanho, `${onde} (tamanho do Ultra)`)
  if (peca.ultraTiraComuns !== undefined) {
    if (peca.ultraTiraComuns !== false) torta(`${onde} (o Ultra tira os comuns): só "false" (tirar é o de sempre)`)
    lidas.ultraTiraComuns = false
  }
  if (peca.ultraGastaCarga !== undefined) {
    if (peca.ultraGastaCarga !== false) torta(`${onde} (o Ultra gasta a carga): só "false" (gastar toda é o de sempre)`)
    lidas.ultraGastaCarga = false
  }
  return { ...lidas, ...comoAgeEQuantoDura(peca, onde) }
}

/** L2: o molde e as técnicas dele (só com molde: sem ficha, não há técnicas para escolher). */
function moldeDaPeca(peca: Cru, onde: string): Pick<PecaInvocacao, 'molde' | 'tecnicas'> {
  if (peca.molde === undefined) {
    if (peca.tecnicas !== undefined) torta(`${onde} (técnicas do molde): só com molde`)
    return {}
  }
  const molde = registro(peca.molde, `${onde} (molde)`)
  let lido: MoldeDoInvocado
  if ('copia' in molde) {
    soChaves(molde, ['copia'], `${onde} (molde)`)
    if (molde.copia !== true) torta(`${onde} (molde): a cópia é só "true"`)
    lido = { copia: true }
  } else {
    soChaves(molde, ['bestiario'], `${onde} (molde)`)
    lido = { bestiario: texto(molde.bestiario, ID_DO_MOLDE_MAX, `${onde} (NPC do molde)`) }
  }
  if (peca.tecnicas === undefined) return { molde: lido }
  const tecnicas = lista(peca.tecnicas, 0, TECNICAS_DO_MOLDE_MAX, `${onde} (técnicas do molde)`).map((id) => texto(id, ID_DO_MOLDE_MAX, `${onde} (técnica do molde)`))
  if (new Set(tecnicas).size !== tecnicas.length) torta(`${onde} (técnicas do molde): a mesma técnica duas vezes`)
  return { molde: lido, tecnicas }
}

/** L2 (§3.1, frases 4 e 5): quem comanda, onde nasce e quanto dura. */
function comoAgeEQuantoDura(peca: Cru, onde: string): Partial<PecaInvocacao> {
  const lidas: Partial<PecaInvocacao> = moldeDaPeca(peca, onde)
  if (peca.comanda !== undefined) {
    if (peca.comanda !== 'dono') torta(`${onde} (quem comanda): só "dono" (o mestre é o de sempre)`)
    lidas.comanda = 'dono'
  }
  if (peca.nasce !== undefined) {
    if (peca.nasce !== 'colado') torta(`${onde} (onde nasce): só "colado" (onde o mestre clicar é o de sempre)`)
    lidas.nasce = 'colado'
  }
  if (peca.dura !== undefined) {
    if (peca.dura === 'ligada') lidas.dura = 'ligada'
    // M3 (D4): enquanto a forma estiver ligada (o portão do uso confere a peça Transformação na mesma mecânica).
    else if (peca.dura === 'forma') lidas.dura = 'forma'
    else {
      const dura = registro(peca.dura, `${onde} (quanto dura)`)
      soChaves(dura, ['vezes'], `${onde} (quanto dura)`)
      lidas.dura = { vezes: inteiro(dura.vezes, 1, VEZES_DO_INVOCADO_MAX, `${onde} (quantas vezes do dono)`) }
    }
  }
  // M3 (D4): a cada ataque do dono com a forma ligada.
  if (peca.porAtaque !== undefined) {
    if (peca.porAtaque !== true) torta(`${onde} (a cada ataque) só aceita "sim"`)
    lidas.porAtaque = true
  }
  // M3b (D4): o dano do 1º golpe (o mesmo teto do dano).
  if (peca.primeiroDano !== undefined) lidas.primeiroDano = numeroDaInvocacao(peca.primeiroDano, 0, 300, `${onde} (dano do 1º golpe)`)
  return lidas
}

/** L2: as chaves que só a versão 8 diz (todas opcionais). */
const CHAVES_DA_INVOCACAO_V8 = [
  'imagem',
  'tamanho',
  'porUso',
  'gastaCarga',
  'reage',
  'aoNascer',
  'someComODono',
  'ultraForca',
  'ultraNome',
  'ultraImagem',
  'ultraTamanho',
  'ultraTiraComuns',
  'ultraGastaCarga',
  'molde',
  'tecnicas',
  'comanda',
  'nasce',
  'dura',
  'porAtaque',
  'primeiroDano',
] as const satisfies readonly (keyof PecaInvocacao)[]
/** As chaves que a peça Invocação aceita. */
export const CHAVES_DA_INVOCACAO: readonly string[] = ['tipo', 'nome', 'vida', 'dano', 'casas', 'max', 'concentracao', 'ultra', 'carga', ...CHAVES_DA_INVOCACAO_V8]

export function lerInvocacao(peca: Cru, onde: string): PecaInvocacao {
  soChaves(peca, CHAVES_DA_INVOCACAO, onde)
  const partida = PECA_DE_PARTIDA.invocacao
  return {
    tipo: 'invocacao',
    nome: texto(peca.nome ?? partida.nome, NOME_CURTO_MAX, `${onde} (nome)`),
    vida: numeroDaInvocacao(peca.vida ?? partida.vida, 1, 999, `${onde} (vida)`),
    dano: numeroDaInvocacao(peca.dano ?? partida.dano, 0, 300, `${onde} (dano)`),
    // L2: "casas" é o movimento (0 a 99); a v7 só aceitava 1 a 4 (`precisaDaVersao8` sobe a versão fora disso).
    casas: inteiro(peca.casas ?? partida.casas, 0, CASAS_DO_INVOCADO_MAX, `${onde} (quanto anda)`),
    max: inteiro(peca.max ?? partida.max, 1, 6, `${onde} (quantas ao mesmo tempo)`),
    concentracao: inteiro(peca.concentracao ?? partida.concentracao, 0, 5, `${onde} (Concentração)`),
    ultra: simOuNao(peca.ultra ?? partida.ultra, `${onde} (Ultra)`),
    carga: inteiro(peca.carga ?? partida.carga, 1, 10, `${onde} (carga da Ultra)`),
    ...opcoesDaInvocacaoV8(peca, onde),
  }
}

/**
 * L2: a peça Invocação usa o que só a versão 8 diz: o Número com fórmula ou por carga, anda 0 ou mais de 4 casas, ou
 * qualquer chave nova. Sem nada disso, a peça é a da v7 e grava igual (§3.4).
 */
export function invocacaoDaVersao8(peca: PecaInvocacao): boolean {
  if (typeof peca.vida !== 'number' || typeof peca.dano !== 'number' || peca.casas < 1 || peca.casas > 4) return true
  return CHAVES_DA_INVOCACAO_V8.some((chave) => peca[chave] !== undefined)
}
