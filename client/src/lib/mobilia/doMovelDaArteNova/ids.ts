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

/** Os lotes do transporte e dos aparelhos (28/12/2026): as fichas moram em `transporte.ts` e `eletronicos.ts`, ao lado. */
export const IDS_DO_TRANSPORTE = [
  'viaturaDePolicia', 'ambulancia', 'moto', 'bicicleta', 'onibus', 'furgao', 'caminhao', 'carroBatido', 'foodTruck',
] as const
export const IDS_DOS_ELETRONICOS = [
  'televisao', 'notebook', 'telefoneDeMesa', 'monitorComTeclado', 'impressora', 'copiadora', 'cameraDeSeguranca',
  'caixaEletronico', 'rackDeServidor', 'painelDeMonitores',
] as const

export type IdDoTransporte = (typeof IDS_DO_TRANSPORTE)[number]
export type IdDoEletronico = (typeof IDS_DOS_ELETRONICOS)[number]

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
  ...IDS_DO_TRANSPORTE,
  ...IDS_DOS_ELETRONICOS,
] as const

export type IdDaArteNova = (typeof IDS_DA_ARTE_NOVA)[number]
