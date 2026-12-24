/**
 * O FORMATO 9 DO MAPA (23/12/2026): o som do YouTube na sala e no objeto (`som.fonte` = `youtube:<id>`). A 0.6.59, que
 * conhece até o 8, leria a fonte como torta e gravaria por cima sem o som; com o 9 ela abre o mapa só para leitura.
 * Mapa sem som do YouTube grava como antes.
 *
 * O rastro "Sempre deixa" da ficha (`Token.rastroSempre`) também: a 0.6.59 o apagaria ao salvar. "Segue a cena" não grava
 * campo e "Nunca deixa" é o `semRastro` que ela já conhece: os dois gravam como antes. "Só quem eu escolher", na cena,
 * também: ela leria "Só jogadores", e todos eles passariam a deixar.
 *
 * O aviso de que dá para usar (`usaAvisoDeUso`, no objeto, na alavanca ou na chave da cena) também: a 0.6.59 conhece o 8 e o
 * apagaria ao salvar. "Nada" e "Seguir a Cena" sem a chave da cena gravam como antes.
 *
 * O cofre que guarda coisas e a senha do cofre ou do baú (`usaConteudoDoCofre`) também: a 0.6.59 não lê o conteúdo do
 * cofre nem a senha, e gravaria por cima sem eles. O cofre vazio e sem senha não grava campo.
 *
 * A força da animação da luz e do brilho do objeto (`RitmoDaLuz.forca`) também: a 0.6.59 conhece as animações, mas leria a
 * luz inteira e gravaria por cima sem a força. A animação inteira (100%) não grava campo.
 *
 * O mato de uma beira só (`mato` na água, na peça de Chão e no caminho; `bordas.pintada` nas trilhas pintadas) também: a
 * 0.6.59 planta o da cena em todas e gravaria por cima sem a escolha. A beira que segue a cena não grava campo.
 */
import { usaAvisoDeUso } from '../../regras/avisoDeUso'
import { temMatoProprio } from '../../regras/bordas/escolhaDoMato'
import { rastroDaFicha } from '../../regras/rastros'
import type { MapData, RitmoDaLuz } from '../../types/map'
import { videoDaFonte } from '../sons/youtube/refDoYoutube'

export type MapaDoFormato9 = Pick<MapData, 'props' | 'regions' | 'tokens' | 'avisosDeUso' | 'pins' | 'rastros' | 'lights' | 'bordas' | 'aguas' | 'floor' | 'drawings'>

/** Um cofre com conteúdo, ou um cofre ou baú com senha: o que o app do formato 8 apagaria. */
function usaConteudoDoCofre(props: MapaDoFormato9['props']): boolean {
  return props.some(({ conteudo, mobilia }) => conteudo !== undefined && (mobilia === 'cofre' || conteudo.fechadura !== undefined))
}

const comForcaEscolhida = (ritmo: RitmoDaLuz | undefined): boolean => ritmo?.forca !== undefined

/** O mapa usa algum campo que o app do formato 8 perderia ao gravar? */
export function usaCampoDoFormato9(map: MapaDoFormato9): boolean {
  const { props, regions, tokens, lights } = map
  if (usaAvisoDeUso(map) || usaConteudoDoCofre(props) || map.rastros?.quem === 'escolhidas' || temMatoProprio(map)) return true
  if (lights.some((luz) => comForcaEscolhida(luz.ritmo)) || props.some((objeto) => comForcaEscolhida(objeto.brilho?.ritmo))) return true
  return [...props, ...regions].some((lugar) => videoDaFonte(lugar.som?.fonte) !== null) || tokens.some((ficha) => rastroDaFicha(ficha) === 'sempre')
}
