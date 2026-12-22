/**
 * O QUE TEM PÉ NO CHÃO, tirado do mapa (22/12/2026, item 1): as paredes de pé e os móveis que pousam no chão, cada um com
 * os contornos em px de mundo. Quem chama já filtrou as camadas; aqui saem a porta aberta, o escondido e o sem pé.
 *
 * O contorno do móvel sai da silhueta do desenho dele, que mora no pacote pesado dos móveis e chega depois
 * (`carregarSilhuetas`). Até lá, ou se o tipo não tem, vale a caixa ou a elipse.
 */
import { ehMovelDoChao, ehMovelRedondo, vistaDoMovel } from '../../lib/mobilia'
import { espessuraDoMaterial, paredeComMaterial } from '../../lib/faixasDaParede'
import { isHidden } from '../../lib/itemTransform'
import { alturaDaParede, alturaDoObjeto } from '../../regras/sombra/alturas'
import { parteDaPeca } from '../../regras/sombra/faixaDoPe'
import { temPeNoChao } from '../../regras/sombra/peDoMovel'
import type { Prop, RegionPoint, Wall } from '../../types/map'
import { wallWorldWidth } from '../drawWalls'
import type { CaixaDoPe, Contornos, PeNoChao } from './pinturaDoBloco'

/** O redondo sem silhueta vira um polígono destes lados. */
const LADOS_DA_ELIPSE = 28
const LADOS_DO_CANTO = 12
/** O desenho de um móvel pode passar um pouco da pegada dele (a tampa, o puxador): folga da caixa, em fração do lado. */
const FOLGA_DA_CAIXA = 0.15

/** Uma peça do mapa com pé, com a conta do contorno adiada até alguém pintar o bloco dela. */
export interface PecaComPe {
  readonly caixa: CaixaDoPe
  /** Mora no chão dos objetos (o palco, o tapete): a sombra dela não cai em cima dos outros do chão. */
  readonly doChao: boolean
  /** O último `pe()` saiu pela caixa, porque o desenho do móvel ainda não chegou. */
  readonly provisoria: boolean
  pe(): PeNoChao
}

type ModuloDaSilhueta = typeof import('./silhuetaDoMovel')
/** Quantas vezes o pacote tenta chegar na sessão; depois disso a sombra segue a caixa dos móveis. */
const TENTATIVAS = 3
let modulo: ModuloDaSilhueta | null = null
let carregando = false
let falhas = 0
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

/** Pede o pacote das silhuetas, uma vez só; quem espera ouve por `assinarSilhuetas`. */
export function carregarSilhuetas(): void {
  if (modulo !== null || carregando || falhas >= TENTATIVAS) return
  carregando = true
  import('./silhuetaDoMovel').then(
    (m) => {
      modulo = m
      m.assinarImagens(avisar)
      avisar()
    },
    (erro: unknown) => {
      carregando = false
      falhas += 1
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

/** A caixa ou a elipse do objeto, girada; `sobra` cresce os lados. */
function contornoSimples(prop: Prop, sobra: number): RegionPoint[] {
  const giro = ((prop.rotation ?? 0) * Math.PI) / 180
  const w = (prop.width * (1 + sobra)) / 2
  const h = (prop.height * (1 + sobra)) / 2
  if (sobra === 0 && ehMovelRedondo(prop.mobilia, vistaDoMovel(prop))) return redondo(prop.x, prop.y, w, h, giro, LADOS_DA_ELIPSE)
  const cos = Math.cos(giro)
  const sen = Math.sin(giro)
  return [[-w, -h], [w, -h], [w, h], [-w, h]].map(([x, y]) => ({ x: prop.x + x * cos - y * sen, y: prop.y + x * sen + y * cos }))
}

function objetoComPe(prop: Prop, grid: number): PecaComPe {
  const parte = parteDaPeca(alturaDoObjeto(prop), Math.min(prop.width, prop.height) / grid)
  let pronto: PeNoChao | null = null
  let provisoria = false
  return {
    caixa: caixaDe([contornoSimples(prop, FOLGA_DA_CAIXA)]),
    doChao: ehMovelDoChao(prop.mobilia),
    get provisoria() {
      return provisoria
    },
    pe() {
      if (pronto !== null) return pronto
      const silhueta = modulo === null ? 'esperando' : modulo.silhuetaDoMovel(prop)
      provisoria = silhueta === 'esperando'
      const contornos = silhueta === null || silhueta === 'esperando' ? [contornoSimples(prop, 0)] : silhueta
      const pe: PeNoChao = { contornos, parte, caixa: caixaDe(contornos) }
      if (!provisoria) pronto = pe
      return pe
    },
  }
}

/** A espessura que a parede tem na tela, em px de mundo: a da textura ou a da linha. */
function espessuraDaParede(w: Wall, grid: number): number {
  return paredeComMaterial(w) || (w.material !== undefined && w.door !== null) ? espessuraDoMaterial(w, grid) : wallWorldWidth(w.thickness)
}

function pecaPronta(contorno: RegionPoint[], parte: number): PecaComPe {
  const pe: PeNoChao = { contornos: [contorno], parte, caixa: caixaDe([contorno]) }
  return { caixa: pe.caixa, doChao: false, provisoria: false, pe: () => pe }
}

function paredeComPe(w: Wall, meia: number): PecaComPe {
  const comprimento = Math.hypot(w.x2 - w.x1, w.y2 - w.y1) || 1
  const nx = (-(w.y2 - w.y1) / comprimento) * meia
  const ny = ((w.x2 - w.x1) / comprimento) * meia
  const contorno = [
    { x: w.x1 + nx, y: w.y1 + ny },
    { x: w.x2 + nx, y: w.y2 + ny },
    { x: w.x2 - nx, y: w.y2 - ny },
    { x: w.x1 - nx, y: w.y1 - ny },
  ]
  return pecaPronta(contorno, parteDaPeca(alturaDaParede(w), Infinity))
}

/** Barra a sombra: a porta aberta deixa o chão livre, e o escondido no editor não está em cena. */
function paredeDePe(w: Wall): boolean {
  return !isHidden(w) && w.door?.open !== true && w.alturaDaSombra !== 0
}

/** O canto de duas paredes: sem ele, a quina de fora ficaria sem pé. */
function cantos(paredes: readonly Wall[], grid: number, guardados: Map<string, PecaComPe>): PecaComPe[] {
  const pontas = new Map<string, { x: number; y: number; vezes: number; meia: number }>()
  const chegou = (x: number, y: number, meia: number): void => {
    const chave = `${Math.round(x)}|${Math.round(y)}`
    const no = pontas.get(chave)
    if (no === undefined) pontas.set(chave, { x, y, vezes: 1, meia })
    else {
      no.vezes += 1
      no.meia = Math.min(no.meia, meia)
    }
  }
  for (const w of paredes) {
    const meia = espessuraDaParede(w, grid) / 2
    chegou(w.x1, w.y1, meia)
    chegou(w.x2, w.y2, meia)
  }
  const saida: PecaComPe[] = []
  for (const [chave, no] of pontas) {
    if (no.vezes < 2) continue
    const inteira = `${chave}|${no.meia}`
    const canto = guardados.get(inteira) ?? pecaPronta(redondo(no.x, no.y, no.meia, no.meia, 0, LADOS_DO_CANTO), 1)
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
}

/**
 * As peças guardadas pela referência do item do mapa e, na falta dela, pelo conteúdo: a lista que chega pela rede vem
 * inteira nova a cada passo que revela um pedaço, com os mesmos móveis e paredes de antes.
 */
function criarGuarda<T extends object>(): { de(item: T, criar: (item: T) => PecaComPe): PecaComPe; virar(): void } {
  const porReferencia = new WeakMap<T, { peca: PecaComPe; texto: string }>()
  let porConteudo = new Map<string, PecaComPe>()
  let agora = new Map<string, PecaComPe>()
  return {
    de(item, criar) {
      const pronta = porReferencia.get(item)
      if (pronta !== undefined) {
        agora.set(pronta.texto, pronta.peca)
        return pronta.peca
      }
      const texto = JSON.stringify(item)
      const peca = porConteudo.get(texto) ?? criar(item)
      porReferencia.set(item, { peca, texto })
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

/** Quem monta as peças de uma cena: o que não mudou volta com a MESMA peça, e só o resto suja bloco. */
export function criarLeitorDasPecas(): (paredes: readonly Wall[], objetos: readonly Prop[], grid: number) => PecasDaCena {
  let doGrid = 0
  let dasParedes = criarGuarda<Wall>()
  let dosObjetos = criarGuarda<Prop>()
  let dosCantos = new Map<string, PecaComPe>()
  return (paredes, objetos, grid) => {
    if (grid !== doGrid) {
      doGrid = grid
      dasParedes = criarGuarda()
      dosObjetos = criarGuarda()
      dosCantos = new Map()
    }
    const comPe = new Set<PecaComPe>()
    const tapetes = new Set<PecaComPe>()
    const dePe = paredes.filter(paredeDePe)
    for (const w of dePe) comPe.add(dasParedes.de(w, () => paredeComPe(w, espessuraDaParede(w, grid) / 2)))
    for (const canto of cantos(dePe, grid, dosCantos)) comPe.add(canto)
    for (const prop of objetos) {
      const doChao = ehMovelDoChao(prop.mobilia)
      const pe = temPeNoChao(prop)
      if ((!doChao && !pe) || isHidden(prop)) continue
      const peca = dosObjetos.de(prop, () => objetoComPe(prop, grid))
      if (pe) comPe.add(peca)
      if (doChao) tapetes.add(peca)
    }
    dasParedes.virar()
    dosObjetos.virar()
    return { comPe, tapetes }
  }
}
