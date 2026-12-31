/**
 * OS CHÃOS DA ARTE NOVA (22/12/2026, item 16 do goal): as gramas de lâmina, a terra, a areia, o folhiço, os pisos de pedra,
 * a caverna, a pedra vulcânica, as neves e o claro de sol, juntos por lugar na lista de `embutidas.ts`. Cada arquivo traz a definição pronta, uma por forma do cartão; a primeira
 * é a que o cartão escolhe na primeira vez.
 */
import type { DefinicaoDeTextura } from '../embutidas'
import * as areiaComOndas from './areiaComOndas'
import * as areiaEmVolta from './areiaEmVolta'
import * as assoalhoEmpenado from './assoalhoEmpenado'
import * as blocosMisturados from './blocosMisturados'
import * as capimDeOutono from './capimDeOutono'
import * as cavernaComCristais from './cavernaComCristais'
import * as cavernaDeLascas from './cavernaDeLascas'
import * as cavernaLisa from './cavernaLisa'
import * as cavernaUmida from './cavernaUmida'
import * as claroDeSol from './claroDeSol'
import * as doVulcao from './doVulcao'
import * as ferroRebitado from './ferroRebitado'
import * as folhicoDaMata from './folhicoDaMata'
import * as gradeSobreOVao from './gradeSobreOVao'
import * as gramaComFolhagem from './gramaComFolhagem'
import * as gramaDeLaminas from './gramaDeLaminas'
import * as gramaGasta from './gramaGasta'
import * as lajeadoMiudo from './lajeadoMiudo'
import * as lajeDeQuinaClara from './lajeDeQuinaClara'
import * as lajeGasta from './lajeGasta'
import * as madeiraComFriso from './madeiraComFriso'
import * as neveComCisco from './neveComCisco'
import * as neveDeCacos from './neveDeCacos'
import * as neveRala from './neveRala'
import * as pedraVulcanica from './pedraVulcanica'
import * as pisoDeLatao from './pisoDeLatao'
import * as gradeSobreANuvem from './gradeSobreANuvem'
import * as mosaicoDoCeu from './mosaicoDoCeu'
import * as pedraDoCeu from './pedraDoCeu'
import * as daMarinha from './daMarinha'
import * as lajeDeBase from './lajeDeBase'
import * as terraBatida from './terraBatida'
import * as tunelComRodas from './tunelComRodas'

const { textura: laminas, mata, noite, curta, alta } = gramaDeLaminas

export const GRAMAS_DA_ARTE_NOVA: readonly DefinicaoDeTextura[] = [
  laminas, curta, alta, mata, noite,
  gramaComFolhagem.miuda, gramaComFolhagem.textura, gramaComFolhagem.mata, gramaComFolhagem.noite,
  capimDeOutono.textura, capimDeOutono.ferrugem, capimDeOutono.seco,
  gramaGasta.textura, gramaGasta.umida, gramaGasta.cinza, gramaGasta.terra,
]

export const FOLHICOS_DA_ARTE_NOVA: readonly DefinicaoDeTextura[] = [folhicoDaMata.textura, folhicoDaMata.ralo, folhicoDaMata.molhadoDeChuva, folhicoDaMata.noite]

export const TERRAS_DA_ARTE_NOVA: readonly DefinicaoDeTextura[] = [terraBatida.textura, terraBatida.lisa, terraBatida.ocre, terraBatida.escura, terraBatida.fria]

export const AREIAS_DA_ARTE_NOVA: readonly DefinicaoDeTextura[] = [areiaComOndas.textura, areiaComOndas.emPe, areiaComOndas.molhada, areiaComOndas.deserto, areiaComOndas.laranja]
/** As areias e os campos em volta das cidades (P57, P66): fora do painel, quem as põe é o cartão da cidade. */
export const AREIAS_EM_VOLTA: readonly DefinicaoDeTextura[] = [areiaEmVolta.deserto, areiaEmVolta.deFerro, ...areiaEmVolta.CAMPOS]

export const ASSOALHOS_DA_ARTE_NOVA: readonly DefinicaoDeTextura[] = [assoalhoEmpenado.textura, assoalhoEmpenado.avermelhado, assoalhoEmpenado.bege, assoalhoEmpenado.emPe, assoalhoEmpenado.remendado]

export const LAJES_DA_ARTE_NOVA: readonly DefinicaoDeTextura[] = [
  lajeGasta.textura, lajeGasta.mato, lajeGasta.terra, lajeGasta.areia, lajeGasta.patio,
  lajeDeQuinaClara.textura, lajeDeQuinaClara.gasta, lajeDeQuinaClara.trincada, lajeDeQuinaClara.falhada, lajeDeQuinaClara.comAreia,
  lajeadoMiudo.textura, lajeadoMiudo.tabaco, lajeadoMiudo.ardosia, lajeadoMiudo.falhado,
  blocosMisturados.textura, blocosMisturados.miudo, blocosMisturados.mordido, blocosMisturados.noite,
]

export const CAVERNAS_DA_ARTE_NOVA: readonly DefinicaoDeTextura[] = [
  cavernaLisa.textura, cavernaLisa.quaseLisa, cavernaLisa.esverdeada, cavernaLisa.petroleo, cavernaLisa.lilas,
  cavernaDeLascas.textura, cavernaDeLascas.cinza, cavernaDeLascas.terra, cavernaDeLascas.laranja, cavernaDeLascas.clara,
]

/** O subsolo (29/12/2026): a caverna com veio de cristal, a úmida e o túnel com marca de roda. */
export const CHAOS_DO_SUBSOLO: readonly DefinicaoDeTextura[] = [cavernaComCristais.textura, cavernaComCristais.ambar, cavernaUmida.textura, cavernaUmida.comMusgo, tunelComRodas.textura, tunelComRodas.emPe]

/** A casa de máquinas (29/12/2026): a chapa de ferro, a grade sobre o vão, o latão com desenho e a madeira com friso. */
export const CHAOS_DA_CASA_DE_MAQUINAS: readonly DefinicaoDeTextura[] = [
  ferroRebitado.textura, ferroRebitado.comFrisoDeLatao, gradeSobreOVao.textura, gradeSobreOVao.comCanosEmbaixo,
  pisoDeLatao.textura, pisoDeLatao.comLosangos, madeiraComFriso.textura, madeiraComFriso.emPe,
]

/** As bases no céu (30/12/2026): a laje clara, o mosaico de latão e pedra e a grade sobre a nuvem. */
export const CHAOS_DO_CEU: readonly DefinicaoDeTextura[] = [
  pedraDoCeu.textura, pedraDoCeu.emFiadas, mosaicoDoCeu.textura, mosaicoDoCeu.emEscamas, gradeSobreANuvem.textura, gradeSobreANuvem.comRemendos,
]

/** A base de transmissão (30/12/2026): a laje clara do pátio, lisa e com a faixa pintada. */
export const CHAOS_DA_BASE: readonly DefinicaoDeTextura[] = [lajeDeBase.textura, ...lajeDeBase.comFaixa]

export const VULCANICAS_DA_ARTE_NOVA: readonly DefinicaoDeTextura[] = [pedraVulcanica.textura, pedraVulcanica.calma, pedraVulcanica.chocolate, pedraVulcanica.quente]

/** O vulcão (30/12/2026): a crosta rachada, a cinza funda e a obsidiana. No fim da lista. */
export const CHAOS_DO_VULCAO: readonly DefinicaoDeTextura[] = [
  doVulcao.crostaComBrasa, doVulcao.crostaViva, doVulcao.cinzaFunda, doVulcao.cinzaFundaComPedras, doVulcao.obsidianaPolida, doVulcao.obsidianaComBrasa,
]

/** O dieselpunk (31/12/2026): seis cartões de duas formas. No fim da lista. */
export { CHAOS_DO_DIESELPUNK } from './doDieselpunk'
/** O frostpunk (31/12/2026): seis cartões de duas formas e a neve derretida. No fim da lista. */
export { CHAOS_DO_FROSTPUNK } from './doFrostpunk'
/** A Marinha (31/12/2026): o convés claro, a chapa antiderrapante, o pátio com a rosa dos ventos e o concreto do cais. No fim da lista. */
export const CHAOS_DA_MARINHA: readonly DefinicaoDeTextura[] = [
  daMarinha.convesClaro, daMarinha.convesCinzento, daMarinha.chapaCinza, daMarinha.chapaAzul, daMarinha.patioPintado, daMarinha.patioGasto, daMarinha.cimentoSeco, daMarinha.cimentoMolhado,
]

export const NEVES_DA_ARTE_NOVA: readonly DefinicaoDeTextura[] = [
  neveDeCacos.textura, neveDeCacos.grandes, neveDeCacos.manchas, neveDeCacos.luar,
  neveComCisco.textura, neveComCisco.rala, neveComCisco.cheia,
  neveRala.textura, neveRala.cheia, neveRala.terra,
]

/** De pintar por cima de outro chão, com força baixa, como a Sombra lisa. Aposentados: só para o mapa que já os tem. */
export const CLAROS_DA_ARTE_NOVA: readonly DefinicaoDeTextura[] = [claroDeSol.textura, claroDeSol.doDia, claroDeSol.deLuar]
