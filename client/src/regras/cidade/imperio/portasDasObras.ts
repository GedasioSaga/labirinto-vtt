/**
 * AS PORTAS DOS MONUMENTOS (P57): cada prédio ganha uma porta de verdade no maior trecho de parede com chão livre na frente, de
 * preferência virado para a frente do monumento; o prédio grande ganha duas, e o que fecha um pátio abre também para ele. Nascem fechadas
 * e destrancadas. A porta que o mestre apagou não renasce enquanto o prédio for o mesmo, e o vão dela vira parede. Pura.
 */
import type { MapData, Wall } from '../../../types/map'
import type { ObraDaCapital } from '../../../types/mapa/cidade'
import type { MonumentoDoMapa } from '../../../types/mapa/imperio'
import { Blocos, caixaDosPontos, comprimento, dentroDoContorno, distanciaAoTrecho, numeroDoTexto, type Ponto } from '../contas'
import { cantosDoMonumento } from './obstaculos'
import { gruposDePredios, partesDePe, type ParteDePe, type TrechoDaObra } from './obrasDePe'

const PREFIXO = 'porta-obra-'
export const ehPortaDeObra = (id: string): boolean => id.startsWith(PREFIXO)

const [PORTA, PORTA_LARGA, SOBRA_NA_PAREDE] = [1.6, 2.4, 0.7]
/** Acima desta área, em casas da grade, o prédio tem duas portas. */
const PREDIO_GRANDE = 300
const VIRADA_PARA_A_FRENTE = 14
/** Do lado de fora do terreno do monumento pode nascer uma casa encostada: a porta só abre para lá quando não há outro jeito. */
const PARA_O_VIZINHO = 40
const [PASSO, EM_VOLTA] = [0.5, 3]

/** O chão de um monumento em quadradinhos: onde há prédio ou pedra, e onde se chega a pé vindo de fora. */
function chaoDoMonumento(m: MonumentoDoMapa, partes: readonly ParteDePe[]): { readonly alcanca: (p: Ponto) => boolean; readonly livre: (p: Ponto) => boolean; readonly entrar: (p: Ponto) => void } {
  const raio = comprimento(m.w, m.d) / 2 + EM_VOLTA
  const lado = Math.ceil((raio * 2) / PASSO)
  const [ox, oy] = [m.x - raio, m.y - raio]
  const casas = new Uint8Array(lado * lado)
  const de = ([x, y]: Ponto): number => {
    const [i, j] = [Math.floor((x - ox) / PASSO), Math.floor((y - oy) / PASSO)]
    return i < 0 || j < 0 || i >= lado || j >= lado ? -1 : j * lado + i
  }
  for (const { contorno } of partes) {
    const [xs, ys] = [contorno.map((p) => p[0]), contorno.map((p) => p[1])]
    for (let y = Math.max(oy, Math.min(...ys)); y <= Math.max(...ys) && y < oy + raio * 2; y += PASSO) for (let x = Math.max(ox, Math.min(...xs)); x <= Math.max(...xs) && x < ox + raio * 2; x += PASSO) {
      const q = de([x, y])
      if (q >= 0 && dentroDoContorno(contorno, x, y)) casas[q] = 1
    }
  }
  const espalhar = (fila: number[]): void => {
    while (fila.length > 0) {
      const q = fila.pop() ?? 0
      const i = q % lado
      for (const v of [i > 0 ? q - 1 : -1, i < lado - 1 ? q + 1 : -1, q - lado, q + lado]) {
        if (v < 0 || v >= casas.length || casas[v] !== 0) continue
        casas[v] = 2
        fila.push(v)
      }
    }
  }
  espalhar([0])
  return {
    alcanca: (p) => casas[de(p)] === 2,
    livre: (p) => casas[de(p)] !== 1,
    entrar: (p) => { const q = de(p); if (q >= 0 && casas[q] === 0) { casas[q] = 2; espalhar([q]) } },
  }
}

interface Candidata { readonly meio: Ponto; readonly trecho: TrechoDaObra; readonly vale: number; readonly largura: number }

const medida = ({ a, b }: TrechoDaObra): number => comprimento(b[0] - a[0], b[1] - a[1])
const andar = ([x, y]: Ponto, [fx, fy]: Ponto, s: number): Ponto => [x + fx * s, y + fy * s]
const areaDe = (P: readonly Ponto[]): number => Math.abs(P.reduce((s, [x, y], i) => { const [bx, by] = P[(i + 1) % P.length]; return s + x * by - bx * y }, 0)) / 2

function aPorta({ meio: [x, y], trecho: { a, b }, largura }: Candidata, grade: number): Wall {
  const longo = comprimento(b[0] - a[0], b[1] - a[1])
  const [ux, uy] = [((b[0] - a[0]) / longo) * (largura / 2), ((b[1] - a[1]) / longo) * (largura / 2)]
  const emPx = (v: number): number => Math.round(v * grade * 10) / 10
  const id = `${PREFIXO}${numeroDoTexto(`${x.toFixed(1)}|${y.toFixed(1)}`).toString(36)}`
  return { id, x1: emPx(x - ux), y1: emPx(y - uy), x2: emPx(x + ux), y2: emPx(y + uy), blocksLight: true, blocksMove: true, door: { open: false, locked: false, kind: largura === PORTA ? 'normal' : 'double' } }
}

/** As paredes sem as portas dos monumentos: o que sai com a cidade, e o que não barra casa nem rua, porque o monumento já barra. */
export const semAsPortasDasObras = (walls: Wall[]): Wall[] => (walls.some((w) => ehPortaDeObra(w.id)) ? walls.filter((w) => !ehPortaDeObra(w.id)) : walls)

/** A porta a mais que isto da parede, em casas, não é dela. */
const NA_PAREDE = 0.35
const paredesDosPredios = new WeakMap<readonly ObraDaCapital[], Blocos<TrechoDaObra>>()
/** Os ids das portas que não estão mais em parede de prédio nenhum destas obras: o prédio delas saiu do mapa de quem olha. */
export function portasSemPredio(walls: readonly Wall[], obras: readonly ObraDaCapital[], grade: number): string[] {
  const portas = walls.filter((w) => ehPortaDeObra(w.id))
  if (portas.length === 0) return []
  let paredes = paredesDosPredios.get(obras)
  if (paredes === undefined) {
    paredes = new Blocos<TrechoDaObra>(16)
    for (const { feitio, trechos } of partesDePe(obras, [])) if (feitio === 'predio') for (const t of trechos) paredes.por(caixaDosPontos([t.a, t.b], NA_PAREDE), t)
    paredesDosPredios.set(obras, paredes)
  }
  const dePe = paredes
  return portas.flatMap((w) => {
    const [x, y] = [(w.x1 + w.x2) / 2 / grade, (w.y1 + w.y2) / 2 / grade]
    return dePe.perto([x, y, x, y]).some(({ a, b }) => distanciaAoTrecho(x, y, a[0], a[1], b[0], b[1]) <= NA_PAREDE) ? [] : [w.id]
  })
}

export interface PortaPedida {
  readonly porta: Wall
  readonly pilhas: readonly ObraDaCapital[]
}

/** As portas que estes monumentos pedem, com as partes do prédio de cada uma. */
export function portasPedidas(obras: readonly ObraDaCapital[], monumentos: readonly MonumentoDoMapa[], grade: number): readonly PortaPedida[] {
  const partes = partesDePe(obras, [])
  const grupos = gruposDePredios(partes)
  return monumentos.flatMap((m) => {
    const [terreno, cantos] = [cantosDoMonumento(m), cantosDoMonumento(m, 1)]
    const dele = partes.filter(({ contorno: [[x, y]] }) => dentroDoContorno(cantos, x, y))
    const chao = chaoDoMonumento(m, dele)
    const frente: Ponto = [-Math.sin(m.giro), Math.cos(m.giro)]
    const meus = grupos.filter((g) => dele.includes(g[0])).map((grupo) => {
      const area = grupo.reduce((s, p) => s + areaDe(p.contorno), 0)
      const largura = area > PREDIO_GRANDE / 4 ? PORTA_LARGA : PORTA
      const candidatas = grupo.flatMap((p) => p.trechos).flatMap((trecho): Candidata[] => {
        const longo = medida(trecho)
        if (longo < largura + SOBRA_NA_PAREDE) return []
        // Do meio para as pontas: a primeira com o chão livre na frente é a deste trecho.
        const folga = (longo - largura - SOBRA_NA_PAREDE) / 2
        for (let k = 0; Math.ceil(k / 2) * PASSO <= folga; k += 1) {
          const s = 0.5 + ((k % 2 === 0 ? 1 : -1) * Math.ceil(k / 2) * PASSO) / longo
          const meio: Ponto = [trecho.a[0] + (trecho.b[0] - trecho.a[0]) * s, trecho.a[1] + (trecho.b[1] - trecho.a[1]) * s]
          const naFrente = [0.8, 1.2, 1.4, 2].map((longe) => andar(meio, trecho.fora, longe))
          // O quadradinho arredonda: na viela entre dois prédios quem decide é o contorno.
          if (!naFrente.every((p) => chao.livre(p) && !dele.some(({ contorno }) => dentroDoContorno(contorno, p[0], p[1])))) continue
          const virada = trecho.fora[0] * frente[0] + trecho.fora[1] * frente[1]
          const naBeira = virada <= 0.7 && !dentroDoContorno(terreno, ...andar(meio, trecho.fora, 1.6))
          return [{ meio, trecho, largura, vale: Math.min(longo, 12) + (virada > 0.7 ? VIRADA_PARA_A_FRENTE : 0) - (naBeira ? PARA_O_VIZINHO : 0) }]
        }
        return []
      }).sort((a, b) => b.vale - a.vale)
      return { grupo, area, candidatas }
    })
    const chega = (c: Candidata): boolean => chao.alcanca(andar(c.meio, c.trecho.fora, 1.4))
    const temEntrada = ({ candidatas }: (typeof meus)[number]): boolean => candidatas.some((c) => c.vale > 0 && chega(c))
    // Quem já tem por onde entrar vem antes: a porta dele para o pátio é a entrada de quem só dá para lá.
    return [...meus.filter(temEntrada), ...meus.filter((g) => !temEntrada(g))].flatMap(({ grupo, area, candidatas }) => {
      const primeira = candidatas.find((c) => c.vale > 0 && chega(c)) ?? candidatas.find(chega) ?? candidatas[0]
      if (primeira === undefined) return []
      const escolhidas = [primeira]
      // O pátio que só se alcança por dentro ganha a sua, e o chão dele passa a valer para os prédios seguintes.
      const doPatio = chega(primeira) ? candidatas.find((c) => c.vale > 0 && !chega(c)) : undefined
      if (doPatio !== undefined) {
        escolhidas.push(doPatio)
        chao.entrar(andar(doPatio.meio, doPatio.trecho.fora, 1.4))
      } else if (area > PREDIO_GRANDE) {
        const outra = candidatas.find((c) => c.vale > 0 && chega(c) && c.trecho.fora[0] * primeira.trecho.fora[0] + c.trecho.fora[1] * primeira.trecho.fora[1] < 0)
        if (outra !== undefined) escolhidas.push(outra)
      }
      const pilhas = grupo.map((p) => p.pilha)
      return escolhidas.map((c) => ({ porta: aPorta(c, grade), pilhas }))
    })
  })
}

/**
 * O mapa com as portas do que está de pé agora. `antes` = as obras que o mapa já tinha: a porta que falta nelas foi o mestre que tirou.
 * `contadas` = as portas que o worker já contou para estas obras; ausente = conta aqui.
 */
export function comAsPortasDasObras(map: MapData, antes: readonly ObraDaCapital[] = [], contadas?: readonly PortaPedida[]): MapData {
  const { cidade } = map
  const obras = cidade?.obras ?? []
  if (obras === antes || (obras.length === 0 && antes.length === 0)) return map
  const jaEstavam = new Set(antes)
  if (obras.length === antes.length && obras.every((o) => jaEstavam.has(o))) return map
  const pedidas = contadas ?? portasPedidas(obras, cidade?.monumentos ?? [], cidade?.grade ?? map.grid)
  const ids = new Set(pedidas.map(({ porta }) => porta.id))
  const doMapa = new Set(map.walls.map((w) => w.id))
  const novas = pedidas.filter(({ porta, pilhas }) => !doMapa.has(porta.id) && !pilhas.every((p) => jaEstavam.has(p))).map(({ porta }) => porta)
  const ficam = map.walls.filter((w) => !ehPortaDeObra(w.id) || ids.has(w.id))
  return novas.length === 0 && ficam.length === map.walls.length ? map : { ...map, walls: [...ficam, ...novas] }
}
