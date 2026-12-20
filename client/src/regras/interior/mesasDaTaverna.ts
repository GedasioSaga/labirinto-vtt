import type { TipoMobilia } from '../../types/map'
import type { PadraoDaZona } from '../../types/mapa/epoca'
import { LADOS, OPOSTO, type Lado } from './gradeDaSala'
import { anelLivre, assento, casa, emGrupo, entre, pegadaLocal, por, type BlocoLocal, type Salao } from './salao'

/*
 * AS MESAS DA TAVERNA (2ª volta, 20/12/2026; veio de `arrumacaoTaverna.ts`). A 1ª volta punha poucos grupos soltos e o
 * meio do salão grande ficava vazio (a imagem `taverna-arrumacao-depois.png`). Agora o salão ENCHE até a régua das
 * referências (`docs/design/referencias-casas/taverna.md` §6: o maior vazio é de 3 a 4 casas no R6 e no R12):
 *   - os grupos vão juntos, a 1 casa de corredor um do outro (regra 4), como as redondas do R6 em xadrez irregular;
 *   - o tamanho muda por semente: a quadrada de 2 a 4 cadeiras, a comprida com banco (6 lugares) ou cadeiras, a de
 *     banquete; só 1 ou 2 redondas por salão; e 1 mesa de canto (de 2 lugares, encostada nas duas paredes, R12);
 *   - quando o grupo da vez não cabe, os menores tentam antes de parar (sem buraco onde ainda cabe uma mesa).
 */

/** `duplaU`/`duplaV`: a mesa de dois (a solta com 1 cadeira de cada lado), o grupo menor, para o buraco entre os outros. */
export type Grupo = 'quadrada' | 'redonda' | 'compridaU' | 'compridaV' | 'duplaU' | 'duplaV'

export interface TiposDoPadrao {
  readonly cadeira: TipoMobilia
  readonly solta: TipoMobilia
  readonly comprida: TipoMobilia
  readonly grupos: readonly Grupo[]
}

export const TIPOS: Readonly<Record<PadraoDaZona, TiposDoPadrao>> = {
  rico: { cadeira: 'cadeiraDeEspaldarAlto', solta: 'mesaQuadrada', comprida: 'mesaDeBanquete', grupos: ['redonda', 'compridaV', 'quadrada', 'compridaU', 'quadrada'] },
  medio: { cadeira: 'cadeira', solta: 'mesaQuadrada', comprida: 'mesa', grupos: ['quadrada', 'compridaV', 'redonda', 'compridaU', 'quadrada', 'compridaU'] },
  pobre: { cadeira: 'cadeiraRemendada', solta: 'mesaDeCaixote', comprida: 'mesa', grupos: ['quadrada', 'compridaV', 'quadrada', 'compridaU'] },
}

/** Os grupos que tentam, do maior ao menor, quando o da vez não cabe. */
const RESERVA: readonly Grupo[] = ['compridaU', 'compridaV', 'quadrada', 'duplaU', 'duplaV']
/** Grupos tentados por vez (as melhores posições pela nota). */
const POSICOES_POR_GRUPO = 80
/** Quanto a sorte mexe na nota da posição de um grupo, em casas. */
const RUIDO = 2
/** A nota do grupo a 1 casa de corredor de outro (o xadrez do R6, sem buraco entre os grupos). */
const JUNTO_DE_OUTRO = 3
/** A nota do grupo a 1 casa da parede, por parede (enche de fora para dentro). */
const JUNTO_DA_PAREDE = 2
/** A nota do grupo com o corredor em cima de uma faixa reservada. */
const JUNTO_DA_FAIXA = 2
/** Mesas iguais a menos disto (casas), num eixo, estão alinhadas. */
const ALINHADAS = 0.3
/**
 * O quanto o grupo solto anda dentro do bloco dele, em casas, para não alinhar com outro igual (o xadrez irregular do
 * R6). A cadeira mais longe fica a 1,2 casa do meio da mesa quadrada: no bloco de 3 sobram 0,3; com 0,28 a cadeira
 * não sai do bloco (a boca do fogo ao lado fica livre).
 */
const DESVIO_DO_GRUPO = 0.28
/** Abaixo destas casas o salão é pequeno: a mesa solta não sai com 2 cadeiras só. */
const CASAS_DO_SALAO_PEQUENO = 130
/** A redonda do salão (lote 1, 20/12/2026). */
const REDONDA: TipoMobilia = 'mesaRedondaDeSeis'
/** O reservado do lote 2 (2x2: banco, mesa, banco e a divisória; `taverna.md` §2, L2-3) e o banco da série de reserva (L2-4). */
const RESERVADO: TipoMobilia = 'reservadoMedieval'
const BANCO_DO_RESERVADO: TipoMobilia = 'bancoDeEncostoAltoV2'
/** As casas livres na frente do reservado, dentro do bloco dele (a entrada). */
const CASAS_DA_ENTRADA = 1
/** A ponta da mesa comprida fica a isto da face da parede (regra 9: de 0 a 0,5). */
const PONTA_DA_COMPRIDA = 0.06
/** Quantas cadeiras a mesa solta leva, pela sorte: 2 (30%), 3 (25%), 4 (o resto). */
const CHANCE_DE_DUAS = 0.3
const CHANCE_DE_TRES = 0.55

export interface Mesa {
  readonly tipo: TipoMobilia
  readonly x: number
  readonly y: number
  readonly comprida: boolean
}

export interface Arrumando {
  readonly s: Salao
  readonly padrao: PadraoDaZona
  readonly tipos: TiposDoPadrao
  readonly mesas: Mesa[]
  /** Os blocos dos grupos postos (e do fogo central): o "junto de outro" mede deles. */
  readonly blocos: BlocoLocal[]
  /** O lado local da porta principal (B tira a fila da parede oposta a ela). */
  readonly portaLocal: Lado
  /** Onde começa o salão das mesas (a linha depois do balcão e do corredor da frente dele). */
  vSalao: number
  /** Quantas redondas já entraram, e o máximo do salão (1 ou 2, pela sorte). */
  redondas: number
  readonly maxRedondas: number
}

/** A nota extra de uma posição de grupo, pela arrumação (perto da lareira, das laterais, dos cantos). */
export type NotaDoGrupo = (g: Grupo, b: BlocoLocal) => number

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
export function tamanhoDoGrupo(a: Arrumando, grupo: Grupo, comprida: TipoMobilia = a.tipos.comprida): { w: number; h: number; mesa: TipoMobilia; comprimento: number } {
  // A redonda é a de seis do lote 1 (2x2, os 6 lugares desenhados, sem cadeira em volta); o pobre não tem redonda.
  if (grupo === 'redonda') return a.padrao === 'pobre' ? { w: 4, h: 4, mesa: a.tipos.solta, comprimento: 1 } : { w: 2, h: 2, mesa: REDONDA, comprimento: 2 }
  if (grupo === 'quadrada') return { w: 3, h: 3, mesa: a.tipos.solta, comprimento: 1 }
  // A mesa de dois é a outra mesa de 1 casa (o caixote no médio e no rico, a quadrada no pobre, como o R12 mistura):
  // ela não forma grade com as soltas e enche o vão entre os grupos, o maior vazio da régua.
  const deDois: TipoMobilia = a.tipos.solta === 'mesaQuadrada' ? 'mesaDeCaixote' : 'mesaQuadrada'
  if (grupo === 'duplaU') return { w: 3, h: 1, mesa: deDois, comprimento: 1 }
  if (grupo === 'duplaV') return { w: 1, h: 3, mesa: deDois, comprimento: 1 }
  const comprimento = Math.ceil(pegadaLocal(a.s, comprida, 'norte').w - 1e-6)
  return grupo === 'compridaU' ? { w: comprimento, h: 3, mesa: comprida, comprimento } : { w: 3, h: comprimento, mesa: comprida, comprimento }
}

interface PontoDoDesvio {
  readonly x: number
  readonly y: number
}

const SEM_DESVIO: PontoDoDesvio = { x: 0, y: 0 }

/** Os desvios do grupo na ordem da sorte: a comprida só anda de través (no comprimento o bloco não sobra). */
function desviosDoGrupo(s: Salao, grupo: Grupo): PontoDoDesvio[] {
  const d = DESVIO_DO_GRUPO
  // A mesa de dois só anda no comprido dela (de través o bloco é a própria mesa); a redonda de seis é o bloco inteiro.
  const emX = grupo === 'compridaU' || grupo === 'duplaV' || grupo === 'redonda' ? [0] : [0, -d, d]
  const emY = grupo === 'compridaV' || grupo === 'duplaU' || grupo === 'redonda' ? [0] : [0, -d, d]
  return emX.flatMap((x) => emY.map((y) => ({ x, y, nota: s.sorte() }))).sort((p, q) => q.nota - p.nota)
}

/**
 * Os lados com cadeira da mesa solta: 2 (frente a frente ou de quina), 3 ou os 4, pela sorte. No salão pequeno, 3 ou 4:
 * o 12x9 só tem lugar para 2 ou 3 grupos, e com mesa de dois ficava abaixo de 1 lugar por 10 casas (a régua).
 */
function ladosDaSolta(s: Salao): readonly Lado[] {
  const pequeno = (s.u2 - s.u1 + 1) * (s.v2 - s.v1 + 1) < CASAS_DO_SALAO_PEQUENO
  const r = pequeno ? CHANCE_DE_DUAS + s.sorte() * (1 - CHANCE_DE_DUAS) : s.sorte()
  const comeco = Math.floor(s.sorte() * 4)
  const girados = LADOS.map((_, k) => LADOS[(comeco + k) % 4])
  if (r < CHANCE_DE_DUAS) return s.sorte() < 0.6 ? [girados[0], girados[2]] : [girados[0], girados[1]]
  if (r < CHANCE_DE_TRES) return girados.slice(0, 3)
  return LADOS
}

/**
 * A mesa do grupo no bloco `b`, e as cadeiras (ou os bancos da comprida) em volta, viradas para ela. A ponta da
 * comprida pode encostar na parede de `ponta` (a fila e o reservado): o lado da parede fica sem assento. Devolve se
 * entrou com pelo menos 2 lugares.
 */
export function montarMesa(a: Arrumando, grupo: Grupo, b: BlocoLocal, ponta?: Lado, tipoComprido?: TipoMobilia, desvio: PontoDoDesvio = SEM_DESVIO, banco: TipoMobilia = 'bancoCorrido'): boolean {
  const s = a.s
  const t = tamanhoDoGrupo(a, grupo, tipoComprido)
  // A mesa com os lugares desenhados (a redonda de seis) não pede cadeira: ela é o grupo inteiro.
  if (t.mesa === REDONDA) {
    const centro = { x: b.u + b.w / 2, y: b.v + b.h / 2 }
    if (por(s, 'mesas', t.mesa, centro, 'norte', { bloco: b }) === null) return false
    a.mesas.push({ tipo: t.mesa, x: centro.x, y: centro.y, comprida: false })
    return true
  }
  const meio = 0.5
  const cx = b.u + b.w / 2
  const cy = b.v + b.h / 2
  const emU = grupo === 'compridaU'
  const comprida = grupo === 'compridaU' || grupo === 'compridaV'
  // A ponta encostada anda até a face da parede (regra 9: a ponta a 0-0,5 casa dela).
  const anda = ponta === undefined ? 0 : t.comprimento / 2 - (emU ? b.w : b.h) / 2 + s.face + PONTA_DA_COMPRIDA
  const centro = {
    x: cx + desvio.x + (ponta === 'oeste' ? -((b.w - t.comprimento) / 2) + anda : ponta === 'leste' ? (b.w - t.comprimento) / 2 - anda : 0),
    y: cy + desvio.y + (ponta === 'norte' ? anda : ponta === 'sul' ? -anda : 0),
  }
  // A mesa solta fica no meio do bloco dela (3x3, ou 3x1 e 1x3 a de dois).
  const lm = 1
  const blocoDaMesa: BlocoLocal = comprida ? (emU ? { u: b.u, v: b.v + 1, w: b.w, h: 1 } : { u: b.u + 1, v: b.v, w: 1, h: b.h }) : { u: b.u + Math.floor((b.w - lm) / 2), v: b.v + Math.floor((b.h - lm) / 2), w: lm, h: lm }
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
      // O reservado (o banco de espaldar alto v2 do lote 2) é sempre de banco.
      if (a.padrao !== 'rico' || banco !== 'bancoCorrido' || s.sorte() < 0.4) {
        // O banco mais curto que a mesa encostada pela ponta vai até a parede, como a mesa (no reservado, ninguém deixa
        // meia casa entre o banco e a parede).
        const sobra = (t.comprimento - pegadaLocal(s, banco, 'norte').w) / 2
        const puxa = ponta === undefined ? 0 : ponta === 'oeste' || ponta === 'norte' ? -sobra : sobra
        if (assento(s, 'mesas:banco', banco, beira, lado, (emU ? centro.x : centro.y) + puxa, fila, false) !== null) lugares += 2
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
  // A solta: de 2 a 4 cadeiras (a mesa de dois, a de três, a de quatro); a de dois, uma de cada ponta do bloco.
  const lados: readonly Lado[] = grupo === 'duplaU' ? ['oeste', 'leste'] : grupo === 'duplaV' ? ['norte', 'sul'] : ladosDaSolta(s)
  for (const lado of lados) {
    const beira = lado === 'norte' ? centro.y - meio : lado === 'sul' ? centro.y + meio : lado === 'oeste' ? centro.x - meio : centro.x + meio
    const largo = lm
    const du = b.u + Math.floor((b.w - largo) / 2)
    const dv = b.v + Math.floor((b.h - largo) / 2)
    const bloco: BlocoLocal =
      lado === 'norte' ? { u: du, v: b.v, w: largo, h: 1 } : lado === 'sul' ? { u: du, v: b.v + b.h - 1, w: largo, h: 1 } : lado === 'oeste' ? { u: b.u, v: dv, w: 1, h: largo } : { u: b.u + b.w - 1, v: dv, w: 1, h: largo }
    const ao = (lado === 'norte' || lado === 'sul' ? centro.x : centro.y) + entre(s, -0.08, 0.08)
    const tipo = a.padrao === 'pobre' && s.sorte() < 0.35 ? 'banqueta' : a.tipos.cadeira
    if (assento(s, 'mesas:cadeira', tipo, beira, lado, ao, bloco, true) !== null) lugares += 1
  }
  return lugares >= 2
}

/** Quantas casas livres entre dois blocos (a maior das duas folgas, x e y; 0 = encostados). */
function folgaEntre(p: BlocoLocal, q: BlocoLocal): number {
  const dx = Math.max(0, q.u - (p.u + p.w), p.u - (q.u + q.w))
  const dy = Math.max(0, q.v - (p.v + p.h), p.v - (q.v + q.h))
  return Math.max(dx, dy)
}

/** A nota de juntar: o grupo a 1 casa de corredor de outro, e o grupo a 1 casa da parede. */
function notaDeJuntar(a: Arrumando, b: BlocoLocal): number {
  const s = a.s
  const junto = a.blocos.some((o) => folgaEntre(o, b) === 1) ? JUNTO_DE_OUTRO : 0
  // Cada parede a 1 casa conta (o canto vale mais): o salão enche de fora para dentro, sem sobra no meio.
  const paredes = [b.u === s.u1 + 1, b.u + b.w === s.u2, b.v === s.v1 + 1, b.v + b.h === s.v2].filter(Boolean).length
  // O corredor do grupo em cima de uma faixa reservada (a da porta, a da boca do fogo): a faixa fica da largura dela.
  let naFaixa = false
  for (let u = b.u - 1; u <= b.u + b.w && !naFaixa; u += 1)
    for (const v of [b.v - 1, b.v + b.h]) if (reservadaLocal(s, u, v)) naFaixa = true
  for (let v = b.v; v < b.v + b.h && !naFaixa; v += 1) for (const u of [b.u - 1, b.u + b.w]) if (reservadaLocal(s, u, v)) naFaixa = true
  return junto + JUNTO_DA_PAREDE * paredes + (naFaixa ? JUNTO_DA_FAIXA : 0)
}

/** A casa local está reservada (faixa da porta, corredor do balcão, boca do fogo). */
function reservadaLocal(s: Salao, u: number, v: number): boolean {
  const i = casa(s, u, v)
  return i >= 0 && s.e.reservada[i] === 1
}

/** Os lados do bloco com alguma casa reservada logo do lado de fora (o anel em cima de uma faixa). */
function ladosComFaixa(s: Salao, b: BlocoLocal): Record<Lado, boolean> {
  const linha = (v: number): boolean => Array.from({ length: b.w }, (_, j) => reservadaLocal(s, b.u + j, v)).some(Boolean)
  const coluna = (u: number): boolean => Array.from({ length: b.h }, (_, j) => reservadaLocal(s, u, b.v + j)).some(Boolean)
  return { norte: linha(b.v - 1), sul: linha(b.v + b.h), oeste: coluna(b.u - 1), leste: coluna(b.u + b.w) }
}

/** Nenhuma casa do bloco está reservada: a mesa e as cadeiras não entram em faixa livre (o corredor pode). */
function blocoForaDaFaixa(s: Salao, b: BlocoLocal): boolean {
  for (let u = b.u; u < b.u + b.w; u += 1) for (let v = b.v; v < b.v + b.h; v += 1) if (reservadaLocal(s, u, v)) return false
  return true
}

/** Um grupo do tipo pedido na melhor posição livre (a nota, o juntar e a sorte), com 1 casa de corredor em volta. */
function porUmGrupo(a: Arrumando, grupo: Grupo, nota: NotaDoGrupo): boolean {
  const s = a.s
  const t = tamanhoDoGrupo(a, grupo)
  const posicoes: { b: BlocoLocal; nota: number }[] = []
  for (let u = s.u1 + 1; u + t.w <= s.u2; u += 1)
    for (let v = s.v1 + 1; v + t.h <= s.v2; v += 1) {
      const b = { u, v, w: t.w, h: t.h }
      posicoes.push({ b, nota: nota(grupo, b) + notaDeJuntar(a, b) + RUIDO * s.sorte() })
    }
  posicoes.sort((p, q) => q.nota - p.nota)
  let tentadas = 0
  for (const { b } of posicoes) {
    // Só conta a posição com o corredor livre (as outras saem de graça); senão o salão grande ficava com buracos.
    if (tentadas >= POSICOES_POR_GRUPO) break
    if (!blocoForaDaFaixa(s, b) || !anelLivre(s, b)) continue
    tentadas += 1
    // O primeiro desvio (dentro da folga do bloco) que não alinha com outra mesa igual.
    // A cadeira girada passa um pouco do bloco quando o grupo anda: nunca na direção de uma faixa reservada (a boca do
    // fogo, a faixa da porta), só na do corredor comum.
    const faixa = ladosComFaixa(s, b)
    const desvio = desviosDoGrupo(s, grupo).filter((d) => !(d.x < 0 && faixa.oeste) && !(d.x > 0 && faixa.leste) && !(d.y < 0 && faixa.norte) && !(d.y > 0 && faixa.sul)).find((d) => semGrade(a.mesas, { tipo: t.mesa, x: b.u + b.w / 2 + d.x, y: b.v + b.h / 2 + d.y, comprida: grupo === 'compridaU' || grupo === 'compridaV' }))
    if (desvio === undefined) continue
    const antes = a.mesas.length
    if (emGrupo(s, () => montarMesa(a, grupo, b, undefined, undefined, desvio))) {
      a.blocos.push(b)
      if (grupo === 'redonda') a.redondas += 1
      return true
    }
    a.mesas.length = antes
  }
  return false
}

/** A ordem dos grupos do salão: a do padrão, girada pela sorte (cada semente começa num tamanho). */
function sequenciaDeGrupos(a: Arrumando): readonly Grupo[] {
  const lista = a.tipos.grupos
  const comeco = Math.floor(a.s.sorte() * lista.length)
  return lista.map((_, k) => lista[(comeco + k) % lista.length])
}

/**
 * Enche o salão de grupos de mesa: o da vez na melhor posição e, sem lugar para ele, os menores (`RESERVA`); para quando
 * nenhum cabe ou no teto de peças. As redondas param no máximo do salão. Devolve quantos grupos entraram.
 */
export function encherDeMesas(a: Arrumando, nota: NotaDoGrupo = () => 0): number {
  const sequencia = sequenciaDeGrupos(a)
  let postos = 0
  for (let k = 0; ; k += 1) {
    const daVez = sequencia[k % sequencia.length]
    let entrou = false
    for (const grupo of [daVez, ...RESERVA.filter((g) => g !== daVez)]) {
      // Sem a redonda no pobre (a mesa de caixote vai no lugar dela) e sem passar do máximo de redondas.
      if (grupo === 'redonda' && (a.padrao === 'pobre' || a.redondas >= a.maxRedondas)) continue
      if (porUmGrupo(a, grupo, nota)) {
        entrou = true
        break
      }
    }
    if (!entrou) return postos
    postos += 1
  }
}

/**
 * A mesa de canto (R12: a mesa encostada nas duas paredes, sem cadeira do lado delas): a solta no canto, puxada até as
 * duas faces, com as 2 cadeiras dos lados abertos. Tenta os 4 cantos, na ordem da sorte. Devolve se entrou.
 */
export function porCanto(a: Arrumando): boolean {
  const s = a.s
  const cantos: { u: number; v: number; x: Lado; y: Lado }[] = [
    { u: s.u1, v: s.v2, x: 'oeste', y: 'sul' },
    { u: s.u2, v: s.v2, x: 'leste', y: 'sul' },
    { u: s.u1, v: s.v1, x: 'oeste', y: 'norte' },
    { u: s.u2, v: s.v1, x: 'leste', y: 'norte' },
  ]
  const ordem = cantos.map((c) => ({ c, nota: s.sorte() })).sort((p, q) => q.nota - p.nota)
  for (const { c } of ordem) {
    const du = c.x === 'oeste' ? 1 : -1
    const dv = c.y === 'norte' ? 1 : -1
    const bloco = { u: Math.min(c.u, c.u + du), v: Math.min(c.v, c.v + dv), w: 2, h: 2 }
    if (!anelLivre(s, bloco, [c.x, c.y])) continue
    // A mesa de 1x1 com as duas beiras a `recuo` das faces (a parede come `face` da primeira casa).
    const meia = 0.5
    const recuo = s.face + PONTA_DA_COMPRIDA
    const centro = { x: c.u + 0.5 + du * recuo, y: c.v + 0.5 + dv * recuo }
    if (!semGrade(a.mesas, { tipo: a.tipos.solta, ...centro, comprida: false })) continue
    const antes = a.mesas.length
    const entrou = emGrupo(s, () => {
      if (por(s, 'mesas', a.tipos.solta, centro, 'norte', { bloco: { u: c.u, v: c.v, w: 1, h: 1 } }) === null) return false
      a.mesas.push({ tipo: a.tipos.solta, x: centro.x, y: centro.y, comprida: false })
      // As cadeiras dos lados abertos: o de dentro em x e o de dentro em y.
      const ladoX: Lado = c.x === 'oeste' ? 'leste' : 'oeste'
      const ladoY: Lado = c.y === 'norte' ? 'sul' : 'norte'
      const beiraX = centro.x + du * meia
      const beiraY = centro.y + dv * meia
      const cadeiraX = assento(s, 'mesas:cadeira', a.tipos.cadeira, beiraX, ladoX, centro.y + entre(s, -0.08, 0.08), { u: c.u + du, v: c.v, w: 1, h: 1 }, true)
      const cadeiraY = assento(s, 'mesas:cadeira', a.tipos.cadeira, beiraY, ladoY, centro.x + entre(s, -0.08, 0.08), { u: c.u, v: c.v + dv, w: 1, h: 1 }, true)
      return cadeiraX !== null && cadeiraY !== null
    })
    if (entrou) {
      a.blocos.push(bloco)
      return true
    }
    a.mesas.length = antes
  }
  return false
}

/**
 * Mesas compridas encostadas pela ponta na parede `ponta`, uma atrás da outra ao longo dela, a partir de `v0`, com
 * `passo` casas de uma à outra (4 = 1 casa de corredor, a fila de B).
 */
export function filaDeCompridas(a: Arrumando, ponta: 'oeste' | 'leste', v0: number, passo: number, quantas: number, tipo: TipoMobilia): number {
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
    if (emGrupo(s, () => montarMesa(a, 'compridaU', b, ponta, tipo))) {
      postas += 1
      a.blocos.push(b)
    } else {
      a.mesas.length = antes
      if (postas > 0) break
    }
  }
  return postas
}

/**
 * Os reservados de D (3ª volta, 20/12/2026, o lote 2; `taverna.md` §2, L2-3 e L2-4): primeiro o reservado medieval do
 * estúdio (`reservadosMedievais`); sem lugar para nenhum, a série banco-mesa-banco de antes, agora com o banco de
 * espaldar alto v2 (o estúdio: "troca o banco-de-encosto-alto do lote 1").
 */
export function serieDeReservados(a: Arrumando, ponta: 'oeste' | 'leste', v0: number, quantas: number, tipo: TipoMobilia): number {
  const medievais = reservadosMedievais(a, ponta, v0, quantas)
  return medievais > 0 ? medievais : serieDeBancoMesaBanco(a, ponta, v0, quantas, tipo)
}

/**
 * De 1 a `quantas` reservados medievais em série na parede `ponta` (L2-3): cada um com a mesa (o norte do desenho)
 * encostada na parede e a entrada (o sul) para o salão. O bloco de cada um leva a casa da entrada (nenhum grupo entra
 * nela), e o corredor de 1 casa vale em volta da série inteira (regra 4): a parede come a meia espessura da primeira
 * casa, e a frente do reservado passa dela, então só a casa da entrada não bastava para 1 casa livre na frente.
 */
function reservadosMedievais(a: Arrumando, ponta: 'oeste' | 'leste', v0: number, quantas: number): number {
  const s = a.s
  const { w: fundo, h: lado } = pegadaLocal(s, RESERVADO, ponta)
  const [fundura, comprimento] = [Math.ceil(fundo - 1e-6), Math.ceil(lado - 1e-6)]
  const w = fundura + CASAS_DA_ENTRADA
  const u = ponta === 'oeste' ? s.u1 : s.u2 - w + 1
  const x = ponta === 'oeste' ? s.u1 + fundo / 2 : s.u2 + 1 - fundo / 2
  for (let n = quantas; n >= 1; n -= 1)
    for (let v = v0; v + comprimento * n <= s.v2; v += 1) {
      if (!anelLivre(s, { u, v, w, h: comprimento * n }, [ponta])) continue
      const antes = a.mesas.length
      const entrou = emGrupo(s, () => {
        for (let j = 0; j < n; j += 1) {
          const centro = { x, y: v + comprimento * j + lado / 2 }
          if (por(s, 'mesas', RESERVADO, centro, ponta, { encosta: true, bloco: { u, v: v + comprimento * j, w, h: comprimento }, chegada: [OPOSTO[ponta]] }) === null) return false
          a.mesas.push({ tipo: RESERVADO, x: centro.x, y: centro.y, comprida: true })
        }
        return true
      })
      if (entrou) {
        a.blocos.push({ u, v, w, h: comprimento * n })
        return n
      }
      a.mesas.length = antes
    }
  return 0
}

/**
 * A série de reserva de D: de 1 a `quantas` mesas compridas em série na parede `ponta` (banco, mesa, banco, banco,
 * mesa...), a ponta encostada; o corredor de 1 casa vale em volta da série inteira. Sem lugar para todas, uma a menos.
 */
function serieDeBancoMesaBanco(a: Arrumando, ponta: 'oeste' | 'leste', v0: number, quantas: number, tipo: TipoMobilia): number {
  const s = a.s
  const comprimento = Math.ceil(pegadaLocal(s, tipo, 'norte').w - 1e-6)
  const u = ponta === 'oeste' ? s.u1 : s.u2 - comprimento + 1
  for (let n = quantas; n >= 1; n -= 1)
    for (let v = v0; v + 3 * n <= s.v2; v += 1) {
      if (!anelLivre(s, { u, v, w: comprimento, h: 3 * n }, [ponta])) continue
      const antes = a.mesas.length
      const entrou = emGrupo(s, () => {
        for (let j = 0; j < n; j += 1) if (!montarMesa(a, 'compridaU', { u, v: v + 3 * j, w: comprimento, h: 3 }, ponta, tipo, SEM_DESVIO, BANCO_DO_RESERVADO)) return false
        return true
      })
      if (entrou) {
        a.blocos.push({ u, v, w: comprimento, h: 3 * n })
        return n
      }
      a.mesas.length = antes
    }
  return 0
}
