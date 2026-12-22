/**
 * OS DESENHOS DOS MÓVEIS DA ARTE NOVA (22/12/2026, item 16): o montador de cada um (a 1ª versão) e as versões dele. A
 * ficha está em `lib/mobilia/doMovelDaArteNova/moveis.ts`; `montadoresSegundaMetade.ts` e `versoes/index.ts` juntam
 * estas duas listas às de sempre.
 */
import type { IdDaArteNova } from '../../../../lib/mobilia/doMovelDaArteNova/ids'
import type { MontarMovel } from '../contexto'
import type { VersoesDesenhadas } from '../versoes'
import { montarCaixaReforcada } from '../caixaReforcada'
import { versoesDaCaixaReforcada } from '../versoes/caixaReforcadaVersoes'
import { montarPilhaTortaDeCaixotes } from '../pilhaTortaDeCaixotes'
import { versoesDaPilhaTortaDeCaixotes } from '../versoes/pilhaTortaDeCaixotesVersoes'
import { montarCaixoteNevado } from '../caixoteNevado'
import { versoesDoCaixoteNevado } from '../versoes/caixoteNevadoVersoes'
import { montarSacosEmPilha } from '../sacosEmPilha'
import { versoesDosSacosEmPilha } from '../versoes/sacosEmPilhaVersoes'
import { montarVasosDeBarro } from '../vasosDeBarro'
import { versoesDosVasosDeBarro } from '../versoes/vasosDeBarroVersoes'
import { montarCaixoteAberto } from '../caixoteAberto'
import { versoesDoCaixoteAberto } from '../versoes/caixoteAbertoVersoes'
import { montarFardoAmarrado } from '../fardoAmarrado'
import { versoesDoFardoAmarrado } from '../versoes/fardoAmarradoVersoes'
import { montarTapeteRedondo } from '../tapeteRedondo'
import { versoesDoTapeteRedondo } from '../versoes/tapeteRedondoVersoes'
import { montarTapeteLiso } from '../tapeteLiso'
import { versoesDoTapeteLiso } from '../versoes/tapeteLisoVersoes'
import { montarTapeteRasgado } from '../tapeteRasgado'
import { versoesDoTapeteRasgado } from '../versoes/tapeteRasgadoVersoes'
import { montarPeleDeAnimal } from '../peleDeAnimal'
import { versoesDaPeleDeAnimal } from '../versoes/peleDeAnimalVersoes'
import { montarLampiaoDeMesa } from '../lampiaoDeMesa'
import { versoesDoLampiaoDeMesa } from '../versoes/lampiaoDeMesaVersoes'
import { montarGarrafas } from '../garrafas'
import { versoesDasGarrafas } from '../versoes/garrafasVersoes'
import { montarCestaDePao } from '../cestaDePao'
import { versoesDaCestaDePao } from '../versoes/cestaDePaoVersoes'
import { montarPapeisETinteiro } from '../papeisETinteiro'
import { versoesDosPapeisETinteiro } from '../versoes/papeisETinteiroVersoes'
import { montarPilhaDeLivros } from '../pilhaDeLivros'
import { versoesDaPilhaDeLivros } from '../versoes/pilhaDeLivrosVersoes'
import { montarLivroAberto } from '../livroAberto'
import { versoesDoLivroAberto } from '../versoes/livroAbertoVersoes'
import { montarMapaAberto } from '../mapaAberto'
import { versoesDoMapaAberto } from '../versoes/mapaAbertoVersoes'
import { montarFerramentasSoltas } from '../ferramentasSoltas'
import { versoesDasFerramentasSoltas } from '../versoes/ferramentasSoltasVersoes'
import { montarMoedasEmPilha } from '../moedasEmPilha'
import { versoesDasMoedasEmPilha } from '../versoes/moedasEmPilhaVersoes'
import { montarPedraDesabada } from '../pedraDesabada'
import { versoesDoPedraDesabada } from '../versoes/pedraDesabadaVersoes'
import { montarTeiaEsticada } from '../teiaEsticada'
import { versoesDaTeiaEsticada } from '../versoes/teiaEsticadaVersoes'
import { montarCasuloDeTeia } from '../casuloDeTeia'
import { versoesDoCasuloDeTeia } from '../versoes/casuloDeTeiaVersoes'
import { montarFrascosDeRemedio } from '../frascosDeRemedio'
import { versoesDosFrascosDeRemedio } from '../versoes/frascosDeRemedioVersoes'
import { montarBocaDeCaverna } from '../bocaDeCaverna'
import { versoesDaBocaDeCaverna } from '../versoes/bocaDeCavernaVersoes'
import { montarTroncoComprido } from '../troncoComprido'
import { versoesDoTroncoComprido } from '../versoes/troncoCompridoVersoes'

export const MONTADORES_DA_ARTE_NOVA = {
  caixaReforcada: montarCaixaReforcada,
  pilhaTortaDeCaixotes: montarPilhaTortaDeCaixotes,
  caixoteNevado: montarCaixoteNevado,
  sacosEmPilha: montarSacosEmPilha,
  vasosDeBarro: montarVasosDeBarro,
  caixoteAberto: montarCaixoteAberto,
  fardoAmarrado: montarFardoAmarrado,
  tapeteRedondo: montarTapeteRedondo,
  tapeteLiso: montarTapeteLiso,
  tapeteRasgado: montarTapeteRasgado,
  peleDeAnimal: montarPeleDeAnimal,
  lampiaoDeMesa: montarLampiaoDeMesa,
  garrafas: montarGarrafas,
  cestaDePao: montarCestaDePao,
  papeisETinteiro: montarPapeisETinteiro,
  pilhaDeLivros: montarPilhaDeLivros,
  livroAberto: montarLivroAberto,
  mapaAberto: montarMapaAberto,
  ferramentasSoltas: montarFerramentasSoltas,
  moedasEmPilha: montarMoedasEmPilha,
  pedraDesabada: montarPedraDesabada,
  teiaEsticada: montarTeiaEsticada,
  casuloDeTeia: montarCasuloDeTeia,
  frascosDeRemedio: montarFrascosDeRemedio,
  bocaDeCaverna: montarBocaDeCaverna,
  troncoComprido: montarTroncoComprido,
} as const satisfies Record<IdDaArteNova, MontarMovel>

export const VERSOES_DA_ARTE_NOVA = {
  caixaReforcada: versoesDaCaixaReforcada,
  pilhaTortaDeCaixotes: versoesDaPilhaTortaDeCaixotes,
  caixoteNevado: versoesDoCaixoteNevado,
  sacosEmPilha: versoesDosSacosEmPilha,
  vasosDeBarro: versoesDosVasosDeBarro,
  caixoteAberto: versoesDoCaixoteAberto,
  fardoAmarrado: versoesDoFardoAmarrado,
  tapeteRedondo: versoesDoTapeteRedondo,
  tapeteLiso: versoesDoTapeteLiso,
  tapeteRasgado: versoesDoTapeteRasgado,
  peleDeAnimal: versoesDaPeleDeAnimal,
  lampiaoDeMesa: versoesDoLampiaoDeMesa,
  garrafas: versoesDasGarrafas,
  cestaDePao: versoesDaCestaDePao,
  papeisETinteiro: versoesDosPapeisETinteiro,
  pilhaDeLivros: versoesDaPilhaDeLivros,
  livroAberto: versoesDoLivroAberto,
  mapaAberto: versoesDoMapaAberto,
  ferramentasSoltas: versoesDasFerramentasSoltas,
  moedasEmPilha: versoesDasMoedasEmPilha,
  pedraDesabada: versoesDoPedraDesabada,
  teiaEsticada: versoesDaTeiaEsticada,
  casuloDeTeia: versoesDoCasuloDeTeia,
  frascosDeRemedio: versoesDosFrascosDeRemedio,
  bocaDeCaverna: versoesDaBocaDeCaverna,
  troncoComprido: versoesDoTroncoComprido,
} as const satisfies Record<IdDaArteNova, VersoesDesenhadas>
