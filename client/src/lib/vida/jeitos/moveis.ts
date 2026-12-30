import type { Prop } from '../../../types/map'
import type { FazerDoDia } from '../../../types/mapa/diaDaFicha'
import type { TipoMobilia } from '../../mobilia/tipos'
import { usoDoObjeto } from '../../mobilia/usoDoObjeto'

/**
 * PARA QUE SERVE CADA MÓVEL no dia de uma ficha (R2.2, o palpite): a cama para dormir, o balcão para atender, a
 * bancada para trabalhar, o banco para conversar sentado. É o `trabalho`/`atende`/`senta`/`deita` dos móveis do
 * protótipo, aqui pelo tipo do catálogo (`Prop.mobilia`). Tipo fora da lista não serve a nada: o palpite não o escolhe.
 * Assento, mesa e balcão vêm da tabela de uso (`lib/mobilia/usoDoObjeto.ts`, C1 da Cidade viva): assento e mesa
 * servem ao `conversa`, balcão ao `atende`. As barracas, a bancada e a cama ficam nas listas daqui; quem está em `TRABALHA`
 * é posto de trabalho mesmo sendo mesa na tabela de uso (a bancada de rádio, o console, o veio e o britador, 29/12/2026).
 */

type UsoDoMovel = Extract<FazerDoDia, 'trabalha' | 'atende' | 'conversa' | 'dorme'>

const DEITA: readonly TipoMobilia[] = ['catre', 'camaDeCasal', 'catreDeFerro', 'esteiraDePalha', 'catreDesarrumado', 'camaDeCaixotes', 'leitoHospitalar', 'camaDeTrapos', 'camaDesfeita', 'sacoDeDormir', 'camaBox']
/** Quem atende sem ser balcão: as barracas de feira (o balcão vem da tabela de uso). */
const BARRACAS: readonly TipoMobilia[] = ['barraca', 'bancaDeFrutas', 'barracaDeEspeciarias', 'bancaDeJornal', 'quiosqueDePraca']
const TRABALHA: readonly TipoMobilia[] = ['bancadaDeRadio', 'consoleDeControle', 'mesaDeComando', 'bancadaDeInventor', 'veioDeMinerio', 'britador', 'bigorna', 'fornalha', 'bancadaDeFerramentas', 'mesaDeCorte', 'mesaDeInstrumentos', 'mesaDeLaboratorio', 'mesaDeCalibragem', 'mesaComComputador', 'mesaDeEscritorio', 'mesaDeLuz', 'capelaDeExaustao']

const USO: ReadonlyMap<TipoMobilia, UsoDoMovel> = new Map([
  ...DEITA.map((tipo) => [tipo, 'dorme'] as const),
  ...BARRACAS.map((tipo) => [tipo, 'atende'] as const),
  ...TRABALHA.map((tipo) => [tipo, 'trabalha'] as const),
])

/** O que o tipo faz no dia: o posto de trabalho primeiro, depois a tabela de uso, senão as outras listas daqui. */
function usoDoMovel(tipo: TipoMobilia): UsoDoMovel | undefined {
  const daqui = USO.get(tipo)
  if (daqui === 'trabalha') return daqui
  const uso = usoDoObjeto(tipo)
  if (uso === undefined) return daqui
  return uso.papel === 'balcao' ? 'atende' : 'conversa'
}

/** Quantas fichas cabem no mesmo móvel na mesma hora: conversa junta duas; o resto, uma (o `uso` do protótipo). */
export function vagasDoMovel(faz: FazerDoDia): number {
  return faz === 'conversa' ? 2 : 1
}

/** O móvel serve para `faz`. */
export function movelServe(prop: Prop, faz: FazerDoDia): boolean {
  return prop.mobilia !== undefined && usoDoMovel(prop.mobilia) === faz
}
