/**
 * AS LUZES DA CIDADE NO MAPA DE LUZ (P58): milhares de janelas num lote só, sem o traçado das paredes que as outras luzes fazem. O clarão de
 * uma janela é curto, e o contorno dele não conta nada de quem está do outro lado.
 */
import { Particle, ParticleContainer, type Container, type Texture } from 'pixi.js'
import { corDoBrilho, corViva } from '../luz/realce'
import type { LuzesDaCena } from './luzesDaCena'

/** O brilho em volta da janela, menor e mais fraco que o clarão no chão. */
const RAIO_DO_BRILHO = 0.45
const FORCA_DO_BRILHO = 0.5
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
  const [claros, brilho] = [lote(texturas.queda), lote(texturas.nevoa)]
  claros.visible = false
  let desenhadas: readonly unknown[] = []
  let versao = 0

  function por(no: ParticleContainer, luzes: LuzesDaCena['luzes'], textura: Texture, tamanho: number, cor: (cor: number) => number): void {
    no.removeParticles()
    no.texture = textura
    const cores = new Map<number, number>()
    const particulas = luzes.map(({ x, y, raio, cor: deFabrica, forca }) => {
      const tint = cores.get(deFabrica) ?? cor(deFabrica)
      cores.set(deFabrica, tint)
      const escala = (raio * tamanho * 2) / textura.width
      return new Particle({ texture: textura, x, y, anchorX: 0.5, anchorY: 0.5, scaleX: escala, scaleY: escala, tint, alpha: forca })
    })
    for (let i = 0; i < particulas.length; i += PEDACO) no.addParticle(...particulas.slice(i, i + PEDACO))
  }

  return {
    claros,
    atualizar(cena, { queda, nevoa, realce }) {
      claros.visible = cena !== null
      if (cena === null) {
        brilho.removeFromParent()
        return ''
      }
      const agora = [cena.luzes, queda, realce]
      if (agora.some((v, i) => v !== desenhadas[i])) {
        desenhadas = agora
        versao += 1
        por(claros, cena.luzes, queda, 1, (cor) => corViva(cor, realce))
        por(brilho, cena.luzes, nevoa, RAIO_DO_BRILHO, corDoBrilho)
      }
      claros.blendMode = realce > 0 ? 'normal' : 'add'
      claros.scale.set(cena.grade)
      brilho.scale.set(cena.grade)
      claros.alpha = cena.forca
      brilho.alpha = cena.forca * FORCA_DO_BRILHO
      if (brilho.parent !== brilhos) brilhos.addChild(brilho)
      return `${versao}|${cena.grade}|${cena.forca}`
    },
    destruir() {
      claros.destroy()
      brilho.destroy()
    },
  }
}
