/**
 * RASTROS NO DESENHO (mecânica 1): as marcas no chão, um desenho só para o mestre e a jogadora.
 *
 * Cada marca vira peças, e o `data-rastros-pecas` conta as que a camada mostra:
 * - pegada e molhada: 2 pés (2 peças), um de cada lado da linha do passo;
 * - sangue: os 2 pés e uma gota ao lado (3 peças);
 * - arrasto: um risco duplo (2 peças).
 * O pé tem rumo: a ponta é mais larga que o calcanhar, girado pelo `ang` da marca. A molhada leva a cor do líquido.
 *
 * O PESO (600 marcas, até 1.800 peças): cada forma é um `GraphicsContext` só, montado uma vez e dividido por todas
 * as peças; a peça muda só posição, giro, escala, cor e opacidade, sem refazer geometria, e o Pixi junta tudo num
 * lote. A opacidade sai de `alfaDaMarca` em degraus (`DEGRAUS_DO_DESBOTAR`): o relógio de 1 s só mexe na peça cuja
 * marca mudou de degrau, e para quando tudo some. Nada roda por quadro.
 *
 * Quem chama: `pixi/canvas/desenho/rastrosNoMapa.ts` (mestre, faixa `rastrosDoMapa`) e `player/vista/rastrosNaCena.ts`
 * (jogadora, faixa `rastrosDoMapa`, sob a névoa).
 */
import { Container, Graphics, GraphicsContext } from 'pixi.js'
import { alfaDaMarca } from '../regras/rastros'
import { LIQUIDOS_DA_POCA } from '../regras/pocas'
import type { MarcaParaDesenho } from '../regras/rastrosNoFio'

/** O desbotar anda de segundo em segundo: com 20 min de duração, cada degrau é invisível. */
export const REDESENHO_DOS_RASTROS_MS = 1000
/** Quantos degraus a opacidade tem do inteiro ao zero: só a troca de degrau mexe na peça. */
export const DEGRAUS_DO_DESBOTAR = 40

const COR_DA_PEGADA = 0x3a2c22
const COR_DO_SANGUE = 0x7a1e20
const COR_DO_ARRASTO = 0x46372b
const BRANCO = 0xffffff
/** A marca nova não é tinta: deixa ver o chão. */
const OPACIDADE_DA_MARCA = 0.62
const PONTOS_DO_PE = 14
const PONTOS_DA_GOTA = 8

// As medidas em fração da casa (a forma nasce com a casa = 1 e a peça escala pela grade).
const PE_MEIA_LARGURA = 0.08
const PE_MEIO_COMPRIMENTO = 0.14
/** Quanto a ponta alarga e o calcanhar estreita (0 = elipse). */
const PE_PONTA_LARGA = 0.35
const PE_AFASTADO = 0.1
const PE_ADIANTE = 0.07
const GOTA = 0.04
const GOTA_AFASTADA = 2.2
const ARRASTO_MEIO = 0.42
const ARRASTO_AFASTADO = 0.13
const ARRASTO_LARGURA = 0.08

/** O pé virado para +x (o rumo do passo): ovo com a ponta larga na frente e o calcanhar estreito atrás. */
function formaDoPe(): GraphicsContext {
  const pontos: number[] = []
  for (let i = 0; i < PONTOS_DO_PE; i++) {
    const t = (i / PONTOS_DO_PE) * Math.PI * 2
    pontos.push(Math.cos(t) * PE_MEIO_COMPRIMENTO, Math.sin(t) * PE_MEIA_LARGURA * (1 + PE_PONTA_LARGA * Math.cos(t)))
  }
  return new GraphicsContext().poly(pontos).fill(BRANCO)
}

function formaDaGota(): GraphicsContext {
  const pontos: number[] = []
  for (let i = 0; i < PONTOS_DA_GOTA; i++) {
    const t = (i / PONTOS_DA_GOTA) * Math.PI * 2
    pontos.push(Math.cos(t) * GOTA, Math.sin(t) * GOTA)
  }
  return new GraphicsContext().poly(pontos).fill(BRANCO)
}

/** Um traço do risco, ao longo de +x. */
function formaDoRisco(): GraphicsContext {
  const meia = ARRASTO_LARGURA / 2
  return new GraphicsContext().poly([-ARRASTO_MEIO, -meia, ARRASTO_MEIO, -meia, ARRASTO_MEIO, meia, -ARRASTO_MEIO, meia]).fill(BRANCO)
}

// Uma vez por página, divididas por todas as peças: o pintor (`destroy` da peça) não as apaga.
const PE = formaDoPe()
const GOTA_DE_SANGUE = formaDaGota()
const RISCO = formaDoRisco()

export interface ContextoDosRastrosDoMapa {
  pai: Container
  /** O relógio da página (o teste passa o dele). */
  agora?: () => number
  /** As marcas e as peças que a camada mostra agora, para o `data-rastros` e o `data-rastros-pecas` do canvas. */
  aoDesenhar?: (quantas: number, pecas: number) => void
}

export interface RastrosDesenhados {
  mostrar(marcas: readonly MarcaParaDesenho[], duracaoMin: number, grid: number): void
  destruir(): void
}

function corDaMarca(marca: MarcaParaDesenho): number {
  if (marca.tipo === 'sangue') return COR_DO_SANGUE
  if (marca.tipo === 'arrasto') return COR_DO_ARRASTO
  if (marca.tipo === 'molhada' && marca.liquido !== undefined) return Number.parseInt(LIQUIDOS_DA_POCA[marca.liquido].cor.slice(1), 16)
  return COR_DA_PEGADA
}

/** A opacidade da marca no degrau dela (0 = sumiu). */
function degrauDaMarca(marca: MarcaParaDesenho, instante: number, duracaoMin: number): number {
  return Math.ceil(alfaDaMarca(instante - marca.nasceu, duracaoMin) * DEGRAUS_DO_DESBOTAR)
}

/** As peças de cada forma, reaproveitadas de um desenho para o outro (a sobra fica escondida). */
class PoolDePecas {
  private readonly pecas: Graphics[] = []
  private usadas = 0

  constructor(
    private readonly camada: Container,
    private readonly forma: GraphicsContext,
  ) {}

  comecar(): void {
    this.usadas = 0
  }

  proxima(x: number, y: number, ang: number, escala: number, cor: number): Graphics {
    let peca = this.pecas[this.usadas]
    if (peca === undefined) {
      peca = new Graphics(this.forma)
      peca.eventMode = 'none'
      this.camada.addChild(peca)
      this.pecas.push(peca)
    }
    this.usadas++
    peca.position.set(x, y)
    peca.rotation = ang
    peca.scale.set(escala)
    peca.tint = cor
    return peca
  }

  /** As que sobraram deste desenho somem. */
  terminar(): void {
    for (let i = this.usadas; i < this.pecas.length; i++) {
      const peca = this.pecas[i]
      if (peca !== undefined) peca.visible = false
    }
  }
}

interface Pools {
  pes: PoolDePecas
  gotas: PoolDePecas
  riscos: PoolDePecas
}

/** As peças de uma marca, na posição dela (a opacidade vem depois, pelo degrau). */
function pecasDaMarca(pools: Pools, marca: MarcaParaDesenho, casa: number): Graphics[] {
  const cor = corDaMarca(marca)
  const fx = Math.cos(marca.ang)
  const fy = Math.sin(marca.ang)
  // A perpendicular ao passo: um pé (ou um traço do risco) de cada lado.
  const px = -fy
  const py = fx
  if (marca.tipo === 'arrasto') {
    const longe = ARRASTO_AFASTADO * casa
    return [-1, 1].map((lado) => pools.riscos.proxima(marca.x + px * longe * lado, marca.y + py * longe * lado, marca.ang, casa, cor))
  }
  const afastado = PE_AFASTADO * casa
  const adiante = PE_ADIANTE * casa
  const pecas = [
    pools.pes.proxima(marca.x - px * afastado - fx * adiante, marca.y - py * afastado - fy * adiante, marca.ang, casa, cor),
    pools.pes.proxima(marca.x + px * afastado + fx * adiante, marca.y + py * afastado + fy * adiante, marca.ang, casa, cor),
  ]
  if (marca.tipo === 'sangue') pecas.push(pools.gotas.proxima(marca.x + px * afastado * GOTA_AFASTADA, marca.y + py * afastado * GOTA_AFASTADA, 0, casa, cor))
  return pecas
}

function aplicarDegrau(pecas: readonly Graphics[], degrau: number): void {
  const alpha = (degrau / DEGRAUS_DO_DESBOTAR) * OPACIDADE_DA_MARCA
  for (const peca of pecas) {
    peca.visible = degrau > 0
    peca.alpha = alpha
  }
}

export function criarRastrosDoMapa(ctx: ContextoDosRastrosDoMapa): RastrosDesenhados {
  const agora = ctx.agora ?? Date.now
  const camada = new Container()
  camada.eventMode = 'none'
  camada.interactiveChildren = false
  camada.label = 'rastros'
  ctx.pai.addChild(camada)
  const pools: Pools = { pes: new PoolDePecas(camada, PE), gotas: new PoolDePecas(camada, GOTA_DE_SANGUE), riscos: new PoolDePecas(camada, RISCO) }
  let marcas: readonly MarcaParaDesenho[] = []
  let pecasPorMarca: Graphics[][] = []
  let degraus: number[] = []
  let duracaoMin = 1
  let relogio: ReturnType<typeof setInterval> | null = null
  let contadas = { quantas: -1, pecas: -1 }

  /** Conta o que a camada mostra de fato (peça visível com opacidade), não a lista de marcas. */
  const contar = (): void => {
    let pecas = 0
    for (const filho of camada.children) if (filho.visible && filho.alpha > 0) pecas++
    const quantas = degraus.reduce((n, degrau) => (degrau > 0 ? n + 1 : n), 0)
    if (quantas !== contadas.quantas || pecas !== contadas.pecas) ctx.aoDesenhar?.(quantas, pecas)
    contadas = { quantas, pecas }
    // Tudo sumiu: o relógio para até chegar marca nova.
    if (quantas === 0 && relogio !== null) {
      clearInterval(relogio)
      relogio = null
    }
  }

  /** O relógio: só a marca que trocou de degrau mexe nas peças dela. */
  const desbotar = (): void => {
    const instante = agora()
    let mudou = false
    for (let i = 0; i < marcas.length; i++) {
      const marca = marcas[i]
      const pecas = pecasPorMarca[i]
      if (marca === undefined || pecas === undefined) continue
      const degrau = degrauDaMarca(marca, instante, duracaoMin)
      if (degrau === degraus[i]) continue
      degraus[i] = degrau
      aplicarDegrau(pecas, degrau)
      mudou = true
    }
    if (mudou || relogio === null) contar()
  }

  return {
    mostrar(novas, duracao, tamanhoDaCasa) {
      marcas = novas
      duracaoMin = duracao
      const casa = tamanhoDaCasa > 0 ? tamanhoDaCasa : 1
      const instante = agora()
      pools.pes.comecar()
      pools.gotas.comecar()
      pools.riscos.comecar()
      pecasPorMarca = []
      degraus = []
      for (const marca of novas) {
        const degrau = degrauDaMarca(marca, instante, duracaoMin)
        // A marca que já sumiu não pega peça.
        const pecas = degrau > 0 ? pecasDaMarca(pools, marca, casa) : []
        aplicarDegrau(pecas, degrau)
        pecasPorMarca.push(pecas)
        degraus.push(degrau)
      }
      pools.pes.terminar()
      pools.gotas.terminar()
      pools.riscos.terminar()
      contar()
      if (contadas.quantas > 0 && relogio === null) relogio = setInterval(desbotar, REDESENHO_DOS_RASTROS_MS)
    },
    destruir() {
      if (relogio !== null) clearInterval(relogio)
      relogio = null
      // As formas são da página (passadas no construtor da peça): o `destroy` não as leva.
      camada.destroy({ children: true })
    },
  }
}
