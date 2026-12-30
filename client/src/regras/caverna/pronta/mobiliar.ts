/** OS MÓVEIS DA CAVERNA PRONTA: luz e objeto só em chão firme, com a distância da parede que cada um pede e longe do que já foi posto. Pura. */
import type { TipoMobilia } from '../../../types/map'
import { comprimento, mistura, type Ponto } from '../../cidade/contas'
import { ligacoesDoPiso } from '../ligacoes'
import type { TipoDeLuz } from '../luzDaCaverna'
import { CHAO, ehAberta } from '../malha'
import { naFaixa } from '../../relevo/medidas'
import { andares, type Andares } from './acesso'
import { SECA, celulaDaObra, codigoEm, luz, peca, quantos, type MedidaDaPeca, type Obra } from './obra'

interface Lugar {
  /** De quanto a quanto da parede mais perto, em quadrados. */
  readonly perto?: readonly [number, number]
  /** Longe do que já foi posto. */
  readonly folga?: number
}
export type PedidoDeMovel = Lugar & ({ readonly luz: TipoDeLuz; readonly tamanho?: number } | { readonly peca: TipoMobilia; readonly medida?: MedidaDaPeca })

interface Salao {
  readonly x: number
  readonly y: number
  readonly r: number
  readonly achata: number
}

const TENTATIVAS = 60
const NA_BEIRA = [0.7, 2.2] as const // as const: é um par

/** A distância até a rocha mais perto, em 12 rumos; até 9. */
function ateAParede(obra: Obra, x: number, y: number): number {
  let d = 9
  for (let a = 0; a < 12; a += 1) for (let t = 0.5; t < d; t += 0.5) if (!ehAberta(codigoEm(obra, x + Math.cos(a * 0.5236) * t, y + Math.sin(a * 0.5236) * t))) d = t
  return d
}

function livre(obra: Obra, x: number, y: number, folga: number): boolean {
  if (obra.postas.some((o) => comprimento(o.x - x, o.y - y) <= folga)) return false
  const [ox, oy] = obra.canto
  return ligacoesDoPiso(obra.map, obra.piso).every(({ a, b, largura }) => {
    const [s, v, l] = naFaixa(a, b, x + ox, y + oy)
    return Math.abs(v) > largura / 2 + 0.7 || s < -1.3 || s > l + 1.3
  })
}

/** Põe no salão o que se pediu; o que não acha lugar fica de fora. */
export function mobiliar(obra: Obra, { firme }: Andares, sala: Salao, pedidos: readonly PedidoDeMovel[]): void {
  const { dado, escolhas } = obra
  const deEnfeite = (p: PedidoDeMovel): boolean => 'peca' in p && (p.peca === 'teiaDeAranha' || p.peca === 'ossadaGigante')
  const todos = pedidos.flatMap((p) => Array.from({ length: deEnfeite(p) ? 1 : quantos(1, 'luz' in p ? escolhas.luz : escolhas.pecas) }, () => p))
  for (const pedido of todos) {
    const { perto = NA_BEIRA, folga = 1.5 } = pedido
    for (let tenta = 0; tenta < TENTATIVAS; tenta += 1) {
      const [a, d] = [dado(0, 6.283), Math.sqrt(dado()) * sala.r * 1.05]
      const [x, y] = [sala.x + Math.cos(a) * d, sala.y + Math.sin(a) * d * sala.achata]
      if (x < 1 || y < 1 || x > obra.w - 1 || y > obra.h - 1) continue
      const q = celulaDaObra(obra, x, y)
      if (firme[q] !== 1 || obra.molhado[q] !== SECA || !livre(obra, x, y, folga)) continue
      const p = ateAParede(obra, x, y)
      if (p < perto[0] || p > perto[1]) continue
      if ('luz' in pedido) luz(obra, pedido.luz, x, y, { tamanho: pedido.tamanho ?? 1 })
      else peca(obra, pedido.peca, x, y, pedido.medida)
      break
    }
  }
}

/** Quantas galerias ganham trilho. */
const COM_TRILHO = 4
/** De quanto em quanto se olha se o chão continua plano, em quadrados. */
const PASSO = 1
const ENTRE_ESCORAS = 5.5

/** O trilho corre inteiro enquanto o chão é plano: a peça estica. Com carrinho em cima, escora de parede a parede e um lampião. */
export function trilhos(obra: Obra, galerias: readonly (readonly [Ponto, Ponto])[], salas: readonly Salao[]): void {
  const { dado, escolhas } = obra
  const m = andares(obra)
  const plano = ([x, y]: Ponto): boolean => m.firme[celulaDaObra(obra, x, y)] === 1 && codigoEm(obra, x, y) === CHAO && obra.molhado[celulaDaObra(obra, x, y)] === SECA
  const naGaleria = ([x, y]: Ponto): boolean => salas.every((s) => comprimento(s.x - x, s.y - y) > s.r * 0.95)
  const tamanho = ([p, q]: readonly [Ponto, Ponto]): number => comprimento(q[0] - p[0], q[1] - p[1])
  const longas = galerias.slice().sort((a, b) => tamanho(b) - tamanho(a))
  for (const [i, galeria] of longas.entries()) {
    const [p, q] = galeria
    const total = tamanho(galeria)
    const deitada = Math.abs(q[0] - p[0]) > Math.abs(q[1] - p[1])
    const giro = deitada ? 0 : 90
    const em = (t: number): Ponto => [mistura(p[0], q[0], t / total), mistura(p[1], q[1], t / total)]
    if (i < COM_TRILHO && escolhas.pecas > 0) {
      const corridas: [number, number][] = []
      for (let t = 2, de = -1; t <= total; t += PASSO) {
        const segue = t < total - 1 && plano(em(t)) && !obra.postas.some((o) => o.tipo === 'trilhoDeMina' && comprimento(o.x - em(t)[0], o.y - em(t)[1]) < 1.5)
        if (segue && de < 0) de = t
        if (segue || de < 0) continue
        if (t - de >= 4) corridas.push([de, t - PASSO])
        de = -1
      }
      for (const [de, ate] of corridas) {
        const [x, y] = em((de + ate) / 2)
        peca(obra, 'trilhoDeMina', x, y, { largura: ate - de, altura: 1.3, giro })
        // O trilho é comprido: cada pedaço dele também guarda o lugar.
        for (let t = de; t <= ate; t += PASSO) obra.postas.push({ x: em(t)[0], y: em(t)[1], tipo: 'trilhoDeMina' })
      }
      const maior = corridas.sort((a, b) => b[1] - b[0] - (a[1] - a[0]))[0]
      if (maior !== undefined) peca(obra, 'carrinhoDeMina', ...em(dado(maior[0] + 1, maior[1] - 1)), { vezes: 1.3, giro, versao: dado() < 0.5 ? 'comMinerio' : undefined })
    }
    if (escolhas.pecas > 0) for (let t = 4; t < total - 3; t += ENTRE_ESCORAS / Math.max(1, escolhas.pecas * 0.75)) if (naGaleria(em(t)) && plano(em(t)) && obra.postas.every((o) => o.tipo !== 'escoraDeMina' || comprimento(o.x - em(t)[0], o.y - em(t)[1]) > 3.5)) peca(obra, 'escoraDeMina', ...em(t), { largura: 3.4, giro: giro + 90 })
    const lado: Ponto = deitada ? [0, 1.1] : [1.1, 0]
    const [x, y] = em(total / 2 + 1.6)
    if (total > 14 && naGaleria([x, y]) && plano([x + lado[0], y + lado[1]]) && escolhas.luz > 0) luz(obra, 'lampiao', x + lado[0], y + lado[1])
  }
}
