/**
 * Os ids dos MÓVEIS DA ARTE NOVA (22/12/2026, item 16), SEM import nenhum: `tipos.ts`, que não importa nada que
 * importe algo, os lê para o `TipoMobilia`. Peça nova entra no fim daqui e nas três tabelas que o compilador cobra:
 * `moveis.ts` ao lado (ou o arquivo de lote que ele espalha, como `delegacia.ts`), `LUGARES_DE_MATERIAL` (`texturas/meioTermo/materiais.ts`) e os desenhos
 * (`texturas/meioTermo/moveis/doIndice/desenhosDaArteNova.ts`).
 */
/** O lote do escritório e da delegacia (28/12/2026): as fichas dele moram em `delegacia.ts`, ao lado. */
export const IDS_DA_DELEGACIA = [
  'mesaDeEscritorio', 'gaveteiroDeArquivo', 'quadroDeInvestigacao', 'mesaDeInterrogatorio', 'quadroBranco', 'balcaoDeAtendimento',
  'bancoDeEspera', 'armarioDeEvidencias', 'porticoDetector', 'bebedouro', 'extintor', 'celaModerna',
] as const

export type IdDaDelegacia = (typeof IDS_DA_DELEGACIA)[number]

export const IDS_DA_ARTE_NOVA = [
  'caixaReforcada', 'pilhaTortaDeCaixotes', 'caixoteNevado', 'sacosEmPilha', 'vasosDeBarro', 'caixoteAberto',
  'fardoAmarrado', 'tapeteRedondo', 'tapeteLiso', 'tapeteRasgado', 'peleDeAnimal', 'lampiaoDeMesa',
  'garrafas', 'cestaDePao', 'papeisETinteiro', 'pilhaDeLivros', 'livroAberto', 'mapaAberto',
  'ferramentasSoltas', 'moedasEmPilha', 'pedraDesabada', 'teiaEsticada', 'casuloDeTeia', 'frascosDeRemedio',
  'bocaDeCaverna', 'troncoComprido',
  'camaDesfeita', 'mesaVelha', 'cadeiraTombada', 'velasEmPunhado', 'casticalDeTresVelas', 'lareiraDeCima',
  'pilarComTampa', 'muroQuebrado', 'colunaTombada', 'cercaDeViga', 'guardaCorpoDeMadeira', 'palicadaDeToras',
  'pierTorto', 'posteDeTora', 'cordaSolta', 'cordaEsticada', 'picaretaEPa', 'vagoneteTombado',
  'sacoDeDormir', 'fogueiraApagada', 'barcoNaufragado', 'mastroDeCima',
  'mesaDeAlquimia',
  'fitaDeIsolamento', 'marcadorDeProva', 'contornoDeGiz', 'capsulasNoChao', 'pegadasNoChao', 'maletaDePericia',
  'marcaDeArrasto', 'manchaDeLuminol', 'pistolaNoChao', 'celularNoChao',
  ...IDS_DA_DELEGACIA,
] as const

export type IdDaArteNova = (typeof IDS_DA_ARTE_NOVA)[number]
