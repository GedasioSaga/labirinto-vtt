/**
 * ABRIR E FECHAR NO MAPA (ideia 8, 26/12/2026). Quem está embaixo quando fecha sai para o lado livre mais perto, no MESMO mapa da
 * troca: um Ctrl+Z devolve a peça e as fichas. Sem dano: o dano que o mestre liga é só proposto a ele (`doApp/vigiaDaPassagem.tsx`).
 */
import type { AbreEFecha, MapData, Prop, RegionPoint, Token } from '../../types/map'
import { raioDaFicha } from '../../lib/caminhamento/daFicha'
import { moveCrossesWall } from '../../lib/collision'
import { normalizarVersaoDoMovel } from '../../lib/mobilia/versoes'
import { obstaculosDeObjeto, pontoNoObstaculo } from '../../lib/obstaculosDeObjeto'
import { pisoDe } from '../../lib/pisoDaEntidade'
import { cantosDoCorpo, temCorpo } from '../veiculo/corpo'
import { naoPisaNoChao } from '../movimento/jeito'
import { paredesParaAndarDaFicha } from '../movimento/paredes'
import { abreEFechaLigado, comoNaPlanta, comPassagem, naPlantaDaPeca, noMundoDaPeca, passagemFechada, passagemQuebrada, regrasLimpas } from './estado'
import { pecaQueAbre } from './tabela'
import { debaixoDaTerra } from '../ferrovia/naCena'

/** Quanto do raio da ficha sai de baixo da folha: menos que isso, parece que a grade desceu em cima dela. */
const FORA_DA_FOLHA = 0.9
/** Folga para duas fichas encostadas não contarem como uma em cima da outra. */
const FOLGA_DO_ENCOSTO = 0.5

/** As fichas com o meio embaixo da folha da peça, no piso dela. O veículo com corpo não cabe num empurrão: fica. Quem vai no túnel do trem passa por baixo da peça. */
export function fichasSobAFolha(map: Pick<MapData, 'tokens' | 'trens' | 'trilhos' | 'grid'>, prop: Prop): readonly Token[] {
  const peca = pecaQueAbre(prop.mobilia)
  if (peca === undefined) return []
  const { x0, y0, x1, y1 } = peca.folha
  return map.tokens.filter((ficha) => {
    if (pisoDe(ficha) !== pisoDe(prop) || temCorpo(ficha) || debaixoDaTerra(map, ficha)) return false
    const p = naPlantaDaPeca(prop, peca.largura, peca.altura, ficha)
    return p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1
  })
}

/**
 * Quem segura a ponte embaixo: o meio da ficha, ou qualquer canto do veículo, em cima dela. Quem voa não pisa nela. A ficha oculta não
 * segura: a ponte que não sobe sem ninguém à vista contaria que há alguém ali.
 */
export function quemEstaNaPonte(map: Pick<MapData, 'tokens' | 'trens' | 'trilhos' | 'grid'>, prop: Prop): readonly Token[] {
  const peca = pecaQueAbre(prop.mobilia)
  if (peca?.naoFechaComGente !== true) return []
  const { x0, y0, x1, y1 } = peca.folha
  const dentro = (ponto: RegionPoint): boolean => {
    const p = naPlantaDaPeca(prop, peca.largura, peca.altura, ponto)
    return p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1
  }
  return map.tokens.filter((ficha) => {
    if (ficha.hidden === true || naoPisaNoChao(ficha) || pisoDe(ficha) !== pisoDe(prop) || debaixoDaTerra(map, ficha)) return false
    return dentro(ficha) || (temCorpo(ficha) && cantosDoCorpo(ficha, map.grid).some(dentro))
  })
}

/** Os lugares a tentar, do lado mais perto para o mais longe: o meio da 1ª casa livre da folha e, se ela não servir, rente à folha. */
function lugaresAoLado(map: MapData, objeto: Prop, ficha: Token): readonly RegionPoint[] {
  const peca = pecaQueAbre(objeto.mobilia)
  if (peca === undefined) return []
  const prop = comoNaPlanta(objeto)
  const { folha, eixo, largura, altura } = peca
  const noMundo = noMundoDaPeca(prop, largura, altura)
  const p = naPlantaDaPeca(prop, largura, altura, ficha)
  const porCasa = eixo === 'y' ? prop.height / altura : prop.width / largura
  const raio = raioDaFicha(ficha, map.grid) / porCasa
  const [comeco, fim] = eixo === 'y' ? [folha.y0, folha.y1] : [folha.x0, folha.x1]
  const onde = eixo === 'y' ? p.y : p.x
  const lados = onde - comeco <= fim - onde ? [-1, 1] : [1, -1]
  return lados.flatMap((lado) => {
    const beira = lado < 0 ? comeco : fim
    const aqui = (longe: number): RegionPoint => (eixo === 'y' ? noMundo(p.x, beira + lado * longe) : noMundo(beira + lado * longe, p.y))
    const meiaCasa = map.grid / 2
    const casas = [aqui(raio), aqui(raio + meiaCasa / porCasa)]
      .map(({ x, y }) => ({ x: (Math.floor(x / map.grid) + 0.5) * map.grid, y: (Math.floor(y / map.grid) + 0.5) * map.grid }))
      .filter((daCasa) => {
        const casa = naPlantaDaPeca(prop, largura, altura, daCasa)
        return ((eixo === 'y' ? casa.y : casa.x) - beira) * lado >= raio * FORA_DA_FOLHA
      })
    return [...casas, aqui(raio)]
  })
}

function lugarLivre(map: MapData, ficha: Token, para: RegionPoint): boolean {
  if (!(para.x >= 0 && para.y >= 0 && para.x <= map.width * map.grid && para.y <= map.height * map.grid)) return false
  const piso = pisoDe(ficha)
  if (paredesParaAndarDaFicha(map.walls, map, ficha).some((parede) => moveCrossesWall(ficha, para, parede))) return false
  if (obstaculosDeObjeto(map.props, map.grid, piso).some((obstaculo) => pontoNoObstaculo(obstaculo, para))) return false
  const raio = raioDaFicha(ficha, map.grid)
  return !map.tokens.some((outra) => {
    if (outra.id === ficha.id || pisoDe(outra) !== piso || debaixoDaTerra(map, outra)) return false
    return Math.hypot(outra.x - para.x, outra.y - para.y) < raio + raioDaFicha(outra, map.grid) - FOLGA_DO_ENCOSTO
  })
}

/** Tira de baixo da folha quem cabe num lugar livre. Preso dos dois lados, fica onde está. */
function comEmpurrao(map: MapData, prop: Prop): MapData {
  return fichasSobAFolha(map, prop).reduce<MapData>((mapa, { id }) => {
    const ficha = mapa.tokens.find((t) => t.id === id)
    const lugar = ficha === undefined ? undefined : lugaresAoLado(mapa, prop, ficha).find((p) => lugarLivre(mapa, ficha, p))
    if (lugar === undefined) return mapa
    return { ...mapa, tokens: mapa.tokens.map((t) => (t.id === id ? { ...t, x: lugar.x, y: lugar.y } : t)) }
  }, map)
}

/**
 * O mapa com a peça aberta ou fechada, já com o empurrão. Nada a trocar devolve o MESMO mapa. `destranca` = foi com a chave: a tranca
 * sai, como na porta. A ponte com gente em cima não sobe: fica esperando (`comEsperasDaPonte`), e mandar de novo desfaz a espera.
 */
export function comPassagemNoMapa(map: MapData, id: string, abrir: boolean, destranca = false): MapData {
  const antes = map.props.find((p) => p.id === id)
  if (antes === undefined) return map
  // A peça de um mapa antigo, que o mestre mandou mover sem ligar a seção, liga agora.
  const { trancado, espera, ...regras } = antes.abreEFecha ?? {}
  const fica = trancado === true && !destranca ? { trancado } : {}
  const muda = antes.abreEFecha === undefined || espera === true || (destranca && trancado === true)
  const ligada = muda ? { ...antes, abreEFecha: { ...fica, ...regras } } : antes
  const comObjeto = (novo: Prop): MapData => ({ ...map, props: map.props.map((p) => (p === antes ? novo : p)) })
  const depois = comPassagem(ligada, abrir)
  if (depois === ligada) return espera === true ? comObjeto(ligada) : map
  if (!abrir && regras.sobeComGente !== true && quemEstaNaPonte(map, ligada).length > 0) {
    return espera === true ? map : comObjeto({ ...ligada, abreEFecha: { ...ligada.abreEFecha, espera: true } })
  }
  const trocado = comObjeto(depois)
  return abrir || regras.naoEmpurra === true ? trocado : comEmpurrao(trocado, depois)
}

/** Ergue as pontes que esperavam e já esvaziaram. Nenhuma pronta devolve o MESMO mapa. */
export function comEsperasDaPonte(map: MapData): MapData {
  return map.props.reduce((mapa, { id, abreEFecha }) => (abreEFecha?.espera === true ? comPassagemNoMapa(mapa, id, false) : mapa), map)
}

/** A arrombada volta a ser a peça aberta de antes, e já pode fechar. */
export function comPassagemConsertada(map: MapData, id: string): MapData {
  const antes = map.props.find((p) => p.id === id)
  const peca = pecaQueAbre(antes?.mobilia)
  if (antes === undefined || peca === undefined || !passagemQuebrada(antes)) return map
  const { mobiliaVersao: _versao, ...resto } = antes
  const aberta = normalizarVersaoDoMovel(antes.mobilia, peca.aberta)
  return { ...map, props: map.props.map((p) => (p === antes ? { ...resto, ...(aberta === undefined ? {} : { mobiliaVersao: aberta }) } : p)) }
}

/** A regra do mestre mudada na ficha. `undefined` num campo volta ao de fábrica; o objeto que ainda não tinha a seção a ganha. */
export function comRegrasDaPassagem(map: MapData, id: string, troca: Partial<AbreEFecha>): MapData {
  const antes = map.props.find((p) => p.id === id)
  if (antes === undefined || pecaQueAbre(antes.mobilia) === undefined) return map
  const regras = regrasLimpas({ ...antes.abreEFecha, ...troca })
  if (antes.abreEFecha !== undefined && JSON.stringify(regrasLimpas(antes.abreEFecha)) === JSON.stringify(regras)) return map
  return { ...map, props: map.props.map((p) => (p === antes ? { ...p, abreEFecha: regras } : p)) }
}

/** Por que a mão da jogadora não move a peça agora; `null` = move. A chave se confere à parte, com a mochila dela. */
export type RecusaDaPassagem = 'desligado' | 'soMestre' | 'quebrado' | 'trancado'

export function porQueNaoMove(prop: Prop): RecusaDaPassagem | null {
  if (!abreEFechaLigado(prop)) return 'desligado'
  if (passagemQuebrada(prop)) return 'quebrado'
  if (prop.abreEFecha?.jogador !== true) return 'soMestre'
  return prop.abreEFecha.trancado === true && passagemFechada(prop) ? 'trancado' : null
}
