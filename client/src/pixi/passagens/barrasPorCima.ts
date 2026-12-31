import { Container, Graphics } from 'pixi.js'
import { meioTermoLigado } from '../../lib/estiloDoMapa'
import { rotationToRadians } from '../../lib/itemTransform'
import { saiComTextura } from '../../lib/mobilia/desenhoDoMovel'
import { normalizarVersaoDoMovel } from '../../lib/mobilia/versoes'
import { tresQuartosAtivo } from '../../lib/mobilia/vistaTresQuartos'
import { cobreQuemPassa, pecasComFichaDentro } from '../../regras/abreEFecha/quemEstaDentro'
import { pecaQueAbre } from '../../regras/abreEFecha/tabela'
import type { MapData, Prop, Token } from '../../types/map'
import { carregarMoveisDoMeioTermo, moduloDosMoveisCarregado } from '../drawPropSilhouettes'
import { tintaDoDesgaste } from '../moveis/tintaDoDesgaste'

/**
 * AS BARRAS POR CIMA DO PRESO (ideia 8, 27/12/2026): a ficha se desenha por cima dos objetos, e dentro da jaula ela tapava as barras.
 * Aqui, enquanto há ficha dentro, só o ferro da peça (a parte `porCima` do mesmo desenho) sai de novo, numa faixa logo acima das
 * fichas. Um nó por peça, repintado só quando ela muda. Serve o editor e a página da jogadora, cada um com o que a tela dele tem.
 */

export interface TelaDasBarras {
  readonly escala: number
  readonly resolucao: number
  readonly vistaDosMoveis: MapData['vistaDosMoveis']
  readonly grade: number
  /** A porta que gira agora já saiu da frente: as barras são as da peça aberta. */
  readonly anda: (id: string) => boolean
  readonly alfa?: (prop: Prop) => number
}

export interface BarrasPorCima {
  /** A faixa `barrasDasJaulas`, logo acima das fichas. */
  readonly camada: Container
  mostrar(props: readonly Prop[], fichas: readonly Token[], tela: TelaDasBarras): void
  destruir(): void
}

/** O tubo cobre a ficha inteira: meio transparente, para quem está embaixo não sumir da tela. */
const ALFA_DO_TUBO = 0.6

interface NoDasBarras {
  readonly desenho: Graphics
  chave: string
}

export function criarBarrasPorCima(): BarrasPorCima {
  const camada = new Container()
  camada.label = 'barrasDasJaulas'
  camada.eventMode = 'none'
  const nos = new Map<string, NoDasBarras>()

  function soltar(id: string): void {
    const no = nos.get(id)
    nos.delete(id)
    if (no !== undefined && !no.desenho.destroyed) no.desenho.destroy()
  }

  function pintar(no: NoDasBarras, prop: Prop, tela: TelaDasBarras): void {
    const { desenho, chave } = no
    const deNovo = (): void => {
      if (!desenho.destroyed && nos.get(prop.id) === no && no.chave === chave) pintar(no, prop, tela)
    }
    const modulo = moduloDosMoveisCarregado()
    if (modulo === null) {
      // A falha já foi avisada em `carregarMoveisDoMeioTermo`: a jaula sai em linhas, e as barras não saem.
      carregarMoveisDoMeioTermo().then(deNovo, () => undefined)
      return
    }
    const raster = modulo.rasterDosMoveis()
    const vista = tresQuartosAtivo(prop, tela.vistaDosMoveis) ? 'tres-quartos' : undefined
    const peca = pecaQueAbre(prop.mobilia)
    const naVersao = (versao: string | undefined): Prop => ({ ...prop, mobiliaVersao: prop.mobilia === undefined ? undefined : normalizarVersaoDoMovel(prop.mobilia, versao) })
    const imagemDe = (qual: Prop) => raster.imagemParaDesenhar(qual, tela.escala, tela.resolucao, vista, tela.grade, 'porCima')?.mostrar ?? null
    raster.abrirPassada(desenho, deNovo)
    try {
      const mostrar = imagemDe(naVersao(tela.anda(prop.id) ? peca?.aberta : prop.mobiliaVersao))
      // As duas já ficam prontas: a porta que fecha no preso não pode deixar um instante sem barras.
      if (peca !== undefined) for (const versao of [peca.aberta, peca.fechada]) imagemDe(naVersao(versao))
      // Ainda na fila: as barras de antes ficam na tela até as novas chegarem.
      if (mostrar === null) return
      raster.marcarColada(mostrar)
      desenho.clear()
      const tinta = tintaDoDesgaste(prop)
      for (const ladrilho of mostrar.ladrilhos) {
        const r = modulo.retanguloNoMundo(mostrar, prop.width, prop.height, ladrilho.limites)
        desenho.texture(ladrilho.textura, tinta, r.x, r.y, r.w, r.h)
      }
      desenho.position.set(prop.x, prop.y)
      desenho.rotation = rotationToRadians(mostrar.naoGira === true ? 0 : (prop.rotation ?? 0) - mostrar.giroPintado)
    } finally {
      raster.fecharPassada()
    }
  }

  return {
    camada,
    mostrar(props, fichas, tela) {
      const comFicha = pecasComFichaDentro(props, fichas).filter((prop) => saiComTextura(prop, meioTermoLigado()))
      if (comFicha.length === 0 && nos.size === 0) return
      const agora = new Set(comFicha.map((prop) => prop.id))
      for (const id of [...nos.keys()]) if (!agora.has(id)) soltar(id)
      for (const prop of comFicha) {
        let no = nos.get(prop.id)
        if (no === undefined) {
          const desenho = new Graphics()
          desenho.once('destroyed', () => moduloDosMoveisCarregado()?.rasterDosMoveis().soltarDono(desenho))
          no = { desenho, chave: '' }
          nos.set(prop.id, no)
          camada.addChild(desenho)
        }
        no.desenho.alpha = (tela.alfa?.(prop) ?? 1) * (cobreQuemPassa(prop) ? ALFA_DO_TUBO : 1)
        const chave = JSON.stringify([prop, tela.escala, tela.resolucao, tela.grade, tresQuartosAtivo(prop, tela.vistaDosMoveis), tela.anda(prop.id)])
        if (chave === no.chave) continue
        no.chave = chave
        pintar(no, prop, tela)
      }
    },
    destruir() {
      for (const id of [...nos.keys()]) soltar(id)
    },
  }
}
