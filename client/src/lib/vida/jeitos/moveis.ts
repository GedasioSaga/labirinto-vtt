import type { Prop } from '../../../types/map'
import type { FazerDoDia } from '../../../types/mapa/diaDaFicha'
import type { TipoMobilia } from '../../mobilia/tipos'

/**
 * PARA QUE SERVE CADA MÓVEL no dia de uma ficha (R2.2, o palpite): a cama para dormir, o balcão para atender, a
 * bancada para trabalhar, o banco para conversar sentado. É o `trabalho`/`atende`/`senta`/`deita` dos móveis do
 * protótipo, aqui pelo tipo do catálogo (`Prop.mobilia`). Tipo fora da lista não serve a nada: o palpite não o escolhe.
 */

type UsoDoMovel = Extract<FazerDoDia, 'trabalha' | 'atende' | 'conversa' | 'dorme'>

const DEITA: readonly TipoMobilia[] = ['catre', 'camaDeCasal', 'catreDeFerro', 'esteiraDePalha', 'catreDesarrumado', 'camaDeCaixotes', 'leitoHospitalar', 'camaDeTrapos']
const ATENDE: readonly TipoMobilia[] = ['balcao', 'barraca', 'bancaDeFrutas', 'barracaDeEspeciarias']
const TRABALHA: readonly TipoMobilia[] = ['bigorna', 'fornalha', 'bancadaDeFerramentas', 'mesaDeCorte', 'mesaDeInstrumentos', 'mesaDeLaboratorio', 'mesaDeCalibragem', 'mesaComComputador']
const SENTA: readonly TipoMobilia[] = [
  'cadeira', 'mesa', 'mesaRedonda', 'sofa', 'poltrona', 'banqueta', 'bancoDePraca', 'mesaDeJogo', 'cadeiraGiratoria', 'cadeiraDeEspaldarAlto', 'cadeiraDeFerro', 'mesaDeFerro',
  'bancoDePedra', 'mesaDeCaixote', 'cadeiraRemendada', 'bancoCorrido', 'mesaDePatio', 'cadeiraDePlastico', 'bancoDeTronco', 'mesaDoCarcereiro',
]

const USO: ReadonlyMap<TipoMobilia, UsoDoMovel> = new Map([
  ...DEITA.map((tipo) => [tipo, 'dorme'] as const),
  ...ATENDE.map((tipo) => [tipo, 'atende'] as const),
  ...TRABALHA.map((tipo) => [tipo, 'trabalha'] as const),
  ...SENTA.map((tipo) => [tipo, 'conversa'] as const),
])

/** Quantas fichas cabem no mesmo móvel na mesma hora: conversa junta duas; o resto, uma (o `uso` do protótipo). */
export function vagasDoMovel(faz: FazerDoDia): number {
  return faz === 'conversa' ? 2 : 1
}

/** O móvel serve para `faz`. */
export function movelServe(prop: Prop, faz: FazerDoDia): boolean {
  return prop.mobilia !== undefined && USO.get(prop.mobilia) === faz
}
