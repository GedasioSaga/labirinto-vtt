/**
 * O PISO DO MONUMENTO EM BYTES (P57): o pátio, o jardim e a arena da capital vão no quintal, em pedaços de até 10 x 10. A jogadora
 * lembra pedaço por pedaço, e nenhum conta o tamanho da praça. Puro.
 */
import { CORES_DO_PISO, type NomeDaCorDoPiso } from './obras'
import type { Bolha, Cor, PisoDoMonumento, TipoDePiso } from './tiposDasObras'

/** O piso como peça do quintal. */
export type PisoNoQuintal = PisoDoMonumento & { readonly tipo: 'piso' }

const PISOS: readonly TipoDePiso[] = ['lajota', 'marmore', 'mosaico', 'grama', 'terra', 'areia', 'agua', 'lago', 'parterre', 'canteiro', 'madeira']
const VOLTA = Math.PI * 2
const [NA_MEDIDA, NA_TRAMA, NA_BOLHA, MEIO_DO_DOIS] = [100, 100, 50, 32768]

const byte = (v: number): number => Math.min(255, Math.max(0, Math.round(v)))
const dois = (v: number): number[] => {
  const n = Math.min(65535, Math.max(0, Math.round(v)))
  return [n >> 8, n & 255]
}
const giroEm = (giro: number): number[] => dois(Math.round(((((giro % VOLTA) + VOLTA) % VOLTA) / VOLTA) * 65536) % 65536)

/** Tudo menos o lugar: quantos bytes são, e eles. */
export function bytesDoPiso(p: PisoDoMonumento): number[] {
  const bolhas = p.bolhas ?? []
  const corpo = [
    PISOS.indexOf(p.piso), p.f, p.lados, byte(p.camada), ...giroEm(p.giro), ...dois(p.w * NA_MEDIDA), ...dois(p.d * NA_MEDIDA),
    ...(p.trama ?? [0, 0]).flatMap((v) => dois(v * NA_TRAMA)),
    ...CORES_DO_PISO[p.piso].flatMap((nome) => (p[nome] ?? [0, 0, 0]).map(byte)),
    byte(bolhas.length), ...bolhas.flatMap((b) => b.flatMap((v) => dois(v * NA_BOLHA + MEIO_DO_DOIS))),
  ]
  return [...dois(corpo.length), ...corpo]
}

/** `em(i)` = o byte `i` depois do lugar. `null` = não é um piso inteiro. `bytes` = quantos ele ocupa. */
export function lerPiso(em: (i: number) => number, sobram: number, x: number, y: number): { readonly piso: PisoNoQuintal; readonly bytes: number } | null {
  if (sobram < 2) return null
  const comprido = (em(0) << 8) | em(1)
  if (sobram < comprido + 2 || comprido < 15) return null
  let i = 2
  const um = (): number => em(i++)
  const doisBytes = (): number => (um() << 8) | um()
  const piso: TipoDePiso | undefined = PISOS[um()]
  if (piso === undefined) return null
  const [f, lados, camada, giro, w, d, tu, tv] = [um(), um(), um(), (doisBytes() / 65536) * VOLTA, doisBytes() / NA_MEDIDA, doisBytes() / NA_MEDIDA, doisBytes() / NA_TRAMA, doisBytes() / NA_TRAMA]
  const nomes = CORES_DO_PISO[piso]
  if (comprido < 15 + nomes.length * 3) return null
  const cores: Partial<Record<NomeDaCorDoPiso, Cor>> = Object.fromEntries(nomes.map((nome): [NomeDaCorDoPiso, Cor] => [nome, [um(), um(), um()]]))
  const quantas = um()
  if (comprido < 15 + nomes.length * 3 + quantas * 8) return null
  const bolha = (): number => (doisBytes() - MEIO_DO_DOIS) / NA_BOLHA
  const bolhas = Array.from({ length: quantas }, (): Bolha => [bolha(), bolha(), bolha(), bolha()])
  return { piso: { tipo: 'piso', x, y, f, lados, camada, giro, w, d, piso, trama: [tu, tv], ...cores, ...(quantas === 0 ? {} : { bolhas }) }, bytes: comprido + 2 }
}
