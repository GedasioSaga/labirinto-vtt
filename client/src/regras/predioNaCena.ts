import { pointInPolygonInclusive, pointOnPolygonBorder } from '../lib/roomNesting'
import type { Region } from '../types/map'
import type { Epoca } from '../types/mapa/epoca'
import { MATERIAIS_MODERNOS, type EfeitoDoPredio, type JeitoDoPredio, type MaterialDoPredio, type PredioDaSala } from '../types/mapa/predios'
import { arestasDoContorno, fichasAtras, SUL_MINIMO, type FichaParaOVeu, type PredioNaTela } from './predio'

/*
 * O PRÉDIO ENTRE AS FICHAS (Cidade viva, parte 1, A2 a A5): quem abre, quem só fica translúcido, o material de cada jeito,
 * a frente que mostra a placa e quanto ele soma na sombra. Pura, e igual nas duas telas, cada uma com as fichas que tem: a
 * jogadora passa só as do pacote dela, senão o prédio translúcido entregaria a ficha escondida.
 */

/** Fechado e cheio; translúcido, com uma ficha atrás; ou aberto, sem fachada nem telhado. */
export type EstadoDoPredio = 'fechado' | 'velado' | 'aberto'

export interface CenaDosPredios {
  /** Em px do mapa. No mestre: as fichas de jogador e o que ele escolheu. Na jogadora fica vazio: quem abre é o recorte. */
  readonly pontosQueAbrem: readonly { readonly x: number; readonly y: number }[]
  /** O "Ver dentro" do mestre, pelas salas. */
  readonly abertosAMao: ReadonlySet<string>
  /** As que nunca podem sumir atrás de um prédio. */
  readonly fichas: readonly FichaParaOVeu[]
  /** Com ferramenta de desenho na mão o mestre precisa ver o chão que o prédio cobre. */
  readonly todosVelados: boolean
  readonly veuLigado: boolean
}

/** Dentro de verdade: na linha da parede (a soleira) ainda é fora. */
function dentroDoPredio(predio: PredioNaTela, ponto: { x: number; y: number }, grade: number): boolean {
  const p = { x: ponto.x / grade, y: ponto.y / grade }
  // Pela largura antes do contorno: numa cidade, quase toda ficha está longe de quase todo prédio.
  if (p.x < predio.caixa.x || p.x > predio.caixa.x + predio.caixa.largura) return false
  return pointInPolygonInclusive(p, predio.contorno, 0) && !pointOnPolygonBorder(p, predio.contorno, 0)
}

export function estadosDosPredios(predios: readonly PredioNaTela[], cena: CenaDosPredios, grade: number): Map<string, EstadoDoPredio> {
  const aberto = (predio: PredioNaTela): boolean => cena.abertosAMao.has(predio.salaId) || cena.pontosQueAbrem.some((p) => dentroDoPredio(predio, p, grade))
  const cobertos = predios.filter((predio) => !aberto(predio))
  // O lojista na loja fechada já está debaixo do telhado dela: o prédio da frente translúcido não o mostraria.
  const aVista = cena.veuLigado && !cena.todosVelados ? cena.fichas.filter((ficha) => !cobertos.some((predio) => dentroDoPredio(predio, ficha, grade))) : []
  const estados = new Map<string, EstadoDoPredio>(predios.map((predio) => [predio.salaId, 'aberto']))
  for (const predio of cobertos) {
    const velado = cena.veuLigado && (cena.todosVelados || fichasAtras(predio, aVista, grade).length > 0)
    estados.set(predio.salaId, velado ? 'velado' : 'fechado')
  }
  return estados
}

/** A parede de cada jeito enquanto o mestre não escolhe outra. */
export const MATERIAL_DO_JEITO: Readonly<Record<JeitoDoPredio, MaterialDoPredio>> = {
  casa: 'reboco',
  sobrado: 'enxaimel',
  apartamento: 'reboco',
  torre: 'pedra',
  templo: 'pedra',
}

/** A mesma tabela na cena moderna. O templo continua de pedra: igreja antiga existe em toda cidade de hoje. */
const MATERIAL_DE_HOJE: Readonly<Record<JeitoDoPredio, MaterialDoPredio>> = {
  casa: 'reboco',
  sobrado: 'tijolo',
  apartamento: 'concreto',
  torre: 'vidro',
  templo: 'pedra',
}

/** A parede do prédio: a que o mestre escolheu, senão a do jeito na época da cena. */
export const materialDoPredio = (predio: Pick<PredioDaSala, 'jeito' | 'material'>, epoca?: Epoca): MaterialDoPredio =>
  predio.material ?? (epoca === 'moderno' ? MATERIAL_DE_HOJE : MATERIAL_DO_JEITO)[predio.jeito]

/** Janela de alumínio e porta de metal e vidro: em toda cena moderna, e na parede de hoje de qualquer cena. No templo, nunca. */
export const fachadaDeHoje = (predio: Pick<PredioDaSala, 'jeito' | 'material'>, epoca?: Epoca): boolean =>
  predio.jeito !== 'templo' && (epoca === 'moderno' || MATERIAIS_MODERNOS.has(materialDoPredio(predio, epoca)))

/** O mais perto da parede em que alguém lê a placa: meia casa para fora. */
const FORA_DA_FRENTE_EM_CASAS = 0.5
const LUGARES_DA_FRENTE = [0.25, 0.5, 0.75] as const

/** Os pontos da calçada, em px, de onde se lê a placa: o meio e os quartos de cada face sul. */
export function pontosDaFrente(sala: Pick<Region, 'points'>, grade: number): { x: number; y: number }[] {
  if (!(grade > 0)) return []
  const fora = FORA_DA_FRENTE_EM_CASAS * grade
  return arestasDoContorno(sala.points)
    .filter((aresta) => aresta.normal.y > SUL_MINIMO)
    .flatMap(({ a, b, normal }) => LUGARES_DA_FRENTE.map((t) => ({ x: a.x + (b.x - a.x) * t + normal.x * fora, y: a.y + (b.y - a.y) * t + normal.y * fora })))
}

/**
 * O que a placa diz; vazio = sem placa. No mestre é o nome da própria sala; na jogadora, só o `nomeDaPlaca` que o recorte
 * mandou (`lib/nevoa/faseDoPacote.ts`), porque o nome da sala fechada nunca chega a ela.
 */
export function textoDaPlaca(sala: Pick<Region, 'room'>): string {
  const predio = sala.room?.predio
  if (predio === undefined) return ''
  return (predio.nomeDaPlaca ?? (predio.placa === true ? (sala.room?.name ?? '') : '')).trim()
}

/**
 * Quantas casas o prédio soma na altura da sombra do telhado: os andares acima do térreo, na porcentagem da cena. O térreo
 * já é a parede que o telhado de hoje conta.
 */
export function alturaDoPredioNaSombra(andares: number, porAndar: number, efeito: EfeitoDoPredio): number {
  return efeito.ligado ? (Math.max(0, andares - 1) * porAndar * efeito.valor) / 100 : 0
}
