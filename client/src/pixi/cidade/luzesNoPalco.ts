/**
 * AS LUZES DA CIDADE NO MAPA DE LUZ (P58): milhares de janelas num lote só, sem o traçado das paredes que as outras luzes fazem. O clarão de
 * uma janela é curto, e o contorno dele não conta nada de quem está do outro lado.
 */
import { Container, Particle, ParticleContainer, type Texture } from 'pixi.js'
import { SEM_OPACIDADE } from '../luz/porCima'
import { corDoBrilho, corViva } from '../luz/realce'
import type { LuzesDaCena } from './luzesDaCena'

/** O brilho em volta da janela, menor que o clarão no chão. */
const RAIO_DO_BRILHO = 0.45
/**
 * O ponto aceso da janela e da lanterna. À tarde a tinta tem a cor da chama, e o clarão some nela: o que se vê de longe é este ponto, quase
 * branco. Do tamanho da lanterna, seja qual for o alcance da luz, em casas da grade.
 */
const RAIO_DO_PONTO = 1.2
const COR_DO_PONTO = 0xffeec4
/** A luz de fábrica já acende o ponto inteiro; a fraca, menos. */
const FORCA_DO_PONTO = 1.8
/** Na pintura quem clareia é a poça no chão: o brilho laranja em volta da chama fica nesta parte dele. */
const BRILHO_NA_PINTURA = 0.35
/** Quanto da luz a poça soma na pintura: com ela inteira, onde duas se encontram o mármore e o domo estouravam no branco. */
const POCA_NA_PINTURA = 0.75
/** Dez mil argumentos numa chamada só estouram a pilha. */
const PEDACO = 2000

export interface ComoAcendem {
  /** A queda do claro de agora, e a do brilho da chama: do mapa de luz. */
  readonly queda: Texture
  readonly nevoa: Texture
  /** De 0 (o claro só soma) a 1 (cobre a tinta). */
  readonly realce: number
}

export interface LuzesNoPalco {
  /** Vai junto dos outros claros. */
  readonly claros: Container
  /** Devolve o que muda o desenho, para a chave de quem o refaz. */
  readonly atualizar: (cena: LuzesDaCena | null, como: ComoAcendem) => string
  readonly destruir: () => void
}

const lote = (texture: Texture): ParticleContainer => new ParticleContainer({ texture, dynamicProperties: { position: false, rotation: false, vertex: false, uvs: false, color: false } })

/** `brilhos`: a folha do brilho da chama. Sem luz, nada mora nela: vazia, ela não custa. */
export function criarLuzesNoPalco(brilhos: Container, texturas: Pick<ComoAcendem, 'queda' | 'nevoa'>): LuzesNoPalco {
  const [cobrem, somam, brilho, pontos] = [lote(texturas.queda), lote(texturas.queda), lote(texturas.nevoa), lote(texturas.nevoa)]
  // Os que somam entram sem opacidade: a poça clareia a tinta e não a tira do lugar.
  const semCobrir = new Container()
  semCobrir.mask = SEM_OPACIDADE
  semCobrir.addChild(somam)
  somam.blendMode = 'add'
  const claros = new Container()
  claros.addChild(cobrem, semCobrir)
  const acesas = new Container()
  acesas.addChild(brilho, pontos)
  claros.visible = false
  let desenhadas: readonly unknown[] = []
  let versao = 0

  function por(no: ParticleContainer, luzes: LuzesDaCena['luzes'], textura: Texture, alcance: (raio: number) => number, cor: (cor: number) => number): void {
    no.removeParticles()
    no.texture = textura
    const cores = new Map<number, number>()
    const particulas = luzes.map(({ x, y, raio, cor: deFabrica, forca }) => {
      const tint = cores.get(deFabrica) ?? cor(deFabrica)
      cores.set(deFabrica, tint)
      const escala = (alcance(raio) * 2) / textura.width
      return new Particle({ texture: textura, x, y, anchorX: 0.5, anchorY: 0.5, scaleX: escala, scaleY: escala, tint, alpha: forca })
    })
    for (let i = 0; i < particulas.length; i += PEDACO) no.addParticle(...particulas.slice(i, i + PEDACO))
  }

  return {
    claros,
    atualizar(cena, { queda, nevoa, realce }) {
      claros.visible = cena !== null
      if (cena === null) {
        acesas.removeFromParent()
        return ''
      }
      const { pintura } = cena
      const agora = [cena.luzes, queda, realce, pintura > 0, pintura < 1]
      if (agora.some((v, i) => v !== desenhadas[i])) {
        desenhadas = agora
        versao += 1
        por(cobrem, pintura < 1 ? cena.luzes : [], queda, (raio) => raio, (cor) => corViva(cor, realce))
        por(somam, pintura > 0 ? cena.luzes : [], queda, (raio) => raio, (cor) => cor)
        por(brilho, cena.luzes, nevoa, (raio) => raio * RAIO_DO_BRILHO, corDoBrilho)
        por(pontos, cena.luzes, nevoa, () => RAIO_DO_PONTO, () => COR_DO_PONTO)
      }
      cobrem.blendMode = realce > 0 ? 'normal' : 'add'
      cobrem.alpha = 1 - pintura
      somam.alpha = pintura * POCA_NA_PINTURA
      claros.scale.set(cena.grade)
      acesas.scale.set(cena.grade)
      claros.alpha = cena.forca
      brilho.alpha = cena.forca * (1 - (1 - BRILHO_NA_PINTURA) * pintura)
      pontos.alpha = Math.min(1, cena.forca * FORCA_DO_PONTO)
      if (acesas.parent !== brilhos) brilhos.addChild(acesas)
      return `${versao}|${cena.grade}|${cena.forca}|${pintura}`
    },
    destruir() {
      claros.destroy({ children: true })
      acesas.destroy({ children: true })
    },
  }
}
