import type { TipoMobilia } from '../../types/map'
import { usoDoObjeto } from '../../lib/mobilia/usoDoObjeto'
import { AREA_PEQUENA, aoLongoNorteSul, lugaresNaParede, medidaNaParede, naFaceDa, type NaParede, ocupado, porExato, type Ret, type Sala, sobrepoe, temParede } from './baseDaSala'
import type { Colocada } from './colocacao'
import { FOGO_DA_PORTA, FOGOES_DE_IMAGEM } from './ganchosDaCozinha'
import { type Lado, LADOS, OPOSTO } from './gradeDaSala'
import { naFaixaDa, passagemLivre, type PortaDoQuarto } from './grupoDoQuarto'
import type { ArrumacaoDaCozinha, VarianteDoInterior } from './modelos'
import { emGrupo, pegadaLocal, type PontoLocal } from './salao'

/*
 * A LINHA DA COZINHA (20/12/2026): o fogo de costas na parede com a boca livre e longe da porta (C-1, C-2), o que fica
 * junto dele (C-3), a fila de bancadas emendada em linha ou em L com a pia perto do fogão (C-4, C-6, C-8), e as mesas
 * com a volta livre (C-9, C-10), de `docs/design/referencias-casas/cozinha.md` §4. Tudo no quadro LOCAL de `salao.ts`
 * e em posição de verdade, pela pegada (`porExato`). Quem chama: `arrumacaoCozinha.ts`.
 */

/** O fogo posto: a peça, a parede, o meio dele ao longo dela, o comprimento e o fundo (onde a boca começa). */
export interface FogoPosto {
  readonly col: Colocada
  readonly lado: Lado
  readonly ao: number
  readonly comprido: number
  readonly fundo: number
}

/** O estado de uma tentativa na cozinha: o da sala de estar (`Sala`), mais o que é só da cozinha. */
export interface Cozinha extends Sala {
  readonly arrumacao: ArrumacaoDaCozinha
  readonly variante: VarianteDoInterior
  /** O arco de cada porta e a casa depois dele, e a linha dela. */
  readonly portas: readonly PortaDoQuarto[]
  /** C-2, C-5, C-6 e C-9, das opções. */
  readonly boca: number
  readonly frente: number
  readonly ateAAgua: number
  readonly volta: number
  fogo: FogoPosto | null
  /** Onde o fogo foi posto (`tipo@lado@ao`); os lugares que já falharam no mundo nesta tentativa do fundo. */
  fogoEm: string | null
  readonly fogoFora: ReadonlySet<string>
  /** A água (a pia; no medieval, o balde). */
  agua: Colocada | null
  /** As peças da fila (C-4). */
  readonly fila: Colocada[]
  /** A linha que começa no fogo, ao longo da parede dele (C-4 no pobre): de onde a onde ela vai; `null` = sem fogo. */
  linha: { de: number; ate: number } | null
}

/** A folga entre peças coladas (a lenha no fogo, o balde, a pia do fogão pobre). */
const COLA = 0.03
/** A folga entre os módulos da fila: as pegadas não se tocam (a conferência no mundo não as empurra) e emendam (C-4). */
const EMENDA_DA_FILA = 0.01
const FOLGA_DA_CADEIRA = 0.1
/** A mesa solta anda até `ate` do ponto pedido, de quarto em quarto de casa. */
const PASSO_DA_MESA = 0.25

export const ehFogo = (tipo: TipoMobilia): boolean =>
  tipo === 'lareira' || tipo === 'lareiraDeCoifa' || tipo === 'fogao' || tipo === 'fogueira' || tipo === 'salamandra' || FOGOES_DE_IMAGEM.has(tipo)
/** O centro da peça posta, no quadro local. */
export function centroDa(k: Sala, c: Colocada): PontoLocal | null {
  const r = k.pegadas.get(c)
  return r === undefined ? null : { x: (r.x1 + r.x2) / 2, y: (r.y1 + r.y2) / 2 }
}

export const distanciaEntre = (a: PontoLocal, b: PontoLocal): number => Math.hypot(a.x - b.x, a.y - b.y)

/** O meio da boca do fogo (a beira da frente dele). */
export function bocaDo(k: Cozinha, f: FogoPosto): PontoLocal {
  return naFaceDa(k, f.lado, f.ao, f.fundo)
}

/** O retângulo cresce `d` de cada lado. */
const crescer = (r: Ret, d: number): Ret => ({ x1: r.x1 - d, y1: r.y1 - d, x2: r.x2 + d, y2: r.y2 + d })

/**
 * A faixa da volta (1,02) que passa da face só por isto ainda conta como dentro: o aceite mede 1 casa e tolera um
 * pouco dentro da parede, então a passagem de 0,95 já é dele.
 */
const FOLGA_DA_FAIXA = 0.08
const cortarNoLimite = (k: Sala, r: Ret): Ret => ({ x1: Math.max(r.x1, k.limite.x1), y1: Math.max(r.y1, k.limite.y1), x2: Math.min(r.x2, k.limite.x2), y2: Math.min(r.y2, k.limite.y2) })

const dentroDoLimite = (k: Sala, r: Ret): boolean => r.x1 >= k.limite.x1 - 1e-6 && r.y1 >= k.limite.y1 - 1e-6 && r.x2 <= k.limite.x2 + 1e-6 && r.y2 <= k.limite.y2 + 1e-6

/**
 * O retângulo fica a menos de `d` (em linha reta) da linha de alguma porta. A linha é a das casas da frente dela, mais
 * larga que o vão: a conta erra para o lado seguro.
 */
export function pertoDaPorta(k: Cozinha, r: Ret, d: number): boolean {
  return k.portas.some((p) => {
    const gx = Math.max(0, Math.min(p.de.x, p.ate.x) - r.x2, r.x1 - Math.max(p.de.x, p.ate.x))
    const gy = Math.max(0, Math.min(p.de.y, p.ate.y) - r.y2, r.y1 - Math.max(p.de.y, p.ate.y))
    return Math.hypot(gx, gy) < d
  })
}

/** O retângulo pisa o arco de alguma porta ou a casa depois dele. */
export const naFrenteDaPorta = (k: Cozinha, r: Ret): boolean => k.portas.some((p) => sobrepoe(r, p.frente))

/**
 * C-1 e C-2: o fogo de costas numa parede, a `FOGO_DA_PORTA` ou mais da linha de toda porta, fora do arco, com a boca
 * livre (`boca` casas na frente, na largura dele, guardadas para ninguém pisar). O primeiro tipo que cabe.
 */
export function porFogo(k: Cozinha, peca: string, tipos: readonly TipoMobilia[], o: NaParede = {}, cabe?: (lado: Lado, ao: number, comprido: number) => boolean): FogoPosto | null {
  for (const tipo of tipos)
    // O meio das paredes primeiro; o canto por último (na cozinha pequena de 2 portas é o único lugar longe delas).
    for (const { lado, ao } of [...lugaresNaParede(k, tipo, o), ...(o.canto === true ? [] : lugaresNaParede(k, tipo, { ...o, canto: true }))]) {
      const lugar = `${tipo}@${lado}@${ao.toFixed(3)}`
      if (k.fogoFora.has(lugar)) continue
      const { comprido, fundo } = medidaNaParede(k, tipo, lado)
      if (cabe !== undefined && !cabe(lado, ao, comprido)) continue
      const corpo = naFaixaDa(k, lado, ao - comprido / 2, ao + comprido / 2, 0, fundo)
      if (pertoDaPorta(k, corpo, FOGO_DA_PORTA) || naFrenteDaPorta(k, corpo)) continue
      const boca = naFaixaDa(k, lado, ao - comprido / 2, ao + comprido / 2, fundo, fundo + k.boca)
      if (!passagemLivre(k, boca)) continue
      const col = porExato(k, peca, tipo, naFaceDa(k, lado, ao, fundo / 2), lado, { encosta: true, chegada: [OPOSTO[lado]] })
      if (col === null) continue
      k.livres.push(boca)
      k.fogo = { col, lado, ao, comprido, fundo }
      k.linha = { de: ao - comprido / 2, ate: ao + comprido / 2 }
      k.fogoEm = lugar
      return k.fogo
    }
  return null
}

/**
 * C-4 no pobre (3ª volta, 20/12/2026): o fogo em `ao` deixa, na parede dele, lugar para as `pecas` coladas (a pia e o
 * armário), todas de um lado ou repartidas entre os dois. Só a medida da parede; a porta e o resto o `colarNaParede` confere.
 */
export function cabeALinha(k: Cozinha, pecas: readonly TipoMobilia[]): (lado: Lado, ao: number, comprido: number) => boolean {
  return (lado, ao, comprido) => {
    const L = k.limite
    const [de, ate] = aoLongoNorteSul(lado) ? [L.x1, L.x2] : [L.y1, L.y2]
    const antes = ao - comprido / 2 - de
    const depois = ate - (ao + comprido / 2)
    const medidas = pecas.map((t) => medidaNaParede(k, t, lado).comprido + COLA)
    const total = medidas.reduce((s, m) => s + m, 0)
    // Cada repartição: as primeiras `n` de um lado, o resto do outro (e o contrário).
    for (let n = 0; n <= medidas.length; n += 1) {
      const um = medidas.slice(0, n).reduce((s, m) => s + m, 0)
      const outro = total - um
      if ((antes >= um - 1e-6 && depois >= outro - 1e-6) || (depois >= um - 1e-6 && antes >= outro - 1e-6)) return true
    }
    return false
  }
}

/** C-3: a peça de costas na mesma parede do fogo, colada de um lado dele (a lenha, o caldeirão, o balde, a pia pobre). */
export function juntoDoFogo(k: Cozinha, peca: string, tipo: TipoMobilia, frente = 0): Colocada | null {
  const f = k.fogo
  return f === null ? null : colarNaParede(k, peca, tipo, frente, f.ao - f.comprido / 2, f.ao + f.comprido / 2)
}

/** C-4 no pobre: a peça de costas na parede do fogo, emendada numa ponta da linha que começa nele (a bancada, o armário). */
export function naPontaDaLinha(k: Cozinha, peca: string, tipo: TipoMobilia, frente = 0): Colocada | null {
  return k.linha === null ? null : colarNaParede(k, peca, tipo, frente, k.linha.de, k.linha.ate)
}

/**
 * L-5 (3ª volta, 20/12/2026): a peça colada só do lado `s` do fogo (-1 = o `ao` menor, 1 = o maior), sem sorte; a caixa
 * de lenha do lado da fornalha.
 */
export function juntoDoFogoNoLado(k: Cozinha, peca: string, tipo: TipoMobilia, frente: number, s: number): Colocada | null {
  const f = k.fogo
  return f === null ? null : colarNaParede(k, peca, tipo, frente, f.ao - f.comprido / 2, f.ao + f.comprido / 2, [s])
}

/** L-5: a peça emendada só na ponta `s` da linha (-1 = o `ao` menor, 1 = o maior), sem sorte; o armário da D pobre. */
export function naPontaDaLinhaNoLado(k: Cozinha, peca: string, tipo: TipoMobilia, frente: number, s: number): Colocada | null {
  return k.linha === null ? null : colarNaParede(k, peca, tipo, frente, k.linha.de, k.linha.ate, [s])
}

/** Cola a peça num dos lados do trecho `de`..`ate` da parede do fogo (o lado sorteado primeiro) e estica a linha. */
function colarNaParede(k: Cozinha, peca: string, tipo: TipoMobilia, frente: number, de: number, ate: number, soNos?: readonly number[]): Colocada | null {
  const f = k.fogo
  if (f === null) return null
  const { comprido, fundo } = medidaNaParede(k, tipo, f.lado)
  for (const s of soNos ?? (k.s.sorte() < 0.5 ? [-1, 1] : [1, -1])) {
    const ao = s < 0 ? de - COLA - comprido / 2 : ate + COLA + comprido / 2
    if (!temParede(k, f.lado, ao - comprido / 2, ao + comprido / 2)) continue
    const corpo = naFaixaDa(k, f.lado, ao - comprido / 2, ao + comprido / 2, 0, fundo)
    if (naFrenteDaPorta(k, corpo)) continue
    const livre = frente > 0 ? naFaixaDa(k, f.lado, ao - comprido / 2, ao + comprido / 2, fundo, fundo + frente) : null
    if (livre !== null && !passagemLivre(k, livre)) continue
    const col = porExato(k, peca, tipo, naFaceDa(k, f.lado, ao, fundo / 2), f.lado, { encosta: true, chegada: LADOS.filter((l) => l !== f.lado) })
    if (col === null) continue
    if (livre !== null) k.livres.push(livre)
    if (k.linha !== null) k.linha = { de: Math.min(k.linha.de, ao - comprido / 2), ate: Math.max(k.linha.ate, ao + comprido / 2) }
    return col
  }
  return null
}

export interface Encosto {
  /** A frente que fica livre (casas); 0 = nenhuma. */
  readonly frente: number
  /** Só nos cantos. */
  readonly canto?: boolean
  /** Perto deste ponto primeiro (a boca do fogo, a primeira peça da fileira). */
  readonly perto?: PontoLocal
  /** O centro a até isto do centro do fogo (C-6); ausente = qualquer lugar. */
  readonly ateDoFogo?: number
  /** O centro a até isto do `perto` (o banquinho da boca, C-16); ausente = qualquer lugar. */
  readonly ateDoPerto?: number
  /** Só nestas paredes; ausente = todas. */
  readonly lados?: readonly Lado[]
}

/** A parede local de cada porta (a linha dela fica na face de uma parede). */
export function paredesDasPortas(k: Cozinha): Lado[] {
  const L = k.limite
  const lados = k.portas.map((p): Lado => {
    if (Math.abs(p.de.y - p.ate.y) < 1e-6) return Math.abs(p.de.y - L.y1) < Math.abs(p.de.y - L.y2) ? 'norte' : 'sul'
    return Math.abs(p.de.x - L.x1) < Math.abs(p.de.x - L.x2) ? 'oeste' : 'leste'
  })
  return LADOS.filter((l) => lados.includes(l))
}

/** Quantas peças postas encostam na face da parede `lado` (a até `ate`). */
export function pecasNaParede(k: Cozinha, lado: Lado, ate: number): number {
  const L = k.limite
  let n = 0
  for (const r of k.pegadas.values()) {
    const d = lado === 'norte' ? r.y1 - L.y1 : lado === 'sul' ? L.y2 - r.y2 : lado === 'oeste' ? r.x1 - L.x1 : L.x2 - r.x2
    if (d <= ate) n += 1
  }
  return n
}

/** A peça de costas numa parede, fora do arco das portas, com a frente livre; a perto do ponto primeiro. */
export function encostar(k: Cozinha, peca: string, tipo: TipoMobilia, e: Encosto): Colocada | null {
  const fogo = k.fogo === null ? null : centroDa(k, k.fogo.col)
  const centroNa = (lado: Lado, ao: number): PontoLocal => naFaceDa(k, lado, ao, medidaNaParede(k, tipo, lado).fundo / 2)
  const alvo = e.perto ?? (e.ateDoFogo === undefined || fogo === null ? undefined : fogo)
  const nota = alvo === undefined ? undefined : (lado: Lado, ao: number): number => -3 * distanciaEntre(centroNa(lado, ao), alvo)
  for (const { lado, ao } of lugaresNaParede(k, tipo, { ...(e.canto === true ? { canto: true } : {}), ...(nota === undefined ? {} : { nota }), ...(e.lados === undefined ? {} : { lados: e.lados }) })) {
    const { comprido, fundo } = medidaNaParede(k, tipo, lado)
    const centro = centroNa(lado, ao)
    if (e.ateDoFogo !== undefined && (fogo === null || distanciaEntre(centro, fogo) > e.ateDoFogo)) continue
    if (e.ateDoPerto !== undefined && e.perto !== undefined && distanciaEntre(centro, e.perto) > e.ateDoPerto) continue
    if (naFrenteDaPorta(k, naFaixaDa(k, lado, ao - comprido / 2, ao + comprido / 2, 0, fundo))) continue
    const livre = e.frente > 0 ? naFaixaDa(k, lado, ao - comprido / 2, ao + comprido / 2, fundo, fundo + e.frente) : null
    if (livre !== null && !passagemLivre(k, livre)) continue
    // A chegada pela frente; a peça pequena, a de canto e o assento também pelos lados.
    const pequena = comprido * fundo <= AREA_PEQUENA || usoDoObjeto(tipo)?.papel === 'assento'
    const chegada = e.canto === true || pequena ? LADOS.filter((l) => l !== lado) : [OPOSTO[lado]]
    const col = porExato(k, peca, tipo, centro, lado, { encosta: true, chegada })
    if (col === null) continue
    if (livre !== null) k.livres.push(livre)
    return col
  }
  return null
}

/** A folga do banquinho da boca para a frente do fogo (sentado diante dele, sem tocar a pegada). */
const FOLGA_DO_BANQUINHO = 0.08

/**
 * C-16 (3ª volta, 20/12/2026): o banquinho DENTRO da boca, num dos lados dela, virado para o fogo (C-2 deixa a banqueta
 * na boca). A boca segue guardada para as outras peças; o banquinho só a pisa nesta chamada. `null` = não coube.
 */
export function banquinhoNaBoca(k: Cozinha, peca: string, tipo: TipoMobilia): Colocada | null {
  const f = k.fogo
  if (f === null) return null
  const costas = OPOSTO[f.lado]
  const { w, h } = pegadaLocal(k.s, tipo, costas)
  const largo = aoLongoNorteSul(f.lado) ? w : h
  const fundo = aoLongoNorteSul(f.lado) ? h : w
  if (largo > f.comprido) return null
  // A mesma conta de `porFogo` dá o mesmo retângulo: só ele sai (outra faixa livre que pise a boca segue barrando).
  const b = naFaixaDa(k, f.lado, f.ao - f.comprido / 2, f.ao + f.comprido / 2, f.fundo, f.fundo + k.boca)
  const boca = k.livres.findIndex((r) => r.x1 === b.x1 && r.y1 === b.y1 && r.x2 === b.x2 && r.y2 === b.y2)
  const guardada = boca < 0 ? [] : k.livres.splice(boca, 1)
  const lados = k.s.sorte() < 0.5 ? [-1, 1] : [1, -1]
  let posto: Colocada | null = null
  for (const lado of lados) {
    const ao = f.ao + lado * (f.comprido / 2 - largo / 2)
    posto = porExato(k, peca, tipo, naFaceDa(k, f.lado, ao, f.fundo + FOLGA_DO_BANQUINHO + fundo / 2), costas, { chegada: LADOS.filter((l) => l !== f.lado) })
    if (posto !== null) break
  }
  k.livres.push(...guardada)
  return posto
}

/** Um módulo da fila: o id na variante e o tipo do catálogo. */
export interface Modulo {
  readonly peca: string
  readonly tipo: TipoMobilia
}

/**
 * A fila (C-4): a perna `a` sai do canto (a 1ª peça é a do canto) e a perna `b` sai do mesmo canto pela outra parede,
 * começando depois do fundo da peça do canto (o L); `b` vazia = a fila reta. As `nucleo` primeiras de cada perna
 * entram juntas ou nenhuma (a pia, o fogão e o que os emenda); as outras, uma a uma, até a primeira que não cabe. A
 * geladeira (C-8), se pedida, vai na ponta da perna `b` (senão, na da `a`).
 */
export interface PlanoDaFila {
  readonly a: readonly Modulo[]
  readonly b: readonly Modulo[]
  readonly nucleo: readonly [number, number]
  readonly geladeira: Modulo | null
}

const faceDe = (k: Sala, lado: Lado): number => (lado === 'norte' ? k.limite.y1 : lado === 'sul' ? k.limite.y2 : lado === 'oeste' ? k.limite.x1 : k.limite.x2)
/** Andando para longe da parede `lado`, a coordenada cresce (+1) ou diminui (-1). */
const sinalDe = (lado: Lado): number => (lado === 'norte' || lado === 'oeste' ? 1 : -1)

/** A frente da fila só pode ter a própria fila (a outra perna do L entra na frente da peça do canto). */
function frenteSemOutras(k: Cozinha, r: Ret): boolean {
  if (!dentroDoLimite(k, r)) return false
  return !k.s.e.colocadas.some((c) => {
    const p = k.pegadas.get(c)
    return p !== undefined && !c.chao && !k.fila.includes(c) && sobrepoe(r, p)
  })
}

/**
 * Um módulo de costas na parede `lado`, de `de` andando `passo`; o fogo com a boca livre e longe da porta. A peça do
 * canto não tem chegada no quadro das casas (as duas vizinhas são da fila): chega-se a ela pela quina, no mundo.
 */
function porModulo(k: Cozinha, m: Modulo, lado: Lado, de: number, passo: number, canto: boolean): { ate: number; frente: Ret | null } | null {
  const { comprido, fundo } = medidaNaParede(k, m.tipo, lado)
  const ao = de + (passo * comprido) / 2
  if (!temParede(k, lado, ao - comprido / 2, ao + comprido / 2)) return null
  const corpo = naFaixaDa(k, lado, ao - comprido / 2, ao + comprido / 2, 0, fundo)
  if (naFrenteDaPorta(k, corpo)) return null
  const fogo = ehFogo(m.tipo)
  const lugar = `${m.tipo}@${lado}@${ao.toFixed(3)}`
  if (fogo && (k.fogoFora.has(lugar) || pertoDaPorta(k, corpo, FOGO_DA_PORTA))) return null
  const frente = naFaixaDa(k, lado, ao - comprido / 2, ao + comprido / 2, fundo, fundo + (fogo ? k.boca : k.frente))
  if (fogo ? !passagemLivre(k, frente) : !frenteSemOutras(k, frente)) return null
  const col = porExato(k, m.peca, m.tipo, naFaceDa(k, lado, ao, fundo / 2), lado, { encosta: true, chegada: canto ? [] : [OPOSTO[lado]] })
  if (col === null) return null
  if (fogo) {
    // A boca já fica guardada: nada da fila entra nela.
    k.livres.push(frente)
    k.fogo = { col, lado, ao, comprido, fundo }
    k.fogoEm = lugar
  }
  if (m.tipo === 'pia') k.agua = col
  k.fila.push(col)
  return { ate: de + passo * (comprido + EMENDA_DA_FILA), frente: fogo ? null : frente }
}

interface Perna {
  readonly mods: readonly Modulo[]
  readonly lado: Lado
  readonly passo: number
  /** A 1ª peça da lista é a do canto. */
  readonly canto: boolean
}

/** Os módulos `de` a `ate` (exclusivo) de uma perna, a partir de `inicio`; para na primeira que não cabe ou no teto. */
function porPerna(k: Cozinha, p: Perna, inicio: number, de: number, ate: number, frentes: Ret[], teto: number): { fim: number; postas: number } {
  let pos = inicio
  let postas = 0
  for (let i = de; i < Math.min(ate, p.mods.length); i += 1) {
    if (k.s.e.colocadas.length >= teto) break
    const posto = porModulo(k, p.mods[i], p.lado, pos, p.passo, p.canto && i === 0)
    if (posto === null) break
    if (posto.frente !== null) frentes.push(posto.frente)
    pos = posto.ate
    postas += 1
  }
  return { fim: pos, postas }
}

/**
 * A fila no canto que serve primeiro (a parede mais comprida como perna `a`, mais a sorte): o núcleo tudo ou nada, a
 * pia a até `ateAAgua` do fogão (C-6), depois o resto até `teto` peças e a geladeira na ponta. As frentes ficam
 * guardadas depois da fila inteira (a da peça do canto cai na outra perna: é o L).
 */
export function porFila(k: Cozinha, plano: PlanoDaFila, teto: number): boolean {
  const comprimento = (l: Lado): number => (aoLongoNorteSul(l) ? k.limite.x2 - k.limite.x1 : k.limite.y2 - k.limite.y1)
  const cantos: { a: Lado; b: Lado; nota: number }[] = []
  for (const a of LADOS) for (const b of LADOS) if (b !== a && b !== OPOSTO[a]) cantos.push({ a, b, nota: comprimento(a) / 2 + k.s.sorte() })
  cantos.sort((p, q) => q.nota - p.nota)
  const livresAntes = k.livres.length
  const sem = Number.MAX_SAFE_INTEGER
  for (const { a, b } of cantos) {
    const frentes: Ret[] = []
    const pa: Perna = { mods: plano.a, lado: a, passo: sinalDe(b), canto: true }
    const pb: Perna = { mods: plano.b, lado: b, passo: sinalDe(a), canto: false }
    const fim = { a: 0, b: 0 }
    const inicioB = faceDe(k, a) + sinalDe(a) * (medidaNaParede(k, plano.a[0].tipo, a).fundo + EMENDA_DA_FILA)
    const nucleo = emGrupo(k.s, () => {
      const ra = porPerna(k, pa, faceDe(k, b), 0, plano.nucleo[0], frentes, sem)
      if (ra.postas < plano.nucleo[0]) return false
      const rb = porPerna(k, pb, inicioB, 0, plano.nucleo[1], frentes, sem)
      if (rb.postas < plano.nucleo[1]) return false
      fim.a = ra.fim
      fim.b = rb.fim
      const fogo = k.fogo === null ? null : centroDa(k, k.fogo.col)
      const agua = k.agua === null ? null : centroDa(k, k.agua)
      return fogo !== null && agua !== null && distanciaEntre(fogo, agua) <= k.ateAAgua
    })
    if (!nucleo) {
      k.fila.length = 0
      k.fogo = null
      k.fogoEm = null
      k.agua = null
      k.livres.length = livresAntes
      continue
    }
    // O resto: a perna `a`, depois a `b`, guardando o lugar da geladeira; ela vai na ponta da `b` (ou da `a`).
    const tetoDoResto = teto - (plano.geladeira === null ? 0 : 1)
    const ra = porPerna(k, pa, fim.a, plano.nucleo[0], plano.a.length, frentes, tetoDoResto)
    const rb = porPerna(k, pb, fim.b, plano.nucleo[1], plano.b.length, frentes, tetoDoResto)
    if (plano.geladeira !== null) {
      // A ponta da `b` só se ela tem peça (senão a geladeira ficaria colada na do canto, no meio do L).
      const pontas: [Lado, number, number][] = plano.nucleo[1] + rb.postas > 0 ? [[b, rb.fim, pb.passo], [a, ra.fim, pa.passo]] : [[a, ra.fim, pa.passo]]
      for (const [lado, de, passo] of pontas) {
        const posta = porModulo(k, plano.geladeira, lado, de, passo, false)
        if (posta === null) continue
        if (posta.frente !== null) frentes.push(posta.frente)
        break
      }
    }
    k.livres.push(...frentes)
    return true
  }
  return false
}

/** Um lugar de cadeira: o centro e as costas (o lado da mesa em que ela fica). */
interface LugarDaCadeira {
  readonly centro: PontoLocal
  readonly costas: Lado
}

/** Os lugares das cadeiras nos `lados` da mesa `r`, na ordem; o lado com 2 casas ou mais leva 2 cadeiras. */
function lugaresDasCadeiras(k: Cozinha, r: Ret, tipo: TipoMobilia, lados: readonly Lado[]): LugarDaCadeira[] {
  const out: LugarDaCadeira[] = []
  for (const l of lados) {
    const p = pegadaLocal(k.s, tipo, l)
    const fora = FOLGA_DA_CADEIRA + (aoLongoNorteSul(l) ? p.h : p.w) / 2
    const [de, ate] = aoLongoNorteSul(l) ? [r.x1, r.x2] : [r.y1, r.y2]
    const meio = (de + ate) / 2
    const aos = ate - de >= 1.9 ? [meio - 0.5, meio + 0.5] : [meio]
    for (const ao of aos) {
      if (l === 'norte') out.push({ centro: { x: ao, y: r.y1 - fora }, costas: l })
      else if (l === 'sul') out.push({ centro: { x: ao, y: r.y2 + fora }, costas: l })
      else if (l === 'oeste') out.push({ centro: { x: r.x1 - fora, y: ao }, costas: l })
      else out.push({ centro: { x: r.x2 + fora, y: ao }, costas: l })
    }
  }
  return out
}

export interface Mesa {
  readonly peca: string
  readonly tipo: TipoMobilia
  /** Uma cadeira por item (o tipo de cada uma). */
  readonly cadeiras: readonly TipoMobilia[]
  /** Quantas cadeiras, no mínimo, para a mesa ficar. */
  readonly minimo: number
  /** As costas da mesa no quadro local (a ilha: virada para a fila). */
  readonly costas: Lado
  /** As cadeiras só do lado da frente (as banquetas da ilha, do lado de fora). */
  readonly soDaFrente?: boolean
  readonly cadeira: string
}

/** Põe uma cadeira de cada tipo pedido no primeiro lugar livre; devolve quantas entraram. */
function porCadeiras(k: Cozinha, r: Ret, m: Mesa, lados: readonly Lado[]): number {
  let postas = 0
  const usados = new Set<number>()
  for (const tipo of m.cadeiras)
    for (const [i, l] of lugaresDasCadeiras(k, r, tipo, lados).entries()) {
      if (usados.has(i)) continue
      if (porExato(k, m.cadeira, tipo, l.centro, l.costas, { chegada: LADOS.filter((x) => x !== OPOSTO[l.costas]) }) === null) continue
      usados.add(i)
      postas += 1
      break
    }
  return postas
}

/** Os lados das cadeiras: os compridos primeiro, depois as pontas; só a frente, se pedido. */
function ladosDaMesa(r: Ret, costas: Lado, soDaFrente: boolean): Lado[] {
  if (soDaFrente) return [OPOSTO[costas]]
  return r.x2 - r.x1 >= r.y2 - r.y1 ? ['sul', 'norte', 'oeste', 'leste'] : ['oeste', 'leste', 'norte', 'sul']
}

/**
 * C-9 e C-10: a mesa solta, com `volta` casas livres dos 4 lados (guardadas depois), perto de `perto` (a até `ate`
 * dele), fora do arco das portas, e as cadeiras dela; tudo ou nada.
 */
export function mesaSolta(k: Cozinha, m: Mesa, perto: PontoLocal, ate: number): Colocada | null {
  const { w, h } = pegadaLocal(k.s, m.tipo, m.costas)
  const pontos: PontoLocal[] = []
  for (let dx = -ate; dx <= ate + 1e-9; dx += PASSO_DA_MESA) for (let dy = -ate; dy <= ate + 1e-9; dy += PASSO_DA_MESA) pontos.push({ x: perto.x + dx, y: perto.y + dy })
  pontos.sort((p, q) => distanciaEntre(p, perto) - distanciaEntre(q, perto))
  for (const p of pontos) {
    const r: Ret = { x1: p.x - w / 2, y1: p.y - h / 2, x2: p.x + w / 2, y2: p.y + h / 2 }
    const roda = cortarNoLimite(k, crescer(r, k.volta))
    if (!dentroDoLimite(k, crescer(crescer(r, k.volta), -FOLGA_DA_FAIXA)) || ocupado(k, roda) || naFrenteDaPorta(k, r) || k.livres.some((z) => sobrepoe(r, z))) continue
    const posta: { mesa: Colocada | null } = { mesa: null }
    const entrou = emGrupo(k.s, () => {
      // A mesa com cadeiras chega-se pelas cadeiras; a sem cadeira, de todo lado.
      posta.mesa = porExato(k, m.peca, m.tipo, p, m.costas, { chegada: m.cadeiras.length > 0 ? [] : LADOS })
      return posta.mesa !== null && porCadeiras(k, r, m, ladosDaMesa(r, m.costas, m.soDaFrente === true)) >= m.minimo
    })
    if (!entrou || posta.mesa === null) continue
    k.livres.push(roda)
    return posta.mesa
  }
  return null
}

/**
 * C-9 e C-10: a mesa de costas numa parede, com `volta` livre na frente e nas pontas (a ponta a menos de `volta` da
 * parede do lado fica sem passagem, como no aceite), e as cadeiras dela na frente e nas pontas; tudo ou nada. Perto de
 * `perto` primeiro.
 */
export function mesaEncostada(k: Cozinha, m: Mesa, perto?: PontoLocal): Colocada | null {
  const nota = perto === undefined ? undefined : (lado: Lado, ao: number): number => -3 * distanciaEntre(naFaceDa(k, lado, ao, 0.5), perto)
  for (const { lado, ao } of lugaresNaParede(k, m.tipo, nota === undefined ? {} : { nota })) {
    const { comprido, fundo } = medidaNaParede(k, m.tipo, lado)
    const r = naFaixaDa(k, lado, ao - comprido / 2, ao + comprido / 2, 0, fundo)
    if (naFrenteDaPorta(k, r)) continue
    // A faixa que cabe na cozinha (a de 1 casa, com a folga do arredondamento) guarda a volta inteira, cortada na face.
    const faixas = [
      naFaixaDa(k, lado, ao - comprido / 2, ao + comprido / 2, fundo, fundo + k.volta),
      naFaixaDa(k, lado, ao - comprido / 2 - k.volta, ao - comprido / 2, 0, fundo),
      naFaixaDa(k, lado, ao + comprido / 2, ao + comprido / 2 + k.volta, 0, fundo),
    ]
      .filter((f) => dentroDoLimite(k, crescer(f, -FOLGA_DA_FAIXA)))
      .map((f) => cortarNoLimite(k, f))
    if (faixas.some((f) => ocupado(k, f))) continue
    const posta: { mesa: Colocada | null } = { mesa: null }
    const pontas: Lado[] = aoLongoNorteSul(lado) ? ['oeste', 'leste'] : ['norte', 'sul']
    const entrou = emGrupo(k.s, () => {
      posta.mesa = porExato(k, m.peca, m.tipo, naFaceDa(k, lado, ao, fundo / 2), lado, { encosta: true, chegada: m.cadeiras.length > 0 ? [] : LADOS.filter((l) => l !== lado) })
      return posta.mesa !== null && porCadeiras(k, r, m, [OPOSTO[lado], ...pontas]) >= m.minimo
    })
    if (!entrou || posta.mesa === null) continue
    k.livres.push(...faixas)
    return posta.mesa
  }
  return null
}
