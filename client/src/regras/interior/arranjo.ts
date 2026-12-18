import type { TipoMobilia } from '../../types/map'
import type { Epoca, PadraoDaZona } from '../../types/mapa/epoca'
import { usoDoObjeto } from '../../lib/mobilia/usoDoObjeto'
import { limitarNaFaixa, type Faixa } from '../faixa'
import {
  beiraDoBloco,
  blocoDaPegada,
  cabe,
  desfazer,
  desvioAteORef,
  ehDeChao,
  retanguloNoQuadro,
  semSobrepor,
  giroPara,
  ladoGirado,
  novoEstado,
  pecaNoMundo,
  tamanhoEmCasas,
  tentar,
  type Colocada,
  type EstadoDoArranjo,
  type GiroReto,
  type PecaPosta,
  type Posicao,
} from './colocacao'
import { cadeirasEmVolta } from './conjunto'
import { faixaLivre, type OpcoesDaFaixa } from './faixaLivre'
import { ajusteNaParedeTorta, cantosGirados } from './paredeTorta'
import { BIT_DO_LADO, LADOS, OPOSTO, vizinha, type GradeDaSala, type Lado } from './gradeDaSala'
import type { CandidatoDaPeca, ModeloDeInterior, PecaDoModelo } from './modelos'
import { VARIANTE_DE_BASE, varianteDaVez } from './variantes'

/*
 * O ARRANJO (interiores prontos, I1): `arranjar(grade, modelo, opções)` põe as peças do modelo na sala com uma
 * semente. Ordem: a principal, as outras obrigatórias das maiores para as menores, depois o resto na ordem do modelo
 * (a peça "junto" espera a outra). As posições de cada "onde" são sorteadas pela semente, com a preferência do
 * modelo (longe da porta, no meio) pesando mais que a sorte. A peça entra se cabe, não pisa a faixa livre nem outra
 * peça e se toda porta ainda alcança as outras e toda chegada (`colocacao.ts`). A mesma semente dá o mesmo arranjo.
 */

export type QuantidadeDoInterior = 'pouca' | 'media' | 'cheia'

/** Teto de peças por cômodo (as cadeiras contam). */
export const TETO_DE_PECAS: Faixa = { minimo: 8, maximo: 40, padrao: 24 }
/** Época quando a cena não tem: o RPG do dono é medieval. */
export const EPOCA_PADRAO: Epoca = 'medieval'
/** Padrão quando a sala não tem zona. */
export const PADRAO_PADRAO: PadraoDaZona = 'medio'

/** Quanto a quantidade escolhida e o padrão da zona multiplicam as peças a mais (as acima do mínimo). */
const FATOR_DA_QUANTIDADE: Readonly<Record<QuantidadeDoInterior, number>> = { pouca: 0.5, media: 1, cheia: 1.6 }
const FATOR_DO_PADRAO: Readonly<Record<PadraoDaZona, number>> = { rico: 1.25, medio: 1, pobre: 0.7 }
/** Posições conferidas (cabe e liga) por peça antes de desistir dela. */
const TENTATIVAS_POR_PECA = 40
/** Quanto a sorte mexe na nota de cada posição, em casas. */
const RUIDO = 3
/** Quanto o altar perde por casa fora do meio da parede: mais que a sorte, para o corredor do templo cair no meio. */
const PESO_DO_MEIO_DA_PAREDE = 4
/** Quanto vale cada casa de folga até a parede no "meio" (até 2). */
const PESO_DA_FOLGA = 3
/** O bônus da parede oposta (à porta ou a outra peça): mais que a sorte e que a porta longe numa sala comum. */
const PESO_DA_OPOSTA = 4 * RUIDO
/** Quanto a peça "oposta" ou "defronte" perde por casa fora do eixo da outra. */
const PESO_DO_EIXO = 2
/** A peça "defronte" pode ficar até tantas casas além da folga pedida, perdendo a cada uma. */
const ALEM_DA_FOLGA = 2

export interface OpcoesDoArranjo {
  readonly epoca?: Epoca
  readonly padrao?: PadraoDaZona
  readonly semente?: number
  readonly quantidade?: QuantidadeDoInterior
  /** Tapete, quadro, vaso. Ausente = ligado. */
  readonly enfeites?: boolean
  /** Teto de peças por cômodo (`TETO_DE_PECAS`). */
  readonly teto?: number
  readonly faixa?: OpcoesDaFaixa
  /** A variante forçada (o id, `variantes.ts`). Ausente = a da semente, entre as que servem à cena e à sala. */
  readonly variante?: string
}

/** Uma peça do modelo que ficou de fora: sem candidato para a época e o padrão, ou sem lugar na sala. */
export interface FaltaDoArranjo {
  readonly peca: string
  readonly motivo: 'sem-candidato' | 'nao-coube'
  /** O tipo que faltou (o sorteado, ou o primeiro candidato): o nome da peça de uma variante, que não está em `modelo.pecas`. */
  readonly tipo?: TipoMobilia
}

export interface Arranjo {
  readonly pecas: readonly PecaPosta[]
  readonly faltou: readonly FaltaDoArranjo[]
  /** A variante usada (`variantes.ts`; `base` = as peças do modelo). As peças de `faltou` são as dela. */
  readonly variante?: string
}

/** O sorteio da semente (mulberry32): a mesma semente, a mesma sequência. */
export function sorteioDaSemente(semente: number): () => number {
  let a = Math.floor(semente) >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * Os candidatos da época e do padrão, na ordem de tentar: o sorteado entre os da época e os `ambas`, juntos (a revisão
 * de 18/12: o `ambas` também entra no sorteio, e as prateleiras da loja saem variadas), depois os outros (a peça que
 * não coube tenta a seguinte antes de faltar). `emOrdem` (a peça com `ordem`, como o banco do templo e o balcão da
 * taverna): sem sorteio, na ordem do modelo. Vazio = falta tudo.
 */
export function candidatosEmOrdem(candidatos: readonly CandidatoDaPeca[], epoca: Epoca, padrao: PadraoDaZona, sorte: () => number, emOrdem = false): TipoMobilia[] {
  const servem = candidatos
    .filter((c) => c.padroes === undefined || c.padroes.includes(padrao))
    .filter((c) => c.epoca === undefined || c.epoca === 'ambas' || c.epoca === epoca)
    .map((c) => c.tipo)
  const unicos = servem.filter((t, i) => servem.indexOf(t) === i)
  if (unicos.length === 0 || emOrdem) return unicos
  const k = Math.floor(sorte() * unicos.length)
  return [unicos[k], ...unicos.filter((_, i) => i !== k)]
}

/** O candidato da época e do padrão, sorteado entre os da época e os `ambas`; falta tudo, nenhum. */
export function candidatoDaPeca(candidatos: readonly CandidatoDaPeca[], epoca: Epoca, padrao: PadraoDaZona, sorte: () => number): TipoMobilia | null {
  return candidatosEmOrdem(candidatos, epoca, padrao, sorte)[0] ?? null
}

interface Contexto {
  readonly e: EstadoDoArranjo
  readonly sorte: () => number
  /** Casas até a parede mais perto (0 = encostada), para o "meio". */
  readonly folga: Int16Array
  /** As casas coladas das portas que não são secretas, para o "longe" e o "perto". */
  readonly portas: readonly number[]
  /** O lado do quadro da primeira porta que não é secreta, para a "parede oposta" à porta. */
  readonly ladoDaPorta: Lado | undefined
  readonly teto: number
}

interface Candidata {
  readonly pos: Posicao
  readonly nota: number
  /** O lado do quadro em que a peça encosta as costas, se encosta. */
  readonly costas?: Lado
}

function folgaAteAParede(g: GradeDaSala): Int16Array {
  const folga = new Int16Array(g.dentro.length).fill(-1)
  const fila: number[] = []
  for (let i = 0; i < g.dentro.length; i += 1) {
    if (g.dentro[i] === 1 && g.barra[i] !== 0) {
      folga[i] = 0
      fila.push(i)
    }
  }
  for (let k = 0; k < fila.length; k += 1) {
    const i = fila[k]
    for (const lado of LADOS) {
      const j = vizinha(g, i, lado)
      if (j < 0 || g.dentro[j] === 0 || folga[j] >= 0) continue
      folga[j] = folga[i] + 1
      fila.push(j)
    }
  }
  return folga
}

/** A distância (em casas) do meio do bloco à porta mais perto; sem porta, 0. */
function distanciaAPorta(cx: Contexto, pos: Posicao): number {
  const g = cx.e.grade
  const mc = pos.c + pos.cw / 2
  const ml = pos.l + pos.ch / 2
  let menor = Number.POSITIVE_INFINITY
  for (const a of cx.portas) menor = Math.min(menor, Math.hypot((a % g.colunas) + 0.5 - mc, Math.floor(a / g.colunas) + 0.5 - ml))
  return Number.isFinite(menor) ? menor : 0
}

/** O lado do quadro em que a porta está: o da casa colada que dá para fora da sala sem parede lisa. */
function ladoDaPorta(g: GradeDaSala, ancora: number): Lado | undefined {
  return LADOS.find((lado) => {
    const j = vizinha(g, ancora, lado)
    return (j < 0 || g.dentro[j] === 0) && (g.encosto[ancora] & BIT_DO_LADO[lado]) === 0
  })
}

/** De quem a peça depende para ser posta: a outra do "junto", do "defronte" e da parede oposta. */
function deQuemDepende(peca: PecaDoModelo): string | null {
  const onde = peca.onde
  if (onde.em === 'junto' || onde.em === 'defronte') return onde.de
  if (onde.em !== 'meio' && onde.em !== 'fileira' && onde.oposta !== undefined && onde.oposta !== 'porta') return onde.oposta
  return null
}

/** O quanto o meio do bloco foge do eixo do bloco `r`, no sentido da parede `parede` (ou do lado em que está). */
function foraDoEixo(pos: Posicao, r: Posicao, parede: Lado): number {
  return parede === 'norte' || parede === 'sul' ? Math.abs(pos.c + pos.cw / 2 - (r.c + r.cw / 2)) : Math.abs(pos.l + pos.ch / 2 - (r.l + r.ch / 2))
}

/** A parede oposta pedida: a da porta ou a das costas de outra peça (e ela, para o eixo). Nada pedido, nenhuma. */
function paredeOposta(cx: Contexto, peca: PecaDoModelo): { lado: Lado; ref?: Colocada } | null {
  const onde = peca.onde
  if ((onde.em !== 'parede' && onde.em !== 'canto') || onde.oposta === undefined) return null
  if (onde.oposta === 'porta') return cx.ladoDaPorta === undefined ? null : { lado: OPOSTO[cx.ladoDaPorta] }
  const ref = cx.e.colocadas.find((c) => c.peca === onde.oposta)
  const costas = ref?.costas ?? ref?.pos.abraca
  return ref === undefined || costas === undefined ? null : { lado: OPOSTO[costas], ref }
}

function notaDaPorta(cx: Contexto, pos: Posicao, porta: 'longe' | 'perto' | undefined): number {
  if (porta === undefined) return 0
  const d = distanciaAPorta(cx, pos)
  return porta === 'longe' ? d : -d
}

/** Todas as casas da beira `lado` do bloco têm parede lisa (encosto) desse lado. */
function encostaNoLado(g: GradeDaSala, pos: Posicao, lado: Lado): boolean {
  return beiraDoBloco(g, pos, lado).every((i) => g.dentro[i] === 1 && (g.encosto[i] & BIT_DO_LADO[lado]) !== 0)
}

/** As casas atrás da beira `lado` são de chão livre e, depois delas, há parede: o corredor de quem serve no balcão. */
function temCorredorAtras(g: GradeDaSala, pos: Posicao, lado: Lado): boolean {
  return beiraDoBloco(g, pos, lado).every((i) => {
    if ((g.barra[i] & BIT_DO_LADO[lado]) !== 0) return false
    const j = vizinha(g, i, lado)
    return j >= 0 && g.dentro[j] === 1 && (g.encosto[j] & BIT_DO_LADO[lado]) !== 0
  })
}

function todasAsPosicoes(g: GradeDaSala, cw: number, ch: number, giro: GiroReto, abraca?: Lado): Posicao[] {
  const out: Posicao[] = []
  for (let l = 0; l + ch <= g.linhas; l += 1) for (let c = 0; c + cw <= g.colunas; c += 1) out.push({ c, l, cw, ch, giro, abraca })
  return out
}

/** Quantas casas o meio do bloco fica do meio da parede em que encosta (o altar fica no eixo do templo). */
function foraDoMeio(g: GradeDaSala, pos: Posicao, parede: Lado): number {
  return parede === 'norte' || parede === 'sul' ? Math.abs(pos.c + pos.cw / 2 - g.colunas / 2) : Math.abs(pos.l + pos.ch / 2 - g.linhas / 2)
}

/** Na parede (ou no canto): as costas da peça numa parede lisa; o balcão pode deixar o corredor de quem serve atrás. */
function naParede(cx: Contexto, tipo: TipoMobilia, peca: PecaDoModelo, corredor: boolean): Candidata[] {
  if (peca.onde.em !== 'parede' && peca.onde.em !== 'canto') return []
  const g = cx.e.grade
  const costas = peca.onde.costas ?? 'norte'
  const oposta = paredeOposta(cx, peca)
  const out: Candidata[] = []
  for (const parede of LADOS) {
    const giro = giroPara(costas, parede)
    const { cw, ch } = blocoDaPegada(tipo, giro)
    for (const pos of todasAsPosicoes(g, cw, ch, giro, parede)) {
      if (corredor ? !temCorredorAtras(g, pos, parede) : !encostaNoLado(g, pos, parede)) continue
      if (peca.onde.em === 'canto' && !encostaNoLado(g, pos, LADOS[(LADOS.indexOf(parede) + 1) % 4]) && !encostaNoLado(g, pos, LADOS[(LADOS.indexOf(parede) + 3) % 4])) continue
      const meio = peca.papel === 'altar' ? -PESO_DO_MEIO_DA_PAREDE * foraDoMeio(g, pos, parede) : 0
      const defronte = oposta === null || oposta.lado !== parede ? 0 : PESO_DA_OPOSTA - (oposta.ref === undefined ? 0 : PESO_DO_EIXO * foraDoEixo(pos, oposta.ref.pos, parede))
      out.push({ pos, costas: parede, nota: notaDaPorta(cx, pos, peca.onde.porta) + meio + defronte + cx.sorte() * RUIDO })
    }
  }
  return out
}

function noMeio(cx: Contexto, tipo: TipoMobilia, peca: PecaDoModelo): Candidata[] {
  const g = cx.e.grade
  const porta = peca.onde.em === 'junto' || peca.onde.em === 'defronte' ? undefined : peca.onde.porta
  const out: Candidata[] = []
  const t = tamanhoEmCasas(tipo)
  const giros: GiroReto[] = Math.abs(t.largura - t.altura) < 1e-6 ? [0] : [0, 90]
  for (const giro of giros) {
    const { cw, ch } = blocoDaPegada(tipo, giro)
    for (const pos of todasAsPosicoes(g, cw, ch, giro)) {
      let folga = 2
      for (let l = pos.l; l < pos.l + ch; l += 1) for (let c = pos.c; c < pos.c + cw; c += 1) folga = Math.min(folga, Math.max(0, cx.folga[l * g.colunas + c]))
      out.push({ pos, nota: folga * PESO_DA_FOLGA + notaDaPorta(cx, pos, porta) + cx.sorte() * RUIDO })
    }
  }
  return out
}

/** O bloco `b` fica colado (ou a uma casa) do bloco `r`. */
function vizinhoDoBloco(b: Posicao, r: Posicao): boolean {
  return b.c <= r.c + r.cw && b.c + b.cw >= r.c && b.l <= r.l + r.ch && b.l + b.ch >= r.l
}

/** De que lado de `r` (no quadro) fica o bloco `b`: o eixo em que os meios mais se afastam. */
function ladoDoBloco(b: Posicao, r: Posicao): Lado {
  const dx = b.c + b.cw / 2 - (r.c + r.cw / 2)
  const dy = b.l + b.ch / 2 - (r.l + r.ch / 2)
  if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? 'leste' : 'oeste'
  return dy >= 0 ? 'sul' : 'norte'
}

/**
 * Junto de outra peça já posta: colado num lado dela, com o mesmo giro. As três beiras, da revisão de 18/12:
 * - pela frente (o lado oposto à parede) ou em volta da peça solta, ela abraça a outra e anda até a beira do MÓVEL, não
 *   só do bloco dele (`desvioAteORef`); atrás (o barril atrás do balcão), ela abraça a parede de trás;
 * - ao longo da parede (o criado-mudo da cama, o fole da fornalha), ela fica rente à outra e, se a outra encosta numa
 *   parede, encosta na mesma parede: nunca solta no meio do chão;
 * - `cadaLado`: um de cada lado da outra (os dois criados-mudos), o lado ainda vazio primeiro.
 */
function juntoDe(cx: Contexto, tipo: TipoMobilia, peca: PecaDoModelo): Candidata[] {
  if (peca.onde.em !== 'junto') return []
  const onde = peca.onde
  const refs = cx.e.colocadas.filter((c) => c.peca === onde.de)
  if (refs.length === 0) return []
  const irmas = cx.e.colocadas.filter((c) => c.peca === peca.id)
  const ref = onde.cadaLado === true
    ? refs.reduce((a, b) => (irmas.filter((x) => vizinhoDoBloco(x.pos, b.pos)).length < irmas.filter((x) => vizinhoDoBloco(x.pos, a.pos)).length ? b : a))
    : refs[Math.floor(cx.sorte() * refs.length)]
  const g = cx.e.grade
  const r = ref.pos
  const lados = onde.cadaLado === true ? [ladoGirado('leste', r.giro), ladoGirado('oeste', r.giro)] : onde.lado === undefined ? LADOS : [ladoGirado(onde.lado, r.giro)]
  const ocupados = new Set(irmas.filter((x) => vizinhoDoBloco(x.pos, r)).map((x) => ladoDoBloco(x.pos, r)))
  const naParede = r.abraca !== undefined && encostaNoLado(g, r, r.abraca)
  const giro = r.giro
  const { cw, ch } = blocoDaPegada(tipo, giro)
  const out: Candidata[] = []
  for (const lado of lados) {
    const paralelo = r.abraca !== undefined && (lado === r.abraca || lado === OPOSTO[r.abraca])
    const atras = r.abraca !== undefined && lado === r.abraca
    const abraca = atras ? lado : paralelo || r.abraca === undefined ? OPOSTO[lado] : r.abraca
    const posicoes: Posicao[] = []
    if (lado === 'norte' || lado === 'sul') {
      const l = lado === 'norte' ? r.l - ch : r.l + r.ch
      for (let c = r.c - cw + 1; c < r.c + r.cw; c += 1) posicoes.push({ c, l, cw, ch, giro, abraca })
    } else {
      const c = lado === 'oeste' ? r.c - cw : r.c + r.cw
      for (let l = r.l - ch + 1; l < r.l + r.ch; l += 1) posicoes.push({ c, l, cw, ch, giro, abraca })
    }
    const vazio = onde.cadaLado === true && !ocupados.has(lado) ? 4 * RUIDO : 0
    for (const pos of posicoes) {
      const ao = paralelo || r.abraca === undefined ? undefined : r.abraca
      const alinhada = (abraca === 'norte' && pos.l === r.l) || (abraca === 'sul' && pos.l + ch === r.l + r.ch) || (abraca === 'oeste' && pos.c === r.c) || (abraca === 'leste' && pos.c + cw === r.c + r.cw)
      if (ao !== undefined && (!alinhada || (naParede && !encostaNoLado(g, pos, ao)))) continue
      out.push({ pos: atras ? pos : semSobrepor(cx.e, tipo, desvioAteORef(tipo, pos, ref, lado)), costas: ao, nota: (alinhada ? RUIDO : 0) + vazio + cx.sorte() * RUIDO })
    }
  }
  return out
}

/**
 * Frente a frente com outra peça (o sofá diante da lareira, o cliente diante da mesa do detetive): na frente dela, a
 * `folga` casas (até `ALEM_DA_FOLGA` além, perdendo), no eixo dela e com a frente virada para ela. A outra solta no
 * meio vale de todos os lados.
 */
function defronteDe(cx: Contexto, tipo: TipoMobilia, peca: PecaDoModelo): Candidata[] {
  if (peca.onde.em !== 'defronte') return []
  const onde = peca.onde
  const refs = cx.e.colocadas.filter((c) => c.peca === onde.de)
  if (refs.length === 0) return []
  const folga = Math.max(0, Math.min(3, Math.round(onde.folga ?? 1)))
  const uso = usoDoObjeto(tipo)
  const frente = uso !== undefined && uso.papel === 'assento' && !uso.frente.includes('sul') ? (uso.frente[0] ?? 'sul') : 'sul'
  const out: Candidata[] = []
  for (const ref of refs) {
    const r = ref.pos
    const dono = ref.costas ?? r.abraca
    for (const lado of dono === undefined ? LADOS : [OPOSTO[dono]]) {
      const giro = giroPara(frente, OPOSTO[lado])
      const { cw, ch } = blocoDaPegada(tipo, giro)
      for (let alem = 0; alem <= ALEM_DA_FOLGA; alem += 1) {
        const d = folga + alem
        const posicoes: Posicao[] = []
        if (lado === 'norte' || lado === 'sul') {
          const l = lado === 'norte' ? r.l - d - ch : r.l + r.ch + d
          for (let c = r.c - cw + 1; c < r.c + r.cw; c += 1) posicoes.push({ c, l, cw, ch, giro })
        } else {
          const c = lado === 'oeste' ? r.c - d - cw : r.c + r.cw + d
          for (let l = r.l - ch + 1; l < r.l + r.ch; l += 1) posicoes.push({ c, l, cw, ch, giro })
        }
        for (const pos of posicoes) out.push({ pos, nota: -alem * 2 * RUIDO - PESO_DO_EIXO * foraDoEixo(pos, r, lado === 'norte' || lado === 'sul' ? 'norte' : 'leste') + cx.sorte() * RUIDO })
      }
    }
  }
  return out
}

/** O lado do fundo do templo: as costas da peça principal; sem ela, o norte. */
function fundoDaSala(cx: Contexto, principal: string): { lado: Lado; ref: Colocada | undefined } {
  const ref = cx.e.colocadas.find((c) => c.peca === principal)
  return { lado: ref?.pos.abraca ?? 'norte', ref }
}

/** Distância (em casas) do bloco à parede do `fundo`. */
function distanciaAoFundo(g: GradeDaSala, pos: Posicao, fundo: Lado): number {
  if (fundo === 'norte') return pos.l
  if (fundo === 'sul') return g.linhas - (pos.l + pos.ch)
  if (fundo === 'oeste') return pos.c
  return g.colunas - (pos.c + pos.cw)
}

/** O corredor do meio do templo: a faixa de casas do eixo da peça principal até a outra parede. */
function marcarCorredor(cx: Contexto, fundo: Lado, ref: Colocada | undefined): void {
  const g = cx.e.grade
  const vertical = fundo === 'norte' || fundo === 'sul'
  const inicio = ref === undefined ? 0 : vertical ? ref.pos.c : ref.pos.l
  const largura = ref === undefined ? (vertical ? g.colunas : g.linhas) : vertical ? ref.pos.cw : ref.pos.ch
  const meio = inicio + largura / 2
  const faixa = Number.isInteger(meio) ? [meio - 1, meio] : [Math.floor(meio)]
  for (let i = 0; i < g.dentro.length; i += 1) {
    const eixo = vertical ? i % g.colunas : Math.floor(i / g.colunas)
    if (faixa.includes(eixo)) cx.e.reservada[i] = 1
  }
}

/** Em fileira: viradas para o fundo, enchendo das mais perto às mais longe, com uma fileira vazia na frente da principal. */
function emFileira(cx: Contexto, tipo: TipoMobilia, principal: string): Candidata[] {
  const g = cx.e.grade
  const { lado: fundo, ref } = fundoDaSala(cx, principal)
  const uso = usoDoObjeto(tipo)
  const frente = uso !== undefined && uso.papel === 'assento' && !uso.frente.includes('sul') ? (uso.frente[0] ?? 'sul') : 'sul'
  const giro = giroPara(frente, fundo)
  const { cw, ch } = blocoDaPegada(tipo, giro)
  const vertical = fundo === 'norte' || fundo === 'sul'
  const fundoDaRef = ref === undefined ? 0 : distanciaAoFundo(g, ref.pos, fundo) + (vertical ? ref.pos.ch : ref.pos.cw) + 1
  const eixo = vertical ? g.colunas / 2 : g.linhas / 2
  const out: Candidata[] = []
  for (const pos of todasAsPosicoes(g, cw, ch, giro)) {
    const d = distanciaAoFundo(g, pos, fundo)
    if (d < fundoDaRef) continue
    const lateral = Math.abs((vertical ? pos.c + cw / 2 : pos.l + ch / 2) - eixo)
    out.push({ pos, nota: -d * 100 - lateral })
  }
  return out
}

/** Os lados de onde a peça tem de ser alcançável. */
function chegadaDa(peca: PecaDoModelo, tipo: TipoMobilia, c: Candidata, comCorredor: boolean): Lado[] {
  if (peca.papel === 'enfeite' || ehDeChao(tipo)) return []
  const uso = usoDoObjeto(tipo)
  if (peca.papel === 'balcao' && uso !== undefined && uso.papel === 'balcao') {
    const frente = uso.frente.map((l) => ladoGirado(l, c.pos.giro))
    // O balcão no meio (a ilha da cozinha) se serve por trás: as banquetas podem tomar a frente inteira.
    if (peca.onde.em === 'meio') return [...frente, ...frente.map((l) => OPOSTO[l])]
    return comCorredor && c.costas !== undefined ? [...frente, c.costas] : frente
  }
  return c.costas === undefined ? LADOS.slice() : LADOS.filter((l) => l !== c.costas)
}

interface Item {
  readonly peca: PecaDoModelo
  /** O tipo sorteado (o primeiro de `tipos`): é o que conta para a ordem das maiores às menores. */
  readonly tipo: TipoMobilia
  /** Os tipos na ordem de tentar: o que não cabe passa ao seguinte antes de faltar. */
  readonly tipos: readonly TipoMobilia[]
  readonly quantas: number
}

function candidatasDa(cx: Contexto, item: Item, modelo: ModeloDeInterior, corredor: boolean): Candidata[] {
  const { peca, tipo } = item
  switch (peca.onde.em) {
    case 'parede':
    case 'canto':
      return naParede(cx, tipo, peca, corredor)
    case 'meio':
      return noMeio(cx, tipo, peca)
    case 'fileira':
      return emFileira(cx, tipo, modelo.principal)
    case 'junto':
      return juntoDe(cx, tipo, peca)
    case 'defronte':
      return defronteDe(cx, tipo, peca)
  }
}

/** As cadeiras da mesa, pela quantidade escolhida. */
function quantasCadeiras(peca: PecaDoModelo, opcoes: OpcoesDoArranjo): { min: number; max: number } {
  const c = peca.cadeiras
  if (c === undefined) return { min: 0, max: 0 }
  const fator = FATOR_DA_QUANTIDADE[opcoes.quantidade ?? 'media']
  return { min: c.min, max: Math.max(c.min, Math.min(c.max, Math.round(c.max * Math.min(1, fator)))) }
}

/** Uma cópia da peça: cada tipo na ordem, até um caber. Devolve se entrou. */
function porUma(cx: Contexto, item: Item, modelo: ModeloDeInterior, opcoes: OpcoesDoArranjo): boolean {
  return item.tipos.some((tipo) => porUmaDoTipo(cx, { ...item, tipo }, modelo, opcoes))
}

/** Uma cópia da peça no tipo `item.tipo`: as posições na ordem da nota, até o teto de tentativas. Devolve se entrou. */
function porUmaDoTipo(cx: Contexto, item: Item, modelo: ModeloDeInterior, opcoes: OpcoesDoArranjo): boolean {
  const chao = ehDeChao(item.tipo)
  const corredores = item.peca.papel === 'balcao' && item.peca.onde.em === 'parede' ? [true, false] : [false]
  const cadeira = item.peca.cadeiras === undefined ? null : candidatoDaPeca(item.peca.cadeiras.candidatos, opcoes.epoca ?? EPOCA_PADRAO, opcoes.padrao ?? PADRAO_PADRAO, cx.sorte)
  const nCadeiras = quantasCadeiras(item.peca, opcoes)
  for (const corredor of corredores) {
    const candidatas = candidatasDa(cx, item, modelo, corredor).sort((a, b) => b.nota - a.nota)
    let tentativas = 0
    for (const c of candidatas) {
      if (tentativas >= TENTATIVAS_POR_PECA) break
      if (!cabe(cx.e, c.pos, chao)) continue
      tentativas += 1
      const mesa = item.peca.papel === 'mesaComCadeiras'
      // As costas só valem na parede de verdade (o balcão com o corredor atrás não encosta): a parede torta lê delas.
      const costas = c.costas !== undefined && !corredor && encostaNoLado(cx.e.grade, c.pos, c.costas) ? c.costas : undefined
      const col: Colocada = { peca: item.peca.id, tipo: item.tipo, pos: c.pos, chao, chegada: mesa ? [] : chegadaDa(item.peca, item.tipo, c, corredor), costas }
      if (!tentar(cx.e, col)) continue
      if (!mesa || cadeira === null) return true
      const vagas = Math.min(nCadeiras.max, cx.teto - cx.e.colocadas.length)
      const postas = cadeirasEmVolta(cx.e, col, cadeira, vagas, cx.sorte)
      if (postas.length >= nCadeiras.min || ehMesaComAssentos(item.tipo)) return true
      for (const p of postas.reverse()) desfazer(cx.e, p)
      desfazer(cx.e, col)
    }
  }
  return false
}

function ehMesaComAssentos(tipo: TipoMobilia): boolean {
  const uso = usoDoObjeto(tipo)
  return uso !== undefined && uso.papel !== 'assento' && uso.lugares !== undefined
}

/** As peças na ordem de pôr: a principal, as obrigatórias das maiores às menores, o resto; o "junto" depois da outra. */
function ordemDasPecas(modelo: ModeloDeInterior, itens: readonly Item[]): Item[] {
  const area = (it: Item): number => {
    const t = tamanhoEmCasas(it.tipo)
    return t.largura * t.altura
  }
  const principal = itens.filter((it) => it.peca.id === modelo.principal)
  const obrigatorias = itens.filter((it) => it.peca.obrigatoria && it.peca.id !== modelo.principal).sort((a, b) => area(b) - area(a))
  const resto = itens.filter((it) => !it.peca.obrigatoria && it.peca.id !== modelo.principal)
  const fila = [...principal, ...obrigatorias, ...resto]
  const out: Item[] = []
  const postos = new Set<string>()
  for (let volta = 0; volta < fila.length && out.length < fila.length; volta += 1) {
    for (const it of fila) {
      if (postos.has(it.peca.id)) continue
      const espera = deQuemDepende(it.peca)
      if (espera !== null && !postos.has(espera) && fila.some((x) => x.peca.id === espera)) continue
      out.push(it)
      postos.add(it.peca.id)
    }
  }
  return out
}

/** Quantas cópias da peça entram: o mínimo, mais uma a cada `porCasas` casas, escalado pela quantidade e pelo padrão. */
function quantasDaPeca(peca: PecaDoModelo, area: number, opcoes: OpcoesDoArranjo): number {
  const { min, max, porCasas } = peca.quantas
  const extra = porCasas === undefined || porCasas <= 0 ? 0 : Math.floor(area / porCasas)
  const fator = FATOR_DA_QUANTIDADE[opcoes.quantidade ?? 'media'] * FATOR_DO_PADRAO[opcoes.padrao ?? PADRAO_PADRAO]
  return Math.max(0, Math.min(max, min + Math.round(extra * fator)))
}

/**
 * Os móveis como vão ao mapa. A peça de costas na parede torta gira e anda até ela (`paredeTorta.ts`), uma por vez,
 * sem cair por cima de nenhuma outra (das já ajustadas, a pegada final; das outras, a do bloco).
 */
function pecasNaParede(grade: GradeDaSala, colocadas: readonly Colocada[]): PecaPosta[] {
  const finais = colocadas.map((c) => {
    const r = retanguloNoQuadro(c.tipo, c.pos)
    return cantosGirados({ x: (r.x1 + r.x2) / 2, y: (r.y1 + r.y2) / 2 }, (r.x2 - r.x1) / 2, (r.y2 - r.y1) / 2, 0)
  })
  return colocadas.map((c, k) => {
    const ajuste = ajusteNaParedeTorta(grade, c, finais.filter((_, j) => j !== k))
    if (ajuste !== null) {
      const r = retanguloNoQuadro(c.tipo, c.pos)
      finais[k] = cantosGirados({ x: (r.x1 + r.x2) / 2 + ajuste.dx, y: (r.y1 + r.y2) / 2 + ajuste.dy }, (r.x2 - r.x1) / 2, (r.y2 - r.y1) / 2, ajuste.graus)
    }
    return pecaNoMundo(grade, c, ajuste)
  })
}

/** Arranja o modelo na sala. Nada aqui muda a grade; o resultado é a lista de móveis e o que faltou. */
export function arranjar(grade: GradeDaSala, modeloDaEscolha: ModeloDeInterior, opcoes: OpcoesDoArranjo = {}): Arranjo {
  const semente = opcoes.semente ?? 1
  const sorte = sorteioDaSemente(semente)
  const epoca = opcoes.epoca ?? EPOCA_PADRAO
  const padrao = opcoes.padrao ?? PADRAO_PADRAO
  // A variante da semente (ou a forçada): daqui em diante o "modelo" é ela, com a principal e as peças dela.
  const variante = varianteDaVez(grade, modeloDaEscolha, epoca, padrao, semente, opcoes.variante)
  const modelo: ModeloDeInterior = variante.id === VARIANTE_DE_BASE ? modeloDaEscolha : { ...modeloDaEscolha, principal: variante.principal, pecas: variante.pecas }
  const faixa = faixaLivre(grade, opcoes.faixa)
  const e = novoEstado(grade, faixa.reservada)
  const portas = grade.portas.filter((p) => !p.secreta)
  const cx: Contexto = {
    e,
    sorte,
    folga: folgaAteAParede(grade),
    portas: portas.map((p) => p.ancora),
    ladoDaPorta: portas.length === 0 ? undefined : ladoDaPorta(grade, portas[0].ancora),
    teto: limitarNaFaixa(opcoes.teto ?? TETO_DE_PECAS.padrao, TETO_DE_PECAS),
  }
  // O meio vazio (a nave da capela sem bancos, o lugar do cavalo no ferrador): nenhum móvel a esta folga da parede.
  if (variante.meioLivre !== undefined) for (let i = 0; i < grade.dentro.length; i += 1) if (cx.folga[i] >= variante.meioLivre) e.reservada[i] = 1
  let area = 0
  for (let i = 0; i < grade.dentro.length; i += 1) if (grade.dentro[i] === 1 && grade.ocupada[i] === 0) area += 1
  const faltou: FaltaDoArranjo[] = []
  const itens: Item[] = []
  for (const peca of modelo.pecas) {
    if (peca.padroes !== undefined && !peca.padroes.includes(padrao)) continue
    if (peca.papel === 'enfeite' && opcoes.enfeites === false) continue
    const quantas = quantasDaPeca(peca, area, opcoes)
    if (quantas === 0) continue
    const tipos = candidatosEmOrdem(peca.candidatos, epoca, padrao, sorte, peca.ordem === true)
    if (tipos.length === 0) {
      if (peca.obrigatoria || peca.quantas.min > 0) faltou.push({ peca: peca.id, motivo: 'sem-candidato', tipo: peca.candidatos[0]?.tipo })
      continue
    }
    itens.push({ peca, tipo: tipos[0], tipos, quantas })
  }
  let corredorMarcado = false
  for (const item of ordemDasPecas(modelo, itens)) {
    if (item.peca.onde.em === 'fileira' && !corredorMarcado) {
      const { lado, ref } = fundoDaSala(cx, modelo.principal)
      marcarCorredor(cx, lado, ref)
      corredorMarcado = true
    }
    let postas = 0
    for (let k = 0; k < item.quantas && e.colocadas.length < cx.teto; k += 1) if (porUma(cx, item, modelo, opcoes)) postas += 1
    if (postas < Math.max(item.peca.quantas.min, item.peca.obrigatoria ? 1 : 0) && e.colocadas.length < cx.teto) faltou.push({ peca: item.peca.id, motivo: 'nao-coube', tipo: item.tipo })
  }
  return { pecas: pecasNaParede(grade, e.colocadas), faltou, variante: variante.id }
}
