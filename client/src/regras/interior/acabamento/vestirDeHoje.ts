import { tamanhoPadrao } from '../../../lib/doMobilia/catalogo'
import type { TipoMobilia } from '../../../types/map'
import type { Epoca, PadraoDaZona } from '../../../types/mapa/epoca'
import type { PecaPosta } from '../colocacao'

/*
 * A CASA DE HOJE (28/12/2026, lote M4): na época moderna, a casa média e a rica trocam o móvel antigo pelo de hoje, um por
 * um, depois de a sala estar pronta e conferida. A peça nova fica dentro do lugar da antiga e com as costas na mesma beira:
 * nada se soma, nenhuma passagem fecha e as regras de arrumação seguem falando do sofá e da cama de sempre. A casa pobre
 * fica com os móveis velhos dela, e a sala vitoriana, com os de época. O barril, o saco de grão e o cesto de vime da cozinha e o
 * baú da sala, porém, saem também das duas: são de taverna medieval, não de casa pobre nem de época. Puro. Quem chama: `indice.ts`, antes de as coisas
 * irem para cima dos móveis.
 *
 * A sala que pede uma versão certa do móvel (29/12/2026, a de rádio) também a ganha aqui, e essa vale nas duas épocas.
 */

export interface PedidoDeVestir {
  readonly modeloId: string
  readonly variante?: string
  readonly epoca: Epoca
  readonly padrao: PadraoDaZona
  /** Px de mundo por casa. */
  readonly lado: number
}

interface PecaNova {
  readonly por: TipoMobilia
  /** A versão que a peça ganha; ausente = a de fábrica. */
  readonly versao?: string
}

interface Troca extends PecaNova {
  readonly de: TipoMobilia
  /** As outras que servem no mesmo lugar. Qual delas entra sai do lugar da peça. */
  readonly outras?: readonly PecaNova[]
  readonly modelos?: readonly string[]
  readonly padrao?: PadraoDaZona
  /** Só a primeira da sala: a segunda igual viraria carimbo. */
  readonly soUma?: true
  readonly naVitoriana?: false
  /** Vale também na casa pobre. */
  readonly naPobre?: true
  /** A nova enche o lugar da antiga: menor que ela, a sala ficava com chão vazio demais. */
  readonly doTamanhoDela?: true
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
  { de: 'barril', por: 'caixoteAberto', versao: 'verdura', outras: [{ por: 'caixoteAberto', versao: 'garrafas' }], modelos: ['cozinha', 'casaInteira'], naPobre: true, doTamanhoDela: true },
  { de: 'sacosDeGrao', por: 'caixoteAberto', versao: 'laranja', outras: [{ por: 'caixoteAberto', versao: 'verdura' }], modelos: ['cozinha', 'casaInteira'], naPobre: true, doTamanhoDela: true },
  { de: 'cestoDeVime', por: 'vaso', outras: [{ por: 'caixoteAberto', versao: 'maca' }], modelos: ['cozinha'], naPobre: true, doTamanhoDela: true },
  { de: 'bau', por: 'comoda', modelos: ['salaDeEstar'], naPobre: true, doTamanhoDela: true },
]

/** A versão do móvel em cada modelo, nas duas épocas: a cadeira do operador é a de couro, e não a de hospital. */
const VERSOES_DO_MODELO: Readonly<Partial<Record<string, Readonly<Partial<Record<TipoMobilia, string>>>>>> = {
  salaDeRadio: { cadeiraGiratoria: 'deCouro', gaveteiroDeArquivo: 'deMadeira' },
}

/**
 * Qual das peças novas entra ali. Sai do lugar da peça, nunca da ordem dela na sala: a escolha "Pouca" é parte da "Média", e a mesma
 * peça tem de virar a mesma coisa nas duas.
 */
function aNova(troca: Troca, { x, y }: PecaPosta, lado: number): PecaNova {
  const lista: readonly PecaNova[] = [troca, ...(troca.outras ?? [])]
  const quartoDeCasa = (px: number): number => Math.round((px / lado) * 4)
  return lista[Math.abs(quartoDeCasa(x) * 7 + quartoDeCasa(y) * 13) % lista.length]
}

/** A peça nova no lugar da antiga, com as costas onde estavam: a menor das duas em cada lado ou, com `doTamanhoDela`, do tamanho da antiga. */
function noLugarDela(antiga: PecaPosta, troca: Troca, lado: number): PecaPosta {
  const { por, versao } = aNova(troca, antiga, lado)
  const { width, height } = tamanhoPadrao(por, 'frente', lado)
  const [largura, altura] = troca.doTamanhoDela === true ? [antiga.largura, antiga.altura] : [Math.min(antiga.largura, width), Math.min(antiga.altura, height)]
  const recuo = (antiga.altura - altura) / 2
  const giro = (antiga.giro * Math.PI) / 180
  const { versao: _antes, forma: _forma, ...lugar } = antiga
  return { ...lugar, tipo: por, largura, altura, x: antiga.x + Math.sin(giro) * recuo, y: antiga.y - Math.cos(giro) * recuo, ...(versao === undefined ? {} : { versao }) }
}

export function vestirDeHoje(pecas: readonly PecaPosta[], { modeloId, variante, epoca, padrao, lado }: PedidoDeVestir): PecaPosta[] {
  const versoes = VERSOES_DO_MODELO[modeloId]
  if (versoes !== undefined) {
    return pecas.map((peca) => {
      const versao = versoes[peca.tipo]
      return versao === undefined ? peca : { ...peca, versao }
    })
  }
  if (epoca !== 'moderno' || !DA_CASA.has(modeloId)) return [...pecas]
  const trocas = TROCAS.filter((t) => (padrao !== 'pobre' || t.naPobre === true) && t.modelos?.includes(modeloId) !== false && (t.padrao ?? padrao) === padrao && (variante !== VITORIANA || t.naVitoriana !== false))
  const jaTrocou = new Set<Troca>()
  return pecas.map((peca) => {
    const troca = trocas.find((t) => t.de === peca.tipo)
    if (troca === undefined || peca.emCima === true || (troca.soUma === true && jaTrocou.has(troca))) return peca
    jaTrocou.add(troca)
    return noLugarDela(peca, troca, lado)
  })
}
