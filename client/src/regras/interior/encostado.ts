import type { TipoMobilia } from '../../types/map'
import { limitarNaFaixa, type Faixa } from '../faixa'
import {
  beiraDoBloco,
  desvioAteORef,
  ehDeChao,
  ladoGirado,
  pegadaGirada,
  retanguloNoQuadro,
  semSobrepor,
  sobrepoemRetangulos,
  tamanhoEmCasas,
  tentarSob,
  type Colocada,
  type EstadoDoArranjo,
  type GiroReto,
  type Posicao,
} from './colocacao'
import { BIT_DO_LADO, LADOS, OPOSTO, type GradeDaSala, type Lado } from './gradeDaSala'
import type { PecaDoModelo } from './modelos'

/*
 * O ENCOSTADO (P4 da parte 5, 18/12/2026; o dono viu "um monte de objeto aleatório": o tapete longe de tudo, a
 * banheira no meio do chão, as bancadas soltas pelas paredes). Duas regras de colocação, cada uma liga e desliga:
 * - o tapete `sob` (`OndeFica` `sob`): embaixo da cama ou do jogo do sofá, centrado no eixo da peça, com o lado
 *   comprido ao longo da parede dela e uma parte da fundura embaixo dela (`cobre`); só as peças do jogo dela pisam nele;
 * - a bancada `emLinha` (`OndeFica` `junto` com `emLinha`): colada ao fogão ou à bancada de antes, na mesma parede, e,
 *   no canto, dobrando para a parede do lado (o L).
 * A banheira no canto é dado do modelo (`em: 'canto'`), sem regra nova. Quem chama é `arranjo.ts`.
 */

/** As regras do encostado: cada uma liga e desliga, e o tapete tem o quanto fica embaixo. Ausente = tudo ligado. */
export interface OpcoesDoEncostado {
  /** O tapete `sob` vai embaixo da peça. Desligado: vai ao meio da sala, como antes de 18/12/2026. */
  readonly tapeteSob?: boolean
  /** Quanto da fundura do tapete fica embaixo da peça, em % (`COBRE_DO_TAPETE`); vence o `cobre` da peça do modelo. */
  readonly cobre?: number
  /** A bancada `emLinha` segue a linha (ou dobra o canto). Desligado: qualquer parede, como antes de 18/12/2026. */
  readonly bancadaEmLinha?: boolean
}

/** Quanto da fundura do tapete fica embaixo da peça, em %: 0 (todo na frente dela) a 100, padrão 50 (meio a meio). */
export const COBRE_DO_TAPETE: Faixa = { minimo: 0, maximo: 100, padrao: 50 }
/**
 * A peça de referência tem de ficar com pelo menos esta parte da pegada em cima do tapete no `cobre` padrão (a meta do P4);
 * com menos `cobre`, a parte cai junto (com 0, o tapete só encosta na frente dela).
 */
const EM_CIMA_MINIMO = 0.25
/** Quanto o tapete anda, em casas, para o lado do eixo da peça quando no eixo não cabe (cada passo perde nota). */
const DESVIOS_DO_EIXO: readonly number[] = [0, -0.5, 0.5, -1, 1]
/** O tapete atravessado (o lado comprido para a frente) só depois do de comprido ao longo da parede. */
const PESO_DO_ATRAVESSADO = 10
/** Quanto perde cada casa fora do eixo e cada passo do `cobre` pedido. */
const PESO_FORA_DO_EIXO = 4
/** Posições do tapete conferidas antes de desistir. */
const TENTATIVAS_DO_TAPETE = 60
/** A bancada em linha na mesma parede vale mais que a do L (a que dobra o canto). */
const PESO_DA_LINHA = 6
/** A linha que segue do outro lado da porta: só depois da colada e do L. */
const PESO_DO_PULO = 6
/** A porta mais larga, em casas, que a linha pula na mesma parede. */
const PULO_MAXIMO = 3
/** O fogão sem lugar para a bancada ao lado perde mais que a sorte e que a porta longe numa sala comum. */
const PESO_DA_LINHA_FECHADA = 20

/**
 * O jogo de uma peça: ela e as que ficam junto ou defronte dela, ou na parede oposta a ela, e assim por diante (a
 * lareira diante da cama e as poltronas diante da lareira, no Casal com lareira). Só elas pisam o tapete `sob` dela.
 */
export function jogoDe(de: string, pecas: readonly PecaDoModelo[]): Set<string> {
  const jogo = new Set([de])
  const liga = (p: PecaDoModelo): boolean => {
    const o = p.onde
    if (o.em === 'junto' || o.em === 'defronte') return jogo.has(o.de)
    return (o.em === 'parede' || o.em === 'canto') && o.oposta !== undefined && jogo.has(o.oposta)
  }
  for (let antes = 0; antes !== jogo.size; ) {
    antes = jogo.size
    for (const p of pecas) if (liga(p)) jogo.add(p.id)
  }
  return jogo
}

/** Para onde a peça posta olha, no quadro: o oposto das costas na parede; senão, o sul do desenho girado. */
function frenteDe(col: Colocada): Lado {
  return col.costas !== undefined ? OPOSTO[col.costas] : ladoGirado('sul', col.pos.giro)
}

interface PosicaoDoTapete {
  readonly pos: Posicao
  readonly nota: number
}

/**
 * As posições do tapete sob a peça `ref`: o lado comprido ao longo da parede dela (ou, depois, atravessado), centrado
 * no eixo dela (ou um pouco para o lado), com `cobre` da fundura embaixo dela (nunca além das costas dela). O bloco é o
 * das casas que a pegada toca, e o `desvio` leva o meio da pegada ao lugar certo.
 */
function posicoesSob(tipo: TipoMobilia, ref: Colocada, cobre: number): PosicaoDoTapete[] {
  const t = tamanhoEmCasas(tipo)
  const r = retanguloNoQuadro(ref.tipo, ref.pos)
  const frente = frenteDe(ref)
  const deFrente = frente === 'norte' || frente === 'sul'
  const funduraDaRef = deFrente ? r.y2 - r.y1 : r.x2 - r.x1
  const eixo = deFrente ? (r.x1 + r.x2) / 2 : (r.y1 + r.y2) / 2
  const out: PosicaoDoTapete[] = []
  const giros: GiroReto[] = Math.abs(t.largura - t.altura) < 1e-6 ? [0] : [0, 90]
  for (const giro of giros) {
    const p = pegadaGirada(tipo, giro)
    const aoLongo = deFrente ? p.largura : p.altura
    const fundura = deFrente ? p.altura : p.largura
    const atravessado = aoLongo < fundura - 1e-6 ? PESO_DO_ATRAVESSADO : 0
    const embaixo = Math.min(cobre * fundura, funduraDaRef)
    for (const anda of DESVIOS_DO_EIXO) {
      const meioAoLongo = eixo + anda
      // A beira de trás do tapete fica `embaixo` casas para dentro da frente da peça; o resto sai pela frente dela.
      const tras = frente === 'sul' ? r.y2 - embaixo : frente === 'norte' ? r.y1 + embaixo : frente === 'leste' ? r.x2 - embaixo : r.x1 + embaixo
      const meioNaFundura = frente === 'sul' || frente === 'leste' ? tras + fundura / 2 : tras - fundura / 2
      const cx = deFrente ? meioAoLongo : meioNaFundura
      const cy = deFrente ? meioNaFundura : meioAoLongo
      const x1 = cx - p.largura / 2
      const y1 = cy - p.altura / 2
      const c = Math.floor(x1 + 1e-6)
      const l = Math.floor(y1 + 1e-6)
      const cw = Math.max(1, Math.ceil(x1 + p.largura - 1e-6) - c)
      const ch = Math.max(1, Math.ceil(y1 + p.altura - 1e-6) - l)
      const pos: Posicao = { c, l, cw, ch, giro, desvio: { dx: cx - (c + cw / 2), dy: cy - (l + ch / 2) } }
      out.push({ pos, nota: -atravessado - PESO_FORA_DO_EIXO * Math.abs(anda) })
    }
  }
  return out
}

/** A parte da pegada da peça `ref` que fica em cima do tapete na posição `pos`. */
function parteEmCima(tipo: TipoMobilia, pos: Posicao, ref: Colocada): number {
  const a = retanguloNoQuadro(tipo, pos)
  const b = retanguloNoQuadro(ref.tipo, ref.pos)
  const comum = Math.max(0, Math.min(a.x2, b.x2) - Math.max(a.x1, b.x1)) * Math.max(0, Math.min(a.y2, b.y2) - Math.max(a.y1, b.y1))
  const area = (b.x2 - b.x1) * (b.y2 - b.y1)
  return area > 0 ? comum / area : 0
}

/**
 * Põe uma cópia do tapete `sob`: embaixo de uma das peças `de` já postas, na melhor posição que cabe (`tentarSob`).
 * Sem a peça de referência, ou se nenhuma posição cabe, não entra e devolve `false` (nunca solto no chão).
 */
export function porSob(e: EstadoDoArranjo, peca: PecaDoModelo, tipo: TipoMobilia, pecas: readonly PecaDoModelo[], sorte: () => number, opcoes: OpcoesDoEncostado = {}): boolean {
  const onde = peca.onde
  if (onde.em !== 'sob' || !ehDeChao(tipo)) return false
  const jogo = jogoDe(onde.de, pecas)
  const doJogo = (c: Colocada): boolean => jogo.has(c.peca.split(':')[0])
  const pedido = opcoes.cobre ?? (onde.cobre === undefined ? COBRE_DO_TAPETE.padrao : onde.cobre * 100)
  const cobre = limitarNaFaixa(pedido, COBRE_DO_TAPETE) / 100
  const emCima = Math.min(EM_CIMA_MINIMO, (EM_CIMA_MINIMO * cobre * 100) / COBRE_DO_TAPETE.padrao)
  // A peça de referência que ainda não tem este tapete embaixo: a sorte escolhe a ordem entre elas.
  const comTapete = e.colocadas.filter((c) => c.peca === peca.id)
  const refs = e.colocadas
    .filter((c) => c.peca === onde.de && !c.chao)
    .filter((ref) => !comTapete.some((t) => sobrepoemRetangulos(retanguloNoQuadro(t.tipo, t.pos), retanguloNoQuadro(ref.tipo, ref.pos))))
    .map((ref) => ({ ref, sorte: sorte() }))
    .sort((a, b) => a.sorte - b.sorte)
  let tentativas = 0
  for (const { ref } of refs) {
    for (const c of posicoesSob(tipo, ref, cobre).sort((a, b) => b.nota - a.nota)) {
      if (tentativas >= TENTATIVAS_DO_TAPETE) return false
      tentativas += 1
      if (parteEmCima(tipo, c.pos, ref) < emCima - 1e-6) continue
      if (tentarSob(e, { peca: peca.id, tipo, pos: c.pos, chao: true, chegada: [] }, doJogo)) return true
    }
  }
  return false
}

/**
 * A peça de canto menor que o bloco (a tina de 1,5 casa num bloco de 2) anda até a parede do lado `lado`: no bloco ela
 * só encosta nas costas e fica no meio do outro eixo, a 1/4 de casa da segunda parede (fora do canto, P4).
 */
export function noCanto(tipo: TipoMobilia, pos: Posicao, lado: Lado): Posicao {
  const p = pegadaGirada(tipo, pos.giro)
  const deLado = lado === 'leste' || lado === 'oeste'
  const sobra = deLado ? pos.cw - p.largura : pos.ch - p.altura
  if (!(sobra > 1e-6)) return pos
  const anda = ((lado === 'leste' || lado === 'sul' ? 1 : -1) * sobra) / 2
  return { ...pos, desvio: { dx: (pos.desvio?.dx ?? 0) + (deLado ? anda : 0), dy: (pos.desvio?.dy ?? 0) + (deLado ? 0 : anda) } }
}

/** A beira `lado` do bloco, na grade: a linha (norte, sul) ou a coluna (oeste, leste) dela. */
function beira(pos: Posicao, lado: Lado): number {
  if (lado === 'norte') return pos.l
  if (lado === 'sul') return pos.l + pos.ch
  if (lado === 'oeste') return pos.c
  return pos.c + pos.cw
}

/** Uma posição de parede (de `naParede`, em `arranjo.ts`): o bloco, a nota e o lado das costas. */
interface NaParede {
  readonly pos: Posicao
  readonly nota: number
  readonly costas?: Lado
}

/** As costas do bloco na parede `lado` de verdade: nenhuma casa da beira dá para a divisa de uma zona. */
function costasDeVerdade(g: GradeDaSala, pos: Posicao, lado: Lado): boolean {
  const divisa = g.divisa
  return divisa === undefined || beiraDoBloco(g, pos, lado).every((i) => (divisa[i] & BIT_DO_LADO[lado]) === 0)
}

/**
 * O vão entre a peça `pos` e a `ref`, na mesma parede `parede`, é só porta ou vão (casas sem encosto nesse lado), de 1 a
 * `PULO_MAXIMO` casas: a linha segue do outro lado da porta.
 */
function pulaAPorta(g: GradeDaSala, pos: Posicao, ref: Posicao, parede: Lado): boolean {
  const deLado = parede === 'norte' || parede === 'sul'
  const [a1, a2] = deLado ? [pos.c, pos.c + pos.cw] : [pos.l, pos.l + pos.ch]
  const [b1, b2] = deLado ? [ref.c, ref.c + ref.cw] : [ref.l, ref.l + ref.ch]
  const [de, ate] = a2 <= b1 ? [a2, b1] : b2 <= a1 ? [b2, a1] : [0, 0]
  if (ate - de < 1 || ate - de > PULO_MAXIMO) return false
  const fixa = parede === 'norte' ? pos.l : parede === 'sul' ? pos.l + pos.ch - 1 : parede === 'oeste' ? pos.c : pos.c + pos.cw - 1
  for (let k = de; k < ate; k += 1) {
    const i = deLado ? fixa * g.colunas + k : k * g.colunas + fixa
    if (g.dentro[i] === 0 || (g.encosto[i] & BIT_DO_LADO[parede]) !== 0) return false
  }
  return true
}

/** A casa `i` aceita a próxima peça da linha: dentro, livre, fora da faixa e com parede de verdade no lado `parede`. */
function livreNaParede(e: EstadoDoArranjo, i: number, parede: Lado): boolean {
  const g = e.grade
  if (i < 0 || g.dentro[i] === 0 || g.ocupada[i] === 1 || e.bloqueada[i] === 1 || e.reservada[i] === 1) return false
  return (g.encosto[i] & BIT_DO_LADO[parede]) !== 0 && ((g.divisa?.[i] ?? 0) & BIT_DO_LADO[parede]) === 0
}

/**
 * A peça de onde sai uma linha (o fogão das bancadas `emLinha`) perde nota na posição de parede sem 2 casas livres de
 * parede de verdade de nenhum dos dois lados, ao longo da parede (a bancada de 1,5 casa ocupa 2): ela não teria onde
 * começar e iria ao meio do chão (P4, a cozinha da sala grande com o fogão entre a beira da zona e a porta).
 */
export function abreALinha<C extends NaParede>(e: EstadoDoArranjo, peca: PecaDoModelo, pecas: readonly PecaDoModelo[], candidatas: readonly C[]): readonly C[] {
  if (!pecas.some((p) => p.onde.em === 'junto' && p.onde.emLinha === true && p.onde.de === peca.id)) return candidatas
  const g = e.grade
  return candidatas.map((c) => {
    const parede = c.costas
    if (parede === undefined) return c
    const p = c.pos
    const deLado = parede === 'norte' || parede === 'sul'
    const fixa = parede === 'norte' ? p.l : parede === 'sul' ? p.l + p.ch - 1 : parede === 'oeste' ? p.c : p.c + p.cw - 1
    const [antes, depois, limite] = deLado ? [p.c - 1, p.c + p.cw, g.colunas] : [p.l - 1, p.l + p.ch, g.linhas]
    const casa = (k: number): number => (k < 0 || k >= limite ? -1 : deLado ? fixa * g.colunas + k : k * g.colunas + fixa)
    const livres = (de: number, passo: number): boolean => [0, 1].every((k) => livreNaParede(e, casa(de + passo * k), parede))
    return livres(antes, -1) || livres(depois, 1) ? c : { ...c, nota: c.nota - PESO_DA_LINHA_FECHADA }
  })
}

/**
 * EM LINHA: das posições de parede da peça, só as coladas à linha, que começa na peça `de` (e nas peças de fogo e de
 * bancada `junto` dela: o forno ao lado da lareira) e segue pelas cópias desta e pelas outras `emLinha` da mesma `de`
 * já postas, sempre de costas em parede de verdade: na mesma parede, rente a uma delas (em linha) ou do outro lado da
 * porta que corta a parede; ou, no canto, na parede do lado, logo na frente da que ocupa o canto (em L). A peça anda até
 * encostar no móvel da linha (`desvioAteORef`). Vazio = sem lugar.
 */
export function naLinha<C extends NaParede>(e: EstadoDoArranjo, tipo: TipoMobilia, peca: PecaDoModelo, pecas: readonly PecaDoModelo[], candidatas: readonly C[]): C[] {
  const onde = peca.onde
  if (onde.em !== 'junto') return []
  const daLinha = (p: PecaDoModelo): boolean =>
    p.onde.em === 'junto' && p.onde.de === onde.de && (p.onde.emLinha === true || p.papel === 'fogo' || p.papel === 'bancada')
  const seguem = new Set([onde.de, peca.id, ...pecas.filter(daLinha).map((p) => p.id)])
  const linha = e.colocadas.filter((c) => !c.chao && seguem.has(c.peca))
  const out: C[] = []
  for (const c of candidatas) {
    const parede = c.costas
    if (parede === undefined || !costasDeVerdade(e.grade, c.pos, parede)) continue
    let melhor: C | null = null
    const ficar = (pos: Posicao, bonus: number): void => {
      if (melhor === null || c.nota + bonus > melhor.nota) melhor = { ...c, pos, nota: c.nota + bonus }
    }
    for (const ref of linha) {
      const daRef = ref.costas ?? ref.pos.abraca
      if (daRef === undefined) continue
      const ladosDaRef: { lado: Lado; bonus: number }[] = []
      if (daRef === parede && beira(c.pos, parede) === beira(ref.pos, parede)) {
        // Em linha: na mesma parede, colada num dos dois lados da outra que correm ao longo dela.
        for (const lado of LADOS) if (lado !== parede && lado !== OPOSTO[parede] && beira(c.pos, OPOSTO[lado]) === beira(ref.pos, lado)) ladosDaRef.push({ lado, bonus: PESO_DA_LINHA })
        // Do outro lado da porta: a linha segue na mesma parede, sem encostar (a porta fica no meio dela).
        if (pulaAPorta(e.grade, c.pos, ref.pos, parede)) ficar(c.pos, -PESO_DO_PULO)
      } else if (daRef !== OPOSTO[parede] && beira(c.pos, parede) === beira(ref.pos, parede) && beira(c.pos, daRef) === beira(ref.pos, OPOSTO[daRef])) {
        // Em L: a outra ocupa o canto (rente às duas paredes), e esta vem logo na frente dela, na parede do lado.
        ladosDaRef.push({ lado: OPOSTO[daRef], bonus: 0 })
      }
      for (const { lado, bonus } of ladosDaRef) ficar(semSobrepor(e, tipo, desvioAteORef(tipo, c.pos, ref, lado)), bonus)
    }
    if (melhor !== null) out.push(melhor)
  }
  return out
}
