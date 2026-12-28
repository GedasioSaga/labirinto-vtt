/**
 * O METRÔ POR DENTRO (28/12/2026): a cena de dentro tem uma Sala por carro (`Vagao.sala`), com a frente do trem à direita e o lado direito
 * dele embaixo. Aqui está a conta que liga as duas cenas: em que carro está quem anda lá dentro, e onde cai quem entra pela porta. Pura.
 * Quem chama: `net/sessao/dentroDoTremNaSessao.ts` (a jogadora entra e sai) e `stores/aventura/fatiaDoDentroDoTrem.ts` (o mestre).
 */
import type { MapData, RegionPoint } from '../../types/map'
import type { Trem } from '../../types/mapa/trens'

/** A caixa da Sala de um carro, em px da cena de dentro. */
export interface SalaDoCarro {
  /** A posição do carro na fila; 0 = o da frente. */
  vagao: number
  x: number
  y: number
  largura: number
  altura: number
}

export interface LugarPorDentro {
  vagao: number
  /** Ao longo do carro: -1 = a ponta de trás, 1 = a da frente. */
  frente: number
  /** 1 = o lado direito de quem olha para a frente do trem, como em `LugarNoVagao.lado`. */
  lado: 1 | -1
}

/** As Salas que ainda estão na cena, na ordem dos carros. O carro posto depois de criada a cena não tem a dele. */
export function salasDosCarros({ vagoes }: Pick<Trem, 'vagoes'>, { regions }: Pick<MapData, 'regions'>): SalaDoCarro[] {
  return vagoes.flatMap(({ sala }, vagao) => {
    const pontos = sala === undefined ? [] : (regions.find((r) => r.id === sala)?.points ?? [])
    if (pontos.length === 0) return []
    const [xs, ys] = [pontos.map((p) => p.x), pontos.map((p) => p.y)]
    const [x, y] = [Math.min(...xs), Math.min(...ys)]
    return [{ vagao, x, y, largura: Math.max(...xs) - x, altura: Math.max(...ys) - y }]
  })
}

/** Quanto o ponto está fora da Sala, em px; 0 = dentro. */
const foraDaSala = (s: SalaDoCarro, p: RegionPoint): number => Math.hypot(Math.max(s.x - p.x, 0, p.x - s.x - s.largura), Math.max(s.y - p.y, 0, p.y - s.y - s.altura))

export const naSala = (sala: SalaDoCarro, p: RegionPoint): boolean => foraDaSala(sala, p) === 0

/** A menor pela conta; a lista vazia não tem nenhuma. */
function aMenor(salas: readonly SalaDoCarro[], conta: (sala: SalaDoCarro) => number): SalaDoCarro | null {
  let menor: SalaDoCarro | null = null
  for (const sala of salas) if (menor === null || conta(sala) < conta(menor)) menor = sala
  return menor
}

/** Em que carro está quem anda na cena de dentro: o da Sala mais perto. Sem Sala nenhuma, o da frente. */
export function ondeEstaLaDentro(salas: readonly SalaDoCarro[], p: RegionPoint): LugarPorDentro {
  const sala = aMenor(salas, (s) => foraDaSala(s, p))
  if (sala === null) return { vagao: 0, frente: 0, lado: 1 }
  const meio = sala.largura / 2
  return { vagao: sala.vagao, frente: Math.min(1, Math.max(-1, (p.x - sala.x - meio) / Math.max(meio, 1))), lado: p.y < sala.y + sala.altura / 2 ? -1 : 1 }
}

/** Quem entra pela ponta do carro cai no corredor, e não na passagem para o outro. */
const ATE_A_PONTA = 0.8

/** A casa do corredor em que cai quem entra por este lugar do carro. O carro sem Sala leva à do mais perto dele; `null` = não há Sala. */
export function chegadaLaDentro(salas: readonly SalaDoCarro[], { vagao, frente, lado }: LugarPorDentro, grid: number): RegionPoint | null {
  const sala = aMenor(salas, (s) => Math.abs(s.vagao - vagao))
  if (sala === null) return null
  const meioDaCasa = (v: number): number => (Math.floor(v / grid) + 0.5) * grid
  return { x: meioDaCasa(sala.x + (sala.largura / 2) * (1 + frente * ATE_A_PONTA)), y: meioDaCasa(sala.y + sala.altura / 2 + (lado * grid) / 2) }
}
