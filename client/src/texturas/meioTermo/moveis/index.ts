/**
 * MÓVEIS COM TEXTURA do Meio-Termo, vista "de cima com volume": os 11 tipos do
 * catálogo (6 da fatia MT2 e 5 da MT3: cerca reta e curva, armário, aparador,
 * fogueira e tapete) e a montagem da cena de um móvel a partir do DESENHO
 * (tipo, Frente/Lado, materiais, pegada em casas, forma do tapete, volta da
 * cerca, semente).
 */
import { IDS_DA_ARTE_NOVA } from '../../../lib/mobilia/doMovelDaArteNova/ids'
import type { TipoMobilia } from '../../../lib/mobilia/tipos'
import type { PontoDoMuro } from '../../../lib/mobilia/muroDeFogo'
import { ehDesenhadaComTinta, paletaDoObjeto, type PinturaDoObjeto } from '../../../lib/mobilia/pinturaDoObjeto'
import type { FormaDoTapete } from '../../../types/map'
import { LUGARES_DE_MATERIAL, ehMaterial, type OpcaoDeMaterial } from '../materiais'
import { tintaContida } from '../tintaContida'
import { G, materialDaPeca, type LadoDoMovel, type MateriaisDoMovel, type MontarMovel, type PrepararCena } from './contexto'
import { criarPecas, pintarCena, type Cena, type LimitesDaImagem, type MaterialDaPeca } from './motor'
import { montadorDaVersao } from './versoes'
import { movelQueMexe } from './pecasQueMexem'
import { passagemDesenhada } from './passagensDesenhadas'
import { prepararMontanhaGrande, prepararMontanhaMedia, prepararMontanhaPequena } from './montanha'
import { cenaEmTresQuartos, girarCena, perfilDoTresQuartos, pintaOGiroNaTresQuartos } from './tresQuartos'
import { MONTADORES_DA_PRIMEIRA_METADE } from './doIndice/montadoresPrimeiraMetade'
import { MONTADORES_DA_SEGUNDA_METADE } from './doIndice/montadoresSegundaMetade'

/**
 * O desenho de cada tipo do catálogo. As linhas moram nas duas metades de `doIndice/` (Fase 3 da arrumação,
 * 11/12/2026), na ordem de sempre; tipo novo entra no fim da segunda. Sem montador, um tipo novo não compila.
 */
const MONTADORES = {
  ...MONTADORES_DA_PRIMEIRA_METADE,
  ...MONTADORES_DA_SEGUNDA_METADE,
} as const satisfies Record<TipoMobilia, MontarMovel>

export type TipoComTextura = keyof typeof MONTADORES

/**
 * Px de MUNDO por casa que a imagem supõe. `drawPropSilhouettes` não recebe a
 * grade do mapa (a assinatura é fixa, e quem a chama no jogador é
 * `PlayerView.tsx`, arquivo quente), então a pegada em casas sai do tamanho do
 * objeto sobre a grade padrão do app (50 px, a mesma de `ladoNoChao` em `lib/itemNoMapa.ts`).
 * Em mapa de outra grade a imagem NÃO é só esticada: o desenho é feito para a
 * pegada em casas de 50 px, e o que se repete por casa sai mais denso ou mais
 * ralo. Medido: na grade 70 o tapete 3 x 2 (210 x 140 px) é desenhado como
 * 4,2 x 2,8 casas, com 2,8 losangos da borda por casa do mapa em vez de 2 (o
 * tapete longo da MT5 herda isso). A cerca não: os mourões tomam a espessura
 * dela como régua (`geometriaDaCerca`).
 */
export const GRADE_DE_REFERENCIA = 50

/** Pixels da imagem por px do protótipo no nível 1, 2 ou 3: o nível é pixels da imagem por px de mundo. */
export function escalaDoNivel(nivel: number): number {
  return (nivel * GRADE_DE_REFERENCIA) / G
}

/** Os tipos que têm desenho com textura, na ordem do catálogo: os 11. */
export const TIPOS_COM_TEXTURA: readonly TipoComTextura[] = [
  'barril', 'caixa', 'bau', 'catre', 'mesa', 'cadeira', 'cerca', 'armario', 'aparador', 'fogueira', 'tapete',
  'mesaQuadrada', 'mesaRedonda', 'lapide', 'vaso', 'lampiao', 'quadroDeAvisos', 'poco', 'barraca', 'carroca',
  'sebe', 'jardineira', 'arcoDoPortao', 'placaDeSeta', 'tapeteLongo', 'fogo',
  'fogao', 'geladeira', 'pia', 'balcao', 'pratos', 'privada', 'sofa', 'poltrona',
  'lareira', 'fornalha', 'bigorna', 'balde',
  'troncos', 'feno',
  'chafariz',
  'cataVento', 'moinho', 'cataVentoBrinquedo',
  'ponte',
  'cova', 'caixao', 'caixaoAberto',
  'destrocosDeMadeira', 'sucataChapas', 'sucataEngrenagens', 'sucataTambores', 'campinho',
  'bonecoDeTreino', 'pilar', 'altar', 'estanteDeLivros', 'sacosDeGrao', 'bancoDePraca', 'escombrosDePedra', 'canhao',
  'guardaRoupa', 'caldeirao', 'fornoDePao', 'prateleiraDeDeposito', 'estatua', 'pedrasERochas', 'mausoleu', 'alvoDeArcoEFlecha',
  'bancaDeFrutas', 'toldoListrado', 'bancadaDeFerramentas', 'pedraDeAmolar', 'suporteDeArmas', 'espantalho', 'cocho', 'ossos', 'antenaParabolica',
  'escrivaninha', 'criadoMudo', 'camaDeCasal', 'berco', 'banqueta', 'biombo', 'piano', 'candelabroDeChao',
  'banheira', 'tinaDeMadeira', 'lavatorioComJarro', 'prateleiraDePotes', 'mesaDeCorte', 'ganchoComCarne',
  'pilhaDeCaixas', 'barrisDeitados', 'tonelDeAdega', 'anforasDeBarro', 'cestoDeVime', 'cofre',
  'varalDeRoupa', 'horta', 'canteiroDeFlores', 'muroBaixoDePedra', 'tocoDeArvore', 'carrinhoDeMao', 'placaDeLoja',
  'cruzDeMadeira', 'anjoDePedra', 'cercaDeFerro', 'paCravada', 'velasEOferendas', 'arvoreSeca',
  'balancaDeMercador', 'tendaDeAdivinha', 'gaiolaComAves', 'rolosDeTecido', 'palcoDeBardo', 'barrilDePeixe',
  'fole', 'manequimComArmadura', 'pilhaDeLingotes', 'serra', 'galinheiro', 'colmeia', 'arado', 'tocoComMachado', 'plantacaoEmFileiras',
  'carrocaQuebrada', 'barrilQuebrado', 'caixaQuebrada', 'vigaCaida', 'armaduraEnferrujada', 'mesaDeJogo', 'ringueDeLuta', 'balanco', 'mesaDeSinuca',
  'ancora', 'cordasEnroladas', 'timao', 'bote', 'redeDePesca', 'pier', 'caixoteDePeixe', 'armaduraDespedacada', 'armadura',
  'braseiro', 'celaComGrade', 'corrente', 'armadilhaDeEspinhos', 'circuloMagico', 'blocoDeInscricoesAzul', 'blocoDeInscricoesVermelho', 'blocoDeInscricoesDourado',
  'potroDeTortura', 'damaDeFerro', 'troncoDePrisioneiro', 'gaiolaSuspensa', 'cadeiraDeInterrogatorio', 'mesaDeInstrumentos', 'sangueNoChao',
  'estanteDePocoes', 'bolaDeCristal', 'pedestalComLivro',
  'barraDeOuro', 'monteDeOuro', 'moedaDeOuro', 'monteDeMoedasDeOuro', 'diamante', 'monteDeDiamantes', 'joia', 'monteDeJoias',
  'teiaDeAranha', 'tochaDeParede', 'tochaDePe', 'cranio', 'tenda', 'torreDePedra', 'torreDeVigia',
  'tronoReal', 'camaDeDossel', 'estandarteDePe', 'tapecariaDeParede', 'lustreDeVelas', 'panoplia',
  'mesaDeBanquete', 'bancosDeCapela', 'mesaDeGuerra', 'poleiroDeFalcao', 'aljavasEFlechas',
  'catapulta', 'balista', 'arieteComTeto', 'escadaDeCerco',
  'cavaloDeFrisa', 'pilhaDeBalasDeCanhao', 'tachoDeOleoQuente', 'sacosDeAreia', 'caixasDeMunicao', 'ouricoAntitanque',
  'arameFarpado', 'barreiraDeConcreto', 'cancelaListrada', 'beliche', 'armarioDeFerro', 'radioDeCampanha',
  'holofote', 'redeDeCamuflagem', 'metralhadoraNoTripe', 'paletesDeMadeira', 'gerador', 'mastroComBandeira',
  'caracolTelefone', 'caracolTelefoneCamera', 'caracolTelefoneDourado', 'cartazDeProcurado', 'frutaDeEspirais', 'bandeiraPirata',
  'mesaDeNavegacao', 'laranjeiraEmCanteiro',
  'pratoDeCarne', 'pranchaDoNavio', 'esqueletoDePeixe', 'navioNaGarrafa', 'conchaMagica', 'lanternaDePedra',
  'balcaoDeTaverna', 'alvoDeDardos', 'mesaDeQuedaDeBraco', 'varalDeBandeirinhas', 'varalDeLanternas', 'mastroDeFitas',
  'caixaDeFogosDeArtificio', 'barracaDeJogosDaFeira', 'barracaDeEspetinho', 'churrasqueira', 'harpa', 'tambores',
  'redeDeDormir', 'guardaSolComEspreguicadeira', 'toalhaDePiquenique', 'xadrezDeJardim', 'bolicheDeGrama', 'gangorra',
  'escorregador', 'aquario', 'ofuro', 'telescopio', 'globoTerrestre', 'pebolim',
  'arquibancadaDeTorneio', 'licaDeJusta', 'posteDeAmarrarCavalos', 'bueiro', 'relogioDeSol', 'sinoNoSuporte',
  'tearDePedal', 'rocaDeFiar', 'lagarDeUva', 'moDePedra', 'liteira',
  'ponteLevadica',
  'portaoComGradeLevadica', 'torreDeCerco', 'estatuaEquestre', 'obelisco', 'forcaComCadafalso', 'torreDoSino',
  'guarita', 'bunkerDeConcreto', 'conteiner', 'tendaMilitar', 'caixaDAguaElevada', 'torreDeRadio', 'tanqueDeCombustivel',
  'farol', 'coreto', 'guindasteDePorto', 'posteComRelogio', 'quiosque',
  'rodaDagua', 'pombal', 'baiaDeCavalo', 'siloDeGraos', 'chiqueiroCercado',
  'carrossel', 'tendaDeCirco', 'rodaGigante', 'casaNaArvore', 'pergolaComTrepadeira', 'portalTorii',
  'muroDeFogo',
  'vasoSanitarioModerno', 'bide', 'boxDeChuveiro', 'banheiraModerna', 'gabineteDeBanheiro', 'armarioDeBanheiro',
  'toalheiro', 'cestoDeRoupa', 'prateleiraDeFrascos', 'lixeiraDePedal', 'tapeteDeBanheiro', 'portaPapel',
  'mesaDeAutopsia', 'macaComLencol', 'camaraFrigorifica', 'esterilizador', 'luminariaArticulada',
  'bandejaDeInstrumentos', 'mesaDeLaboratorio', 'panelasEBacias', 'cadeiraGiratoria', 'maquinaDeEscrever',
  'elevadorAntigo', 'alcapao', 'deckDeMadeira', 'colunaQuebrada', 'altarRedondo', 'lajeDeSacrificio', 'tumuloDePedra',
  'carroAntigo', 'prateleiraDeToalhas', 'cadeiraDeEspaldarAlto', 'centroDeMesa', 'lapideTorta',
  // Leva E2 de 16/11/2026: a torre do dragão (Castelo) e a montanha em três tamanhos (Natureza e relevo).
  'torreDoDragao', 'montanhaPequena', 'montanhaMedia', 'montanhaGrande',
  // A estátua de cavalo (21/11/2026), com e sem o pedestal.
  'estatuaDeCavalo', 'estatuaDeCavaloSemPedestal',
  // A leva de 24/11/2026 (lotes L01 a L11 da lista dos 8 mapas, docs/design/objetos-24-11/LISTA.md).
  'cadeiraDeFerro', 'mesaDeFerro', 'catreDeFerro', 'esteiraDePalha', 'baldeDeDejetos', 'grilhoesDeParede',
  'bolaDeFerroComCorrente', 'latrinaDeCela', 'bancoDePedra', 'mesaDoCarcereiro', 'quadroDeChaves', 'jaulaDeChao',
  'raloDeMasmorra', 'bauDeFerro', 'tabuaDePregos', 'cepoDoCarrasco', 'posteDeAcoite', 'gradeDeCorredor',
  'corpoAmortalhado', 'pranchaDeTortura', 'braseiroComFerros', 'fossoDeBrasas', 'rodaDeTortura', 'guilhotina',
  'pertencesConfiscados', 'guinchoDeCorrente', 'fossoDoSalao', 'pilarComBraseiro', 'lanternaGradeada', 'globoDeLuzRubra',
  'seloDeOrbitas', 'plataformaDeRitual', 'gargula', 'estatuaDeBesta', 'estatuaEncapuzada', 'ponteDeCorrente',
  'sarcofagoEntreaberto', 'sarcofagoDeBronze', 'caixaoDeFerro', 'lajeTumular', 'nichoFunerario', 'colunaLisa',
  'pilastraQuadrada', 'urnaFuneraria', 'columbario', 'estradoEmMeiaLua', 'sarcofagoDeCristais', 'relicarioDeCristal',
  'lajeTumularAcesa', 'pedestalComCristal', 'arandelaDeCristal', 'braseiroDeChamaFria', 'ossario', 'arcossolio',
  'seloDeCristal', 'ponteDePedraQuebrada', 'ponteDeTabuasQuebrada', 'calcadaSobreAgua', 'muroEmRuina', 'pedestalEntalhado',
  'colunaComGlifos', 'estelaMaia', 'cabanaDeLajes', 'tanqueComBorda', 'piramideEmDegraus', 'topoDoTemplo',
  'cabecaColossal', 'idoloDourado', 'cascataEmDegraus', 'ponteSobrePilares', 'catreDesarrumado', 'camaDeCaixotes',
  'mesaDeCaixote', 'cadeiraRemendada', 'bancoCorrido', 'cortinaDePassagem', 'trouxaDeRoupa', 'passarelaDeTabuas',
  'vasoComPiaDeAco', 'mesinhaDeCela', 'mesaDePatio', 'chuveiroColetivo', 'armarioDeVestiario', 'cadeiraDePlastico',
  'maquinaDeLavar', 'leitoHospitalar', 'mesaComComputador', 'cercaDeAlambrado', 'arquibancadaDePedra', 'fossoDeArena',
  'balaustradaDeCamarote', 'pocoDeSangue', 'velaNoPires', 'salamandra', 'monteDeEntulho', 'camaDeTrapos',
  'placaDePressao', 'escadaDeMao', 'correntePendurada', 'portaoDeJaula', 'laminaPendular', 'pecaDeXadrez',
  'carrinhoDeMina', 'trilhoDeMina', 'escoraDeMina', 'pilhaDeMinerio', 'cano', 'saidaDeEsgoto', 'comporta', 'fonteDeParede',
  'rodaDeCarroca', 'bancoDeTronco', 'casinhaDeCachorro', 'bonecoDeNeve', 'iglu', 'treno',
  'portalMagico', 'respiradouroVulcanico', 'estacaComCranio', 'pilarDeOssos',
  'engrenagem', 'relogioDePe', 'caldeiraAVapor', 'automato', 'mostradorDeRelogio', 'esferaArmilar', 'painelDeValvulas',
  'posteDeLuzModerno', 'semaforo', 'hidrante', 'placaDeTransito', 'lixeiraDeRua', 'carroModerno', 'coneDeTransito', 'pontoDeOnibus',
  'esfinge', 'colunaEgipcia', 'barracaDeEspeciarias', 'ossadaGigante',
  'pintura',
  'alavancaDeParede', 'alavancaDeChao', 'painelDeAlavancas', 'manivelaDeValvula',
  'fungosPequenos', 'fungosMedios', 'fungosGrandes', 'degrausParaOCanal', 'cisterna',
  'tubulao', 'tubulaoVertical', 'feixeDeCanos', 'chamineIndustrial', 'caldeiraColossal', 'tamborQuimico',
  'vigaTrelicada', 'guardaCorpoDeAco', 'respiroBlindado', 'guindasteDeTorre',
  'canhaoColossal', 'canhaoColossalDeFrente', 'canhaoDeCasamata', 'canhaoDeMuralha', 'torretaEmDomo',
  'torreaoComCanhao', 'parapeitoComAmeias', 'lanceDeDegraus', 'frontaoDeTemplo', 'predioDeJanelas', 'estufaDeVidro',
  'bombaDePistao', 'cadinhoDeFundicao', 'colunaDeDescarga', 'cubaDeComposto', 'destiladorIndustrial', 'dinamoGigante',
  'escadaDeMarinheiro', 'quadroDeDisjuntores', 'rodaDeEmpurrar', 'ventiladorGigante', 'canhaoAntiaereo', 'canhaoDeJato',
  'canhaoLongo', 'canhaoOrgao', 'cupulaBlindada', 'morteiroDeCerco', 'prateleiraDeCanos', 'bussolaDeAmpulheta',
  'bussolaDeEsfera', 'bussolaDePedestal', 'estanteDeBussolas', 'mesaDeCalibragem', 'mastroDeSinais', 'relogioEmblema',
  'sobradoDeArdosia', 'tanqueDeVidro',
  // A arte nova (22/12/2026, item 16).
  ...IDS_DA_ARTE_NOVA,
]

export function temTextura(tipo: TipoMobilia | undefined): tipo is TipoComTextura {
  return TIPOS_COM_TEXTURA.some((t) => t === tipo)
}

/** O que define a imagem de um móvel. Móveis com o mesmo desenho dividem a mesma imagem. */
export interface DesenhoDoMovel {
  readonly tipo: TipoComTextura
  readonly lado: LadoDoMovel
  /** Uma opção por lugar, na ordem de `LUGARES_DE_MATERIAL[tipo]`. */
  readonly materiais: readonly OpcaoDeMaterial[]
  /** Pegada em casas (largura e altura do objeto, sem giro). */
  readonly casasW: number
  readonly casasH: number
  /** Semente do veio: inteira, a mesma para o mesmo desenho. */
  readonly semente: number
  /** Só no tapete: retangular (o padrão) ou redondo. */
  readonly forma?: FormaDoTapete
  /** Só na cerca: a volta em graus (0 ou ausente = reta). */
  readonly curva?: number
  /** Só na lápide: o desenho (0, 1 ou 2), do hash do id do objeto (`varianteDaLapide`). Nos pratos, a forma (`varianteDosPratos`); nos troncos e no feno, a forma (`varianteDaPilha`). */
  readonly variante?: number
  /**
   * O giro do objeto em quartos de volta (90, 180 ou 270; ausente = 0), na
   * placa de seta e nos móveis derivados da 3/4, nas duas vistas
   * (`giroDaImagem`). A cena sai pintada já girada, com a sombra e a luz no
   * lugar de sempre; a tela gira a imagem só pelo que sobra.
   */
  readonly giro?: number
  /**
   * Vista 3/4 do mapa (MT11, `tresQuartos.ts`): o tampo sobe e a frente
   * aparece embaixo. Ausente = "de cima com volume".
   */
  readonly vista?: 'tres-quartos'
  /** Só no muro de fogo: o traço do mestre, em frações 0..1 da pegada (ausente = a reta pelo meio). */
  readonly tracado?: readonly PontoDoMuro[]
  /**
   * A VERSÃO dentro do objeto (I0-a, `lib/mobilia/versoes.ts`): o id gravado em `Prop.mobiliaVersao`. Ausente = a
   * 1ª, o desenho de `MONTADORES`. Separada da `variante` (o fogo, a pilha, a lápide), que segue para o contexto.
   */
  readonly versao?: string
  /** Só na máquina (29/12/2026): o mestre desligou na ficha um efeito que está pintado nela, e a brasa, o vidro ou a baforada saem apagados. */
  readonly apagada?: true
  /** Só na peça desenhada com as duas tintas do mestre (30/12/2026), e só quando não são as de fábrica (`lib/mobilia/pinturaDoObjeto.ts`). */
  readonly tintas?: PinturaDoObjeto
  /**
   * Só no MÓVEL QUE MEXE (I0-e ligado em 29/11/2026, `pecasQueMexem.ts`): `parada` = só a parte parada (a que fica no
   * mapa), `peca:<i>` = só a i-ésima peça que mexe, em repouso (a imagem que a tela gira, balança ou acende por cima).
   * Ausente = a imagem inteira, a de sempre (catálogo, folha, 3/4).
   */
  readonly parte?: ParteDoMovel
}

/**
 * A parte do móvel que mexe que a imagem pinta (`DesenhoDoMovel.parte`). `sombra:<i>` (29/11/2026) = só a sombra que
 * a i-ésima peça projeta na parte parada (`Cena.soASombraProjetada`): a tela a gira junto com a peça. `porCima`
 * (27/12/2026) = só as barras da jaula, coladas sobre a ficha presa nela (`passagensDesenhadas.ts`).
 */
export type ParteDoMovel = 'parada' | 'porCima' | `peca:${number}` | `sombra:${number}`

/** A parte é a sombra projetada de uma peça? */
function ehSombraDaPeca(parte: ParteDoMovel | undefined): parte is `sombra:${number}` {
  return parte !== undefined && parte.startsWith('sombra:')
}

/** Não pinta nada: a peça pedida não existe nesta versão (a imagem sai vazia, transparente). */
const NADA: MontarMovel = () => undefined

/** O montador da parte pedida, ou o de sempre sem parte (ou se o tipo não mexe nesta versão). */
function montadorDaParte(d: DesenhoDoMovel): MontarMovel {
  const inteira = montadorDaVersao(d.tipo, d.versao) ?? MONTADORES[d.tipo]
  if (d.parte === undefined) return inteira
  if (d.parte === 'porCima') return passagemDesenhada(d.tipo)?.porCima?.(d.versao) ?? NADA
  const mexe = movelQueMexe(d.tipo, d.versao, d.variante)
  // A grade ou a porta que anda agora (26/12/2026): a folha é a única peça dela.
  const passagem = mexe === null ? passagemDesenhada(d.tipo, d.versao) : null
  if (passagem !== null) return d.parte === 'parada' ? passagem.parada : passagem.folha
  if (mexe === null) return inteira
  if (d.parte === 'parada') return mexe.parada
  // A peça e a sombra dela saem do mesmo montador; a sombra só projeta (`montarCena`).
  const indice = Number(d.parte.slice(d.parte.indexOf(':') + 1))
  return mexe.pecas[indice]?.montar ?? NADA
}

/**
 * O material de cada lugar. Opção fora da lista do lugar vira o padrão; as
 * que usam a madeira do móvel (`mesma` da cadeira, `varas` da cerca) viram a
 * madeira escolhida. A fogueira e o tapete não têm madeira, mas também não têm
 * essas opções.
 */
function materiaisDoDesenho(d: DesenhoDoMovel): MateriaisDoMovel {
  const lugares = LUGARES_DE_MATERIAL[d.tipo]
  const ids = lugares.map((lugar, i) => {
    const escolhida = d.materiais[i]
    return escolhida !== undefined && lugar.opcoes.includes(escolhida) ? escolhida : lugar.padrao
  })
  // Quem tem `mesma` ou `varas` tem o lugar `madeira`, e as opções dele são todas madeiras de verdade.
  const daMadeira = ids.find((_id, i) => lugares[i].id === 'madeira')
  const madeira = daMadeira !== undefined && ehMaterial(daMadeira) ? daMadeira : 'carvalho'
  const m: Record<string, MaterialDaPeca> = {}
  lugares.forEach((lugar, i) => {
    const id = ids[i]
    m[lugar.id] = materialDaPeca(ehMaterial(id) ? id : madeira)
  })
  // A pedra branca com faixa: as duas tintas do mestre entram como mais dois materiais.
  const tintas = ehDesenhadaComTinta(d.tipo, d.versao) ? (d.tintas ?? paletaDoObjeto(d.tipo).prontas[0]) : null
  if (tintas !== null) {
    m.corpo = { classe: 'liso', rgb: tintaContida(tintas.corpo) }
    m.faixa = { classe: 'liso', rgb: tintaContida(tintas.faixa) }
  }
  return m
}

/** Os tipos com conta cara antes das peças: o raster anda com ela nas fatias da fila antes de montar a cena. */
const PREPAROS: Partial<Record<TipoComTextura, PrepararCena>> = {
  montanhaPequena: prepararMontanhaPequena,
  montanhaMedia: prepararMontanhaMedia,
  montanhaGrande: prepararMontanhaGrande,
}

/**
 * O que `montarCena(d)` precisa calcular antes, em passos curtos (a montanha: o relevo, dezenas de ms na grande).
 * `null` = nada a preparar: a cena sai barata e pode ser montada já. Depois do último passo, `montarCena(d)` só lê
 * o que o preparo guardou.
 */
export function preparoDaCena(d: DesenhoDoMovel): Generator<void, void, void> | null {
  const preparar = PREPAROS[d.tipo]
  return preparar === undefined ? null : preparar(d.casasW * G, d.casasH * G, d.giro ?? 0, d.vista)
}

/** As peças e as sombras do móvel, em px do protótipo, centradas na origem. */
export function montarCena(d: DesenhoDoMovel): Cena {
  const w = d.casasW * G
  const h = d.casasH * G
  const cena: Cena = { partes: [], sombras: [] }
  const contexto = { w, h, hw: w / 2, hh: h / 2, g: G, lado: d.lado, m: materiaisDoDesenho(d), peca: criarPecas(d.semente), forma: d.forma ?? 'retangular', curva: d.curva ?? 0, variante: d.variante ?? 0, giro: d.giro ?? 0, tracado: d.tracado, vista: d.vista, apagada: d.apagada }
  // A VERSÃO (I0-a, 28/11/2026): o desenho dela, se o tipo tem (`versoes/index.ts`); senão o de sempre. No móvel que
  // mexe (I0-e, 29/11/2026), a parte pedida: a parada ou uma das peças.
  montadorDaParte(d)(contexto, cena)
  // O quarto de volta é pintado NAS DUAS VISTAS (achado V2 de 12/11/2026): a forma das sombras gira com a cena e o
  // deslocamento delas entra depois, na pintura, então a sombra cai sempre para baixo à direita. Na 3/4 é pintado
  // antes de subir o tampo (a frente fica embaixo na tela). A placa já pinta o dela no desenho.
  const girada = pintaOGiroNaTresQuartos(d.tipo, d.lado) ? girarCena(cena, (d.giro ?? 0) / 90) : cena
  // A sombra projetada da peça (29/11/2026): as partes dela só projetam, e o chão fica na imagem da peça. Ela só cai
  // no que fica embaixo da peça em repouso: a parte parada e as peças de antes dela (a de cima escurece a de baixo).
  if (ehSombraDaPeca(d.parte)) {
    const indice = Number(d.parte.slice('sombra:'.length))
    const sobre = [...montarCena({ ...d, parte: 'parada' }).partes]
    for (let j = 0; j < indice; j += 1) sobre.push(...montarCena({ ...d, parte: `peca:${j}` }).partes)
    return { ...girada, sombras: [], soASombraProjetada: { sobre } }
  }
  if (d.vista !== 'tres-quartos') return girada
  return cenaEmTresQuartos(girada, perfilDoTresQuartos(d.tipo, d.lado), contexto.peca)
}

/** A imagem inteira de uma vez, em `S` pixels por px do protótipo (teste e folha de contato). */
export function pintarMovel(d: DesenhoDoMovel, S: number): { limites: LimitesDaImagem; pixels: Uint8ClampedArray } {
  return pintarCena(montarCena(d), S)
}
