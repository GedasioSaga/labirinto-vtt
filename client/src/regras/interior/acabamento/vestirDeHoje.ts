import { tamanhoPadrao } from '../../../lib/doMobilia/catalogo'
import type { TipoMobilia } from '../../../types/map'
import type { Epoca, PadraoDaZona } from '../../../types/mapa/epoca'
import type { PecaPosta } from '../colocacao'

/*
 * A CASA DE HOJE (28/12/2026, lote M4): na época moderna, a casa média e a rica trocam o móvel antigo pelo de hoje, um por
 * um, depois de a sala estar pronta e conferida. A peça nova fica dentro do lugar da antiga e com as costas na mesma beira:
 * nada se soma, nenhuma passagem fecha e as regras de arrumação seguem falando do sofá e da cama de sempre. A casa pobre
 * fica com os móveis velhos dela, e a sala vitoriana, com os de época. Puro. Quem chama: `indice.ts`, antes de as coisas
 * irem para cima dos móveis.
 */

export interface PedidoDeVestir {
  readonly modeloId: string
  readonly variante?: string
  readonly epoca: Epoca
  readonly padrao: PadraoDaZona
  /** Px de mundo por casa. */
  readonly lado: number
}

interface Troca {
  readonly de: TipoMobilia
  readonly por: TipoMobilia
  /** A versão que a peça ganha; ausente = a de fábrica. */
  readonly versao?: string
  readonly modelos?: readonly string[]
  readonly padrao?: PadraoDaZona
  /** Só a primeira da sala: a segunda igual viraria carimbo. */
  readonly soUma?: true
  readonly naVitoriana?: false
}

const DA_CASA: ReadonlySet<string> = new Set(['quarto', 'salaDeEstar', 'cozinha', 'casaInteira'])
const VITORIANA = 'salaVitoriana'

const TROCAS: readonly Troca[] = [
  { de: 'sofa', por: 'sofaModerno', naVitoriana: false },
  { de: 'poltrona', por: 'poltronaReclinavel', naVitoriana: false },
  { de: 'camaDeCasal', por: 'camaBox' },
  { de: 'estanteDeLivros', por: 'estanteModerna', soUma: true, naVitoriana: false },
  { de: 'abajurDePe', por: 'luminariaDeChao', padrao: 'medio' },
  { de: 'mesaDeCentro', por: 'mesaDeCentroDeVidro', padrao: 'rico', naVitoriana: false },
  { de: 'armario', por: 'armario', versao: 'deHoje' },
  { de: 'cestoDeVime', por: 'ventiladorDePe', modelos: ['quarto', 'salaDeEstar'], soUma: true, naVitoriana: false },
]

/** A peça nova no lugar da antiga: a menor das duas em cada lado, com as costas onde estavam. */
function noLugarDela(antiga: PecaPosta, { por, versao }: Troca, lado: number): PecaPosta {
  const { width, height } = tamanhoPadrao(por, 'frente', lado)
  const [largura, altura] = [Math.min(antiga.largura, width), Math.min(antiga.altura, height)]
  const recuo = (antiga.altura - altura) / 2
  const giro = (antiga.giro * Math.PI) / 180
  const { versao: _antes, forma: _forma, ...lugar } = antiga
  return { ...lugar, tipo: por, largura, altura, x: antiga.x + Math.sin(giro) * recuo, y: antiga.y - Math.cos(giro) * recuo, ...(versao === undefined ? {} : { versao }) }
}

export function vestirDeHoje(pecas: readonly PecaPosta[], { modeloId, variante, epoca, padrao, lado }: PedidoDeVestir): PecaPosta[] {
  if (epoca !== 'moderno' || padrao === 'pobre' || !DA_CASA.has(modeloId)) return [...pecas]
  const trocas = TROCAS.filter((t) => t.modelos?.includes(modeloId) !== false && (t.padrao ?? padrao) === padrao && (variante !== VITORIANA || t.naVitoriana !== false))
  const jaTrocou = new Set<Troca>()
  return pecas.map((peca) => {
    const troca = trocas.find((t) => t.de === peca.tipo)
    if (troca === undefined || peca.emCima === true || (troca.soUma === true && jaTrocou.has(troca))) return peca
    jaTrocou.add(troca)
    return noLugarDela(peca, troca, lado)
  })
}
