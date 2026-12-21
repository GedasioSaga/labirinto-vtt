import type { EstadoDoEditor } from './estadoDoEditor'
import type { AcoesDosObjetos } from './acoesDosObjetos'
import type { AcoesDaCena } from './acoesDaCena'
import type { AcoesDasPocas } from './fatiaDasPocas'
import type { AcoesDosRastros } from './fatiaDosRastros'
import type { AcoesDoGas } from './fatiaDoGas'
import type { AcoesDaEnchente } from './fatiaDaEnchente'
import type { AcoesDaVida } from './fatiaDaVida'
import type { AcoesDaGente } from './fatiaDaGente'
import type { AcoesDoCanhao } from './fatiaDoCanhao'
import type { AcoesDoRalo } from './fatiaDoRalo'
import type { AcoesDasPlataformas } from './fatiaDasPlataformas'
import type { AcoesDaVista } from './fatiaDaVista'
import type { AcoesDoInterior } from './fatiaDoInterior'
import type { AcoesDaAutomacao } from './fatiaDaAutomacao'

/**
 * O estado inteiro da store do mapa (`useMapStore`, `stores/mapStore.ts`), em
 * três partes por assunto: o editor (mapa, desfazer, seleção, ferramentas), as
 * ações dos objetos e as ações da cena.
 */
export interface MapStoreState extends EstadoDoEditor, AcoesDosObjetos, AcoesDaCena, AcoesDasPocas, AcoesDosRastros, AcoesDaEnchente, AcoesDaVida, AcoesDaGente, AcoesDoGas, AcoesDoCanhao, AcoesDoRalo, AcoesDasPlataformas, AcoesDaVista, AcoesDoInterior, AcoesDaAutomacao {}
