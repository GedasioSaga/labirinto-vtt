import type { TipoMobilia } from '../../../types/map'

/*
 * O QUE CADA MÓVEL É PARA A RÉGUA (22/12/2026): de qual cômodo ele é, se vive de costas na parede e quanto pede livre na
 * frente, o que é pequeno, o que é um só por sala e o que vale a pena olhar. Só listas: a conta é `faltas.ts`.
 *
 * MÓVEL NOVO no Mobiliar: entra aqui se for de um cômodo só (`FAMILIA_DO_MOVEL`) ou de parede (`FRENTE_DO_MOVEL`). Fora
 * das listas ele só conta no chão, no vazio e no caminho.
 */

/** A família do móvel que tem lugar certo. Quem não está aqui pode ir a qualquer cômodo. */
export type FamiliaDoMovel = 'cama' | 'cozinha' | 'frio' | 'banheiro' | 'oficina' | 'veiculo' | 'culto' | 'animal' | 'quintal'

const DAS_FAMILIAS: Readonly<Record<FamiliaDoMovel, readonly TipoMobilia[]>> = {
  cama: [
    'catre', 'camaDeCasal', 'camaDeDossel', 'catreDesarrumado', 'camaDeCaixotes', 'camaDeTrapos', 'camaArmario', 'camaDesfeita', 'catreDeFerro', 'beliche',
    'leitoHospitalar', 'macaComLencol', 'berco', 'bercoDeBalanco', 'bercoDeVime', 'camaBox',
  ],
  cozinha: [
    'fogao', 'fogaoAGas', 'fogaoALenhaDeFerro', 'fogaoVitoriano', 'pia', 'bancadaModular', 'bancadaModularB', 'bancadaDeCanto', 'ilhaDeCozinha',
    'fornoDePaoDeParede', 'barraDePanelas', 'trempeComPanela',
  ],
  frio: ['geladeira'],
  banheiro: [
    'privada', 'vasoSanitarioModerno', 'caixaSanitaria', 'caixaSanitariaAberta', 'latrinaDeBanco', 'baiaDePrivada', 'mictorioDeCalha', 'bide', 'boxDeChuveiro',
    'chuveiroColetivo', 'banheira', 'banheiraModerna', 'banheiraDePes', 'banheiraEmbutida', 'tinaComDossel', 'piaDeColuna', 'piaDupla', 'gabineteDeBanheiro',
  ],
  oficina: ['fornalha', 'bigorna', 'fole', 'tornoDeVolante', 'bancaDeCarpinteiro', 'bancaDeCarpinteiroB', 'morsaDePoste', 'cadinhoDeFundicao'],
  veiculo: ['carroAntigo', 'carroModerno', 'viaturaDePolicia', 'ambulancia', 'moto', 'bicicleta', 'onibus', 'furgao', 'caminhao', 'carroBatido', 'foodTruck', 'caminhaoAntigo', 'meiaLagarta', 'tanqueDeGuerra', 'aviaoAHelice'],
  culto: ['altar', 'altarRedondo', 'lajeDeSacrificio', 'pocoDeSangue', 'circuloMagico', 'caixao'],
  animal: ['baiaDeCavalo', 'cocho', 'galinheiro'],
  quintal: ['poco', 'horta', 'canteiroDeFlores', 'varalDeRoupa'],
}

const FAMILIAS: readonly FamiliaDoMovel[] = ['cama', 'cozinha', 'frio', 'banheiro', 'oficina', 'veiculo', 'culto', 'animal', 'quintal']

export const FAMILIA_DO_MOVEL: ReadonlyMap<TipoMobilia, FamiliaDoMovel> = new Map(FAMILIAS.flatMap((f) => DAS_FAMILIAS[f].map((t): [TipoMobilia, FamiliaDoMovel] => [t, f])))

/**
 * O móvel que vive de costas na parede, e quantas casas livres ele pede na frente para se abrir, cozinhar ou sentar
 * (0 = não pede: a cama se usa pelos lados, e o caminho já confere). Os números: `quarto.md` Q-7 (0,75), `cozinha.md`
 * C-2 e C-5 (1), `banheiro.md` B-1 e B-2 (1), `loja.md` e `adega.md` (0,5), menos a folga do desenho.
 */
export const FRENTE_DO_MOVEL: Readonly<Partial<Record<TipoMobilia, number>>> = {
  // Fogo e cozinha.
  lareira: 0.75, lareiraDeCoifa: 0.75, fogao: 0.75, fogaoAGas: 0.75, fogaoALenhaDeFerro: 0.75, fogaoVitoriano: 0.75, geladeira: 0.75, pia: 0.75,
  // A bancada do canto do L fica atrás da bancada vizinha: ela só pede a parede.
  bancadaModular: 0, bancadaModularB: 0, armario: 0.5, fornoDePaoDeParede: 0.75,
  // Banheiro.
  privada: 0.5, vasoSanitarioModerno: 0.5, caixaSanitaria: 0.5, caixaSanitariaAberta: 0.5, latrinaDeBanco: 0.5, piaDeColuna: 0.5, piaDupla: 0.5,
  gabineteDeBanheiro: 0.5, lavatorioComJarro: 0.5, armarioDeBanheiro: 0.4,
  // Guardar.
  estanteDeLivros: 0.5, prateleiraDeDeposito: 0.5, prateleiraDePotes: 0.5, prateleiraDeGarrafas: 0.5, estanteDePocoes: 0.5, estanteDePneus: 0.5,
  estanteDeAdega: 0.5, garrafeira: 0.5, garrafeiraB: 0.5, garrafeiraC: 0.5, aparador: 0.5, aparadorDeBaixela: 0.5, guardaRoupa: 0.5, closetEmbutido: 0.5,
  comoda: 0.5, comodaComEspelho: 0.5, armarioDeFerro: 0.5, armarioDeVestiario: 0.5, armarioVitrine: 0.5, gaveteiroDeBoticario: 0.5, vitrineRefrigerada: 0.5,
  vitrineRefrigeradaB: 0.5, suporteDeArmas: 0.5, cofre: 0.5, gaveteiroDeArquivo: 0.5, armarioDeEvidencias: 0.5,
  caixaEletronico: 0.5, copiadora: 0.5, rackDeServidor: 0.5, prateleiraDeLoja: 0.5, freezerHorizontal: 0.5, provador: 0.5,
  estanteModerna: 0.5, armarioDeRemedios: 0.5, radarDeParede: 0.5, consoleDeControle: 0.5, estanteDeRolos: 0.5,
  // Sala e quarto.
  // A tela se vê por cima da mesa de centro (a frente dela é do sofá, não de quem passa).
  tvComRack: 0, catre: 0, camaDeCasal: 0, camaDeDossel: 0, catreDesarrumado: 0, camaDesfeita: 0, camaBox: 0,
}

/** O que pende da parede ou do teto: não ocupa o chão nem barra o passo. */
export const PENDURADAS: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>([
  'tochaDeParede', 'cabideDeParede', 'espelhoDeParede', 'quadroDeChaves', 'cartazDeProcurado', 'alvoDeDardos', 'chapeuECapaNoPrego', 'cestoDoTeto',
  'tapecariaDeParede', 'grilhoesDeParede', 'corrente', 'barraDePanelas', 'painelDeFerreiro', 'painelDeCarpinteiro', 'suporteDeTenazes', 'nichoDeCopos',
  'prateleiraDePratos', 'pintura', 'esquentadorDeCama', 'portaPapel', 'prateleiraDeToalhas', 'suporteDeBarrasDoTeto', 'varaDePendurar', 'quadroDeInvestigacao', 'cameraDeSeguranca', 'letreiroLuminoso', 'arCondicionado',
  'mapaDeParede', 'papeisPregados', 'lanternaDeLatao', 'bandeiraComprida', 'lustreDeLanternas',
])

/** O que se pisa sem encher o chão: o tapete e o que serve de tapete. */
export const TAPETES: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>([
  'tapete', 'tapeteLongo', 'tapeteDeBanheiro', 'tapeteRedondo', 'tapeteLiso', 'tapeteRasgado', 'peleDeAnimal', 'soleiraDeLareira', 'esteiraDePalha', 'tapeteComBarra',
])

/** A coisa pequena, que no real encosta em alguma coisa (`objetos-e-paredes.md`, regra 12). */
export const PEQUENAS: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>([
  'barril', 'caixa', 'balde', 'cestoDeVime', 'vaso', 'baldeDeDejetos', 'cestoDeRoupa', 'lixeiraDePedal', 'cestoDeGarrafas', 'engradados', 'sacosDeGrao',
  'anforasDeBarro', 'caixaDeLenha', 'mala', 'trouxaDeRoupa', 'pilhaDeLingotes', 'tamborQuimico', 'cepoDeCortar', 'bau', 'bauDeFerro', 'bebedouro', 'extintor',
  'ventiladorDePe', 'lixeiraHospitalar', 'cilindroDeOxigenio', 'bauDeViagem', 'cornetaDeSom', 'feixeDeCabos',
])

/** O assento fundo: na sala de estar, mesmo de costas na parede, ele precisa de algo para olhar (a cadeira encostada só está guardada). */
export const ESTOFADOS: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>(['sofa', 'sofaDeCanto', 'poltrona', 'cadeiraDeBalanco', 'sofaModerno', 'poltronaReclinavel'])

/** A mesa de escrever: uma escrivaninha sem cadeira não se usa. */
export const MESAS_DE_ESCREVER: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>(['escrivaninha', 'mesaComComputador', 'mesaDeEscritorio', 'bancadaDeRadio'])
/** A mesa baixa, que não tem cadeira. */
export const MESAS_BAIXAS: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>(['mesaDeCentro', 'barrilMesa', 'mesinhaComAbajur', 'mesaDeCentroDeVidro'])

/** O tampo em que se senta ou se trabalha e que `usoDoObjeto` não lista como mesa nem balcão. */
export const TAMPOS_SEM_USO: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>([
  ...MESAS_DE_ESCREVER, 'mesaDeGuerra', 'mesaDeCorte', 'mesaDeSinuca', 'mesaDeQuedaDeBraco', 'bancaDeCarpinteiro', 'bancaDeCarpinteiroB', 'bancadaDeFerramentas',
  'mesaDeBanhoDoBebe', 'tabuaDeJanela', 'piano', 'pianoDeCauda', 'balcaoVitrine', 'balcaoVitrineB', 'tornoDeVolante', 'rodaDeOleiro', 'mesaDeMapas',
])

/** O que dá motivo para um assento estar virado para lá, fora as mesas, os balcões e os outros assentos. */
export const ALVOS_DO_OLHAR: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>([
  'lareira', 'lareiraDeCoifa', 'lareiraCentral', 'fogueira', 'salamandra', 'braseiro', 'caldeirao', 'fornoDePao', 'fogao', 'fogaoALenhaDeFerro', 'fornalha',
  'tvComRack', 'altar', 'altarRedondo', 'caixao', 'circuloMagico', 'palcoDeBardo', 'pedestalComLivro', 'poco', 'horta', 'canteiroDeFlores', 'tinaDeMadeira', 'banheira', 'banheiraDePes', 'bigorna', 'radarDeParede',
])

/** A peça de que uma sala tem uma só: duas iguais dizem "loja de móveis". */
export const UMA_POR_SALA: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>([
  'piano', 'pianoDeCauda', 'fogao', 'fogaoAGas', 'fogaoALenhaDeFerro', 'fogaoVitoriano', 'geladeira', 'lareira', 'lareiraDeCoifa', 'lareiraCentral', 'altar',
  'altarRedondo', 'camaDeCasal', 'camaDeDossel', 'tvComRack', 'banheira', 'banheiraDePes', 'poco', 'cofre', 'palcoDeBardo', 'balcaoDeTaverna', 'fornalha', 'camaBox', 'arCondicionado', 'radarDeParede', 'mesaDeMapas',
])
