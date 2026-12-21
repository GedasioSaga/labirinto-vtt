import type { TipoMobilia } from '../../types/map'
import type { Epoca, PadraoDaZona } from '../../types/mapa/epoca'
import { usoDoObjeto } from '../../lib/mobilia/usoDoObjeto'
import type { Colocada } from './colocacao'
import { type Lado, LADOS, OPOSTO } from './gradeDaSala'
import type { VarianteDoInterior } from './modelos'
import { casa, pegadaLocal, type PontoLocal, por, type Salao, temEncosto } from './salao'

/*
 * A BASE DA ARRUMAÇÃO DA SALA DE ESTAR (20/12/2026, 2ª volta; veio de `arrumacaoSala.ts`): o estado de uma tentativa
 * (`Sala`, no quadro local de `salao.ts`), a pegada exata (`porExato`), a peça de costas numa parede (`naParede`) e o
 * olhar do assento (`olhaOFoco`). Quem chama: `arrumacaoSala.ts` e `grupoDaSala.ts`.
 */

/** A peça de até isto de pegada (casas²) é pequena: chega-se a ela também pelos lados (regra 12 de `objetos-e-paredes.md`). */
export const AREA_PEQUENA = 0.6

/** Da peça de canto à parede do lado, para não entrar no corpo dela. */
export const FOLGA_DO_CANTO = 0.03
/** Menos que isto de sobreposição não conta (a peça encostada na outra). */
export const TOCA = 1e-3

/** S3: o assento a até isto do meio da boca e virado para ela (o cosseno, `OLHAR`) é do grupo do foco. */
export const OLHA_O_FOCO = 3.6
export const OLHAR = 0.5

/**
 * O bloco são as casas que a pegada toca além disto (o `tocaACaixa` de `paredeTorta.ts` não conta até 0,02): a
 * poltrona a 0,005 da casa vizinha não a ocupa, nem para o `tentar` nem para a pessoa do jogo.
 */
export const TOCA_DO_BLOCO = 0.015

/** Um retângulo no quadro local, em casas. */
export interface Ret {
  readonly x1: number
  readonly y1: number
  readonly x2: number
  readonly y2: number
}

export const sobrepoe = (a: Ret, b: Ret): boolean => a.x1 < b.x2 - TOCA && b.x1 < a.x2 - TOCA && a.y1 < b.y2 - TOCA && b.y1 < a.y2 - TOCA

/** Os nomes das peças na variante (a principal, o tapete `sob` e o jogo dele: os testes do arranjo leem por eles). */
export interface Nomes {
  readonly foco: string
  readonly assento: string
  readonly poltrona: (lado: 'oeste' | 'leste') => string
  /** O tapete `sob` da variante e o tipo dele na época e na riqueza; sem ele, a arrumação não põe tapete. */
  readonly tapete: { readonly peca: string; readonly tipo: TipoMobilia } | null
}

export function nomesDa(variante: VarianteDoInterior, epoca: Epoca, padrao: PadraoDaZona): Nomes {
  const ids = new Set(variante.pecas.map((p) => p.id))
  const sob = variante.pecas.find((p) => p.onde.em === 'sob')
  const serve = (c: { readonly epoca?: string; readonly padroes?: readonly PadraoDaZona[] }): boolean =>
    (c.epoca === undefined || c.epoca === 'ambas' || c.epoca === epoca) && (c.padroes === undefined || c.padroes.includes(padrao))
  const candidato = sob !== undefined && serve(sob) ? sob.candidatos.find(serve) : undefined
  return {
    foco: variante.pecas.find((p) => p.papel === 'fogo')?.id ?? 'lareira',
    assento: ids.has('sofa') ? 'sofa' : 'assento',
    poltrona: (lado) => (ids.has('poltronaEsquerda') ? (lado === 'oeste' ? 'poltronaEsquerda' : 'poltronaDireita') : 'poltronas'),
    tapete: sob !== undefined && candidato !== undefined ? { peca: sob.id, tipo: candidato.tipo } : null,
  }
}

export interface Foco {
  /** O eixo (x local do meio) e a largura dele; a frente (y da face da frente). */
  readonly x: number
  readonly largura: number
  readonly frente: number
}

export interface Sala {
  readonly s: Salao
  readonly epoca: Epoca
  readonly padrao: PadraoDaZona
  readonly nomes: Nomes
  /** As faces das paredes no quadro local: nenhuma pegada passa delas. */
  readonly limite: Ret
  /** O que nenhum móvel pisa: a boca do fogo, o meio livre, a passagem atrás do sofá, a frente da mesa do dono. */
  readonly livres: Ret[]
  /** A pegada de cada peça posta, no quadro local. */
  readonly pegadas: Map<Colocada, Ret>
  /** As peças do grupo do foco (o tapete pode ficar embaixo delas). */
  readonly grupo: Set<Colocada>
  /** As que não saem na conferência final (o foco e o grupo). */
  readonly firmes: Set<Colocada>
  foco: Foco | null
  readonly passagem: number
  readonly meio: number
  /** Peças: o alvo, o piso e o teto; lugares: o piso e o teto. */
  readonly alvo: number
  readonly piso: number
  readonly teto: number
  readonly lugares: readonly [number, number]
  /** Até onde vai o apoio depois da lista de completar (`apoioDaQuantidade`, a quantidade Muita); ausente = o piso e a folga. */
  readonly apoioAte?: number
  /** A vez da escolha no mesmo fundo: o lugar do sofá da C; nas outras, quantos pares (meio, jeito) do grupo pular. */
  readonly vez: number
  /** O bloco leve (o quarto): a peça que entra menos que isto numa casa não a toma (`blocosDa`); ausente = o de sempre. */
  readonly toca?: number
  /**
   * Quanto a pegada de verdade pode entrar numa casa da faixa reservada sem pisá-la (a cozinha de parede fina, cujo
   * fogão de 1 casa passa da face): ausente = `TOCA_DO_BLOCO`.
   */
  readonly tocaNaReserva?: number
  /**
   * O bloco COLADO (os objetos de imagem da sala, 20/12/2026, `lote2DaSala.ts`): a fileira da beira do bloco que outra
   * peça posta já toma inteira sai dele (`blocoColado`). Toda casa que a pegada toca segue tomada, por ela ou pelo
   * vizinho; só deixa duas peças coladas dividirem a casa da divisa. Ausente = o de sempre.
   */
  readonly colada?: boolean
}

/** Algum móvel posto (não o de chão) pisa o retângulo. */
export function ocupado(a: Sala, r: Ret): boolean {
  for (const c of a.s.e.colocadas) {
    const p = a.pegadas.get(c)
    if (p !== undefined && !c.chao && sobrepoe(r, p)) return true
  }
  return false
}

export const lugaresDe = (tipo: TipoMobilia): number => {
  const uso = usoDoObjeto(tipo)
  if (uso === undefined) return 0
  return uso.papel === 'assento' ? (uso.lugares ?? 1) : (uso.lugares ?? 0)
}
/** O que pende da parede e não conta na régua nem no teto: o espelho dos objetos de imagem (L-7, `lote2DaSala.ts`). */
const PENDE_DA_PAREDE: ReadonlySet<string> = new Set(['espelho'])
export const pecasPostas = (a: Sala): number => a.s.e.colocadas.filter((c) => !PENDE_DA_PAREDE.has(c.peca)).length
export const lugaresPostos = (a: Sala): number => a.s.e.colocadas.reduce((t, c) => t + lugaresDe(c.tipo), 0)
export const cabeMais = (a: Sala, alvo: number): boolean => pecasPostas(a) < Math.min(alvo, a.teto)

/**
 * O bloco de casas que a pegada toca além de `toca` (a conta de ligação e a do teste andam pelas mesmas casas). Num eixo
 * em que ela não passa de `toca` em casa nenhuma, fica a casa do meio dela.
 */
export function blocoTocado(r: Ret, toca = TOCA_DO_BLOCO): { u: number; v: number; w: number; h: number } {
  let u = Math.floor(r.x1 + toca)
  let v = Math.floor(r.y1 + toca)
  let w = Math.ceil(r.x2 - toca) - u
  let h = Math.ceil(r.y2 - toca) - v
  if (w <= 0) [u, w] = [Math.floor((r.x1 + r.x2) / 2), 1]
  if (h <= 0) [v, h] = [Math.floor((r.y1 + r.y2) / 2), 1]
  return { u, v, w, h }
}

/**
 * Os blocos que a peça pode tomar quando a sala tem `toca` (o quarto, 20/12/2026): o leve primeiro (a cama encostada na
 * face entra 0,16 a 0,27 na casa do pé, e o baú colado nela mora nessa casa), depois o mesmo tamanho nas outras casas
 * que ela toca, e por fim todas as que ela toca.
 */
function blocosDa(r: Ret, toca: number): { u: number; v: number; w: number; h: number }[] {
  const forte = blocoTocado(r)
  const leve = blocoTocado(r, toca)
  const out = [leve]
  for (let u = forte.u; u + leve.w <= forte.u + forte.w; u += 1)
    for (let v = forte.v; v + leve.h <= forte.v + forte.h; v += 1) if (u !== leve.u || v !== leve.v) out.push({ u, v, w: leve.w, h: leve.h })
  if (forte.w !== leve.w || forte.h !== leve.h) out.push(forte)
  return out
}

export interface OpcoesDoExato {
  readonly encosta?: boolean
  readonly chegada?: readonly Lado[]
  readonly sob?: (c: Colocada) => boolean
}

/**
 * Põe a peça com o centro no ponto local e as costas para `costas`: a pegada fica dentro das faces das paredes, fora
 * dos retângulos livres e de toda outra pegada (o tapete só embaixo do grupo), e o bloco é o das casas que ela toca.
 */
export function porExato(a: Sala, peca: string, tipo: TipoMobilia, centro: PontoLocal, costas: Lado, o: OpcoesDoExato = {}): Colocada | null {
  const s = a.s
  const { w, h } = pegadaLocal(s, tipo, costas)
  const r: Ret = { x1: centro.x - w / 2, y1: centro.y - h / 2, x2: centro.x + w / 2, y2: centro.y + h / 2 }
  const L = a.limite
  if (r.x1 < L.x1 - 1e-6 || r.y1 < L.y1 - 1e-6 || r.x2 > L.x2 + 1e-6 || r.y2 > L.y2 + 1e-6) return null
  if (o.sob === undefined && (a.livres.some((z) => sobrepoe(r, z)) || ocupado(a, r))) return null
  // Com o bloco leve, a pegada de verdade ainda não pisa a faixa reservada da porta (só o de chão pode).
  if (a.toca !== undefined && o.sob === undefined && pisaAReserva(s, blocoTocado(r, a.tocaNaReserva ?? TOCA_DO_BLOCO))) return null
  for (const bloco of a.colada === true ? [blocoColado(s, r)] : a.toca === undefined ? [blocoTocado(r)] : blocosDa(r, a.toca)) {
    const col = por(s, peca, tipo, centro, costas, {
      bloco,
      chegada: o.chegada ?? [],
      ...(o.encosta === true ? { encosta: true } : {}),
      ...(o.sob === undefined ? {} : { sob: o.sob }),
    })
    if (col === null) continue
    a.pegadas.set(col, r)
    return col
  }
  return null
}

/**
 * O bloco tocado sem as fileiras da beira (coluna ou linha) que outras peças postas já tomam inteiras (`Sala.colada`):
 * a peça colada ao vizinho divide com ele a casa da divisa, e nenhuma casa que ela toca fica livre na conta das casas.
 */
function blocoColado(s: Salao, r: Ret): { u: number; v: number; w: number; h: number } {
  let { u, v, w, h } = blocoTocado(r)
  const tomada = (uu: number, vv: number): boolean => {
    const i = casa(s, uu, vv)
    return i >= 0 && s.e.bloqueada[i] === 1
  }
  const coluna = (uu: number): boolean => Array.from({ length: h }, (_, k) => tomada(uu, v + k)).every(Boolean)
  if (w > 1 && coluna(u)) [u, w] = [u + 1, w - 1]
  if (w > 1 && coluna(u + w - 1)) w -= 1
  const linha = (vv: number): boolean => Array.from({ length: w }, (_, k) => tomada(u + k, vv)).every(Boolean)
  if (h > 1 && linha(v)) [v, h] = [v + 1, h - 1]
  if (h > 1 && linha(v + h - 1)) h -= 1
  return { u, v, w, h }
}

/** Alguma casa do bloco (no quadro local) é da faixa reservada (a frente da porta, o caminho entre as portas). */
function pisaAReserva(s: Salao, b: { u: number; v: number; w: number; h: number }): boolean {
  for (let u = b.u; u < b.u + b.w; u += 1)
    for (let v = b.v; v < b.v + b.h; v += 1) {
      const i = casa(s, u, v)
      if (i >= 0 && s.e.reservada[i] === 1) return true
    }
  return false
}

/** A posição na parede `lado`: `ao` corre ao longo dela, `fundo` sai da face para dentro. */
export function naFaceDa(a: Sala, lado: Lado, ao: number, fundo: number): PontoLocal {
  const L = a.limite
  if (lado === 'norte') return { x: ao, y: L.y1 + fundo }
  if (lado === 'sul') return { x: ao, y: L.y2 - fundo }
  if (lado === 'oeste') return { x: L.x1 + fundo, y: ao }
  return { x: L.x2 - fundo, y: ao }
}

export const aoLongoNorteSul = (lado: Lado): boolean => lado === 'norte' || lado === 'sul'
/** O lado para onde `ao` diminui, na parede `lado`. */
export const ladoDoMenos = (lado: Lado): Lado => (aoLongoNorteSul(lado) ? 'oeste' : 'norte')

/** O comprimento (ao longo) e o fundo (para dentro) da peça de costas na parede `lado`. */
export function medidaNaParede(a: Sala, tipo: TipoMobilia, lado: Lado): { comprido: number; fundo: number } {
  const { w, h } = pegadaLocal(a.s, tipo, lado)
  return aoLongoNorteSul(lado) ? { comprido: w, fundo: h } : { comprido: h, fundo: w }
}

/** As casas da parede `lado` (de uma ponta à outra) e a coordenada fixa delas. */
export function casasDaParede(a: Sala, lado: Lado): { primeira: number; ultima: number } {
  const s = a.s
  return aoLongoNorteSul(lado) ? { primeira: s.u1, ultima: s.u2 } : { primeira: s.v1, ultima: s.v2 }
}

/** A parede `lado` tem encosto (parede lisa) em toda casa de `de` a `ate` (contínuo, ao longo). */
export function temParede(a: Sala, lado: Lado, de: number, ate: number): boolean {
  const s = a.s
  for (let k = Math.floor(de + TOCA); k < Math.ceil(ate - TOCA); k += 1) {
    const [u, v] = aoLongoNorteSul(lado) ? [k, lado === 'norte' ? s.v1 : s.v2] : [lado === 'oeste' ? s.u1 : s.u2, k]
    if (!temEncosto(s, u, v, lado)) return false
  }
  return true
}

export interface NaParede {
  /** As paredes tentadas; ausente = as 4. */
  readonly lados?: readonly Lado[]
  /** Só nos cantos (a planta, o cesto, o relógio). */
  readonly canto?: boolean
  /** A nota de cada lugar (maior primeiro), mais a sorte. */
  readonly nota?: (lado: Lado, ao: number) => number
  /** Sem chegada própria (a mesa: chega-se pelas cadeiras). */
  readonly semChegada?: boolean
  /** Afastada da face (a mesa do dono, S12). */
  readonly fundo?: number
  /** O assento que, ali, olharia o fogo de perto não entra (`olhaOFoco`). */
  readonly naoOlha?: boolean
  /** Pula os primeiros lugares da lista (a vez de `arrumarSalaDeEstar`). */
  readonly pular?: number
}

/** Os lugares de costas numa parede para a peça, já na ordem da nota. */
export function lugaresNaParede(a: Sala, tipo: TipoMobilia, o: NaParede): { lado: Lado; ao: number }[] {
  const out: { lado: Lado; ao: number; nota: number }[] = []
  for (const lado of o.lados ?? LADOS) {
    const { comprido } = medidaNaParede(a, tipo, lado)
    const { primeira, ultima } = casasDaParede(a, lado)
    const face = aoLongoNorteSul(lado) ? [a.limite.x1, a.limite.x2] : [a.limite.y1, a.limite.y2]
    const aos: number[] = []
    if (o.canto === true) aos.push(face[0] + FOLGA_DO_CANTO + comprido / 2, face[1] - FOLGA_DO_CANTO - comprido / 2)
    else {
      const casas = Math.ceil(comprido - TOCA)
      for (let t = primeira + 1; t + casas <= ultima; t += 1) aos.push(t + casas / 2)
    }
    for (const ao of aos) if (temParede(a, lado, ao - comprido / 2, ao + comprido / 2)) out.push({ lado, ao, nota: (o.nota?.(lado, ao) ?? 0) + 2 * a.s.sorte() })
  }
  return out.sort((p, q) => q.nota - p.nota)
}

/** Põe a peça de costas numa parede (S8: o móvel de parede encosta na face). */
export function naParede(a: Sala, peca: string, tipo: TipoMobilia, o: NaParede = {}): Colocada | null {
  for (const { lado, ao } of lugaresNaParede(a, tipo, o).slice(o.pular ?? 0)) {
    const { fundo } = medidaNaParede(a, tipo, lado)
    const centro = naFaceDa(a, lado, ao, (o.fundo ?? 0) + fundo / 2)
    if (o.naoOlha === true && olhaOFoco(a, tipo, centro, lado)) continue
    // A chegada pela frente; a peça pequena e o assento também pelos lados (a cadeira encostada entre dois móveis).
    const pequena = medidaNaParede(a, tipo, lado).comprido * fundo <= AREA_PEQUENA || usoDoObjeto(tipo)?.papel === 'assento'
    const chegada = o.semChegada === true ? [] : o.canto === true || pequena ? LADOS.filter((l) => l !== lado) : [OPOSTO[lado]]
    const col = porExato(a, peca, tipo, centro, lado, { encosta: o.fundo === undefined, chegada })
    if (col !== null) return col
  }
  return null
}

/** Os lados locais para onde o assento olha (a `frente` do `usoDoObjeto`, girada pelas costas). */
export function frentesDoAssento(tipo: TipoMobilia, costas: Lado): PontoLocal[] {
  const uso = usoDoObjeto(tipo)
  if (uso?.papel !== 'assento') return []
  const passo = LADOS.indexOf(costas)
  return uso.frente.map((l) => VETOR[LADOS[(LADOS.indexOf(l) + passo) % 4]])
}
export const VETOR: Readonly<Record<Lado, PontoLocal>> = { norte: { x: 0, y: -1 }, leste: { x: 1, y: 0 }, sul: { x: 0, y: 1 }, oeste: { x: -1, y: 0 } }

/**
 * O assento de fora do grupo que, ali, olharia o fogo de perto (até `OLHA_O_FOCO` casas, virado para a boca): seria do
 * grupo, mas longe ou perto demais (S3). O banco da parede e a cadeira que sobra não ficam assim.
 */
export function olhaOFoco(a: Sala, tipo: TipoMobilia, centro: PontoLocal, costas: Lado): boolean {
  const f = a.foco
  if (f === null) return false
  const d = Math.hypot(f.x - centro.x, f.frente - centro.y)
  if (d > OLHA_O_FOCO) return false
  const para = { x: (f.x - centro.x) / (d || 1), y: (f.frente - centro.y) / (d || 1) }
  return frentesDoAssento(tipo, costas).some((v) => v.x * para.x + v.y * para.y >= OLHAR - 0.05)
}
