import { Graphics } from 'pixi.js'
import type { Pin, Prop, RegionPoint } from '../types/map'
import { escalaDoPino, SELO_MEIA_DIAGONAL } from '../lib/pins'
import { type MapaDoTopo, topoDoObjeto } from '../regras/topoDoObjeto'
import { desenharCofreAberto, ehCofreAberto } from './cofresAbertos'
import { desenharSeloDoObjeto, SELO_DO_OBJETO_MEIA_DIAGONAL } from './drawPins'

/*
 * O SELO DO OBJETO QUE ABRE na tela do jogador (pedido de 16/11/2026: "tem que
 * ter um indicativo que dá para fazer o minigame"). Baú, caixa e barril com o
 * minigame ligado e ainda fechados chegam no recorte com `abrivel: 'fechado'`
 * (`lib/conteudoDoObjeto.ts`); o selo vai em cima deles, mas só onde o jogador
 * enxerga AGORA: o objeto lembrado na névoa pode ter sido aberto por outro e
 * o selo mentiria. Aberto, o recorte troca para `'aberto'` e o selo some; no cofre
 * (23/12/2026) fica a porta aberta (`cofresAbertos.ts`), na mesma camada.
 */

/** Entre a ponta do selo e o desenho do objeto, e entre os dois selos do mesmo objeto, em px de mundo. */
const FOLGA_DO_SELO = 2

/** O que a conta do lugar lê da cena: o que sobe cada peça na vista 3/4 e os pinos, para achar quem já tem o selo de um jogo. */
export interface CenaDosSelos extends MapaDoTopo {
  readonly pinos: readonly Pick<Pin, 'objetoId' | 'escala'>[]
}

export interface SeloDoObjeto {
  id: string
  x: number
  y: number
}

/** Os cofres abertos com o meio na visão de agora: o lembrado na névoa pode ter sido fechado de novo. */
export function cofresAbertosAVista(props: readonly Prop[], visao: readonly (readonly RegionPoint[])[]): Prop[] {
  return props.filter((prop) => ehCofreAberto(prop) && naVisao(prop, visao))
}

/** O ponto está dentro de algum anel da visão (par-ímpar em cada anel, como a máscara pinta). */
function naVisao(ponto: { x: number; y: number }, visao: readonly (readonly RegionPoint[])[]): boolean {
  return visao.some((anel) => {
    if (anel.length < 3) return false
    let dentro = false
    for (let i = 0, j = anel.length - 1; i < anel.length; j = i, i += 1) {
      const a = anel[i]
      const b = anel[j]
      if (a.y > ponto.y !== b.y > ponto.y && ponto.x < ((b.x - a.x) * (ponto.y - a.y)) / (b.y - a.y) + a.x) dentro = !dentro
    }
    return dentro
  })
}

/**
 * Onde vai cada selo: os objetos fechados que se abrem, com o meio na visão de
 * agora, o selo logo acima do desenho (girado) do objeto. `k` é o fator
 * de tela dos pinos (`pinSizeScale`): de longe o selo não vira um ponto.
 */
export function selosDosObjetos(props: readonly Prop[], visao: readonly (readonly RegionPoint[])[], k: number, cena: CenaDosSelos): SeloDoObjeto[] {
  return selosAcimaDosObjetos(
    props.filter((prop) => prop.abrivel === 'fechado' && naVisao(prop, visao)),
    k,
    cena,
  )
}

/**
 * O selo inteiro acima do desenho (girado) de cada objeto dado, sem filtro, e ao
 * lado do selo do jogo quando o objeto também tem um: quem chama escolhe. O jogador passa os `'fechado'` que ele vê agora
 * (`selosDosObjetos`); o editor do mestre (pedido de 21/11/2026: "esse baú tem
 * minigame mas não aparece o ícone do diamante... para mim e para o jogador"),
 * os que o recorte daria como `'fechado'`, no mapa inteiro do piso em edição.
 */
export function selosAcimaDosObjetos(props: readonly Prop[], k: number, cena: CenaDosSelos): SeloDoObjeto[] {
  return props.map((prop) => {
    // O maior dos selos de jogo do objeto (o reduzido, de longe, volta ao tamanho de sempre): o do baú fica à esquerda
    // dele, porque à direita vai o nome que só o mestre lê.
    const jogos = cena.pinos.filter((pino) => pino.objetoId === prop.id).map(escalaDoPino)
    const aoLado = jogos.length === 0 ? 0 : (SELO_MEIA_DIAGONAL * Math.max(1, ...jogos) + SELO_DO_OBJETO_MEIA_DIAGONAL + FOLGA_DO_SELO) * k
    return { id: prop.id, x: prop.x - aoLado, y: topoDoObjeto(prop, cena) - (SELO_DO_OBJETO_MEIA_DIAGONAL + FOLGA_DO_SELO) * k }
  })
}

/** O selo sob o ponto, na roda em volta do losango como ele está desenhado (o de cima vence). `k`: o mesmo do desenho. */
export function seloDoObjetoNoPonto(selos: readonly SeloDoObjeto[], ponto: RegionPoint, k: number): SeloDoObjeto | undefined {
  return selos.filter((selo) => Math.hypot(selo.x - ponto.x, selo.y - ponto.y) <= SELO_DO_OBJETO_MEIA_DIAGONAL * k).at(-1)
}

export interface SelosDosObjetos {
  /** O desenho de todos os selos, num `Graphics` só (posto pela tela na faixa dos pinos). */
  camada: Graphics
  /** Repinta só se mudou o que se vê (lista e tamanho); devolve quantos selos há na tela. `abertos` = os cofres abertos à vista. */
  desenhar: (selos: readonly SeloDoObjeto[], k: number, abertos?: readonly Prop[]) => number
}

export function criarSelosDosObjetos(): SelosDosObjetos {
  const camada = new Graphics()
  camada.label = 'selos-dos-objetos'
  // O toque no objeto e no selo é por conta (`objetoAbrivelAtScreen`); o desenho não pega o ponteiro.
  camada.eventMode = 'none'
  let ultimaChave = ''
  return {
    camada,
    desenhar(selos, k, abertos = []) {
      const chave = `${k}|${selos.map((selo) => `${selo.id}:${selo.x}:${selo.y}`).join(';')}|${abertos.map((p) => `${p.id}:${p.x}:${p.y}:${p.width}:${p.height}:${p.rotation ?? 0}`).join(';')}`
      if (chave === ultimaChave) return selos.length
      ultimaChave = chave
      camada.clear()
      for (const prop of abertos) desenharCofreAberto(camada, prop)
      for (const selo of selos) desenharSeloDoObjeto(camada, selo.x, selo.y, k)
      return selos.length
    },
  }
}
