/**
 * O GUINDASTE DO DIRIGÍVEL DE CARGA (30/12/2026): Pousado ou no Baixo, o gancho da popa ergue o objeto mais perto dele. O objeto SAI do mapa e
 * viaja inteiro na ficha (`CorpoDoVeiculo.carga`); soltar o devolve ao mapa embaixo do gancho, virado como o casco virou. O que outra coisa do
 * mapa usa não sobe: a alavanca ligada a ele ficaria sem ele. Pura, igual no mestre e na jogadora: o que muda é o mapa em que se pergunta (`tela`).
 */
import { estaDestruido } from '../../lib/mobilia/destrocos'
import { ficaEmCima, ROTULO_MOBILIA } from '../../lib/doMobilia/catalogo'
import { contextoDeCamadas } from '../../lib/camadas/consulta'
import { mobiliaParaJogador } from '../../lib/mobilia'
import { ehConstrucao } from '../../lib/mobilia/construcoes'
import { pisoDe } from '../../lib/pisos'
import { propPlayerLabel } from '../../lib/propPlayerLook'
import type { MapData, Prop, RegionPoint, Token } from '../../types/map'
import type { GuindasteDoVoo } from '../../types/mapa/fichas'
import { comOsDeCima } from '../interior/oQueEstaEmCima'
import { emGraus, frenteDoObjeto, medidasDoCorpo, pontoDoCorpo, temCorpo, type FichaComCorpo } from './corpo'
import { nivelDe } from './noAr'

/** Quantas casas de área ele ergue: o de fábrica leva uma carroça. */
export const PESO_DO_GUINDASTE = { min: 1, partida: 9, max: 36 }
/** A quantas casas do gancho a beira do objeto ainda serve. */
const ALCANCE_DO_GANCHO = 3
/** O gancho no desenho do cargueiro de 14 x 7 casas, a partir do meio, em partes do casco: a popa, do lado direito. */
const GANCHO = { frente: -6.8 / 14, lado: 1.7 / 7 }

export const temGuindaste = (token: Pick<Token, 'corpo'>): boolean => token.corpo?.objeto.mobilia === 'dirigivelDeCarga'
export const guindasteLigado = (token: Pick<Token, 'corpo' | 'veiculo'>): boolean => temGuindaste(token) && !estaDestruido(token.corpo?.objeto ?? {}) && token.veiculo?.voo?.guindaste?.desligado !== true
export const pesoQueErgue = (token: Pick<Token, 'veiculo'>): number => token.veiculo?.voo?.guindaste?.peso ?? PESO_DO_GUINDASTE.partida

/** O guindaste como vem do disco ou do cartão: o de fábrica e o torto não ocupam lugar no arquivo. */
export function lerGuindaste(valor: unknown): GuindasteDoVoo | undefined {
  if (typeof valor !== 'object' || valor === null) return undefined
  const lido: { peso?: unknown; desligado?: unknown } = { ...valor }
  const { peso } = lido
  const serve = typeof peso === 'number' && Number.isInteger(peso) && peso >= PESO_DO_GUINDASTE.min && peso <= PESO_DO_GUINDASTE.max && peso !== PESO_DO_GUINDASTE.partida
  const novo: GuindasteDoVoo = { ...(lido.desligado === true ? { desligado: true } : {}), ...(serve ? { peso } : {}) }
  return Object.keys(novo).length === 0 ? undefined : novo
}

/** Onde o gancho está agora, em px do mapa. */
export function ganchoDe(token: FichaComCorpo, grid: number): RegionPoint {
  const { comprimento, largura } = medidasDoCorpo(token, grid)
  return pontoDoCorpo(token, token.rotation ?? 0, GANCHO.frente * comprimento, GANCHO.lado * largura)
}

/** O peso de um objeto é a área dele em casas, arredondada para cima. */
export const pesoDoObjeto = ({ width, height }: Pick<Prop, 'width' | 'height'>, grid: number): number => Math.max(1, Math.ceil((width * height) / (grid * grid) - 1e-6))

/** Do ponto à beira do objeto, em casas (0 = em cima dele). */
function casasAteOObjeto(prop: Prop, ponto: RegionPoint, grid: number): number {
  const a = ((prop.rotation ?? 0) * Math.PI) / 180
  const [dx, dy] = [ponto.x - prop.x, ponto.y - prop.y]
  const fora = (ao: number, lado: number): number => Math.max(0, Math.abs(ao) - lado / 2)
  return Math.hypot(fora(dx * Math.cos(a) + dy * Math.sin(a), prop.width), fora(dy * Math.cos(a) - dx * Math.sin(a), prop.height)) / grid
}

/** O texto de cada coisa do mapa, uma vez só por coisa: quem dirige pergunta a cada passo, e só o que mudou se escreve de novo. */
const textos = new WeakMap<object, string>()
function citaOId(valor: unknown, id: string): boolean {
  if (typeof valor !== 'object' || valor === null) return false
  let texto = textos.get(valor)
  if (texto === undefined) {
    texto = JSON.stringify(valor)
    textos.set(valor, texto)
  }
  return texto.includes(id)
}

const eleMesmo = (coisa: unknown, { id }: Prop): boolean => typeof coisa === 'object' && coisa !== null && 'id' in coisa && coisa.id === id

/** Outra coisa do mapa aponta para ele: uma alavanca, um pino, uma sala. A mesma pergunta de "Virar veículo". */
function usadoPorOutro(map: MapData, prop: Prop): boolean {
  const id = JSON.stringify(prop.id)
  return Object.values(map).some((parte: unknown) => (Array.isArray(parte) ? parte.some((coisa: unknown) => !eleMesmo(coisa, prop) && citaOId(coisa, id)) : citaOId(parte, id)))
}

/** Por que o gancho não ergue este objeto pelo que ele é e por onde está; `null` = ergue. */
function porQueNaoServe(map: MapData, nave: Token & FichaComCorpo, prop: Prop): string | null {
  if (!guindasteLigado(nave)) return 'O guindaste está desligado'
  if (nave.corpo.carga !== undefined) return 'Já há uma carga no gancho'
  if (nivelDe(nave) === 'alto') return 'No Alto o gancho não chega ao chão'
  if (pisoDe(prop) !== pisoDe(nave) || casasAteOObjeto(prop, ganchoDe(nave, map.grid), map.grid) > ALCANCE_DO_GANCHO) return `Está a mais de ${ALCANCE_DO_GANCHO} casas do gancho`
  if (prop.mobilia === undefined) return 'Imagem do mapa não sobe'
  if (prop.locked === true) return 'Está travado'
  if (ehConstrucao(prop.mobilia)) return 'É uma construção'
  const peso = pesoDoObjeto(prop, map.grid)
  if (peso > pesoQueErgue(nave)) return `Pesa ${peso} casas, e o guindaste ergue até ${pesoQueErgue(nave)}`
  if (prop.linkedMapPath !== null) return 'Leva a outro mapa'
  return ficaEmCima(prop) ? 'Fica em cima de outro objeto' : null
}

/** O que o objeto tem em volta neste mapa: as coisas em cima dele, e se outra aponta para ele. */
export const presoAoObjeto = (map: MapData, prop: Prop): { emCima: readonly Prop[]; ligado: boolean } => {
  const ids = new Set(comOsDeCima(map, [prop.id]))
  return { emCima: map.props.filter((p) => p.id !== prop.id && ids.has(p.id)), ligado: usadoPorOutro(map, prop) }
}

/**
 * Por que o gancho não ergue este objeto agora, como o mestre lê; `null` = ergue. `tela`: o mapa de quem pergunta. Para o mestre é o próprio mapa;
 * para quem dirige, o que a tela dela tem, e o mestre lê à parte o resto (`lib/veiculo/avisoDoPouso.ts`).
 */
export function porQueNaoLevanta(map: MapData, nave: Token & FichaComCorpo, prop: Prop, tela: MapData = map): string | null {
  const porque = porQueNaoServe(map, nave, prop)
  if (porque !== null) return porque
  const { emCima, ligado } = presoAoObjeto(tela, prop)
  if (emCima.length > 0) return 'Há coisas em cima dele'
  return ligado ? 'Outra coisa deste mapa está ligada a ele' : null
}

/** O objeto que o gancho ergue agora: o mais perto dele entre os que servem e estão na `tela` de quem pergunta. */
export function oQueOGanchoErgue(map: MapData, nave: Token & FichaComCorpo, tela: MapData = map): Prop | null {
  if (!guindasteLigado(nave) || nave.corpo.carga !== undefined || nivelDe(nave) === 'alto') return null
  const gancho = ganchoDe(nave, map.grid)
  return (
    map.props
      .map((prop) => ({ prop, longe: casasAteOObjeto(prop, gancho, map.grid) }))
      .filter(({ prop, longe }) => longe <= ALCANCE_DO_GANCHO && (tela === map || tela.props.some((p) => p.id === prop.id)))
      .sort((a, b) => a.longe - b.longe)
      .find(({ prop }) => porQueNaoLevanta(map, nave, prop, tela) === null)?.prop ?? null
  )
}

/** A carga aparece na tela de quem joga? O Oculto, o Secreto e a camada apagada continuam valendo no gancho. */
export const cargaVistaPorTodos = (map: MapData, objeto: Prop): boolean =>
  objeto.hidden !== true && objeto.secret !== true && contextoDeCamadas(map).jogadorVeItem('objeto', objeto)

/** O nome do objeto como quem joga o lê. */
export function nomeDoObjeto(objeto: Prop): string {
  const { mobilia } = mobiliaParaJogador(objeto)
  return propPlayerLabel(objeto.playerLabel) ?? (mobilia === undefined ? 'a carga' : ROTULO_MOBILIA[mobilia])
}

/** A carga como ela está agora: embaixo do gancho, virada o quanto o casco virou desde que ela subiu. `null` = sem carga. */
export function cargaNoLugar(nave: FichaComCorpo, grid: number): Prop | null {
  const { carga } = nave.corpo
  if (carga === undefined) return null
  const { rotation: _antes, ...resto } = carga.objeto
  const giro = emGraus((carga.objeto.rotation ?? 0) + (nave.rotation ?? 0) - carga.giro)
  return { ...resto, ...ganchoDe(nave, grid), ...(giro === 0 ? {} : { rotation: giro }) }
}

const naveDoMapa = (map: MapData, naveId: string): (Token & FichaComCorpo) | null => {
  const nave = map.tokens.find((t) => t.id === naveId)
  return nave !== undefined && temCorpo(nave) ? nave : null
}

/**
 * O objeto sai do mapa e fica no gancho. Não dá: o MESMO mapa. `deQuemDirige`: a sessão já perguntou pela tela dela o que há em volta do objeto; o
 * que o mestre tem a mais ali fica no lugar.
 */
export function comObjetoNoGuindaste(map: MapData, naveId: string, propId: string, deQuemDirige = false): MapData {
  const nave = naveDoMapa(map, naveId)
  const ordem = map.props.findIndex((p) => p.id === propId)
  const objeto = map.props[ordem]
  if (nave === null || objeto === undefined || (deQuemDirige ? porQueNaoServe(map, nave, objeto) : porQueNaoLevanta(map, nave, objeto)) !== null) return map
  const comCarga: Token = { ...nave, corpo: { ...nave.corpo, carga: { objeto, ordem, giro: nave.rotation ?? 0 } } }
  return { ...map, props: map.props.filter((p) => p !== objeto), tokens: map.tokens.map((t) => (t === nave ? comCarga : t)) }
}

/** Por que a carga não sai do gancho agora, como o mestre lê; `null` = sai. */
export function porQueNaoSolta(nave: Token & FichaComCorpo): string | null {
  if (nave.corpo.carga === undefined) return 'O gancho está vazio'
  return nivelDe(nave) === 'alto' ? 'Desça para o Baixo antes de soltar' : null
}

/** A carga de volta ao mapa, embaixo do gancho, com o id de antes se ninguém o tomou. Não dá: o MESMO mapa. `marcar`: o que quem solta põe nela. */
export function comCargaSolta(map: MapData, naveId: string, marcar: (map: MapData, carga: Prop) => Prop = (_map, carga) => carga): MapData {
  const nave = naveDoMapa(map, naveId)
  const solta = nave === null ? null : cargaNoLugar(nave, map.grid)
  if (nave === null || solta === null || porQueNaoSolta(nave) !== null) return map
  const { carga, ...corpo } = nave.corpo
  const { piso: _piso, ...semPiso } = solta
  const tomado = new Set(map.props.map((p) => p.id))
  let id = solta.id
  for (let n = 2; tomado.has(id); n += 1) id = `${solta.id}-${n}`
  const props = [...map.props]
  props.splice(Math.min(carga?.ordem ?? props.length, props.length), 0, marcar(map, { ...semPiso, id, ...(nave.piso === undefined ? {} : { piso: nave.piso }) }))
  return { ...map, props, tokens: map.tokens.map((t) => (t === nave ? { ...nave, corpo } : t)) }
}

/** A carga como um corpo no chão, no lugar em que cairia: a pergunta "cabe ali?" é a do pouso (`pouso.ts`), que não conta a própria nave. */
export function cargaComoCorpo(nave: Token & FichaComCorpo, grid: number): (Token & FichaComCorpo) | null {
  const solta = cargaNoLugar(nave, grid)
  if (solta === null) return null
  const { movimento: _noAr, veiculo: _voo, ...ficha } = nave
  return { ...ficha, x: solta.x, y: solta.y, size: Math.max(solta.width, solta.height) / grid, rotation: emGraus((solta.rotation ?? 0) + frenteDoObjeto(solta)), corpo: { objeto: { ...solta, rotation: 0 } } }
}
