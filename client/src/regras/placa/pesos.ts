/**
 * QUEM PESA NA PLACA DE PRESSÃO (29/12/2026): quem está em cima dela agora e quem passou por ela correndo. Regra pura. Pesa quem pisa no
 * chão da placa: quem voa, quem vai por baixo da terra, quem vai a bordo (pesa o veículo) e o que o mestre escondeu, não.
 */
import { moveCrossesWall } from '../../lib/collision'
import { moraNoChao } from '../../lib/doMobilia/catalogo'
import { construcaoBarraDeFabrica, ehConstrucao } from '../../lib/mobilia/construcoes'
import type { TipoMobilia } from '../../lib/mobilia/tipos'
import { pisoDe } from '../../lib/pisoDaEntidade'
import { mapaDoPiso } from '../../lib/pisos'
import { rotatePointAround, rotationTrig } from '../../lib/roomRotation'
import type { MapData, PlacaDePressao, Prop, RegionPoint, Token } from '../../types/map'
import { pecaQueAbre } from '../abreEFecha/tabela'
import { raioDaFicha } from '../alcance'
import { nomeDoObjeto } from '../automacao/nomes'
import { foraDoChao, passoNoChao, tremDoMapa } from '../ferrovia/naCena'
import { distanciaAoSegmento } from '../interior/gradeDaSala'
import { naoPisaNoChao } from '../movimento/jeito'
import { paredesParaAndarDaFicha } from '../movimento/paredes'
import { naoTocaOChao } from '../sombra/peDoMovel'
import { medidasDoCorpo, pontoNoCorpo, temCorpo } from '../veiculo/corpo'

export interface PesoNaPlaca {
  tipo: 'jogador' | 'npc' | 'veiculo' | 'objeto'
  id: string
  /** Como o mestre lê no aviso; vazio quando a ficha não tem nome. */
  nome: string
}

type EhJogador = (ficha: Token) => boolean

/** O ponto no desenho da peça: o meio dela é a origem, sem o giro. */
function naPeca(peca: Pick<Prop, 'x' | 'y' | 'rotation'>, ponto: RegionPoint): RegionPoint {
  const giro = peca.rotation !== undefined && Number.isFinite(peca.rotation) ? peca.rotation : 0
  const reto = giro === 0 ? ponto : rotatePointAround(ponto, { x: peca.x, y: peca.y }, rotationTrig(-giro))
  return { x: reto.x - peca.x, y: reto.y - peca.y }
}

function naPegada(peca: Pick<Prop, 'x' | 'y' | 'width' | 'height' | 'rotation'>, ponto: RegionPoint): boolean {
  const { x, y } = naPeca(peca, ponto)
  return Math.abs(x) <= peca.width / 2 && Math.abs(y) <= peca.height / 2
}

const tipoDaFicha = (ficha: Token, ehJogador: EhJogador): PesoNaPlaca['tipo'] => (temCorpo(ficha) || ficha.veiculo !== undefined ? 'veiculo' : ehJogador(ficha) ? 'jogador' : 'npc')

const NAO_PESA: Readonly<Record<PesoNaPlaca['tipo'], keyof PlacaDePressao>> = { jogador: 'semJogadores', npc: 'semNpcs', veiculo: 'semVeiculos', objeto: 'semObjetos' }

/** Quem vai a bordo não pisa: pesa o veículo. O trem anda no trilho e não aciona placa. */
function aBordo(map: MapData): ReadonlySet<string> {
  return new Set([
    ...map.tokens.flatMap((t) => (t.veiculo?.passageiros ?? [])),
    ...(map.trens ?? []).flatMap((trem) => (tremDoMapa(map, trem)?.bordo ?? []).map(({ tokenId }) => tokenId)),
  ])
}

/** As fichas que podem pesar nesta placa: as do piso dela, no chão, à mostra, do tipo que o mestre deixou. */
function fichasQuePesam(map: MapData, placa: Prop, ehJogador: EhJogador): readonly { ficha: Token; peso: PesoNaPlaca }[] {
  const doPiso = map.tokens.filter((t) => pisoDe(t) === pisoDe(placa) && t.hidden !== true && !naoPisaNoChao(t))
  if (doPiso.length === 0) return []
  const levados = aBordo(map)
  return doPiso.flatMap((ficha) => {
    const tipo = tipoDaFicha(ficha, ehJogador)
    if (placa.placa?.[NAO_PESA[tipo]] === true || levados.has(ficha.id) || foraDoChao(map, ficha)) return []
    return [{ ficha, peso: { tipo, id: ficha.id, nome: ficha.name.trim() } }]
  })
}

/** O pé está em cima: o meio da ficha na placa, ou o meio da placa debaixo da ficha grande ou do veículo. */
function fichaEmCima(map: MapData, placa: Prop, ficha: Token): boolean {
  if (naPegada(placa, ficha)) return true
  if (temCorpo(ficha)) return pontoNoCorpo(ficha, map.grid, placa)
  return ficha.size > 1 && Math.hypot(ficha.x - placa.x, ficha.y - placa.y) <= raioDaFicha(ficha, map.grid)
}

/** O que tem vão para quem passa: a placa debaixo dele continua livre. */
const COM_VAO: ReadonlySet<TipoMobilia> = new Set<TipoMobilia>([
  'elevadorAntigo', 'cortinaDePassagem', 'portalMagico', 'toldoListrado', 'arieteComTeto', 'rodaDeEmpurrar', 'porticoDetector', 'elevadorDeMina', 'elevadorDeGrade', 'arcoNatural', 'portalDoPasseio', 'arcoDeLanternas', 'placarDoEstadio',
])

/** A peça em que se entra ou por baixo de que se passa: a grade, a jaula, a tenda, o arco. Ela cerca a placa, não pesa nela. */
const passaSePorDentro = (tipo: TipoMobilia): boolean => pecaQueAbre(tipo) !== undefined || COM_VAO.has(tipo) || (ehConstrucao(tipo) && !construcaoBarraDeFabrica(tipo))

/** O objeto pesa: um móvel de verdade em cima. O tapete, o que pende da parede ou do teto, o item no chão, a imagem solta e o que o mestre escondeu, não. */
function objetoEmCima(placa: Prop, prop: Prop): boolean {
  if (prop.id === placa.id || prop.mobilia === undefined || prop.item !== undefined || prop.hidden === true || prop.secret === true) return false
  return pisoDe(prop) === pisoDe(placa) && !moraNoChao(prop) && !naoTocaOChao(prop) && !passaSePorDentro(prop.mobilia) && (naPegada(placa, prop) || naPegada(prop, placa))
}

/** Quem está em cima da placa agora: as fichas primeiro, na ordem do mapa, e depois os objetos. */
export function pesosNaPlaca(map: MapData, placa: Prop, ehJogador: EhJogador): readonly PesoNaPlaca[] {
  const fichas = fichasQuePesam(map, placa, ehJogador).filter(({ ficha }) => fichaEmCima(map, placa, ficha)).map(({ peso }) => peso)
  if (placa.placa?.semObjetos === true) return fichas
  return [...fichas, ...map.props.filter((p) => objetoEmCima(placa, p)).map((p): PesoNaPlaca => ({ tipo: 'objeto', id: p.id, nome: nomeDoObjeto(p).nome }))]
}

/** O trecho reto toca a pegada da peça? */
function trechoNaPegada(peca: Prop, de: RegionPoint, ate: RegionPoint): boolean {
  const [a, b] = [naPeca(peca, de), naPeca(peca, ate)]
  let [entra, sai] = [0, 1]
  for (const [inicio, passo, meia] of [[a.x, b.x - a.x, peca.width / 2], [a.y, b.y - a.y, peca.height / 2]] as const) {
    if (passo === 0) {
      if (Math.abs(inicio) > meia) return false
      continue
    }
    const [t1, t2] = [(-meia - inicio) / passo, (meia - inicio) / passo]
    entra = Math.max(entra, Math.min(t1, t2))
    sai = Math.min(sai, Math.max(t1, t2))
  }
  return entra <= sai
}

/** Meia largura do que passa: o corpo do veículo, a ficha grande, e nada na ficha comum (vale o meio dela). */
const meiaLargura = (map: MapData, ficha: Token): number => (temCorpo(ficha) ? medidasDoCorpo(ficha, map.grid).largura / 2 : ficha.size > 1 ? raioDaFicha(ficha, map.grid) : 0)

/**
 * Quem cruzou a placa entre os dois mapas sem parar nela: a ficha que passou correndo. O caminho é o trecho reto entre os dois lugares; com
 * uma parede no meio ela não andou por ali (deu a volta, ou foi levada), e só conta onde chegou.
 */
export function passaramPelaPlaca(antes: MapData, agora: MapData, placa: Prop, ehJogador: EhJogador): readonly PesoNaPlaca[] {
  if (antes.tokens === agora.tokens) return []
  const eram = new Map(antes.tokens.map((t) => [t.id, t]))
  return fichasQuePesam(agora, placa, ehJogador).flatMap(({ ficha, peso }) => {
    const era = eram.get(ficha.id)
    if (era === undefined || (era.x === ficha.x && era.y === ficha.y) || pisoDe(era) !== pisoDe(ficha)) return []
    const de = passoNoChao(antes, agora, era, ficha)?.de ?? null
    if (de === null) return []
    const larga = meiaLargura(agora, ficha)
    if (!trechoNaPegada(placa, de, ficha) && !(larga > 0 && distanciaAoSegmento(placa, de, ficha) <= larga)) return []
    const paredes = paredesParaAndarDaFicha(mapaDoPiso(agora, pisoDe(ficha)).walls, agora, ficha)
    return paredes.some((w) => moveCrossesWall(de, ficha, w)) ? [] : [peso]
  })
}
