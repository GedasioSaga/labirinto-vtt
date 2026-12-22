import { limitarNaFaixa, type Faixa } from '../faixa'
import { EPOCAS, PADROES_DA_ZONA, type Epoca, type PadraoDaZona } from '../../types/mapa/epoca'
import type { QuantidadeDoInterior } from './arranjo'
import { COISAS_EM_CIMA, ENCHER_POR_CENTO, FAIXA_DA_PORTA, SALA_GRANDE, TETO_DE_PECAS } from './limites'

/*
 * "MEUS ARRANJOS" (interiores prontos, 18/12/2026; o "Meu modelo" do plano, antecipado): o mestre monta uma sala do
 * jeito que gosta, clica na estrela e dá um nome ("Taverna do Jorge"). Guarda-se a RECEITA, nunca a posição das peças:
 * o modelo, a versão, a vez (a semente), a época, a riqueza e os ajustes. A regra de colocação encaixa a receita em
 * sala de qualquer tamanho (`receita.ts`, `pedidoDaReceita`).
 *
 * A lista mora no arquivo da aventura (`Adventure.arranjos`, `lib/adventure.ts`): vale em todas as cenas e mapas dela.
 * Só do mestre: a aventura nunca vai pela rede. Este arquivo é leve de propósito (o `lib/adventure.ts` também entra na
 * página do jogador): só tipos, a leitura tolerante e as contas da lista. Puro (muro `regras-puras`).
 */

/** O ACABAMENTO (22/12/2026, itens 15 e 16): o que a sala ganha depois de mobiliada. */
export interface AjustesDoAcabamento {
  /** Coisas em cima de mesa, estante, bancada e balcão. */
  readonly emCima: boolean
  /** Até quantas por móvel (`COISAS_EM_CIMA`, 1 a 6). */
  readonly emCimaQuantos: number
  /** Só na Muita: caixas nos cantos, tapete e enfeites. */
  readonly encher: boolean
  /** Quanto encher, em % (`ENCHER_POR_CENTO`, 50 a 150). */
  readonly encherPorCento: number
}

export const ACABAMENTO_PADRAO: AjustesDoAcabamento = { emCima: true, emCimaQuantos: COISAS_EM_CIMA.padrao, encher: true, encherPorCento: ENCHER_POR_CENTO.padrao }

/** Os ajustes do arranjo: cada efeito liga e desliga e tem valor (a regra aceita os quatro, `OpcoesDoArranjo`). */
export interface AjustesDoArranjo {
  /** Faixa livre na frente de cada porta e no caminho entre as portas. */
  readonly faixaLigada: boolean
  /** Profundidade da faixa, em casas (`FAIXA_DA_PORTA`, 1 a 3). */
  readonly faixaCasas: number
  readonly quantidade: QuantidadeDoInterior
  /** Tapete, quadro, vaso. */
  readonly enfeites: boolean
  /** Teto de peças por cômodo (`TETO_DE_PECAS`, 8 a 40); as cadeiras contam. */
  readonly teto: number
  /** O modelo único na sala muito maior que a ideal: repete o que se repete ou junta tudo num canto (`salaGrande.ts`). */
  readonly salaGrande: boolean
  /** A partir de quantas vezes a sala ideal (`SALA_GRANDE`, 2 a 6). */
  readonly salaGrandeVezes: number
  /** Ausente num arranjo de antes de 22/12/2026 = `ACABAMENTO_PADRAO`. */
  readonly acabamento: AjustesDoAcabamento
}

export const AJUSTES_PADRAO: AjustesDoArranjo = {
  faixaLigada: true,
  faixaCasas: FAIXA_DA_PORTA.padrao,
  quantidade: 'media',
  enfeites: true,
  teto: TETO_DE_PECAS.padrao,
  salaGrande: true,
  salaGrandeVezes: SALA_GRANDE.padrao,
  acabamento: ACABAMENTO_PADRAO,
}

/** O que refaz um arranjo em qualquer sala: o modelo, a versão, a vez, a época, a riqueza e os ajustes. */
export interface ReceitaDoArranjo {
  readonly modeloId: string
  /** O id da versão (`VARIANTE_DE_BASE` na Básica; na Casa inteira, o plano de zonas). */
  readonly variante: string
  /** A vez da escolha: a semente do arranjo dentro da versão (`saidaDaVez`). */
  readonly vez: number
  readonly epoca: Epoca
  readonly padrao: PadraoDaZona
  readonly ajustes: AjustesDoArranjo
}

/** Um arranjo de "Meus arranjos": a receita com id e o nome que o mestre deu. */
export interface ArranjoSalvo extends ReceitaDoArranjo {
  readonly id: string
  readonly nome: string
}

/** Teto de arranjos guardados numa aventura (na tela e na leitura do disco). */
export const TETO_DE_MEUS_ARRANJOS = 60
/** Teto do nome de um arranjo guardado. */
export const NOME_MAXIMO_DO_ARRANJO = 40
const ID_MAXIMO = 80
/** Teto da vez lida do disco: a escolha anda de 1 em 1 a cada "Outra versão". */
const VEZ_MAXIMA = 1_000_000
const QUANTIDADES: readonly QuantidadeDoInterior[] = ['pouca', 'media', 'cheia']

function ehRegistro(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor)
}

function texto(valor: unknown, teto: number): string | undefined {
  if (typeof valor !== 'string') return undefined
  const limpo = valor.trim()
  return limpo.length > 0 && limpo.length <= teto ? limpo : undefined
}

/** O número da faixa; torto ou ausente, o de fábrica. */
const numero = (valor: unknown, faixa: Faixa): number => (typeof valor === 'number' ? limitarNaFaixa(valor, faixa) : faixa.padrao)
const sim = (valor: unknown, padrao: boolean): boolean => (typeof valor === 'boolean' ? valor : padrao)

function lerAcabamento(valor: unknown): AjustesDoAcabamento {
  if (!ehRegistro(valor)) return ACABAMENTO_PADRAO
  return {
    emCima: sim(valor.emCima, ACABAMENTO_PADRAO.emCima),
    emCimaQuantos: numero(valor.emCimaQuantos, COISAS_EM_CIMA),
    encher: sim(valor.encher, ACABAMENTO_PADRAO.encher),
    encherPorCento: numero(valor.encherPorCento, ENCHER_POR_CENTO),
  }
}

/** Os ajustes lidos campo a campo: o torto volta ao de fábrica, o resto fica. */
function lerAjustes(valor: unknown): AjustesDoArranjo {
  if (!ehRegistro(valor)) return AJUSTES_PADRAO
  return {
    faixaLigada: sim(valor.faixaLigada, AJUSTES_PADRAO.faixaLigada),
    faixaCasas: numero(valor.faixaCasas, FAIXA_DA_PORTA),
    quantidade: QUANTIDADES.find((q) => q === valor.quantidade) ?? AJUSTES_PADRAO.quantidade,
    enfeites: sim(valor.enfeites, AJUSTES_PADRAO.enfeites),
    teto: numero(valor.teto, TETO_DE_PECAS),
    salaGrande: sim(valor.salaGrande, AJUSTES_PADRAO.salaGrande),
    salaGrandeVezes: numero(valor.salaGrandeVezes, SALA_GRANDE),
    acabamento: lerAcabamento(valor.acabamento),
  }
}

/**
 * Um arranjo guardado; `null` = torto (sem id, nome, modelo, versão, vez, época ou riqueza). O modelo e a versão que
 * esta versão do app não conhece ficam no arquivo: a tela não mostra o cartão do modelo desconhecido, e a versão
 * desconhecida cai na hora de aplicar, como a que não serve à sala.
 */
function lerArranjoSalvo(valor: unknown): ArranjoSalvo | null {
  if (!ehRegistro(valor)) return null
  const id = texto(valor.id, ID_MAXIMO)
  const nome = texto(valor.nome, NOME_MAXIMO_DO_ARRANJO)
  const modeloId = texto(valor.modeloId, ID_MAXIMO)
  const variante = texto(valor.variante, ID_MAXIMO)
  const vez = typeof valor.vez === 'number' && Number.isInteger(valor.vez) && valor.vez >= 1 && valor.vez <= VEZ_MAXIMA ? valor.vez : undefined
  const epoca = EPOCAS.find((e) => e === valor.epoca)
  const padrao = PADROES_DA_ZONA.find((p) => p === valor.padrao)
  if (id === undefined || nome === undefined || modeloId === undefined || variante === undefined) return null
  if (vez === undefined || epoca === undefined || padrao === undefined) return null
  return { id, nome, modeloId, variante, vez, epoca, padrao, ajustes: lerAjustes(valor.ajustes) }
}

/** "Meus arranjos" lidos do `adventure.json`: o torto sai, o id repetido fica o primeiro; nenhum = `undefined`. */
export function lerMeusArranjos(valor: unknown): ArranjoSalvo[] | undefined {
  if (!Array.isArray(valor)) return undefined
  const vistos = new Set<string>()
  const lista: ArranjoSalvo[] = []
  for (const bruto of valor) {
    const arranjo = lerArranjoSalvo(bruto)
    if (arranjo === null || vistos.has(arranjo.id)) continue
    vistos.add(arranjo.id)
    lista.push(arranjo)
    if (lista.length >= TETO_DE_MEUS_ARRANJOS) break
  }
  return lista.length === 0 ? undefined : lista
}

const mesmoAcabamento = (a: AjustesDoAcabamento, b: AjustesDoAcabamento): boolean =>
  a.emCima === b.emCima && a.emCimaQuantos === b.emCimaQuantos && a.encher === b.encher && a.encherPorCento === b.encherPorCento

/** Os ajustes iguais, campo a campo. */
export const mesmosAjustes = (a: AjustesDoArranjo, b: AjustesDoArranjo): boolean =>
  a.faixaLigada === b.faixaLigada &&
  a.faixaCasas === b.faixaCasas &&
  a.quantidade === b.quantidade &&
  a.enfeites === b.enfeites &&
  a.teto === b.teto &&
  a.salaGrande === b.salaGrande &&
  a.salaGrandeVezes === b.salaGrandeVezes &&
  mesmoAcabamento(a.acabamento, b.acabamento)

/** As duas receitas dão o mesmo arranjo em qualquer sala (o nome não conta). */
export function mesmaReceita(a: ReceitaDoArranjo, b: ReceitaDoArranjo): boolean {
  return a.modeloId === b.modeloId && a.variante === b.variante && a.vez === b.vez && a.epoca === b.epoca && a.padrao === b.padrao && mesmosAjustes(a.ajustes, b.ajustes)
}

/** O arranjo guardado com esta receita, se houver: uma estrela só por receita igual. */
export function arranjoDaReceita(lista: readonly ArranjoSalvo[], receita: ReceitaDoArranjo): ArranjoSalvo | undefined {
  return lista.find((a) => mesmaReceita(a, receita))
}

/**
 * A lista com o arranjo guardado na `posicao` (ausente: no fim; o Desfazer do Apagar devolve ao lugar de antes).
 * `null` = recusa: já há um com a mesma receita ou o mesmo id, o nome é vazio ou longo demais, ou a lista está no teto.
 */
export function comArranjoGuardado(lista: readonly ArranjoSalvo[], novo: ArranjoSalvo, posicao?: number): ArranjoSalvo[] | null {
  const nome = texto(novo.nome, NOME_MAXIMO_DO_ARRANJO)
  if (nome === undefined || lista.length >= TETO_DE_MEUS_ARRANJOS) return null
  if (lista.some((a) => a.id === novo.id) || arranjoDaReceita(lista, novo) !== undefined) return null
  const onde = posicao === undefined ? lista.length : Math.max(0, Math.min(lista.length, Math.floor(posicao)))
  return [...lista.slice(0, onde), { ...novo, nome }, ...lista.slice(onde)]
}

/** A lista com o arranjo renomeado; `null` = id que não existe ou nome vazio ou longo demais. */
export function comArranjoRenomeado(lista: readonly ArranjoSalvo[], id: string, nome: string): ArranjoSalvo[] | null {
  const limpo = texto(nome, NOME_MAXIMO_DO_ARRANJO)
  if (limpo === undefined || !lista.some((a) => a.id === id)) return null
  return lista.map((a) => (a.id === id ? { ...a, nome: limpo } : a))
}

/** O nome sugerido ("Quarto · Casal com lareira"), com " 2", " 3"... se outro arranjo já tem esse nome. */
export function nomeLivre(lista: readonly ArranjoSalvo[], base: string): string {
  const curto = base.slice(0, NOME_MAXIMO_DO_ARRANJO).trim()
  const usados = new Set(lista.map((a) => a.nome))
  if (!usados.has(curto)) return curto
  for (let n = 2; n < TETO_DE_MEUS_ARRANJOS + 2; n += 1) {
    const candidato = `${curto.slice(0, NOME_MAXIMO_DO_ARRANJO - String(n).length - 1).trim()} ${n}`
    if (!usados.has(candidato)) return candidato
  }
  return curto
}
