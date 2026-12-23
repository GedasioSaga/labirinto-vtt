/**
 * OS MÓVEIS ALTOS (23/12/2026, item 22): o que passa da altura de uma pessoa, em casas, para quem voa ou escala. O que não
 * está aqui tem 1 casa, e a construção tem 3 ou mais (`alturaDoQueBarra.ts`). NÃO é a altura da sombra: ela continua a de
 * `regras/sombra/alturas.ts`, e o mapa antigo desenha igual. Curta de propósito: a altura de cada tipo, com o campo para o
 * mestre mudar, é do item 3. Pura.
 */
import type { TipoMobilia } from '../../types/map'

/** Mais alto que uma pessoa: nem se escala, nem se passa voando a 1 casa. */
const ALTO = 2
/** Vai até o teto, ou perto dele. */
const ATE_O_TETO = 3

const ALTOS: readonly TipoMobilia[] = [
  // Armários e guarda-roupas.
  'armario', 'guardaRoupa', 'armarioDeFerro', 'armarioDeVestiario', 'armarioVitrine', 'closetEmbutido', 'camaArmario', 'gaveteiroDeBoticario', 'aparadorDeBaixela',
  // Estantes e prateleiras de chão.
  'estanteDeLivros', 'estanteDePocoes', 'estanteDeBussolas', 'estanteDeAdega', 'estanteDePneus', 'prateleiraDeDeposito', 'prateleiraDePotes', 'prateleiraDeToalhas',
  'prateleiraDeFrascos', 'prateleiraDeGarrafas', 'prateleiraDeCanos', 'garrafeira', 'garrafeiraB', 'garrafeiraC', 'garrafeiraDupla', 'gondola', 'gondolaB', 'escaninhoDeBarras',
  // Geladeiras, cabines e o que é fechado até em cima.
  'geladeira', 'geladeiraDePortaDeVidro', 'vitrineRefrigerada', 'vitrineRefrigeradaB', 'camaraFrigorifica', 'boxDeChuveiro', 'baiaDePrivada', 'relogioDePe', 'damaDeFerro', 'jaulaDeChao', 'camaDeDossel', 'beliche',
  // Fornos e lareiras.
  'fornoDePao', 'fornoDePaoDeParede', 'fornoDeOleiro', 'fornalha', 'fornalhaDeAlquimista', 'lareira', 'lareiraDeCoifa', 'lareiraCentral', 'lareiraDeCima', 'caldeiraAVapor',
  // Estátuas grandes e o que tem o tamanho delas.
  'estatuaDeCavalo', 'estatuaDeCavaloSemPedestal', 'cabecaColossal', 'armadura', 'automato', 'estelaMaia', 'guilhotina', 'arvoreSeca', 'laranjeiraEmCanteiro', 'bocaDeCaverna', 'palicadaDeToras',
]

const DO_CHAO_AO_TETO: readonly TipoMobilia[] = [
  'colunaLisa', 'pilastraQuadrada', 'colunaComGlifos', 'colunaEgipcia', 'colunaDeDescarga', 'pilarComBraseiro', 'pilarDeOssos', 'pilarComTampa', 'mastroDeCima',
  'elevadorAntigo', 'gradeDeCorredor', 'celaComGrade', 'portaoDeJaula', 'caldeiraColossal', 'chamineIndustrial', 'tubulaoVertical',
]

const ALTURA_DO_MOVEL: ReadonlyMap<TipoMobilia, number> = new Map([
  ...ALTOS.map((tipo) => [tipo, ALTO] as const),
  ...DO_CHAO_AO_TETO.map((tipo) => [tipo, ATE_O_TETO] as const),
])

/** A altura do tipo para quem passa por cima; `undefined` = um móvel comum. */
export function alturaDoMovelAlto(tipo: TipoMobilia | undefined): number | undefined {
  return tipo === undefined ? undefined : ALTURA_DO_MOVEL.get(tipo)
}
