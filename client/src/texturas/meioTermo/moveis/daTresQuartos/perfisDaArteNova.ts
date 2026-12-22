/**
 * OS PERFIS DA VISTA 3/4 DOS MÓVEIS DA ARTE NOVA (22/12/2026, item 16), como cada desenhista os provou no visor: o que
 * é baixo e mora na mesa não ganha beirada (`espessura: 0`), o que é volume de pano ou monte fica em pé (o derivado
 * fatiava o fardo e sumia com um saco), e o que já traz a própria luz passa sem mudança (`propria`).
 */
import type { IdDaArteNova } from '../../../../lib/mobilia/doMovelDaArteNova/ids'
import { SOMBRA_DO_TAPETE } from '../tapete'
import { DERIVADO, EM_PE, FORCA_DA_SOMBRA_DAS_PILHAS, type PerfilDoTresQuartos } from './perfil'

const DE_MESA: PerfilDoTresQuartos = { modo: 'derivado', espessura: 0 }
const DE_MONTE: PerfilDoTresQuartos = { modo: 'em-pe', forcaDaSombraDeBaixo: FORCA_DA_SOMBRA_DAS_PILHAS }
const DE_TAPETE: PerfilDoTresQuartos = { modo: 'derivado', alturaSolta: SOMBRA_DO_TAPETE.z }

export const PERFIS_DA_ARTE_NOVA = {
  caixaReforcada: EM_PE,
  pilhaTortaDeCaixotes: DE_MONTE,
  caixoteNevado: EM_PE,
  sacosEmPilha: DE_MONTE,
  vasosDeBarro: EM_PE,
  caixoteAberto: EM_PE,
  fardoAmarrado: EM_PE,
  tapeteRedondo: DE_TAPETE,
  tapeteLiso: DE_TAPETE,
  tapeteRasgado: DE_TAPETE,
  peleDeAnimal: { modo: 'derivado', propria: true },
  lampiaoDeMesa: { modo: 'em-pe', propria: true },
  garrafas: DE_MESA,
  cestaDePao: DE_MESA,
  papeisETinteiro: DE_MESA,
  pilhaDeLivros: DE_MESA,
  livroAberto: DE_MESA,
  mapaAberto: DE_MESA,
  ferramentasSoltas: { modo: 'em-pe', propria: true },
  moedasEmPilha: DERIVADO,
  pedraDesabada: DE_MONTE,
  teiaEsticada: DERIVADO,
  casuloDeTeia: { modo: 'derivado', propria: true },
  frascosDeRemedio: DE_MESA,
  bocaDeCaverna: DE_MONTE,
  troncoComprido: EM_PE,
} as const satisfies Record<IdDaArteNova, PerfilDoTresQuartos>
