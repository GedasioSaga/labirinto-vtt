import type { MapData, Prop, TipoMobilia } from '../../types/map'
import { movelDeCadaCoisa } from './oQueEstaEmCima'
import { ehMovelDeImagem } from '../../lib/mobilia/moveisDeImagem'
import { movelEmTresQuartos } from '../../lib/mobilia/vistaTresQuartos'

/*
 * A ALTURA DO TAMPO NA VISTA 3/4 (23/12/2026, item 15). Na 3/4 o tampo de cada móvel sobe a altura dele, e o que está em
 * cima sobe junto: com uma subida só para todos, a maleta da estante aparecia flutuando na frente das prateleiras.
 */

/** Quanto sobe o que está numa mesa, em px de mundo: 0,56 casa da imagem (50 px), a altura da mesa posta (`ALTURA_DA_MESA_POSTA`). */
const ALTURA_DA_MESA = 28

/**
 * Os móveis em que o tampo não fica na altura da mesa (4 px ou mais de diferença), em px de mundo. É medida do desenho, e
 * `drawPropSilhouettes.meioTermo.test.ts` a confere com a 3/4 de cada um.
 */
const ALTURA_DO_TAMPO: Readonly<Partial<Record<TipoMobilia, number>>> = {
  estanteDeLivros: 80,
  estanteDePocoes: 80,
  prateleiraDeDeposito: 75,
  armario: 76,
  guardaRoupa: 85,
  armarioDeFerro: 60,
  armarioDeEvidencias: 60,
  gaveteiroDeArquivo: 43,
  armarioDeBanheiro: 68,
  prateleiraDeToalhas: 63,
  prateleiraDePotes: 61,
  prateleiraDeFrascos: 66,
  altar: 37,
  altarRedondo: 50,
  lavatorioComJarro: 36,
  pedestalComLivro: 38,
  prateleiraDeLoja: 50,
  mesaDeLanchonete: 37,
  balcaoComCaixa: 32,
  freezerHorizontal: 32,
  conteinerDeLixo: 39,
  caixaDeCorreio: 41,
  // A casa de hoje e o hospital (28/12/2026).
  mesaDeCentroDeVidro: 21,
  estanteModerna: 68,
  mesaDeCirurgia: 41,
  carrinhoDeEmergencia: 46,
  armarioDeRemedios: 66,
  // O laboratório de hoje (28/12/2026).
  mesaDeLuz: 36,
  estanteDeReagentes: 58,
  armarioDeInflamaveis: 57,
  // A sala de rádio (29/12/2026).
  consoleDeControle: 38,
  mesaDeMapas: 32,
  estanteDeRolos: 54,
  bauDeViagem: 22,
  // A casa de máquinas (29/12/2026). A bancada de inventor tem a altura da mesa.
  mesaDeComando: 35,
}

/** Quanto o tampo deste móvel sobe na 3/4. O móvel de imagem tem um desenho só: não sobe nada. */
export function alturaDoTampo(tipo: TipoMobilia | undefined): number {
  if (ehMovelDeImagem(tipo)) return 0
  return (tipo === undefined ? undefined : ALTURA_DO_TAMPO[tipo]) ?? ALTURA_DA_MESA
}

const NENHUMA: ReadonlyMap<string, number> = new Map()

/**
 * A altura do móvel em que está cada coisa marcada `emCima` que sai em 3/4, pelo id dela. A que não tem móvel embaixo fica de fora; o móvel que o mestre deixou visto de cima não sobe.
 * `quais`: quem só quer saber de uma coisa não paga a conta de todas.
 */
export function alturasDasCoisas(props: readonly Prop[], vistaDosMoveis: MapData['vistaDosMoveis'], quais: (coisa: Prop) => boolean = () => true): ReadonlyMap<string, number> {
  const donos = movelDeCadaCoisa(props, (p) => quais(p) && movelEmTresQuartos(p, vistaDosMoveis))
  return donos.size === 0 ? NENHUMA : new Map([...donos].map(([id, movel]) => [id, movelEmTresQuartos(movel, vistaDosMoveis) ? alturaDoTampo(movel.mobilia) : 0]))
}

/** As que já trazem a subida da mesa pintada na imagem (`alturaSolta` no perfil da 3/4): falta só o que o móvel passa dela. */
const JA_SOBEM: ReadonlySet<Prop['mobilia']> = new Set<Prop['mobilia']>(['pratos', 'pratoDeCarne', 'maquinaDeEscrever', 'centroDeMesa'])

/**
 * Quanto a coisa em cima do móvel (`Prop.emCima`, item 15) sobe na 3/4, em px de mundo. Sem isso ela fica no pé da mesa, que
 * subiu sozinha. `alturaDoMovel`: a de `alturasDasCoisas`; sem ela, a da mesa. O desenho e o selo do objeto usam a mesma.
 */
export function subidaDeCima(coisa: Pick<Prop, 'emCima' | 'mobilia'>, alturaDoMovel: number | undefined): number {
  return coisa.emCima === true ? (alturaDoMovel ?? ALTURA_DA_MESA) - (JA_SOBEM.has(coisa.mobilia) ? ALTURA_DA_MESA : 0) : 0
}
