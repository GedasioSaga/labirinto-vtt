/**
 * ABRIR ESTA CASA (P31): o telhado da cidade vira casa de verdade, com cômodos, portas e móveis, no mesmo canto, giro,
 * telha e cor. A conta corre num mapa só com ela (`casaPorDentro`, no worker), e o mapa do mestre a recebe pronta
 * (`comACasaAberta`). As plantas e os móveis são os do Interior; aqui só se escolhe qual cabe. Pura.
 */
import { buildRegionFromPoints, buildRoomEdgeWalls } from '../../lib/drawingFactory'
import { addDoorOnWall, createEmptyMap, definirChamine, setRoomRoofStyle } from '../../lib/mapFactory'
import { normalizeRotation } from '../../lib/roomRotation'
import { vestirTelhado } from '../../lib/telhado/telhadoDaSala'
import type { MapData, PinceladaDeTextura, Prop, Region, RegionPoint, Wall } from '../../types/map'
import type { Epoca, PadraoDaZona } from '../../types/mapa/epoca'
import type { CasaAberta, CasaLeve, CidadeDoMapa } from '../../types/mapa/cidade'
import { mobiliarSala } from '../interior/aplicar'
import { gradeDaSala, type GradeDaSala } from '../interior/gradeDaSala'
import { aplicarPlanta } from '../interior/planta/aplicarPlanta'
import { chaoDosComodos } from '../interior/planta/chaoDosComodos'
import { gerarPlantas, type EntradaDaPlanta, type PlantaGerada } from '../interior/planta/gerador'
import { programaDaCasa, type TipoDeCasa } from '../interior/planta/programa'
import { arestasDasPortas } from '../interior/planta/vaoDaPorta'
import { ladoDaPorta, portaPrincipal } from '../interior/zonas'
import { oQueJaEstava } from './abertas'
import { sorte } from './contas'
import { BAIRRO, COR, GIRO, MODELO, medidaDoModelo, N, PINTURA, cantosDaCasa, lerPintura, telhaDaTinta, tintaDaCasa } from './modelos'

/** O vão da porta da rua, em casas da grade (metade, como a Porta normal numa grade de 64). */
const VAO_DA_PORTA = 0.5
const CHAO_DA_CASA = 'assoalho-claro'
/** Do que tem mais cômodo ao que cabe em qualquer canto. */
const TENTATIVAS: readonly (readonly [tipo: TipoDeCasa, padrao: PadraoDaZona])[] = [['familia', 'medio'], ['familia', 'pobre'], ['umComodo', 'pobre']]
/** Com tantos cômodos já é casa de família: procurar mais só demora. */
const COMODOS_QUE_BASTAM = 3
/** Casas de mesma medida saem com estas tantas plantas diferentes. */
const VARIEDADE = 4
/** O interior da casa em que planta nenhuma coube: um cômodo só. */
const MODELO_DE_UM_COMODO = 'quarto'

/** O que a conta precisa saber da casa; vai ao worker. */
export interface PedidoDeAbrir {
  readonly c: CasaLeve
  /** A casa da grade em que a cidade nasceu, e a do mapa agora, em px. */
  readonly grade: number
  readonly grid: number
  readonly epoca: Epoca
}

/** A casa pronta para entrar no mapa. O telhado fica por conta de `comACasaAberta`: ele muda com a cor do bairro. */
export interface CasaPronta {
  readonly regiao: Region
  readonly walls: readonly Wall[]
  readonly props: readonly Prop[]
  /** O chão, na ordem de pintar. */
  readonly texturas: readonly PinceladaDeTextura[]
}

/** Os 4 cantos do telhado em px do mundo, na ordem dele: a frente é a aresta 2. */
export const cantosNoMundo = (c: CasaLeve, grade: number): RegionPoint[] => cantosDaCasa(c).map(([x, y]) => ({ x: x * grade, y: y * grade }))
const ARESTA_DA_FRENTE = 2

/** O mapa só com a casa: a sala, as 4 paredes dela e a porta trancada no meio do quadrado do meio da frente. */
function sozinha({ c, grade, grid }: PedidoDeAbrir, novoId: () => string): { map: MapData; sala: Region } {
  const cantos = cantosNoMundo(c, grade)
  const [frente] = medidaDoModelo(c[MODELO])
  const graus = normalizeRotation((c[GIRO] * 180) / Math.PI)
  const sala: Region = { ...buildRegionFromPoints(novoId(), cantos, 'region'), room: { shape: 'rect', name: '', roof: true, ...(graus === 0 ? {} : { rotation: graus }) } }
  const walls = buildRoomEdgeWalls(sala.id, cantos, [novoId(), novoId(), novoId(), novoId()])
  const [, , frenteDireita, frenteEsquerda] = cantos
  const t = ((frente >> 1) + 0.5) / frente
  const meio = { x: frenteEsquerda.x + (frenteDireita.x - frenteEsquerda.x) * t, y: frenteEsquerda.y + (frenteDireita.y - frenteEsquerda.y) * t }
  const vazio: MapData = { ...createEmptyMap('casa', '', 1, 1, grid), regions: [sala], walls }
  return { map: comAsPortasTrancadas(addDoorOnWall(vazio, walls[ARESTA_DA_FRENTE].id, meio, VAO_DA_PORTA * grade, 'normal'), sala.id), sala }
}

/** As portas que dão para fora nascem trancadas: quem as abre é o mestre. */
function comAsPortasTrancadas(map: MapData, sala: string): MapData {
  return { ...map, walls: map.walls.map((w) => (w.regionId === sala && w.door !== null ? { ...w, door: { ...w.door, open: false, locked: true } } : w)) }
}

const plantasProntas = new Map<string, { readonly planta: PlantaGerada; readonly padrao: PadraoDaZona } | null>()
const temQuintal = (p: PlantaGerada): boolean => p.comodos.some(({ comodo }) => comodo.uso === 'quintal')

/** A planta desta medida: a de mais cômodos que caiba debaixo de um telhado só. `null` = nenhuma coube. */
function plantaDaCasa(grade: GradeDaSala, entrada: EntradaDaPlanta, epoca: Epoca, vez: number): { readonly planta: PlantaGerada; readonly padrao: PadraoDaZona } | null {
  const chave = [grade.colunas, grade.linhas, entrada.casa, entrada.lado, (entrada.noVao ?? []).join('.'), epoca, vez].join('|')
  const guardada = plantasProntas.get(chave)
  if (guardada !== undefined) return guardada
  let melhor: { readonly planta: PlantaGerada; readonly padrao: PadraoDaZona } | null = null
  for (const [tipo, padrao] of TENTATIVAS) {
    if (melhor !== null && melhor.planta.comodos.length >= COMODOS_QUE_BASTAM) break
    const programa = programaDaCasa(tipo, epoca, padrao, grade.dentro.reduce((a, b) => a + b, 0))
    if (programa === null) continue
    for (const planta of gerarPlantas(grade, { entrada, programa, vez }).plantas) {
      if (temQuintal(planta)) continue
      const mais = melhor === null ? 1 : planta.comodos.length - melhor.planta.comodos.length || melhor.planta.faltas - planta.faltas
      if (mais > 0) melhor = { planta, padrao }
    }
  }
  plantasProntas.set(chave, melhor)
  return melhor
}

/** A casa inteira por dentro. Nunca recusa: sem planta vira um cômodo só, e sem móvel que caiba abre vazia. */
export function casaPorDentro(pedido: PedidoDeAbrir, novoId: () => string): CasaPronta {
  const { c, epoca } = pedido
  const { map, sala } = sozinha(pedido, novoId)
  const chao: PinceladaDeTextura = { id: novoId(), tipo: 'balde', textura: CHAO_DA_CASA, forca: 1, alvo: { tipo: 'regiao', id: sala.id } }
  const vez = 1 + Math.floor(sorte(c[N], 71) * VARIEDADE)
  const grade = gradeDaSala(map, sala.id)
  const porta = grade === null ? undefined : portaPrincipal(grade)
  const lado = grade === null || porta === undefined ? undefined : ladoDaPorta(grade, porta.ancora)
  const escolhida = grade === null || porta === undefined || lado === undefined ? null : plantaDaCasa(grade, { casa: porta.ancora, lado, ...arestasDasPortas(grade) }, epoca, vez)
  if (grade !== null && escolhida !== null) {
    const { planta, padrao } = escolhida
    const posta = aplicarPlanta(map, grade, planta, { epoca, padrao }, novoId)
    if (posta !== null) {
      const { walls } = comAsPortasTrancadas({ ...map, walls: [...posta.contorno.walls, ...posta.paredes] }, sala.id)
      return { regiao: posta.sala, walls, props: posta.moveis, texturas: [chao, ...chaoDosComodos(posta.sala, grade, planta, padrao, novoId)] }
    }
  }
  const mobiliada = mobiliarSala(map, { salaId: sala.id, modeloId: MODELO_DE_UM_COMODO, modo: 'trocar', vez, opcoes: { epoca, padrao: 'pobre' } }, novoId).map
  return { regiao: sala, walls: mobiliada.walls, props: mobiliada.props, texturas: [chao] }
}

/** A sala com a telha, a cor e a chaminé do telhado que ela era. */
export function comOTelhadoDaCasa(map: MapData, { c, sala }: CasaAberta, cidade: CidadeDoMapa): MapData {
  const bairro = cidade.bairros.find((b) => b.id === c[BAIRRO])
  if (bairro === undefined) return map
  const [telha, cor] = telhaDaTinta(tintaDaCasa(bairro.paleta, c[COR]))
  const { chamine } = lerPintura(c[PINTURA])
  // As duas telhas que só a capital tem são, na Sala, uma forma de telhado.
  if (telha === 'curva' || telha === 'terraco') return vestirTelhado(map, sala, { telhado: { forma: telha === 'curva' ? 'pagode' : 'terraco' }, modelo: 'telhas', cor, chamine })
  return definirChamine(setRoomRoofStyle(map, sala, { modelo: telha, cor }), sala, chamine)
}

/** O mapa com a casa `c` aberta. Ela já não está na cidade (o mestre a apagou enquanto a conta corria): o próprio mapa. */
export function comACasaAberta(map: MapData, c: CasaLeve, pronta: CasaPronta, novoId: () => string): MapData {
  const { cidade } = map
  if (cidade === undefined || !cidade.casas.includes(c)) return map
  const jaEstavam = oQueJaEstava(map, c)
  const aberta: CasaAberta = { c, sala: pronta.regiao.id, ...(jaEstavam.length === 0 ? {} : { jaEstavam }) }
  const nova: CidadeDoMapa = { ...cidade, casas: cidade.casas.filter((outra) => outra !== c), abertas: [...(cidade.abertas ?? []), aberta] }
  // O passo da sala tira o que havia pintado no chão, e vem antes do chão dela: o que `salasPorCimaDasTexturas` poria no fim apagaria o da planta.
  // A casa nasceu em cima do terreno (o capim, a praça): ele também não cobre o assoalho dela.
  const porBaixo: PinceladaDeTextura = { id: novoId(), tipo: 'sala', regiao: pronta.regiao.id, sobreOChao: true }
  const comASala: MapData = {
    ...map,
    cidade: nova,
    regions: [...map.regions, pronta.regiao],
    walls: [...map.walls, ...pronta.walls],
    props: [...map.props, ...pronta.props],
    texturas: [...(map.texturas ?? []), porBaixo, ...pronta.texturas],
  }
  return comOTelhadoDaCasa(comASala, aberta, nova)
}
