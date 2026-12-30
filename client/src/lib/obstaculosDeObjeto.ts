import type { Abismo, Carimbo, MapData, Prop, RegionPoint, Stair, TipoMobilia, Token, Wall } from '../types/map'
import type { Point } from '../pixi/world'
import { comParedesDosAbismos, semAbismosEscondidos } from './abismo'
import { abismosDoMapa } from './abismoPintado'
import { paredesParaAndar } from './barranco'
import { comParedesDosCarimbos, semCarimbosEscondidos } from './carimbosQueBarram'
import { ehMovelDoChao, ehMovelQueBarra, ehMovelRedondo, vistaDoMovel } from './mobilia'
import { construcaoTapaDeFabrica, ehConstrucao, medidaPeloMenorLado } from './mobilia/construcoes'
import { contornoDaFaixa, distanciaAoEixo, eixoDoMuro, simplificarEixo, TOLERANCIA_DO_CONTORNO } from './mobilia/muroDeFogo'
import { pisoDe } from './pisos'
import { rotatePointAround, rotationTrig } from './roomRotation'
import { stairCenterline } from './stairCurve'
import { circuloDaEscada } from './escadaDeBueiro'
import type { AlcancePeloObjeto, PontoDoAlcance } from './tipoDoAlcancePeloObjeto'
import { abreEFechaLigado, contornosDaPassagem, passagemMacica } from '../regras/abreEFecha/estado'
import { palavrasDaPassagem } from '../regras/abreEFecha/textos'
import { maoAlcancaPeca } from '../regras/maoNaPeca'

/**
 * OBJETO GRANDE BARRA A FICHA DO JOGADOR (pedido do mestre de 12/11/2026: "esse
 * tipo de construto mais grande como o cata-vento e alguns outros tem que ter
 * uma colisão para os jogadores não passarem por dentro").
 *
 * O obstáculo sai do próprio objeto, sem campo de geometria: a caixa girada, ou
 * a elipse de `LADOS_DA_ELIPSE` lados quando a silhueta é redonda
 * (`ehMovelRedondo`), encolhida à pegada sólida do tipo quando o desenho não
 * ocupa a caixa inteira (`PEGADA_SOLIDA`). Vira PAREDES SINTÉTICAS, como as do barranco
 * (`lib/barranco.ts`): seguram o andar (`blocksMove`), deixam ver
 * (`blocksLight: false`), e só existem nas contas de andar do JOGADOR (arrasto,
 * clique para andar, "Andar até aqui", batalha, modo teste). Nunca vão para
 * `map.walls`, para o desenho nem para a visão.
 *
 * - Quem barra: `objetoBarraPassagem` (a lista de saída é `ehMovelQueBarra`).
 * - NUNCA PRENDER: a ficha que começa o passo dentro da forma de um objeto
 *   ignora as paredes DELE naquele passo. Só a entrada é barrada.
 * - O MESTRE atravessa sempre: o arrasto dele usa `paredesParaAndar`, sem objeto.
 * - "Fora do Chão: livre" (`lib/offFloor.ts`) não muda nada aqui.
 *
 * Puro: sem store, sem DOM, sem Pixi.
 */

/**
 * Quanto a forma cresce para fora da silhueta, em casas. ZERO: a conta do passo
 * é pelo centro da ficha, como na parede, e a malha do clique para andar já
 * guarda a folga dela (`folgaDaParede`, 0,2 casa). Os nós dessa malha ficam a
 * 1/4 de casa da borda da casa: com a forma crescida 1/4 de casa eles cairiam
 * em cima dela, e o corredor de 1 casa entre dois pilares fecharia para o clique.
 */
export const FOLGA_DO_OBJETO_EM_CASAS = 0
/** Lados do polígono que faz a vez da elipse do objeto redondo. */
const LADOS_DA_ELIPSE = 12
/** Começo do id de toda parede de objeto: `objeto:<id do objeto>:<lado>`. */
export const PREFIXO_DO_ID = 'objeto:'
/** Até quanto da borda, em px, a ficha conta como DENTRO da forma: em cima da linha ela não fica presa. */
const TOLERANCIA_DA_BORDA = 0.01
/**
 * PEGADA SÓLIDA por tipo: a fração da caixa do objeto que barra, quando o
 * desenho não a ocupa inteira. Quem não está aqui barra com a caixa toda (1).
 * `torreDePedra` 0,8: o raio da parede no desenho (`RAIO_SOLIDO_DA_TORRE` em `texturas/meioTermo/moveis/torreDePedra.ts`, que `lib` não importa).
 */
const PEGADA_SOLIDA: Partial<Record<TipoMobilia, number>> = {
  torreDePedra: 0.8,
  // A torre do dragão (16/11/2026): a parede da torre menor (`RAIO_SOLIDO_DA_TORRE_DO_DRAGAO`, 0,8 x 0,74); as asas
  // e a cauda ficam no alto ou rente à parede.
  torreDoDragao: 0.592,
  // A montanha (16/11/2026): a elipse do pé (`RAIO_SOLIDO_DA_MONTANHA`); a beira da caixa fica para o cascalho.
  montanhaPequena: 0.86,
  montanhaMedia: 0.86,
  montanhaGrande: 0.86,
  // O torreão com canhão (14/12/2026): o pé da torre, que enche quase a caixa toda; o cano sai por cima e não barra.
  torreaoComCanhao: 0.97,
  // O mastro de sinais (15/12/2026): só a sapata da coluna; os estais e o mirante ficam no alto.
  mastroDeSinais: 0.28,
}

/** O obstáculo de um objeto: o contorno fechado e as paredes dele. */
export interface ObstaculoDeObjeto {
  readonly prop: Prop
  readonly contorno: readonly RegionPoint[]
  readonly paredes: readonly Wall[]
  /**
   * Só no MURO DE FOGO (15/11/2026): a linha do traço em px de mundo e a meia
   * grossura. "Dentro" do muro é estar a até `meia` da linha, além do
   * par-ímpar do contorno: o muro que cruza a si mesmo engana o par-ímpar
   * bem onde as duas voltas se cobrem, e a ficha ali ficaria presa.
   */
  readonly faixa?: { readonly pontos: readonly RegionPoint[]; readonly meia: number }
}

/**
 * O objeto PODE barrar? O objeto de chão (tapete, ponte) e o item no chão
 * nunca: a ficha pisa neles. Para eles o botão "Barra a passagem" fica parado,
 * com o motivo (`porQueNaoBarra`).
 */
export function objetoPodeBarrar(prop: Pick<Prop, 'mobilia' | 'item'>): boolean {
  return prop.item === undefined && !ehMovelDoChao(prop.mobilia)
}

/** Por que este objeto nunca barra; `null` = ele pode barrar. */
export function porQueNaoBarra(prop: Pick<Prop, 'mobilia' | 'item' | 'mobiliaVersao' | 'abreEFecha' | 'passagemNaTela'>): string | null {
  if (abreEFechaLigado(prop)) {
    const { fechada, aberta } = palavrasDaPassagem(prop)
    return `Quem decide é o “Abre e fecha”: ${fechada.toLowerCase()}, barra; ${aberta.toLowerCase()}, deixa passar.`
  }
  if (objetoPodeBarrar(prop)) return null
  return prop.item === undefined ? 'Fica no chão: a ficha pisa em cima dele.' : 'É um item no chão: a ficha pisa nele para pegar.'
}

/**
 * O que o botão "Barra a passagem" mostra: a escolha do mestre
 * (`Prop.barraPassagem`), senão o padrão do tipo (`ehMovelQueBarra`; a imagem
 * solta não barra). É a regra do objeto, sem olhar se ele está escondido.
 */
export function barraPassagemEscolhida(prop: Pick<Prop, 'mobilia' | 'item' | 'barraPassagem'>): boolean {
  if (!objetoPodeBarrar(prop)) return false
  return typeof prop.barraPassagem === 'boolean' ? prop.barraPassagem : ehMovelQueBarra(prop.mobilia)
}

/**
 * O objeto barra a passagem da ficha do jogador AGORA? A escolha acima, menos o
 * objeto escondido (`hidden`) e o secreto (`secret`): esses o jogador nem
 * recebe, e barrar seria uma parede invisível que conta que há algo ali.
 */
export function objetoBarraPassagem(prop: Prop): boolean {
  if (prop.hidden === true || prop.secret === true) return false
  // ABRE E FECHA (26/12/2026): quem decide é o estado da peça, parte por parte, e não a caixa inteira.
  if (abreEFechaLigado(prop)) return contornosDaPassagem(prop).length > 0
  return barraPassagemEscolhida(prop)
}

/**
 * O objeto com o botão em `barra`. O campo só fica quando difere do padrão do
 * tipo: voltar ao padrão o apaga, e o mapa salva como antes. O que já vale
 * devolve o MESMO objeto (sem passo vazio no desfazer). Objeto que não pode
 * barrar não ganha o campo.
 */
export function comBarraPassagem(prop: Prop, barra: boolean): Prop {
  const { barraPassagem: antes, ...resto } = prop
  // O que fica gravado: só a escolha que difere do padrão, e só no objeto que pode barrar.
  const gravado = objetoPodeBarrar(prop) && barra !== ehMovelQueBarra(prop.mobilia) ? barra : undefined
  if (gravado === antes) return prop
  return gravado === undefined ? resto : { ...resto, barraPassagem: gravado }
}

/** O mapa com o botão do objeto (ou dos vários) em `barra`; sem eles, ou sem nada a mudar, o MESMO mapa. */
export function comBarraPassagemNoMapa(map: MapData, ids: string | readonly string[], barra: boolean): MapData {
  const quais = new Set(typeof ids === 'string' ? [ids] : ids)
  let mudou = false
  const props = map.props.map((prop) => {
    if (!quais.has(prop.id)) return prop
    const depois = comBarraPassagem(prop, barra)
    if (depois !== prop) mudou = true
    return depois
  })
  return mudou ? { ...map, props } : map
}

/** O que a escolha de vários (o menu do botão direito e o "Mudar vários") mostra dos objetos selecionados. */
export interface PassagemDosVarios {
  /** Os que podem barrar, na ordem do mapa. */
  readonly podem: readonly string[]
  readonly barram: number
  /** Nenhum pode: o motivo do primeiro. `null` = algum pode, ou não há objeto. */
  readonly motivo: string | null
}

export function passagemDosVarios(props: readonly Prop[], ids: ReadonlySet<string>): PassagemDosVarios {
  const escolhidos = props.filter((prop) => ids.has(prop.id))
  const podem = escolhidos.filter((prop) => porQueNaoBarra(prop) === null)
  return {
    podem: podem.map((prop) => prop.id),
    barram: podem.filter(barraPassagemEscolhida).length,
    motivo: podem.length > 0 || escolhidos.length === 0 ? null : porQueNaoBarra(escolhidos[0]),
  }
}

/**
 * Leitura do disco: o campo só fica quando é booleano, o objeto pode barrar e
 * o valor difere do padrão do tipo. O resto (texto, número, o próprio padrão
 * gravado por engano, objeto de chão) some. Sem nada a consertar, o mesmo objeto.
 */
export function lerBarraPassagem(prop: Prop): Prop {
  if (!Object.hasOwn(prop, 'barraPassagem')) return prop
  const valor: unknown = prop.barraPassagem
  if (typeof valor === 'boolean' && objetoPodeBarrar(prop) && valor !== ehMovelQueBarra(prop.mobilia)) return prop
  const { barraPassagem: _torto, ...resto } = prop
  return resto
}

/**
 * TAPA A VISÃO (construções, 12/11/2026, decisão do mestre: "Deve ter a opção de que sim e de que não"). Só a
 * construção (`lib/mobilia/construcoes.ts`) e a peça maciça que abre e fecha (o portão de rocha, 29/12/2026) podem
 * tapar; para as outras a chave nem aparece. A forma é a MESMA da colisão (`contornoDoObjeto`: caixa girada ou
 * polígono da elipse, pegada sólida, menor lado; na maciça, cada parte que barra agora), e mesmo a construção que não
 * barra a passagem pode tapar (o mestre liga as duas chaves como quiser).
 */
export function objetoPodeTapar(prop: Pick<Prop, 'mobilia' | 'item'>): boolean {
  return prop.item === undefined && ficaAcimaDaNevoa(prop)
}

/**
 * A peça que pode tapar fica dentro da própria sombra: na tela da jogadora ela sai inteira, por cima da névoa, como o
 * telhado (`player/vista/camadasDoMapa.ts`).
 */
export const ficaAcimaDaNevoa = (prop: Pick<Prop, 'mobilia'>): boolean => ehConstrucao(prop.mobilia) || passagemMacica(prop.mobilia)

/** O que a chave "Tapa a visão" mostra: a escolha do mestre (`Prop.tapaVisao`), senão o padrão do tipo. */
export function tapaVisaoEscolhida(prop: Pick<Prop, 'mobilia' | 'item' | 'tapaVisao'>): boolean {
  if (!objetoPodeTapar(prop)) return false
  return typeof prop.tapaVisao === 'boolean' ? prop.tapaVisao : tapaDeFabrica(prop)
}

/**
 * A construção tapa a visão AGORA? A escolha acima, menos a escondida (`hidden`) e a secreta (`secret`): a sombra
 * dela contaria que ela existe. O lugar escondido (camada, zona oculta, sala secreta) é o RECORTE quem tira
 * (`lib/fogFilter.ts`): na tela do jogador o mapa já é o recorte.
 */
export function objetoTapaVisao(prop: Prop): boolean {
  if (prop.hidden === true || prop.secret === true) return false
  return tapaVisaoEscolhida(prop)
}

/** O padrão do tipo para a chave. */
function tapaDeFabrica(prop: Pick<Prop, 'mobilia'>): boolean {
  return ehConstrucao(prop.mobilia) ? construcaoTapaDeFabrica(prop.mobilia) : passagemMacica(prop.mobilia)
}

/** A construção com a chave em `tapa`; o campo só fica quando difere do padrão. O que já vale devolve o MESMO objeto. */
export function comTapaVisao(prop: Prop, tapa: boolean): Prop {
  const { tapaVisao: antes, ...resto } = prop
  const gravado = objetoPodeTapar(prop) && tapa !== tapaDeFabrica(prop) ? tapa : undefined
  if (gravado === antes) return prop
  return gravado === undefined ? resto : { ...resto, tapaVisao: gravado }
}

/** O mapa com a chave da construção `id` em `tapa`; sem a construção, ou sem nada a mudar, o MESMO mapa. */
export function comTapaVisaoNoMapa(map: MapData, id: string, tapa: boolean): MapData {
  const antes = map.props.find((p) => p.id === id)
  if (antes === undefined) return map
  const depois = comTapaVisao(antes, tapa)
  return depois === antes ? map : { ...map, props: map.props.map((p) => (p === antes ? depois : p)) }
}

/** Leitura do disco: só booleano, em construção e diferente do padrão fica; o resto some. Sem nada a consertar, o mesmo objeto. */
export function lerTapaVisao(prop: Prop): Prop {
  if (!Object.hasOwn(prop, 'tapaVisao')) return prop
  const valor: unknown = prop.tapaVisao
  if (typeof valor === 'boolean' && objetoPodeTapar(prop) && valor !== tapaDeFabrica(prop)) return prop
  const { tapaVisao: _torto, ...resto } = prop
  return resto
}

/** Um trecho que segura o olhar (o `Segment` de `lib/visibility.ts`, sem importá-lo: ela importa daqui). */
export interface TrechoQueTapa {
  readonly x1: number
  readonly y1: number
  readonly x2: number
  readonly y2: number
}

/** Uma construção que tapa: o objeto, o contorno (o mesmo da colisão) e os trechos dele. O portão de rocha entra uma vez por parte. */
export interface ConstrucaoQueTapa {
  readonly prop: Prop
  readonly contorno: readonly RegionPoint[]
  readonly trechos: readonly TrechoQueTapa[]
}

const SEM_CONSTRUCOES: readonly ConstrucaoQueTapa[] = []
const cacheDasQueTapam = new WeakMap<readonly Prop[], Map<number, readonly ConstrucaoQueTapa[]>>()

/** As formas que seguram o olhar: a caixa da construção, ou só o que barra agora na peça que abre e fecha. */
function contornosQueTapam(prop: Prop, grid: number): readonly (readonly RegionPoint[])[] {
  if (passagemMacica(prop.mobilia)) return contornosDaPassagem(prop)
  const contorno = contornoDoObjeto(prop, grid * FOLGA_DO_OBJETO_EM_CASAS)
  return contorno === null ? [] : [contorno]
}

/**
 * As construções de `props` que tapam a visão agora (`objetoTapaVisao`), com o contorno e os trechos. Guardado pela
 * lista de objetos e pela grade: a mesma lista devolve a MESMA resposta. NÃO filtra piso nem lugar escondido: quem
 * chama passa a lista do piso de quem olha, já sem o que o jogador não recebe (o recorte, `lib/fogFilter.ts`).
 */
export function construcoesQueTapam(props: readonly Prop[], grid: number): readonly ConstrucaoQueTapa[] {
  if (props.length === 0) return SEM_CONSTRUCOES
  let porGrade = cacheDasQueTapam.get(props)
  if (porGrade === undefined) {
    porGrade = new Map()
    cacheDasQueTapam.set(props, porGrade)
  }
  const guardado = porGrade.get(grid)
  if (guardado !== undefined) return guardado
  const feitas: ConstrucaoQueTapa[] = []
  for (const prop of props) {
    if (!objetoTapaVisao(prop)) continue
    for (const contorno of contornosQueTapam(prop, grid)) {
      const trechos = contorno.map((a, k): TrechoQueTapa => {
        const b = contorno[(k + 1) % contorno.length] ?? a
        return { x1: a.x, y1: a.y, x2: b.x, y2: b.y }
      })
      feitas.push({ prop, contorno, trechos })
    }
  }
  const resposta = feitas.length === 0 ? SEM_CONSTRUCOES : feitas
  porGrade.set(grid, resposta)
  return resposta
}

/**
 * O contorno de uma construção em px de mundo (a forma da colisão e da sombra), para o recorte medir se o jogador
 * vê uma ponta dela (`lib/fogFilter.ts`, a construção como o telhado). Vale para toda construção, tape ou não, e para o
 * portão de rocha; `null` para o resto ou com a medida estragada.
 */
export function contornoDaConstrucao(prop: Prop, grid: number): RegionPoint[] | null {
  return ficaAcimaDaNevoa(prop) ? contornoDoObjeto(prop, grid * FOLGA_DO_OBJETO_EM_CASAS) : null
}

/**
 * Os ids das construções que tapam e CONTÊM o ponto (quem olha de dentro da torre não fica cego: a construção que o
 * contém não tapa para ele). Vazio = nenhuma.
 */
export function construcoesQueContem(props: readonly Prop[], grid: number, p: Point): string[] {
  return construcoesQueTapam(props, grid)
    .filter((c) => pontoNoObstaculo({ prop: c.prop, contorno: c.contorno, paredes: [] }, p))
    .map((c) => c.prop.id)
}

/** O id é de uma parede de objeto (e não de uma parede do mapa)? */
export function ehParedeDeObjeto(id: string): boolean {
  return id.startsWith(PREFIXO_DO_ID)
}

/** A fração da caixa que o obstáculo deste tipo ocupa (`PEGADA_SOLIDA`); 1 = a caixa inteira. */
export function pegadaSolidaDoTipo(tipo: TipoMobilia | undefined): number {
  return tipo === undefined ? 1 : (PEGADA_SOLIDA[tipo] ?? 1)
}

/** O contorno do objeto em px de mundo, ou `null` quando as medidas não servem (arquivo estragado). */
function contornoDoObjeto(prop: Prop, folga: number): RegionPoint[] | null {
  if (![prop.x, prop.y, prop.width, prop.height].every(Number.isFinite) || !(prop.width > 0) || !(prop.height > 0)) return null
  // A pegada sólida do tipo encolhe a forma antes de ela virar parede (a torre de pedra: só até a parede desenhada).
  const pegada = pegadaSolidaDoTipo(prop.mobilia)
  // CONSTRUÇÕES (12/11/2026, achado A5): a torre de pedra, a de vigia e o moinho se desenham pelo MENOR lado da
  // caixa, centrados; esticados, a colisão segue o desenho, e não a caixa inteira.
  const menor = medidaPeloMenorLado(prop.mobilia) ? Math.min(prop.width, prop.height) : null
  const meiaLargura = ((menor ?? prop.width) / 2) * pegada + folga
  const meiaAltura = ((menor ?? prop.height) / 2) * pegada + folga
  const centro = { x: prop.x, y: prop.y }
  const retos: RegionPoint[] = ehMovelRedondo(prop.mobilia, vistaDoMovel(prop))
    ? Array.from({ length: LADOS_DA_ELIPSE }, (_, k) => {
        const angulo = (k / LADOS_DA_ELIPSE) * 2 * Math.PI
        return { x: prop.x + Math.cos(angulo) * meiaLargura, y: prop.y + Math.sin(angulo) * meiaAltura }
      })
    : [
        { x: prop.x - meiaLargura, y: prop.y - meiaAltura },
        { x: prop.x + meiaLargura, y: prop.y - meiaAltura },
        { x: prop.x + meiaLargura, y: prop.y + meiaAltura },
        { x: prop.x - meiaLargura, y: prop.y + meiaAltura },
      ]
  const giro = prop.rotation !== undefined && Number.isFinite(prop.rotation) ? prop.rotation : 0
  if (giro === 0) return retos
  const trig = rotationTrig(giro)
  return retos.map((ponto) => rotatePointAround(ponto, centro, trig))
}

/**
 * A faixa do MURO DE FOGO em px de mundo: a linha do traço (afinada: a colisão
 * não precisa de um ponto a cada poucos px), girada com o objeto, e a meia
 * grossura. `null` quando as medidas não servem (arquivo estragado).
 */
function faixaDoMuroDeFogo(prop: Prop, folga: number): { pontos: RegionPoint[]; meia: number } | null {
  if (![prop.x, prop.y].every(Number.isFinite)) return null
  const eixo = eixoDoMuro(prop.width, prop.height, prop.tracado)
  if (eixo === null) return null
  const giro = prop.rotation !== undefined && Number.isFinite(prop.rotation) ? prop.rotation : 0
  const trig = rotationTrig(giro)
  const centro = { x: prop.x, y: prop.y }
  const pontos = simplificarEixo(eixo.pontos, eixo.meia * TOLERANCIA_DO_CONTORNO).map((p) => rotatePointAround({ x: prop.x + p.x, y: prop.y + p.y }, centro, trig))
  return { pontos, meia: eixo.meia + folga }
}

export function obstaculoDe(prop: Prop, grid: number, piso: number): ObstaculoDeObjeto | null {
  // O muro de fogo barra pela faixa em volta do traço (paredes dos dois lados e pontas redondas), não pela caixa.
  const faixa = prop.mobilia === 'muroDeFogo' ? faixaDoMuroDeFogo(prop, grid * FOLGA_DO_OBJETO_EM_CASAS) : null
  if (prop.mobilia === 'muroDeFogo' && faixa === null) return null
  const contorno = faixa !== null ? contornoDaFaixa(faixa.pontos, faixa.meia) : contornoDoObjeto(prop, grid * FOLGA_DO_OBJETO_EM_CASAS)
  if (contorno === null || contorno.length === 0) return null
  const paredes = paredesDoContorno(prop, contorno, piso, 0)
  return faixa !== null ? { prop, contorno, paredes, faixa } : { prop, contorno, paredes }
}

/** Um lado do contorno por parede; `primeiro` numera as partes de uma peça só (a grade e as torres dela). */
function paredesDoContorno(prop: Prop, contorno: readonly RegionPoint[], piso: number, primeiro: number): Wall[] {
  return contorno.map((a, k): Wall => {
    const b = contorno[(k + 1) % contorno.length] ?? a
    return { id: `${PREFIXO_DO_ID}${prop.id}:${primeiro + k}`, x1: a.x, y1: a.y, x2: b.x, y2: b.y, blocksLight: false, blocksMove: true, door: null, ...(piso !== 0 ? { piso } : {}) }
  })
}

/** A peça que abre e fecha: um obstáculo por parte, para a ficha dentro da jaula estar fora de todos eles e continuar presa. */
function obstaculosDaPassagem(prop: Prop, piso: number): ObstaculoDeObjeto[] {
  return contornosDaPassagem(prop).map((contorno, parte) => ({ prop, contorno, paredes: paredesDoContorno(prop, contorno, piso, parte * 10) }))
}

const SEM_OBSTACULOS: readonly ObstaculoDeObjeto[] = []
const cacheDeObstaculos = new WeakMap<readonly Prop[], Map<string, readonly ObstaculoDeObjeto[]>>()

/**
 * Os obstáculos dos objetos deste piso. Guardado pela lista de objetos: a mesma
 * lista (mesma referência), a mesma grade e o mesmo piso devolvem a MESMA
 * resposta, sem refazer conta nenhuma. Sem objeto que barra, a lista vazia de sempre.
 */
export function obstaculosDeObjeto(props: readonly Prop[], grid: number, piso: number): readonly ObstaculoDeObjeto[] {
  if (props.length === 0) return SEM_OBSTACULOS
  const chave = `${piso}:${grid}`
  let porChave = cacheDeObstaculos.get(props)
  if (porChave === undefined) {
    porChave = new Map()
    cacheDeObstaculos.set(props, porChave)
  }
  const guardado = porChave.get(chave)
  if (guardado !== undefined) return guardado
  const feitos: ObstaculoDeObjeto[] = []
  for (const prop of props) {
    if (pisoDe(prop) !== piso || !objetoBarraPassagem(prop)) continue
    if (abreEFechaLigado(prop)) {
      feitos.push(...obstaculosDaPassagem(prop, piso))
      continue
    }
    const obstaculo = obstaculoDe(prop, grid, piso)
    if (obstaculo !== null) feitos.push(obstaculo)
  }
  const resposta = feitos.length === 0 ? SEM_OBSTACULOS : feitos
  porChave.set(chave, resposta)
  return resposta
}

function distanciaAoLado(p: Point, a: RegionPoint, b: RegionPoint): number {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const comprimento = dx * dx + dy * dy
  const t = comprimento === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / comprimento))
  return Math.hypot(p.x - (a.x + dx * t), p.y - (a.y + dy * t))
}

/** O ponto está DENTRO da forma do obstáculo, ou em cima da borda dela? */
export function pontoNoObstaculo(obstaculo: ObstaculoDeObjeto, p: Point): boolean {
  const { faixa } = obstaculo
  if (faixa !== undefined && distanciaAoEixo(faixa.pontos, p.x, p.y) <= faixa.meia + TOLERANCIA_DA_BORDA) return true
  const anel = obstaculo.contorno
  let dentro = false
  for (let i = 0, j = anel.length - 1; i < anel.length; j = i, i += 1) {
    const a = anel[j]
    const b = anel[i]
    if (a === undefined || b === undefined) continue
    if (distanciaAoLado(p, a, b) <= TOLERANCIA_DA_BORDA) return true
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) dentro = !dentro
  }
  return dentro
}

/** O que as contas de andar leem do mapa: as paredes vêm à parte (são as do piso). `carimbos`: os que barram (Fase 2). */
export type MapaComObjetos = Pick<MapData, 'barranco' | 'grid' | 'props'> & Partial<Pick<MapData, 'carimbos' | 'abismos' | 'abismoPintado'>>

const cacheDeParedes = new WeakMap<Wall[], WeakMap<readonly ObstaculoDeObjeto[], Map<string, Wall[]>>>()

/**
 * `base` mais as paredes dos obstáculos `valem` (os de `obstaculos` que
 * contam nesta conta). As mesmas entradas devolvem o MESMO array; sem nenhum
 * que valha, a própria `base`.
 */
function juntarParedes(base: Wall[], obstaculos: readonly ObstaculoDeObjeto[], valem: readonly ObstaculoDeObjeto[]): Wall[] {
  if (valem.length === 0) return base
  let porObstaculos = cacheDeParedes.get(base)
  if (porObstaculos === undefined) {
    porObstaculos = new WeakMap()
    cacheDeParedes.set(base, porObstaculos)
  }
  let porChave = porObstaculos.get(obstaculos)
  if (porChave === undefined) {
    porChave = new Map()
    porObstaculos.set(obstaculos, porChave)
  }
  const chave = valem.length === obstaculos.length ? '' : valem.map((o) => o.paredes[0]?.id ?? o.prop.id).join('|')
  const guardado = porChave.get(chave)
  if (guardado !== undefined) return guardado
  const todas = [...base, ...valem.flatMap((o) => o.paredes)]
  porChave.set(chave, todas)
  return todas
}

/**
 * As paredes que seguram o ANDAR DO JOGADOR neste piso: as de `paredesParaAndar`
 * (mapa mais barranco) e as dos objetos que barram.
 *
 * `de` é onde a ficha está: o objeto que a contém fica de fora (nunca prender).
 * `escondido` é do HOST: o objeto que o recorte nunca entrega a este jogador
 * (camada que ele não vê, zona oculta, sala secreta) também fica de fora, senão
 * a recusa contaria que ele existe. `carimboEscondido`, a mesma regra para o
 * carimbo que barra (auditoria de 16/11/2026). Na tela do jogador o mapa já é o recorte.
 *
 * As mesmas entradas devolvem o MESMO array (as malhas e os blocos da batalha
 * guardam cache pela referência das paredes). Sem objeto que barre, é a própria
 * lista de `paredesParaAndar`.
 */
export function paredesParaAndarDoJogador(
  walls: Wall[],
  map: MapaComObjetos,
  piso: number,
  de: Point | null,
  escondido?: (prop: Prop) => boolean,
  carimboEscondido?: (carimbo: Carimbo) => boolean,
  abismoEscondido?: (abismo: Abismo) => boolean,
): Wall[] {
  // CARIMBO com "Barra a passagem" (Fase 2): entra junto com o barranco; sem nenhum, a mesma lista.
  const carimbos = carimboEscondido === undefined ? map.carimbos : semCarimbosEscondidos(map.carimbos, piso, carimboEscondido)
  // ABISMO (16/11/2026, `lib/abismo.ts`): a beira segura o jogador como o carimbo que barra; o que
  // o recorte nunca lhe entrega fica de fora (a recusa contaria que ele existe).
  // Os contornados à mão e os pintados por pincel (`abismosDoMapa`); a ilha do pintado é chão de pé.
  // Rentes às mesmas paredes que seguram o passo: o buraco para nelas (`lib/abismoNaParede.ts`).
  const todos = abismosDoMapa({ abismos: map.abismos, abismoPintado: map.abismoPintado, walls })
  const abismos = abismoEscondido === undefined || todos === undefined ? todos : semAbismosEscondidos(todos, abismoEscondido)
  const base = comParedesDosAbismos(comParedesDosCarimbos(paredesParaAndar(walls, map, piso), carimbos, piso, de), abismos, piso, de)
  const obstaculos = obstaculosDeObjeto(map.props, map.grid, piso)
  if (obstaculos.length === 0) return base
  const valem = obstaculos.filter((o) => !(de !== null && pontoNoObstaculo(o, de)) && escondido?.(o.prop) !== true)
  return juntarParedes(base, obstaculos, valem)
}

/** O que uma ficha passa por cima em vez de contornar. */
export interface PassaPorCima {
  readonly objeto: (prop: Prop) => boolean
  readonly carimbo: (carimbo: Carimbo) => boolean
}

/**
 * As paredes que seguram o NPC que anda sozinho (rotina, patrulha) neste piso:
 * as do piso e as dos objetos que barram (decisão 7 do mestre, 12/11/2026: o
 * jogador via o NPC atravessar o moinho). O barranco não entra aqui: quem chama
 * o põe em `walls` (`paredesParaAndar`), com o corpo de quem anda. Sem o filtro
 * de quem não vê o objeto: o NPC é do mestre. O objeto
 * escondido (`hidden`) ou secreto continua sem barrar (`objetoBarraPassagem`):
 * o jogador veria o NPC desviar do nada.
 *
 * O ABISMO do piso também segura (16/11/2026, `lib/abismo.ts`), todo ele: é um
 * buraco, e o NPC não anda por cima dele nem quando o jogador não o vê.
 *
 * `de` é onde o NPC está: o objeto que o contém fica de fora (NUNCA PRENDER: a
 * Vendedora dentro da barraca sai), e o abismo em que ele caiu também (ele sobe
 * para fora). As mesmas entradas devolvem o MESMO array.
 *
 * `porCima`: o objeto e o carimbo por cima dos quais este NPC passa (voa alto,
 * escala), a mesma conta da ficha do jogador (`porCimaDoQueElaPassa`).
 */
export function paredesDoNpc(
  walls: Wall[],
  props: readonly Prop[],
  grid: number,
  piso: number,
  de: Point,
  carimbos?: readonly Carimbo[],
  abismos?: readonly Abismo[],
  porCima?: PassaPorCima,
): Wall[] {
  // O carimbo com "Barra a passagem" (Fase 2) segura o NPC também: a mesma árvore não pode barrar só o jogador.
  // A beira do abismo, idem: a rota que o jogador não pode fazer o NPC também não faz.
  const queBarram = porCima === undefined ? carimbos : semCarimbosEscondidos(carimbos, piso, porCima.carimbo)
  const base = comParedesDosAbismos(comParedesDosCarimbos(walls, queBarram, piso, de), abismos, piso, de)
  const obstaculos = obstaculosDeObjeto(props, grid, piso)
  if (obstaculos.length === 0) return base
  return juntarParedes(base, obstaculos, obstaculos.filter((o) => !pontoNoObstaculo(o, de) && porCima?.objeto(o.prop) !== true))
}

/** As paredes sem as de objeto: a conta de "passaria se não fosse o objeto?" da recusa `objeto`. */
export function semParedesDeObjeto<W extends { readonly id: string }>(paredes: readonly W[]): W[] {
  return paredes.filter((w) => !ehParedeDeObjeto(w.id))
}

const cacheDeMapas = new WeakMap<MapData, WeakMap<Wall[], MapData>>()

/**
 * O mapa com as paredes de andar do jogador (`paredesParaAndarDoJogador`), para
 * quem planeja caminho na tela dele: o clique para andar, o "Andar até aqui" e
 * o preparo da malha, que têm de usar o MESMO mapa. Sem barranco e sem objeto
 * que barre, é o próprio mapa.
 */
export function mapaParaAndarDoJogador(map: MapData, piso: number, de: Point | null): MapData {
  const walls = paredesParaAndarDoJogador(map.walls, map, piso, de)
  if (walls === map.walls) return map
  let porParedes = cacheDeMapas.get(map)
  if (porParedes === undefined) {
    porParedes = new WeakMap()
    cacheDeMapas.set(map, porParedes)
  }
  const guardado = porParedes.get(walls)
  if (guardado !== undefined) return guardado
  const novo = { ...map, walls }
  porParedes.set(walls, novo)
  return novo
}

/**
 * De onde o alcance pelo objeto lê os objetos e as escadas: o RECORTE do
 * jogador (na tela, o mapa que chegou; no host, o `view.map` dele). As paredes
 * só servem ao desafio preso a um objeto; ausentes = nenhuma no caminho.
 */
export type ObjetosDoAlcance = Pick<MapData, 'grid' | 'props' | 'stairs'> & Partial<Pick<MapData, 'walls'>>

/**
 * Distância do ponto à escada como ela se desenha e se toca (`findStairAt`):
 * a faixa de `stepWidth` em volta da linha do meio, ou o círculo da espiral e do bueiro.
 * Zero em cima dela.
 */
function distanciaAEscada(escada: Stair, p: Point): number {
  const circulo = circuloDaEscada(escada)
  if (circulo !== null) return Math.max(0, Math.hypot(p.x - circulo.center.x, p.y - circulo.center.y) - circulo.radius)
  let menor = Number.POSITIVE_INFINITY
  for (const lance of stairCenterline(escada)) {
    menor = Math.min(menor, distanciaAoLado(p, { x: lance.x1, y: lance.y1 }, { x: lance.x2, y: lance.y2 }))
  }
  return Math.max(0, menor - escada.stepWidth / 2)
}

/**
 * ESCADA INTEIRA É O ALCANCE (pedido de 15/11/2026: "não importa o lugar da
 * escada se eu clicar é para dar para subir"): o pino da escada mora na boca,
 * mas o jogador toca o lance inteiro (`findStairPinAt`). A ficha em cima da
 * escada, ou encostada nela com a folga de sempre, alcança o pino. A escada
 * vem do recorte: a que ele não recebe não conta.
 */
function alcancaPelaEscada(escadas: readonly Stair[], ficha: Pick<Token, 'x' | 'y' | 'piso'>, escadaId: string, alcance: number): boolean {
  const escada = escadas.find((s) => s.id === escadaId)
  if (escada === undefined) return false
  const piso = pisoDe(ficha)
  if (pisoDe(escada) !== piso && escada.levaAoPiso !== piso) return false
  return distanciaAEscada(escada, ficha) <= alcance
}

/**
 * O DESAFIO PRESO A UM OBJETO (26/12/2026): o selo mora no centro da peça, e a ilha de três máquinas é mais larga que o
 * alcance. Quem encosta em qualquer lado dela, com a folga de sempre, alcança o selo, barre a peça ou não; do outro lado da
 * parede, não (`regras/maoNaPeca.ts`, a mesma conta do canhão). O objeto vem do recorte: o que ele não recebe não conta.
 */
function alcancaPelaBeira({ grid, props, walls = [] }: ObjetosDoAlcance, ficha: Pick<Token, 'x' | 'y' | 'piso'>, objetoId: string, alcance: number): boolean {
  const prop = props.find((p) => p.id === objetoId)
  return prop !== undefined && pisoDe(prop) === pisoDe(ficha) && maoAlcancaPeca(prop, ficha, { grid, walls }, alcance, prop)
}

/** Distância do ponto à forma do obstáculo: zero dentro dela (ou em cima da borda). */
function distanciaAoObstaculo(obstaculo: ObstaculoDeObjeto, p: Point): number {
  if (pontoNoObstaculo(obstaculo, p)) return 0
  const anel = obstaculo.contorno
  let menor = Number.POSITIVE_INFINITY
  for (let i = 0, j = anel.length - 1; i < anel.length; j = i, i += 1) {
    const a = anel[j]
    const b = anel[i]
    if (a === undefined || b === undefined) continue
    menor = Math.min(menor, distanciaAoLado(p, a, b))
  }
  return menor
}

/**
 * ALCANCE PELO OBJETO (caça de 12/11/2026, J9): quem encosta num objeto que
 * barra alcança o que está DENTRO dele — o item, a passagem ou a escada no
 * meio da torre. Sem isto o alcance ia só até o ponto, e a ficha parada na
 * parede do objeto grande ouvia "Chegue mais perto" para sempre.
 *
 * Se `ponto` cai dentro da forma de um objeto que barra no piso da ficha,
 * mede da ficha até o contorno dessa forma, com o MESMO `alcance` (px) da
 * conta de sempre. `objetos` é o recorte do jogador: objeto que ele não
 * recebe (escondido, secreto, camada, zona oculta, sala secreta) não conta,
 * para o alcance não contar que ele existe. Host e tela passam o mesmo
 * recorte, senão o botão acende e o host recusa.
 */
export function alcancaPeloObjeto(objetos: ObjetosDoAlcance, ficha: Pick<Token, 'x' | 'y' | 'piso'>, ponto: PontoDoAlcance, alcance: number): boolean {
  if (!(alcance >= 0) || ![ficha.x, ficha.y, ponto.x, ponto.y].every(Number.isFinite)) return false
  if (ponto.escadaId !== undefined && alcancaPelaEscada(objetos.stairs, ficha, ponto.escadaId, alcance)) return true
  if (ponto.objetoId !== undefined && alcancaPelaBeira(objetos, ficha, ponto.objetoId, alcance)) return true
  for (const obstaculo of obstaculosDeObjeto(objetos.props, objetos.grid, pisoDe(ficha))) {
    if (pontoNoObstaculo(obstaculo, ponto) && distanciaAoObstaculo(obstaculo, ficha) <= alcance) return true
  }
  return false
}

// O tipo da função presa ao recorte mora em `lib/tipoDoAlcancePeloObjeto.ts` (a guarda da nuvem segue o import de tipo).
export type { AlcancePeloObjeto }

/** `alcancaPeloObjeto` preso ao recorte `objetos` (ver `AlcancePeloObjeto`). */
export function alcancePeloObjeto(objetos: ObjetosDoAlcance): AlcancePeloObjeto {
  return (ficha, ponto, alcance) => alcancaPeloObjeto(objetos, ficha, ponto, alcance)
}

/**
 * O ponto cai dentro de um objeto que barra, sem ser o objeto em que a ficha
 * (`de`) já está? É o que separa o aviso "Objeto no caminho" do "Você não
 * conhece o caminho" no clique que não saiu.
 */
export function objetoBarraOPonto(map: Pick<MapData, 'grid' | 'props'>, piso: number, p: Point, de: Point | null): boolean {
  return obstaculosDeObjeto(map.props, map.grid, piso).some((o) => pontoNoObstaculo(o, p) && !(de !== null && pontoNoObstaculo(o, de)))
}
