/**
 * A CENA DA CAVERNA PARA PINTAR: a mesma forma no editor e na tela da jogadora. Diz também o que mudou de uma para outra, para
 * repintar só aquele pedaço. Pura.
 */
import type { Caixa } from '../../regras/cidade/contas'
import { CELULAS, LADO_DO_BLOCO, chaveDoBloco, lerBlocos, lugarDoBloco, type MedidaDaMalha } from '../../regras/caverna/malha'
import { alargar, juntar } from '../../regras/caverna/ruido'
import type { SalaEmCelulas } from '../../regras/caverna/salas'
import type { AparenciaDaCaverna, BlocoDaCaverna } from '../../types/mapa/caverna'

export interface CavernaParaPintar extends MedidaDaMalha {
  /** Px de mundo por quadrado. */
  readonly grade: number
  readonly blocos: readonly BlocoDaCaverna[]
  /** O que vale onde não há bloco: SEM no mapa do mestre, DESCONHECIDA no da jogadora. */
  readonly falta: number
  readonly grao: number
  readonly aparencia: AparenciaDaCaverna
  readonly salas: readonly SalaEmCelulas[]
}

const EM_QUADRADOS = LADO_DO_BLOCO / CELULAS
/** Quanto a sombra da rocha passa de onde ela acaba, em quadrados. */
const SOBRA = 4

/** Onde há caverna, em quadrados, já com a sombra em volta; `null` = em lugar nenhum. */
export function caixaDaCaverna({ blocos }: Pick<CavernaParaPintar, 'blocos'>): Caixa | null {
  let caixa: Caixa | null = null
  for (const { id } of blocos) {
    const lugar = lugarDoBloco(id)
    if (lugar !== null) caixa = juntar(caixa, [lugar[0] * EM_QUADRADOS, lugar[1] * EM_QUADRADOS, (lugar[0] + 1) * EM_QUADRADOS, (lugar[1] + 1) * EM_QUADRADOS])
  }
  return caixa === null ? null : alargar(caixa, SOBRA)
}

/** Onde as células de um bloco mudaram, em quadrados. Bloco que nasce ou some muda inteiro. */
function caixaDoBloco(coluna: number, linha: number, a: Uint8Array | undefined, b: Uint8Array | undefined, falta: number): Caixa | null {
  let [i0, j0, i1, j1] = [LADO_DO_BLOCO, LADO_DO_BLOCO, -1, -1]
  for (let q = 0; q < LADO_DO_BLOCO * LADO_DO_BLOCO; q += 1) {
    if ((a?.[q] ?? falta) === (b?.[q] ?? falta)) continue
    const i = q % LADO_DO_BLOCO
    const j = (q - i) / LADO_DO_BLOCO
    i0 = Math.min(i0, i)
    i1 = Math.max(i1, i)
    j0 = Math.min(j0, j)
    j1 = j
  }
  const [x, y] = [coluna * EM_QUADRADOS, linha * EM_QUADRADOS]
  return i1 < 0 ? null : [x + i0 / CELULAS, y + j0 / CELULAS, x + (i1 + 1) / CELULAS, y + (j1 + 1) / CELULAS]
}

const mesmaSala = (a: SalaEmCelulas, b: SalaEmCelulas): boolean => a === b || (a.contorno.length === b.contorno.length && a.contorno.every(([x, y], k) => x === b.contorno[k][0] && y === b.contorno[k][1]))
const caixaDaSala = ({ i0, j0, w, h }: SalaEmCelulas): Caixa => [i0 / CELULAS, j0 / CELULAS, (i0 + w) / CELULAS, (j0 + h) / CELULAS]

export interface MudouNaCaverna {
  readonly sujas: readonly Caixa[]
  /** Mudou a aparência ou o sorteio: o relevo é o mesmo, e a pintura inteira é outra. */
  readonly cara: boolean
  readonly blocos: readonly BlocoDaCaverna[]
  readonly sairam: readonly string[]
  readonly salas: boolean
}

/** A aparência que a pintura lê. O escuro é da luz (`pixi/luz/escuroDaCaverna.ts`): mexer nele não repinta pedra nenhuma. */
const daPintura = (aparencia: AparenciaDaCaverna): string => JSON.stringify({ ...aparencia, escuro: undefined, corDoEscuro: undefined })

/** O que mudou entre duas cenas; `null` = é outra caverna, tudo se refaz. */
export function oQueMudou(antes: CavernaParaPintar, depois: CavernaParaPintar): MudouNaCaverna | null {
  if (antes.L !== depois.L || antes.A !== depois.A || antes.grade !== depois.grade || antes.falta !== depois.falta) return null
  const sujas: Caixa[] = []
  const blocos: BlocoDaCaverna[] = []
  const sairam: string[] = []
  if (antes.blocos !== depois.blocos) {
    const [a, b] = [lerBlocos(antes.blocos, antes.falta).blocos, lerBlocos(depois.blocos, depois.falta).blocos]
    const conferir = (bloco: BlocoDaCaverna): void => {
      const lugar = lugarDoBloco(bloco.id)
      if (lugar === null) return
      const chave = chaveDoBloco(...lugar)
      const caixa = caixaDoBloco(...lugar, a.get(chave)?.celulas, b.get(chave)?.celulas, depois.falta)
      if (caixa !== null) sujas.push(caixa)
    }
    // Pelo texto, e não pela identidade: o recorte da jogadora chega sempre com objetos novos.
    const velhos = new Map(antes.blocos.map((v) => [v.id, v]))
    for (const bloco of depois.blocos) {
      const velho = velhos.get(bloco.id)
      velhos.delete(bloco.id)
      if (velho === bloco || velho?.p === bloco.p) continue
      blocos.push(bloco)
      conferir(bloco)
    }
    for (const velho of velhos.values()) {
      sairam.push(velho.id)
      conferir(velho)
    }
  }
  const trocadas = antes.salas === depois.salas ? [] : [...antes.salas.filter((s) => !depois.salas.some((t) => mesmaSala(s, t))), ...depois.salas.filter((s) => !antes.salas.some((t) => mesmaSala(s, t)))]
  sujas.push(...trocadas.map(caixaDaSala))
  const cara = antes.grao !== depois.grao || (antes.aparencia !== depois.aparencia && daPintura(antes.aparencia) !== daPintura(depois.aparencia))
  return { sujas, cara, blocos, sairam, salas: trocadas.length > 0 }
}

export const nadaMudou = ({ cara, blocos, sairam, salas }: MudouNaCaverna): boolean => !cara && !salas && blocos.length === 0 && sairam.length === 0
