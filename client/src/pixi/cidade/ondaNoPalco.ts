/**
 * A ONDA NO PALCO (P31): o pedaço da cidade que o gesto mudou aparece em círculo, a partir de onde a mão soltou. O velho
 * fica por fora do círculo e o novo por dentro, com a beira macia. Só o mestre a vê, e só no que mudou.
 */
import { BufferImageSource, Container, Sprite, Texture } from 'pixi.js'
import { mistura, suave, type Caixa } from '../../regras/cidade/contas'
import type { OndaDaCidade } from '../../stores/cidade/onda'

/** Quanto ela espera por um azulejo atrasado antes de passar por cima dele. */
const PACIENCIA_MS = 900
/** Beira macia, em casas da grade, quando o círculo chega ao fim. */
const MACIO = 5
const LADO_DA_RODA = 128
/** Parte do raio que é beira macia. */
const PARTE_MACIA = 0.2
/** O quadro que demorou não pode pular a onda. */
const MAIOR_PASSO_MS = 50

const suaviza = (t: number): number => 1 - (1 - t) ** 3

/** Um círculo branco que some na beira, já premultiplicado. */
function rodaMacia(): Texture {
  const pixels = new Uint8ClampedArray(LADO_DA_RODA * LADO_DA_RODA * 4)
  const meio = LADO_DA_RODA / 2
  for (let q = 0; q < LADO_DA_RODA * LADO_DA_RODA; q += 1) {
    const d = Math.hypot((q % LADO_DA_RODA) + 0.5 - meio, Math.floor(q / LADO_DA_RODA) + 0.5 - meio) / meio
    pixels.fill(Math.round(mistura(255, 0, suave(1 - PARTE_MACIA, 0.98, d))), q * 4, q * 4 + 4)
  }
  return new Texture({ source: new BufferImageSource({ resource: pixels, width: LADO_DA_RODA, height: LADO_DA_RODA, format: 'rgba8unorm', alphaMode: 'premultiplied-alpha', scaleMode: 'linear' }) })
}

/** O canto da caixa mais longe do gesto, em casas. */
const ateOFimDaCaixa = ([x0, y0, x1, y1]: Caixa, x: number, y: number): number => Math.hypot(Math.max(Math.abs(x0 - x), Math.abs(x1 - x)), Math.max(Math.abs(y0 - y), Math.abs(y1 - y)))
/** O ponto da caixa mais perto do gesto. */
export const distanciaDaCaixa = ([x0, y0, x1, y1]: Caixa, x: number, y: number): number => Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(y0 - y, 0, y - y1))

interface Metades {
  readonly velhos: Container
  readonly novos: Container
  readonly rodas: readonly Sprite[]
}

export interface OndaNoPalco<Andar extends string> {
  viva: () => boolean
  comecar: (onda: OndaDaCidade, mudaram: readonly Caixa[]) => void
  /** Guarda o velho e o novo de um lugar cada um do seu lado do círculo. */
  dividir: (andar: Andar, velhos: readonly Container[], nova: Sprite | null) => void
  /** Anda um quadro. `faltam`: as caixas dos azulejos que ainda não chegaram; ela para na mais perto. `true` = chegou ao fim. */
  andar: (agora: number, faltam: readonly Caixa[]) => boolean
  acabar: () => void
  destruir: () => void
}

/** `faixas`: os andares que ela abre ao mesmo tempo. A cidade tem três, a caverna dois. */
export function criarOndaNoPalco<Andar extends string>(faixas: Readonly<Record<Andar, Container>>): OndaNoPalco<Andar> {
  const andares = Object.keys(faixas) as Andar[] // as chaves de `faixas` são os próprios andares: é o tipo dela
  let roda: Texture | null = null
  let metades: ReadonlyMap<Andar, Metades> | null = null
  let onda: (OndaDaCidade & { readonly raio: number; readonly nasceu: number }) | null = null
  let t = 0
  let ultimo = 0

  function montar(faixa: Container, textura: Texture): Metades {
    const velhos = new Container({ label: 'ondaVelhos' })
    const novos = new Container({ label: 'ondaNovos' })
    const rodas = [velhos, novos].map((no, i) => {
      const s = new Sprite(textura)
      s.anchor.set(0.5)
      no.visible = false
      no.setMask({ mask: s, inverse: i === 0 })
      return s
    })
    faixa.addChild(velhos, novos, ...rodas)
    return { velhos, novos, rodas }
  }

  function abrirRodas(raio: number): void {
    if (onda === null || metades === null) return
    for (const { rodas } of metades.values()) {
      for (const s of rodas) {
        s.position.set(onda.x, onda.y)
        s.scale.set((Math.max(raio, 0.01) * 2) / LADO_DA_RODA)
      }
    }
  }

  return {
    viva: () => onda !== null,
    comecar(nova, mudaram) {
      const macia = (roda ??= rodaMacia())
      metades ??= new Map(andares.map((andar): [Andar, Metades] => [andar, montar(faixas[andar], macia)]))
      const agora = performance.now()
      onda = { ...nova, raio: mudaram.reduce((r, c) => Math.max(r, ateOFimDaCaixa(c, nova.x, nova.y)), 0) + MACIO, nasceu: agora }
      t = 0
      ultimo = agora
      abrirRodas(0)
    },
    dividir(andar, velhos, nova) {
      const metade = metades?.get(andar)
      if (metade === undefined) return
      // Os azulejos novos da faixa entram depois das metades: a onda volta para cima deles.
      faixas[andar].addChild(metade.velhos, metade.novos, ...metade.rodas)
      if (velhos.length > 0) metade.velhos.addChild(...velhos)
      if (nova !== null) metade.novos.addChild(nova)
      metade.velhos.visible = metade.velhos.children.length > 0
      metade.novos.visible = metade.novos.children.length > 0
    },
    andar(agora, faltam) {
      if (onda === null) return false
      const { x, y, raio, dura, nasceu } = onda
      const limite = agora - nasceu < PACIENCIA_MS ? faltam.reduce((d, c) => Math.min(d, distanciaDaCaixa(c, x, y)), Infinity) : Infinity
      const seguinte = Math.min(1, t + Math.min(MAIOR_PASSO_MS, agora - ultimo) / dura)
      ultimo = agora
      if (suaviza(seguinte) * raio <= limite) t = seguinte
      abrirRodas(suaviza(t) * raio)
      return t >= 1
    },
    acabar() {
      onda = null
      if (metades === null) return
      for (const { velhos, novos } of metades.values()) {
        velhos.visible = false
        novos.visible = false
      }
    },
    destruir() {
      onda = null
      if (metades !== null) {
        for (const { velhos, novos, rodas } of metades.values()) {
          for (const no of [velhos, novos]) {
            no.setMask({ mask: null })
            if (!no.destroyed) no.destroy({ children: true })
          }
          for (const s of rodas) if (!s.destroyed) s.destroy()
        }
      }
      metades = null
      roda?.destroy(true)
      roda = null
    },
  }
}
