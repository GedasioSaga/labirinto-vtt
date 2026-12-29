import type { TipoMobilia } from '../../../types/map'
import { usoDoObjeto } from '../../../lib/mobilia/usoDoObjeto'
import type { Epoca } from '../../../types/mapa/epoca'
import { ALVOS_DO_OLHAR, FAMILIA_DO_MOVEL, MESAS_DE_ESCREVER, TAMPOS_SEM_USO, type FamiliaDoMovel } from './moveis'
import type { ModeloDaRegua } from './tabela'

/*
 * O QUE CADA CÔMODO PEDE E NÃO ACEITA (22/12/2026): em quais cômodos cada família de móvel faz sentido e as peças sem as
 * quais o cômodo não se lê. Vem das arrumações típicas de `docs/design/referencias-casas/` (§2 de cada cômodo).
 */

/** Os cômodos em que cada família faz sentido. Cama no posto da guarda = o alojamento; louça na cela = a latrina dela. */
export const LUGAR_DA_FAMILIA: Readonly<Record<FamiliaDoMovel, readonly ModeloDaRegua[]>> = {
  cama: ['quarto', 'cela', 'delegacia', 'hospital'],
  cozinha: ['cozinha', 'taverna'],
  frio: ['cozinha', 'taverna', 'deposito', 'loja'],
  banheiro: ['banheiro', 'cela', 'hospital'],
  oficina: ['ferraria'],
  veiculo: ['ferraria', 'deposito'],
  culto: ['templo'],
  // O ferrador atende o cavalo na ferraria.
  animal: ['estabulo', 'paiol', 'quintal', 'ferraria'],
  quintal: ['quintal'],
}

/** A peça é de outro cômodo. */
export function foraDoLugarDela(tipo: TipoMobilia, modelo: ModeloDaRegua): boolean {
  const familia = FAMILIA_DO_MOVEL.get(tipo)
  return familia !== undefined && !LUGAR_DA_FAMILIA[familia].includes(modelo)
}

const daFamilia =
  (familia: FamiliaDoMovel) =>
  (tipo: TipoMobilia): boolean =>
    FAMILIA_DO_MOVEL.get(tipo) === familia

const um = (...tipos: readonly TipoMobilia[]) => {
  const lista: ReadonlySet<TipoMobilia> = new Set(tipos)
  return (tipo: TipoMobilia): boolean => lista.has(tipo)
}

export const ehAssento = (tipo: TipoMobilia): boolean => usoDoObjeto(tipo)?.papel === 'assento'
/** O lugar de sentar: o assento ou a mesa que já traz os dela no desenho. */
const temLugar = (tipo: TipoMobilia): boolean => ehAssento(tipo) || (usoDoObjeto(tipo)?.lugares ?? 0) > 0
/** O tampo com lugar: a mesa, o balcão e os de trabalho que a tabela de uso não lista. */
export const ehTampo = (tipo: TipoMobilia): boolean => {
  const papel = usoDoObjeto(tipo)?.papel
  return papel === 'mesa' || papel === 'balcao' || TAMPOS_SEM_USO.has(tipo)
}

export const FOGOS = um('lareira', 'lareiraDeCoifa', 'lareiraCentral', 'fogueira', 'fogao', 'fogaoAGas', 'fogaoALenhaDeFerro', 'fogaoVitoriano', 'salamandra', 'caldeirao', 'fornoDePao')
const AGUAS = um('pia', 'piaDeColuna', 'piaDupla', 'gabineteDeBanheiro', 'lavatorioComJarro', 'banheira', 'banheiraDePes', 'banheiraModerna', 'boxDeChuveiro', 'tinaDeMadeira', 'tinaComDossel', 'chuveiroColetivo')
const VASOS = um('privada', 'vasoSanitarioModerno', 'caixaSanitaria', 'caixaSanitariaAberta', 'latrinaDeBanco', 'baiaDePrivada', 'latrinaDeCela', 'vasoComPiaDeAco')
const GUARDAR = um(
  'estanteDeLivros', 'prateleiraDeDeposito', 'prateleiraDePotes', 'prateleiraDeGarrafas', 'prateleiraDeFrascos', 'estanteDePocoes', 'estanteDePneus', 'estanteDeAdega',
  'garrafeira', 'garrafeiraB', 'garrafeiraC', 'aparador', 'aparadorDeBaixela', 'guardaRoupa', 'comoda', 'armarioDeFerro', 'armarioDeVestiario', 'armarioVitrine',
  'gaveteiroDeBoticario', 'gaveteiroDeArquivo', 'armarioDeEvidencias', 'armario', 'bau', 'bauDeFerro', 'cofre', 'barril', 'barrisDeitados', 'barrisEmDuasCamadas', 'barrilNoCavalete', 'barrilNoCavaleteNS',
  'tonelDeAdega', 'caixa', 'pilhaDeCaixas', 'engradados', 'sacosDeGrao', 'anforasDeBarro', 'feno', 'troncos', 'estanteModerna', 'armarioDeRemedios',
)
const MERCADORIAS = um(
  'vitrineRefrigerada', 'vitrineRefrigeradaB', 'geladeiraDePortaDeVidro', 'gondola', 'gondolaB', 'balcaoVitrine', 'balcaoVitrineB', 'expositorGiratorio',
  'rolosDeTecido', 'caixoteDePeixe', 'suporteDeArmas', 'manequimComArmadura', 'ganchoComCarne', 'cestoDeVime', 'varaDePendurar',
  'prateleiraDeLoja', 'freezerHorizontal', 'araraDeRoupas', 'manequimDeLoja',
)

/** Um grupo de peças de que o cômodo precisa. `epoca` ausente = nas duas. */
export interface GrupoEssencial {
  readonly nome: string
  readonly serve: (tipo: TipoMobilia) => boolean
  readonly epoca?: Epoca
}

export const ESSENCIAIS: Readonly<Record<ModeloDaRegua, readonly GrupoEssencial[]>> = {
  quarto: [{ nome: 'cama', serve: daFamilia('cama') }],
  salaDeEstar: [
    { nome: 'assento', serve: temLugar },
    { nome: 'lareira, tela ou mesa', serve: (t) => ehTampo(t) || ALVOS_DO_OLHAR.has(t) },
  ],
  cozinha: [
    { nome: 'fogo', serve: FOGOS },
    { nome: 'bancada ou mesa', serve: (t) => ehTampo(t) || t === 'armario' || t === 'aparador' || t === 'bancadaModular' || t === 'bancadaModularB' || t === 'cepoDeCortar' },
    { nome: 'pia', serve: um('pia'), epoca: 'moderno' },
  ],
  banheiro: [
    { nome: 'vaso', serve: VASOS },
    { nome: 'pia ou banho', serve: AGUAS },
  ],
  taverna: [
    { nome: 'mesa ou balcão', serve: ehTampo },
    { nome: 'assento', serve: temLugar },
  ],
  loja: [
    { nome: 'balcão ou mesa de atender', serve: ehTampo },
    { nome: 'mercadoria', serve: (t) => GUARDAR(t) || MERCADORIAS(t) },
  ],
  ferraria: [
    { nome: 'forja ou banca', serve: (t) => t === 'bancadaDeFerramentas' || daFamilia('oficina')(t) },
  ],
  escritorio: [
    { nome: 'mesa de escrever', serve: (t) => ehTampo(t) || MESAS_DE_ESCREVER.has(t) },
    { nome: 'assento', serve: temLugar },
  ],
  delegacia: [
    { nome: 'mesa', serve: ehTampo },
    { nome: 'assento', serve: temLugar },
  ],
  cela: [{ nome: 'onde deitar', serve: (t) => daFamilia('cama')(t) || t === 'esteiraDePalha' || t === 'bancoDePedra' || t === 'bancoCorrido' }],
  templo: [{ nome: 'altar', serve: daFamilia('culto') }],
  salaDeRadio: [
    { nome: 'bancada de rádio', serve: um('bancadaDeRadio') },
    { nome: 'assento', serve: temLugar },
  ],
  // A enfermaria e o consultório têm o leito; a cirurgia, a mesa dela; a recepção, o balcão.
  hospital: [{ nome: 'leito, mesa de cirurgia ou balcão', serve: (t) => daFamilia('cama')(t) || t === 'mesaDeCirurgia' || t === 'balcaoDeAtendimento' }],
  deposito: [{ nome: 'o que guardar', serve: (t) => GUARDAR(t) || daFamilia('veiculo')(t) }],
  estabulo: [{ nome: 'baia', serve: um('baiaDeCavalo') }],
  paiol: [{ nome: 'feno', serve: um('feno') }],
  quintal: [{ nome: 'poço, horta ou canteiro', serve: um('poco', 'horta', 'canteiroDeFlores', 'fornoDePao', 'mesaDePatio') }],
}

/** O modelo tem régua (todos, menos a Casa inteira). */
export const ehModeloDaRegua = (modelo: string): modelo is ModeloDaRegua => Object.hasOwn(ESSENCIAIS, modelo)
