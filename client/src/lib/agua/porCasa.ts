import type { Agua, RecorteDaAgua, RegionPoint } from '../../types/map'
import { type Aneis, indiceGuardado } from './aneis'
import { chavesDasCelulas } from './celulasDoRecorte'
import { larguraDoRio } from './dados'
import { curvaGuardada } from './forma'

/**
 * A ÁGUA REPARTIDA PELAS CASAS (22/12/2026). A busca do passo em batalha (`regras/movimento/aguaEVao.ts`) pergunta "este
 * ponto está na água?" centenas de milhares de vezes por arrasto, e cada pergunta media a água inteira: num mapa grande
 * a prévia parava a tela por segundos. Aqui cada casa da grade guarda só os trechos da água que chegam nela. A resposta
 * é a de `pontoNaAgua` (mestre) e a de `pontoNoRecorte` (jogadora) sem o trecho seco da comporta, que é de quem chama;
 * a casa longe da água responde sem conta nenhuma.
 */
export interface AguaPorCasa {
  /** `false` = nenhum ponto da casa (coluna, linha) está na água. */
  naCasa: (col: number, lin: number) => boolean
  /** O ponto (px de mundo) está na água? A distância ao longo do rio até ali (px; no lago e no mar, 0); `null` = fora dela. */
  medida: (x: number, y: number) => number | null
}

/** Folga da caixa de cada trecho, em px: a conta da borda da casa não perde um trecho por arredondamento. */
const FOLGA_DA_CAIXA_PX = 1e-3
/** Colunas por linha na chave da casa: passa de qualquer mapa, e a casa de fora dele (coluna negativa) não repete chave. */
const COLUNAS_NA_CHAVE = 2 ** 20

export function chaveDaCasaDaAgua(col: number, lin: number): number {
  return lin * COLUNAS_NA_CHAVE + col
}

/** Trechos retos numa lista só, e os que chegam a até `alcance` px de cada casa (na ordem em que entraram). */
interface TrechosPorCasa {
  /** Quatro números por trecho: de (x, y) até (x, y). */
  xy: number[]
  daCasa: Map<number, number[]>
}

function repartir(tracos: readonly (readonly number[])[], casa: number, alcance: number): TrechosPorCasa {
  const xy: number[] = []
  const daCasa = new Map<number, number[]>()
  const folga = alcance + FOLGA_DA_CAIXA_PX
  for (const traco of tracos) {
    // O traço de um ponto só (a ponta do recorte) entra como um trecho parado nele.
    const ultimo = Math.max(2, traco.length - 2)
    for (let i = 0; i < ultimo && i + 1 < traco.length; i += 2) {
      const [ax, ay] = [traco[i], traco[i + 1]]
      const [bx, by] = i + 3 < traco.length ? [traco[i + 2], traco[i + 3]] : [ax, ay]
      const trecho = xy.length / 4
      xy.push(ax, ay, bx, by)
      const c1 = Math.floor((Math.max(ax, bx) + folga) / casa)
      const l1 = Math.floor((Math.max(ay, by) + folga) / casa)
      for (let lin = Math.floor((Math.min(ay, by) - folga) / casa); lin <= l1; lin += 1) {
        for (let col = Math.floor((Math.min(ax, bx) - folga) / casa); col <= c1; col += 1) {
          const chave = chaveDaCasaDaAgua(col, lin)
          const lista = daCasa.get(chave)
          if (lista === undefined) daCasa.set(chave, [trecho])
          else lista.push(trecho)
        }
      }
    }
  }
  return { xy, daCasa }
}

/** O rio: o traço mais perto do ponto, a até a meia largura (a conta de `pontoMaisPerto`, só com os trechos da casa). */
function rioPorCasa(tracos: readonly { s0: number; pontos: readonly number[] }[], meia: number, casa: number): AguaPorCasa {
  const { xy, daCasa } = repartir(tracos.map((t) => t.pontos), casa, meia)
  // Onde cada trecho começa, ao longo do rio.
  const inicio: number[] = []
  for (const { s0, pontos } of tracos) {
    let s = s0
    for (let i = 0; i < Math.max(2, pontos.length - 2) && i + 1 < pontos.length; i += 2) {
      inicio.push(s)
      if (i + 3 < pontos.length) s += Math.hypot(pontos[i + 2] - pontos[i], pontos[i + 3] - pontos[i + 1])
    }
  }
  return {
    naCasa: (col, lin) => daCasa.has(chaveDaCasaDaAgua(col, lin)),
    medida: (x, y) => {
      const lista = daCasa.get(chaveDaCasaDaAgua(Math.floor(x / casa), Math.floor(y / casa)))
      if (lista === undefined) return null
      let menor = Infinity
      let s = 0
      for (const trecho of lista) {
        const k = trecho * 4
        const vx = xy[k + 2] - xy[k]
        const vy = xy[k + 3] - xy[k + 1]
        const l2 = vx * vx + vy * vy
        const t = l2 > 0 ? Math.min(1, Math.max(0, ((x - xy[k]) * vx + (y - xy[k + 1]) * vy) / l2)) : 0
        const dx = x - xy[k] - vx * t
        const dy = y - xy[k + 1] - vy * t
        const d2 = dx * dx + dy * dy
        if (d2 >= menor) continue
        menor = d2
        s = inicio[trecho] + Math.sqrt(l2) * t
      }
      return Math.sqrt(menor) <= meia ? s : null
    },
  }
}

/**
 * Em cima da borda, o contorno do mestre (`dentroDoContorno`) conta a de cima e a da esquerda como água, e as outras
 * duas como terra: é o ponto um triz para baixo e para a direita. A jogadora pergunta esse mesmo ponto, senão a prévia
 * passava pela quina do lago reto na grade e o host dava a volta. O mestre também pergunta por ele: a pose encostada na
 * beira cai em cima do traço, e o último bit da conta decidia para um lado aqui e para o outro lá.
 */
const TRIZ_DA_BORDA_PX = 1e-3

/** O lago e o mar do mestre: dentro do contorno, par ou ímpar (`dentroDoContorno`), só com os trechos da linha do ponto. A terra (`Agua.ilhas`) e a areia pintada (`Agua.bancos`) ficam de fora. */
function contornoPorCasa(xy: readonly number[], casa: number, bancos: Aneis | undefined, ilhas: Aneis | undefined): AguaPorCasa {
  const n = xy.length / 2
  const daLinha = new Map<number, number[]>()
  // O contorno fecha: o último ponto volta ao primeiro.
  const { daCasa } = repartir([xy, ...(bancos ?? []), ...(ilhas ?? [])].map((anel) => [...anel, anel[0], anel[1]]), casa, 0)
  const areia = bancos === undefined ? null : indiceGuardado(bancos, casa)
  const terra = ilhas === undefined ? null : indiceGuardado(ilhas, casa)
  for (let i = 0, j = n - 1; i < n; j = i, i += 1) {
    const l1 = Math.floor(Math.max(xy[i * 2 + 1], xy[j * 2 + 1]) / casa)
    for (let lin = Math.floor(Math.min(xy[i * 2 + 1], xy[j * 2 + 1]) / casa); lin <= l1; lin += 1) {
      const lista = daLinha.get(lin)
      if (lista === undefined) daLinha.set(lin, [i])
      else lista.push(i)
    }
  }
  const dentro = (x: number, y: number): boolean => {
    let sim = false
    for (const i of daLinha.get(Math.floor(y / casa)) ?? []) {
      const j = i === 0 ? n - 1 : i - 1
      const yi = xy[i * 2 + 1]
      const yj = xy[j * 2 + 1]
      if (yi > y !== yj > y && x < ((xy[j * 2] - xy[i * 2]) * (y - yi)) / (yj - yi) + xy[i * 2]) sim = !sim
    }
    return sim && terra?.dentro(x, y) !== true && areia?.dentro(x, y) !== true
  }
  return {
    // Casa sem beira dentro é toda água ou toda terra: o meio dela responde.
    naCasa: (col, lin) => daCasa.has(chaveDaCasaDaAgua(col, lin)) || dentro((col + 0.5) * casa, (lin + 0.5) * casa),
    medida: (x, y) => (dentro(x + TRIZ_DA_BORDA_PX, y + TRIZ_DA_BORDA_PX) ? 0 : null),
  }
}

/** Dois trechos da margem a esta diferença de distância do ponto empatam (erro de arredondamento). */
const EMPATE_DA_MARGEM_PX = 1e-6
/**
 * O lago e o mar da jogadora: as células que ela conhece com água, menos a terra da casa da beira. Nessa casa vale o lado
 * da margem conhecida mais perto, a até uma diagonal de casa (a água fica do lado positivo de quem anda na margem:
 * `areaComSinal`, `aneis.ts`). Sem margem perto, a célula é toda água.
 */
function celulasPorCasa({ celula, celulas, faixas, margens }: RecorteDaAgua, casa: number): AguaPorCasa {
  const molhadas = new Set<number>()
  for (const texto of chavesDasCelulas({ celulas, faixas })) {
    const [col, lin] = texto.split(',').map(Number)
    molhadas.add(chaveDaCasaDaAgua(col, lin))
  }
  const alcance = celula * Math.SQRT2
  const { xy, daCasa } = repartir(margens ?? [], celula, alcance)
  // Medido uma vez: a prévia do passo em batalha pergunta milhares de pontos por arrasto, e a raiz de cada trecho pesava nela.
  const comprimentos = Array.from({ length: xy.length / 4 }, (_, i) => Math.hypot(xy[i * 4 + 2] - xy[i * 4], xy[i * 4 + 3] - xy[i * 4 + 1]))
  const naTerra = (chave: number, x: number, y: number): boolean => {
    const lista = daCasa.get(chave)
    if (lista === undefined) return false
    let distancia = alcance
    let afastado: number | null = null
    for (const trecho of lista) {
      const comprimento = comprimentos[trecho]
      if (comprimento === 0) continue
      const k = trecho * 4
      const vx = xy[k + 2] - xy[k]
      const vy = xy[k + 3] - xy[k + 1]
      const px = x - xy[k]
      const py = y - xy[k + 1]
      const t = Math.min(1, Math.max(0, (px * vx + py * vy) / (comprimento * comprimento)))
      const dx = px - vx * t
      const dy = py - vy * t
      const d2 = dx * dx + dy * dy
      // Longe demais para ser o mais perto, ou para empatar com ele: sai antes da raiz.
      const perto = distancia + EMPATE_DA_MARGEM_PX
      if (d2 > perto * perto) continue
      const d = Math.sqrt(d2)
      const lado = (vx * py - vy * px) / comprimento
      // Na quina dois trechos empatam: vale o que está mais de frente para o ponto.
      const empate = Math.abs(d - distancia) < EMPATE_DA_MARGEM_PX
      if (empate && afastado !== null ? Math.abs(lado) <= Math.abs(afastado) : d > distancia) continue
      distancia = d
      afastado = lado
    }
    return afastado !== null && afastado <= 0
  }
  return {
    // A célula do corte é a casa da grade (`aguasParaJogador`); se um dia não for, ninguém é recusado pela casa.
    naCasa: (col, lin) => celula !== casa || molhadas.has(chaveDaCasaDaAgua(col, lin)),
    medida: (x, y) => {
      const chave = chaveDaCasaDaAgua(Math.floor(x / celula), Math.floor(y / celula))
      return molhadas.has(chave) && !naTerra(chave, x + TRIZ_DA_BORDA_PX, y + TRIZ_DA_BORDA_PX) ? 0 : null
    },
  }
}

const SEM_AGUA: AguaPorCasa = { naCasa: () => false, medida: () => null }

function montar(agua: Agua, casa: number): AguaPorCasa {
  if (!(casa > 0)) return SEM_AGUA
  const { recorte } = agua
  const meia = (larguraDoRio(agua) * casa) / 2
  if (recorte !== undefined) {
    if (agua.tipo === 'rio') return rioPorCasa(recorte.trechos ?? [], meia, casa)
    return recorte.celula > 0 ? celulasPorCasa(recorte, casa) : SEM_AGUA
  }
  const curva = curvaGuardada(agua, casa)
  if (agua.tipo === 'rio') return rioPorCasa([{ s0: 0, pontos: curva }], meia, casa)
  return curva.length >= 6 ? contornoPorCasa(curva, casa, agua.bancos, agua.ilhas) : SEM_AGUA
}

/** Guardada pela própria água, como a curva (`curvaGuardada`): a água editada é outro objeto. */
const guardadas = new WeakMap<Agua, { casa: number; porCasa: AguaPorCasa }>()

/** A água inteira do mestre, ou a cortada que a jogadora recebeu (`Agua.recorte`), repartida pelas casas de `casa` px. */
export function aguaPorCasa(agua: Agua, casa: number): AguaPorCasa {
  const guardada = guardadas.get(agua)
  if (guardada !== undefined && guardada.casa === casa) return guardada.porCasa
  const porCasa = montar(agua, casa)
  guardadas.set(agua, { casa, porCasa })
  return porCasa
}

/** Sobra em volta do trecho, em px: a amostra em cima da linha da grade pode cair na casa do outro lado por arredondamento. */
const FOLGA_DO_TRECHO_PX = 1e-6

/** Guardada pela própria lista, como a de cada água: a lista editada é outra. */
const listasGuardadas = new WeakMap<readonly Agua[], { casa: number; temAgua: Map<number, boolean> }>()

/**
 * Alguma casa por onde o trecho passa tem água, de qualquer piso, barrando ou não? `false` = o trecho é seco, e a prova da
 * água (`regra.ts`) nem precisa amostrá-lo: é o caso de quase todo passo da busca em batalha.
 */
export function trechoPertoDaAgua(aguas: readonly Agua[], casa: number): (de: RegionPoint, ate: RegionPoint) => boolean {
  if (!(casa > 0)) return () => true
  let guardada = listasGuardadas.get(aguas)
  if (guardada === undefined || guardada.casa !== casa) {
    guardada = { casa, temAgua: new Map() }
    listasGuardadas.set(aguas, guardada)
  }
  const { temAgua } = guardada
  return (de, ate) => {
    const c1 = Math.floor((Math.max(de.x, ate.x) + FOLGA_DO_TRECHO_PX) / casa)
    const l1 = Math.floor((Math.max(de.y, ate.y) + FOLGA_DO_TRECHO_PX) / casa)
    for (let lin = Math.floor((Math.min(de.y, ate.y) - FOLGA_DO_TRECHO_PX) / casa); lin <= l1; lin += 1) {
      for (let col = Math.floor((Math.min(de.x, ate.x) - FOLGA_DO_TRECHO_PX) / casa); col <= c1; col += 1) {
        const chave = chaveDaCasaDaAgua(col, lin)
        let tem = temAgua.get(chave)
        if (tem === undefined) {
          tem = aguas.some((agua) => aguaPorCasa(agua, casa).naCasa(col, lin))
          temAgua.set(chave, tem)
        }
        if (tem) return true
      }
    }
    return false
  }
}
