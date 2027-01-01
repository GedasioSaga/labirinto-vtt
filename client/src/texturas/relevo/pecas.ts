/**
 * AS PLANTAS E AS PEDRAS SOLTAS do relevo: as pinturas do programa. Cada uma é pintada uma vez, no primeiro uso, e guardada com
 * as versões menores. Cada desenho entra pelo módulo dele: um índice traria todos para o worker.
 */
import { carimbo as nua, grossa } from '../../carimbos/pintados/arvoreNuaDeCima'
import { carimbo as grande, tresLobulos } from '../../carimbos/pintados/copaGrande'
import { aneis, carimbo as redonda, oliva } from '../../carimbos/pintados/copaRedonda'
import { carimbo as moita, cinza, comprida } from '../../carimbos/pintados/moitaDensa'
import { areia as arenitoGrande, gasta } from '../../carimbos/pintados/pedraGrande'
import { ardosia as mediaDeArdosia, areia as arenitoMedio, carimbo as media } from '../../carimbos/pintados/pedraMedia'
import { ardosia as miudaDeArdosia, carimbo as miuda } from '../../carimbos/pintados/pedraMiuda'
import { carimbo as pinheiro, fino } from '../../carimbos/pintados/pinheiroDeCima'
import { carimbo as nevado } from '../../carimbos/pintados/pinheiroDeCimaNevado'
import { fina } from '../../carimbos/pintados/raizComprida'
import { carimbo as tufo, oliva as tufoOliva } from '../../carimbos/pintados/tufoDeCapim'
import { metadeDaImagem, type ImagemDoNivel } from '../cidade/imagemDoNivel'
import { G } from '../meioTermo/moveis/contexto'
import { pintarCena, type Cena } from '../meioTermo/moveis/motor'
import { NIVEIS, PX } from './medidas'

const CENAS = {
  copa0: () => redonda.cena(0.4, 2), copa1: () => oliva.cena(2.9, 7), copa2: () => aneis.cena(0.9, 4), copa3: () => grande.cena(0.2, 3), copa4: () => tresLobulos.cena(1.3, 6),
  pinheiro0: () => pinheiro.cena(0.2, 2), pinheiro1: () => fino.cena(1.1, 5), nevado0: () => nevado.cena(0.6, 3), nua0: () => nua.cena(0.3, 2), nua1: () => grossa.cena(1.2, 3),
  moita0: () => moita.cena(0.3, 2), moita1: () => comprida.cena(0.1, 4), moita2: () => cinza.cena(0.4, 3), tufo0: () => tufo.cena(0, 2), tufo1: () => tufoOliva.cena(1, 5),
  raiz0: () => fina.cena(0, 2), raiz1: () => fina.cena(0, 6),
  pedra1: () => gasta.cena(1.4, 5), pedra2: () => media.cena(0.3, 3), pedra3: () => mediaDeArdosia.cena(1.1, 2), pedra4: () => miuda.cena(0.3, 2), pedra5: () => miudaDeArdosia.cena(2, 4),
  arenito0: () => arenitoGrande.cena(0.6, 4), arenito1: () => arenitoMedio.cena(0.9, 2),
} as const satisfies Readonly<Record<string, () => Cena>>

export type NomeDaPeca = keyof typeof CENAS
/** A cena desta peça, para quem a pinta fora do azulejo: a que o mestre pegou. */
export const cenaDaPeca = (nome: NomeDaPeca): Cena => CENAS[nome]()

export interface PecaPintada {
  /** Do meio da peça ao canto da imagem, em px do nível 0. */
  readonly x: number
  readonly y: number
  /** A cor já vezes a opacidade (0 a 1), em cada tamanho. */
  readonly mips: readonly ImagemDoNivel[]
}
const prontas = new Map<NomeDaPeca, PecaPintada>()

export function pecaPintada(nome: NomeDaPeca): PecaPintada {
  const pronta = prontas.get(nome)
  if (pronta !== undefined) return pronta
  const escala = PX / G
  const { limites, pixels } = pintarCena(CENAS[nome](), escala)
  const px = new Float32Array(limites.W * limites.H * 4)
  for (let o = 0; o < px.length; o += 4) {
    const a = pixels[o + 3] / 255
    for (let k = 0; k < 3; k += 1) px[o + k] = pixels[o + k] * a
    px[o + 3] = a
  }
  const mips: ImagemDoNivel[] = [{ L: limites.W, A: limites.H, x: 0, y: 0, px }]
  for (let m = 1; m <= NIVEIS && mips[m - 1].L > 3 && mips[m - 1].A > 3; m += 1) mips.push(metadeDaImagem(mips[m - 1]))
  const peca = { x: limites.x0 * escala, y: limites.y0 * escala, mips }
  prontas.set(nome, peca)
  return peca
}
