import type { TipoMobilia } from '../../types/map'
import { aoLongoNorteSul, casasDaParede, ladoDoMenos, medidaNaParede, naFaceDa, porExato, type Ret } from './baseDaSala'
import { type Colocada, desfazer } from './colocacao'
import { type Lado, OPOSTO } from './gradeDaSala'
import { naFaixaDa } from './grupoDoQuarto'
import type { ArrumacaoDaLoja, VarianteDoInterior } from './modelos'
import { type ComPortas, distanciaEntreRets, naFrenteDaPorta, type Posta } from './pecasDoBanheiro'
import { pegadaLocal } from './salao'

/*
 * AS PEÇAS DA LOJA (20/12/2026): a LINHA DO BALCÃO solta, paralela à parede de trás, com a faixa do dono entre os dois e
 * a passagem do cliente na frente (L-1, L-2, L-4); na loja de janela, o balcão com a frente na fachada (L-13); o lojista
 * colado atrás dele, virado para ele (L-2); a peça na ponta fechada da linha (L-11); e as gôndolas de 2 faces em
 * fileira (L-5), de `docs/design/referencias-casas/loja.md` §4. Tudo no quadro LOCAL de `salao.ts`, em posição de verdade.
 *
 * A grade anda por casas inteiras (a chegada a pé de `salaNoMundo.ts` também): a faixa do dono só serve se é uma fileira
 * de casas livre. Por isso o balcão começa logo depois da divisa de uma casa (a fileira da prateleira e a da faixa, ou
 * só a da faixa) e os módulos vão de casa em casa, com uma casa livre em cada ponta: uma é a PORTINHOLA (o dono entra
 * por ali), a outra pode levar o barril ou os sacos colados (L-11). Quem chama: `arrumacaoLoja.ts`.
 */

/** O estado de uma tentativa na loja: o das peças de parede (`ComPortas`), mais o que é só da loja. */
export interface Loja extends ComPortas {
  readonly arrumacao: ArrumacaoDaLoja
  readonly variante: VarianteDoInterior
}

/** O balcão começa a isto depois da divisa da casa (a faixa do dono fica com mais de 0,75 até a face, L-2). */
const DA_DIVISA = 0.05
/** Na loja de janela, a frente do balcão fica a isto da face da fachada (L-13). */
const NA_FACHADA = 0.02
/** Entre peças coladas (o barril na ponta do balcão). */
const COLA = 0.03
/** Dentro da casa, longe da divisa, para a reserva não tomar a casa vizinha. */
const DENTRO = 0.01
/** A coisa pequena (regra 12: até 0,6 casa²) fica com o meio a até isto do balcão. */
const PEQUENA = 0.6
const PERTO_DO_BALCAO = 0.45
/** A porta da rua fica na frente do balcão por pelo menos isto (L-1). */
const PORTA_NA_FRENTE = 0.1

/** Uma linha de balcão posta. */
export interface LinhaPosta {
  /** A parede de trás (nas costas do balcão); na janela, a fachada (na frente dele). */
  readonly lado: Lado
  readonly modulos: readonly Posta[]
  /** O trecho da linha ao longo da parede (casas inteiras). */
  readonly de: number
  readonly ate: number
  /** A ponta da portinhola: -1 = a do `de`, 1 = a do `ate`. */
  readonly aberta: -1 | 1
  /** Da face da parede `lado`: a beira do balcão do lado do dono e a do lado do cliente. */
  readonly doDono: number
  readonly doCliente: number
  /** Da face da parede `lado`: a fileira da faixa do dono (de, até). */
  readonly faixa: readonly [number, number]
  readonly janela: boolean
}

export interface PedidoDaLinha {
  readonly lado: Lado
  /** Quantas fileiras de casas entre a parede e o balcão (1: a faixa; 2: a prateleira e a faixa). */
  readonly fileiras: number
  readonly modulos: number
  readonly janela: boolean
  /** A nota de cada começo da linha (o meio dela ao longo da parede), mais a sorte. */
  readonly nota: (meio: number) => number
  /** A ponta da portinhola, pelo trecho da linha. */
  readonly aberta: (de: number, ate: number) => -1 | 1
  /** A passagem do cliente reservada na frente (fora da janela). */
  readonly passagem: number
  /**
   * O id e o tipo do balcão (da variante) e do lojista. Com `tipos`, os módulos alternam entre eles (o balcão-vitrine A e
   * B, a 3ª volta); `naFachada`: as costas do desenho na fachada, encostadas (a tábua de janela, L-15 do lote).
   */
  readonly balcao: { readonly peca: string; readonly tipo: TipoMobilia; readonly tipos?: readonly TipoMobilia[]; readonly naFachada?: boolean }
  readonly lojista: { readonly peca: string; readonly tipo: TipoMobilia }
}

/** A chave do lugar de uma linha (o balcão firme que falhou no mundo não volta ali). */
export const lugarDaLinha = (p: { readonly lado: Lado; readonly de: number }): string => `balcao@${p.lado}@${p.de}`

/** Desfaz uma lista de peças postas. */
export function desfazerTodas(l: Loja, cols: readonly Colocada[]): void {
  for (const c of cols) {
    desfazer(l.s.e, c)
    l.pegadas.delete(c)
  }
}

/** A distância de um ponto local à face da parede `lado`, para dentro. */
export function paraDentro(l: Loja, lado: Lado, p: { readonly x: number; readonly y: number }): number {
  const L = l.limite
  return lado === 'norte' ? p.y - L.y1 : lado === 'sul' ? L.y2 - p.y : lado === 'oeste' ? p.x - L.x1 : L.x2 - p.x
}

/** O meio da linha de cada porta, no quadro local. */
export const meiosDasPortas = (l: Loja): { x: number; y: number }[] => l.portas.map((p) => ({ x: (p.de.x + p.ate.x) / 2, y: (p.de.y + p.ate.y) / 2 }))

/**
 * A linha do balcão na parede `lado`: os módulos de casa em casa, a faixa do dono atrás e o lojista nela; depois, a
 * faixa, a passagem e a portinhola ficam reservadas (`livres`). `null` = não coube em lugar nenhum dessa parede.
 */
export function linhaDoBalcao(l: Loja, p: PedidoDaLinha): { linha: LinhaPosta; lojista: Colocada } | null {
  const face = l.s.face
  const { comprido, fundo } = medidaNaParede(l, p.balcao.tipo, p.lado)
  const passo = Math.ceil(comprido - 1e-6)
  const { primeira, ultima } = casasDaParede(l, p.lado)
  const comeco: { de: number; nota: number }[] = []
  for (let c = primeira + 1; c + passo * p.modulos <= ultima; c += 1) comeco.push({ de: c, nota: p.nota(c + (passo * p.modulos) / 2) + l.s.sorte() })
  comeco.sort((a, b) => b.nota - a.nota)
  // Da face: a beira do dono e a do cliente; a fileira da faixa do dono.
  const doCliente = p.janela ? NA_FACHADA : p.fileiras - face + DA_DIVISA + fundo
  const doDono = p.janela ? NA_FACHADA + fundo : p.fileiras - face + DA_DIVISA
  const faixa: readonly [number, number] = p.janela ? [1 - face + DENTRO, 2 - face - DENTRO] : [p.fileiras - 1 - face + DENTRO, p.fileiras - face - DENTRO]
  const centro = (doDono + doCliente) / 2
  const naFachada = p.balcao.naFachada === true
  const costas = p.janela && !naFachada ? OPOSTO[p.lado] : p.lado
  const tipos = p.balcao.tipos ?? [p.balcao.tipo]
  // L-1: a porta da rua do lado do cliente (na janela, a fachada é a da porta).
  if (!p.janela && !meiosDasPortas(l).some((m) => paraDentro(l, p.lado, m) > centro + PORTA_NA_FRENTE)) return null
  for (const { de } of comeco) {
    if (l.fora.has(lugarDaLinha({ lado: p.lado, de }))) continue
    const ate = de + passo * p.modulos
    const modulos: Posta[] = []
    for (let m = 0; m < p.modulos; m += 1) {
      const ao = de + passo * m + passo / 2
      const ret = naFaixaDa(l, p.lado, ao - comprido / 2, ao + comprido / 2, Math.min(doDono, doCliente), Math.max(doDono, doCliente))
      if (naFrenteDaPorta(l, ret)) break
      const tipo = tipos[m % tipos.length] ?? p.balcao.tipo
      const col = porExato(l, p.balcao.peca, tipo, naFaceDa(l, p.lado, ao, centro), costas, { chegada: [OPOSTO[p.lado]], ...(naFachada ? { encosta: true } : {}) })
      if (col === null) break
      modulos.push({ col, lado: p.lado, ao, comprido, fundo, ret })
    }
    if (modulos.length < p.modulos) {
      desfazerTodas(
        l,
        modulos.map((x) => x.col),
      )
      continue
    }
    const linha: LinhaPosta = { lado: p.lado, modulos, de, ate, aberta: p.aberta(de, ate), doDono, doCliente, faixa, janela: p.janela }
    const lojista = lojistaAtras(l, linha, p.lojista)
    if (lojista === null) {
      desfazerTodas(
        l,
        modulos.map((x) => x.col),
      )
      continue
    }
    reservarALinha(l, linha, p.passagem)
    return { linha, lojista }
  }
  return null
}

/** O lojista no meio da faixa do dono, atrás do módulo da ponta fechada, virado para o balcão (L-2); `null` = não coube. */
function lojistaAtras(l: Loja, linha: LinhaPosta, lojista: { readonly peca: string; readonly tipo: TipoMobilia }): Colocada | null {
  const fechada = -linha.aberta
  const ordem = fechada === 1 ? [...linha.modulos].reverse() : linha.modulos
  const costas = linha.janela ? OPOSTO[linha.lado] : linha.lado
  // No meio da fileira da faixa, mas dentro da face da parede (a de 32 px come 0,27 da fileira colada nela).
  const meia = medidaNaParede(l, lojista.tipo, linha.lado).fundo / 2 + DENTRO
  const meio = Math.min(linha.faixa[1] - meia, Math.max((linha.faixa[0] + linha.faixa[1]) / 2, meia))
  const aoLado = [ladoDoMenos(linha.lado), OPOSTO[ladoDoMenos(linha.lado)]]
  for (const m of ordem)
    for (const desvio of [0.5 * fechada, -0.5 * fechada]) {
      const col = porExato(l, lojista.peca, lojista.tipo, naFaceDa(l, linha.lado, m.ao + desvio, meio), costas, { chegada: aoLado })
      if (col !== null) return col
    }
  return null
}

/** A faixa do dono (a fileira inteira atrás dos módulos), a passagem do cliente (na frente) e a portinhola ficam livres. */
function reservarALinha(l: Loja, linha: LinhaPosta, passagem: number): void {
  const { lado, de, ate, faixa } = linha
  l.livres.push(naFaixaDa(l, lado, de, ate, faixa[0], faixa[1]))
  if (!linha.janela) l.livres.push(naFaixaDa(l, lado, de, ate, linha.doCliente, linha.doCliente + passagem))
  const ponta = linha.aberta === -1 ? de - 1 : ate
  const de0 = Math.min(faixa[0], linha.doCliente, linha.doDono)
  const ate0 = Math.max(faixa[1], linha.doCliente, linha.doDono)
  l.livres.push(naFaixaDa(l, lado, ponta + COLA, ponta + 1 - COLA, de0, ate0))
}

/**
 * A peça colada na ponta fechada da linha, de costas para a parede de trás (L-11: o barril, os sacos, a caixa); tem de
 * ficar de pé no mundo. `null` = não coube.
 */
export function naPonta(l: Loja, linha: LinhaPosta, peca: string, tipo: TipoMobilia): Colocada | null {
  const fechada = -linha.aberta
  // De costas para a parede de trás, ou para o balcão (o lado mais curto colado nele: a coisa pequena não fica solta).
  const paraOBalcao = fechada === 1 ? ladoDoMenos(linha.lado) : OPOSTO[ladoDoMenos(linha.lado)]
  const jeitos = [linha.janela ? OPOSTO[linha.lado] : linha.lado, paraOBalcao].map((costas) => {
    const { w, h } = pegadaLocal(l.s, tipo, costas)
    return aoLongoNorteSul(linha.lado) ? { costas, comprido: w, fundo: h } : { costas, comprido: h, fundo: w }
  })
  jeitos.sort((p, q) => p.comprido - q.comprido)
  const beira = Math.min(linha.doDono, linha.doCliente)
  for (const { costas, comprido, fundo } of jeitos) {
    // A coisa pequena com o meio a mais de 0,45 do balcão fica solta (regra 12): esse jeito não serve.
    if (comprido * fundo <= PEQUENA && comprido / 2 + COLA > PERTO_DO_BALCAO) continue
    const ao = fechada === 1 ? linha.ate + COLA + comprido / 2 : linha.de - COLA - comprido / 2
    const col = porExato(l, peca, tipo, naFaceDa(l, linha.lado, ao, beira + fundo / 2), costas, { chegada: [OPOSTO[linha.lado], ladoDoMenos(linha.lado), OPOSTO[ladoDoMenos(linha.lado)]] })
    if (col === null) continue
    if (l.deEmPe()) return col
    desfazerTodas(l, [col])
  }
  return null
}

/** Uma prateleira de costas na parede `linha.lado` em `ao`, fora do arco das portas e de pé no mundo; `null` = não entrou. */
function prateleiraEm(l: Loja, linha: LinhaPosta, peca: string, tipo: TipoMobilia, ao: number): Colocada | null {
  const { comprido, fundo } = medidaNaParede(l, tipo, linha.lado)
  if (naFrenteDaPorta(l, naFaixaDa(l, linha.lado, ao - comprido / 2, ao + comprido / 2, 0, fundo))) return null
  const col = porExato(l, peca, tipo, naFaceDa(l, linha.lado, ao, fundo / 2), linha.lado, { encosta: true, chegada: [OPOSTO[linha.lado]] })
  if (col === null) return null
  if (l.deEmPe()) return col
  desfazerTodas(l, [col])
  return null
}

/**
 * L-3: a prateleira de costas na parede de trás, atrás de cada módulo, casada com as casas dele (a grade não deixa duas
 * peças na mesma casa: fora do passo da casa, sobra um vão atrás do balcão). Primeiro um tipo que cobre o módulo
 * inteiro (a de 2 casas, ou a de 1 casa em par); senão, casa por casa com as de 1 casa (a porta do estoque atrás do
 * balcão, L-10, tira só a casa dela). Devolve quantas entraram.
 */
export function prateleiraAtrasDoModulo(l: Loja, linha: LinhaPosta, m: Posta, pecas: readonly { readonly peca: string; readonly tipo: TipoMobilia }[], cabe: () => boolean): number {
  const servem = pecas.filter(({ tipo }) => {
    const { comprido, fundo } = medidaNaParede(l, tipo, linha.lado)
    return fundo < linha.faixa[0] && comprido <= m.comprido + 1e-6
  })
  for (const { peca, tipo } of servem) {
    const { comprido } = medidaNaParede(l, tipo, linha.lado)
    const quantas = Math.floor(m.comprido / comprido + 1e-6)
    if (Math.abs(quantas * comprido - m.comprido) > 1e-6) continue
    const postas: Colocada[] = []
    for (let k = 0; k < quantas && cabe(); k += 1) {
      const col = prateleiraEm(l, linha, peca, tipo, m.ao - m.comprido / 2 + comprido * (k + 0.5))
      if (col === null) break
      postas.push(col)
    }
    if (postas.length === quantas) return quantas
    desfazerTodas(l, postas)
  }
  let postas = 0
  const deUma = servem.filter(({ tipo }) => medidaNaParede(l, tipo, linha.lado).comprido <= 1 + 1e-6)
  for (let k = 0; k < Math.round(m.comprido) && cabe(); k += 1)
    for (const { peca, tipo } of deUma) {
      const { comprido } = medidaNaParede(l, tipo, linha.lado)
      if (prateleiraEm(l, linha, peca, tipo, m.ao - m.comprido / 2 + k + comprido / 2) === null) continue
      postas += 1
      break
    }
  return postas
}

/**
 * As GÔNDOLAS de 2 faces (L-5): o par de prateleiras de costas uma na outra, perpendicular à parede do fundo (o norte
 * local), de 2 em 2 casas, em colunas com o corredor livre dos lados; da fileira `deV` até `ateV` (exclusive), a
 * `longe` ou mais de cada retângulo de `evitar` (a frente do caixa). Cada par entra inteiro ou nenhum, e só de pé no
 * mundo. Devolve quantas peças pôs.
 */
export function gondolas(l: Loja, peca: string, tipo: TipoMobilia, faixa: { readonly deV: number; readonly ateV: number; readonly corredor: number; readonly quantas: number }, evitar: readonly Ret[], longe: number): number {
  const s = l.s
  const { w: largura, h: comprimento } = pegadaLocal(s, tipo, 'leste')
  const passo = Math.ceil(comprimento - 1e-6)
  let postas = 0
  for (let u = s.u1 + 1; u + 2 <= s.u2 && postas + 2 <= faixa.quantas; u += 1) {
    const meio = u + 1
    let nesta = 0
    for (let v = faixa.deV; v + passo <= faixa.ateV && postas + 2 <= faixa.quantas; v += passo) {
      const corpo: Ret = { x1: meio - largura, y1: v, x2: meio + largura, y2: v + passo }
      if (evitar.some((r) => distanciaEntreRets(r, corpo) < longe)) continue
      const yc = v + passo / 2
      const a = porExato(l, peca, tipo, { x: meio - largura / 2, y: yc }, 'leste', { chegada: ['oeste'] })
      const b = a === null ? null : porExato(l, peca, tipo, { x: meio + largura / 2, y: yc }, 'oeste', { chegada: ['leste'] })
      if (a === null || b === null || !l.deEmPe()) {
        desfazerTodas(
          l,
          [a, b].filter((c): c is Colocada => c !== null),
        )
        continue
      }
      postas += 2
      nesta += 1
    }
    if (nesta === 0) continue
    // O corredor dos 2 lados da coluna fica livre para a coluna seguinte e para o resto.
    l.livres.push({ x1: meio - largura - faixa.corredor, y1: faixa.deV, x2: meio - largura, y2: faixa.ateV }, { x1: meio + largura, y1: faixa.deV, x2: meio + largura + faixa.corredor, y2: faixa.ateV })
    u += 2
  }
  return postas
}
