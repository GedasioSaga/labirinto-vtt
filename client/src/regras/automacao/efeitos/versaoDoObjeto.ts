/**
 * A AUTOMAÇÃO DOS ACIONÁVEIS, efeito 12 (fatia c): A VERSÃO DO OBJETO `alvo` (a roda gira, o disjuntor desliga, o
 * baú abre). É o mesmo campo do painel "Versão" (`Prop.mobiliaVersao`, tabela `lib/mobilia/versoes.ts`): só vale a
 * versão que o tipo tem, e a 1ª não se grava (ausente = a 1ª). O tipo sem versão, ou a versão que ele não conhece,
 * não mexe em nada. A ida guarda a versão em vigor, e a volta a devolve. A versão com tamanho próprio leva a pegada
 * junto, na ida e na volta, como no painel (`comPegadaDaVersao`).
 *
 * A COMPORTA fica de fora: a versão dela (aberta, fechada) é o estado da água, e quem a troca é o efeito 4, com o
 * corte do rio e o empurrão das fichas (`comComportaTrocada`). Trocar só o desenho a deixaria mentindo. A grade, a jaula e o portão com "Abre e fecha" ligado também: é
 * o efeito 14, que empurra quem está embaixo.
 */
import { comPegadaDaVersao } from '../../../lib/doMobilia/tamanhoDaVersao'
import { normalizarVersaoDoMovel, versaoEmVigor } from '../../../lib/mobilia/versoes'
import type { MapData, Prop } from '../../../types/map'
import { abreEFechaLigado } from '../../abreEFecha/estado'
import { trocadoComOsDeCima } from '../../interior/oQueEstaEmCima'
import type { AplicadorDeEfeitos } from '../aplicador'
import { comMapa, type MundoDaAutomacao } from '../mundo'

/** O tipo cuja versão é de outro efeito. */
const VERSAO_DE_OUTRO_EFEITO = 'comporta'

const objetoDoMapa = (mapa: MapData, id: string): Prop | undefined => mapa.props.find((p) => p.id === id)

/** O objeto nesta versão; o MESMO mapa quando o tipo não a tem, quando já está nela ou quando o objeto sumiu. */
function comVersao(mapa: MapData, propId: string, versao: string): MapData {
  const alvo = objetoDoMapa(mapa, propId)
  if (alvo === undefined || alvo.mobilia === VERSAO_DE_OUTRO_EFEITO || abreEFechaLigado(alvo)) return mapa
  const emVigor = versaoEmVigor(alvo.mobilia, alvo.mobiliaVersao)
  const aceita = versaoEmVigor(alvo.mobilia, versao) === versao
  if (emVigor === undefined || !aceita || emVigor === versao) return mapa
  const gravada = normalizarVersaoDoMovel(alvo.mobilia, versao)
  const { mobiliaVersao: _antiga, ...semVersao } = comPegadaDaVersao(alvo, versao, mapa.grid)
  const novo: Prop = gravada === undefined ? semVersao : { ...semVersao, mobiliaVersao: gravada }
  return trocadoComOsDeCima(mapa, { ...mapa, props: mapa.props.map((p) => (p === alvo ? novo : p)) }, propId)
}

export const efeitoDeVersao: AplicadorDeEfeitos<MundoDaAutomacao> = {
  /** A versão em vigor; '' no tipo sem versão e na comporta (nada a guardar nem a mudar). */
  valorDeAgora(efeito, mundo) {
    if (efeito.tipo !== 'versao') return null
    const objeto = objetoDoMapa(mundo.mapa, efeito.alvo)
    if (objeto === undefined) return null
    if (objeto.mobilia === VERSAO_DE_OUTRO_EFEITO || abreEFechaLigado(objeto)) return ''
    return versaoEmVigor(objeto.mobilia, objeto.mobiliaVersao) ?? ''
  },
  aplicar(passo, mundo) {
    const { efeito } = passo
    if (efeito.tipo !== 'versao') return mundo
    const versao = passo.sentido === 'volta' ? passo.antes : efeito.valor
    return versao === '' ? mundo : comMapa(mundo, comVersao(mundo.mapa, efeito.alvo, versao))
  },
}
