import { Container, Graphics, type Ticker } from 'pixi.js'
import { drawPropSilhouettes } from '../pixi/drawPropSilhouettes'
import type { PropLooksRenderer } from '../pixi/drawPropLooks'
import { assinarPoses, poseDaPeca, propDaPose, temPecaViva, type PoseDaPeca } from '../lib/canhao/pecaViva'
import type { ResolverDeImagem } from '../lib/midia'
import { acompanharEstatuas, avancarDeslizes, criarRastroDasEstatuas, curvaDePeso, deslizeQueAFichaAcompanha, DESLIZE_DA_ESTATUA_MS, posicaoNoDeslize, type PontoDoDeslize, type RastroDasEstatuas } from '../puzzles/estatuas/deslizeDaEstatua'
import { TIPOS_DE_MARCA } from '../puzzles/estatuas/estatuasQueAndam'
import { tocarEmpurraoNoMapa } from '../puzzles/estatuas/somDasEstatuas'
import type { MapData, Prop } from '../types/map'

/**
 * ESTÁTUAS NO MAPA, a tela do jogador (01/12): a estátua empurrada desliza até
 * a casa nova (`puzzles/estatuas/deslizeDaEstatua.ts`). As silhuetas dos
 * objetos moram num `Graphics` só, então a que desliza sai dele enquanto anda
 * e vai para um nó próprio (silhueta, imagem e rótulo, desenhados UMA vez na
 * casa nova), e o relógio só mexe na posição desse nó. Parada, nada roda: o
 * relógio entra no primeiro quadro do deslize e sai no último. Quando chega,
 * o nó some e a estátua volta ao desenho de todos (`aoChegar`, um redesenho).
 *
 * O CANHÃO QUE MIRA OU ATIRA (26/12/2026) mora num nó do mesmo jeito: ele vira para a mira, recua e volta, e só a pose do nó
 * muda (`lib/canhao/pecaViva.ts`). Sem ninguém no canhão, nada roda.
 */
export interface VistaDoDeslize {
  escala: number
  resolucao: number
  vistaDosMoveis: MapData['vistaDosMoveis']
  grade: number
  imagemDaMesa?: ResolverDeImagem
}

export interface EstatuaDesenhada {
  id: string
  x: number
  y: number
  passouMs: number
  tela: { x: number; y: number; w: number; h: number }
}

interface NoQueDesliza {
  no: Container
  silhueta: Graphics
  imagens: Container
  rotulos: Container
  looks: PropLooksRenderer
  /** O meio da peça, em volta do qual o canhão vira. */
  meio: PontoDoDeslize
}

export interface EstatuasDeslizando {
  readonly rastro: RastroDasEstatuas
  /**
   * Um redesenho dos objetos: as estátuas (`Prop.empurravel`, ou a que andava
   * até a galeria resolver) como estão agora. Começa o deslize da que andou
   * uma casa e toca o arrasto. Devolve quem está deslizando (fica fora do desenho de todos).
   */
  acompanhar(props: readonly Prop[], mapaId: string, grade: number, animar: boolean): ReadonlySet<string>
  /** Desenha as que deslizam, cada uma no nó dela, filho de `pai(prop)` (o nó das imagens da camada do objeto). */
  desenhar(props: readonly Prop[], pai: (prop: Prop) => Container, vista: VistaDoDeslize): void
  /** A curva da ficha que deu este passo: a da pedra, se ela empurra ou puxa uma estátua que começou a deslizar. */
  curvaDaFicha(de: PontoDoDeslize | null, para: PontoDoDeslize, grade: number): ((t: number) => number) | undefined
  /**
   * O GRÁFICO DO MOVIMENTO (e2e, pela sonda): onde cada uma que desliza está
   * DESENHADA agora (a casa nova mais o desvio do nó, px de mundo), há quanto
   * tempo o deslize começou e a caixa dela na tela (px CSS).
   */
  desenhadas(): EstatuaDesenhada[]
  destruir(): void
}

export interface OpcoesDoDeslize {
  ticker: Pick<Ticker, 'add' | 'remove'>
  criarLooks: () => PropLooksRenderer
  /** Alguma chegou: o desenho de todos a põe de volta. */
  aoChegar: () => void
  agora?: () => number
}

const NENHUMA: ReadonlySet<string> = new Set()
const MARCAS = new Set(TIPOS_DE_MARCA)

/** A casa (coluna, linha) de um ponto, para achar a marca embaixo da estátua. */
const casa = (x: number, y: number, grade: number): string => `${Math.floor(x / grade)},${Math.floor(y / grade)}`

export function criarEstatuasDeslizando(opcoes: OpcoesDoDeslize): EstatuasDeslizando {
  const agora = opcoes.agora ?? (() => performance.now())
  const rastro = criarRastroDasEstatuas()
  const nos = new Map<string, NoQueDesliza>()
  let deslizando: ReadonlySet<string> = NENHUMA
  let noRelogio = false

  /** Só o desenho vira e recua: o nome da peça fica no lugar. */
  function posar({ silhueta, imagens, meio }: NoQueDesliza, { giro, dx, dy }: PoseDaPeca): void {
    for (const no of [silhueta, imagens]) {
      no.pivot.set(meio.x, meio.y)
      no.rotation = giro
      no.position.set(meio.x + dx, meio.y + dy)
    }
  }

  const soltarPoses = assinarPoses((id, pose, mudouALista) => {
    const no = nos.get(id)
    if (pose !== null && no !== undefined) posar(no, pose)
    if (mudouALista) opcoes.aoChegar()
  })

  /** Quem fica fora do desenho de todos agora: a estátua que desliza e o canhão vivo. Os outros soltam o nó. */
  function separar(props: readonly Prop[]): ReadonlySet<string> {
    const vivas = temPecaViva() ? props.filter((p) => poseDaPeca(p.id) !== undefined).map((p) => p.id) : []
    deslizando = rastro.deslizes.size + vivas.length === 0 ? NENHUMA : new Set([...rastro.deslizes.keys(), ...vivas])
    for (const id of [...nos.keys()]) if (!deslizando.has(id)) soltarNo(id)
    return deslizando
  }

  function soltarNo(id: string): void {
    const no = nos.get(id)
    if (no === undefined) return
    nos.delete(id)
    no.looks.destruir()
    no.no.destroy({ children: true })
  }

  const quadro = (): void => {
    const { emCurso, chegaram } = avancarDeslizes(rastro, agora())
    for (const { id, dx, dy } of emCurso) nos.get(id)?.no.position.set(dx, dy)
    if (chegaram.length > 0) {
      for (const id of chegaram) soltarNo(id)
      deslizando = rastro.deslizes.size === 0 ? NENHUMA : new Set(rastro.deslizes.keys())
      opcoes.aoChegar()
    }
    if (rastro.deslizes.size === 0 && noRelogio) {
      opcoes.ticker.remove(quadro)
      noRelogio = false
    }
  }

  return {
    rastro,
    acompanhar(props, mapaId, grade, animar) {
      const estatuas = props.filter((p) => p.empurravel !== undefined || rastro.posicoes.has(p.id))
      if (estatuas.length === 0 && rastro.posicoes.size === 0 && rastro.mapaId === mapaId) return separar(props)
      const andaram: Prop[] = []
      const comecaram = acompanharEstatuas(rastro, estatuas, {
        grade,
        mapaId,
        agora: agora(),
        animar: (id) => {
          const prop = estatuas.find((p) => p.id === id)
          if (prop !== undefined) andaram.push(prop)
          return animar
        },
      })
      // O arrasto toca em todo passo de uma casa (com movimento reduzido também: a estátua pula, o som conta o que houve).
      if (andaram.length > 0) {
        const marcas = new Set(props.filter((p) => p.mobilia !== undefined && MARCAS.has(p.mobilia)).map((p) => casa(p.x, p.y, grade)))
        tocarEmpurraoNoMapa(andaram.some((p) => marcas.has(casa(p.x, p.y, grade))), DESLIZE_DA_ESTATUA_MS / 1000)
      }
      // Quem parou de deslizar sem chegar (trocou de cena, pulou pela mão do mestre) solta o nó.
      separar(props)
      if (comecaram.length > 0 && !noRelogio) {
        opcoes.ticker.add(quadro)
        noRelogio = true
      }
      return deslizando
    },
    desenhar(props, pai, vista) {
      for (const parada of props) {
        const pose = poseDaPeca(parada.id)
        const prop = propDaPose(parada, pose)
        let no = nos.get(prop.id)
        if (no === undefined) {
          const raiz = new Container()
          raiz.label = 'estatua-deslizando'
          raiz.eventMode = 'none'
          const silhueta = new Graphics()
          const imagens = new Container()
          const rotulos = new Container()
          raiz.addChild(silhueta, imagens, rotulos)
          no = { no: raiz, silhueta, imagens, rotulos, looks: opcoes.criarLooks(), meio: { x: prop.x, y: prop.y } }
          nos.set(prop.id, no)
        }
        no.meio = { x: prop.x, y: prop.y }
        const alvo = pai(prop)
        // Por cima dos outros objetos da camada: é ela que anda.
        if (no.no.parent !== alvo || alvo.getChildIndex(no.no) !== alvo.children.length - 1) alvo.addChild(no.no)
        const comSilhueta = prop.item?.imagem === undefined
        drawPropSilhouettes(no.silhueta, comSilhueta ? [prop] : [], vista.escala, vista.resolucao, vista.vistaDosMoveis, vista.grade)
        no.looks.draw(no.imagens, no.rotulos, [prop], vista.grade, vista.escala, vista.imagemDaMesa)
        // Já no lugar deste instante: o primeiro quadro do relógio não pode mostrá-la na casa nova.
        const deslize = rastro.deslizes.get(prop.id)
        if (deslize !== undefined) {
          const onde = posicaoNoDeslize(deslize, agora())
          no.no.position.set(onde.x - deslize.para.x, onde.y - deslize.para.y)
        }
        if (pose !== undefined) posar(no, pose)
      }
    },
    curvaDaFicha(de, para, grade) {
      return deslizeQueAFichaAcompanha(rastro, de, para, grade) === null ? undefined : curvaDePeso
    },
    desenhadas() {
      const saida: EstatuaDesenhada[] = []
      for (const [id, { no }] of nos) {
        const deslize = rastro.deslizes.get(id)
        if (deslize === undefined) continue
        const caixa = no.getBounds()
        saida.push({ id, x: deslize.para.x + no.position.x, y: deslize.para.y + no.position.y, passouMs: agora() - deslize.inicio, tela: { x: caixa.x, y: caixa.y, w: caixa.width, h: caixa.height } })
      }
      return saida
    },
    destruir() {
      soltarPoses()
      if (noRelogio) opcoes.ticker.remove(quadro)
      noRelogio = false
      for (const id of [...nos.keys()]) soltarNo(id)
      rastro.deslizes.clear()
    },
  }
}
