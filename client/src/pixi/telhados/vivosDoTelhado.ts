/**
 * O QUE SE MEXE NO TELHADO: a fumaça das chaminés e a seta do cata-vento. Tudo é filho do `topo` do telhado, então sobe,
 * desbota e escurece junto com ele. A posição sai só do relógio, sem sorteio guardado: dois quadros no mesmo instante são
 * iguais. Movimento reduzido: a fumaça e a seta ficam paradas. Sem nada para mexer, o relógio desliga.
 */
import { Container, Graphics, GraphicsContext, type Ticker } from 'pixi.js'
import type { EnfeitesNoTelhado, PontoDoEnfeite } from '../../regras/telhado/enfeites'
import { hash } from '../../texturas/ruido'

/** Chaminés com fumaça ao mesmo tempo no mapa: da 41ª em diante elas ficam sem, para a vila grande não pesar. */
const CHAMINES_COM_FUMACA = 40
const NUVENS_POR_CHAMINE = 5
const VIDA_DA_NUVEM_MS = 4600
/** Quanto a nuvem sobe na tela e quanto o vento a leva para a direita, em px do mapa. */
const SUBIDA_PX = 34
const VENTO_PX = 20
const RAIO_DA_NUVEM_PX = 7
const COR_DA_FUMACA = 0xe6e2d8
/** Latão claro com contorno escuro: lê-se em cima da telha, da ardósia e da palha. */
const COR_DA_SETA = 0xe3c47c
const COR_DO_CONTORNO = 0x2c2620
const COR_DA_PONTA = 0xf0d890
/** O cata-vento aponta contra o vento e balança estes graus para cada lado. */
const RUMO_DO_CATA_VENTO = -0.32
const BALANCO = (20 * Math.PI) / 180
/** 30 quadros por segundo bastam: a nuvem anda menos de meio pixel entre dois. */
const PASSO_MS = 32

export interface RelogioDosVivos {
  readonly ticker: Pick<Ticker, 'add' | 'remove'>
  readonly reducedMotion: () => boolean
  readonly now?: () => number
}

interface Nuvem {
  readonly no: Graphics
  readonly de: PontoDoEnfeite
  readonly atraso: number
  readonly desvio: number
}

interface VivosDeUm {
  readonly topo: Container
  readonly fumaca: Container | null
  readonly nuvens: readonly Nuvem[]
  readonly seta: Graphics | null
}

export interface VivosDosTelhados {
  /** Troca o que se mexe neste telhado. `comFumaca` = o mestre ligou a fumaça. */
  vestir: (id: string, topo: Container, enfeites: EnfeitesNoTelhado, comFumaca: boolean) => void
  tirar: (id: string) => void
  /** Na imagem exportada a fumaça sai: uma nuvem parada no ar parece sujeira. */
  naImagem: (sim: boolean) => void
  destruir: () => void
}

/** Uma nuvem macia, em três discos. O desenho é um só para todas. */
let nuvemDesenhada: GraphicsContext | null = null
function desenhoDaNuvem(): GraphicsContext {
  if (nuvemDesenhada === null || nuvemDesenhada.destroyed) {
    nuvemDesenhada = new GraphicsContext()
    for (const parte of [1, 0.74, 0.46]) nuvemDesenhada.circle(0, 0, RAIO_DA_NUVEM_PX * parte).fill({ color: COR_DA_FUMACA, alpha: 0.3 })
  }
  return nuvemDesenhada
}

function desenharSeta(p: PontoDoEnfeite): Graphics {
  const seta = new Graphics()
  const contorno = { color: COR_DO_CONTORNO, width: 1.4, alignment: 0 }
  // A sombra curta, a haste, a rabeira e a ponta.
  seta.poly([-12, 4, 12, 4, 12, 6.4, -12, 6.4]).fill({ color: 0x000000, alpha: 0.24 })
  seta.poly([-12, -1.2, 11, -1.2, 11, 1.2, -12, 1.2]).fill(COR_DA_SETA).stroke(contorno)
  seta.poly([-17, -6, -10, -1.2, -10, 1.2, -17, 6, -13.4, 0]).fill(COR_DA_SETA).stroke(contorno)
  seta.poly([19, 0, 10, -5.4, 10, 5.4]).fill(COR_DA_PONTA).stroke(contorno)
  seta.circle(0, 0, 3).fill(COR_DA_PONTA).stroke(contorno)
  seta.position.set(p.x, p.y)
  return seta
}

export function criarVivosDosTelhados({ ticker, reducedMotion, now = () => performance.now() }: RelogioDosVivos): VivosDosTelhados {
  const vivos = new Map<string, VivosDeUm>()
  let ligado = false
  let ultimo = -Infinity
  let escondida = false

  /** Tudo no lugar do instante `t` (ms). */
  function posar(v: VivosDeUm, t: number): void {
    for (const { no, de, atraso, desvio } of v.nuvens) {
      const f = (((t / VIDA_DA_NUVEM_MS + atraso) % 1) + 1) % 1
      no.position.set(de.x + VENTO_PX * f * f + desvio * Math.sin(f * 5 + desvio) * f, de.y - SUBIDA_PX * f)
      no.scale.set(0.42 + 1.35 * f)
      // Nasce rápido na boca da chaminé e some devagar.
      no.alpha = Math.min(1, f * 7) * (1 - f) ** 1.2
    }
    if (v.seta !== null) v.seta.rotation = RUMO_DO_CATA_VENTO + BALANCO * (0.7 * Math.sin(t / 1900) + 0.3 * Math.sin(t / 730 + 1))
  }

  function quadro(): void {
    const agora = now()
    if (agora - ultimo < PASSO_MS) return
    ultimo = agora
    if (reducedMotion()) return
    for (const v of vivos.values()) if (!v.topo.destroyed && v.topo.alpha > 0) posar(v, agora)
  }

  function acertarRelogio(): void {
    const precisa = vivos.size > 0
    if (precisa === ligado) return
    ligado = precisa
    if (precisa) ticker.add(quadro)
    else ticker.remove(quadro)
  }

  function tirar(id: string): void {
    const v = vivos.get(id)
    if (v === undefined) return
    vivos.delete(id)
    // O desenho da nuvem é de todas: só os nós saem.
    if (v.fumaca !== null && !v.fumaca.destroyed) v.fumaca.destroy({ children: true })
    if (v.seta !== null && !v.seta.destroyed) v.seta.destroy()
    acertarRelogio()
  }

  return {
    vestir(id, topo, enfeites, comFumaca) {
      tirar(id)
      const jaComFumaca = [...vivos.values()].reduce((n, v) => n + v.nuvens.length / NUVENS_POR_CHAMINE, 0)
      const comNuvem = comFumaca ? enfeites.chamines.slice(0, Math.max(0, CHAMINES_COM_FUMACA - jaComFumaca)) : []
      if (comNuvem.length === 0 && enfeites.cataVento === null) return
      const seta = enfeites.cataVento === null ? null : desenharSeta(enfeites.cataVento)
      const fumaca = comNuvem.length === 0 ? null : new Container()
      const nuvens = comNuvem.flatMap((de, c) =>
        Array.from({ length: NUVENS_POR_CHAMINE }, (_, i): Nuvem => {
          const no = new Graphics(desenhoDaNuvem())
          fumaca?.addChild(no)
          return { no, de, atraso: i / NUVENS_POR_CHAMINE + hash(Math.round(de.x), Math.round(de.y), 91 + c), desvio: 2 + 3 * hash(i, c, 97) }
        }),
      )
      for (const no of [seta, fumaca]) {
        if (no === null) continue
        no.eventMode = 'none'
        topo.addChild(no)
      }
      if (seta !== null) seta.label = 'cataVento'
      if (fumaca !== null) {
        fumaca.label = 'fumaca'
        fumaca.visible = !escondida
      }
      const v: VivosDeUm = { topo, fumaca, nuvens, seta }
      vivos.set(id, v)
      posar(v, reducedMotion() ? 0 : now())
      acertarRelogio()
    },
    tirar,
    naImagem(sim) {
      escondida = sim
      for (const v of vivos.values()) if (v.fumaca !== null) v.fumaca.visible = !sim
    },
    destruir() {
      for (const id of [...vivos.keys()]) tirar(id)
    },
  }
}
