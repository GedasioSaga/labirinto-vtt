import type { FormaDoTapete, Prop, TipoMobilia, VistaMobilia } from '../types/map'
import { TIPOS_MOBILIA } from './mobilia/tipos'
import {
  contornoDaPecaNovaDeLado,
  ehPecaNova,
  tracosDaPecaNova,
} from './mobilia/pecasNovas'
import { ehMovelComFogoDeCasa, linguasDoFogoDeCasa } from './mobilia/fogoDeCasa'
import { ehChafariz } from './mobilia/chafariz'
import { ehMovelDeVento } from './mobilia/cataVento'
import { ehMovelQueMexe } from './mobilia/animadores'
import { temEfeitos } from './mobilia/efeitosDaPeca'
import { ehLuminoso } from './mobilia/luminosos'
import { ehObjetoTracado } from './mobilia/fio'
import { tracosDoMuroDeFogo } from './mobilia/muroDeFogo'
import {
  aceitaVista,
  fogoDoMovel,
  vistaDoMovel,
  pontosDaElipse,
  type TipoComVista,
} from './doMobilia/catalogo'
import {
  ALTURA_DA_TAMPA_DE_LADO,
  ALTURA_TRAVESSEIRO,
  APARADOR_DE_CIMA,
  APARADOR_DE_LADO,
  ARMARIO_DE_CIMA,
  ARMARIO_DE_LADO,
  BEIRA_DA_MOLDURA,
  CHAMA_DA_FOGUEIRA,
  DOBRA_DA_COBERTA,
  ESPESSURA_DO_ASSENTO,
  ESPESSURA_DO_ENCOSTO,
  FECHO_DO_BAU,
  FIM_DO_ENCOSTO,
  FOGUEIRA_DE_CIMA,
  FOGUEIRA_DE_LADO,
  LADOS_DA_RODA,
  LADOS_DA_TAMPA,
  LADOS_DO_ARCO,
  LINHA_DA_TAMPA,
  RECUO_TAMPO,
  RECUO_TRAVESSEIRO,
  TAMPA_DO_BARRIL,
  TOPO_DO_ASSENTO,
  contorno,
  naAltura,
  retangulo,
  tamanhoDesenhavel,
  type Ponto,
  type TracoDoGlifo,
} from './doMobilia/tracosDoGlifo'
import { contornoDaCerca, tracosDaCerca } from './doMobilia/cerca'

export type { TracoDoGlifo } from './doMobilia/tracosDoGlifo'
export { contornoDaCerca, cordaDaCerca, geometriaDaCerca, type GeometriaDaCerca } from './doMobilia/cerca'

export {
  movelComOutroTipo,
  movelComOutraVista,
  pratosComOutraForma,
  movelComOutroFogo,
  movelComOutraFormaDaPilha,
  formaDaPilhaDoMovel,
  movelComOutraFormaDoChafariz,
  movelComOutraAguaDoChafariz,
  movelComOutroVento,
  movelComOutraFormaDoMoinho,
  movelComOutraFormaDaPonte,
  movelComOutraNeveDaMontanha,
  movelComOutraFormaDaCova,
  movelComOutraVersao,
  movelComOutraPintura,
  movelComOutraForma,
  normalizarCorDoMovel,
  normalizarCorDeTecido,
  PALETA_DE_TECIDO,
  comAparenciaDoMovel,
  mesmaAparenciaDoMovel,
  propMobiliaFromFile,
  mobiliaParaJogador,
} from './doMobilia/mudancasDoMovel'
export type {
  MudancaDaPintura,
  AparenciaDoMovelPatch,
} from './doMobilia/mudancasDoMovel'
export {
  ROTULO_MOBILIA,
  NOME_COM_ARTIGO,
  ehTipoMobilia,
  TIPOS_COM_VISTA,
  aceitaVista,
  VISTAS_MOBILIA,
  ROTULO_VISTA,
  pegadaDePartidaEmCasas,
  FORMAS_DO_TAPETE,
  ROTULO_FORMA,
  normalizarFormaDoTapete,
  formaDoTapete,
  FORMAS_DOS_PRATOS,
  ROTULO_FORMA_DOS_PRATOS,
  formaDosPratos,
  varianteDosPratos,
  fogoDoMovel,
  varianteDoFogo,
  emOrdemDeDesenho,
  normalizarVistaDoMovel,
  vistaDoMovel,
  comTresQuartosGravado,
  lerVistaDosMoveis,
  vistaDosMoveisParaJogador,
  ehMovelRedondo,
  ehMovelVazado,
  aceitaCurva,
  ehMovelDoChao,
  moraNoChao,
  ehMovelQueBarra,
  ehMovelDeCimaDaMesa,
  ficaEmCima,
  ehCama,
  LADOS_DA_ELIPSE,
  pontosDaElipse,
  criarMovel,
  CERCA_VOLTA_MAXIMA,
  normalizarCurvaDaCerca,
  voltaDaCerca,
  comCurvaGravada,
} from './doMobilia/catalogo'
export type {
  TipoComVista,
} from './doMobilia/catalogo'

/**
 * MOBÍLIA DESENHADA — barril, caixa, baú, cama, mesa, cadeira, cerca, armário
 * de cozinha, aparador e fogueira como objetos sem imagem, desenhados no estilo do minimapa: a silhueta chapada de todo
 * objeto (`pixi/drawPropSilhouettes.ts`) e, por cima, poucos traços finos que
 * dizem o que o móvel é. Nada de imagem, sombra, hachura ou gradiente.
 *
 * Aqui mora só o que não depende de Pixi: o catálogo, o móvel que a ferramenta
 * Objetos põe no mapa e a geometria do glifo (testados sem tela).
 *
 * Cadeira, baú, armário de cozinha, aparador e fogueira têm também a VISTA de
 * lado (`TIPOS_COM_VISTA`): a silhueta vira o perfil do móvel (a cadeira em L,
 * o baú com a tampa em arco, a frente do armário e a do aparador, as pedras da
 * fogueira) numa pegada própria. De frente é o desenho de sempre.
 *
 * A fogueira é o único móvel com parte ANIMADA: a chama, numa camada à parte
 * (`pixi/chamasDasFogueiras.ts`), que nasce de `chamaDaFogueira`.
 *
 * A cama guarda o id antigo `catre`: mapas salvos com o catre abrem com a cama.
 * Ela tem TRÊS cores: a "Cor" pinta a madeira, e "Cor do travesseiro" e "Cor
 * do cobertor" (`Prop.mobiliaCorDoTravesseiro`/`mobiliaCorDoCobertor`) pintam
 * os tecidos (`regioesDaCama`); sem elas, a cama sai como sempre.
 *
 * A cerca é um TRECHO: o clique põe 2 casas; o mestre estica, gira e move com
 * os controles de sempre do objeto, e o glifo reparte os mourões redondos,
 * ligados por um fio, pelo comprimento que ela tiver (`tracosDaCerca`). É o
 * único móvel vazado (`ehMovelVazado`): sem caixa chapada atrás. E o único que
 * CURVA: um arco só, até meia volta, pela alça do meio do fio
 * (`Prop.mobiliaCurva`, em graus; a alça e o arrasto em `lib/cercaCurva.ts`).
 *
 * O TAPETE fica no CHÃO: por baixo de todo objeto, no editor e na tela do
 * jogador (`emOrdemDeDesenho`), e o clique pega primeiro o que está em cima
 * dele. Tem "Forma" (retangular ou redondo, `Prop.mobiliaForma`) e vista de
 * lado (a faixa deitada no chão); a "Cor" pinta o campo e a borda e o
 * medalhão saem a mesma cor mais escura (`desenhoDoTapete`).
 */

/** Ordem em que a setinha da ferramenta Objetos oferece os móveis: a lista mora em `lib/mobilia/tipos.ts`. */
export { TIPOS_MOBILIA }

/**
 * Tora de `de` a `ate`, com `grossura`: o retângulo em volta do segmento, em 4
 * traços. Segmento de tamanho zero não tem tora.
 */
function tora(de: Ponto, ate: Ponto, grossura: number): TracoDoGlifo[] {
  const comprimento = Math.hypot(ate.x - de.x, ate.y - de.y)
  if (comprimento === 0) return []
  const nx = (-(ate.y - de.y) / comprimento) * (grossura / 2)
  const ny = ((ate.x - de.x) / comprimento) * (grossura / 2)
  return contorno([
    { x: de.x + nx, y: de.y + ny },
    { x: ate.x + nx, y: ate.y + ny },
    { x: ate.x - nx, y: ate.y - ny },
    { x: de.x - nx, y: de.y - ny },
  ])
}

/** Tora centrada na origem, inclinada `graus` (positivo = horário na tela). */
function toraCentrada(comprimento: number, grossura: number, graus: number): TracoDoGlifo[] {
  const angulo = (graus * Math.PI) / 180
  const meia = { x: (Math.cos(angulo) * comprimento) / 2, y: (Math.sin(angulo) * comprimento) / 2 }
  return tora({ x: -meia.x, y: -meia.y }, meia, grossura)
}

/** Fogueira de cima: a borda de dentro da roda, as juntas entre as pedras e a lenha em X. */
function tracosDaFogueira(largura: number, altura: number): TracoDoGlifo[] {
  const { roda, juntas, comprimentoDaLenha, grossuraDaLenha, anguloDaLenha } = FOGUEIRA_DE_CIMA
  const menorLado = Math.min(largura, altura)
  const raios: TracoDoGlifo[] = []
  for (let k = 0; k < juntas; k += 1) {
    // A meio caminho entre os eixos: nenhuma junta cai em cima da lenha nem do eixo da tela.
    const angulo = ((k + 0.5) * 2 * Math.PI) / juntas
    const cos = Math.cos(angulo)
    const sin = Math.sin(angulo)
    raios.push({ x1: (roda / 2) * largura * cos, y1: (roda / 2) * altura * sin, x2: (largura / 2) * cos, y2: (altura / 2) * sin })
  }
  return [
    ...contorno(pontosDaElipse(largura * roda, altura * roda, LADOS_DA_RODA)),
    ...raios,
    ...toraCentrada(menorLado * comprimentoDaLenha, menorLado * grossuraDaLenha, anguloDaLenha),
    ...toraCentrada(menorLado * comprimentoDaLenha, menorLado * grossuraDaLenha, -anguloDaLenha),
  ]
}

/**
 * Fogueira de lado: só as pedras, do chão (`altura/2`) ao `vale` e em domos
 * meia elipse (um por quarto da largura, cada um com o pico dele).
 */
function contornoDaFogueiraDeLado(largura: number, altura: number): Ponto[] {
  const { vale: fracaoDoVale, picos, ladosDaPedra } = FOGUEIRA_DE_LADO
  const meiaLargura = largura / 2
  const vale = naAltura(altura, fracaoDoVale)
  const raio = largura / (2 * picos.length)
  const pontos: Ponto[] = [
    { x: -meiaLargura, y: altura / 2 },
    { x: -meiaLargura, y: vale },
  ]
  picos.forEach((pico, i) => {
    const centro = -meiaLargura + (2 * i + 1) * raio
    const subida = vale - naAltura(altura, pico)
    for (let j = 1; j <= ladosDaPedra; j += 1) {
      const angulo = Math.PI + (Math.PI * j) / ladosDaPedra
      pontos.push({ x: centro + raio * Math.cos(angulo), y: vale + subida * Math.sin(angulo) })
    }
  })
  pontos.push({ x: meiaLargura, y: altura / 2 })
  return pontos
}

/** Fogueira de lado: a lenha em X, cruzando logo abaixo da base da chama. */
function tracosDaFogueiraDeLado(largura: number, altura: number): TracoDoGlifo[] {
  const { xDaLenha, lenhaDeBaixo, lenhaDeCima, grossuraDaLenha } = FOGUEIRA_DE_LADO
  const x = largura * xDaLenha
  const baixo = naAltura(altura, lenhaDeBaixo)
  const cima = naAltura(altura, lenhaDeCima)
  return [...tora({ x: -x, y: baixo }, { x, y: cima }, largura * grossuraDaLenha), ...tora({ x, y: baixo }, { x: -x, y: cima }, largura * grossuraDaLenha)]
}

/**
 * Onde a chama da fogueira nasce e o tamanho dela em repouso, no referencial do
 * objeto (centro na origem, sem giro):
 * - `ancora`: o ponto que GIRA com o objeto — de cima, o centro da roda (onde a
 *   lenha cruza); de lado, a base da chama sobre o X da lenha;
 * - `desvio`: quanto a base fica ABAIXO da âncora na TELA, sem girar — de cima,
 *   a chama em pé se apoia um pouco abaixo do centro, para o corpo dela cair no
 *   meio da roda em qualquer giro;
 * - `altura`: a altura da chama em repouso (`H`).
 * A chama fica sempre em pé na tela (ajuste do usuário na aprovação): o giro do
 * objeto move a âncora, nunca vira a chama. Tamanho não desenhável não tem chama.
 */
export function chamaDaFogueira(largura: number, altura: number, vista: VistaMobilia = 'frente'): { ancora: Ponto; desvio: number; altura: number } | null {
  if (!tamanhoDesenhavel(largura, altura)) return null
  if (vista === 'lado') {
    return { ancora: { x: 0, y: naAltura(altura, CHAMA_DA_FOGUEIRA.baseDeLado) }, desvio: 0, altura: altura * CHAMA_DA_FOGUEIRA.alturaDeLado }
  }
  const menorLado = Math.min(largura, altura)
  return { ancora: { x: 0, y: 0 }, desvio: menorLado * CHAMA_DA_FOGUEIRA.baseDeCima, altura: menorLado * CHAMA_DA_FOGUEIRA.alturaDeCima }
}

/** Uma língua a mais da chama (a lareira tem três), em relação à principal. */
export interface LinguaExtraDaChama {
  /** A base, no referencial do objeto (gira com ele), em px de mundo a partir da base da principal. */
  readonly dx: number
  readonly dy: number
  /** A altura em repouso (`H`), em px de mundo. */
  readonly altura: number
  /** Atraso de fase ([0, 1)): as línguas da mesma lareira não pulsam juntas. */
  readonly fase: number
}

/** A chama de um móvel: a principal (a de `chamaDaFogueira`) e as línguas a mais. */
export interface ChamaDoMovel {
  readonly ancora: Ponto
  readonly desvio: number
  readonly altura: number
  readonly extras: readonly LinguaExtraDaChama[]
}

/** Móvel que pode ter chama animada: a fogueira e, com o fogo aceso, a lareira e a fornalha. */
export function temChama(tipo: TipoMobilia | undefined): boolean {
  return tipo === 'fogueira' || ehMovelComFogoDeCasa(tipo)
}

/**
 * Móvel com PARTE ANIMADA no relógio da chama (`pixi/chamasDasFogueiras.ts`):
 * os de chama, o chafariz (02/11/2026), a água que corre, e os de vento, as
 * pás; e, desde 28/11/2026, os do fio de água (a saída de esgoto e a fonte de
 * parede, `pixi/fioDeAgua.ts`) e, desde 26/12/2026, os de luz que anda
 * (`pixi/luzesQueAndam.ts`), e desde 29/12/2026 a máquina com efeito
 * (`pixi/maquinas/`). O renderer dos objetos lê esta lista para saber
 * de quem cuidar no fim da passada.
 */
export function temParteAnimada(tipo: TipoMobilia | undefined): boolean {
  return temChama(tipo) || ehChafariz(tipo) || ehMovelDeVento(tipo) || tipo === 'saidaDeEsgoto' || tipo === 'fonteDeParede' || ehMovelQueMexe(tipo) || ehLuminoso(tipo) || temEfeitos(tipo)
}

/**
 * A chama de qualquer móvel que tem uma (`null` = não tem, ou está apagada):
 * a fogueira, sempre acesa, e a lareira e a fornalha com o fogo aceso
 * (`lib/mobilia/fogoDeCasa.ts`, a mesma disposição da imagem parada). A
 * língua principal é a última da lista (a da frente, a mais alta na lareira);
 * a âncora dela gira com o objeto e a chama fica em pé na tela, como na fogueira.
 */
export function chamaDoMovel(prop: Pick<Prop, 'mobilia' | 'mobiliaForma' | 'mobiliaVista' | 'width' | 'height'>): ChamaDoMovel | null {
  if (prop.mobilia === 'fogueira') {
    const forma = chamaDaFogueira(prop.width, prop.height, vistaDoMovel(prop))
    return forma === null ? null : { ...forma, extras: [] }
  }
  if (!ehMovelComFogoDeCasa(prop.mobilia) || fogoDoMovel(prop) === 'apagado' || !tamanhoDesenhavel(prop.width, prop.height)) return null
  const linguas = linguasDoFogoDeCasa(prop.mobilia, prop.width, prop.height)
  const menorLado = Math.min(prop.width, prop.height)
  const principal = linguas[linguas.length - 1]
  const ancora = { x: principal.x * prop.width, y: principal.y * prop.height }
  const extras = linguas.slice(0, -1).map((lingua) => ({
    dx: lingua.x * prop.width - ancora.x,
    dy: lingua.y * prop.height - ancora.y,
    altura: lingua.altura * menorLado,
    fase: lingua.fase,
  }))
  return { ancora, desvio: 0, altura: principal.altura * menorLado, extras }
}

/**
 * Tapete visto de cima, em fração do LADO MENOR (`S`): franja nas duas pontas
 * curtas, faixa da borda, medalhão em losango (as pontas dele em fração do
 * campo de dentro da borda) e o miolo do losango. `fios` é quantos fios a
 * franja tem em cada ponta: número fixo, como as juntas da fogueira, para a
 * franja não virar borrão de longe nem ficar rala de perto.
 */
const TAPETE_DE_CIMA = { franja: 0.06, fios: 12, borda: 0.12, medalhaoAoLongo: 0.42, medalhaoAtravessado: 0.62, miolo: 0.45 }
/** Tapete redondo: borda em fração do lado menor; o losango em fração do raio de dentro. Sem franja: em volta toda, viraria roda dentada (a leitura da fogueira). */
const TAPETE_REDONDO = { borda: 0.12, medalhao: 0.6 }
/**
 * Tapete de lado (deitado no chão): a faixa ocupa de `topo` (fração da altura,
 * de cima) até o chão; franja e borda em fração da LARGURA (3 casas dão a mesma
 * franja de 0,12 casa da vista de cima). Os dois fios de cada ponta caem até o chão.
 */
const TAPETE_DE_LADO = { topo: 0.6, franja: 0.04, borda: 0.08, fioDeCima: 0.7, fioDeBaixo: 0.86, pontaDoFioDeBaixo: 0.75 }

/** Eixo do tapete retangular: o comprimento corre em x quando ele é mais largo que alto. */
interface EixoDoTapete {
  /** Meio comprimento do corpo (sem a franja) e meia largura. */
  corpoU: number
  corpoV: number
  franja: number
  borda: number
  /** Ponto no referencial do objeto a partir de (ao longo, atravessado). */
  p: (u: number, v: number) => Ponto
}

function eixoDoTapete(largura: number, altura: number): EixoDoTapete {
  const deitado = largura >= altura
  const comprimento = deitado ? largura : altura
  const lado = deitado ? altura : largura
  const franja = lado * TAPETE_DE_CIMA.franja
  return {
    corpoU: comprimento / 2 - franja,
    corpoV: lado / 2,
    franja,
    borda: lado * TAPETE_DE_CIMA.borda,
    p: (u, v) => (deitado ? { x: u, y: v } : { x: v, y: u }),
  }
}

/** O eixo do tapete redondo: x ao longo, y atravessado, sem franja (só para o losango). */
const EIXO_SEM_GIRO: Pick<EixoDoTapete, 'p'> = { p: (u, v) => ({ x: u, y: v }) }

function retanguloUV(e: Pick<EixoDoTapete, 'p'>, u: number, v: number): Ponto[] {
  return [e.p(-u, -v), e.p(u, -v), e.p(u, v), e.p(-u, v)]
}

function losangoUV(e: Pick<EixoDoTapete, 'p'>, u: number, v: number): Ponto[] {
  return [e.p(u, 0), e.p(0, v), e.p(-u, 0), e.p(0, -v)]
}

/** Losango do medalhão e o miolo, nos meios-eixos (ao longo, atravessado) do campo de dentro. */
function medalhaoDoTapete(e: Pick<EixoDoTapete, 'p'>, campoU: number, campoV: number, aoLongo: number, atravessado: number): { fora: Ponto[]; miolo: Ponto[] } {
  const u = campoU * aoLongo
  const v = campoV * atravessado
  return { fora: losangoUV(e, u, v), miolo: losangoUV(e, u * TAPETE_DE_CIMA.miolo, v * TAPETE_DE_CIMA.miolo) }
}

/**
 * Silhueta do tapete (o que leva o fundo e o fio de fora): de cima, o corpo
 * sem a franja (a franja é vazada, o chão aparece entre os fios, como na cerca)
 * ou a elipse do redondo; de lado, a faixa deitada. `null` = tamanho não desenhável.
 */
export function contornoDoTapete(forma: FormaDoTapete, largura: number, altura: number, vista: VistaMobilia): Ponto[] | null {
  if (!tamanhoDesenhavel(largura, altura)) return null
  if (vista === 'lado') {
    const corpo = largura / 2 - (forma === 'retangular' ? largura * TAPETE_DE_LADO.franja : 0)
    const topo = naAltura(altura, TAPETE_DE_LADO.topo)
    return [
      { x: -corpo, y: topo },
      { x: corpo, y: topo },
      { x: corpo, y: altura / 2 },
      { x: -corpo, y: altura / 2 },
    ]
  }
  if (forma === 'redondo') return pontosDaElipse(largura, altura)
  const e = eixoDoTapete(largura, altura)
  return retanguloUV(e, e.corpoU, e.corpoV)
}

/**
 * Uma área do desenho que leva cor própria: no tapete, a borda e o medalhão
 * (`'escuro'`, a "Cor" mais escura); na cama, o travesseiro e o cobertor. Um
 * anel vem num polígono só, com o buraco dentro (`anel`).
 */
export interface RegiaoDoMovel {
  pontos: Ponto[]
  tom: 'escuro' | 'travesseiro' | 'cobertor'
}

/**
 * Áreas de tecido da cama, sobre os MESMOS traços de hoje (o retângulo do
 * travesseiro e a dobra): o travesseiro é o retângulo dele; o cobertor vai da
 * dobra ao pé, recuado `BEIRA_DA_MOLDURA` nos lados e no pé (a madeira fica à
 * vista). Só entra a área que tem cor própria — sem elas a cama sai pixel a
 * pixel como hoje. Tamanho não desenhável não tem área.
 */
export function regioesDaCama(largura: number, altura: number, comTravesseiro: boolean, comCobertor: boolean): RegiaoDoMovel[] {
  if (!tamanhoDesenhavel(largura, altura)) return []
  const meiaLargura = largura / 2
  const meiaAltura = altura / 2
  const menorLado = Math.min(largura, altura)
  const recuo = menorLado * RECUO_TRAVESSEIRO
  const topoDoTravesseiro = -meiaAltura + recuo
  const dobra = -meiaAltura + altura * DOBRA_DA_COBERTA
  const beira = menorLado * BEIRA_DA_MOLDURA
  const regioes: RegiaoDoMovel[] = []
  if (comCobertor) {
    regioes.push({ pontos: retanguloXY(-meiaLargura + beira, dobra, meiaLargura - beira, meiaAltura - beira), tom: 'cobertor' })
  }
  if (comTravesseiro) {
    regioes.push({
      pontos: retanguloXY(-meiaLargura + recuo, topoDoTravesseiro, meiaLargura - recuo, topoDoTravesseiro + altura * ALTURA_TRAVESSEIRO),
      tom: 'travesseiro',
    })
  }
  return regioes
}

/** Os quatro cantos de um retângulo alinhado aos eixos, no sentido horário a partir do de cima à esquerda. */
function retanguloXY(esquerda: number, topo: number, direita: number, base: number): Ponto[] {
  return [
    { x: esquerda, y: topo },
    { x: direita, y: topo },
    { x: direita, y: base },
    { x: esquerda, y: base },
  ]
}

/**
 * Anel num polígono só: a volta de fora num sentido e a de dentro no outro,
 * ligadas por uma ponte. O Pixi (earcut) fura o meio sem `cut()`.
 */
function anel(fora: readonly Ponto[], dentro: readonly Ponto[]): Ponto[] {
  return [...fora, fora[0], dentro[0], ...[...dentro].reverse().slice(0, -1), dentro[0]]
}

/**
 * O tapete visto de cima ou de lado: as áreas em tom escuro (o anel da borda e
 * o losango do medalhão; de lado, as duas tiras da borda vista de quina) e os
 * traços do glifo (a beira de dentro da borda, o losango, o miolo e a franja —
 * 12 fios em cada ponta curta do retangular; o redondo não tem franja).
 * Tamanho não desenhável, ou pequeno demais para caber a borda, não tem desenho.
 */
export function desenhoDoTapete(forma: FormaDoTapete, largura: number, altura: number, vista: VistaMobilia): { regioes: RegiaoDoMovel[]; tracos: TracoDoGlifo[] } {
  if (!tamanhoDesenhavel(largura, altura)) return { regioes: [], tracos: [] }
  if (vista === 'lado') return tapeteDeLado(forma, largura, altura)
  return forma === 'redondo' ? tapeteRedondo(largura, altura) : tapeteRetangular(largura, altura)
}

function tapeteRedondo(largura: number, altura: number): { regioes: RegiaoDoMovel[]; tracos: TracoDoGlifo[] } {
  const borda = Math.min(largura, altura) * TAPETE_REDONDO.borda
  const campoU = largura / 2 - borda
  const campoV = altura / 2 - borda
  if (campoU <= 0 || campoV <= 0) return { regioes: [], tracos: [] }
  const dentro = pontosDaElipse(campoU * 2, campoV * 2)
  const { fora, miolo } = medalhaoDoTapete(EIXO_SEM_GIRO, campoU, campoV, TAPETE_REDONDO.medalhao, TAPETE_REDONDO.medalhao)
  return {
    regioes: [
      { pontos: anel(pontosDaElipse(largura, altura), dentro), tom: 'escuro' },
      { pontos: fora, tom: 'escuro' },
    ],
    tracos: [...contorno(dentro), ...contorno(fora), ...contorno(miolo)],
  }
}

function tapeteRetangular(largura: number, altura: number): { regioes: RegiaoDoMovel[]; tracos: TracoDoGlifo[] } {
  const e = eixoDoTapete(largura, altura)
  const campoU = e.corpoU - e.borda
  const campoV = e.corpoV - e.borda
  if (campoU <= 0 || campoV <= 0) return { regioes: [], tracos: [] }
  const campo = retanguloUV(e, campoU, campoV)
  const { fora, miolo } = medalhaoDoTapete(e, campoU, campoV, TAPETE_DE_CIMA.medalhaoAoLongo, TAPETE_DE_CIMA.medalhaoAtravessado)
  const franja: TracoDoGlifo[] = []
  const passo = (2 * e.corpoV) / TAPETE_DE_CIMA.fios
  for (let i = 0; i < TAPETE_DE_CIMA.fios; i += 1) {
    const v = -e.corpoV + (i + 0.5) * passo
    for (const ponta of [-1, 1]) {
      const a = e.p(ponta * e.corpoU, v)
      const b = e.p(ponta * (e.corpoU + e.franja), v)
      franja.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y })
    }
  }
  return {
    regioes: [
      { pontos: anel(retanguloUV(e, e.corpoU, e.corpoV), campo), tom: 'escuro' },
      { pontos: fora, tom: 'escuro' },
    ],
    tracos: [...contorno(campo), ...contorno(fora), ...contorno(miolo), ...franja],
  }
}

/** De lado: a faixa no chão, a borda vista de quina nas duas pontas e, no retangular, os fios caindo até o chão. */
function tapeteDeLado(forma: FormaDoTapete, largura: number, altura: number): { regioes: RegiaoDoMovel[]; tracos: TracoDoGlifo[] } {
  const franja = forma === 'retangular' ? largura * TAPETE_DE_LADO.franja : 0
  const corpo = largura / 2 - franja
  const dentro = corpo - largura * TAPETE_DE_LADO.borda
  if (dentro <= 0) return { regioes: [], tracos: [] }
  const topo = naAltura(altura, TAPETE_DE_LADO.topo)
  const chao = altura / 2
  const regioes: RegiaoDoMovel[] = []
  const tracos: TracoDoGlifo[] = []
  for (const ponta of [-1, 1]) {
    regioes.push({
      pontos: [
        { x: ponta * corpo, y: topo },
        { x: ponta * dentro, y: topo },
        { x: ponta * dentro, y: chao },
        { x: ponta * corpo, y: chao },
      ],
      tom: 'escuro',
    })
    tracos.push({ x1: ponta * dentro, y1: topo, x2: ponta * dentro, y2: chao })
    if (franja > 0) {
      tracos.push({ x1: ponta * corpo, y1: naAltura(altura, TAPETE_DE_LADO.fioDeCima), x2: ponta * (largura / 2), y2: chao })
      tracos.push({ x1: ponta * corpo, y1: naAltura(altura, TAPETE_DE_LADO.fioDeBaixo), x2: ponta * (corpo + franja * TAPETE_DE_LADO.pontaDoFioDeBaixo), y2: chao })
    }
  }
  return { regioes, tracos }
}

/** Cadeira de lado: a linha de baixo do assento, de onde as pernas descem. */
function baseDoAssento(altura: number): number {
  return -altura / 2 + altura * TOPO_DO_ASSENTO + altura * ESPESSURA_DO_ASSENTO
}

/** Baú de lado: a costura entre a tampa em arco e o corpo. */
function costuraDoBau(altura: number): number {
  return -altura / 2 + altura * ALTURA_DA_TAMPA_DE_LADO
}

/** Linha de lado a lado na fração `fracao` da altura. */
function deLadoALado(largura: number, altura: number, fracao: number): TracoDoGlifo {
  const y = naAltura(altura, fracao)
  return { x1: -largura / 2, y1: y, x2: largura / 2, y2: y }
}

/** Aparador de lado: o meio do corpo (o tampo sobra dos lados) e onde o tampo acaba. */
function corpoDoAparador(largura: number, altura: number): { meioCorpo: number; baseDoTampo: number } {
  return {
    meioCorpo: largura / 2 - largura * APARADOR_DE_LADO.sobraDoTampo,
    baseDoTampo: naAltura(altura, APARADOR_DE_LADO.baseDoTampo),
  }
}

/**
 * A silhueta de LADO (centro na origem, sem giro, sentido horário da tela), que
 * toma o lugar do retângulo:
 * - cadeira: o perfil em L — o encosto sobe na ponta esquerda até o topo e o
 *   assento atravessa a largura; as pernas ficam no glifo (`tracosDoGlifo`),
 *   descendo do assento até o chão;
 * - baú: o corpo embaixo e a tampa em meio arco em cima, do canto de uma parede
 *   ao da outra, com o alto no meio do topo;
 * - armário de cozinha: o retângulo (a frente é reta; o desenho está no glifo);
 * - aparador: o tampo em cima, mais largo que o corpo, que desce até o chão;
 * - fogueira: só as pedras, quatro domos sobre uma faixa baixa; o resto do
 *   retângulo fica sem fundo (a chama sobe sobre o chão);
 * - tapete: a faixa deitada no chão, embaixo do objeto (`contornoDoTapete`,
 *   na `forma` dele; o retangular recua a franja nas pontas).
 * Tipo sem vista ou tamanho não desenhável devolve `null` (vale o retângulo).
 */
export function contornoDeLado(
  tipo: TipoMobilia | undefined,
  largura: number,
  altura: number,
  forma: FormaDoTapete = 'retangular',
): { x: number; y: number }[] | null {
  if (!aceitaVista(tipo) || !tamanhoDesenhavel(largura, altura)) return null
  const meiaLargura = largura / 2
  const meiaAltura = altura / 2
  switch (tipo) {
    case 'tapete':
      return contornoDoTapete(forma, largura, altura, 'lado')
    case 'fogueira':
      return contornoDaFogueiraDeLado(largura, altura)
    case 'armario':
      return [
        { x: -meiaLargura, y: -meiaAltura },
        { x: meiaLargura, y: -meiaAltura },
        { x: meiaLargura, y: meiaAltura },
        { x: -meiaLargura, y: meiaAltura },
      ]
    case 'aparador': {
      const { meioCorpo, baseDoTampo } = corpoDoAparador(largura, altura)
      return [
        { x: -meiaLargura, y: -meiaAltura },
        { x: meiaLargura, y: -meiaAltura },
        { x: meiaLargura, y: baseDoTampo },
        { x: meioCorpo, y: baseDoTampo },
        { x: meioCorpo, y: meiaAltura },
        { x: -meioCorpo, y: meiaAltura },
        { x: -meioCorpo, y: baseDoTampo },
        { x: -meiaLargura, y: baseDoTampo },
      ]
    }
    case 'cadeira': {
      const fimDoEncosto = -meiaLargura + largura * ESPESSURA_DO_ENCOSTO
      const topoDoAssento = -meiaAltura + altura * TOPO_DO_ASSENTO
      const base = baseDoAssento(altura)
      return [
        { x: -meiaLargura, y: -meiaAltura },
        { x: fimDoEncosto, y: -meiaAltura },
        { x: fimDoEncosto, y: topoDoAssento },
        { x: meiaLargura, y: topoDoAssento },
        { x: meiaLargura, y: base },
        { x: -meiaLargura, y: base },
      ]
    }
    case 'bau': {
      const costura = costuraDoBau(altura)
      // Meia elipse: da parede esquerda (na costura) sobe até o meio do topo e desce à parede direita.
      const raio = costura + meiaAltura
      const arco: { x: number; y: number }[] = []
      for (let k = 0; k <= LADOS_DO_ARCO; k += 1) {
        const angulo = Math.PI + (Math.PI * k) / LADOS_DO_ARCO
        arco.push({ x: meiaLargura * Math.cos(angulo), y: costura + raio * Math.sin(angulo) })
      }
      return [{ x: -meiaLargura, y: meiaAltura }, ...arco, { x: meiaLargura, y: meiaAltura }]
    }
    case 'barraca':
    case 'carroca':
      return contornoDaPecaNovaDeLado(largura, altura)
  }
}

/**
 * O glifo de LADO: as duas pernas da cadeira; a costura entre a tampa e o corpo
 * do baú; a frente do armário de cozinha (`ARMARIO_DE_LADO`) e a do aparador
 * (`APARADOR_DE_LADO`); a lenha em X da fogueira (`FOGUEIRA_DE_LADO`); a
 * borda de quina e os fios do tapete (`desenhoDoTapete`).
 */
function tracosDeLado(tipo: TipoComVista, largura: number, altura: number, forma: FormaDoTapete): TracoDoGlifo[] {
  const meiaLargura = largura / 2
  const meiaAltura = altura / 2
  switch (tipo) {
    case 'barraca':
    case 'carroca':
      return tracosDaPecaNova(tipo, largura, altura, true)
    case 'tapete':
      return desenhoDoTapete(forma, largura, altura, 'lado').tracos
    case 'fogueira':
      return tracosDaFogueiraDeLado(largura, altura)
    case 'armario':
      return tracosDoArmarioDeLado(largura, altura)
    case 'aparador': {
      const { meioCorpo, baseDoTampo } = corpoDoAparador(largura, altura)
      const rodape = naAltura(altura, APARADOR_DE_LADO.rodape)
      const topoDoPuxador = naAltura(altura, APARADOR_DE_LADO.topoDoPuxador)
      const baseDoPuxador = naAltura(altura, APARADOR_DE_LADO.baseDoPuxador)
      const xDoPuxador = largura * APARADOR_DE_LADO.xDoPuxador
      return [
        { x1: 0, y1: baseDoTampo, x2: 0, y2: rodape },
        { x1: -meioCorpo, y1: rodape, x2: meioCorpo, y2: rodape },
        { x1: -xDoPuxador, y1: topoDoPuxador, x2: -xDoPuxador, y2: baseDoPuxador },
        { x1: xDoPuxador, y1: topoDoPuxador, x2: xDoPuxador, y2: baseDoPuxador },
      ]
    }
    case 'cadeira': {
      const base = baseDoAssento(altura)
      // Cada perna no meio da grossura do encosto, recuada da ponta do assento.
      const recuoDaPerna = (largura * ESPESSURA_DO_ENCOSTO) / 2
      return [
        { x1: -meiaLargura + recuoDaPerna, y1: base, x2: -meiaLargura + recuoDaPerna, y2: meiaAltura },
        { x1: meiaLargura - recuoDaPerna, y1: base, x2: meiaLargura - recuoDaPerna, y2: meiaAltura },
      ]
    }
    case 'bau': {
      const costura = costuraDoBau(altura)
      return [{ x1: -meiaLargura, y1: costura, x2: meiaLargura, y2: costura }]
    }
  }
}

/** Armário de cozinha de lado: 12 traços, de cima para baixo (`ARMARIO_DE_LADO`). */
function tracosDoArmarioDeLado(largura: number, altura: number): TracoDoGlifo[] {
  const a = ARMARIO_DE_LADO
  const xDaPortinha = largura * a.xDaPortinha
  const xDoNicho = largura * a.xDoNicho
  const xDoPuxador = largura * a.xDoPuxador
  const fimDoArmarioDeCima = naAltura(altura, a.fimDoArmarioDeCima)
  const bancada = naAltura(altura, a.bancada)
  const puxador = (fracao: number): TracoDoGlifo => {
    const y = naAltura(altura, fracao)
    return { x1: -xDoPuxador, y1: y, x2: xDoPuxador, y2: y }
  }
  return [
    ...retangulo(-xDaPortinha, naAltura(altura, a.topoDaPortinha), xDaPortinha, naAltura(altura, a.baseDaPortinha)),
    deLadoALado(largura, altura, a.fimDoArmarioDeCima),
    { x1: -xDoNicho, y1: fimDoArmarioDeCima, x2: -xDoNicho, y2: bancada },
    { x1: xDoNicho, y1: fimDoArmarioDeCima, x2: xDoNicho, y2: bancada },
    deLadoALado(largura, altura, a.bancada),
    deLadoALado(largura, altura, a.divisaoDasGavetas),
    puxador(a.puxadorDeCima),
    puxador(a.puxadorDeBaixo),
    deLadoALado(largura, altura, a.rodape),
  ]
}

/**
 * Os traços finos que dizem o que o móvel é, dentro do retângulo `largura` x
 * `altura` (centro na origem, "cima" = cabeceira/tampa/encosto antes do giro):
 * - barril: a borda da tampa, uma elipse menor no meio da silhueta redonda;
 * - caixa: o X das ripas, de canto a canto;
 * - baú: a linha da tampa e o fecho no meio dela;
 * - catre (a cama): travesseiro na cabeceira e a dobra da coberta;
 * - mesa: o tampo, um retângulo recuado;
 * - cadeira: o encosto, uma faixa em cima;
 * - cerca: mourões redondos a cada ~1 casa ligados por um fio
 *   (`tracosDaCerca`), que se repartem quando o mestre estica o trecho;
 *   com `voltaDaCerca` (graus, `Prop.mobiliaCurva`), pelo arco;
 * - armário de cozinha: o degrau no meio (a frente do armário de cima) e dois
 *   puxadores curtos subindo da frente;
 * - aparador: a borda do tampo, baixa, e o encontro das portas descendo dela;
 * - fogueira: a roda de pedras (a borda de dentro e as juntas) e a lenha em X;
 *   a chama é animada, numa camada à parte (`pixi/chamasDasFogueiras.ts`);
 * - tapete: a beira de dentro da borda, o losango do medalhão com o miolo e,
 *   no retangular (`forma`), a franja nas pontas curtas (`desenhoDoTapete`).
 * Na vista de lado (só nos tipos com vista), o glifo é o de lado
 * (`tracosDeLado`); nos outros tipos a vista não muda nada.
 * Tamanho não desenhável (zero, negativo, não finito) não tem traço, nem tipo
 * desconhecido (arquivo de uma versão futura que escapou da leitura): lista
 * vazia em vez de derrubar o desenho.
 */
export function tracosDoGlifo(
  tipo: TipoMobilia,
  largura: number,
  altura: number,
  vista: VistaMobilia = 'frente',
  voltaDaCerca = 0,
  forma: FormaDoTapete = 'retangular',
  /** Só nos troncos e no feno: a forma (0 a de partida, 1 a outra; `varianteDaPilha`). */
  variante = 0,
  /** Só no muro de fogo: o traço do mestre (`Prop.tracado`); ausente = a reta pelo meio. */
  tracado?: Prop['tracado'],
): TracoDoGlifo[] {
  if (!tamanhoDesenhavel(largura, altura)) return []
  // O muro de fogo (15/11/2026): o provisório é o contorno da faixa em volta do traço.
  if (ehObjetoTracado(tipo)) return tracosDoMuroDeFogo(largura, altura, tracado)
  if (vista === 'lado' && aceitaVista(tipo)) return tracosDeLado(tipo, largura, altura, forma)
  // A sebe (MT5) tem a geometria da cerca: o provisório é a faixa dela, reta ou dobrada no arco.
  if (tipo === 'sebe') return contorno(contornoDaCerca(largura, altura, voltaDaCerca))
  if (ehPecaNova(tipo)) return tracosDaPecaNova(tipo, largura, altura, false, variante)
  const meiaLargura = largura / 2
  const meiaAltura = altura / 2
  const menorLado = Math.min(largura, altura)
  switch (tipo) {
    case 'barril':
      return contorno(pontosDaElipse(largura * TAMPA_DO_BARRIL, altura * TAMPA_DO_BARRIL, LADOS_DA_TAMPA))
    case 'caixa':
      return [
        { x1: -meiaLargura, y1: -meiaAltura, x2: meiaLargura, y2: meiaAltura },
        { x1: meiaLargura, y1: -meiaAltura, x2: -meiaLargura, y2: meiaAltura },
      ]
    case 'cadeira': {
      const encosto = -meiaAltura + altura * FIM_DO_ENCOSTO
      return [{ x1: -meiaLargura, y1: encosto, x2: meiaLargura, y2: encosto }]
    }
    case 'catre': {
      const recuo = menorLado * RECUO_TRAVESSEIRO
      const topoDoTravesseiro = -meiaAltura + recuo
      const dobra = -meiaAltura + altura * DOBRA_DA_COBERTA
      return [
        ...retangulo(-meiaLargura + recuo, topoDoTravesseiro, meiaLargura - recuo, topoDoTravesseiro + altura * ALTURA_TRAVESSEIRO),
        { x1: -meiaLargura, y1: dobra, x2: meiaLargura, y2: dobra },
      ]
    }
    case 'mesa': {
      const recuo = menorLado * RECUO_TAMPO
      return retangulo(-meiaLargura + recuo, -meiaAltura + recuo, meiaLargura - recuo, meiaAltura - recuo)
    }
    case 'bau': {
      const tampa = -meiaAltura + altura * LINHA_DA_TAMPA
      return [
        { x1: -meiaLargura, y1: tampa, x2: meiaLargura, y2: tampa },
        { x1: 0, y1: tampa, x2: 0, y2: tampa + altura * FECHO_DO_BAU },
      ]
    }
    case 'cerca':
      return tracosDaCerca(largura, altura, voltaDaCerca)
    case 'armario': {
      const degrau = deLadoALado(largura, altura, ARMARIO_DE_CIMA.degrau)
      const pontaDoPuxador = naAltura(altura, ARMARIO_DE_CIMA.pontaDoPuxador)
      const xDoPuxador = largura * ARMARIO_DE_CIMA.xDoPuxador
      return [
        degrau,
        { x1: -xDoPuxador, y1: meiaAltura, x2: -xDoPuxador, y2: pontaDoPuxador },
        { x1: xDoPuxador, y1: meiaAltura, x2: xDoPuxador, y2: pontaDoPuxador },
      ]
    }
    case 'aparador': {
      const frente = deLadoALado(largura, altura, APARADOR_DE_CIMA.frente)
      return [frente, { x1: 0, y1: frente.y1, x2: 0, y2: meiaAltura }]
    }
    case 'fogueira':
      return tracosDaFogueira(largura, altura)
    case 'tapete':
      return desenhoDoTapete(forma, largura, altura, 'frente').tracos
    default:
      return []
  }
}
