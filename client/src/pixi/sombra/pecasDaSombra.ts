/**
 * O QUE TEM PÉ NO CHÃO, tirado do mapa (22/12/2026, item 1): as paredes de pé e os móveis que pousam no chão, cada um com
 * os contornos em px de mundo. Quem chama já filtrou as camadas; aqui saem a porta aberta, o escondido e o sem pé.
 *
 * O contorno do móvel sai da silhueta do desenho dele, que mora no pacote pesado dos móveis e chega depois
 * (`carregarSilhuetas`). Até lá, ou se o tipo não tem, vale a caixa ou a elipse.
 *
 * A peça que cobre a sombra embaixo dela (o comum) não precisa de mais nada. A que não cobre, porque a camada dela é
 * desenhada abaixo da sombra ou porque deixa ver embaixo, traz também o CORPO, que a sombra contorna.
 */
import { contornoDeLado, ehMovelDoChao, ehMovelRedondo, ehMovelVazado, vistaDoMovel } from '../../lib/mobilia'
import { meioTermoLigado, versaoDoEstilo } from '../../lib/estiloDoMapa'
import { espessuraDoMaterial, meiaLarguraDoCorpo, paredeComMaterial } from '../../lib/faixasDaParede'
import { isHidden } from '../../lib/itemTransform'
import { tentarDeNovo } from '../../lib/tentarDeNovo'
import { formaDoChafariz } from '../../lib/mobilia/chafariz'
import { saiComTextura } from '../../lib/mobilia/desenhoDoMovel'
import { pecaQueAbre } from '../../regras/abreEFecha/tabela'
import { alturaDaParede, alturaDoObjeto } from '../../regras/sombra/alturas'
import { parteDaPeca } from '../../regras/sombra/faixaDoPe'
import { forcaDoPe, temPeNoChao } from '../../regras/sombra/peDoMovel'
import type { Prop, RegionPoint, Wall } from '../../types/map'
import { wallWorldWidth } from '../drawWalls'
import { baixarOMotor } from '../moveis/baixarOMotor'
import { espessuraDaPedra } from '../paredesDesenhadas'
import type { LugarDaPeca, LugaresDaCena } from './lugarDaPeca'
import type { CaixaDoPe, Contornos, PeNoChao } from './pinturaDoBloco'
import type { TelhadoNaCena } from './telhadosDaCena'

/** O redondo sem silhueta vira um polígono destes lados. */
const LADOS_DA_ELIPSE = 28
const LADOS_DO_CANTO = 12
/** O desenho de um móvel pode passar um pouco da pegada dele (a tampa, o puxador): folga da caixa, em fração do lado. */
const FOLGA_DA_CAIXA = 0.15
/** O tapete está POR CIMA da parede quando sobra dele este tanto (em casas) além das duas faces; menos que isto é tapete encostado. */
const SOBRA_DO_TAPETE = 0.1
/** De quanto em quanto (em casas) se pergunta isso ao longo da parede. */
const PASSO_DO_EIXO = 0.25

/** A linha do meio da parede e a meia espessura dela, em px de mundo; no canto, só o ponto. */
interface Eixo {
  readonly x1: number
  readonly y1: number
  readonly x2: number
  readonly y2: number
  readonly meia: number
}

/** Uma peça do mapa com pé, com a conta do contorno adiada até alguém pintar o bloco dela. */
export interface PecaComPe {
  readonly caixa: CaixaDoPe
  /** Mora no chão dos objetos (o palco, o tapete): a sombra dela não cai em cima dos outros do chão. */
  readonly doChao: boolean
  /** Desenhada abaixo da faixa da sombra: a sombra dela vai para a altura dela. */
  readonly deBaixo: boolean
  /** Em casas: quanto o sol a estica. */
  readonly altura: number
  /** Deixa ver embaixo dela (a camada meio apagada, o móvel em linhas): nenhuma sombra entra no corpo dela. */
  readonly translucida: boolean
  /** O último `pe()` saiu pela caixa, porque o desenho do móvel ainda não chegou. */
  readonly provisoria: boolean
  pe(): PeNoChao
  /** O corpo que a sombra contorna, um contorno por pedaço. */
  corpo(): readonly Contornos[]
  /** O tapete passa por cima desta parede? Então a sombra dela fica embaixo dele. */
  passaSob(tapete: Contornos, grid: number): boolean
}

type ModuloDaSilhueta = typeof import('./silhuetaDoMovel')
let modulo: ModuloDaSilhueta | null = null
let pedido = false
const ouvintes = new Set<() => void>()

/** Avisa quando chega desenho de móvel que faltava (o pacote deles, a imagem de um). Devolve quem desliga. */
export function assinarSilhuetas(ouvinte: () => void): () => void {
  ouvintes.add(ouvinte)
  return () => {
    ouvintes.delete(ouvinte)
  }
}

function avisar(): void {
  for (const ouvinte of ouvintes) ouvinte()
}

/**
 * Pede o pacote das silhuetas, uma vez só (a falha tenta de novo sozinha); quem espera ouve por `assinarSilhuetas`. Se não
 * vier em nenhuma tentativa, a sombra segue a caixa dos móveis.
 */
export function carregarSilhuetas(): void {
  if (pedido) return
  pedido = true
  tentarDeNovo(async () => {
    await baixarOMotor()
    return import('./silhuetaDoMovel')
  }).then(
    (m) => {
      modulo = m
      m.assinarImagens(avisar)
      avisar()
    },
    (erro: unknown) => {
      console.warn('[sombra] as silhuetas dos móveis não carregaram; a sombra segue a caixa deles', erro)
    },
  )
}

export function caixaDe(contornos: Contornos): CaixaDoPe {
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  for (const anel of contornos) {
    for (const p of anel) {
      if (p.x < x0) x0 = p.x
      if (p.y < y0) y0 = p.y
      if (p.x > x1) x1 = p.x
      if (p.y > y1) y1 = p.y
    }
  }
  return { x0, y0, x1, y1 }
}

function redondo(cx: number, cy: number, rx: number, ry: number, giro: number, lados: number): RegionPoint[] {
  const cos = Math.cos(giro)
  const sen = Math.sin(giro)
  return Array.from({ length: lados }, (_, i) => {
    const a = (i / lados) * Math.PI * 2
    const x = Math.cos(a) * rx
    const y = Math.sin(a) * ry
    return { x: cx + x * cos - y * sen, y: cy + x * sen + y * cos }
  })
}

/** O ponto do desenho (do meio do objeto) no mundo, girado com ele. */
function noLugar(prop: Prop, pontos: readonly RegionPoint[]): RegionPoint[] {
  const giro = ((prop.rotation ?? 0) * Math.PI) / 180
  const cos = Math.cos(giro)
  const sen = Math.sin(giro)
  return pontos.map(({ x, y }) => ({ x: prop.x + x * cos - y * sen, y: prop.y + x * sen + y * cos }))
}

/** A caixa ou a elipse do objeto, girada; `sobra` cresce os lados. */
function contornoSimples(prop: Prop, sobra: number): RegionPoint[] {
  const w = (prop.width * (1 + sobra)) / 2
  const h = (prop.height * (1 + sobra)) / 2
  const ehRedondo = ehMovelRedondo(prop.mobilia, vistaDoMovel(prop)) || (prop.mobilia === 'chafariz' && formaDoChafariz(prop.mobiliaForma) === 'redondo')
  if (sobra === 0 && ehRedondo) return redondo(prop.x, prop.y, w, h, ((prop.rotation ?? 0) * Math.PI) / 180, LADOS_DA_ELIPSE)
  return noLugar(prop, [{ x: -w, y: -h }, { x: w, y: -h }, { x: w, y: h }, { x: -w, y: h }])
}

/**
 * O móvel que sai em linhas (o mapa Simples, ou o mestre que pediu): uma mancha translúcida, com o contorno do desenho
 * dela (`drawPropSilhouettes.ts`). A cerca é só traço: não tem corpo a contornar.
 */
function saiEmLinhas(prop: Prop): boolean {
  return !saiComTextura(prop, meioTermoLigado()) && !ehMovelVazado(prop.mobilia)
}

function contornoEmLinhas(prop: Prop): RegionPoint[] {
  const deLado = vistaDoMovel(prop) === 'lado' ? contornoDeLado(prop.mobilia, prop.width, prop.height) : null
  return deLado === null ? contornoSimples(prop, 0) : noLugar(prop, deLado)
}

/**
 * O contorno do objeto em px de mundo: a silhueta do desenho dele ou, enquanto ela não chega (`provisoria`) ou se o tipo
 * não tem, a caixa ou a elipse. É o do pé da sombra e o do aviso de uso (`pixi/avisoDeUso/`).
 */
export function contornosDoObjeto(prop: Prop): { contornos: Contornos; provisoria: boolean } {
  const silhueta = saiEmLinhas(prop) ? [contornoEmLinhas(prop)] : modulo === null ? 'esperando' : modulo.silhuetaDoMovel(prop)
  if (silhueta === null || silhueta === 'esperando') return { contornos: [contornoSimples(prop, 0)], provisoria: silhueta === 'esperando' }
  return { contornos: silhueta, provisoria: false }
}

function objetoComPe(prop: Prop, grid: number, lugar: LugarDaPeca): PecaComPe {
  const altura = alturaDoObjeto(prop)
  const parte = parteDaPeca(altura, Math.min(prop.width, prop.height) / grid)
  const forca = lugar.alfa * forcaDoPe(prop)
  const emLinhas = saiEmLinhas(prop)
  let pronto: PeNoChao | null = null
  let provisoria = false
  function pe(): PeNoChao {
    if (pronto !== null) return pronto
    const { contornos, provisoria: esperando } = contornosDoObjeto(prop)
    provisoria = esperando
    const novo: PeNoChao = { contornos, parte, forca, altura, caixa: caixaDe(contornos) }
    if (!provisoria) pronto = novo
    return novo
  }
  // A porta aberta da jaula sai da pegada: com a folga de todos, a sombra dela acabava num corte reto.
  const portaPassa = pecaQueAbre(prop.mobilia)?.portaPassa ?? 0
  return {
    caixa: caixaDe([contornoSimples(prop, FOLGA_DA_CAIXA + 2 * portaPassa)]),
    doChao: ehMovelDoChao(prop.mobilia),
    deBaixo: lugar.deBaixo,
    altura,
    translucida: lugar.alfa < 1 || emLinhas,
    get provisoria() {
      return provisoria
    },
    pe,
    corpo: () => [pe().contornos],
    passaSob: () => false,
  }
}

/** Com a textura (a porta com material também a tem), e não na linha? */
function comTextura(w: Wall): boolean {
  return paredeComMaterial(w) || (w.material !== undefined && w.door !== null)
}

/** A espessura que a parede tem na tela, em px de mundo: a da textura, a da pedra do Desenhado ou a da linha. */
function espessuraDaParede(w: Wall, grid: number): number {
  return comTextura(w) ? espessuraDoMaterial(w, grid) : (espessuraDaPedra(w, grid) ?? wallWorldWidth(w.thickness))
}

/** Do eixo à beira de fora do que a parede desenha: a textura tem ainda o contorno escuro. */
function meiaDoCorpo(w: Wall, grid: number): number {
  return comTextura(w) ? meiaLarguraDoCorpo(w, grid) : espessuraDaParede(w, grid) / 2
}

/** O retângulo do eixo com a largura dele, `alem` px mais comprido em cada ponta. */
function retanguloDoEixo({ x1, y1, x2, y2, meia }: Eixo, alem: number): RegionPoint[] {
  const comprimento = Math.hypot(x2 - x1, y2 - y1) || 1
  const ux = (x2 - x1) / comprimento
  const uy = (y2 - y1) / comprimento
  const ponta = (x: number, y: number, frente: number, lado: number): RegionPoint => ({ x: x + ux * frente - uy * lado, y: y + uy * frente + ux * lado })
  return [ponta(x1, y1, -alem, meia), ponta(x2, y2, alem, meia), ponta(x2, y2, alem, -meia), ponta(x1, y1, -alem, -meia)]
}

function dentroDe(contornos: Contornos, x: number, y: number): boolean {
  let dentro = false
  for (const anel of contornos) {
    let a = anel[anel.length - 1]
    for (const b of anel) {
      if (a.y <= y !== b.y <= y && x < a.x + ((y - a.y) / (b.y - a.y)) * (b.x - a.x)) dentro = !dentro
      a = b
    }
  }
  return dentro
}

/** Há um ponto do eixo com tapete dos dois lados da parede? */
function tapetePorCima({ x1, y1, x2, y2, meia }: Eixo, tapete: Contornos, grid: number): boolean {
  const comprimento = Math.hypot(x2 - x1, y2 - y1)
  const fora = meia + SOBRA_DO_TAPETE * grid
  // O canto é só um ponto: basta uma das duas direções.
  const direcoes = comprimento > 0 ? [{ x: -(y2 - y1) / comprimento, y: (x2 - x1) / comprimento }] : [{ x: 1, y: 0 }, { x: 0, y: 1 }]
  const passos = Math.max(1, Math.ceil(comprimento / (PASSO_DO_EIXO * grid)))
  for (let i = 0; i <= passos; i += 1) {
    const x = x1 + ((x2 - x1) * i) / passos
    const y = y1 + ((y2 - y1) * i) / passos
    if (direcoes.some((d) => dentroDe(tapete, x + d.x * fora, y + d.y * fora) && dentroDe(tapete, x - d.x * fora, y - d.y * fora))) return true
  }
  return false
}

/** A parede ou o canto: tudo sai na hora, sem esperar desenho nenhum. */
function pecaDeParede(eixo: Eixo, contorno: RegionPoint[], corpos: readonly Contornos[], altura: number, lugar: LugarDaPeca): PecaComPe {
  const pe: PeNoChao = { contornos: [contorno], parte: parteDaPeca(altura, Infinity), forca: lugar.alfa, altura, caixa: caixaDe([contorno]) }
  return {
    caixa: caixaDe([contorno, ...corpos.flat()]),
    doChao: false,
    deBaixo: lugar.deBaixo,
    altura,
    translucida: lugar.alfa < 1,
    provisoria: false,
    pe: () => pe,
    corpo: () => corpos,
    passaSob: (tapete, grid) => lugar.sobOsTapetes && tapetePorCima(eixo, tapete, grid),
  }
}

function paredeComPe(w: Wall, grid: number, lugar: LugarDaPeca): PecaComPe {
  const eixo: Eixo = { x1: w.x1, y1: w.y1, x2: w.x2, y2: w.y2, meia: espessuraDaParede(w, grid) / 2 }
  return pecaDeParede(eixo, retanguloDoEixo(eixo, 0), [[retanguloDoEixo({ ...eixo, meia: meiaDoCorpo(w, grid) }, 0)]], alturaDaParede(w), lugar)
}

/** A casa com telhado: só a sombra do sol a olha (`PecasDaCena.telhados`), e quem corta o de dentro é a pintura. */
function casaComTelhado({ pontos, altura, alfa }: TelhadoNaCena): PecaComPe {
  const contorno = [...pontos]
  const pe: PeNoChao = { contornos: [contorno], parte: 1, forca: alfa, altura, caixa: caixaDe([contorno]) }
  return { caixa: pe.caixa, doChao: false, deBaixo: false, altura, translucida: false, provisoria: false, pe: () => pe, corpo: () => [], passaSob: () => false }
}

/** Está em cena e barra o chão: a porta aberta o deixa livre, e o escondido no editor não aparece. */
function paredeDePe(w: Wall): boolean {
  return !isHidden(w) && w.door?.open !== true
}

/** Uma parede que chega num canto. */
interface Chegada {
  readonly w: Wall
  readonly lugar: LugarDaPeca
  readonly meia: number
  readonly corpo: number
}

/**
 * O lugar do canto: o da parede mais alta na pilha (é ela que o desenha por último), e o corpo dele é o de todas. Com
 * uma parede rasteira no encontro, a faixa do canto é a dela: a da mais alta já vem das paredes.
 */
function cantoDe(x: number, y: number, chegadas: readonly Chegada[]): PecaComPe {
  const meia = Math.min(...chegadas.map((c) => c.meia))
  const corpos = chegadas.map(({ w, corpo }) => {
    const comprimento = Math.hypot(w.x2 - w.x1, w.y2 - w.y1) || 1
    // Um quadradinho com o rumo da parede: dois deles fecham a quina, que o retângulo de cada parede deixa aberta.
    const ux = ((w.x2 - w.x1) / comprimento) * corpo
    const uy = ((w.y2 - w.y1) / comprimento) * corpo
    return [retanguloDoEixo({ x1: x - ux, y1: y - uy, x2: x + ux, y2: y + uy, meia: corpo }, 0)]
  })
  const { lugar } = chegadas.reduce((a, b) => (a.lugar.deBaixo && !b.lugar.deBaixo ? b : a))
  const altura = Math.min(...chegadas.map((c) => alturaDaParede(c.w)))
  return pecaDeParede({ x1: x, y1: y, x2: x, y2: y, meia }, redondo(x, y, meia, meia, 0, LADOS_DO_CANTO), corpos, altura, lugar)
}

const marcaDoLugar = ({ alfa, deBaixo, sobOsTapetes }: LugarDaPeca): string => `${alfa}|${deBaixo}|${sobOsTapetes}`

/** O canto de duas paredes: sem ele, a quina de fora ficaria sem pé. */
function cantos(paredes: readonly Wall[], grid: number, lugares: LugaresDaCena, guardados: Map<string, PecaComPe>): PecaComPe[] {
  const pontas = new Map<string, { x: number; y: number; chegadas: Chegada[] }>()
  for (const w of paredes) {
    const chegada: Chegada = { w, lugar: lugares.daParede(w), meia: espessuraDaParede(w, grid) / 2, corpo: meiaDoCorpo(w, grid) }
    for (const [x, y] of [[w.x1, w.y1], [w.x2, w.y2]]) {
      const chave = `${Math.round(x)}|${Math.round(y)}`
      const no = pontas.get(chave)
      if (no === undefined) pontas.set(chave, { x, y, chegadas: [chegada] })
      else no.chegadas.push(chegada)
    }
  }
  const saida: PecaComPe[] = []
  for (const [chave, { x, y, chegadas }] of pontas) {
    if (chegadas.length < 2) continue
    const inteira = `${chave}|${chegadas.map(({ w, lugar, meia, corpo }) => `${Math.atan2(w.y2 - w.y1, w.x2 - w.x1).toFixed(3)}:${meia}:${corpo}:${alturaDaParede(w)}:${marcaDoLugar(lugar)}`).join(',')}`
    const canto = guardados.get(inteira) ?? cantoDe(x, y, chegadas)
    guardados.set(inteira, canto)
    saida.push(canto)
  }
  return saida
}

export interface PecasDaCena {
  /** As que têm pé, na ordem em que entraram. */
  readonly comPe: ReadonlySet<PecaComPe>
  /** O que mora no chão e recebe a sombra dos outros por cima (o tapete, o palco). */
  readonly tapetes: ReadonlySet<PecaComPe>
  /** As que não cobrem a sombra: o corpo delas fica de fora da pintura. Quase sempre vazia. */
  readonly corpos: ReadonlySet<PecaComPe>
  /** As casas com telhado: o sol faz delas um bloco só, visto da rua. Não têm faixa do pé. */
  readonly telhados: ReadonlySet<PecaComPe>
}

/**
 * As peças guardadas pela referência do item do mapa e, na falta dela, pelo conteúdo: a lista que chega pela rede vem
 * inteira nova a cada passo que revela um pedaço, com os mesmos móveis e paredes de antes. Trocou de lugar na pilha, é
 * outra peça.
 */
function criarGuarda<T extends object>(): { de(item: T, lugar: LugarDaPeca, criar: (item: T) => PecaComPe): PecaComPe; virar(): void } {
  const porReferencia = new WeakMap<T, { peca: PecaComPe; texto: string; marca: string }>()
  let porConteudo = new Map<string, PecaComPe>()
  let agora = new Map<string, PecaComPe>()
  return {
    de(item, lugar, criar) {
      const marca = marcaDoLugar(lugar)
      const pronta = porReferencia.get(item)
      if (pronta !== undefined && pronta.marca === marca) {
        agora.set(pronta.texto, pronta.peca)
        return pronta.peca
      }
      const texto = `${marca}|${JSON.stringify(item)}`
      const peca = porConteudo.get(texto) ?? criar(item)
      porReferencia.set(item, { peca, texto, marca })
      agora.set(texto, peca)
      return peca
    },
    /** Fim da leitura: só o que apareceu nela continua guardado pelo conteúdo. */
    virar() {
      porConteudo = agora
      agora = new Map()
    },
  }
}

/** Muda quando o MESMO mapa passa a ser desenhado de outro jeito (o estilo dele, a pedra do Desenhado que chegou). */
export function tracoDaCena(grid: number): string {
  return `${versaoDoEstilo()}|${espessuraDaPedra({ thickness: 'medium' }, grid) ?? 'linha'}`
}

/** Quem monta as peças de uma cena: o que não mudou volta com a MESMA peça, e só o resto suja bloco. */
export function criarLeitorDasPecas(): (paredes: readonly Wall[], objetos: readonly Prop[], telhados: readonly TelhadoNaCena[], grid: number, lugares: LugaresDaCena) => PecasDaCena {
  let doGrid = 0
  let dasParedes = criarGuarda<Wall>()
  let dosObjetos = criarGuarda<Prop>()
  let dosCantos = new Map<string, PecaComPe>()
  let dasCasas = new Map<string, PecaComPe>()
  return (paredes, objetos, telhados, grid, lugares) => {
    if (grid !== doGrid) {
      doGrid = grid
      dasParedes = criarGuarda()
      dosObjetos = criarGuarda()
      dosCantos = new Map()
    }
    const comPe = new Set<PecaComPe>()
    const tapetes = new Set<PecaComPe>()
    const corpos = new Set<PecaComPe>()
    const entrar = (peca: PecaComPe, pe: boolean): void => {
      if (pe) comPe.add(peca)
      if (peca.deBaixo || peca.translucida) corpos.add(peca)
    }
    const dePe = paredes.filter(paredeDePe)
    for (const w of dePe) {
      const lugar = lugares.daParede(w)
      // A parede sem sombra (altura 0) não escurece o chão, mas a sombra das outras também não a pinta.
      entrar(dasParedes.de(w, lugar, () => paredeComPe(w, grid, lugar)), alturaDaParede(w) > 0)
    }
    for (const canto of cantos(dePe.filter((w) => alturaDaParede(w) > 0), grid, lugares, dosCantos)) entrar(canto, true)
    for (const prop of objetos) {
      const doChao = ehMovelDoChao(prop.mobilia)
      const pe = temPeNoChao(prop)
      if ((!doChao && !pe) || isHidden(prop)) continue
      const lugar = lugares.doObjeto(prop)
      const peca = dosObjetos.de(prop, lugar, () => objetoComPe(prop, grid, lugar))
      if (pe) entrar(peca, true)
      // O tapete desenhado abaixo da sombra já recebe a dele por cima (`noTapete`): a do chão o escureceria de novo.
      else if (peca.deBaixo) corpos.add(peca)
      // O tapete em linhas deixa ver a sombra do chão: outra por cima dele somaria.
      if (doChao && !saiEmLinhas(prop)) tapetes.add(peca)
    }
    dasParedes.virar()
    dosObjetos.virar()
    dasCasas = new Map(telhados.map((casa) => {
      const chave = JSON.stringify(casa)
      return [chave, dasCasas.get(chave) ?? casaComTelhado(casa)]
    }))
    return { comPe, tapetes, corpos, telhados: new Set(dasCasas.values()) }
  }
}
