import type { Graphics } from 'pixi.js'
import type { Stair } from '../types/map'
import { bocaDoBueiro, type BocaDoBueiro } from '../lib/escadaDeBueiro'
import { SELECTION_COLOR } from './constants'
import { pixelGrid, strokeWidthInWorld } from './pixelAlign'
import type { Point } from './world'

/*
 * ESCADA DE BUEIRO (mecânica 3a, 14/12/2026: "uma escada de madeira descendo
 * por um bueiro redondo"), vista de cima, no estilo Meio-Termo
 * (`docs/design/ESTILO-DO-RPG.md`): cores contidas, contorno fino no tom
 * escuro da própria cor (nunca preto) e sombra suave.
 *
 * De fora para dentro: a sombra rente no chão, o COLAR de pedra com as juntas
 * e o realce do alto à esquerda, o ARO de ferro com os rebites, o POÇO em
 * fiadas que encolhem para o meio (a perspectiva de quem olha de cima) e a
 * ESCADA de madeira presa na parede do lado da boca da escada (x1, y1): os
 * ganchos por cima do aro, os trilhos que se fecham para o meio e os degraus
 * que somem na fundura. Quem DESCE vê o poço escuro, e a escada some nele.
 * Quem SOBE (volta 1 do conselho: a luz no meio parecia lâmpada) está no piso
 * de baixo: pela boca se vê o fundo claro, liso e sem brilho, a escada sem
 * sumir e a sombra dela no fundo. É isso que a frase do Feitio promete
 * (`livro/FichaDaEscada.tsx`).
 *
 * A boca e o tamanho vêm de `bocaDoBueiro` (`lib/escadaDeBueiro.ts`): o diâmetro é a
 * Largura da ficha. Só desenho: a regra é a da escada de sempre.
 */

/** Os raios, em fração do raio da boca: o colar de pedra, o aro de ferro e o vão do poço. */
const R_FERRO = 0.8
const R_POCO = 0.69
/** A sombra rente no chão passa um pouco do colar. */
const R_SOMBRA = 1.07
const ALFA_DA_SOMBRA = 0.16
/** O contorno: fino, em fração do raio, e nunca abaixo de 1 px da tela. */
const TRACO_DO_CONTORNO = 0.03
/** A luz do Meio-Termo: o contorno é a própria cor a 60%. */
const LUZ_DO_CONTORNO = 0.6

/** A perspectiva de quem olha de cima: a fundura `f` (em raios do poço) encolhe para `1 / (1 + PERSPECTIVA * f)`. */
const PERSPECTIVA = 0.45
/** As fiadas do poço: quantas e o passo da fundura entre elas. */
const FIADAS = 6
const PASSO_DA_FIADA = 0.8

/**
 * A escada: a meia largura (fração do vão do poço), o encosto na parede e as
 * funduras dos ganchos e dos degraus. Poucos degraus, largos e grossos: no
 * bueiro de 1 casa a 81% o vão tem uns 14 px de raio na tela, e sete degraus
 * finos viravam uma mancha (volta 1 do conselho).
 */
const MEIA_LARGURA_DA_ESCADA = 0.4
const ENCOSTO = 0.93
const FUNDURA_DOS_GANCHOS = -0.45
const DEGRAUS = 5
const PASSO_DO_DEGRAU = 0.75
/** Grossura do trilho e do degrau no topo, em fração do vão do poço (encolhe com a fundura). */
const GROSSURA_DO_TRILHO = 0.13
const GROSSURA_DO_DEGRAU = 0.1
/** O quanto o degrau mais fundo já se perdeu no fundo do poço (quem desce), e a curva desse sumiço: o alto fica claro. */
const SUMICO_NO_FUNDO = 0.85
const CURVA_DO_SUMICO = 1.6
/** Quem sobe: a sombra da escada no chão de baixo, para o lado do meio, maior no alto (o alto está mais longe do chão). */
const SOMBRA_DA_ESCADA = 0.45
const ALFA_DA_SOMBRA_DA_ESCADA = 0.4

/**
 * A paleta do Meio-Termo (`docs/design/vila-meio-termo/README.md`): pedra,
 * ferro e madeira. A madeira da escada é o carvalho e o pinho num tom mais
 * claro que o dos móveis, para ler contra a pedra escura do poço.
 */
const PEDRA = 0xc3c0b2
const PEDRA_REALCE = 0xdedbcf
const FERRO = 0x5d6164
const FERRO_REALCE = 0x8b9093
const MADEIRA = 0xc49d62
const DEGRAU = 0xdcc08a
/** A umidade em volta da boca (a mesma do bueiro dos objetos, `texturas/meioTermo/moveis/bueiro.ts`). */
const UMIDADE = 0x3b352e

interface PaletaDoPoco {
  /** A pedra logo abaixo do aro. */
  boca: number
  /** O fundo, para onde a escada some. */
  fundo: number
  /** A junta entre as fiadas. */
  junta: number
}

/** Quem desce: o escuro de dentro da terra, um nada frio (o fundo é o do bueiro dos objetos). */
const POCO_ESCURO: PaletaDoPoco = { boca: 0x5b5750, fundo: 0x2a2b2a, junta: 0x7a746b }
/** Quem sobe: o chão de pedra do piso de baixo, liso (nada clareia no meio) e na meia-luz da boca. */
const CHAO_DE_BAIXO = 0x857e71
const JUNTA_DO_CHAO = 0x6f685c

/** O anel da seleção, por fora do colar: vai por baixo de tudo, como o da escada de sempre. */
export function desenharAnelDoBueiro(graphics: Graphics, stair: Stair, ringWidth: number, opacity: number): void {
  const boca = bocaDoBueiro(stair)
  if (boca === null) return
  graphics.circle(boca.centro.x, boca.centro.y, boca.raio + ringWidth / 2)
  graphics.stroke({ width: ringWidth, color: SELECTION_COLOR, alpha: opacity })
}

/** O bueiro inteiro. `opacity` multiplica toda camada, como em `drawStairs` (a prévia do arrasto usa). */
export function desenharBueiro(graphics: Graphics, stair: Stair, cameraScale: number, rendererResolution: number, opacity: number): void {
  const boca = bocaDoBueiro(stair)
  if (boca === null) return
  const traco = Math.max(boca.raio * TRACO_DO_CONTORNO, strokeWidthInWorld(pixelGrid(cameraScale, rendererResolution)))
  const subindo = stair.direction === 'up'
  const { centro, raio } = boca
  graphics.circle(centro.x, centro.y, raio * R_SOMBRA)
  graphics.fill({ color: UMIDADE, alpha: ALFA_DA_SOMBRA * opacity })
  pintarColarDePedra(graphics, boca, traco, opacity)
  pintarAroDeFerro(graphics, boca, traco, opacity)
  if (subindo) pintarChaoDeBaixo(graphics, boca, traco, opacity)
  else pintarPoco(graphics, boca, POCO_ESCURO, traco, opacity)
  pintarEscada(graphics, boca, subindo, traco, opacity)
}

function pintarColarDePedra(graphics: Graphics, { centro, raio, eixo }: BocaDoBueiro, traco: number, opacity: number): void {
  graphics.circle(centro.x, centro.y, raio)
  graphics.fill({ color: PEDRA, alpha: opacity })
  // O realce do alto à esquerda, no meio da pedra.
  arco(graphics, centro, raio * (1 + R_FERRO) / 2, REALCE_DE, REALCE_ATE)
  graphics.stroke({ width: raio * (1 - R_FERRO) * 0.4, color: PEDRA_REALCE, alpha: 0.7 * opacity, cap: 'round' })
  // Oito blocos, com as juntas fora do eixo da escada (o gancho não cai numa junta).
  const giro = Math.atan2(eixo.y, eixo.x) + Math.PI / 8
  for (let i = 0; i < 8; i++) {
    const a = giro + (i * Math.PI) / 4
    graphics.moveTo(centro.x + Math.cos(a) * raio * R_FERRO, centro.y + Math.sin(a) * raio * R_FERRO)
    graphics.lineTo(centro.x + Math.cos(a) * raio, centro.y + Math.sin(a) * raio)
  }
  graphics.stroke({ width: traco * 0.8, color: escurecer(PEDRA), alpha: 0.75 * opacity })
  graphics.circle(centro.x, centro.y, raio)
  graphics.stroke({ width: traco, color: escurecer(PEDRA), alpha: opacity })
}

/** O realce mora no alto à esquerda (y da tela para baixo): de 200° a 290°. */
const REALCE_DE = (200 * Math.PI) / 180
const REALCE_ATE = (290 * Math.PI) / 180
const REBITES = 6

function pintarAroDeFerro(graphics: Graphics, { centro, raio, eixo }: BocaDoBueiro, traco: number, opacity: number): void {
  graphics.circle(centro.x, centro.y, raio * R_FERRO)
  graphics.fill({ color: FERRO, alpha: opacity })
  arco(graphics, centro, raio * (R_FERRO + R_POCO) / 2, REALCE_DE, REALCE_ATE)
  graphics.stroke({ width: raio * (R_FERRO - R_POCO) * 0.35, color: FERRO_REALCE, alpha: 0.6 * opacity, cap: 'round' })
  const giro = Math.atan2(eixo.y, eixo.x) + Math.PI / 2
  const meio = (raio * (R_FERRO + R_POCO)) / 2
  for (let i = 0; i < REBITES; i++) {
    const a = giro + (i * 2 * Math.PI) / REBITES
    graphics.circle(centro.x + Math.cos(a) * meio, centro.y + Math.sin(a) * meio, raio * 0.022)
  }
  graphics.fill({ color: FERRO_REALCE, alpha: opacity })
  graphics.circle(centro.x, centro.y, raio * R_FERRO)
  graphics.stroke({ width: traco, color: escurecer(FERRO), alpha: opacity })
}

function pintarPoco(graphics: Graphics, { centro, raio }: BocaDoBueiro, poco: PaletaDoPoco, traco: number, opacity: number): void {
  const vao = raio * R_POCO
  for (let k = 0; k <= FIADAS; k++) {
    graphics.circle(centro.x, centro.y, vao * perspectiva(k * PASSO_DA_FIADA))
    graphics.fill({ color: misturar(poco.boca, poco.fundo, suave(k / FIADAS)), alpha: opacity })
  }
  // As juntas entre as fiadas somem com a fundura.
  for (let k = 1; k < FIADAS; k++) {
    graphics.circle(centro.x, centro.y, vao * perspectiva(k * PASSO_DA_FIADA))
    graphics.stroke({ width: traco * 0.7, color: poco.junta, alpha: 0.45 * (1 - k / FIADAS) * opacity })
  }
  // A sombra do aro na primeira fiada.
  graphics.circle(centro.x, centro.y, vao - raio * 0.03)
  graphics.stroke({ width: raio * 0.06, color: escurecer(poco.boca), alpha: 0.4 * opacity })
  graphics.circle(centro.x, centro.y, vao)
  graphics.stroke({ width: traco, color: escurecer(FERRO), alpha: opacity })
}

/** Quem sobe: o chão do piso de baixo pela boca, liso, com a sombra do aro em volta (o aro está no alto, perto de quem olha). */
function pintarChaoDeBaixo(graphics: Graphics, { centro, raio }: BocaDoBueiro, traco: number, opacity: number): void {
  const vao = raio * R_POCO
  graphics.circle(centro.x, centro.y, vao)
  graphics.fill({ color: CHAO_DE_BAIXO, alpha: opacity })
  graphics.circle(centro.x, centro.y, vao - raio * 0.05)
  graphics.stroke({ width: raio * 0.1, color: JUNTA_DO_CHAO, alpha: 0.55 * opacity })
  graphics.circle(centro.x, centro.y, vao)
  graphics.stroke({ width: traco, color: escurecer(FERRO), alpha: opacity })
}

/** Um pedaço da escada (degrau ou trecho de trilho): os quatro cantos, a cor e a grossura do contorno. */
interface Pedaco {
  cantos: Point[]
  cor: number
  contorno: number
}

function pintarEscada(graphics: Graphics, { centro, raio, eixo }: BocaDoBueiro, subindo: boolean, traco: number, opacity: number): void {
  const vao = raio * R_POCO
  const meia = vao * MEIA_LARGURA_DA_ESCADA
  const recuo = Math.sqrt(vao * vao - meia * meia) * ENCOSTO
  // Presa na parede do lado da boca da escada (x1, y1); `lado` é a perpendicular.
  const parede = { x: -eixo.x, y: -eixo.y }
  const lado = { x: -eixo.y, y: eixo.x }
  const ponto = (fundura: number, lateral: number): Point => {
    const t = perspectiva(fundura)
    return { x: centro.x + (parede.x * recuo + lado.x * lateral * meia) * t, y: centro.y + (parede.y * recuo + lado.y * lateral * meia) * t }
  }
  const funduraFinal = (DEGRAUS - 1) * PASSO_DO_DEGRAU
  // Quem desce perde a escada no escuro; quem sobe a vê inteira, do chão ao aro.
  const sumico = (fundura: number): number =>
    subindo ? 0 : SUMICO_NO_FUNDO * Math.min(1, Math.max(0, fundura / funduraFinal)) ** CURVA_DO_SUMICO
  const pedacos: Pedaco[] = []

  // Os degraus primeiro, do fundo para cima; os trilhos passam por cima das pontas.
  for (let k = DEGRAUS - 1; k >= 0; k--) {
    const fundura = k * PASSO_DO_DEGRAU
    const meiaGrossura = (vao * GROSSURA_DO_DEGRAU * perspectiva(fundura)) / 2
    const a = ponto(fundura, -1)
    const b = ponto(fundura, 1)
    pedacos.push({
      cantos: [deslocar(a, parede, -meiaGrossura), deslocar(b, parede, -meiaGrossura), deslocar(b, parede, meiaGrossura), deslocar(a, parede, meiaGrossura)],
      cor: misturar(DEGRAU, POCO_ESCURO.fundo, sumico(fundura)),
      contorno: traco * perspectiva(fundura),
    })
  }

  // Os trilhos, em pedaços entre os degraus, cada um um tom mais perdido no fundo.
  const trechos = Array.from({ length: DEGRAUS }, (_, k) => ({
    de: k === 0 ? FUNDURA_DOS_GANCHOS : (k - 1) * PASSO_DO_DEGRAU,
    ate: k === 0 ? 0 : k * PASSO_DO_DEGRAU,
  })).reverse()
  for (const lateral of [-1, 1]) {
    for (const { de, ate } of trechos) {
      const largDe = (vao * GROSSURA_DO_TRILHO * perspectiva(de)) / 2
      const largAte = (vao * GROSSURA_DO_TRILHO * perspectiva(ate)) / 2
      const p = ponto(de, lateral)
      const q = ponto(ate, lateral)
      pedacos.push({
        cantos: [deslocar(p, lado, -largDe), deslocar(q, lado, -largAte), deslocar(q, lado, largAte), deslocar(p, lado, largDe)],
        cor: misturar(MADEIRA, POCO_ESCURO.fundo, sumico((de + ate) / 2)),
        contorno: traco * perspectiva(Math.max(de, 0)),
      })
    }
  }

  // Quem sobe: a escada em pé no chão de baixo faz sombra para o meio, e o alto (mais longe do chão) a faz mais longe.
  if (subindo) {
    for (const { cantos } of pedacos) {
      graphics.poly(
        cantos.map((c) => deslocar(c, eixo, vao * SOMBRA_DA_ESCADA * alturaNoPoco(c, centro, recuo))),
        true,
      )
      graphics.fill({ color: UMIDADE, alpha: ALFA_DA_SOMBRA_DA_ESCADA * opacity })
    }
  }
  for (const { cantos, cor, contorno } of pedacos) {
    graphics.poly(cantos, true)
    graphics.fill({ color: cor, alpha: opacity })
    graphics.stroke({ width: contorno, color: escurecer(cor), alpha: opacity, join: 'round' })
  }
}

/**
 * A altura do ponto da escada acima do chão de baixo, de 0 (o pé, no meio) a
 * 1 (rente ao aro): a distância ao centro, na perspectiva, conta o quanto ele
 * está perto do aro e de quem olha.
 */
function alturaNoPoco(p: Point, centro: Point, recuo: number): number {
  const pe = recuo * perspectiva((DEGRAUS - 1) * PASSO_DO_DEGRAU)
  const distancia = Math.hypot(p.x - centro.x, p.y - centro.y)
  return Math.min(1, Math.max(0, (distancia - pe) / (recuo - pe)))
}

function perspectiva(fundura: number): number {
  return 1 / (1 + PERSPECTIVA * fundura)
}

/** Começa e termina devagar: as fiadas do meio escurecem mais depressa que as da borda. */
function suave(t: number): number {
  return t * t * (3 - 2 * t)
}

function deslocar(p: Point, direcao: Point, quanto: number): Point {
  return { x: p.x + direcao.x * quanto, y: p.y + direcao.y * quanto }
}

function arco(graphics: Graphics, centro: Point, raio: number, de: number, ate: number): void {
  graphics.moveTo(centro.x + Math.cos(de) * raio, centro.y + Math.sin(de) * raio)
  graphics.arc(centro.x, centro.y, raio, de, ate)
}

/** A mistura de duas cores 0xRRGGBB: `t = 0` é `a`, `t = 1` é `b`. */
function misturar(a: number, b: number, t: number): number {
  const canal = (deslocamento: number): number =>
    Math.round(((a >> deslocamento) & 0xff) * (1 - t) + ((b >> deslocamento) & 0xff) * t)
  return (canal(16) << 16) | (canal(8) << 8) | canal(0)
}

/** O contorno do Meio-Termo: a própria cor a 60% da luz. */
function escurecer(cor: number): number {
  return misturar(0x000000, cor, LUZ_DO_CONTORNO)
}
