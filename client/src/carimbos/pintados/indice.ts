/**
 * OS DESENHOS DAS PEÇAS VISTAS DE CIMA, por id (22/12/2026, item 16). Pesado de propósito: puxa o motor dos móveis e
 * todas as famílias. Só o trabalhador que pinta (`pintados.worker.ts`), a volta em fatias (`arteDosPintados.ts`, por
 * `import()`) e os testes o abrem; nada do pacote de partida importa daqui.
 */
import type { CarimboDePixels, CarimboPintado } from './pintura'
import * as anelDeFolhas from './anelDeFolhas'
import * as anelDeOnda from './anelDeOnda'
import * as arvoreNuaDeCima from './arvoreNuaDeCima'
import * as bolhaNaAgua from './bolhaNaAgua'
import * as capimDaMargem from './capimDaMargem'
import * as capimEmEstrela from './capimEmEstrela'
import * as capimSeco from './capimSeco'
import * as caveiraSolta from './caveiraSolta'
import * as claroDeSol from './claroDeSol'
import * as cogumelosMiudos from './cogumelosMiudos'
import * as copaAberta from './copaAberta'
import * as copaAbertaNevada from './copaAbertaNevada'
import * as copaAbertaOutono from './copaAbertaOutono'
import * as copaEncantada from './copaEncantada'
import * as copaGrande from './copaGrande'
import * as copaGrandeNevada from './copaGrandeNevada'
import * as copaRedonda from './copaRedonda'
import * as copaRedondaNevada from './copaRedondaNevada'
import * as copaRedondaOutono from './copaRedondaOutono'
import * as cristaisEmRoseta from './cristaisEmRoseta'
import * as cristalDeitado from './cristalDeitado'
import * as crostaDeGelo from './crostaDeGelo'
import * as entulhoMiudo from './entulhoMiudo'
import * as estalactiteCaida from './estalactiteCaida'
import * as estalagmiteDeCima from './estalagmiteDeCima'
import * as fachoDeLuz from './fachoDeLuz'
import * as falhaDeTerra from './falhaDeTerra'
import * as fiosDeMargem from './fiosDeMargem'
import * as florzinhasSoltas from './florzinhasSoltas'
import * as folhaAvulsa from './folhaAvulsa'
import * as folhagemNaSombra from './folhagemNaSombra'
import * as folhasBoiando from './folhasBoiando'
import * as folhicoMiudo from './folhicoMiudo'
import * as franjaDeGrama from './franjaDeGrama'
import * as fungoAceso from './fungoAceso'
import * as galhosNus from './galhosNus'
import * as heraEmCacho from './heraEmCacho'
import * as heraEmCordao from './heraEmCordao'
import * as ilhaDeMato from './ilhaDeMato'
import * as lajesSoltas from './lajesSoltas'
import * as lascasDeCristal from './lascasDeCristal'
import * as lascasDeMadeira from './lascasDeMadeira'
import * as lascasDeRocha from './lascasDeRocha'
import * as lentilhaDagua from './lentilhaDagua'
import * as lequeDeCapim from './lequeDeCapim'
import * as livroCaido from './livroCaido'
import * as manchaDeUmidade from './manchaDeUmidade'
import * as moedasSoltas from './moedasSoltas'
import * as moitaDensa from './moitaDensa'
import * as moitaEmRoseta from './moitaEmRoseta'
import * as moitaPontuda from './moitaPontuda'
import * as nenufar from './nenufar'
import * as nuvemDeFolhinhas from './nuvemDeFolhinhas'
import * as ossoAvulso from './ossoAvulso'
import * as palmeiraDeCima from './palmeiraDeCima'
import * as papeisSoltos from './papeisSoltos'
import * as pedraDaCaverna from './pedraDaCaverna'
import * as pedraDeMargem from './pedraDeMargem'
import * as pedraGrande from './pedraGrande'
import * as pedraMedia from './pedraMedia'
import * as pedraMiuda from './pedraMiuda'
import * as pedraNevada from './pedraNevada'
import * as pedrasNoPeDaParede from './pedrasNoPeDaParede'
import * as pedraSubmersa from './pedraSubmersa'
import * as pedriscoRalo from './pedriscoRalo'
import * as pinheiroDeCima from './pinheiroDeCima'
import * as pinheiroDeCimaNevado from './pinheiroDeCimaNevado'
import * as placaDeNeve from './placaDeNeve'
import * as plantaDeFolhaLarga from './plantaDeFolhaLarga'
import * as platoDeRocha from './platoDeRocha'
import * as pocaRasa from './pocaRasa'
import * as raizComprida from './raizComprida'
import * as reflexoNaAgua from './reflexoNaAgua'
import * as rochaDeCaverna from './rochaDeCaverna'
import * as rochaRente from './rochaRente'
import * as rochedoFacetado from './rochedoFacetado'
import * as rochedoNevado from './rochedoNevado'
import * as romboNoPiso from './romboNoPiso'
import * as nuvemSolta from './nuvemSolta'
import * as sombraDeNuvem from './sombraDeNuvem'
import * as sujeiraDeCanto from './sujeiraDeCanto'
import * as tabuasSoltas from './tabuasSoltas'
import * as tapeteDeMusgo from './tapeteDeMusgo'
import * as teiaDeCanto from './teiaDeCanto'
import * as tijolosCaidos from './tijolosCaidos'
import * as touceiraDeCapim from './touceiraDeCapim'
import * as trevinho from './trevinho'
import * as tufoDeCapim from './tufoDeCapim'
import * as vagaLumes from './vagaLumes'
import * as veioDeLava from './veioDeLava'
import { soltaPintada } from './soltas'

const ARQUIVOS: ReadonlyArray<Readonly<Record<string, unknown>>> = [
  copaRedonda,
  copaRedondaOutono,
  copaRedondaNevada,
  copaAberta,
  copaAbertaOutono,
  copaAbertaNevada,
  copaGrande,
  copaGrandeNevada,
  pinheiroDeCima,
  pinheiroDeCimaNevado,
  palmeiraDeCima,
  copaEncantada,
  arvoreNuaDeCima,
  galhosNus,
  moitaPontuda,
  moitaDensa,
  moitaEmRoseta,
  plantaDeFolhaLarga,
  tufoDeCapim,
  capimEmEstrela,
  lequeDeCapim,
  touceiraDeCapim,
  capimSeco,
  franjaDeGrama,
  capimDaMargem,
  ilhaDeMato,
  folhagemNaSombra,
  folhaAvulsa,
  folhicoMiudo,
  anelDeFolhas,
  trevinho,
  florzinhasSoltas,
  nuvemDeFolhinhas,
  heraEmCacho,
  heraEmCordao,
  tapeteDeMusgo,
  raizComprida,
  pedraMedia,
  pedraGrande,
  pedraMiuda,
  pedriscoRalo,
  rochedoFacetado,
  platoDeRocha,
  rochaRente,
  pedrasNoPeDaParede,
  pedraDeMargem,
  pedraSubmersa,
  lascasDeRocha,
  estalagmiteDeCima,
  pedraDaCaverna,
  rochaDeCaverna,
  estalactiteCaida,
  pedraNevada,
  rochedoNevado,
  placaDeNeve,
  crostaDeGelo,
  anelDeOnda,
  fiosDeMargem,
  reflexoNaAgua,
  bolhaNaAgua,
  pocaRasa,
  nenufar,
  folhasBoiando,
  lentilhaDagua,
  cristaisEmRoseta,
  cristalDeitado,
  lascasDeCristal,
  cogumelosMiudos,
  fungoAceso,
  entulhoMiudo,
  tijolosCaidos,
  lajesSoltas,
  romboNoPiso,
  tabuasSoltas,
  lascasDeMadeira,
  ossoAvulso,
  caveiraSolta,
  moedasSoltas,
  papeisSoltos,
  livroCaido,
  manchaDeUmidade,
  falhaDeTerra,
  sujeiraDeCanto,
  teiaDeCanto,
  vagaLumes,
  veioDeLava,
  fachoDeLuz,
  claroDeSol,
  sombraDeNuvem,
  nuvemSolta,
]

function ehPintado(valor: unknown): valor is CarimboPintado | CarimboDePixels {
  return typeof valor === 'object' && valor !== null && ('cena' in valor || 'pixels' in valor) && 'casas' in valor
}

export const PINTADOS: ReadonlyMap<string, CarimboPintado | CarimboDePixels> = new Map(
  ARQUIVOS.flatMap((arquivo) => Object.values(arquivo)).flatMap((valor) => (ehPintado(valor) ? [[valor.id, valor] as const] : [])),
)

/** O desenho de um tipo: a peça da lista, ou a planta e a pedra que o mestre pegou do chão, que não estão no painel. */
export const desenhoDoTipo = (id: string): CarimboPintado | CarimboDePixels | undefined => PINTADOS.get(id) ?? soltaPintada(id)
