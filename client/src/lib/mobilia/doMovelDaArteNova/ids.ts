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

/** A loja, o mercado, a lanchonete e a rua (28/12/2026): as fichas moram em `lojaEMercado.ts` e `ruaModerna.ts`, ao lado. */
export const IDS_DA_LOJA_E_MERCADO = [
  'balcaoComCaixa', 'freezerHorizontal', 'carrinhoDeCompras', 'prateleiraDeLoja', 'araraDeRoupas', 'provador',
  'manequimDeLoja', 'letreiroLuminoso', 'mesaDeLanchonete', 'maquinaDeCafe',
] as const
export const IDS_DA_RUA_MODERNA = [
  'bancaDeJornal', 'conteinerDeLixo', 'posteDeRede', 'faixaDePedestre', 'parquimetro', 'caixaDeCorreio',
  'fradinho', 'bicicletario', 'quiosqueDePraca', 'placaDeRua',
] as const

/** A casa de hoje e o hospital (28/12/2026, lotes M4 e M5): as fichas moram em `casaModerna.ts` e `hospital.ts`, ao lado. */
export const IDS_DA_CASA_MODERNA = [
  'microOndas', 'camaBox', 'ventiladorDePe', 'arCondicionado', 'luminariaDeChao', 'estanteModerna',
  'mesaDeCentroDeVidro', 'sofaModerno', 'poltronaReclinavel',
] as const
export const IDS_DO_HOSPITAL = [
  'suporteDeSoro', 'monitorCardiaco', 'cadeiraDeRodas', 'biomboHospitalar', 'armarioDeRemedios',
  'carrinhoDeEmergencia', 'mesaDeCirurgia', 'cilindroDeOxigenio', 'lixeiraHospitalar',
] as const

/** O laboratório e a obra de hoje (28/12/2026, lotes M6 e M10): as fichas moram em `laboratorio.ts` e `obra.ts`, ao lado. */
export const IDS_DO_LABORATORIO = [
  'microscopio', 'centrifuga', 'capelaDeExaustao', 'estanteDeReagentes', 'geladeiraDeAmostras', 'mesaDeLuz',
  'armarioDeInflamaveis', 'lavaOlhos',
] as const
export const IDS_DA_OBRA = [
  'andaime', 'betoneira', 'cacambaDeEntulho', 'tapume', 'pilhaDeTijolos', 'sacosDeCimento', 'cavaleteDeObra', 'banheiroQuimico',
] as const

export const IDS_DA_TRANSMISSAO = [
  'bancadaDeRadio', 'radioDeMesa', 'gravadorDeRolo', 'telegrafo', 'microfoneDeMesa', 'foneDeOuvido', 'telefoneConcha', 'cornetaDeSom',
  'radarDeParede', 'consoleDeControle', 'antenaGiratoria', 'torreDeHastes',
] as const
/** O resto da sala de rádio, do mesmo pedido: os mapas, a luz, a escada e os panos. */
export const IDS_DA_SALA_DE_RADIO = [
  'mapaDeParede', 'mesaDeMapas', 'estanteDeRolos', 'bauDeViagem', 'papeisPregados', 'luminariaDeLatao', 'lustreDeLanternas', 'lanternaDeLatao',
  'feixeDeCabos', 'escadaLarga', 'tapeteComBarra', 'bandeiraComprida',
] as const
export type IdDoLaboratorio = (typeof IDS_DO_LABORATORIO)[number]
export type IdDaObra = (typeof IDS_DA_OBRA)[number]
export type IdDaTransmissao = (typeof IDS_DA_TRANSMISSAO)[number]
export type IdDaSalaDeRadio = (typeof IDS_DA_SALA_DE_RADIO)[number]
export type IdDaCasaModerna = (typeof IDS_DA_CASA_MODERNA)[number]
export type IdDoHospital = (typeof IDS_DO_HOSPITAL)[number]
export type IdDaLojaEMercado = (typeof IDS_DA_LOJA_E_MERCADO)[number]
export type IdDaRuaModerna = (typeof IDS_DA_RUA_MODERNA)[number]
export type IdDoTransporte = (typeof IDS_DO_TRANSPORTE)[number]
export type IdDoEletronico = (typeof IDS_DOS_ELETRONICOS)[number]

/** A mina (29/12/2026): o que é de quem cava. */
export const IDS_DA_MINA = [
  'veioDeMinerio', 'guinchoDeMina', 'elevadorDeMina', 'britador', 'barrilDePolvora', 'dinamite',
  'detonador', 'lampiaoDeMineiro', 'capaceteDeMineiro', 'caixoteDeFerramentas', 'placaDePerigo', 'andaimeDeMadeira',
  'plataformaDeMadeira', 'tabuasTortas',
] as const

/** A caverna (29/12/2026): o que é da gruta. */
export const IDS_DA_CAVERNA = [
  'colunaDeCaverna', 'rachaduraNoChao', 'buracoComLuz', 'pocaQuePinga', 'cristaisQueBrilham', 'cogumeloGigante',
  'cogumelosQueBrilham', 'ninhoDeGalhos', 'ossoGigante', 'pinturaRupestre', 'arcoNatural', 'portaoDeRocha',
  'ponteDeRochas', 'mochilaDeCouro',
] as const

export type IdDaMina = (typeof IDS_DA_MINA)[number]
export type IdDaCaverna = (typeof IDS_DA_CAVERNA)[number]

/** O céu steampunk (29/12/2026): a casa de máquinas, e os canos e as engrenagens. */
export const IDS_DAS_MAQUINAS_A_VAPOR = [
  'caldeiraDeFornalha', 'motorAVapor', 'turbinaAVapor', 'geradorDeCobre', 'compressorDeAr', 'prensaAVapor',
  'pistoesEmFila', 'tanqueDeVapor', 'torreDeResfriamento', 'condensador', 'mesaDeComando', 'telegrafoDeOrdens',
  'bobinaDeCobre', 'paraRaios', 'holofoteGiratorio', 'relogioDeEngrenagens', 'guindasteDeCorrente', 'bancadaDeInventor',
  'elevadorDeGrade', 'ventiladorDeChao',
] as const
export const IDS_DOS_CANOS_E_ENGRENAGENS = ['canoGrosso', 'engrenagemDeParede'] as const
export const IDS_DO_VAPOR = [...IDS_DAS_MAQUINAS_A_VAPOR, ...IDS_DOS_CANOS_E_ENGRENAGENS] as const

export type IdDaMaquinaAVapor = (typeof IDS_DAS_MAQUINAS_A_VAPOR)[number]
export type IdDoCanoOuEngrenagem = (typeof IDS_DOS_CANOS_E_ENGRENAGENS)[number]
export type IdDoVapor = (typeof IDS_DO_VAPOR)[number]

/** O céu e os dirigíveis (30/12/2026): os seis que voam primeiro, e as peças avulsas. */
export const IDS_DO_CEU = [
  'dirigivelDeGomos', 'dirigivelPequeno', 'dirigivelDeCarga', 'dirigivelDeGuerra', 'balaoDeCesto', 'planadorAVapor',
  'torreDeAtracar', 'heliceDeAeronave', 'motorDeAeronave', 'ancoraDeCeu', 'escadaDeCorda', 'sacosDeLastro',
] as const
export type IdDoCeu = (typeof IDS_DO_CEU)[number]

/** As bases no céu (30/12/2026): o que se ergue na plataforma, o que a segura no ar, a água que cai e o que passa em volta. */
export const IDS_DAS_BASES_NO_CEU = [
  'cupulaDeCobre', 'predioRedondo', 'campanario', 'balaoDeSustentacao', 'turbinaDeSustentacao', 'escadaEmCaracol', 'jardimSuspenso',
  'cascataDoCeu', 'nuvemSolta', 'passarosLonge',
] as const
export type IdDaBaseNoCeu = (typeof IDS_DAS_BASES_NO_CEU)[number]

/** A base de transmissão por fora (30/12/2026): as torres, as antenas, o que dá energia, o pátio e o que se encosta na parede. */
export const IDS_DA_BASE_POR_FORA = [
  'torreFarol', 'torreaoComFaixa', 'guaritaDePedra', 'antenaMastro', 'geradorDeFora', 'caixaDeForca', 'posteComCorrente', 'posteDeAltoFalantes',
  'holofoteDeVigia', 'heliceDeVento', 'portaoDaBase', 'muretaDaBase', 'circuloDePouso', 'trepadeiraDeParede', 'canosDeParede', 'radiografia',
] as const
export type IdDaBasePorFora = (typeof IDS_DA_BASE_POR_FORA)[number]

/** Os pontos turísticos (30/12/2026): os brinquedos do parque, o circo, o teatro e a fonte do jardim. */
export const IDS_DOS_PONTOS_TURISTICOS = [
  'montanhaRussa', 'barcoQueBalanca', 'carrinhoDeDoces', 'bilheteria', 'portalDoPasseio', 'picadeiro', 'arquibancadaEmArco', 'jaulaDoCirco',
  'fonteDancante', 'palcoDeTeatro', 'poltronasDeTeatro',
] as const
export type IdDoPontoTuristico = (typeof IDS_DOS_PONTOS_TURISTICOS)[number]
/** Vulcão e lava (30/12/2026): o que o vulcão deixa no chão, e o que se constrói junto dele. */
export const IDS_DO_VULCAO = [
  'geiserDeVapor', 'pocaDeLava', 'bombaVulcanica', 'colunaDeBasalto', 'pedraEmCorda', 'altarDeLava', 'forjaDeLava', 'canalDeLava',
  'estatuaDePedraNegra', 'casaNaCinza',
] as const
export type IdDoVulcao = (typeof IDS_DO_VULCAO)[number]
/** O dieselpunk (31/12/2026): a fábrica, a usina, o óleo, o déco e os veículos. */
export const IDS_DO_DIESELPUNK = [
  'chamineDeFabrica', 'turbogerador', 'motorADiesel', 'esteiraDeCarga', 'prensaHidraulica', 'fornoDeFundicao', 'ponteRolante', 'letreiroDeco',
  'sirene', 'relogioDePonto', 'bombaDePetroleo', 'bombaDeGasolina', 'caminhaoAntigo', 'meiaLagarta', 'tanqueDeGuerra', 'aviaoAHelice',
] as const
export type IdDoDieselpunk = (typeof IDS_DO_DIESELPUNK)[number]

/** A Marinha de guerra (31/12/2026): a muralha em que se anda por cima, a defesa, o porto e o quartel. */
export const IDS_DA_MARINHA_DE_GUERRA = [
  'muralhaReta', 'muralhaQuina', 'muralhaTorre', 'muralhaPortao', 'porticoDeEntrada', 'bateriaEmArco', 'canhaoGiratorioDuplo', 'casamata', 'torreDeComando',
  'docaSeca', 'guindasteDeCais', 'portaoDoMar', 'correnteDoPorto', 'estatuaDoAlmirante', 'obstaculosDeTreino', 'arquibancadaDeFormatura', 'armarioDeArmas',
  'bancadaDeRancho', 'painelDeComando', 'minaMaritima', 'periscopio', 'quadroDePatentes', 'rampaDeBarcos', 'celaDoMar', 'sireneDeAlarme',
  'boiaDeAmarrar',
] as const
export type IdDaMarinhaDeGuerra = (typeof IDS_DA_MARINHA_DE_GUERRA)[number]
/** A 2ª parte dos pontos turísticos (31/12/2026): o mirante, as termas, a praia, o zoológico, o museu, a feira noturna, o estádio e a corrida. */
export const IDS_DOS_PASSEIOS = [
  'torreDoRelogio', 'lunetaDeMirante', 'piscinaDeTermas', 'trampolim', 'quadraDeAreia', 'quiosqueDePalha', 'bichoDoZoologico', 'abrigoDoBicho',
  'esqueletoGigante', 'vitrineDeMuseu', 'barracaDaFeira', 'arcoDeLanternas', 'arquibancadaLonga', 'campoDoEstadio', 'torreDeLuz', 'placarDoEstadio', 'corridaDeAnimais',
] as const
export type IdDoPasseio = (typeof IDS_DOS_PASSEIOS)[number]

/** As peças das megaestruturas (31/12/2026): a ponte sobre o vão, a sombra comprida de quem é grande demais, e a muralha-barragem com o canhão dela, e o rosto e a mão do castelo-gigante. */
export const IDS_DAS_MEGAS = ['ponteDeTrelica', 'sombraDeColosso', 'barragemReta', 'barragemTorre', 'paramentoDaBarragem', 'canhaoDeBarragem', 'rostoDoColosso', 'maoDoColosso', 'cidadeQueAnda'] as const
export type IdDaMega = (typeof IDS_DAS_MEGAS)[number]

/** A peça é dos dirigíveis? */
export const ehDoCeu = (tipo: string | undefined): tipo is IdDoCeu => IDS_DO_CEU.some((id) => id === tipo)
/** A peça é das bases no céu? */
export const ehDaBaseNoCeu = (tipo: string | undefined): tipo is IdDaBaseNoCeu => IDS_DAS_BASES_NO_CEU.some((id) => id === tipo)
/** A peça é dos pontos turísticos? */
export const ehDoPontoTuristico = (tipo: string | undefined): tipo is IdDoPontoTuristico => IDS_DOS_PONTOS_TURISTICOS.some((id) => id === tipo)
/** A peça é do dieselpunk? */
export const ehPecaDoDieselpunk = (tipo: string | undefined): tipo is IdDoDieselpunk => IDS_DO_DIESELPUNK.some((id) => id === tipo)
/** A peça é da 2ª parte dos pontos turísticos? */
export const ehDoPasseio = (tipo: string | undefined): tipo is IdDoPasseio => IDS_DOS_PASSEIOS.some((id) => id === tipo)
/** A peça é do frostpunk? */
export const ehPecaDoFrostpunk = (tipo: string | undefined): tipo is IdDoFrostpunk => IDS_DO_FROSTPUNK.some((id) => id === tipo)
/** A peça é das megaestruturas? */
export const ehPecaDasMegas = (tipo: string | undefined): tipo is IdDaMega => IDS_DAS_MEGAS.some((id) => id === tipo)
/** Só o que é do céu, além das camas, guarda quatro cores (no dirigível, o balão, o casco, os detalhes e a gôndola). */
export const temQuatroCores = (tipo: string | undefined): tipo is IdDoCeu | IdDaBaseNoCeu => ehDoCeu(tipo) || ehDaBaseNoCeu(tipo)

/** O frostpunk (31/12/2026): o gerador, o que leva o calor, a mina, a casa de lata e o autômato. */
export const IDS_DO_FROSTPUNK = [
  'geradorCentral', 'torreDeCalor', 'siloComFaixa', 'tuboGigante', 'portaoDeEngrenagem', 'postoDeCarvao', 'serrariaAVapor', 'trenoAVapor', 'casaDeLata',
  'panelaoDoRefeitorio', 'sinoDeTurno', 'geloPendurado', 'automatoDeQuatroPatas',
] as const
export type IdDoFrostpunk = (typeof IDS_DO_FROSTPUNK)[number]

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
  ...IDS_DA_LOJA_E_MERCADO,
  ...IDS_DA_RUA_MODERNA,
  ...IDS_DA_CASA_MODERNA,
  ...IDS_DO_HOSPITAL,
  ...IDS_DO_LABORATORIO,
  ...IDS_DA_OBRA,
  ...IDS_DA_TRANSMISSAO,
  ...IDS_DA_SALA_DE_RADIO,
  ...IDS_DA_MINA,
  ...IDS_DA_CAVERNA,
  ...IDS_DO_VAPOR,
  ...IDS_DO_CEU,
  ...IDS_DAS_BASES_NO_CEU,
  ...IDS_DA_BASE_POR_FORA,
  ...IDS_DOS_PONTOS_TURISTICOS,
  ...IDS_DO_VULCAO,
  ...IDS_DO_DIESELPUNK,
  ...IDS_DA_MARINHA_DE_GUERRA,
  ...IDS_DOS_PASSEIOS,
  ...IDS_DO_FROSTPUNK,
  ...IDS_DAS_MEGAS,
] as const

export type IdDaArteNova = (typeof IDS_DA_ARTE_NOVA)[number]
