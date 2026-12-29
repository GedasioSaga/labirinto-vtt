import type { TipoMobilia } from '../../types/map'
import type { PadraoDaZona } from '../../types/mapa/epoca'
import { cadeiraDaCena, daParede, mesaCom, mesaNaParede, type CenaDoMeio, type GrupoDoMeio, type ReceitaDoMeio } from './gruposDoMeio'
import type { ModeloDaRegua } from './regua/tabela'

/*
 * O QUE A MUITA PÕE A MAIS (24/12/2026, item 17): a sala da Muita é a da Média com mais coisa, e aqui mora a lista do que
 * cada cômodo ganha, tirada das mesmas referências do arranjo (`docs/design/referencias-casas/`, o inventário de cada
 * cômodo). Só peças do catálogo de hoje. Quem escolhe o lugar e confere é `quantidadeNaSala.ts`.
 */

/** Quando a peça entra; tudo ausente = sempre, uma vez. */
interface Quando extends Partial<Pick<ReceitaDoMeio, 'epoca' | 'padroes' | 'variantes' | 'vezes'>> {
  /** As variantes em que ela não faz sentido. */
  readonly fora?: readonly string[]
  /** Só se a sala não tem nenhuma. */
  readonly seFalta?: true
  /** Enfeite: a escolha sem enfeites não a põe. */
  readonly enfeite?: true
}

const M = { epoca: 'medieval' } as const // o literal é a `Epoca`
const X = { epoca: 'moderno' } as const // idem
const POBRE: readonly PadraoDaZona[] = ['pobre']
const DE_POSSE: readonly PadraoDaZona[] = ['medio', 'rico']

/** Uma peça de costas na parede. */
function uma(tipo: TipoMobilia, { fora, seFalta, enfeite, vezes = 1, ...quando }: Quando = {}): ReceitaDoMeio {
  const serve = (c: CenaDoMeio): boolean => fora?.includes(c.variante) !== true && !(seFalta === true && c.quantas(tipo) > 0) && (enfeite !== true || c.enfeites)
  return { ...quando, vezes, monta: (c) => (serve(c) ? daParede(tipo) : null) }
}
const grupo = (monta: (c: CenaDoMeio) => GrupoDoMeio | null, quando: Partial<ReceitaDoMeio> = {}): ReceitaDoMeio => ({ vezes: 1, ...quando, monta })

const semMesaDeEscrever = (c: CenaDoMeio): boolean => c.quantas('escrivaninha') + c.quantas('mesaComComputador') + c.quantas('mesaDeEscritorio') === 0
const escrivaninha = (c: CenaDoMeio): GrupoDoMeio | null => (semMesaDeEscrever(c) ? mesaNaParede('escrivaninha', cadeiraDaCena(c), { sul: 1 }) : null)

const ENFERMARIA = ['enfermaria']
/** As salas do Hospital que não são o quarto dos leitos. */
const DE_ATENDER = ['recepcao', 'consultorio']
/** A lanchonete de hoje: barril e saco de grão são da taverna. */
const LANCHONETE = ['lanchonete']
/** Um só, e nunca na sala de época. */
const AR_CONDICIONADO = uma('arCondicionado', { ...X, padroes: DE_POSSE, fora: ['salaVitoriana'], seFalta: true })
const LATRINA = ['latrina']
const VASO = uma('vaso', { enfeite: true })
const CABIDE = uma('cabideDeParede', { seFalta: true })
const TOCHA = uma('tochaDeParede', { ...M, vezes: 2 })

/** As receitas da Muita por modelo: todos os da régua (a Casa inteira fica com o arranjo dela). */
export const RECEITAS_DA_MUITA: Readonly<Record<ModeloDaRegua, readonly ReceitaDoMeio[]>> = {
  quarto: [
    uma('comoda'), uma('guardaRoupa', { padroes: DE_POSSE, seFalta: true }), uma('bau', { padroes: DE_POSSE }), uma('estanteDeLivros', { padroes: DE_POSSE }), uma('poltrona', { padroes: DE_POSSE, seFalta: true }),
    uma('caixa', { padroes: POBRE, vezes: 2 }), uma('trouxaDeRoupa', { padroes: POBRE }), uma('barril', { ...M, padroes: POBRE }), grupo(escrivaninha, { padroes: DE_POSSE }),
    uma('cestoDeRoupa'), CABIDE, uma('espelhoDeParede', { padroes: DE_POSSE, enfeite: true }), AR_CONDICIONADO, VASO,
  ],
  banheiro: [
    uma('cestoDeRoupa', { fora: LATRINA }), uma('balde', { ...M }), uma('lixeiraDePedal', { ...X, seFalta: true }), uma('armarioDeBanheiro', { fora: LATRINA }), uma('toalheiro', { fora: LATRINA }),
    uma('prateleiraDeToalhas', { fora: LATRINA }), uma('prateleiraDeFrascos', { fora: LATRINA }), uma('banqueta'), CABIDE, uma('espelhoDeParede', { fora: LATRINA, seFalta: true, enfeite: true }), VASO,
  ],
  ferraria: [
    // Tudo na parede: o meio da oficina é de quem trabalha (`oficina.md`, O-8 e O-11).
    uma('barril', { vezes: 2 }), uma('caixa', { vezes: 2 }), uma('prateleiraDeDeposito'), uma('troncos', { fora: ['oficinaMecanica'] }), uma('balde'), uma('pilhaDeLingotes', { ...M }),
    uma('bancadaDeFerramentas'), uma('caixaDeLenha', { ...M }), uma('rodaDeCarroca', { ...M }), uma('painelDeFerreiro', { ...M, seFalta: true }), uma('painelDeCarpinteiro', { ...X, seFalta: true }),
    uma('armarioDeFerro', { ...X }), uma('engradados', { ...X }), uma('tamborQuimico', { ...X, vezes: 2 }), uma('estanteDePneus', { ...X, variantes: ['oficinaMecanica'] }), uma('pilhaDePneus', { ...X, variantes: ['oficinaMecanica'] }),
  ],
  escritorio: [
    uma('estanteDeLivros', { vezes: 2 }), uma('armarioDeFerro', { ...X, vezes: 2 }), uma('bau', { vezes: 2 }), uma('aparador', { padroes: DE_POSSE }), uma('poltrona', { padroes: DE_POSSE }), uma('caixa', { padroes: POBRE }),
    uma('globoTerrestre', { padroes: DE_POSSE, seFalta: true, enfeite: true }), uma('relogioDePe', { padroes: DE_POSSE, seFalta: true, enfeite: true }), uma('quadroDeAvisos', { ...X, seFalta: true }), CABIDE, VASO,
  ],
  delegacia: [
    uma('bancoCorrido', { fora: ['interrogatorio'] }), uma('armarioDeFerro', { ...X, vezes: 2 }), uma('bauDeFerro'), uma('barril', { ...M }), uma('caixa', { vezes: 2 }), uma('manequimComArmadura', { ...M }),
    uma('estanteDeLivros', { ...X }), uma('quadroDeAvisos', { seFalta: true }), uma('quadroDeChaves', { seFalta: true }), CABIDE, TOCHA,
  ],
  cela: [
    uma('bancoDePedra', { seFalta: true, fora: ['refemNobre'] }), uma('trouxaDeRoupa', { fora: ['masmorra'] }), uma('mesinhaDeCela', { seFalta: true, fora: ['refemNobre'] }), uma('caixa'), uma('bolaDeFerroComCorrente', { ...M, seFalta: true, fora: ['refemNobre'] }),
    uma('bau', { variantes: ['refemNobre'] }), uma('estanteDeLivros', { variantes: ['refemNobre'] }), uma('corrente', { ...M, seFalta: true, fora: ['refemNobre'] }),
    uma('cabideDeParede', { variantes: ['refemNobre'], seFalta: true }), uma('vaso', { variantes: ['refemNobre'], enfeite: true }),
  ],
  templo: [
    uma('bancoCorrido', { ...M, vezes: 2 }), uma('bancoCorrido', { ...X, fora: ENFERMARIA, vezes: 2 }), uma('bancoDeEspera', { ...X, variantes: ENFERMARIA, vezes: 2 }), uma('estatua', { fora: ENFERMARIA, vezes: 2 }), uma('candelabroDeChao', { ...M, vezes: 2 }), uma('velasEOferendas', { fora: ENFERMARIA, vezes: 2 }), uma('pedestalComLivro', { seFalta: true }),
    uma('bau', { padroes: DE_POSSE }), uma('aparador', { ...M, variantes: ENFERMARIA }), uma('armarioDeRemedios', { ...X, variantes: ENFERMARIA }), uma('prateleiraDeFrascos', { variantes: ENFERMARIA }), uma('balde', { ...M, variantes: ENFERMARIA }),
    uma('lixeiraHospitalar', { ...X, variantes: ENFERMARIA }), uma('vaso', { vezes: 2, enfeite: true }),
    uma('tapecariaDeParede', { ...M, vezes: 2, enfeite: true }), uma('estandarteDePe', { ...M, padroes: DE_POSSE, enfeite: true }),
  ],
  hospital: [
    uma('armarioDeRemedios', { ...X, fora: ['recepcao'], vezes: 2 }), uma('bancoDeEspera', { ...X, fora: ['cirurgia', 'consultorio'], vezes: 2 }),
    uma('carrinhoDeEmergencia', { ...X, fora: DE_ATENDER }), uma('cilindroDeOxigenio', { ...X, fora: DE_ATENDER, vezes: 2 }),
    uma('estanteModerna', { ...X, variantes: DE_ATENDER, seFalta: true }), uma('gaveteiroDeArquivo', { ...X, fora: ['cirurgia'], vezes: 2 }),
    uma('bebedouro', { ...X, fora: ['cirurgia'], seFalta: true }), uma('extintor', { ...X, seFalta: true }), uma('lixeiraHospitalar', X),
    uma('prateleiraDeFrascos', { ...M, vezes: 2 }), uma('aparador', M), uma('bancoCorrido', { ...M, vezes: 2 }), uma('balde', M),
    uma('candelabroDeChao', { ...M, enfeite: true }), uma('vaso', { fora: ['cirurgia'], vezes: 2, enfeite: true }),
  ],
  salaDeRadio: [
    uma('gaveteiroDeArquivo', { vezes: 2 }), uma('estanteDeRolos', { seFalta: true }), uma('estanteDeLivros', { padroes: DE_POSSE }), uma('caixa', { vezes: 2 }), uma('bauDeViagem'),
    uma('papeisPregados', { vezes: 2, enfeite: true }), uma('mapaDeParede', { seFalta: true, enfeite: true }), uma('lanternaDeLatao', { enfeite: true }), CABIDE, VASO,
  ],
  deposito: [
    uma('caixa', { vezes: 3 }), uma('barril', { vezes: 3 }), uma('sacosDeGrao', { fora: ['garagem', 'adega'], vezes: 2 }), uma('pilhaDeCaixas'), uma('sacosEmPilha', { fora: ['garagem', 'adega'] }), uma('engradados', { ...X, vezes: 2 }),
    uma('paletesDeMadeira', { ...X, fora: ['adega', 'despensa'], vezes: 2 }), uma('tamborQuimico', { ...X, fora: ['adega', 'despensa', 'poraoDeRaizes'] }), uma('anforasDeBarro', { ...M, vezes: 2 }),
    uma('prateleiraDePotes', { variantes: ['despensa', 'poraoDeRaizes'], vezes: 2 }), uma('prateleiraDeDeposito', { fora: ['adega'] }), uma('barrisDeitados', { variantes: ['adega'], vezes: 2 }), uma('cestoDeVime', { fora: ['garagem'] }), uma('escadaDeMao', { seFalta: true }),
  ],
  estabulo: [
    uma('feno', { vezes: 2 }), uma('cocho'), uma('sacosDeGrao', { vezes: 2 }), uma('balde', { vezes: 2 }), uma('barril', { vezes: 2 }), uma('caixa'), uma('carrinhoDeMao', { seFalta: true }), uma('prateleiraDeDeposito', { seFalta: true }),
    uma('rodaDeCarroca', { ...M }), uma('painelDeCarpinteiro', { seFalta: true }), uma('escadaDeMao', { seFalta: true }),
  ],
  paiol: [
    uma('feno', { vezes: 2 }), uma('sacosDeGrao', { vezes: 2 }), uma('sacosEmPilha'), uma('barril', { vezes: 2 }), uma('caixa', { vezes: 2 }), uma('troncos'), uma('cestoDeVime'), uma('carrinhoDeMao', { seFalta: true }), uma('escadaDeMao', { seFalta: true }),
  ],
  quintal: [
    uma('canteiroDeFlores', { vezes: 2 }), uma('bancoDePraca'), uma('horta', { padroes: ['pobre', 'medio'] }), uma('galinheiro', { padroes: ['pobre', 'medio'], seFalta: true }), uma('varalDeRoupa', { seFalta: true }), uma('troncos'), uma('barril'),
    uma('carrinhoDeMao', { seFalta: true }), uma('vaso', { vezes: 3, enfeite: true }), uma('balde'), grupo((c) => (c.quantas('mesaDePatio') > 0 ? null : mesaCom('patio', 'mesaDePatio', cadeiraDaCena(c), { norte: 1, sul: 1 }))),
  ],
  taverna: [
    uma('barril', { fora: LANCHONETE, vezes: 3 }), uma('barrisDeitados', { fora: LANCHONETE }), uma('caixa', { vezes: 2 }), uma('aparador'), uma('bancoCorrido', { vezes: 2 }), uma('pilhaDeCaixas'), uma('sacosDeGrao', { fora: LANCHONETE }),
    uma('engradados', { ...X, variantes: LANCHONETE, vezes: 2 }), uma('alvoDeDardos', { seFalta: true, enfeite: true }), CABIDE, TOCHA, VASO,
  ],
  loja: [
    uma('prateleiraDeDeposito', { fora: ['livraria', 'boticario'], vezes: 2 }), uma('estanteDeLivros', { variantes: ['livraria'], vezes: 2 }), uma('prateleiraDePotes', { variantes: ['base', 'boticario'], vezes: 2 }), uma('caixa', { vezes: 2 }), uma('barril', { ...M, fora: ['livraria', 'alfaiate'], vezes: 2 }),
    uma('sacosDeGrao', { ...M, variantes: ['base', 'boticario'] }), uma('cestoDeVime', { ...M, vezes: 2 }), uma('bau', { ...M }), uma('engradados', { ...X, vezes: 2 }), uma('freezerHorizontal', { ...X, variantes: ['base', 'conveniencia'], seFalta: true }), uma('aparador', { padroes: DE_POSSE }), uma('rolosDeTecido', { variantes: ['alfaiate', 'base'], vezes: 2 }), uma('bancoCorrido', { seFalta: true }), CABIDE, VASO,
  ],
  cozinha: [
    uma('armario', { padroes: DE_POSSE }), uma('aparador'), uma('prateleiraDePotes', { vezes: 2 }), uma('barril', { vezes: 2 }), uma('sacosDeGrao', { vezes: 2 }), uma('cestoDeVime', { vezes: 2 }), uma('caixa'), uma('balde', { ...M }), uma('lixeiraDePedal', { ...X, seFalta: true }),
    uma('cestoDeGarrafas'), uma('nichoDeCopos'), uma('barraDePanelas', { seFalta: true }), VASO,
  ],
  salaDeEstar: [
    uma('estanteDeLivros', { padroes: DE_POSSE }), uma('aparador'), uma('bau'), uma('comoda', { padroes: DE_POSSE }), uma('caixa', { padroes: POBRE }), uma('barril', { ...M, padroes: POBRE }), uma('bancoCorrido', { padroes: POBRE, ...M }), uma('cestoDeVime'),
    uma('relogioDePe', { padroes: DE_POSSE, seFalta: true, enfeite: true }), uma('globoTerrestre', { padroes: DE_POSSE, seFalta: true, enfeite: true }), AR_CONDICIONADO, CABIDE, uma('vaso', { vezes: 2, enfeite: true }),
  ],
}
