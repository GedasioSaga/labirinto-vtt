import type { Ponto } from './posicoesDaTeia'

/**
 * LARGAR UM ROSTO NÃO ESCONDE OUTRO (a Teia, 26/12/2026). O lugar é o que o
 * mestre escolheu; só quando ali o rosto cobriria alguém ele escorrega até o
 * ponto livre mais perto.
 */

/** O rosto com o nome embaixo, medido a partir do meio do retrato. */
export interface CaixaDoRosto {
  /** Meia largura (o nome costuma ser mais largo que o retrato). */
  readonly lado: number
  readonly cima: number
  readonly baixo: number
}

const VAO = 4
const PASSO = 6
/** Até onde se procura; além disso a parede está cheia demais, e o rosto fica onde foi largado. */
const ALCANCE = 1500
/** Pelo teclado: quantos passos se pula para o outro lado de quem está no caminho. */
const PULOS = 60
/** O grupo não se desmancha para passar: pula pouco, e depois cada um acha o seu lugar. */
const PULOS_DO_GRUPO = 8

const SEM_TAMANHO: CaixaDoRosto = { lado: 0, cima: 0, baixo: 0 }

interface Posto {
  readonly ponto: Ponto
  readonly caixa: CaixaDoRosto
}

export function seCobrem(a: Posto, b: Posto): boolean {
  return (
    Math.abs(a.ponto.x - b.ponto.x) < a.caixa.lado + b.caixa.lado + VAO &&
    a.ponto.y - a.caixa.cima < b.ponto.y + b.caixa.baixo + VAO &&
    b.ponto.y - b.caixa.cima < a.ponto.y + a.caixa.baixo + VAO
  )
}

/** O ponto livre mais perto do pedido, começando pelo lado em que o rosto já está em relação a quem ele cobriria. */
function livreMaisPerto(pedido: Ponto, caixa: CaixaDoRosto, postos: readonly Posto[]): Ponto {
  const livre = (ponto: Ponto) => !postos.some((outro) => seCobrem({ ponto, caixa }, outro))
  if (livre(pedido)) return pedido
  const coberto = postos.find((outro) => seCobrem({ ponto: pedido, caixa }, outro))?.ponto ?? pedido
  const rumo = Math.atan2(pedido.y - coberto.y, pedido.x - coberto.x)
  for (let raio = PASSO; raio <= ALCANCE; raio += PASSO) {
    const fatias = Math.max(8, Math.ceil((Math.PI * 2 * raio) / (PASSO * 2)))
    for (let i = 0; i < fatias; i += 1) {
      const angulo = rumo + (Math.ceil(i / 2) * (i % 2 === 0 ? 1 : -1) * Math.PI * 2) / fatias
      const ponto = { x: Math.round(pedido.x + Math.cos(angulo) * raio), y: Math.round(pedido.y + Math.sin(angulo) * raio) }
      if (livre(ponto)) return ponto
    }
  }
  return pedido
}

/**
 * Onde ficam os que se moveram, sem cobrir ninguém. Com `passo` (a seta do
 * teclado), quem está no caminho é pulado: senão a seta empurraria o rosto de
 * volta para antes dele, e dali ele não passaria.
 */
export function semCobrir(movidos: ReadonlyMap<string, Ponto>, lugares: ReadonlyMap<string, Ponto>, caixas: ReadonlyMap<string, CaixaDoRosto>, passo?: Ponto): Map<string, Ponto> {
  const caixaDe = (id: string) => caixas.get(id) ?? SEM_TAMANHO
  const parados = [...lugares].filter(([id]) => !movidos.has(id)).map(([id, ponto]): Posto => ({ ponto, caixa: caixaDe(id) }))
  if (passo !== undefined) {
    for (let pulo = 0; pulo <= (movidos.size === 1 ? PULOS : PULOS_DO_GRUPO); pulo += 1) {
      const la = [...movidos].map(([id, { x, y }]) => [id, { x: x + passo.x * pulo, y: y + passo.y * pulo }] as const)
      if (la.every(([id, ponto]) => !parados.some((outro) => seCobrem({ ponto, caixa: caixaDe(id) }, outro)))) return new Map(la)
    }
  }
  const postos = [...parados]
  return new Map(
    [...movidos].map(([id, pedido]) => {
      const posto = { ponto: livreMaisPerto(pedido, caixaDe(id), postos), caixa: caixaDe(id) }
      postos.push(posto)
      return [id, posto.ponto]
    }),
  )
}
