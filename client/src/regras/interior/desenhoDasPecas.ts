import type { TipoMobilia } from '../../types/map'
import type { RetanguloGirado } from '../posicaoValida'

/*
 * O DESENHO DA PEÇA (24/12/2026, o conselho dos cômodos): a pintura passa da pegada. A franja do tapete vai 0,17 casa
 * além, os postes da cama de dossel 0,2, e a conferência no mundo olhava só a pegada: o tapete e a horta ficavam por cima
 * da parede com "0 faltas". Aqui fica quanto o desenho de cada peça passa, medido na pintura de cima de verdade (pixels
 * cheios, sem a sombra), em casas, no tamanho de fábrica.
 */

/** Quanto passa em cada lado, em casas, sem giro: cima, direita, baixo, esquerda. */
export type SobraDoDesenho = readonly [number, number, number, number]

/** As de chão que passam mais de 0,02 casa e as outras que passam mais de 0,12. Fora da lista: o desenho cabe na pegada. */
export const SOBRA_DO_DESENHO: Readonly<Partial<Record<TipoMobilia, SobraDoDesenho>>> = {
  alcapao: [0.05, 0.05, 0.05, 0.05], altar: [0.06, 0.13, 0.06, 0.13], alvoDeArcoEFlecha: [0.22, 0, 0, 0], arado: [0, 0.14, 0, 0.11],
  arameFarpado: [0.05, 0.13, 0.05, 0.13], arcossolio: [0.2, 0.11, 0.05, 0.11], arieteComTeto: [0.14, 0.19, 0.14, 0.16], armadilhaDeEspinhos: [0.06, 0.06, 0.06, 0.06],
  armadura: [0.19, 0, 0.03, 0], armaduraDespedacada: [0.06, 0.13, 0.09, 0.16], arquibancadaDePedra: [0.25, 0.31, 0.31, 0.25],
  arquibancadaDeTorneio: [0.14, 0.17, 0.08, 0.17], baiaDeCavalo: [0.11, 0.16, 0.08, 0.16], balaustradaDeCamarote: [0, 0.17, 0.05, 0.17], balcao: [0.03, 0.14, 0, 0.14],
  balcaoDeTaverna: [0.11, 0.19, 0, 0.19], bancadaDeFerramentas: [0.06, 0.13, 0.06, 0.13], bancoDePraca: [0.04, 0.13, 0.04, 0.13],
  bancosDeCapela: [0.13, 0.16, 0.06, 0.16], bandeiraPirata: [0.25, 0.02, 0.07, 0.08], banheiraModerna: [0.05, 0.14, 0.08, 0.14],
  barcoNaufragado: [0.03, 0.22, 0.03, 0.09], barraca: [0.14, 0.17, 0.11, 0.14], barracaDeJogosDaFeira: [0.09, 0.13, 0.09, 0.13],
  barreiraDeConcreto: [0.03, 0.13, 0.03, 0.13], bauDeFerro: [0.03, 0.13, 0.15, 0.13], beliche: [0.14, 0.08, 0.11, 0.08], blocoDeInscricoesAzul: [0.17, 0.2, 0.2, 0.17],
  blocoDeInscricoesDourado: [0.17, 0.2, 0.2, 0.17], blocoDeInscricoesVermelho: [0.17, 0.2, 0.2, 0.17], bocaDeCaverna: [0.18, 0.25, 0.12, 0.28],
  bombaDePistao: [0, 0.16, 0, 0.16], bonecoDeTreino: [0.25, 0, 0.06, 0], bote: [0.06, 0.14, 0.06, 0.14], bueiro: [0.03, 0.03, 0.03, 0.03],
  bunkerDeConcreto: [0.13, 0.13, 0.09, 0.13], cabecaColossal: [0.13, 0.02, 0, 0.08], cadinhoDeFundicao: [0.22, 0.08, 0.22, 0.05], caixaDAguaElevada: [0, 0, 0.13, 0],
  calcadaSobreAgua: [0.17, 0.09, 0.17, 0.09], caldeiraColossal: [0.19, 0.05, 0.28, 0.02], camaDeCaixotes: [0.13, 0.08, 0.13, 0.08], camaDeCasal: [0.13, 0.14, 0.13, 0.14],
  camaDeDossel: [0.2, 0.18, 0.2, 0.18], camaraFrigorifica: [0.06, 0.13, 0.06, 0.13], campinho: [0.36, 0.59, 0.36, 0.59], cancelaListrada: [0, 0.17, 0, 0.14],
  canhaoColossal: [0.11, 0.72, 0.14, 0.56], canhaoColossalDeFrente: [0.48, 0.14, 1.2, 0.48], canhaoDeCasamata: [0.13, 0.31, 0.13, 0.28],
  canhaoDeJato: [0.05, 0.2, 0.14, 0.2], canhaoDeMuralha: [0.08, 0.17, 0.08, 0.14], canhaoLongo: [0.05, 0.47, 0.08, 0.47], canhaoOrgao: [0.05, 0.14, 0.08, 0.11],
  canteiroDeFlores: [0, 0.05, 0, 0.05], carroAntigo: [0.13, 0.11, 0.13, 0.17], carroModerno: [0, 0.13, 0, 0.13], carrossel: [0.14, 0.14, 0.14, 0.14],
  cartazDeProcurado: [0.22, 0.04, 0.07, 0.04], casaNaArvore: [0.08, 0, 0, 0.14], cascataEmDegraus: [0.2, 0.13, 0.17, 0.16], catapulta: [0.11, 0.09, 0.14, 0.16],
  catre: [0.13, 0.06, 0.13, 0.06], catreDesarrumado: [0.13, 0.09, 0.13, 0.06], celaComGrade: [0.06, 0.06, 0.13, 0.06], cerca: [0, 0.13, 0, 0.13],
  cercaDeAlambrado: [0, 0.16, 0, 0.16], cercaDeFerro: [0, 0.27, 0.02, 0.27], cercaDeViga: [0, 0.14, 0, 0.14], chamineIndustrial: [0.16, 0.17, 0.19, 0.17],
  chiqueiroCercado: [0.08, 0.13, 0.08, 0.13], circuloMagico: [0.05, 0.05, 0.02, 0.05], cisterna: [0.09, 0.09, 0.09, 0.09], columbario: [0.2, 0.11, 0.05, 0.11],
  colunaTombada: [0.02, 0.14, 0.02, 0.17], comporta: [0, 0.13, 0, 0.13], conteiner: [0.05, 0.2, 0.08, 0.2], cordaEsticada: [0.02, 0.22, 0.02, 0.22],
  cordaSolta: [0, 0, 0, 0.09], coreto: [0, 0, 0.16, 0], cruzDeMadeira: [0.17, 0.01, 0.04, 0.04], cubaDeComposto: [0.14, 0.83, 0.14, 0.14],
  cupulaBlindada: [0.27, 0.27, 0.27, 0.27], deckDeMadeira: [0.11, 0.17, 0.11, 0.17], degrausParaOCanal: [0.11, 0.05, 0.11, 0.05], destiladorIndustrial: [0, 0, 0, 0.17],
  dinamoGigante: [0.08, 0.48, 0.23, 0.36], escadaDeCerco: [0.05, 0.22, 0.05, 0.16], escadaDeMarinheiro: [0.14, 0.05, 0.17, 0.05], escoraDeMina: [0.01, 0.13, 0, 0.13],
  escorregador: [0, 0.16, 0.03, 0.16], esfinge: [0.16, 0.09, 0.22, 0.09], espantalho: [0.27, 0, 0.02, 0], esqueletoDePeixe: [0.02, 0.17, 0.2, 0.2],
  estanteDeBussolas: [0.04, 0.17, 0.04, 0.17], estanteDeLivros: [0.02, 0.14, 0.05, 0.14], esteiraDePalha: [0.06, 0, 0, 0], estradoEmMeiaLua: [0.11, 0.17, 0.08, 0.17],
  estufaDeVidro: [0.2, 0.41, 0.23, 0.34], feixeDeCanos: [0.06, 0.23, 0.06, 0.23], fossoDeArena: [0.23, 0.23, 0.23, 0.23], fossoDoSalao: [0.36, 0.36, 0.36, 0.36],
  frontaoDeTemplo: [0.17, 0.48, 0.17, 0.48], gerador: [0, 0.13, 0, 0], gradeDeCorredor: [0, 0.13, 0, 0.13], guardaCorpoDeAco: [0.04, 0.19, 0.01, 0.19],
  guardaCorpoDeMadeira: [0, 0.19, 0, 0.19], guilhotina: [0.13, 0.05, 0.06, 0.05], guindasteDePorto: [0, 0.06, 0, 0.13], guindasteDeTorre: [0, 0.61, 0.17, 0.61],
  horta: [0.08, 0.09, 0.08, 0.13], jaulaDeChao: [0.06, 0.05, 0.13, 0.05], lajeTumular: [0.09, 0.05, 0.09, 0.05], lajeTumularAcesa: [0.13, 0.03, 0.09, 0.03],
  laminaPendular: [0.09, 0.13, 0.03, 0.13], lanceDeDegraus: [0.11, 0.72, 0.14, 0.72], lapide: [0.18, 0, 0, 0], lapideTorta: [0.13, 0, 0, 0],
  lareiraCentral: [0.45, 0.45, 0.45, 0.45], lareiraDeCima: [0.05, 0.13, 0.05, 0.13], latrinaDeCela: [0.03, 0.03, 0.06, 0.03], licaDeJusta: [0.03, 0.23, 0.03, 0.23],
  liteira: [0.15, 0.05, 0.15, 0.05], manequimComArmadura: [0.17, 0, 0, 0], mastroDeCima: [0, 0.3, 0, 0.3], mastroDeSinais: [0.23, 0.23, 0.23, 0.23],
  mausoleu: [0.22, 0.17, 0.19, 0.17], mesa: [0.06, 0.13, 0.06, 0.13], mesaDeAutopsia: [0.07, 0.13, 0.07, 0.13], mesaDeBanquete: [0.06, 0.19, 0.06, 0.19],
  mesaDeCalibragem: [0.09, 0.11, 0.03, 0.14], mesaDeGuerra: [0.09, 0.13, 0.09, 0.13], mesaDeLaboratorio: [0.06, 0.13, 0.06, 0.13],
  mesaRedondaDeSeis: [0.13, 0.03, 0.03, 0], mesaVelha: [0.06, 0.13, 0.06, 0.13], monteDeDiamantes: [0.11, 0.17, 0.14, 0.14], monteDeJoias: [0.05, 0.13, 0.08, 0.16],
  monteDeMoedasDeOuro: [0.03, 0.06, 0.03, 0.06], monteDeOuro: [0.02, 0.03, 0.02, 0.09], muroBaixoDePedra: [0.03, 0.13, 0.06, 0.13], muroDeFogo: [0.02, 0.14, 0.02, 0.11],
  muroEmRuina: [0.14, 0.14, 0.14, 0.14], muroQuebrado: [0.03, 0.17, 0.03, 0.14], nichoFunerario: [0.2, 0.11, 0.05, 0.11], ossadaGigante: [0.03, 0.11, 0, 0.2],
  ossario: [0.14, 0.11, 0.05, 0.11], painelDeValvulas: [0.09, 0.14, 0.06, 0.11], palcoDeBardo: [0.11, 0.14, 0.05, 0.14], palicadaDeToras: [0, 0.17, 0, 0.17],
  parapeitoComAmeias: [0.03, 0.27, 0.03, 0.27], passarelaDeTabuas: [0.02, 0.2, 0.02, 0.23], pedraDesabada: [0.13, 0.17, 0.13, 0.05],
  peleDeAnimal: [0.09, 0.05, 0.09, 0.11], pergolaComTrepadeira: [0.06, 0.34, 0.16, 0.28], pier: [0.17, 0.16, 0.17, 0.16], pierTorto: [0.07, 0.25, 0.11, 0.22],
  piramideEmDegraus: [0.38, 0.38, 0.38, 0.38], plantacaoEmFileiras: [0.22, 0.28, 0.22, 0.28], plataformaDeRitual: [0.3, 0.31, 0.3, 0.31],
  pombal: [0.05, 0.05, 0.14, 0.05], ponte: [0.03, 0.25, 0.06, 0.25], ponteDeCorrente: [0.06, 0.23, 0.06, 0.23], ponteDePedraQuebrada: [0.06, 0.23, 0.06, 0.23],
  ponteDeTabuasQuebrada: [0.11, 0.23, 0.11, 0.23], ponteLevadica: [0.16, 0.17, 0.16, 0.17], ponteSobrePilares: [0.27, 0.3, 0.17, 0.3], portalMagico: [0.23, 0, 0.02, 0],
  portalTorii: [0, 0.16, 0, 0.16], portaoComGradeLevadica: [0.11, 0.2, 0.14, 0.2], portaoDeJaula: [0.03, 0.31, 0, 0.06], potroDeTortura: [0.06, 0.13, 0.06, 0.13],
  pranchaDoNavio: [0.03, 0.09, 0.03, 0.09], prateleiraDeCanos: [0.08, 0.27, 0.11, 0.3], prateleiraDeDeposito: [0.04, 0.13, 0.04, 0.13],
  predioDeJanelas: [0.25, 0.31, 0.34, 0.28], redeDeCamuflagem: [0.13, 0.16, 0.13, 0.16], redeDeDormir: [0, 0.17, 0, 0.17], redeDePesca: [0, 0.13, 0, 0.13],
  relogioEmblema: [0.2, 0.33, 0.27, 0.33], ringueDeLuta: [0.14, 0.14, 0.14, 0.14], rodaDagua: [0.09, 0.34, 0, 0.19], rodaDeEmpurrar: [0.42, 0.42, 0.42, 0.42],
  rodaGigante: [0.2, 0, 0.14, 0], seloDeCristal: [0.11, 0.11, 0.11, 0.11], seloDeOrbitas: [0.11, 0.11, 0.11, 0.11], siloDeGraos: [0, 0, 0.13, 0],
  sobradoDeArdosia: [0.25, 0.28, 0.25, 0.28], sofa: [0.06, 0.13, 0.06, 0.13], sucataTambores: [0.03, 0.14, 0.03, 0], tanqueComBorda: [0.11, 0.17, 0.11, 0.17],
  tanqueDeCombustivel: [0.08, 0.13, 0.11, 0.13], tapete: [0.13, 0.17, 0.13, 0.17], tapeteDeBanheiro: [0.01, 0.05, 0.01, 0.05], tapeteLiso: [0.1, 0.15, 0.1, 0.15],
  tapeteLongo: [0.23, 0.06, 0.23, 0.06], tapeteRasgado: [0.1, 0.15, 0.1, 0.15], tapeteRedondo: [0.12, 0.12, 0.12, 0.12], teiaEsticada: [0.04, 0.17, 0.04, 0.17],
  tendaDeCirco: [0.17, 0.22, 0.23, 0.22], timao: [0.2, 0.02, 0, 0.02], tonelDeAdega: [0.13, 0.13, 0.19, 0.13], topoDoTemplo: [0.13, 0.13, 0.13, 0.13],
  torreDeVigia: [0, 0, 0.14, 0], torreDoDragao: [0, 0.17, 0.05, 0.17], torreaoComCanhao: [0.23, 0.3, 0.23, 0.23], torretaEmDomo: [0, 0.19, 0, 0.19],
  trilhoDeMina: [0, 0.06, 0, 0.06], troncoComprido: [0.02, 0.25, 0.02, 0.25], tubulao: [0, 0.2, 0, 0.2], tubulaoVertical: [0.22, 0.25, 0.25, 0.25],
  varalDeBandeirinhas: [0, 0.23, 0, 0.23], varalDeLanternas: [0, 0.23, 0, 0.23], varalDeRoupa: [0, 0.13, 0, 0.13], ventiladorGigante: [0.39, 0.39, 0.39, 0.39],
  vigaTrelicada: [0.02, 0.39, 0.02, 0.36],
}

/** O retângulo da pintura da peça: a pegada mais o que o desenho passa dela. `lado` = uma casa, em px. */
export function desenhoDaPeca(peca: RetanguloGirado & { readonly tipo: TipoMobilia }, lado: number): RetanguloGirado {
  const { x, y, largura, altura, giro } = peca
  const sobra = SOBRA_DO_DESENHO[peca.tipo]
  if (sobra === undefined) return { x, y, largura, altura, giro }
  const [cima, direita, baixo, esquerda] = sobra
  const a = (giro * Math.PI) / 180
  const dx = ((direita - esquerda) / 2) * lado
  const dy = ((baixo - cima) / 2) * lado
  return {
    x: x + dx * Math.cos(a) - dy * Math.sin(a),
    y: y + dx * Math.sin(a) + dy * Math.cos(a),
    largura: largura + (direita + esquerda) * lado,
    altura: altura + (cima + baixo) * lado,
    giro,
  }
}
