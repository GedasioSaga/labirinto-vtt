/**
 * OS DESENHOS DAS PEÇAS VISTAS DE CIMA, por id (22/12/2026, item 16). Pesado de propósito: puxa o motor dos móveis e
 * todas as famílias. Só o trabalhador que pinta (`pintados.worker.ts`), a volta em fatias (`arteDosPintados.ts`, por
 * `import()`) e os testes o abrem; nada do pacote de partida importa daqui.
 */
import type { CarimboPintado } from './pintura'
import * as anelDeFolhas from './anelDeFolhas'
import * as arvoreNuaDeCima from './arvoreNuaDeCima'
import * as capimDaMargem from './capimDaMargem'
import * as capimEmEstrela from './capimEmEstrela'
import * as capimSeco from './capimSeco'
import * as caveiraSolta from './caveiraSolta'
import * as copaAberta from './copaAberta'
import * as copaAbertaNevada from './copaAbertaNevada'
import * as copaAbertaOutono from './copaAbertaOutono'
import * as copaEncantada from './copaEncantada'
import * as copaGrande from './copaGrande'
import * as copaGrandeNevada from './copaGrandeNevada'
import * as copaRedonda from './copaRedonda'
import * as copaRedondaNevada from './copaRedondaNevada'
import * as copaRedondaOutono from './copaRedondaOutono'
import * as entulhoMiudo from './entulhoMiudo'
import * as falhaDeTerra from './falhaDeTerra'
import * as florzinhasSoltas from './florzinhasSoltas'
import * as folhaAvulsa from './folhaAvulsa'
import * as folhagemNaSombra from './folhagemNaSombra'
import * as folhicoMiudo from './folhicoMiudo'
import * as franjaDeGrama from './franjaDeGrama'
import * as galhosNus from './galhosNus'
import * as heraEmCacho from './heraEmCacho'
import * as heraEmCordao from './heraEmCordao'
import * as ilhaDeMato from './ilhaDeMato'
import * as lajesSoltas from './lajesSoltas'
import * as lascasDeMadeira from './lascasDeMadeira'
import * as lequeDeCapim from './lequeDeCapim'
import * as livroCaido from './livroCaido'
import * as manchaDeUmidade from './manchaDeUmidade'
import * as moedasSoltas from './moedasSoltas'
import * as moitaDensa from './moitaDensa'
import * as moitaEmRoseta from './moitaEmRoseta'
import * as moitaPontuda from './moitaPontuda'
import * as nuvemDeFolhinhas from './nuvemDeFolhinhas'
import * as ossoAvulso from './ossoAvulso'
import * as palmeiraDeCima from './palmeiraDeCima'
import * as papeisSoltos from './papeisSoltos'
import * as pedraDeMargem from './pedraDeMargem'
import * as pedraGrande from './pedraGrande'
import * as pedraMedia from './pedraMedia'
import * as pedraMiuda from './pedraMiuda'
import * as pedrasNoPeDaParede from './pedrasNoPeDaParede'
import * as pedraSubmersa from './pedraSubmersa'
import * as pedriscoRalo from './pedriscoRalo'
import * as pinheiroDeCima from './pinheiroDeCima'
import * as pinheiroDeCimaNevado from './pinheiroDeCimaNevado'
import * as plantaDeFolhaLarga from './plantaDeFolhaLarga'
import * as platoDeRocha from './platoDeRocha'
import * as raizComprida from './raizComprida'
import * as rochaRente from './rochaRente'
import * as rochedoFacetado from './rochedoFacetado'
import * as romboNoPiso from './romboNoPiso'
import * as sujeiraDeCanto from './sujeiraDeCanto'
import * as tabuasSoltas from './tabuasSoltas'
import * as tapeteDeMusgo from './tapeteDeMusgo'
import * as teiaDeCanto from './teiaDeCanto'
import * as tijolosCaidos from './tijolosCaidos'
import * as touceiraDeCapim from './touceiraDeCapim'
import * as trevinho from './trevinho'
import * as tufoDeCapim from './tufoDeCapim'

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
]

function ehPintado(valor: unknown): valor is CarimboPintado {
  return typeof valor === 'object' && valor !== null && 'cena' in valor && 'casas' in valor
}

export const PINTADOS: ReadonlyMap<string, CarimboPintado> = new Map(
  ARQUIVOS.flatMap((arquivo) => Object.values(arquivo)).flatMap((valor) => (ehPintado(valor) ? [[valor.id, valor] as const] : [])),
)
