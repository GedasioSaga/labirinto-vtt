import type { TipoMobilia } from '../../types/map'
import type { Colocada } from './colocacao'
import { LADO_DO_MEIO_GRANDE, MEIO_ANDA_ATE } from './ganchosDaSala'
import { LADOS } from './gradeDaSala'
import type { ArrumacaoDaSala } from './modelos'
import { emGrupo, pegadaLocal, type PontoLocal } from './salao'
import { AREA_PEQUENA, type Foco, ocupado, porExato, type Ret, type Sala, sobrepoe, temParede, TOCA, TOCA_DO_BLOCO } from './baseDaSala'

/*
 * O FOCO E O GRUPO DA SALA DE ESTAR (20/12/2026, 2ª volta; veio de `arrumacaoSala.ts`): a lareira no meio do fundo,
 * o grupo de frente para ela em degraus (o U, o sofá com 1 poltrona, o assento sozinho; `jeitosDo`), tudo ou nada,
 * o meio livre do medieval (S11) e o tapete debaixo do grupo (S7). Quem chama: `arrumacaoSala.ts`.
 */

/** S3: o centro do assento do grupo a esta distância do meio da boca (a regra diz 1,5-2,5; a margem é da face). */
export const DO_FOCO: readonly [number, number] = [1.6, 2.4]
/** A boca livre na frente do foco (regra 7 de `objetos-e-paredes.md`; S7 pede 1 casa até o tapete). */
export const BOCA = 1

/** S7: o tapete a esta distância das paredes e da boca. */
export const TAPETE_DA_PAREDE = 0.55
export const TAPETE_DA_BOCA = 1.05

/** S4: o centro do assento do braço do U a até isto (mais a meia largura dele) do eixo do foco. */
export const MEIO_DO_U = 1.15

/** S3: o assento de frente a até isto fora do eixo do foco (para caber numa linha de casas). */
export const FORA_DO_EIXO = 0.5
/**
 * O meio livre (S11) reservado com esta folga em volta: menos que o `TOCA` (o assento ainda encosta no quadrado) e
 * mais que a sobra que o `separa` do aceite deixa passar (0,0005 no lado de 2 casas).
 */
const FOLGA_DO_MEIO = 0.0008
/** S11: os quadrados do meio tentados de meia em meia casa (13 na roda de 1 casa). */
const PASSO_DO_MEIO = 0.5
/** A ponta a até isto do assento de frente (regra 12: o pequeno a até 0,5 do maior, do centro). */
export const FOLGA_DA_PONTA = 0.2
/** S1: as costas a até isto da face contam como encostadas (a regra diz 0-0,25). */
export const QUASE_ENCOSTADO = 0.2
/** Do braço do U à beira do foco (fica fora da largura da boca, sem tocar a casa de fora). */
export const FOLGA_DO_BRACO = 0.005

/** O foco (a lareira) de costas no fundo, no meio da parede (S3: ±0,5), com a boca livre. */
export function porFoco(a: Sala, tipo: TipoMobilia): Colocada | null {
  const s = a.s
  const { w, h } = pegadaLocal(s, tipo, 'norte')
  const meio = (s.u1 + s.u2 + 1) / 2
  // A pegada começa numa casa inteira (a lareira de 2 no inteiro, a de coifa de 3 no meio): a de 3 e a de 2 cabem a 0,5 do meio.
  const xs = [meio, meio - 0.5, meio + 0.5].filter((x) => Math.abs(x - w / 2 - Math.round(x - w / 2)) < 1e-6)
  for (const x of s.sorte() < 0.5 ? xs : [...xs].reverse()) {
    if (!temParede(a, 'norte', x - w / 2, x + w / 2)) continue
    const boca: Ret = { x1: x - w / 2, y1: a.limite.y1 + h, x2: x + w / 2, y2: a.limite.y1 + h + BOCA }
    if (ocupado(a, boca)) continue
    const col = porExato(a, a.nomes.foco, tipo, { x, y: a.limite.y1 + h / 2 }, 'norte', { encosta: true, chegada: ['sul', 'oeste', 'leste'] })
    if (col === null) continue
    a.livres.push(boca)
    a.foco = { x, largura: w, frente: a.limite.y1 + h }
    a.firmes.add(col)
    return col
  }
  return null
}

/** O centro do assento a 1,6-2,4 casas do meio da boca (S3). */
export function pertoDoFoco(f: Foco, c: PontoLocal): boolean {
  const d = Math.hypot(c.x - f.x, c.y - f.frente)
  return d >= DO_FOCO[0] - 1e-9 && d <= DO_FOCO[1] + 1e-9
}

export const ENCOSTA_OU_MURO: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>(['sofa', 'bancoDeEncosto'])

/**
 * O assento de frente para o foco, no eixo (S3): encostado na parede de lá, se a distância serve; senão solto, com a
 * passagem livre atrás quando é sofá (S1). Tenta primeiro a fileira de casas inteira (o bloco menor).
 */
export function deFrente(a: Sala, f: Foco, peca: string, tipo: TipoMobilia, ponta?: TipoMobilia): Colocada | null {
  // Com a ponta, só onde ela também fica a 1,6-2,4 da boca.
  const { w, h } = pegadaLocal(a.s, tipo, 'sul')
  const largoDaPonta = ponta === undefined ? 0 : w / 2 + pegadaLocal(a.s, ponta, 'sul').w / 2 + 0.03
  const serve = (x: number, y: number): boolean =>
    pertoDoFoco(f, { x, y }) && (ponta === undefined || pertoDoFoco(f, { x: x + largoDaPonta, y }) || pertoDoFoco(f, { x: x - largoDaPonta, y }))
  // No eixo do foco e, até `FORA_DO_EIXO`, com a beira numa linha de casas (o bloco menor deixa lugar à ponta).
  const xs = [f.x]
  for (const k of [Math.floor(f.x - w / 2), Math.ceil(f.x - w / 2), Math.floor(f.x + w / 2) - w, Math.ceil(f.x + w / 2) - w]) {
    const x = k + w / 2
    if (Math.abs(x - f.x) <= FORA_DO_EIXO + 1e-9 && !xs.some((o) => Math.abs(o - x) < 1e-6)) xs.push(x)
  }
  xs.sort((p, q) => Math.abs(p - f.x) - Math.abs(q - f.x))
  const encostado = a.limite.y2 - h / 2
  for (const x of xs) {
    if (!serve(x, encostado)) continue
    const col = porExato(a, peca, tipo, { x, y: encostado }, 'sul', { encosta: true, chegada: ['norte', 'oeste', 'leste'] })
    if (col !== null) return col
  }
  const ys: number[] = []
  for (let k = Math.ceil(f.frente + BOCA); k + h <= a.limite.y2 + 1e-6; k += 1) ys.push(k + h / 2)
  // Quase encostado (S1: as costas a até 0,25 da parede) quando a parede de lá fica longe demais do fogo.
  ys.push(f.frente + DO_FOCO[0], f.frente + (DO_FOCO[0] + DO_FOCO[1]) / 2, f.frente + DO_FOCO[1] - TOCA, a.limite.y2 - h / 2 - QUASE_ENCOSTADO)
  // Logo depois do meio livre do medieval (S11), que se reserva com folga antes do grupo.
  for (const z of a.livres) ys.push(z.y2 + h / 2 + TOCA)
  for (const y of ys)
    for (const x of xs) {
      if (!serve(x, y) || y - h / 2 < f.frente + BOCA - 1e-6) continue
      // A cadeira (pequena) de frente só encostada: solta no meio, flutua (regra 12).
      if (w * h <= AREA_PEQUENA && a.limite.y2 - (y + h / 2) > QUASE_ENCOSTADO + 1e-6) continue
      const atras: Ret = { x1: x - w / 2, y1: y + h / 2, x2: x + w / 2, y2: y + h / 2 + a.passagem }
      const precisa = ENCOSTA_OU_MURO.has(tipo) && a.limite.y2 - atras.y1 > QUASE_ENCOSTADO + 1e-6
      if (precisa && (atras.y2 > a.limite.y2 + 1e-6 || ocupado(a, atras))) continue
      const col = porExato(a, peca, tipo, { x, y }, 'sul', { chegada: ['norte', 'oeste', 'leste'] })
      if (col === null) continue
      if (precisa) a.livres.push(atras)
      return col
    }
  return null
}

/**
 * O assento do lado do foco, virado para o eixo (o braço do U), a 1,6-2,4 do meio da boca. Fica logo fora da largura
 * do foco, mas nunca a mais de `MEIO_DO_U` do eixo (S4: os dois braços a até 2,5 casas um do outro; a lareira de coifa
 * é larga demais para isso), e então desce até sair da frente da boca.
 */
export function doLado(a: Sala, f: Foco, peca: string, tipo: TipoMobilia, lado: 'oeste' | 'leste', y?: number): Colocada | null {
  // As costas para fora do U: o da esquerda olha para o leste.
  const { w, h } = pegadaLocal(a.s, tipo, lado)
  const dx = Math.min(f.largura / 2 + w / 2 + FOLGA_DO_BRACO, MEIO_DO_U + w / 2)
  const x = lado === 'oeste' ? f.x - dx : f.x + dx
  const naBoca = dx - w / 2 < f.largura / 2 - TOCA
  const ys: number[] = []
  if (y !== undefined) ys.push(y)
  else {
    // Primeiro a fileira de casas inteira (o bloco menor), depois as distâncias da regra.
    for (let k = Math.ceil(f.frente - TOCA_DO_BLOCO); k + h <= a.limite.y2 + 1e-6; k += 1) ys.push(k + h / 2)
    for (const d of [2, 1.8, 2.2, 1.7, 2.35]) if (d > dx) ys.push(f.frente + Math.sqrt(d * d - dx * dx))
    // Logo depois do meio livre do medieval (S11), quando ele fica entre o foco e o lugar da regra.
    for (const z of a.livres) ys.push(z.y2 + h / 2 + TOCA)
    // Na frente da boca, só abaixo dela.
    if (naBoca) ys.push(f.frente + BOCA + h / 2 + 0.02)
  }
  for (const yy of ys) {
    if (!pertoDoFoco(f, { x, y: yy }) || yy - h / 2 < a.limite.y1 + 0.02) continue
    const col = porExato(a, peca, tipo, { x, y: yy }, lado, { chegada: LADOS.filter((l) => l !== lado) })
    if (col !== null) return col
  }
  return null
}

/** O banquinho na ponta do assento de frente (regra 12: o pequeno nunca solto), virado para o foco como ele. */
export function naPonta(a: Sala, f: Foco, frente: Colocada, peca: string, tipo: TipoMobilia): Colocada | null {
  const r = a.pegadas.get(frente)
  if (r === undefined) return null
  const { w } = pegadaLocal(a.s, tipo, 'sul')
  const y = (r.y1 + r.y2) / 2
  // Colada (0,03) ou na casa seguinte (o bloco não divide casa com o assento de frente), a até `FOLGA_DA_PONTA`.
  const xs = [r.x1 - w / 2 - 0.03, r.x2 + w / 2 + 0.03, Math.floor(r.x1 + TOCA_DO_BLOCO) - w / 2, Math.ceil(r.x2 - TOCA_DO_BLOCO) + w / 2]
  for (const x of a.s.sorte() < 0.5 ? xs : [...xs].reverse()) {
    const folga = x > (r.x1 + r.x2) / 2 ? x - w / 2 - r.x2 : r.x1 - x - w / 2
    if (folga > FOLGA_DA_PONTA || !pertoDoFoco(f, { x, y })) continue
    const col = porExato(a, peca, tipo, { x, y }, 'sul', { chegada: [...LADOS] })
    if (col !== null) return col
  }
  return null
}

/** Um assento do grupo: entra em `grupo` e em `firmes`. */
export function doGrupo(a: Sala, col: Colocada | null): boolean {
  if (col === null) return false
  a.grupo.add(col)
  a.firmes.add(col)
  return true
}

/** Um jeito de sentar em volta do foco: o assento de frente (ou nenhum) e os dos lados. */
export interface JeitoDoGrupo {
  readonly frente?: TipoMobilia
  readonly oeste?: TipoMobilia
  readonly leste?: TipoMobilia
  /** O banquinho na ponta do assento de frente. */
  readonly ponta?: TipoMobilia
  /** Os dois lados na mesma altura (S10, o par do rico). */
  readonly par?: boolean
}

/** O último jeito: o foco sem grupo (a sala pequena com a passagem de porta a porta na frente dele); os lugares vão às paredes. */
export const SEM_GRUPO: JeitoDoGrupo = {}

/**
 * O grupo do foco num dos jeitos, na ordem: tudo ou nada. No medieval, o meio livre (S11) e o grupo são escolhidos
 * juntos (2ª volta, 20/12/2026): para cada jeito, na ordem (o U antes do reduzido), os quadrados do meio, do lado do
 * fogo primeiro; o primeiro par que cabe fica. Conferido depois do grupo, o grupo já posto tapava o meio em todo
 * jeito, e a 9x6 medieval caía no foco sem grupo (156 de 400). O foco sem grupo (`SEM_GRUPO`) só depois de todos.
 */
export function porGrupo(a: Sala, jeitos: readonly JeitoDoGrupo[]): boolean {
  const f = a.foco
  if (f === null) return false
  const comAssento = jeitos.filter((j) => j !== SEM_GRUPO)
  // A vez pula os primeiros pares que cabem: o grupo menor ou noutro lugar deixa parede ao resto, quando o primeiro
  // tira a sala do piso de peças (2ª volta: a A pobre de 2 portas).
  let pulados = 0
  const aceita = (): boolean => pulados++ >= a.vez
  const quadrados = quadradosDoMeio(a)
  for (const j of comAssento)
    for (const q of quadrados) {
      const antes = a.livres.length
      if (q !== null) a.livres.push(q)
      if (porJeito(a, f, j, aceita)) return true
      a.livres.length = antes
    }
  if (!jeitos.includes(SEM_GRUPO)) return false
  const q = quadrados[0]
  if (q === undefined) return false
  if (q !== null) a.livres.push(q)
  return true
}

/**
 * O grupo tem um assento que não é a cadeira pequena: a cadeira de frente só entra encostada (`deFrente`), e encostada
 * ela é a cadeira da parede, não a roda do fogo (o aceite não a conta no grupo).
 */
export function grupoDeVerdade(a: Sala): boolean {
  for (const c of a.grupo) {
    const r = a.pegadas.get(c)
    if (r !== undefined && (r.x2 - r.x1) * (r.y2 - r.y1) > AREA_PEQUENA) return true
  }
  return false
}

/** Um jeito do grupo, tudo ou nada; sem lugar, desfaz o que pôs. */
function porJeito(a: Sala, f: Foco, j: JeitoDoGrupo, aceita: () => boolean): boolean {
  const livres = a.livres.length
  const entrou = emGrupo(a.s, () => {
    let principal = true
    const nome = (lado?: 'oeste' | 'leste'): string => {
      const n = principal ? a.nomes.assento : lado === undefined ? a.nomes.assento : a.nomes.poltrona(lado)
      principal = false
      return n
    }
    const daFrente = j.frente === undefined ? null : deFrente(a, f, nome(), j.frente, j.ponta)
    if (j.frente !== undefined && !doGrupo(a, daFrente)) return false
    if (j.ponta !== undefined && (daFrente === null || !doGrupo(a, naPonta(a, f, daFrente, nome('leste'), j.ponta)))) return false
    const primeiro = j.oeste !== undefined ? doLado(a, f, nome('oeste'), j.oeste, 'oeste') : null
    if (j.oeste !== undefined && !doGrupo(a, primeiro)) return false
    if (j.leste !== undefined) {
      const y = j.par === true && primeiro !== null ? centroDe(a, primeiro).y : undefined
      if (!doGrupo(a, doLado(a, f, nome('leste'), j.leste, 'leste', y))) return false
    }
    return aceita()
  })
  if (entrou) return true
  a.livres.length = livres
  for (const c of [...a.grupo]) {
    if (a.s.e.colocadas.includes(c)) continue
    a.grupo.delete(c)
    a.firmes.delete(c)
  }
  return false
}

/**
 * S11: os quadrados livres do centro da sala medieval que cabem agora (a até `MEIO_ANDA_ATE` do meio, de meia em meia
 * casa, do lado do fogo primeiro: a boca já é livre); fora do medieval, `[null]` (nenhum quadrado); sem nenhum, `[]`.
 */
function quadradosDoMeio(a: Sala): (Ret | null)[] {
  if (a.epoca !== 'medieval' || a.meio <= 0) return [null]
  const s = a.s
  const n = Math.min(s.u2 - s.u1 + 1, s.v2 - s.v1 + 1) >= LADO_DO_MEIO_GRANDE ? a.meio : Math.min(1, a.meio)
  const [cx, cy] = [(s.u1 + s.u2 + 1) / 2, (s.v1 + s.v2 + 1) / 2]
  const passos: { dx: number; dy: number }[] = []
  for (let dx = -MEIO_ANDA_ATE; dx <= MEIO_ANDA_ATE + 1e-9; dx += PASSO_DO_MEIO)
    for (let dy = -MEIO_ANDA_ATE; dy <= MEIO_ANDA_ATE + 1e-9; dy += PASSO_DO_MEIO) if (Math.hypot(dx, dy) <= MEIO_ANDA_ATE + 1e-9) passos.push({ dx, dy })
  passos.sort((p, q) => p.dy - q.dy || Math.hypot(p.dx, p.dy) - Math.hypot(q.dx, q.dy))
  const out: Ret[] = []
  for (const { dx, dy } of passos) {
    const r: Ret = { x1: cx + dx - n / 2, y1: cy + dy - n / 2, x2: cx + dx + n / 2, y2: cy + dy + n / 2 }
    // Reservado com a folga: o assento que vem depois só encosta nela, e o teste vê o quadrado separado.
    const comFolga: Ret = { x1: r.x1 - FOLGA_DO_MEIO, y1: r.y1 - FOLGA_DO_MEIO, x2: r.x2 + FOLGA_DO_MEIO, y2: r.y2 + FOLGA_DO_MEIO }
    if (!ocupado(a, comFolga)) out.push(comFolga)
  }
  return out
}

export function centroDe(a: Sala, c: Colocada): PontoLocal {
  const r = a.pegadas.get(c)
  return r === undefined ? { x: 0, y: 0 } : { x: (r.x1 + r.x2) / 2, y: (r.y1 + r.y2) / 2 }
}

/**
 * S7 e a régua do P4 (`encostado.ts`, a do robô dos móveis da planta): o tapete tem em cima pelo menos esta parte da
 * pegada de um assento do grupo. Só encostar não basta (20/12/2026: na sala de 4 de fundo da planta a esteira da A
 * tocava 0,05 casa do banco e ficava solta).
 */
const GRUPO_EM_CIMA = 0.25
/** A folga da conta de cima, em casas: o robô mede as pegadas encolhidas 1 pixel de cada lado. */
const FOLGA_DO_EM_CIMA = 0.05

/** O tapete `r` com pelo menos `GRUPO_EM_CIMA` da pegada `g` em cima (com a folga do robô). */
function grupoEmCima(r: Ret, g: Ret): boolean {
  const comum = Math.max(0, Math.min(r.x2, g.x2) - Math.max(r.x1, g.x1) - FOLGA_DO_EM_CIMA) * Math.max(0, Math.min(r.y2, g.y2) - Math.max(r.y1, g.y1) - FOLGA_DO_EM_CIMA)
  return comum >= GRUPO_EM_CIMA * (g.x2 - g.x1) * (g.y2 - g.y1)
}

/**
 * S7: o tapete embaixo do grupo (com 1/4 de um assento em cima), a 1 casa da boca e a 0,5 das paredes, nas duas direções.
 * `alem`: o que também pode ficar em cima dele (a mesa de centro da 3ª volta, L-2 de `lote2DaSala.ts`).
 */
export function tapeteSobOGrupo(a: Sala, alem: ReadonlySet<Colocada> = new Set()): void {
  const f = a.foco
  const tapete = a.nomes.tapete
  if (f === null || tapete === null || a.grupo.size === 0) return
  const grupo = [...a.grupo].map((c) => a.pegadas.get(c)).filter((r): r is Ret => r !== undefined)
  for (const costas of ['norte', 'leste'] as const) {
    const { w, h } = pegadaLocal(a.s, tapete.tipo, costas)
    for (let y1 = f.frente + TAPETE_DA_BOCA; y1 + h <= a.limite.y2 - TAPETE_DA_PAREDE + 1e-6; y1 += 0.25) {
      const r: Ret = { x1: f.x - w / 2, y1, x2: f.x + w / 2, y2: y1 + h }
      if (r.x1 < a.limite.x1 + TAPETE_DA_PAREDE || r.x2 > a.limite.x2 - TAPETE_DA_PAREDE || !grupo.some((g) => grupoEmCima(r, g))) continue
      // Só embaixo do grupo: nenhuma outra pegada.
      if (a.s.e.colocadas.some((c) => !c.chao && !a.grupo.has(c) && !alem.has(c) && a.pegadas.has(c) && sobrepoe(r, a.pegadas.get(c) ?? r))) continue
      if (porExato(a, tapete.peca, tapete.tipo, { x: f.x, y: y1 + h / 2 }, costas, { sob: (c) => a.grupo.has(c) || alem.has(c) }) !== null) return
    }
  }
}


/** O grupo do foco de cada arrumação, os jeitos na ordem de preferência. */
export function jeitosDo(a: Sala, arrumacao: ArrumacaoDaSala): readonly JeitoDoGrupo[] {
  const lado = a.s.sorte() < 0.5
  const par = a.padrao === 'rico' ? { par: true } : {}
  // A: o banco virado para o fogo e a banqueta na ponta dele (nunca solta: regra 12).
  if (arrumacao === 'fogoPobre')
    return [
      { frente: lado ? 'bancoDeTronco' : 'bancoCorrido', ponta: 'banqueta' },
      { frente: 'bancoCorrido', ponta: 'banqueta' },
      { frente: 'bancoDeTronco', ponta: 'banqueta' },
      { frente: 'bancoCorrido' },
      { frente: 'bancoDeTronco' },
      { oeste: 'bancoDeTronco' },
      { leste: 'bancoDeTronco' },
      { frente: 'cadeiraRemendada', ponta: 'banqueta' },
      SEM_GRUPO,
    ]
  // B: as 2 poltronas viradas para a lareira (no rico, o par espelhado) com o banco de encosto de frente, fechando o U;
  // na sala estreita, o banco com a cadeira na ponta.
  if (arrumacao === 'solar')
    return [
      { frente: 'bancoDeEncosto', oeste: 'poltrona', leste: 'poltrona', ...par },
      { oeste: 'poltrona', leste: 'poltrona', ...par },
      { frente: 'bancoDeEncosto', ponta: 'cadeiraDeEspaldarAlto' },
      { frente: 'bancoDeEncosto' },
      { frente: 'poltrona' },
      { oeste: 'poltrona' },
      { leste: 'poltrona' },
      { frente: 'cadeira', ponta: 'cadeira' },
      SEM_GRUPO,
    ]
  // D: o sofá de frente para a lareira e as poltronas dos lados (o U); sem os lados, a poltrona ou a cadeira na ponta.
  const umLado: JeitoDoGrupo[] = lado ? [{ frente: 'sofa', oeste: 'poltrona' }, { frente: 'sofa', leste: 'poltrona' }] : [{ frente: 'sofa', leste: 'poltrona' }, { frente: 'sofa', oeste: 'poltrona' }]
  return [
    ...(a.padrao === 'rico' ? [{ frente: 'sofa', oeste: 'poltrona', leste: 'poltrona', par: true } as const] : []),
    ...umLado,
    { frente: 'sofa', ponta: 'poltrona' },
    { frente: 'sofa', ponta: 'cadeira' },
    { frente: 'sofa' },
    { oeste: 'poltrona', leste: 'poltrona', ...par },
    // O grupo reduzido (2ª volta): 1 assento de frente ou de lado ainda é a roda do fogo; as cadeiras na parede não.
    { frente: 'poltrona' },
    { oeste: 'poltrona' },
    { leste: 'poltrona' },
    // A sala pequena com a passagem de porta a porta no meio: só cabem as cadeiras na parede de lá.
    { frente: 'cadeira', ponta: 'cadeira' },
    { frente: 'cadeira' },
    SEM_GRUPO,
  ]
}
