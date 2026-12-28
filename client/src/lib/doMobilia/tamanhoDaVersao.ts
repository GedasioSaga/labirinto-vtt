import type { FormaDoTapete, Prop, TipoMobilia, VistaMobilia } from '../../types/map'
import { versaoEmVigor, versoesDoMovel, type OpcaoDeVersao } from '../mobilia/versoes'
import { ehTipoMobilia, formaDoTapete, tamanhoPadrao, vistaDoMovel } from './catalogo'

/*
 * O TAMANHO DA VERSÃO (23/12/2026, item 16 do goal, pedido do conselho): a versão que é outra coisa (uma caixa ou três,
 * a cama de solteiro ou a de casal) diz a pegada dela em `OpcaoDeVersao.tamanho`. Ausente = a do tipo, como sempre.
 *
 * A troca de versão leva a pegada de fábrica de uma para a de fábrica da outra, no mesmo centro. O objeto que o mestre
 * esticou não muda de tamanho: a pegada dele já não é a de fábrica da versão em que está.
 *
 * A PEÇA QUE CRESCEU DE FÁBRICA (o extintor, 28/12/2026): a que já estava no mapa com a pegada de antes também não foi
 * esticada. Ela troca de versão pelas pegadas de antes (`OpcaoDeVersao.tamanhoDeAntes`), na ida e na volta, e não salta de
 * tamanho ao lado das outras da mesma época.
 *
 * Quem troca a versão de um objeto passa por aqui: o painel e o Tipo (`mudancasDoMovel.ts`) e a alavanca
 * (`regras/automacao/efeitos/versaoDoObjeto.ts`).
 */

type Pegada = Pick<Prop, 'width' | 'height'>

/** Até isto, em casas, duas pegadas são a mesma: a conta de casas para px deixa resto de ponto flutuante. */
const FOLGA_EM_CASAS = 0.01

const opcaoEmVigor = (tipo: TipoMobilia, versao: string | undefined): OpcaoDeVersao | undefined => {
  const emVigor = versaoEmVigor(tipo, versao)
  return versoesDoMovel(tipo)?.opcoes.find((opcao) => opcao.id === emVigor)
}

const emPx = ({ largura, altura }: NonNullable<OpcaoDeVersao['tamanho']>, grade: number): Pegada => ({ width: largura * grade, height: altura * grade })

const mesmaPegada = (a: Pegada, b: Pegada, grade: number): boolean =>
  Math.abs(a.width - b.width) <= FOLGA_EM_CASAS * grade && Math.abs(a.height - b.height) <= FOLGA_EM_CASAS * grade

/** A pegada com que esta versão nasce, em px de mundo: a dela, se tem, ou a do tipo. */
export function pegadaDeFabrica(tipo: TipoMobilia, versao: string | undefined, grade: number, vista: VistaMobilia, forma: FormaDoTapete): Pegada {
  const propria = opcaoEmVigor(tipo, versao)?.tamanho
  return propria === undefined ? tamanhoPadrao(tipo, vista, grade, forma) : emPx(propria, grade)
}

/**
 * O objeto com a pegada da versão para a qual ele vai (a versão mesmo, quem grava é quem chama). O MESMO objeto quando
 * nenhuma das duas tem tamanho próprio, quando as duas nascem do mesmo tamanho ou quando o mestre o esticou.
 */
export function comPegadaDaVersao(prop: Prop, versao: string, grade: number): Prop {
  const tipo = prop.mobilia
  if (!ehTipoMobilia(tipo)) return prop
  const [daqui, dali] = [opcaoEmVigor(tipo, prop.mobiliaVersao), opcaoEmVigor(tipo, versao)]
  if (daqui?.tamanho === undefined && dali?.tamanho === undefined) return prop
  const deFabrica = (qual: string | undefined): Pegada => pegadaDeFabrica(tipo, qual, grade, vistaDoMovel(prop), formaDoTapete(prop))
  const trocar = (deAgora: Pegada, nova: Pegada): Prop => (!mesmaPegada(prop, deAgora, grade) || mesmaPegada(deAgora, nova, grade) ? prop : { ...prop, ...nova })
  const trocado = trocar(deFabrica(prop.mobiliaVersao), deFabrica(versao))
  if (trocado !== prop || daqui?.tamanhoDeAntes === undefined || dali?.tamanhoDeAntes === undefined) return trocado
  return trocar(emPx(daqui.tamanhoDeAntes, grade), emPx(dali.tamanhoDeAntes, grade))
}
