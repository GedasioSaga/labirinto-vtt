import { CUSTO_MAX, NOME_DO_SELO_MAX } from '../../combate'
// Condições personalizáveis (E2): só funções (nenhuma chamada no topo do módulo), então o ciclo condicoes ↔ mecanica não pesa na carga.
import { ehNomeDoCatalogo } from '../../../condicoes/fabrica'
import { type Custo, type DanoDaMecanica, FORMULA_MAX, type LadoDoEfeito, type Limite, LIMITE_MAX, MAXIMO_DA_CURA, type Numero, type NumeroSimples, PECAS_QUE_AINDA_NAO_RODAM, type Porcento, type PorcentoDaCura, type Recurso } from './tipos'

/**
 * O leitor estrito da mecânica: as primitivas (`torta`, `registro`, `soChaves`, `numero`...), o custo e o limite.
 * Peça torta lança `PecaTorta`; `lerMecanica` (em `modelo.ts`) a pega e devolve o motivo.
 */

// ─── Leitura ────────────────────────────────────────────────────────────────

/** A peça torta: sai da leitura com o motivo (nunca escapa de `lerMecanica`). */
export class PecaTorta extends Error {}

export function torta(motivo: string): never {
  throw new PecaTorta(motivo)
}

export function registro(valor: unknown, onde: string): Record<string, unknown> {
  if (typeof valor !== 'object' || valor === null || Array.isArray(valor)) torta(`${onde} não é uma peça`)
  return { ...valor }
}

/**
 * Só as chaves conhecidas: chave de fatia futura não roda pela metade. A peça
 * da versão 2 que ainda não roda (`PECAS_QUE_AINDA_NAO_RODAM`, pelo `lugar`) diz isso.
 */
export function soChaves(peca: Record<string, unknown>, permitidas: readonly string[], onde: string, lugar?: string): void {
  const sobra = Object.keys(peca).find((chave) => !permitidas.includes(chave))
  if (sobra === undefined) return
  const nova = lugar === undefined ? undefined : PECAS_QUE_AINDA_NAO_RODAM[lugar]?.[sobra]
  if (nova !== undefined) aindaNaoRoda(nova)
  torta(`${onde} tem "${sobra}", que este app não conhece`)
}

/** A peça da versão 2 que a leitura conhece e o motor ainda não executa: o cartão vira à mão com o porquê. */
export function aindaNaoRoda(oQue: string): never {
  torta(`este app ainda não executa ${oQue}`)
}

/** L4 (EMQ): os lados que um efeito pode pegar. */
export const LADOS_DO_EFEITO = ['inimigos', 'aliados'] as const satisfies readonly LadoDoEfeito[]

/** Fase 5 (B10): o que a parte da vida lê do alvo, no nome que a fórmula de sempre entende ("25% da vida máxima do alvo"). */
export const VIDA_DO_PORCENTO: Readonly<Partial<Record<Porcento['de'], string>>> = { hpAtual: 'atual', hpMaximo: 'máxima' }

/**
 * Fase 5 (B10): a base "N% da vida do alvo". L4 (FOR): também a vida que falta e a vida de quem usa (as variáveis da
 * batalha da fórmula leem as duas, `formulaDoNumero`); o SP máximo ainda não roda.
 */
export function porcentoDaBase(peca: Record<string, unknown>): Porcento {
  soChaves(peca, ['porcento', 'de', 'deQuem'], 'dano pela vida')
  const de = umDe(peca.de, ['hpMaximo', 'hpAtual', 'hpQueFalta', 'spMaximo'] as const, 'dano pela vida (de quê)')
  if (de === 'spMaximo') aindaNaoRoda('dano pelo SP')
  const deQuem = umDe(peca.deQuem ?? 'alvo', ['alvo', 'quemUsa'] as const, 'dano pela vida (de quem)')
  return { porcento: inteiro(peca.porcento, 1, 100, 'dano pela vida (%)'), de, deQuem }
}

/** L4 (FOR): a base pela vida que só a 10 lê: a vida que falta, ou a vida de quem usa. */
export function baseDaVersao10(dano: DanoDaMecanica | undefined): boolean {
  return dano !== undefined && 'porcento' in dano.base && (dano.base.de === 'hpQueFalta' || dano.base.deQuem === 'quemUsa')
}

/** Fase 7: a cura escrita como parte do máximo ("50% do HP máximo"). */
export function curaPelaParte(valor: unknown): boolean {
  return typeof valor === 'object' && valor !== null && 'porcento' in valor
}

/** Fase 7: a parte do máximo do alvo, do MESMO recurso que a cura recupera (o HP pelo HP máximo, o SP pelo SP máximo). */
export function porcentoDaCura(valor: unknown, recurso: Recurso, onde: string): PorcentoDaCura {
  const peca = registro(valor, `${onde} (quanto)`)
  soChaves(peca, ['porcento', 'de', 'deQuem'], `${onde} (parte do máximo)`)
  if (recurso === 'escudo') aindaNaoRoda('Escudo pela parte do máximo')
  const de = umDe(peca.de ?? MAXIMO_DA_CURA[recurso], ['hpMaximo', 'spMaximo'] as const, `${onde} (parte de quê)`)
  if (de !== MAXIMO_DA_CURA[recurso]) torta(`${onde}: a parte do máximo precisa ser do mesmo recurso que a cura recupera`)
  if ((peca.deQuem ?? 'alvo') !== 'alvo') aindaNaoRoda('cura pela parte do máximo de quem usa')
  return { porcento: inteiro(peca.porcento, 1, 100, `${onde} (parte do máximo, %)`), de, deQuem: 'alvo' }
}

export function umDe<T extends string>(valor: unknown, opcoes: readonly T[], onde: string): T {
  const achada = opcoes.find((opcao) => opcao === valor)
  if (achada === undefined) torta(`${onde} fora da lista`)
  return achada
}

export function inteiro(valor: unknown, minimo: number, maximo: number, onde: string): number {
  if (typeof valor !== 'number' || !Number.isInteger(valor) || valor < minimo || valor > maximo) torta(`${onde} precisa ser inteiro de ${minimo} a ${maximo}`)
  return valor
}

export function texto(valor: unknown, maximo: number, onde: string): string {
  if (typeof valor !== 'string' || valor.trim().length === 0 || valor.length > maximo || /[\r\n]/.test(valor)) torta(`${onde} precisa ter de 1 a ${maximo} letras, numa linha`)
  return valor
}

/**
 * Migração das habilidades (M1): o nome do selo do efeito, até `NOME_DO_SELO_MAX`, ou o nome INTEIRO (letra por letra) de uma
 * condição de fábrica ou das fichas, que pode passar disso ("Preso no Campo de Contenção", 27): o selo posto é o mesmo da
 * linha à mão, que já leva esse nome. O teto do selo não muda (o pedido do jogador e os nomes montados seguem nele).
 */
export function nomeDoSeloDoEfeito(valor: unknown, onde: string): string {
  if (typeof valor === 'string' && valor.length > NOME_DO_SELO_MAX && ehNomeDoCatalogo(valor)) return valor
  return texto(valor, NOME_DO_SELO_MAX, onde)
}

export function lista(valor: unknown, maximo: number, onde: string): unknown[] {
  if (!Array.isArray(valor)) torta(`${onde} não é uma lista`)
  if (valor.length > maximo) torta(`${onde} passa de ${maximo}`)
  return valor
}

export function numeroSimples(valor: unknown, maximo: number, onde: string): NumeroSimples {
  const peca = registro(valor, onde)
  if ('fixo' in peca) {
    soChaves(peca, ['fixo'], onde)
    return { fixo: inteiro(peca.fixo, 0, maximo, onde) }
  }
  soChaves(peca, ['formula'], onde)
  return { formula: texto(peca.formula, FORMULA_MAX, `${onde} (fórmula)`) }
}

export function numero(valor: unknown, maximo: number, onde: string): Numero {
  const peca = registro(valor, onde)
  if (!('porCarga' in peca)) return numeroSimples(peca, maximo, onde)
  soChaves(peca, ['porCarga'], onde)
  const cargas = lista(peca.porCarga, 4, `${onde} por carga`).map((item, carga) => numeroSimples(item, maximo, `${onde} na carga ${carga}`))
  const [zero, um, dois, tres] = cargas
  if (zero === undefined || um === undefined || dois === undefined || tres === undefined) torta(`${onde} por carga precisa de 4 números (carga 0 a 3)`)
  return { porCarga: [zero, um, dois, tres] }
}

function quantoDoCusto(valor: unknown, onde: string): Custo['quanto'] {
  const quanto = registro(valor, `${onde} (quanto)`)
  if (!('porcento' in quanto)) return numeroSimples(quanto, CUSTO_MAX, onde)
  soChaves(quanto, ['porcento', 'de'], onde)
  return { porcento: inteiro(quanto.porcento, 1, 100, `${onde} (porcentagem)`), de: umDe(quanto.de, ['maximo', 'atual'] as const, `${onde} (de quê)`) }
}

export function custo(valor: unknown, indice: number): Custo {
  const onde = `custo ${indice + 1}`
  const peca = registro(valor, onde)
  soChaves(peca, ['recurso', 'quanto', 'quando', 'paraComACondicao', 'esperaAoUsar', 'cargaPorVez'], onde)
  const lido = quantoDoCusto(peca.quanto, onde)
  const quando = umDe(peca.quando, ['aoUsar', 'porTurno', 'depois'] as const, `${onde} (quando)`)
  // A técnica mantida cobra o mesmo número a cada vez (`MantidaAMao.custoPorVez`): só o fixo cabe nela.
  if (quando === 'porTurno' && !('fixo' in lido)) torta(`${onde}: o custo por vez precisa ser um número fixo`)
  const recurso = umDe(peca.recurso, ['sp', 'hp'] as const, `${onde} (recurso)`)
  // O "depois" cobra pelo `custoEmHp` da linha (Sai Dai Rin): só HP fixo. Outro "depois" seria lido e nunca cobrado.
  if (quando === 'depois' && (recurso !== 'hp' || !('fixo' in lido))) torta(`${onde}: o custo depois de usar, por enquanto, só aceita HP em número fixo`)
  // Bug do dono (30/11/2026): o "para quando a condição sair do alvo" só existe na técnica mantida.
  const { paraComACondicao, esperaAoUsar } = peca
  // Pedido do dono (30/11/2026): "a espera começa ao usar" também só existe na técnica mantida.
  if (esperaAoUsar !== undefined && (esperaAoUsar !== true || quando !== 'porTurno')) torta(`${onde}: "a espera começa ao usar" só vale na técnica mantida`)
  // P8 (migração das habilidades): a carga por vez mantida também só existe na técnica mantida.
  if (peca.cargaPorVez !== undefined && (peca.cargaPorVez !== true || quando !== 'porTurno')) torta(`${onde}: "cada vez mantida dá Concentração" só vale na técnica mantida`)
  const espera: Pick<Custo, 'esperaAoUsar' | 'cargaPorVez'> = { ...(esperaAoUsar === true ? { esperaAoUsar: true } : {}), ...(peca.cargaPorVez === true ? { cargaPorVez: true } : {}) }
  if (paraComACondicao === undefined) return { recurso, quanto: lido, quando, ...espera }
  if (typeof paraComACondicao !== 'boolean' || quando !== 'porTurno') torta(`${onde}: "para quando a condição sair do alvo" só vale na técnica mantida, sim ou não`)
  return { recurso, quanto: lido, quando, paraComACondicao: paraComACondicao === true, ...espera }
}

export function limite(valor: unknown): Limite {
  const peca = registro(valor ?? {}, 'limite')
  soChaves(peca, ['recarga', 'usosPorBatalha', 'overload'], 'limite', 'limite')
  const lido: Limite = {}
  if (peca.recarga !== undefined) lido.recarga = inteiro(peca.recarga, 1, LIMITE_MAX, 'recarga')
  if (peca.usosPorBatalha !== undefined) lido.usosPorBatalha = inteiro(peca.usosPorBatalha, 1, LIMITE_MAX, 'usos por batalha')
  // O motor guarda um Tempo só por técnica (`LeituraDoTempo`).
  if (lido.recarga !== undefined && lido.usosPorBatalha !== undefined) torta('recarga e usos por batalha juntos')
  if (peca.overload !== undefined) {
    if (peca.overload !== true) torta('overload só aceita "sim"')
    lido.overload = true
  }
  return lido
}
