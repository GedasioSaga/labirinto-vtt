import type { EstadoDoEditor } from './estadoDoEditor'
import type { AcoesDosObjetos } from './acoesDosObjetos'
import type { AcoesDaCena } from './acoesDaCena'
import type { AcoesDaCaverna } from './fatiaDaCaverna'
import type { AcoesDoCeu } from './fatiaDoCeu'
import type { AcoesDaTransmissao } from './fatiaDaTransmissao'
import type { AcoesDoDieselpunk } from './fatiaDoDieselpunk'
import type { AcoesDosLugares } from './fatiaDosLugares'
import type { AcoesDoRelevo } from './fatiaDoRelevo'
import type { AcoesDasPocas } from './fatiaDasPocas'
import type { AcoesDosRastros } from './fatiaDosRastros'
import type { AcoesDoGas } from './fatiaDoGas'
import type { AcoesDosTrens } from './fatiaDosTrens'
import type { AcoesDaEnchente } from './fatiaDaEnchente'
import type { AcoesDaVida } from './fatiaDaVida'
import type { AcoesDaGente } from './fatiaDaGente'
import type { AcoesDoCanhao } from './fatiaDoCanhao'
import type { AcoesDoAbreEFecha } from './fatiaDoAbreEFecha'
import type { AcoesDaPlaca } from './fatiaDaPlaca'
import type { AcoesDaParedeCurva } from './fatiaDaParedeCurva'
import type { AcoesDoExtintor } from './fatiaDoExtintor'
import type { AcoesDoRalo } from './fatiaDoRalo'
import type { AcoesDasPlataformas } from './fatiaDasPlataformas'
import type { AcoesDaVista } from './fatiaDaVista'
import type { AcoesDoInterior } from './fatiaDoInterior'
import type { AcoesDaAutomacao } from './fatiaDaAutomacao'
import type { AcoesDaEdicaoEmMassa } from './fatiaDaEdicaoEmMassa'
import type { AcoesDaMasmorra } from './fatiaDaMasmorra'
import type { AcoesDasAreasPresas } from './fatiaDasAreasPresas'
import type { AcoesDasBordas } from './fatiaDasBordas'
import type { AcoesDasCoberturas } from './fatiaDasCoberturas'
import type { AcoesDosPredios } from './fatiaDosPredios'
import type { AcoesDaEpoca } from './fatiaDaEpoca'
import type { AcoesDaAtmosfera } from './fatiaDaAtmosfera'
import type { AcoesDasSombras } from './fatiaDasSombras'
import type { AcoesDoAvisoDeUso } from './fatiaDoAvisoDeUso'
import type { AcoesDoEco } from './fatiaDoEco'
import type { AcoesDoForaDoMapa } from './fatiaDoForaDoMapa'
import type { AcoesDoMovimento } from './fatiaDoMovimento'
import type { AcoesDosConjuntos } from './fatiaDosConjuntos'
import type { AcoesDaLoja } from './fatiaDaLoja'
import type { AcoesDoVideo } from './fatiaDoVideo'
import type { AcoesDoVisualDasFichas } from './fatiaDoVisualDasFichas'
import type { AcoesDoVisualNovo } from './fatiaDoVisualNovo'

/** As ações do visual novo (goal de 22/12/2026), uma interface por assunto. */
type AcoesDoGoal2212 = AcoesDoVisualNovo & AcoesDaLoja & AcoesDasSombras & AcoesDasBordas & AcoesDosConjuntos & AcoesDaMasmorra & AcoesDasCoberturas & AcoesDaEdicaoEmMassa & AcoesDoVideo & AcoesDoMovimento & AcoesDoVisualDasFichas & AcoesDasAreasPresas & AcoesDoAvisoDeUso & AcoesDoEco & AcoesDosPredios & AcoesDaEpoca

/**
 * O estado inteiro da store do mapa (`useMapStore`, `stores/mapStore.ts`), em
 * três partes por assunto: o editor (mapa, desfazer, seleção, ferramentas), as
 * ações dos objetos e as ações da cena.
 */
export interface MapStoreState extends EstadoDoEditor, AcoesDaPlaca, AcoesDaParedeCurva, AcoesDosObjetos, AcoesDaCena, AcoesDaCaverna, AcoesDoRelevo, AcoesDoCeu, AcoesDaTransmissao, AcoesDoDieselpunk, AcoesDosLugares, AcoesDasPocas, AcoesDosRastros, AcoesDaEnchente, AcoesDaVida, AcoesDaGente, AcoesDoGas, AcoesDoCanhao, AcoesDoRalo, AcoesDoAbreEFecha, AcoesDoExtintor, AcoesDasPlataformas, AcoesDaVista, AcoesDoInterior, AcoesDaAutomacao, AcoesDosTrens, AcoesDoForaDoMapa, AcoesDaAtmosfera, AcoesDoGoal2212 {}
