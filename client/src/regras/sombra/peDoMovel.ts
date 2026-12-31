/**
 * QUEM TEM PÉ NO CHÃO (22/12/2026, item 1): só a peça que pousa no chão escurece o chão em volta. Pura.
 *
 * Fica de fora: a que é o próprio chão (o tapete não sobe: a sombra dos outros é que cai nele), a que está em cima de
 * outra (o prato pousa na mesa), a pendurada na parede ou no teto, o fogo solto e o que o mestre pôs com altura 0.
 */
import { luzDoObjeto, type FogoQueIlumina } from '../../lib/luzDoFogo'
import { ficaEmCima, moraNoChao } from '../../lib/mobilia'
import { moradaDaVersao } from '../../lib/mobilia/versoes'
import type { Prop, TipoMobilia } from '../../types/map'

/** Pendurados na parede ou no teto, esticados de ponta a ponta ou só luz: nada deles encosta no chão. */
const SEM_PE: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>([
  // Na parede.
  'tochaDeParede', 'arandelaDeCristal', 'tapecariaDeParede', 'cartazDeProcurado', 'pintura', 'alvoDeDardos', 'grilhoesDeParede', 'quadroDeChaves', 'quadroDeInvestigacao', 'cameraDeSeguranca',
  'alavancaDeParede', 'painelDeAlavancas', 'painelDeValvulas', 'quadroDeDisjuntores', 'manivelaDeValvula', 'toalheiro', 'portaPapel', 'placaDeLoja',
  'mostradorDeRelogio', 'relogioEmblema', 'espelhoDeParede', 'cabideDeParede', 'chapeuECapaNoPrego', 'prateleiraDePratos', 'prateleiraDePotes',
  'prateleiraDeFrascos', 'prateleiraDeToalhas', 'nichoDeCopos', 'painelDeCarpinteiro', 'painelDeFerreiro', 'barraDePanelas', 'aroDeCaca',
  'caracolTelefone', 'caracolTelefoneCamera', 'caracolTelefoneDourado', 'escadaDeMarinheiro', 'panoplia', 'teiaDeAranha', 'timao',
  'letreiroDeNeon', 'letreiroLuminoso', 'painelDeKeno', 'painelDeBingo', 'arCondicionado', 'mapaDeParede', 'papeisPregados', 'bandeiraComprida', 'lanternaDeLatao', 'pinturaRupestre', 'relogioDeEngrenagens', 'engrenagemDeParede', 'trepadeiraDeParede', 'canosDeParede', 'radiografia',
  // No teto ou esticados no ar.
  'cestoDoTeto', 'lustreDeVelas', 'correntePendurada', 'corrente', 'laminaPendular', 'guinchoDeCorrente', 'ganchoComCarne', 'gaiolaSuspensa',
  'suporteDeBarrasDoTeto', 'eixoDeTransmissao', 'globoDeLuzRubra', 'varalDeBandeirinhas', 'varalDeLanternas', 'dosselDoSenhor', 'lustreDeLanternas',
  // O cordão tem pé, mas a silhueta guardada é a do retrato dele, não a do traço do mestre: a sombra cairia fora dos postes.
  'cordaEsticada', 'fitaDeIsolamento', 'mastroDeCima', 'fioEsticado', 'fioNoChao', 'cordaoDeVeludo',
  // Só luz, ou fundo pintado.
  'fogo', 'muroDeFogo', 'canhaoColossalDeFrente',
  // Lá no alto, sem chão nenhum embaixo.
  'nuvemSolta', 'passarosLonge', 'cascataDoCeu',
  // No alto do galpão e na fachada (31/12/2026).
  'ponteRolante', 'letreiroDeco',
  // O tubo passa por cima de quem anda, e o gelo pende da beirada (31/12/2026).
  'tuboGigante', 'geloPendurado',
])

/**
 * Pende, estica ou é só luz: a placa de pressão debaixo dele continua livre (`regras/placa/pesos.ts`). Vale o tipo, ou só a versão (a
 * placa de perigo de pé pousa no chão; a pregada na parede, não).
 */
export const naoTocaOChao = (prop: Pick<Prop, 'mobilia' | 'mobiliaVersao'>): boolean =>
  prop.mobilia !== undefined && (SEM_PE.has(prop.mobilia) || moradaDaVersao(prop.mobilia, prop.mobiliaVersao) === 'noAr')

/** Moram no chão dos objetos e mesmo assim sobem dele: o palco, o estrado, os montes. */
const CHAO_QUE_SOBE: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>([
  'arquibancadaDeFormatura', 'palcoDeTeatro', 'arquibancadaEmArco', 'arquibancadaLonga', 'picadeiro', 'palcoDeBardo', 'ringueDeLuta', 'arquibancadaDeTorneio', 'plataformaDeRitual', 'estradoDeDossel', 'estradoDeDosselGrande', 'deckDeMadeira',
  'lajeTumular', 'lajeTumularAcesa', 'tanqueComBorda', 'monteDeOuro', 'monteDeMoedasDeOuro', 'monteDeDiamantes', 'monteDeJoias',
])

/** Quanto da sombra do pé a chama mais forte tira. */
const PARTE_QUE_A_LUZ_TIRA = 0.6

/** Quanto da sombra do pé fica na peça, de 0 a 1: o fogo e a vela acesos clareiam o chão encostado neles. */
export function forcaDoPe(prop: FogoQueIlumina): number {
  return 1 - PARTE_QUE_A_LUZ_TIRA * (luzDoObjeto(prop)?.forca ?? 0)
}

/** O móvel pousa no chão, e o pé dele escurece em volta? */
export function temPeNoChao(prop: Pick<Prop, 'mobilia' | 'mobiliaVersao' | 'emCima' | 'alturaDaSombra'>): boolean {
  if (prop.mobilia === undefined || prop.alturaDaSombra === 0) return false
  if (moraNoChao(prop)) return CHAO_QUE_SOBE.has(prop.mobilia)
  return !naoTocaOChao(prop) && !ficaEmCima(prop)
}
