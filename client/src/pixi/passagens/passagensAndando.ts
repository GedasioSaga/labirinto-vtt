import { Container, Graphics, type Ticker } from 'pixi.js'
import { rotationToRadians } from '../../lib/itemTransform'
import { aberturaEm, acompanharPassagens, criarRastroDasPassagens, type JeitoDaFolha } from '../../lib/abreEFecha/movimento'
import { meioTermoLigado } from '../../lib/estiloDoMapa'
import { saiComTextura } from '../../lib/mobilia/desenhoDoMovel'
import { tresQuartosAtivo } from '../../lib/mobilia/vistaTresQuartos'
import { tocarPassagem } from '../../puzzles/passagem/somDaPassagem'
import { somDaPassagem } from '../../regras/abreEFecha/estado'
import { pecaQueAbre } from '../../regras/abreEFecha/tabela'
import type { MapData, Prop, TipoMobilia } from '../../types/map'
import { moduloDosMoveisCarregado } from '../drawPropSilhouettes'
import { tintaDoDesgaste } from '../moveis/tintaDoDesgaste'
import { comoNoPasso } from './comoNoPasso'

/**
 * A FOLHA QUE ANDA (ideia 8, 26/12/2026): enquanto a grade sobe ou a porta gira, o objeto sai no desenho de todos sem a folha
 * (`comoNoPasso`), e a folha sai aqui, num nó por cima, com a imagem do mesmo raster. Por quadro só mudam posição e giro. Parou, o
 * nó some e a peça volta a ser a imagem inteira da versão dela. O mesmo módulo serve o editor e a página da jogadora.
 */

/** Px de protótipo por casa, e as medidas dos desenhos (`texturas/meioTermo/moveis/`), para o nó casar com a imagem. */
const PROTO = 56
type DesenhoDaFolha =
  | { readonly jeito: 'sobe'; /** A beira de onde a folha sai e até onde vai, em casas do meio da peça. */ readonly beira: number; readonly fim: number; readonly meiaLargura: number; /** A fenda onde a cabeça da grade aparece quando ela está em cima. */ readonly fenda: { readonly y: number; readonly h: number } }
  | { readonly jeito: 'gira'; /** Quanto a dobradiça fica para dentro do canto sudoeste, em px de protótipo. */ readonly recuo: number; readonly giro: number }

const FOLHAS: Readonly<Partial<Record<TipoMobilia, DesenhoDaFolha>>> = {
  portaoComGradeLevadica: { jeito: 'sobe', beira: 0.5, fim: 0.95, meiaLargura: 0.44, fenda: { y: 0.232, h: 0.034 } },
  jaulaDeChao: { jeito: 'gira', recuo: 2.6, giro: (105 * Math.PI) / 180 },
}

/** O ferro da cabeça da grade na fenda: a cor média do PREGO no desenho dela erguida. */
const FERRO_DA_CABECA = 0x5d5f66

interface NoDaFolha {
  readonly no: Container
  readonly mascara: Graphics
  readonly pivo: Container
  readonly corpo: Container
  readonly desenho: Graphics
  readonly cabeca: Graphics
  /** Px de protótipo por px de mundo da imagem colada, na largura e na altura do objeto: a dobradiça sai dela. */
  escalaDaImagem: { readonly x: number; readonly y: number }
  prop: Prop
}

export interface TelaDasPassagens {
  readonly escala: number
  readonly resolucao: number
  readonly vistaDosMoveis: MapData['vistaDosMoveis']
  readonly alfa?: (prop: Prop) => number
}

export interface PassagensAndando {
  /** Compara a vista nova com a de antes, toca o som de quem mudou e devolve quem anda agora. */
  acompanhar(props: readonly Prop[], mapaId: string, animar: boolean, vistaDosMoveis: MapData['vistaDosMoveis']): ReadonlySet<string>
  /** Põe a folha de cada peça que anda no nó de `pai`, já na pose deste instante. */
  desenhar(props: readonly Prop[], pai: (prop: Prop) => Container, tela: TelaDasPassagens): void
  destruir(): void
}

const NINGUEM: ReadonlySet<string> = new Set()

export function criarPassagensAndando(opcoes: { ticker: Pick<Ticker, 'add' | 'remove'>; aoParar: () => void; agora?: () => number }): PassagensAndando {
  const agora = opcoes.agora ?? (() => performance.now())
  const rastro = criarRastroDasPassagens()
  const nos = new Map<string, NoDaFolha>()
  let noRelogio = false

  function soltarNo(id: string): void {
    const no = nos.get(id)
    if (no === undefined) return
    nos.delete(id)
    if (!no.no.destroyed) no.no.destroy({ children: true })
  }

  function posar({ prop, pivo, cabeca, escalaDaImagem }: NoDaFolha): void {
    const m = rastro.andando.get(prop.id)
    const folha = prop.mobilia === undefined ? undefined : FOLHAS[prop.mobilia]
    const peca = pecaQueAbre(prop.mobilia)
    if (m === undefined || folha === undefined || peca === undefined) return
    const abertura = aberturaEm(m, agora())
    if (folha.jeito === 'gira') {
      pivo.pivot.set(folha.recuo * escalaDaImagem.x - prop.width / 2, prop.height / 2 - folha.recuo * escalaDaImagem.y)
      pivo.position.copyFrom(pivo.pivot)
      pivo.rotation = folha.giro * abertura
      return
    }
    pivo.position.set(0, (-(folha.fim - folha.beira) * abertura * prop.height) / peca.altura)
    // A cabeça da grade aponta na fenda do alto quando a folha acaba de subir.
    cabeca.alpha = Math.min(1, Math.max(0, (abertura - 0.72) / 0.2))
  }

  const quadro = (): void => {
    const t = agora()
    const pararam = [...rastro.andando].filter(([, m]) => t - m.inicio >= m.ms).map(([id]) => id)
    for (const id of pararam) rastro.andando.delete(id)
    for (const no of nos.values()) posar(no)
    if (rastro.andando.size === 0 && noRelogio) {
      opcoes.ticker.remove(quadro)
      noRelogio = false
    }
    // O desenho de todos põe a peça inteira de volta antes de o nó sair: sem isso, um quadro sem folha.
    if (pararam.length > 0) {
      opcoes.aoParar()
      for (const id of pararam) soltarNo(id)
    }
  }

  function criarNo(prop: Prop): NoDaFolha {
    const no = new Container()
    no.label = `passagem:${prop.id}`
    no.eventMode = 'none'
    const mascara = new Graphics()
    const pivo = new Container()
    const corpo = new Container()
    const desenho = new Graphics()
    const cabeca = new Graphics()
    cabeca.alpha = 0
    desenho.once('destroyed', () => moduloDosMoveisCarregado()?.rasterDosMoveis().soltarDono(desenho))
    corpo.addChild(desenho)
    pivo.addChild(corpo)
    no.addChild(cabeca, pivo, mascara)
    return { no, mascara, pivo, corpo, desenho, cabeca, escalaDaImagem: { x: 1, y: 1 }, prop }
  }

  /** A beira do vão esconde o que da grade já subiu; a porta que gira não tem máscara. */
  function recortar({ prop, mascara, pivo, cabeca }: NoDaFolha): void {
    const folha = prop.mobilia === undefined ? undefined : FOLHAS[prop.mobilia]
    const peca = pecaQueAbre(prop.mobilia)
    mascara.clear()
    cabeca.clear()
    if (folha?.jeito !== 'sobe' || peca === undefined) {
      pivo.mask = null
      mascara.visible = false
      return
    }
    const [cx, cy] = [prop.width / peca.largura, prop.height / peca.altura]
    mascara.visible = true
    mascara.rect(-(folha.meiaLargura + 0.2) * cx, folha.beira * cy, (folha.meiaLargura + 0.2) * 2 * cx, (folha.fim - folha.beira + 0.3) * cy).fill(0xffffff)
    pivo.mask = mascara
    cabeca.rect(-(folha.meiaLargura - 0.04) * cx, (folha.fenda.y - folha.fenda.h / 2) * cy, (folha.meiaLargura - 0.04) * 2 * cx, folha.fenda.h * cy).fill(FERRO_DA_CABECA)
  }

  function pintar(no: NoDaFolha, tela: TelaDasPassagens): void {
    const modulo = moduloDosMoveisCarregado()
    if (modulo === null || no.desenho.destroyed) return
    const raster = modulo.rasterDosMoveis()
    const { prop, desenho, corpo } = no
    raster.abrirPassada(desenho, () => {
      if (!desenho.destroyed && nos.get(prop.id) === no) pintar(no, tela)
    })
    try {
      const mostrar = raster.imagemParaDesenhar(comoNoPasso(prop), tela.escala, tela.resolucao, undefined, undefined, 'peca:0')?.mostrar ?? null
      desenho.clear()
      if (mostrar === null) return
      raster.marcarColada(mostrar)
      no.escalaDaImagem = { x: prop.width / (mostrar.casasW * PROTO), y: prop.height / (mostrar.casasH * PROTO) }
      const tinta = tintaDoDesgaste(prop)
      for (const ladrilho of mostrar.ladrilhos) {
        const r = modulo.retanguloNoMundo(mostrar, prop.width, prop.height, ladrilho.limites)
        desenho.texture(ladrilho.textura, tinta, r.x, r.y, r.w, r.h)
      }
      // O quarto de volta que a imagem já traz pintado: o nó gira o objeto inteiro.
      corpo.rotation = -rotationToRadians(mostrar.giroPintado)
    } finally {
      raster.fecharPassada()
    }
  }

  const jeitoDe = (prop: Prop): JeitoDaFolha | null => (prop.mobilia === undefined ? null : (FOLHAS[prop.mobilia]?.jeito ?? null))

  return {
    acompanhar(props, mapaId, animar, vistaDosMoveis) {
      const mudaram = acompanharPassagens(rastro, props, {
        mapaId,
        agora: agora(),
        // Na 3/4 e nas linhas a folha não tem desenho à parte: a peça troca de uma vez, com o som.
        jeito: (prop) => (animar && saiComTextura(prop, meioTermoLigado()) && !tresQuartosAtivo(prop, vistaDosMoveis) ? jeitoDe(prop) : null),
      })
      for (const { prop, abrir, movimento } of mudaram) tocarPassagem(jeitoDe(prop) ?? 'gira', abrir, movimento === null ? 0.4 : movimento.ms / 1000, somDaPassagem(prop))
      for (const id of [...nos.keys()]) if (!rastro.andando.has(id)) soltarNo(id)
      if (rastro.andando.size > 0 && !noRelogio) {
        opcoes.ticker.add(quadro)
        noRelogio = true
      }
      return rastro.andando.size === 0 ? NINGUEM : new Set(rastro.andando.keys())
    },
    desenhar(props, pai, tela) {
      for (const prop of props) {
        if (!rastro.andando.has(prop.id)) continue
        let no = nos.get(prop.id)
        if (no === undefined) {
          no = criarNo(prop)
          nos.set(prop.id, no)
        }
        no.prop = prop
        const alvo = pai(prop)
        if (no.no.parent !== alvo) alvo.addChild(no.no)
        no.no.position.set(prop.x, prop.y)
        no.no.rotation = rotationToRadians(prop.rotation)
        no.no.alpha = tela.alfa?.(prop) ?? 1
        recortar(no)
        pintar(no, tela)
        posar(no)
      }
    },
    destruir() {
      if (noRelogio) opcoes.ticker.remove(quadro)
      noRelogio = false
      for (const id of [...nos.keys()]) soltarNo(id)
      rastro.andando.clear()
    },
  }
}
