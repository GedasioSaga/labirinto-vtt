import type { TipoMobilia } from '../../types/map'
import type { Epoca, PadraoDaZona } from '../../types/mapa/epoca'
import { tamanhoPadrao } from '../../lib/doMobilia/catalogo'
import type { Arranjo, FaltaDoArranjo } from './arranjo'
import { novoEstado, pecaNoMundo, puxaoAteAFace, type AjusteNaParede, type Colocada, type PecaPosta } from './colocacao'
import { LADOS, OPOSTO, type GradeDaSala, type Lado } from './gradeDaSala'
import type { ArrumacaoDoSalao, VarianteDoInterior } from './modelos'
import { conferirNoMundo, empurrarAFila } from './naFace'
import { anelLivre, assento, deDentro, emGrupo, entre, pegadaLocal, por, reservar, temEncosto, type BlocoLocal, type Salao } from './salao'
import { tamanhoDaSala } from './variantes'
import { ladoDaPorta, portaPrincipal } from './zonas'

/*
 * A ARRUMAÇÃO DA TAVERNA (20/12/2026; o dono: "horrível, não parece real"; referências vistas em
 * `docs/design/referencias-casas/taverna.md` §2 e as regras com número de `objetos-e-paredes.md`). No salão retangular
 * de 7x9 casas para cima, a taverna medieval não sai mais pelo sorteio de peça a peça do `arranjo.ts`: sai por uma
 * das arrumações típicas, cada uma com a sua cara, sorteada pela semente:
 *   - `balcao` (A): o balcão no fundo, a 1 casa da parede (o corredor de quem serve), a prateleira e os barris na parede
 *     de trás, a lareira numa parede lateral com a boca livre, as mesas misturadas em xadrez irregular;
 *   - `fileiras` (B): o balcão numa parede lateral e uma fila de 2 a 3 mesas compridas com banco dos dois lados,
 *     perpendiculares à parede do fundo, com 1 casa entre elas; redondas nas sobras;
 *   - `fogoCentral` (C): o fogo no meio com 1 casa livre em volta e os bancos virados para ele, as compridas ao longo
 *     das paredes laterais a 1 casa delas, as redondas nos cantos;
 *   - `reservados` (D): o balcão no fundo, os reservados (banco, mesa, banco) em série numa parede lateral, a lareira
 *     na outra, as redondas no meio.
 * Regras de todas: 1 casa entre um grupo e outro e entre o grupo e a parede (regra 4); cadeira só na mesa, a 0-0,25
 * casa da beira, puxada e torta de 0 a 18° (regra 8); nunca 3 mesas iguais em grade nem 3 soltas iguais em fila
 * (regra 9); barril na parede (regra 10); a prateleira com fundo de 0,6 (regra 11); nada pequeno solto (regra 12). O
 * balcão de taverna já traz as banquetas desenhadas: nenhuma banqueta a mais na frente dele (regra 6). Na mesa, pratos,
 * vela ou centro de mesa, diferente de uma para outra; eles não contam no teto de peças (são a mesa posta).
 * Sem lugar para o balcão, a arrumação seguinte; sem nenhuma, o arranjo de sempre (`arranjo.ts`).
 */

/** Os objetos novos da taverna (o estúdio desenhou; o encaixe no catálogo é de outra frente). PARA USAR QUANDO O CATÁLOGO
 * TIVER OS 6: cada um troca o ≈ de hoje, na chave. */
export const TROCAS_QUANDO_O_CATALOGO_TIVER: Readonly<Record<string, string>> = {
  prateleiraDeDeposito: 'prateleiraDeGarrafas',
  bancoCorrido: 'bancoDeEncosto',
  barril: 'barrilNoCavalete',
  lareira: 'lareiraDeCoifa',
  fogueira: 'lareiraCentral',
  mesaRedonda: 'mesaRedondaDeSeis',
}

/** O salão em que a arrumação vale: o lado menor e o maior, em casas, e quanto da caixa é sala (retângulo, não o L). */
const LADO_MENOR_DO_SALAO = 7
const LADO_MAIOR_DO_SALAO = 9
const SALA_NA_CAIXA = 0.85
/** A partir desta fundura (casas), o balcão fica 1 casa mais para dentro e a prateleira vai atrás dele. */
const FUNDURA_DO_BALCAO_LARGO = 11
/** Grupos tentados por vez, e quantas falhas seguidas encerram o salão. */
const POSICOES_POR_GRUPO = 80
const FALHAS_SEGUIDAS = 4
/** Quanto a sorte mexe na nota da posição de um grupo, em casas. */
const RUIDO = 3
/** Mesas iguais a menos disto (casas), num eixo, estão alinhadas. */
const ALINHADAS = 0.35
/** A ponta da mesa comprida fica a isto da face da parede (regra 9: de 0 a 0,5). */
const PONTA_DA_COMPRIDA = 0.06

type Grupo = 'quadrada' | 'redonda' | 'compridaU' | 'compridaV'

interface TiposDoPadrao {
  readonly cadeira: TipoMobilia
  readonly solta: TipoMobilia
  readonly comprida: TipoMobilia
  readonly grupos: readonly Grupo[]
}

const TIPOS: Readonly<Record<PadraoDaZona, TiposDoPadrao>> = {
  rico: { cadeira: 'cadeiraDeEspaldarAlto', solta: 'mesaQuadrada', comprida: 'mesaDeBanquete', grupos: ['redonda', 'compridaV', 'redonda', 'quadrada', 'compridaU'] },
  medio: { cadeira: 'cadeira', solta: 'mesaQuadrada', comprida: 'mesa', grupos: ['redonda', 'quadrada', 'compridaV', 'redonda', 'compridaU', 'quadrada'] },
  pobre: { cadeira: 'cadeiraRemendada', solta: 'mesaDeCaixote', comprida: 'mesa', grupos: ['quadrada', 'compridaV', 'quadrada', 'compridaU'] },
}

interface Mesa {
  readonly tipo: TipoMobilia
  readonly x: number
  readonly y: number
  readonly comprida: boolean
}

interface Arrumando {
  readonly s: Salao
  readonly padrao: PadraoDaZona
  readonly tipos: TiposDoPadrao
  readonly mesas: Mesa[]
  /** O lado local da porta principal (B tira a fila da parede oposta a ela). */
  readonly portaLocal: Lado
  /** Onde começa o salão das mesas (a linha depois do balcão e do corredor da frente dele). */
  vSalao: number
}

/** Nenhuma mesa igual alinhada nos dois eixos (a grade) e nenhuma solta com 2 iguais na mesma linha (a fila). */
function semGrade(mesas: readonly Mesa[], nova: Mesa): boolean {
  const todas = [...mesas, nova]
  return todas.every((m) => {
    const iguais = todas.filter((o) => o !== m && o.tipo === m.tipo)
    const linha = iguais.filter((o) => Math.abs(o.y - m.y) < ALINHADAS).length
    const coluna = iguais.filter((o) => Math.abs(o.x - m.x) < ALINHADAS).length
    return !(linha > 0 && coluna > 0) && (m.comprida || (linha < 2 && coluna < 2))
  })
}

/** O tamanho do bloco do grupo, em casas locais. */
function tamanhoDoGrupo(a: Arrumando, grupo: Grupo, comprida: TipoMobilia = a.tipos.comprida): { w: number; h: number; mesa: TipoMobilia; comprimento: number } {
  if (grupo === 'redonda') return { w: 4, h: 4, mesa: a.padrao === 'pobre' ? a.tipos.solta : 'mesaRedonda', comprimento: 1 }
  if (grupo === 'quadrada') return { w: 3, h: 3, mesa: a.tipos.solta, comprimento: 1 }
  const comprimento = Math.ceil(pegadaLocal(a.s, comprida, 'norte').w - 1e-6)
  return grupo === 'compridaU' ? { w: comprimento, h: 3, mesa: comprida, comprimento } : { w: 3, h: comprimento, mesa: comprida, comprimento }
}

/**
 * A mesa do grupo no bloco `b`, e as cadeiras (ou os bancos da comprida) em volta, viradas para ela. A ponta da
 * comprida pode encostar na parede de `ponta` (a fila e o reservado): o lado da parede fica sem assento. Devolve se
 * entrou com pelo menos 2 lugares.
 */
function montarMesa(a: Arrumando, grupo: Grupo, b: BlocoLocal, ponta?: Lado, tipoComprido?: TipoMobilia): boolean {
  const s = a.s
  const t = tamanhoDoGrupo(a, grupo, tipoComprido)
  const redonda = grupo === 'redonda' && t.mesa === 'mesaRedonda'
  const meio = redonda ? 0.625 : 0.5
  const cx = b.u + b.w / 2
  const cy = b.v + b.h / 2
  const emU = grupo === 'compridaU'
  const comprida = grupo === 'compridaU' || grupo === 'compridaV'
  // A ponta encostada anda até a face da parede (regra 9: a ponta a 0-0,5 casa dela).
  const anda = ponta === undefined ? 0 : t.comprimento / 2 - (emU ? b.w : b.h) / 2 + s.face + PONTA_DA_COMPRIDA
  const centro = {
    x: cx + (ponta === 'oeste' ? -((b.w - t.comprimento) / 2) + anda : ponta === 'leste' ? (b.w - t.comprimento) / 2 - anda : 0),
    y: cy + (ponta === 'norte' ? anda : ponta === 'sul' ? -anda : 0),
  }
  const blocoDaMesa: BlocoLocal = redonda ? { u: b.u + 1, v: b.v + 1, w: 2, h: 2 } : comprida ? (emU ? { u: b.u, v: b.v + 1, w: b.w, h: 1 } : { u: b.u + 1, v: b.v, w: 1, h: b.h }) : { u: b.u + 1, v: b.v + 1, w: 1, h: 1 }
  const mesa = por(s, 'mesas', t.mesa, centro, emU || !comprida ? 'norte' : 'oeste', { bloco: blocoDaMesa })
  if (mesa === null) return false
  a.mesas.push({ tipo: t.mesa, x: centro.x, y: centro.y, comprida })
  let lugares = 0
  if (comprida) {
    // Banco corrido dos dois lados compridos; no rico, cadeiras de espaldar, uma por casa.
    const [l1, l2]: [Lado, Lado] = emU ? ['norte', 'sul'] : ['oeste', 'leste']
    for (const lado of [l1, l2]) {
      const beira = emU ? (lado === 'norte' ? centro.y - meio : centro.y + meio) : lado === 'oeste' ? centro.x - meio : centro.x + meio
      const fila = emU ? { u: b.u, v: lado === 'norte' ? b.v : b.v + 2, w: b.w, h: 1 } : { u: lado === 'oeste' ? b.u : b.u + 2, v: b.v, w: 1, h: b.h }
      if (a.padrao !== 'rico' || s.sorte() < 0.4) {
        // O banco mais curto que a mesa encostada pela ponta vai até a parede, como a mesa (no reservado, ninguém deixa
        // meia casa entre o banco e a parede).
        const sobra = (t.comprimento - pegadaLocal(s, 'bancoCorrido', 'norte').w) / 2
        const puxa = ponta === undefined ? 0 : ponta === 'oeste' || ponta === 'norte' ? -sobra : sobra
        if (assento(s, 'mesas:banco', 'bancoCorrido', beira, lado, (emU ? centro.x : centro.y) + puxa, fila, false) !== null) lugares += 2
        continue
      }
      for (let j = 0; j < t.comprimento; j += 1) {
        // A casa colada à parede da ponta fica sem cadeira (a costa dela iria na parede, regra 8).
        if ((ponta === 'oeste' && j === 0) || (ponta === 'leste' && j === t.comprimento - 1) || (ponta === 'norte' && j === 0) || (ponta === 'sul' && j === t.comprimento - 1)) continue
        const bloco = emU ? { ...fila, u: fila.u + j, w: 1 } : { ...fila, v: fila.v + j, h: 1 }
        const ao = (emU ? bloco.u : bloco.v) + 0.5 + entre(s, -0.08, 0.08)
        if (assento(s, 'mesas:cadeira', a.tipos.cadeira, beira, lado, ao, bloco, true) !== null) lugares += 1
      }
    }
    return lugares >= 2
  }
  // A solta: de 2 a 4 cadeiras, uma por lado, com um lado vazio às vezes (a mesa de dois, a de três).
  const lados = LADOS.filter(() => s.sorte() > 0.15)
  for (const lado of lados) {
    const beira = lado === 'norte' ? centro.y - meio : lado === 'sul' ? centro.y + meio : lado === 'oeste' ? centro.x - meio : centro.x + meio
    const largo = redonda ? 2 : 1
    const bloco: BlocoLocal =
      lado === 'norte' ? { u: b.u + 1, v: b.v, w: largo, h: 1 } : lado === 'sul' ? { u: b.u + 1, v: b.v + b.h - 1, w: largo, h: 1 } : lado === 'oeste' ? { u: b.u, v: b.v + 1, w: 1, h: largo } : { u: b.u + b.w - 1, v: b.v + 1, w: 1, h: largo }
    const ao = (lado === 'norte' || lado === 'sul' ? centro.x : centro.y) + entre(s, -0.08, 0.08)
    const tipo = a.padrao === 'pobre' && s.sorte() < 0.35 ? 'banqueta' : a.tipos.cadeira
    if (assento(s, 'mesas:cadeira', tipo, beira, lado, ao, bloco, true) !== null) lugares += 1
  }
  return lugares >= 2
}

/**
 * Os grupos de mesa nas casas livres do salão, em xadrez irregular: cada grupo numa posição sorteada (a nota de `nota`
 * mais a sorte), com 1 casa livre em volta, sem formar grade. Para depois de `FALHAS_SEGUIDAS` grupos sem lugar.
 */
function porGrupos(a: Arrumando, grupos: readonly Grupo[], nota: (g: Grupo, b: BlocoLocal) => number = () => 0): number {
  const s = a.s
  let postos = 0
  let falhas = 0
  for (let k = 0; falhas < FALHAS_SEGUIDAS && s.e.colocadas.length < s.teto; k += 1) {
    // Sem a redonda no pobre: a mesa de caixote vai no lugar dela.
    const grupo: Grupo = a.padrao === 'pobre' && grupos[k % grupos.length] === 'redonda' ? 'quadrada' : grupos[k % grupos.length]
    const t = tamanhoDoGrupo(a, grupo)
    const posicoes: { b: BlocoLocal; nota: number }[] = []
    for (let u = s.u1 + 1; u + t.w <= s.u2; u += 1)
      for (let v = Math.max(a.vSalao, s.v1 + 1); v + t.h <= s.v2; v += 1) {
        const b = { u, v, w: t.w, h: t.h }
        posicoes.push({ b, nota: nota(grupo, b) + RUIDO * s.sorte() })
      }
    posicoes.sort((p, q) => q.nota - p.nota)
    let entrou = false
    for (const { b } of posicoes.slice(0, POSICOES_POR_GRUPO)) {
      if (!anelLivre(s, b)) continue
      const centro = { tipo: t.mesa, x: b.u + b.w / 2, y: b.v + b.h / 2, comprida: grupo === 'compridaU' || grupo === 'compridaV' }
      if (!semGrade(a.mesas, centro)) continue
      const antes = a.mesas.length
      if (emGrupo(s, () => montarMesa(a, grupo, b))) {
        entrou = true
        break
      }
      a.mesas.length = antes
    }
    if (entrou) {
      postos += 1
      falhas = 0
    } else falhas += 1
  }
  return postos
}

/**
 * O balcão de costas para o fundo (o norte local), a 1 casa da parede ou da prateleira de trás (regra 5), sem colar.
 * No salão fundo, a prateleira (fundo 0,6, regra 11) vai na parede atrás dele e o corredor de quem serve fica entre os
 * dois; no raso, a prateleira e os barris vão ao lado. Os barris encostam na parede (regra 10).
 */
function porBalcao(a: Arrumando, preferido: (x: number) => number): Colocada | null {
  const s = a.s
  const largo = s.v2 - s.v1 + 1 >= FUNDURA_DO_BALCAO_LARGO
  const costa = largo ? s.v1 + 2 : s.v1 + s.face + 1.03
  const linha = largo ? s.v1 + 2 : s.v1 + 1
  const opcoes: { u: number; nota: number }[] = []
  for (let u = s.u1 + 1; u + 3 <= s.u2; u += 1) opcoes.push({ u, nota: preferido(u + 1.5) + RUIDO * s.sorte() })
  opcoes.sort((p, q) => q.nota - p.nota)
  for (const { u } of opcoes) {
    const balcao = por(s, 'balcao', 'balcaoDeTaverna', { x: u + 1.5, y: costa + 0.8 }, 'norte', { bloco: { u, v: linha, w: 3, h: 2 }, chegada: ['sul'] })
    if (balcao === null) continue
    // O corredor de quem serve e a frente dos fregueses: nada de móvel nelas.
    if (largo) reservar(s, { u: u - 1, v: s.v1 + 1, w: 5, h: 1 })
    reservar(s, { u: u - 1, v: linha + 2, w: 5, h: 1 })
    const naParede = (peca: string, tipo: TipoMobilia, x: number, chegada: readonly Lado[]): Colocada | null => {
      const { w, h } = pegadaLocal(s, tipo, 'norte')
      const u0 = Math.floor(x - w / 2 + 1e-6)
      const casas = Math.ceil(x + w / 2 - 1e-6) - u0
      for (let j = 0; j < casas; j += 1) if (!temEncosto(s, u0 + j, s.v1, 'norte')) return null
      return por(s, peca, tipo, { x, y: s.v1 + h / 2 }, 'norte', { encosta: true, chegada })
    }
    if (largo && a.padrao !== 'pobre') naParede('prateleira', 'prateleiraDeDeposito', u + 1.5, [])
    // Os barris: colados à prateleira (ou ao canto do balcão), de um lado ou dos dois.
    const barris = a.padrao === 'pobre' ? 2 : 3
    const lados = s.sorte() < 0.5 ? [-1, 1] : [1, -1]
    let postos = 0
    for (const lado of lados)
      for (let j = 0; j < 2 && postos < barris; j += 1) {
        const x = lado < 0 ? u - 0.5 - j : u + 3.5 + j
        if (naParede('barris', 'barril', x, ['sul']) !== null) postos += 1
      }
    if (!largo && a.padrao !== 'pobre') {
      for (const x of [u - 3, u + 6]) if (naParede('prateleira', 'prateleiraDeDeposito', x, ['sul']) !== null) break
    }
    // Nada na parede logo atrás do balcão (a tocha caía no corredor de quem serve).
    reservar(s, { u, v: s.v1, w: 3, h: linha - s.v1 })
    a.vSalao = linha + 3
    return balcao
  }
  return null
}

/** A lareira de costas na parede lateral `lado`, com a boca livre (regra 7) e a lenha ao lado. */
function porLareira(a: Arrumando, lado: 'oeste' | 'leste'): Colocada | null {
  const s = a.s
  const u = lado === 'oeste' ? s.u1 : s.u2
  const frente = lado === 'oeste' ? 1 : -1
  const meio = (a.vSalao + s.v2) / 2
  const opcoes: { v: number; nota: number }[] = []
  for (let v = a.vSalao; v + 2 <= s.v2; v += 1) opcoes.push({ v, nota: -Math.abs(v + 1 - meio) + s.sorte() })
  opcoes.sort((p, q) => q.nota - p.nota)
  for (const { v } of opcoes) {
    if (!temEncosto(s, u, v, lado) || !temEncosto(s, u, v + 1, lado)) continue
    const lareira = por(s, 'lareira', 'lareira', { x: u + 0.5, y: v + 1 }, lado, { encosta: true, bloco: { u, v, w: 1, h: 2 }, chegada: [OPOSTO[lado]] })
    if (lareira === null) continue
    // A boca: 2 colunas na frente (a parede grossa empurra a lareira para dentro da primeira).
    reservar(s, { u: frente > 0 ? u + 1 : u - 2, v, w: 2, h: 2 })
    for (const dv of s.sorte() < 0.5 ? [2, -2] : [-2, 2]) {
      if (!temEncosto(s, u, v + dv, lado) || !temEncosto(s, u, v + dv + 1, lado)) continue
      if (por(s, 'lenha', 'troncos', { x: u + 0.5, y: v + dv + 1 }, lado, { encosta: true, bloco: { u, v: v + dv, w: 1, h: 2 }, chegada: [OPOSTO[lado]] }) !== null) break
    }
    return lareira
  }
  return null
}

/** O fogo no meio do salão: 1 casa livre em volta e de 2 a 4 bancos virados para ele, a 1 casa (regra 7). */
function porFogoCentral(a: Arrumando): Colocada | null {
  const s = a.s
  const uc = Math.floor((s.u1 + s.u2) / 2)
  const vc = Math.floor((a.vSalao + 2 + s.v2 - 2) / 2)
  const opcoes: { u: number; v: number; nota: number }[] = []
  // Perto do meio primeiro; o caminho entre duas portas (a faixa livre) pode tomar o meio.
  for (let u = s.u1 + 2; u <= s.u2 - 2; u += 1) for (let v = a.vSalao; v <= s.v2 - 2; v += 1) opcoes.push({ u, v, nota: -Math.abs(u - uc) - Math.abs(v - vc) + s.sorte() })
  opcoes.sort((p, q) => q.nota - p.nota)
  // Com os 4 bancos (5x5) e 1 casa em volta deles; no salão raso, só os bancos dos lados (5x3); no apertado (o caminho
  // entre duas portas corta o meio), só a volta livre do fogo e pelo menos 1 banco.
  const formas = [
    { anel: { u: -2, v: -2, w: 5, h: 5 }, raso: false, minimo: 2 },
    { anel: { u: -2, v: -1, w: 5, h: 3 }, raso: true, minimo: 2 },
    { anel: { u: -1, v: -1, w: 3, h: 3 }, raso: false, minimo: 1 },
  ]
  for (const { anel, raso, minimo } of formas)
  for (const { u, v } of opcoes) {
    if (!anelLivre(s, { u: u + anel.u, v: v + anel.v, w: anel.w, h: anel.h })) continue
    let fogo: Colocada | null = null
    const entrou = emGrupo(s, () => {
      fogo = por(s, 'fogo', 'fogueira', { x: u + 0.5, y: v + 0.5 }, 'norte')
      if (fogo === null) return false
      // Os bancos a 1,05 casa da beira do fogo (a volta livre é de 1 casa).
      const bancos: [Lado, BlocoLocal][] = [
        ['norte', { u: u - 1, v: v - 2, w: 3, h: 1 }],
        ['sul', { u: u - 1, v: v + 2, w: 3, h: 1 }],
        ['oeste', { u: u - 2, v: v - 1, w: 1, h: 3 }],
        ['leste', { u: u + 2, v: v - 1, w: 1, h: 3 }],
      ]
      let postos = 0
      for (const [lado, bloco] of bancos) {
        if ((raso && (lado === 'norte' || lado === 'sul')) || (postos >= Math.max(2, minimo) && s.sorte() < 0.3)) continue
        const beira = lado === 'norte' ? v - 1.05 : lado === 'sul' ? v + 2.05 : lado === 'oeste' ? u - 1.05 : u + 2.05
        // `assento` mede da beira da mesa; aqui a "beira" já é a do anel livre, e o banco encosta nela.
        if (assento(s, 'bancos', 'bancoCorrido', beira, lado, lado === 'norte' || lado === 'sul' ? u + 0.5 : v + 0.5, bloco, false) !== null) postos += 1
      }
      return postos >= minimo
    })
    if (entrou && fogo !== null) {
      reservar(s, { u: u - 1, v: v - 1, w: 3, h: 3 })
      return fogo
    }
  }
  return null
}

/**
 * Mesas compridas encostadas pela ponta na parede `ponta`, uma atrás da outra ao longo dela, a partir de `v0`, com
 * `passo` casas de uma à outra (4 = 1 casa de corredor, a fila de B).
 */
function filaDeCompridas(a: Arrumando, ponta: 'oeste' | 'leste', v0: number, passo: number, quantas: number, tipo: TipoMobilia): number {
  const s = a.s
  const comprimento = Math.ceil(pegadaLocal(s, tipo, 'norte').w - 1e-6)
  const u = ponta === 'oeste' ? s.u1 : s.u2 - comprimento + 1
  let postas = 0
  for (let v = v0; postas < quantas && v + 3 <= s.v2; v += passo) {
    const b = { u, v, w: comprimento, h: 3 }
    if (!anelLivre(s, b, [ponta])) {
      if (postas > 0) break
      continue
    }
    const antes = a.mesas.length
    if (emGrupo(s, () => montarMesa(a, 'compridaU', b, ponta, tipo))) postas += 1
    else {
      a.mesas.length = antes
      if (postas > 0) break
    }
  }
  return postas
}

/**
 * Os reservados de D: de 1 a `quantas` mesas compridas em série na parede `ponta` (banco, mesa, banco, banco, mesa...),
 * a ponta encostada; o corredor de 1 casa vale em volta da série inteira. Sem lugar para todas, uma a menos.
 */
function serieDeReservados(a: Arrumando, ponta: 'oeste' | 'leste', v0: number, quantas: number, tipo: TipoMobilia): number {
  const s = a.s
  const comprimento = Math.ceil(pegadaLocal(s, tipo, 'norte').w - 1e-6)
  const u = ponta === 'oeste' ? s.u1 : s.u2 - comprimento + 1
  for (let n = quantas; n >= 1; n -= 1)
    for (let v = v0; v + 3 * n <= s.v2; v += 1) {
      if (!anelLivre(s, { u, v, w: comprimento, h: 3 * n }, [ponta])) continue
      const antes = a.mesas.length
      const entrou = emGrupo(s, () => {
        for (let j = 0; j < n; j += 1) if (!montarMesa(a, 'compridaU', { u, v: v + 3 * j, w: comprimento, h: 3 }, ponta, tipo)) return false
        return true
      })
      if (entrou) return n
      a.mesas.length = antes
    }
  return 0
}

/** Uma peça de parede (a tocha, a rede de pesca): de costas numa parede lisa, fora das casas reservadas. */
function porNaParede(a: Arrumando, peca: string, tipo: TipoMobilia): boolean {
  const s = a.s
  const casas: { u: number; v: number; lado: Lado; nota: number }[] = []
  for (let u = s.u1; u <= s.u2; u += 1) {
    casas.push({ u, v: s.v1, lado: 'norte', nota: s.sorte() })
    casas.push({ u, v: s.v2, lado: 'sul', nota: s.sorte() })
  }
  for (let v = s.v1; v <= s.v2; v += 1) {
    casas.push({ u: s.u1, v, lado: 'oeste', nota: s.sorte() })
    casas.push({ u: s.u2, v, lado: 'leste', nota: s.sorte() })
  }
  casas.sort((p, q) => q.nota - p.nota)
  for (const c of casas) {
    if (!deDentro(s, c.u, c.v) || !temEncosto(s, c.u, c.v, c.lado)) continue
    // Fora do canto: a peça de parede no canto fica de lado colada na outra parede.
    if (LADOS.some((l) => l !== c.lado && l !== OPOSTO[c.lado] && temEncosto(s, c.u, c.v, l))) continue
    const { w, h } = pegadaLocal(s, tipo, c.lado)
    if (w > 1 + 1e-6 || h > 1 + 1e-6) {
      // A peça maior que a casa (o timão, a rede): o bloco cobre as casas da pegada, todas com parede atrás.
      const bu = c.lado === 'leste' ? c.u - Math.ceil(w - 1e-6) + 1 : c.u
      const bv = c.lado === 'sul' ? c.v - Math.ceil(h - 1e-6) + 1 : c.v
      const bloco = { u: bu, v: bv, w: Math.ceil(w - 1e-6), h: Math.ceil(h - 1e-6) }
      const centro = { x: c.lado === 'oeste' ? bu + w / 2 : c.lado === 'leste' ? bu + bloco.w - w / 2 : bu + bloco.w / 2, y: c.lado === 'norte' ? bv + h / 2 : c.lado === 'sul' ? bv + bloco.h - h / 2 : bv + bloco.h / 2 }
      if (por(s, peca, tipo, centro, c.lado, { encosta: true, bloco, chegada: [OPOSTO[c.lado]] }) !== null) return true
      continue
    }
    const centro = { x: c.lado === 'oeste' ? c.u + w / 2 : c.lado === 'leste' ? c.u + 1 - w / 2 : c.u + 0.5, y: c.lado === 'norte' ? c.v + h / 2 : c.lado === 'sul' ? c.v + 1 - h / 2 : c.v + 0.5 }
    if (por(s, peca, tipo, centro, c.lado, { encosta: true, bloco: { u: c.u, v: c.v, w: 1, h: 1 }, chegada: [OPOSTO[c.lado]] }) !== null) return true
  }
  return false
}

/** A nota de perto de uma parede lateral (a comprida de A e de C fica a 1 casa dela). */
const pertoDaLateral = (a: Arrumando, b: BlocoLocal): number => (b.u === a.s.u1 + 1 || b.u + b.w === a.s.u2 ? 4 : 0)
/** A nota de canto (as redondas de C). */
const noCanto = (a: Arrumando, b: BlocoLocal): number => (pertoDaLateral(a, b) > 0 && (b.v === a.vSalao || b.v + b.h === a.s.v2) ? 5 : 0)

function arrumarSalao(a: Arrumando, arrumacao: ArrumacaoDoSalao, extras: readonly TipoMobilia[]): Colocada | null {
  const s = a.s
  const meio = (s.u1 + s.u2 + 1) / 2
  const lateral: 'oeste' | 'leste' = s.sorte() < 0.5 ? 'oeste' : 'leste'
  const outra: 'oeste' | 'leste' = lateral === 'oeste' ? 'leste' : 'oeste'
  if (arrumacao === 'fileiras') {
    // B: o quadro daqui tem o balcão numa parede lateral do salão; a fila sai da parede oposta à porta (a `ponta`).
    const ponta: 'oeste' | 'leste' = a.portaLocal === 'oeste' ? 'leste' : a.portaLocal === 'leste' ? 'oeste' : lateral
    const longe = (x: number): number => -Math.abs(x - (ponta === 'oeste' ? s.u2 - 4 : s.u1 + 4))
    const balcao = porBalcao(a, longe)
    if (balcao === null) return null
    const tipo: TipoMobilia = a.padrao === 'pobre' ? 'mesa' : 'mesaDeBanquete'
    // Sem nenhuma comprida na fila, não é esta arrumação.
    if (filaDeCompridas(a, ponta, s.v1 + 1, 4, 3, tipo) === 0) return null
    porGrupos(a, ['redonda', 'quadrada', 'redonda'])
    return balcao
  }
  const balcao = porBalcao(a, (x) => -Math.abs(x - meio) * 0.8)
  if (balcao === null) return null
  if (arrumacao === 'fogoCentral') {
    // Sem lugar para o fogo, não é esta arrumação (o fogo é a cara dela, e a principal da T2).
    if (porFogoCentral(a) === null) return null
    porGrupos(a, ['compridaV', 'redonda', 'compridaV', 'quadrada'], (g, b) => (g === 'compridaV' ? pertoDaLateral(a, b) : noCanto(a, b)))
    return balcao
  }
  const lareira = porLareira(a, lateral)
  if (arrumacao === 'reservados') {
    if (serieDeReservados(a, outra, a.vSalao, 3, 'mesa') === 0) return null
    porGrupos(a, ['redonda', 'quadrada'])
    return balcao
  }
  // A: a primeira mesa perto da lareira; as compridas perto das laterais.
  const doFogo = lareira === null ? null : { u: lateral === 'oeste' ? s.u1 + 3 : s.u2 - 3 }
  porGrupos(a, a.tipos.grupos, (g, b) => (g === 'compridaV' ? pertoDaLateral(a, b) : 0) + (doFogo !== null && a.mesas.length === 0 ? -Math.abs(b.u + b.w / 2 - doFogo.u) : 0))
  for (const tipo of extras) porNaParede(a, 'enfeites', tipo)
  return balcao
}

/** O que vai em cima de cada mesa: pratos, vela ou centro de mesa, diferente de uma para outra (casas, sem giro). */
const POSTAS: Readonly<Record<string, readonly (readonly (readonly [TipoMobilia, number, number])[])[]>> = {
  mesa: [[['centroDeMesa', 0, 0]], [['pratos', -0.48, 0], ['velaNoPires', 0.5, 0.02]], [['pratos', -0.5, 0.02], ['pratos', 0.45, -0.02]], [['velaNoPires', -0.1, 0]]],
  mesaRedonda: [[['velaNoPires', 0.12, -0.08]], [['pratos', -0.25, 0], ['velaNoPires', 0.28, 0.05]], [['pratos', 0.05, 0.1]]],
  mesaQuadrada: [[['pratos', 0, 0]], [['velaNoPires', 0.05, -0.05]]],
  mesaDeCaixote: [[['velaNoPires', 0, 0]], [['pratos', 0.02, 0]]],
}

function mesasPostas(s: Salao, pecas: readonly PecaPosta[]): PecaPosta[] {
  const out: PecaPosta[] = []
  const lado = s.g.lado
  let anterior = -1
  for (const m of pecas) {
    const jeitos = POSTAS[m.tipo]
    if (jeitos === undefined) continue
    // Nunca o mesmo jeito em duas mesas seguidas.
    let k = Math.floor(s.sorte() * jeitos.length)
    if (k === anterior && jeitos.length > 1) k = (k + 1) % jeitos.length
    anterior = k
    const a = (m.giro * Math.PI) / 180
    for (const [tipo, dx, dy] of jeitos[k]) {
      const t = tamanhoPadrao(tipo, 'frente', lado)
      out.push({ peca: `${m.peca}:posta`, tipo, x: m.x + (dx * Math.cos(a) - dy * Math.sin(a)) * lado, y: m.y + (dx * Math.sin(a) + dy * Math.cos(a)) * lado, giro: m.giro, largura: t.width, altura: t.height })
    }
  }
  return out
}

/** As peças no mundo: a encostada até a face, a cadeira com o giro solto; tudo conferido (`conferirNoMundo`). */
function noMundo(s: Salao, enfeites: boolean): { pecas: PecaPosta[]; recusadas: PecaPosta[] } {
  const cols = s.e.colocadas
  const ajustes: AjusteNaParede[] = cols.map((c) => (c.costas !== undefined ? { ...puxaoAteAFace(s.g, c), graus: 0 } : { dx: 0, dy: 0, graus: s.giros.get(c) ?? 0 }))
  const pecas = empurrarAFila(cols, ajustes, cols.map(() => false)).map((a, k) => pecaNoMundo(s.g, cols[k], a))
  const firmes = conferirNoMundo(s.g, pecas, cols.map((c) => c.chao))
  if (!enfeites) return firmes
  const postas = mesasPostas(s, firmes.pecas)
  const emCima = conferirNoMundo(s.g, postas, postas.map(() => false))
  return { pecas: [...firmes.pecas, ...emCima.pecas], recusadas: firmes.recusadas }
}

/** O quadro do salão com o fundo no lado `fundo` da grade. */
function salaoDoFundo(grade: GradeDaSala, fundo: Lado, reservada: Uint8Array, sorte: () => number, teto: number): Salao {
  const k = LADOS.indexOf(fundo)
  let [u1, u2, v1, v2] = [Number.POSITIVE_INFINITY, -1, Number.POSITIVE_INFINITY, -1]
  for (let i = 0; i < grade.dentro.length; i += 1) {
    if (grade.dentro[i] !== 1) continue
    const c = i % grade.colunas
    const l = Math.floor(i / grade.colunas)
    const [u, v] = k === 1 ? [l, grade.colunas - 1 - c] : k === 2 ? [grade.colunas - 1 - c, grade.linhas - 1 - l] : k === 3 ? [grade.linhas - 1 - l, c] : [c, l]
    u1 = Math.min(u1, u)
    u2 = Math.max(u2, u)
    v1 = Math.min(v1, v)
    v2 = Math.max(v2, v)
  }
  const face = Math.max(0, ...(grade.paredes ?? []).filter((w) => !w.porta).map((w) => w.meia / grade.lado))
  return { g: grade, e: novoEstado(grade, reservada), sorte, k, u1, u2, v1, v2, face, teto, giros: new Map() }
}

export interface OpcoesDaArrumacao {
  readonly epoca: Epoca
  readonly padrao: PadraoDaZona
  readonly teto: number
  readonly enfeites: boolean
}

/**
 * A taverna medieval no salão retangular, por uma das arrumações da variante (`VarianteDoInterior.arrumacao`), a da
 * sorte primeiro e as outras depois. `null` = não vale aqui (sem arrumação, outra época, a zona da Casa inteira, a sala
 * pequena ou em L, sem lugar para o balcão): o `arranjar` faz como sempre.
 */
export function arrumarTaverna(grade: GradeDaSala, variante: VarianteDoInterior, o: OpcoesDaArrumacao, reservada: Uint8Array, sorte: () => number): Arranjo | null {
  const lista = variante.arrumacao ?? []
  if (lista.length === 0 || o.epoca !== 'medieval' || grade.divisa !== undefined) return null
  const t = tamanhoDaSala(grade)
  if (Math.min(t.largura, t.altura) < LADO_MENOR_DO_SALAO || Math.max(t.largura, t.altura) < LADO_MAIOR_DO_SALAO || t.casas < SALA_NA_CAIXA * t.largura * t.altura) return null
  const porta = portaPrincipal(grade)
  const daPorta = porta === undefined ? 'sul' : (ladoDaPorta(grade, porta.ancora) ?? 'sul')
  // Os enfeites da variante (a rede e a âncora da taverna de porto): na parede, depois de tudo.
  const extras = o.enfeites ? variante.pecas.filter((p) => p.papel === 'enfeite' && p.onde.em === 'parede').flatMap((p) => p.candidatos.filter((c) => c.epoca !== 'moderno').map((c) => c.tipo)) : []
  const inicio = Math.floor(sorte() * lista.length)
  for (let j = 0; j < lista.length; j += 1) {
    const arrumacao = lista[(inicio + j) % lista.length]
    // B põe o balcão numa parede lateral à da porta; as outras, na parede oposta a ela.
    const fundo = arrumacao === 'fileiras' ? LADOS[(LADOS.indexOf(daPorta) + (sorte() < 0.5 ? 1 : 3)) % 4] : OPOSTO[daPorta]
    const s = salaoDoFundo(grade, fundo, reservada, sorte, o.teto)
    const a: Arrumando = { s, padrao: o.padrao, tipos: TIPOS[o.padrao], mesas: [], vSalao: s.v1 + 1, portaLocal: LADOS[(LADOS.indexOf(daPorta) - s.k + 4) % 4] }
    const balcao = arrumarSalao(a, arrumacao, extras.filter(() => s.sorte() < 0.6).slice(0, 3))
    if (balcao === null) continue
    if (o.enfeites) for (let k = 0; k < 2; k += 1) porNaParede(a, 'tochas', 'tochaDeParede')
    const final = noMundo(s, o.enfeites)
    const faltou: FaltaDoArranjo[] = final.recusadas.filter((p) => p.peca === variante.principal).map((p) => ({ peca: p.peca, motivo: 'nao-coube', tipo: p.tipo }))
    return { pecas: final.pecas, faltou, variante: variante.id, arrumacao }
  }
  return null
}
