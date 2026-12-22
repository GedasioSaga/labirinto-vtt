/**
 * OS CHÃOS DA ARTE NOVA (22/12/2026, item 16 do goal): as gramas de lâmina, a terra, a areia, o folhiço e os pisos gastos,
 * juntos por lugar na lista de `embutidas.ts`. Cada arquivo traz a definição pronta, uma por forma do cartão; a primeira
 * é a que o cartão escolhe na primeira vez.
 */
import type { DefinicaoDeTextura } from '../embutidas'
import * as areiaComOndas from './areiaComOndas'
import * as assoalhoEmpenado from './assoalhoEmpenado'
import * as capimDeOutono from './capimDeOutono'
import * as folhicoDaMata from './folhicoDaMata'
import * as gramaComFolhagem from './gramaComFolhagem'
import * as gramaDeLaminas from './gramaDeLaminas'
import * as gramaGasta from './gramaGasta'
import * as lajeGasta from './lajeGasta'
import * as terraBatida from './terraBatida'

const { textura: laminas, mata, noite, curta, alta } = gramaDeLaminas

export const GRAMAS_DA_ARTE_NOVA: readonly DefinicaoDeTextura[] = [
  laminas, curta, alta, mata, noite,
  gramaComFolhagem.textura, gramaComFolhagem.miuda, gramaComFolhagem.mata, gramaComFolhagem.noite,
  capimDeOutono.textura, capimDeOutono.ferrugem, capimDeOutono.seco,
  gramaGasta.textura, gramaGasta.umida, gramaGasta.cinza, gramaGasta.terra,
]

export const FOLHICOS_DA_ARTE_NOVA: readonly DefinicaoDeTextura[] = [folhicoDaMata.textura, folhicoDaMata.ralo, folhicoDaMata.molhadoDeChuva, folhicoDaMata.noite]

export const TERRAS_DA_ARTE_NOVA: readonly DefinicaoDeTextura[] = [terraBatida.textura, terraBatida.lisa, terraBatida.ocre, terraBatida.escura, terraBatida.fria]

export const AREIAS_DA_ARTE_NOVA: readonly DefinicaoDeTextura[] = [areiaComOndas.textura, areiaComOndas.emPe, areiaComOndas.molhada, areiaComOndas.deserto, areiaComOndas.laranja]

export const ASSOALHOS_DA_ARTE_NOVA: readonly DefinicaoDeTextura[] = [assoalhoEmpenado.textura, assoalhoEmpenado.avermelhado, assoalhoEmpenado.bege, assoalhoEmpenado.emPe, assoalhoEmpenado.remendado]

export const LAJES_DA_ARTE_NOVA: readonly DefinicaoDeTextura[] = [lajeGasta.textura, lajeGasta.mato, lajeGasta.terra, lajeGasta.areia, lajeGasta.patio]
