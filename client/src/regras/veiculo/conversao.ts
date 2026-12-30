/**
 * O OBJETO QUE VIRA VEÍCULO, E A VOLTA (V3, 26/12/2026). Pura. "Virar veículo" tira o objeto do mapa e põe no lugar uma ficha
 * com o objeto inteiro guardado dentro (`Token.corpo`); "Virar objeto de novo" o devolve igual, no lugar em que o veículo
 * parou. Nada se perde em silêncio: o que só o objeto sabe fazer (guardar coisas, atirar, tocar som) recusa a conversão, com
 * o motivo.
 */
import { ROTULO_MOBILIA } from '../../lib/doMobilia/catalogo'
import { temCanhoesDeBordo } from '../../lib/mobilia/dirigivel'
import { removeToken } from '../../lib/mapFactory'
import { comPiso } from '../../lib/pisos'
import { comSoNaAgua, setVehicleSeats, vehicleOf } from '../../lib/vehicle'
import { melhoriasDaFicha } from '../../puzzles/barco/noMapa'
import type { MapData, Prop, Token } from '../../types/map'

const emLista = new Intl.ListFormat('pt-BR', { type: 'conjunction' })
import { comOsDeCima } from '../interior/oQueEstaEmCima'
import { emGraus, frenteDoObjeto, ladoMaiorEmCasas, objetoNoLugar, pecaQueAnda, temCorpo } from './corpo'
import { estaNoAr } from './noAr'

/** O que o objeto faz e a ficha não sabe fazer: com isto ligado, ele não vira veículo. */
const SO_O_OBJETO_FAZ: readonly (readonly [keyof Prop, string])[] = [
  ['conteudo', 'ele guarda coisas dentro'],
  ['canhao', 'ele é um canhão que atira'],
  ['alarme', 'ele é um alarme'],
  ['automacao', 'ele tem uma lista "Ao acionar"'],
  ['mudaOMundo', 'ele muda o estado do mundo'],
  ['ralo', 'ele é um ralo'],
  ['cortaAgua', 'ele é uma comporta'],
  ['colheita', 'dele se colhe alguma coisa'],
  ['comando', 'dele se pilota outro veículo'],
  ['item', 'ele é um item de pegar'],
  ['empurravel', 'ele é de empurrar'],
  ['som', 'ele tem um som'],
  ['video', 'ele tem um vídeo'],
  ['playerImage', 'ele mostra uma imagem aos jogadores'],
]

/** A peça tem "Virar veículo" na ficha dela? */
export const podeTerVolante = (prop: Pick<Prop, 'mobilia'>): boolean => pecaQueAnda(prop.mobilia) !== null

/** Por que este objeto não vira veículo agora; `null` = vira. */
export function porQueNaoVira(map: MapData, propId: string): string | null {
  const prop = map.props.find((p) => p.id === propId)
  if (prop === undefined || !podeTerVolante(prop)) return 'Este objeto não vira veículo.'
  // O ajuste dos canhões de bordo é da ficha: o dirigível de guerra o leva junto.
  const faz = SO_O_OBJETO_FAZ.find(([campo]) => prop[campo] !== undefined && !(campo === 'canhao' && temCanhoesDeBordo(prop.mobilia)))
  if (faz !== undefined) return `Não dá para virar veículo: ${faz[1]}. Tire isso dele antes.`
  if (prop.linkedMapPath !== null) return 'Não dá para virar veículo: ele leva a outro mapa. Tire isso dele antes.'
  if (prop.emCima === true) return 'Não dá para virar veículo: ele está em cima de outro objeto. Ponha-o no chão antes.'
  if (comOsDeCima(map, [propId]).length > 1) return 'Não dá para virar veículo: há coisas em cima dele. Tire-as antes.'
  const citado = JSON.stringify({ ...map, props: map.props.filter((p) => p.id !== propId) }).includes(JSON.stringify(propId))
  return citado ? 'Não dá para virar veículo: outra coisa deste mapa está ligada a ele (uma alavanca, um pino ou uma sala). Desligue antes.' : null
}

/**
 * O mapa com o objeto feito veículo, na ficha `tokenId`. Ela entra embaixo das outras: quem embarca aparece por cima. O Travado
 * fica guardado no objeto e não passa à ficha, porque ficha travada ninguém dirige. Não vira: o MESMO mapa.
 */
export function objetoViraVeiculo(map: MapData, propId: string, tokenId: string): MapData {
  const ordem = map.props.findIndex((p) => p.id === propId)
  const prop = map.props[ordem]
  const peca = pecaQueAnda(prop?.mobilia)
  if (prop?.mobilia === undefined || peca === null || porQueNaoVira(map, propId) !== null) return map
  const nome = prop.playerLabel?.trim() ?? ''
  const ficha: Token = {
    id: tokenId,
    characterId: null,
    name: nome === '' ? ROTULO_MOBILIA[prop.mobilia] : nome,
    x: prop.x,
    y: prop.y,
    size: ladoMaiorEmCasas(prop, map.grid),
    image: null,
    rotation: emGraus((prop.rotation ?? 0) + frenteDoObjeto(prop)),
    corpo: { objeto: prop, ordem },
    ...(peca.nada === true ? { movimento: { jeito: 'nadar' as const } } : {}),
    ...(prop.hidden === undefined ? {} : { hidden: prop.hidden }),
    ...(prop.secret === undefined ? {} : { secret: prop.secret }),
    ...(prop.camada === undefined ? {} : { camada: prop.camada }),
  }
  const veiculo = setVehicleSeats({ ...map, props: map.props.filter((p) => p.id !== propId), tokens: [comPiso(ficha, prop.piso), ...map.tokens] }, tokenId, peca.lugares)
  return comSoNaAgua(veiculo, tokenId, peca.nada === true)
}

/** O que só a ficha guarda e o mestre perderia sem ver na volta: a mochila, as moedas e o que o puzzle do barco somou. */
function oQueSoAFichaTem(map: MapData, token: Token): string[] {
  return [
    ...((token.mochila ?? []).length > 0 ? ['itens na mochila'] : []),
    ...((token.moedas ?? 0) > 0 ? ['moedas'] : []),
    ...(melhoriasDaFicha(map, token.id).length > 0 ? ['melhorias do puzzle do barco'] : []),
  ]
}

/** Por que este veículo não volta a ser objeto agora; `null` = volta. */
export function porQueNaoVolta(map: MapData, tokenId: string): string | null {
  const token = map.tokens.find((t) => t.id === tokenId)
  if (token === undefined || !temCorpo(token)) return 'Esta ficha não nasceu de um objeto.'
  if (vehicleOf(token)?.entrada !== undefined) return 'Este veículo tem um mapa de dentro. Tire o mapa de dentro antes de virar objeto.'
  if (estaNoAr(token)) return 'Este veículo está no ar. Pouse antes de virar objeto.'
  if (token.corpo.carga !== undefined) return 'Há um objeto no gancho deste veículo. Solte a carga antes.'
  const guarda = oQueSoAFichaTem(map, token)
  if (guarda.length > 0) return `Esta ficha tem ${emLista.format(guarda)}, e o objeto não guarda isso. Tire antes de virar objeto.`
  return null
}

/** O campo do objeto que a ficha também tem: o de agora vale, e ausente nas duas continua ausente. */
function comOsDaFicha(objeto: Prop, token: Token): Prop {
  const { hidden: _oculto, secret: _secreto, camada: _camada, ...resto } = objeto
  return comPiso(
    {
      ...resto,
      ...(token.hidden === undefined ? {} : { hidden: token.hidden }),
      ...(token.secret === undefined ? {} : { secret: token.secret }),
      ...(token.camada === undefined ? {} : { camada: token.camada }),
      ...(token.locked === true ? { locked: true } : {}),
    },
    token.piso,
  )
}

/** O mapa com o veículo de volta a objeto, com o id de antes se ninguém o tomou. Quem ia a bordo fica a pé onde está. */
export function veiculoViraObjeto(map: MapData, tokenId: string): { map: MapData; propId: string } | null {
  const token = map.tokens.find((t) => t.id === tokenId)
  if (token === undefined || !temCorpo(token) || porQueNaoVolta(map, tokenId) !== null) return null
  const objeto = comOsDaFicha(objetoNoLugar(token, map.grid), token)
  const propId = map.props.some((p) => p.id === objeto.id) ? tokenId : objeto.id
  const semFicha = removeToken(map, tokenId)
  const props = [...semFicha.props]
  props.splice(Math.min(token.corpo.ordem ?? props.length, props.length), 0, { ...objeto, id: propId })
  return { map: { ...semFicha, props }, propId }
}
