/**
 * AGARRÃO COMPLETO (pedidos do dono de 30/11/2026, partes 2 a 5; docs/design/laboratorio-de-mecanicas/PLANO.md, AGR): o
 * laço entre quem tem a condição com a peça Agarrão (`RegrasDoSelo.agarra`) e QUEM PÔS (`SeloDaBatalha.posPor`).
 *  - parte 2: as duas condições ligadas. A peça diz o nome da de quem pôs ("Segurando"); os dois selos guardam o id um do
 *    outro (`ligadoA`) e, quando um sai, o outro sai (`agarroesEmDia`);
 *  - parte 4: quem pôs anda e quem tem vai junto (`arrastadosPor`);
 *  - parte 5: quem pôs cai (vida 0) ou toma `soltaComDano` ou mais num golpe só, e solta (`agarroesEmDia`, `soltosPeloDano`).
 * Funções puras: a store cria o selo novo (`criarPar`) e diz quem caiu (`caiu`); aqui só se decide o que entra e o que sai.
 */
import type { AgarraDaCondicao } from '../condicoes/modelo'
import type { SeloDaBatalha } from './combate'
import { regrasDoSelo } from './condicoes'

/** O que a store dá para pôr os agarrões em dia. */
export interface ContextoDoAgarrao {
  /** O token de um personagem na cena; `null` = não está na luta. */
  tokenDe: (personagemId: string) => string | null
  /** O personagem caiu (vida 0). */
  caiu: (personagemId: string) => boolean
  /** O selo do par ("Segurando") no token de quem pôs, já com `ligadoA` apontando o agarrado. */
  criarPar: (agarrado: SeloDaBatalha, tokenId: string, nome: string) => SeloDaBatalha
}

/** O que mudou: os selos de agora, os que saíram (com o porquê) e os que entraram. Nada mudou = a MESMA lista. */
export interface AgarroesEmDia {
  selos: readonly SeloDaBatalha[]
  sairam: readonly { selo: SeloDaBatalha; porque: string }[]
  entraram: readonly SeloDaBatalha[]
  /** Os selos que só ganharam o par (`ligadoA`): o Desfazer os devolve sem ele. */
  editados: readonly SeloDaBatalha[]
}

/** O selo tem o Agarrão com quem pôs (a posta pelo mestre não tem laço nenhum). */
function agarraDe(selo: SeloDaBatalha): AgarraDaCondicao | null {
  if (selo.posPor === undefined || selo.daPastilha === true) return null
  return regrasDoSelo(selo)?.agarra ?? null
}

/**
 * Os selos com o laço em dia: (1) quem pôs caiu = o agarrado sai; (2) o selo cujo par saiu sai também; (3) o agarrado sem
 * par ganha o "Segurando" em quem pôs (o par órfão de mesmo nome no mesmo token é religado, não refeito: pegar de novo
 * não troca o "Segurando"). Repete até parar (a saída de um pode soltar o par dele).
 */
export function agarroesEmDia(selos: readonly SeloDaBatalha[] | undefined, ctx: ContextoDoAgarrao, antes?: readonly SeloDaBatalha[]): AgarroesEmDia {
  const lista = selos ?? []
  // Só sai junto o par que saiu AGORA (estava antes): o Desfazer que devolve um só não o tira de novo.
  const existia = antes === undefined ? null : new Set(antes.map((selo) => selo.id))
  const sairam: { selo: SeloDaBatalha; porque: string }[] = []
  const fora = new Set<string>()
  for (const selo of lista) {
    const agarra = agarraDe(selo)
    if (agarra?.soltaAoCair === true && selo.posPor !== undefined && ctx.caiu(selo.posPor)) {
      fora.add(selo.id)
      sairam.push({ selo, porque: 'quem segurava caiu' })
    }
  }
  const ids = new Set(lista.map((selo) => selo.id))
  // Órfão de mesmo nome que um agarrado sem par quer: religa (quem pegou de novo continua segurando).
  const orfaos = lista.filter((selo) => selo.ligadoA !== undefined && !ids.has(selo.ligadoA) && !fora.has(selo.id) && (existia === null || existia.has(selo.ligadoA)))
  const religados = new Map<string, SeloDaBatalha>()
  const editados: SeloDaBatalha[] = []
  const entraram: SeloDaBatalha[] = []
  const trocados = new Map<string, SeloDaBatalha>()
  for (const selo of lista) {
    const agarra = agarraDe(selo)
    if (fora.has(selo.id) || agarra?.segura === undefined || selo.posPor === undefined) continue
    if (selo.ligadoA !== undefined && ids.has(selo.ligadoA)) continue
    const token = ctx.tokenDe(selo.posPor)
    if (token === null) continue
    const orfao = orfaos.find((candidato) => candidato.tokenId === token && candidato.nome === agarra.segura && !religados.has(candidato.id))
    if (orfao !== undefined) {
      religados.set(orfao.id, { ...orfao, ligadoA: selo.id })
      trocados.set(selo.id, { ...selo, ligadoA: orfao.id })
      editados.push(selo, orfao)
      continue
    }
    const par = ctx.criarPar(selo, token, agarra.segura)
    entraram.push(par)
    editados.push(selo)
    trocados.set(selo.id, { ...selo, ligadoA: par.id })
  }
  // O par que saiu (ou já não existe) leva o outro junto, em cadeia.
  const vivos = (): Set<string> => new Set([...lista.filter((selo) => !fora.has(selo.id)).map((selo) => selo.id), ...entraram.map((selo) => selo.id)])
  for (let mudou = true; mudou; ) {
    mudou = false
    const agora = vivos()
    for (const selo of lista) {
      if (fora.has(selo.id) || religados.has(selo.id)) continue
      const par = trocados.get(selo.id)?.ligadoA ?? selo.ligadoA
      if (par === undefined || agora.has(par)) continue
      if (existia !== null && !existia.has(par) && !fora.has(par)) continue
      fora.add(selo.id)
      sairam.push({ selo, porque: 'o par saiu' })
      mudou = true
    }
  }
  if (sairam.length === 0 && entraram.length === 0 && editados.length === 0) return { selos: lista, sairam, entraram, editados }
  const novos = [...lista.filter((selo) => !fora.has(selo.id)).map((selo) => religados.get(selo.id) ?? trocados.get(selo.id) ?? selo), ...entraram]
  return { selos: novos, sairam, entraram, editados }
}

/**
 * Parte 5: os agarrados que QUEM PÔS (`personagemId`) solta por ter tomado `dano` num golpe só (o `soltaComDano` dele é
 * `dano` ou menos). O par sai depois, pelo `agarroesEmDia`. Nenhum = vazio.
 */
export function soltosPeloDano(selos: readonly SeloDaBatalha[] | undefined, personagemId: string, dano: number): SeloDaBatalha[] {
  if (dano <= 0) return []
  return (selos ?? []).filter((selo) => {
    const limite = selo.posPor === personagemId ? agarraDe(selo)?.soltaComDano : undefined
    return limite !== undefined && dano >= limite
  })
}

/** Parte 4: os tokens que QUEM PÔS (`personagemId`) arrasta ao andar (o agarrado com "arrasta"). Nenhum = vazio. */
export function arrastadosPor(selos: readonly SeloDaBatalha[] | undefined, personagemId: string): string[] {
  const tokens = (selos ?? []).filter((selo) => selo.posPor === personagemId && agarraDe(selo)?.arrasta === true).map((selo) => selo.tokenId)
  return [...new Set(tokens)]
}

/** "Agarrado saiu de Goblin (quem segurava caiu)", "Segurando saiu de Juggernaut (o par saiu)". */
export function textoDosSoltos(sairam: AgarroesEmDia['sairam'], nomeDe: (tokenId: string) => string): string[] {
  return sairam.map(({ selo, porque }) => `${selo.nome} saiu de ${nomeDe(selo.tokenId)} (${porque})`)
}

/** "Juggernaut fica Segurando". */
export function textoDosPares(entraram: readonly SeloDaBatalha[], nomeDe: (tokenId: string) => string): string[] {
  return entraram.map((selo) => `${nomeDe(selo.tokenId)} fica ${selo.nome}`)
}
