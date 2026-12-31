/**
 * OS GESTOS DA CAVERNA: cavar, encher, tirar, salão e túnel. Puros: cada um recebe a cena e devolve a malha nova com a
 * caixa (em quadrados) do que mudou. A beira nasce irregular e é presa ao lugar: repetir a pincelada não cava mais.
 *
 * O que a cena reserva não some: a célula de uma Sala, de um cômodo de paredes ou de um chão pintado nunca é escrita, e a
 * rocha que o gesto põe sozinha (a casca em volta do que se cava, o mapa todo) desvia também de água, ficha, objeto e pino.
 */
import type { BlocoDaCaverna, TipoDeParte } from '../../types/mapa/caverna'
import { comprimento, dentroDoContorno, distanciaAoTrecho, caixaDosPontos, entre, enxugar, sorte, type Caixa, type Ponto } from '../cidade/contas'
import { encherVoltas } from '../formaDoTraco/voltas'
import { CELULAS, CHAO, ROCHA, SEM, cadaCelula, caixaDasMudancas, ehAberta, ehChaoDePe, type MedidaDaMalha } from './malha'
import { alargar, curva, ruido, tamanhoDaLinha } from './ruido'

/** A célula é do que o mestre já tem ali: nenhum gesto escreve nela. */
export const DE_OUTRO = 1
/** Só a rocha que nasce sozinha desvia dela; cavar por cima, e encher de propósito, pode. */
export const SEM_ROCHA_SOZINHA = 2
/** Em volta de ficha, objeto, pino e porta. Como a de cima, mas cercada de caverna ela vira chão. */
export const CLAREIRA = 3

/** A parte que o mestre trancou: nenhum gesto escreve nela, nem a borracha. */
export const TRANCADA = 4
export const naoEscreve = (reserva: number): boolean => reserva === DE_OUTRO || reserva === TRANCADA

export const LARGURAS_DO_TUNEL: readonly number[] = [1.5, 2.5, 4]
export const LARGURA_LIVRE_DO_TUNEL = { min: 1.5, max: 8, passo: 0.5 } as const
export const PINCEL_DA_CAVERNA = { min: 1, max: 8, passo: 0.5 } as const
export const ROCHA_EM_VOLTA = { min: 1, max: 12, passo: 1 } as const
/** A ficha pede três células lado a lado. A partir desta largura, pincel e túnel garantem isso o caminho inteiro. */
export const LARGURA_DA_FICHA = 3 / CELULAS

export type ColunasDoSalao = 'nenhuma' | 'poucas' | 'muitas'
const CHANCE_DA_COLUNA: Readonly<Record<ColunasDoSalao, number>> = { nenhuma: 0, poucas: 0.28, muitas: 0.9 }
/** Uma candidata a cada tantos quadrados. */
const PASSO_DAS_COLUNAS = 4
const MENOR_SALAO = 25

export interface FichaNoCaminho {
  readonly x: number
  readonly y: number
  /** Em quadrados: a rocha e o abismo não entram neste círculo. */
  readonly raio: number
}

export interface CenaDaCaverna extends MedidaDaMalha {
  readonly celulas: Uint8Array
  /** Um valor por célula: 0, `DE_OUTRO`, `SEM_ROCHA_SOZINHA`, `CLAREIRA` ou `TRANCADA`. */
  readonly reservas: Uint8Array
  readonly fichas: readonly FichaNoCaminho[]
  /** Quantos quadrados de rocha nascem em volta do que se cava onde não havia nada. */
  readonly casca: number
  /** Quanto a beira do pincel treme: 0 reta, 1 como a rocha pede. */
  readonly irregular: number
}

/** O que o gesto criou, para mexer depois: as células dele na malha, também as que já estavam abertas. */
export interface ParteNova {
  readonly que: TipoDeParte
  readonly celulas: readonly number[]
  readonly nivel?: number
  readonly linha?: readonly Ponto[]
  readonly largura?: number
}

export interface GestoFeito {
  readonly cena: CenaDaCaverna
  /** `null` = nada mudou, e a cena é a mesma que entrou. */
  readonly caixa: Caixa | null
  readonly aviso?: string
  readonly parte?: ParteNova
  /** A caverna de antes do gesto, quando ela ainda não está no mapa: a rocha que nasceu no mapa todo com ele. A caixa é só a do gesto. */
  readonly nascida?: readonly BlocoDaCaverna[] | undefined
}

export const nada = (cena: CenaDaCaverna, aviso?: string): GestoFeito => ({ cena, caixa: null, ...(aviso === undefined ? {} : { aviso }) })

/** A beira viva: quanto o raio do pincel cresce ou encolhe neste lugar, de -1 a 1. */
export const vivo = (x: number, y: number): number => entre(ruido(x * 0.55 + 71, y * 0.55 + 9) * 1.5 + ruido(x * 1.5 + 7, y * 1.5 + 43) * 0.8, -1, 1)

/** O miolo de um traço: três por três células em volta de cada uma que a linha cruza, sempre emendadas por um lado. */
function miolo({ L, A }: MedidaDaMalha, linha: readonly Ponto[], f: (q: number) => void): void {
  const emVolta = (i: number, j: number): void => {
    for (let v = Math.max(0, j - 1); v <= Math.min(A - 1, j + 1); v += 1) for (let u = Math.max(0, i - 1); u <= Math.min(L - 1, i + 1); u += 1) f(v * L + u)
  }
  for (let k = 1; k < linha.length; k += 1) {
    const [ax, ay] = [linha[k - 1][0] * CELULAS, linha[k - 1][1] * CELULAS]
    const [bx, by] = [linha[k][0] * CELULAS, linha[k][1] * CELULAS]
    let [i, j] = [Math.floor(ax), Math.floor(ay)]
    const [fi, fj] = [Math.floor(bx), Math.floor(by)]
    const [si, sj] = [Math.sign(fi - i), Math.sign(fj - j)]
    emVolta(i, j)
    while (i !== fi || j !== fj) {
      // Entra na vizinha cuja divisa a linha cruza primeiro.
      const noX = i === fi ? Infinity : (i + (si > 0 ? 1 : 0) - ax) / (bx - ax)
      const noY = j === fj ? Infinity : (j + (sj > 0 ? 1 : 0) - ay) / (by - ay)
      if (noX < noY) i += si
      else j += sj
      emVolta(i, j)
    }
  }
}

/** Chama `f` trecho por trecho: num traço comprido, a caixa inteira seria quase toda à toa. */
function cadaTrecho(medida: MedidaDaMalha, linha: readonly Ponto[], alcance: number, f: (q: number, x: number, y: number, distancia: number) => void): void {
  for (let i = 1; i < linha.length; i += 1) {
    const [a, b] = [linha[i - 1], linha[i]]
    cadaCelula(medida, caixaDosPontos([a, b], alcance), (q, x, y) => f(q, x, y, distanciaAoTrecho(x, y, a[0], a[1], b[0], b[1])))
  }
}

/** Até onde o tremor da beira pode levar uma célula, em quadrados. */
const TREMOR_DA_AREA = 2.4

/** As células dentro de um contorno, com a beira tremendo como a do salão. */
function cobrirArea(cena: MedidaDaMalha & Pick<CenaDaCaverna, 'irregular'>, contorno: readonly Ponto[], f: (q: number, x: number, y: number) => void): Caixa {
  const { i0, j0, L, A, dentro } = encherVoltas([contorno])
  const em = (x: number, y: number): boolean => {
    const [i, j] = [Math.floor(x * CELULAS) - i0, Math.floor(y * CELULAS) - j0]
    return i >= 0 && j >= 0 && i < L && j < A && dentro[j * L + i] === 1
  }
  const treme = TREMOR_DA_AREA * cena.irregular
  const caixa = alargar(caixaDosPontos(contorno), treme)
  cadaCelula(cena, caixa, (q, x, y) => {
    const aqui = em(x, y)
    // Longe da beira o tremor não muda nada, e a conta dele é a parte cara.
    const naBeira = treme > 0 && [[treme, 0], [-treme, 0], [0, treme], [0, -treme], [treme, treme], [-treme, -treme], [treme, -treme], [-treme, treme]].some(([u, v]) => em(x + u, y + v) !== aqui)
    if (naBeira ? em(...tremido(cena, x, y)) : aqui) f(q, x, y)
  })
  return alargar(caixa, 1)
}

/** De onde vem o que está neste lugar: a beira do salão e a das formas ondulam por aqui. */
const tremido = ({ irregular }: Pick<CenaDaCaverna, 'irregular'>, x: number, y: number): Ponto => [
  x + (ruido(x * 0.4 + 3, y * 0.4) * 1.7 + ruido(x * 1.2, y * 1.2 + 21) * 0.7) * irregular,
  y + (ruido(x * 0.4, y * 0.4 + 57) * 1.7 + ruido(x * 1.2 + 33, y * 1.2) * 0.7) * irregular,
]

/** Chama `f(q, x, y)` nas células que uma pincelada cobre, e devolve a caixa delas. `fechado`: os pontos são o contorno de uma área, e não um traço. */
export function pincelar(cena: MedidaDaMalha & Pick<CenaDaCaverna, 'irregular'>, pontos: readonly Ponto[], largura: number, f: (q: number, x: number, y: number) => void, fechado = false): Caixa {
  if (fechado) return cobrirArea(cena, pontos, f)
  const raio = largura / 2
  const treme = Math.min(raio * 0.5, 0.95) * cena.irregular
  const linha = pontos.length > 1 ? pontos : [pontos[0], pontos[0]]
  cadaTrecho(cena, linha, raio + treme, (q, x, y, d) => {
    if (d < 0.36 || d < raio - treme || (d < raio + treme && d < raio + treme * vivo(x, y))) f(q, x, y)
  })
  if (largura >= LARGURA_DA_FICHA) miolo(cena, linha, (q) => f(q, ((q % cena.L) + 0.5) / CELULAS, (Math.floor(q / cena.L) + 0.5) / CELULAS))
  return alargar(caixaDosPontos(linha), raio + treme + 1)
}

/** A malha nova com o que `muda` escreveu. `muda` devolve a caixa em que pode ter escrito. */
export function refazer(cena: CenaDaCaverna, muda: (celulas: Uint8Array) => Caixa): GestoFeito {
  const celulas = cena.celulas.slice()
  const caixa = caixaDasMudancas(cena, cena.celulas, celulas, muda(celulas))
  return caixa === null ? nada(cena) : { cena: { ...cena, celulas }, caixa }
}

const abre = (cena: CenaDaCaverna, celulas: Uint8Array, q: number): void => {
  if (!naoEscreve(cena.reservas[q]) && (celulas[q] === ROCHA || celulas[q] === SEM)) celulas[q] = CHAO
}

/** Onde o gesto abriu e do lado não havia nada, nasce a casca de rocha: a caverna nunca fica aberta para o campo sem querer. */
export function porCasca(cena: CenaDaCaverna, celulas: Uint8Array, dentro: Caixa): Caixa {
  const { L, A, casca } = cena
  const novas: number[] = []
  cadaCelula(cena, dentro, (q) => {
    if (!ehAberta(celulas[q]) || ehAberta(cena.celulas[q])) return
    const i = q % L
    const naBeira = (i > 0 && !ehAberta(celulas[q - 1])) || (i < L - 1 && !ehAberta(celulas[q + 1])) || (q >= L && !ehAberta(celulas[q - L])) || (q < L * (A - 1) && !ehAberta(celulas[q + L]))
    if (naBeira) novas.push(q)
  })
  const treme = 0.45 * cena.irregular
  for (const n of novas) {
    const [x, y] = [((n % L) + 0.5) / CELULAS, (Math.floor(n / L) + 0.5) / CELULAS]
    cadaCelula(cena, [x - casca - treme, y - casca - treme, x + casca + treme, y + casca + treme], (q, u, v) => {
      if (celulas[q] === SEM && cena.reservas[q] === 0 && comprimento(u - x, v - y) <= casca + treme * vivo(u, v)) celulas[q] = ROCHA
    })
  }
  return alargar(dentro, casca + 1)
}

/** Lasca de rocha com até tantas células, solta no meio do chão, sai junto: é menor que uma ficha e só atrapalharia o passo. */
const MIGALHA = 3

function semMigalhas({ L, A, reservas }: CenaDaCaverna, celulas: Uint8Array, dentro: Caixa): Caixa {
  const volta = alargar(dentro, 1)
  cadaCelula({ L, A }, volta, (comeco) => {
    if (celulas[comeco] !== ROCHA) return
    const ilha = [comeco]
    for (let k = 0; k < ilha.length; k += 1) {
      const i = ilha[k] % L
      const j = (ilha[k] - i) / L
      if (i === 0 || j === 0 || i === L - 1 || j === A - 1 || naoEscreve(reservas[ilha[k]])) return
      for (const d of [-L - 1, -L, 1 - L, -1, 1, L - 1, L, L + 1]) {
        const q = ilha[k] + d
        if (celulas[q] === SEM) return
        if (celulas[q] === ROCHA && !ilha.includes(q)) ilha.push(q)
      }
      if (ilha.length > MIGALHA) return
    }
    // Ela sai para o nível que tem em volta: no alto, vira alto.
    const nivel = celulas[ilha[0] + (celulas[ilha[0] - 1] === ROCHA ? 1 : -1)]
    for (const q of ilha) celulas[q] = ehAberta(nivel) ? nivel : CHAO
  })
  return alargar(volta, 1)
}

const AO_LADO: readonly (readonly [number, number])[] = [[1, 0], [-1, 0], [0, 1], [0, -1]]

/** A clareira que a caverna cercou vira chão: sem isto sobrava um buraco sem piso embaixo de cada ficha e de cada objeto. */
export function pisoNasClareiras({ L, A, reservas }: CenaDaCaverna, celulas: Uint8Array, dentro: Caixa): Caixa {
  // Sem ficha, objeto, pino nem porta não há clareira: a pergunta é do próprio motor, e sai de graça num mapa enorme.
  if (!reservas.includes(CLAREIRA)) return dentro
  let [x0, y0, x1, y1] = dentro
  const olhadas = new Set<number>()
  const encherSeCercada = (comeco: number): void => {
    const clareira = [comeco]
    olhadas.add(comeco)
    let [encosta, aberta] = [false, false]
    for (let k = 0; k < clareira.length; k += 1) {
      const i = clareira[k] % L
      const j = (clareira[k] - i) / L
      for (const [u, v] of AO_LADO) {
        if (i + u < 0 || j + v < 0 || i + u >= L || j + v >= A) continue
        const q = clareira[k] + v * L + u
        if (celulas[q] !== SEM) encosta = true
        else if (reservas[q] === 0) aberta = true
        else if (reservas[q] === CLAREIRA && !olhadas.has(q)) {
          olhadas.add(q)
          clareira.push(q)
        }
      }
    }
    if (aberta || !encosta) return
    for (const q of clareira) {
      celulas[q] = CHAO
      const [x, y] = [(q % L) / CELULAS, Math.floor(q / L) / CELULAS]
      ;[x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x + 1 / CELULAS), Math.max(y1, y + 1 / CELULAS)]
    }
  }
  const [i0, i1, j1] = [Math.max(0, Math.floor(dentro[0] * CELULAS)), Math.min(L, Math.ceil(dentro[2] * CELULAS)), Math.min(A, Math.ceil(dentro[3] * CELULAS))]
  for (let j = Math.max(0, Math.floor(dentro[1] * CELULAS)); j < j1; j += 1) for (let q = j * L + i0; q < j * L + i1; q += 1) if (celulas[q] === SEM && reservas[q] === CLAREIRA && !olhadas.has(q)) encherSeCercada(q)
  return [x0, y0, x1, y1]
}

/** O que todo gesto que abre faz no fim, na caixa em que mexeu. */
export const arrematar = (cena: CenaDaCaverna, celulas: Uint8Array, dentro: Caixa): Caixa => pisoNasClareiras(cena, celulas, porCasca(cena, celulas, semMigalhas(cena, celulas, dentro)))

/** Cava: rocha vira chão. O que já estava aberto fica como está. */
export function cavar(cena: CenaDaCaverna, pontos: readonly Ponto[], largura = 3, fechado = false): GestoFeito {
  return refazer(cena, (celulas) => arrematar(cena, celulas, pincelar(cena, pontos, largura, (q) => abre(cena, celulas, q), fechado)))
}

/** Devolve a rocha, contornando as fichas: ninguém acorda emparedado. */
export function encher(cena: CenaDaCaverna, pontos: readonly Ponto[], largura = 3, fechado = false): GestoFeito {
  return refazer(cena, (celulas) => pisoNasClareiras(cena, celulas, alargar(pincelar(cena, pontos, largura, (q, x, y) => {
    if (!naoEscreve(cena.reservas[q]) && !cena.fichas.some((f) => comprimento(f.x - x, f.y - y) < f.raio)) celulas[q] = ROCHA
  }, fechado), 1)))
}

/** A borracha: ali deixa de haver caverna, e volta a aparecer o que o mapa tem. */
export function tirar(cena: CenaDaCaverna, pontos: readonly Ponto[], largura = 3, fechado = false): GestoFeito {
  return refazer(cena, (celulas) => pincelar(cena, pontos, largura, (q) => { if (cena.reservas[q] !== TRANCADA) celulas[q] = SEM }, fechado))
}

/** Um byte repetido nas quatro células de uma palavra. */
const QUATRO = 0x01010101

/** Rocha em tudo o que ainda não é caverna nem está reservado. */
export function encherOResto(cena: CenaDaCaverna): GestoFeito {
  return refazer(cena, (celulas) => {
    // De quatro em quatro: no mapa vazio são milhões de células iguais.
    const [deQuatro, reservadas] = [new Uint32Array(celulas.buffer, celulas.byteOffset, celulas.length >> 2), new Uint32Array(cena.reservas.buffer, cena.reservas.byteOffset, celulas.length >> 2)]
    for (let k = 0; k < deQuatro.length; k += 1) if (deQuatro[k] === SEM * QUATRO && reservadas[k] === 0) deQuatro[k] = ROCHA * QUATRO
    for (let q = 0; q < celulas.length; q += 1) if (celulas[q] === SEM && cena.reservas[q] === 0) celulas[q] = ROCHA
    return pisoNasClareiras(cena, celulas, [0, 0, cena.L / CELULAS, cena.A / CELULAS])
  })
}

/** O que acabou de abrir é só uma fresta? A maior parte das células novas fica longe de onde a ficha cabe. */
export function soFresta(antes: CenaDaCaverna, depois: CenaDaCaverna): boolean {
  const { L, A, celulas } = depois
  const caixa = caixaDasMudancas(depois, antes.celulas, celulas, [0, 0, L / CELULAS, A / CELULAS])
  if (caixa === null) return false
  const cabe = (q: number): boolean => {
    const i = q % L
    if (i < 1 || i > L - 2 || q < L || q >= L * (A - 1)) return false
    for (let v = -L; v <= L; v += L) for (let u = -1; u <= 1; u += 1) if (!ehChaoDePe(celulas[q + v + u])) return false
    return true
  }
  let [novas, largas] = [0, 0]
  cadaCelula(depois, caixa, (q) => {
    if (ehAberta(antes.celulas[q]) || !ehAberta(celulas[q])) return
    novas += 1
    if ([0, 1, -1, L, -L, L + 1, L - 1, 1 - L, -L - 1].some((d) => cabe(q + d))) largas += 1
  })
  return largas * 2 < novas
}

/**
 * O contorno vira um salão, com colunas de rocha no meio. `sorteio` é um número deste gesto: ele só escolhe onde as colunas
 * nascem e não fica gravado em lugar nenhum.
 */
export function porSalao(cena: CenaDaCaverna, contorno: readonly Ponto[], colunas: ColunasDoSalao, sorteio: number): GestoFeito {
  const p = enxugar(contorno, 0.25)
  if (p.length < 3) return nada(cena, 'Contorne um lugar maior.')
  const caixa = alargar(caixaDosPontos(p), 1)
  if ((caixa[2] - caixa[0]) * (caixa[3] - caixa[1]) < MENOR_SALAO) return nada(cena, 'Contorne um lugar maior.')
  const pegada: number[] = []
  const r = refazer(cena, (celulas) => {
    cadaCelula(cena, caixa, (q, x, y) => {
      if (!dentroDoContorno(p, ...tremido(cena, x, y))) return
      abre(cena, celulas, q)
      if (!naoEscreve(cena.reservas[q])) pegada.push(q)
    })
    porColunas(cena, celulas, caixa, CHANCE_DA_COLUNA[colunas], sorteio)
    return arrematar(cena, celulas, caixa)
  })
  return r.caixa === null ? nada(cena, 'Aqui já está tudo cavado.') : { ...avisarSolto(cena, r), parte: { que: 'salao', celulas: pegada.filter((q) => ehAberta(r.cena.celulas[q])) } }
}

/** Só nasce coluna com volta inteira de chão em redor, e só onde este gesto abriu. */
function porColunas(cena: CenaDaCaverna, celulas: Uint8Array, caixa: Caixa, chance: number, sorteio: number): void {
  if (chance === 0) return
  const { L, A } = cena
  const em = (x: number, y: number): number => celulas[Math.floor(y * CELULAS) * L + Math.floor(x * CELULAS)]
  const passo = PASSO_DAS_COLUNAS
  for (let j = Math.floor(caixa[1] / passo); j <= caixa[3] / passo; j += 1) {
    for (let i = Math.floor(caixa[0] / passo); i <= caixa[2] / passo; i += 1) {
      if (sorte(sorteio, i, j, 61) > chance) continue
      const raio = 0.7 + sorte(sorteio, i, j, 62) ** 1.6 * 1.7
      const [x, y] = [(i + 0.2 + sorte(sorteio, i, j, 63) * 0.6) * passo, (j + 0.2 + sorte(sorteio, i, j, 64) * 0.6) * passo]
      const folga = raio + 1.8
      if (x - folga < 0 || y - folga < 0 || x + folga > L / CELULAS || y + folga > A / CELULAS) continue
      let cabe = !cena.fichas.some((f) => comprimento(f.x - x, f.y - y) < raio * 1.4 + f.raio)
      for (let a = 0; a < 40 && cabe; a += 1) for (const d of [raio + 0.9, folga]) if (em(x + Math.cos(a * 0.157) * d, y + Math.sin(a * 0.157) * d) !== CHAO) cabe = false
      const coluna: number[] = []
      cadaCelula(cena, [x - raio * 1.4, y - raio * 1.4, x + raio * 1.4, y + raio * 1.4], (q, u, v) => {
        if (comprimento(u - x, v - y) > raio * (1 + vivo(u, v) * 0.35)) return
        if (ehAberta(cena.celulas[q]) || cena.reservas[q] !== 0) cabe = false
        coluna.push(q)
      })
      if (cabe) for (const q of coluna) celulas[q] = ROCHA
    }
  }
}

/** As células de um túnel que passa por estes pontos. */
export function pegadaDoTunel(cena: Pick<CenaDaCaverna, 'L' | 'A' | 'irregular'>, pontos: readonly Ponto[], largura: number, f: (q: number) => void): Caixa {
  const linha = curva(pontos, 0.6)
  const alcance = largura * 0.7 + 0.2
  cadaTrecho(cena, linha, alcance, (q, x, y, d) => {
    if (d <= alcance && d < (largura / 2) * (1.12 + ruido(x * 0.3 + 90, y * 0.3) * 0.45 * cena.irregular) + vivo(x, y) * 0.12 * cena.irregular) f(q)
  })
  miolo(cena, linha, f)
  return alargar(caixaDosPontos(linha), alcance + 1)
}

/** Um túnel com curva. A largura respira pelo caminho, e a ficha passa por ele inteiro. */
export function porTunel(cena: CenaDaCaverna, pontos: readonly Ponto[], largura = 2.5): GestoFeito {
  const enxuto = enxugar(pontos, 0.5)
  if (enxuto.length < 2 || tamanhoDaLinha(enxuto) < 1) return nada(cena, 'Puxe o túnel um pouco mais.')
  const pegada = new Set<number>()
  const r = refazer(cena, (celulas) => arrematar(cena, celulas, pegadaDoTunel(cena, enxuto, largura, (q) => {
    abre(cena, celulas, q)
    if (!naoEscreve(cena.reservas[q])) pegada.add(q)
  })))
  return r.caixa === null ? nada(cena, 'Aqui já está tudo cavado.') : { ...avisarSolto(cena, r), parte: { que: 'tunel', celulas: [...pegada], linha: enxuto, largura } }
}

const comAberta = new WeakMap<Uint8Array, boolean>()
/** Já havia alguma coisa cavada? A prévia pergunta a cada quadro, sempre sobre a mesma malha. */
function temAlgoAberto(celulas: Uint8Array): boolean {
  let tem = comAberta.get(celulas)
  if (tem === undefined) comAberta.set(celulas, (tem = celulas.some((c) => ehAberta(c))))
  return tem
}

/** O que acabou de nascer encosta em alguma coisa que já existia? Solto, só avisa: pode ser um salão secreto. */
function avisarSolto(antes: CenaDaCaverna, r: GestoFeito): GestoFeito {
  if (r.caixa === null) return r
  const { L, A, celulas } = r.cena
  const jaHavia = (q: number): boolean => ehAberta(celulas[q]) && ehAberta(antes.celulas[q])
  // Quem encosta no que já existia tem uma célula nova ao lado de uma velha: basta olhar o que abriu, e não o mapa todo.
  let encosta = false
  cadaCelula(r.cena, r.caixa, (q) => {
    if (encosta || !ehAberta(celulas[q]) || ehAberta(antes.celulas[q])) return
    const i = q % L
    encosta = (i > 0 && jaHavia(q - 1)) || (i < L - 1 && jaHavia(q + 1)) || (q >= L && jaHavia(q - L)) || (q < L * (A - 1) && jaHavia(q + L))
  })
  return encosta || !temAlgoAberto(antes.celulas) ? r : { ...r, aviso: 'Não está ligado a nada. Puxe um túnel até ele.' }
}
