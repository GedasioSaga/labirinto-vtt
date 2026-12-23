import { Sprite, type ColorSource, type Container } from 'pixi.js'
import type { MolduraNaTela } from '../../../types/mapa/visualDasFichas'
import { fitPhotoSprite } from '../../tokenPhotoSprite'
import { raioDaFoto } from './medidas'
import { corDoFundo } from './pintura'
import { recorteDaArte } from './recorteDaArte'
import { aroDaMoldura, campoDaMoldura, encaixeDoPersonagem, saidaDaMoldura, type Arco, type PecaDaMoldura } from './texturasDaMoldura'

/** Nomes (`Container.label`) das peças no invólucro da ficha: é por eles que um teste as acha. */
export const MOLDURA_LABEL = 'moldura'
export const SAIDA_LABEL = 'saida-da-moldura'
export const CAMPO_LABEL = 'campo-da-moldura'

/** O campo escuro ganha esta luz antes do sombreado da textura dele, que só escurece. */
const LUZ_DO_CAMPO = 1.35
/** O sombreado por cima do disco sem foto: com o aro desenhado em volta, a cor chapada parecia um buraco. */
const SOMBREADO_DO_DISCO = 0.5

/**
 * A MOLDURA DESENHADA DA FICHA (22/12/2026, item 33): o aro por cima da foto e, na arte de fundo transparente, o campo atrás
 * do personagem e o pedaço dele que passa do anel. As peças nascem só na ficha que tem moldura; as texturas são divididas
 * (`texturasDaMoldura.ts`). Sem store: o mestre e a jogadora usam a mesma.
 *
 * De baixo para cima: campo, foto, aro, os anéis de quem chama (seleção, dono), saída.
 */
export interface VistaDaMoldura {
  readonly moldura: Sprite
  campo: Sprite | null
  saida: Sprite | null
  /** Os pedaços do anel de fora que a cabeça não cobre; `null` = o anel inteiro. Ver `anelSemACabeca`. */
  livres: readonly Arco[] | null
  /** O y do alto do personagem, já com o giro dele; `null` = imagem que não sai do anel. Quem usa: `fichas/altoDaFicha.ts`. */
  cabeca: number | null
  /** O aro que a ficha quer agora. */
  aro: Pick<EntradaDaMoldura, 'moldura' | 'raio' | 'cor'>
  /** Veste o aro que ela quer; sem ele pintado ainda, o de antes fica até o quadro em que ele estiver. */
  readonly vestirOAro: () => void
}

export interface EntradaDaMoldura {
  /** O invólucro da ficha, que recebe as peças. */
  readonly wrapper: Container
  readonly moldura: MolduraNaTela
  /** O raio de fora da ficha, em px do mapa. */
  readonly raio: number
  /** A foto da ficha, já no invólucro; `null` = disco sem foto. Esta função a encaixa. */
  readonly foto: Sprite | null
  /** A cor do disco sem foto, que ganha o sombreado do campo. */
  readonly corDoDisco: number
  /** A cor que o mestre deu à ficha, no friso; `null` = o friso do material. */
  readonly cor: number | null
  /** O Graphics da seleção e do dono: o aro fica logo abaixo dele. */
  readonly aneis: Container
  /** A cabeça que sai fica logo acima desta peça (o anel mais de fora); `null` = embaixo de todos os anéis. */
  readonly cabecaSobre: Container | null
  /** A opacidade da foto (o "Volto já" a apaga). */
  readonly alfa: number
}

function vestir(sprite: Sprite, peca: PecaDaMoldura): void {
  sprite.texture = peca.textura
  sprite.scale.set(1 / peca.pxPorMundo)
  // Em px da própria imagem, e não em `anchor`: a textura vazia (sem canvas 2d) tem lado 1.
  sprite.pivot.set(peca.centroX, peca.centroY)
}

function novoSprite(nome: string): Sprite {
  const sprite = new Sprite()
  sprite.label = nome
  sprite.eventMode = 'none'
  return sprite
}

function soltarPeca(peca: Sprite | null): null {
  if (peca !== null && !peca.destroyed) {
    peca.removeFromParent()
    // Só o sprite morre: a textura é dividida.
    peca.destroy()
  }
  return null
}

/** Põe `peca` logo abaixo (ou logo acima) de `vizinha`. */
function porAoLado(wrapper: Container, peca: Sprite, onde: 'embaixo' | 'em cima', vizinha: Container): void {
  // Tira antes: o índice da vizinha tem de ser o de depois da retirada.
  if (peca.parent === wrapper) wrapper.removeChild(peca)
  wrapper.addChildAt(peca, wrapper.getChildIndex(vizinha) + (onde === 'embaixo' ? 0 : 1))
}

function novaVista(aro: VistaDaMoldura['aro']): VistaDaMoldura {
  const vista: VistaDaMoldura = {
    moldura: novoSprite(MOLDURA_LABEL),
    campo: null,
    saida: null,
    livres: null,
    cabeca: null,
    aro,
    vestirOAro: () => {
      if (vista.moldura.destroyed) return
      const peca = aroDaMoldura(vista.aro.moldura, vista.aro.raio, vista.aro.cor, vista.vestirOAro)
      if (peca !== null) vestir(vista.moldura, peca)
    },
  }
  return vista
}

function porOCampo(vista: VistaDaMoldura, daFoto: number, cor: ColorSource): Sprite {
  vista.campo ??= novoSprite(CAMPO_LABEL)
  const { campo } = vista
  campo.texture = campoDaMoldura()
  campo.anchor.set(0.5)
  campo.width = daFoto * 2 + 1
  campo.height = daFoto * 2 + 1
  campo.tint = cor
  return campo
}

/** Encaixa a foto dentro do círculo, no lugar de sempre: a ficha sem moldura, ou com o personagem dentro dela. */
export function encaixarDentro(foto: Sprite, daFoto: number): void {
  foto.position.set(0, 0)
  fitPhotoSprite(foto, daFoto)
}

/** Cria ou refaz as peças da moldura e encaixa a foto. `null` = a ficha não tem moldura: solta o que houver. */
export function sincronizarMoldura(atual: VistaDaMoldura | null, entrada: EntradaDaMoldura | null): VistaDaMoldura | null {
  if (entrada === null) return soltarMoldura(atual)
  const { wrapper, moldura, raio, foto, corDoDisco, cor, aneis, cabecaSobre, alfa } = entrada
  const aro = { moldura, raio, cor }
  const vista = atual ?? novaVista(aro)
  vista.aro = aro
  vista.livres = null
  vista.cabeca = null
  const daFoto = raioDaFoto(raio, moldura)
  vista.vestirOAro()
  porAoLado(wrapper, vista.moldura, 'embaixo', aneis)

  if (foto === null) {
    const campo = porOCampo(vista, daFoto, corDoDisco)
    campo.alpha = alfa * SOMBREADO_DO_DISCO
    porAoLado(wrapper, campo, 'embaixo', vista.moldura)
    vista.saida = soltarPeca(vista.saida)
    return vista
  }

  const recorte = foto.texture.width <= 1 ? null : recorteDaArte(foto.texture)
  if (recorte === null) {
    encaixarDentro(foto, daFoto)
    vista.campo = soltarPeca(vista.campo)
    vista.saida = soltarPeca(vista.saida)
    return vista
  }

  // O personagem recortado fica de pé num campo escuro: sem ele, o chão do mapa apareceria dentro do anel.
  const [r, g, b] = corDoFundo(moldura.id, cor)
  const campo = porOCampo(vista, daFoto, { r: Math.min(255, r * LUZ_DO_CAMPO), g: Math.min(255, g * LUZ_DO_CAMPO), b: Math.min(255, b * LUZ_DO_CAMPO) })
  campo.alpha = alfa
  porAoLado(wrapper, campo, 'embaixo', foto)

  const textura = foto.texture
  const encaixe = encaixeDoPersonagem(recorte, textura.width, textura.height, raio, daFoto, moldura.sai)
  // A foto e o pedaço que sai são o mesmo desenho, no mesmo lugar: giram juntos em volta do centro da ficha.
  const cos = Math.cos(foto.rotation)
  const sen = Math.sin(foto.rotation)
  vista.cabeca = (encaixe.y + (recorte.alto - 0.5) * textura.height * encaixe.escala) * cos
  foto.scale.set(encaixe.escala)
  foto.position.set(encaixe.x * cos - encaixe.y * sen, encaixe.x * sen + encaixe.y * cos)
  const peca = moldura.sai > 0 ? saidaDaMoldura(textura, encaixe, moldura, raio) : null
  if (peca === null) {
    vista.saida = soltarPeca(vista.saida)
    return vista
  }
  vista.saida ??= novoSprite(SAIDA_LABEL)
  vestir(vista.saida, peca)
  vista.livres = peca.livres
  vista.saida.rotation = foto.rotation
  vista.saida.alpha = alfa
  porAoLado(wrapper, vista.saida, cabecaSobre === null ? 'embaixo' : 'em cima', cabecaSobre ?? aneis)
  return vista
}

/** A peça mais de cima entre os anéis e a cabeça que sai: o raio da aura acende acima dela. */
export function topoDaMoldura(atual: VistaDaMoldura | null, aneis: Container): Container {
  const cabeca = atual?.saida ?? null
  const wrapper = aneis.parent
  if (cabeca === null || wrapper === null || cabeca.parent !== wrapper) return aneis
  return wrapper.getChildIndex(cabeca) > wrapper.getChildIndex(aneis) ? cabeca : aneis
}

/**
 * O contorno da própria ficha fica ACIMA da noite (`mapaDeLuz.ts`), e a cabeça, embaixo dela: para ele não riscar o rosto,
 * estes são os pedaços dele a desenhar. `undefined` = o círculo inteiro.
 */
export function anelSemACabeca(atual: VistaDaMoldura | null): readonly Arco[] | undefined {
  const saida = atual?.saida ?? null
  if (atual === null || atual.livres === null || saida === null) return undefined
  // A cabeça gira com a foto; sem giro, a mesma lista de sempre.
  const giro = saida.rotation
  return giro === 0 ? atual.livres : atual.livres.map(([de, ate]) => [de + giro, ate + giro] as const)
}

/** Tira as peças da ficha. A foto fica: quem chama a encaixa de novo (`encaixarDentro`). */
export function soltarMoldura(atual: VistaDaMoldura | null): null {
  if (atual === null) return null
  soltarPeca(atual.moldura)
  soltarPeca(atual.campo)
  soltarPeca(atual.saida)
  return null
}
