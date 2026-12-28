import { FrameShapeUtil, Group2d, Rectangle2d, type Geometry2d, type TLFrameShape } from 'tldraw'

/**
 * A MOLDURA DO QUADRO (27/12/2026, R03): a do tldraw, que só mede o nome quando
 * aparece. O tldraw pede a forma de todas as molduras ao nascer, e a de cada uma
 * mede o nome na tela: num quadro de 60 molduras era o maior pedaço da tarefa
 * que travava a abertura. A que ainda espera a leva dela (`montagemEmPartes.ts`)
 * responde só com o retângulo; ao entrar, a conta se refaz e o nome é medido
 * ali, umas poucas por quadro de tela. O lugar dela na página é o mesmo nos
 * dois casos: o tldraw deixa o nome fora dos limites.
 */
export class MolduraDoQuadroUtil extends FrameShapeUtil {
  override getGeometry(moldura: TLFrameShape): Geometry2d {
    if (!this.editor.isShapeHidden(moldura)) return super.getGeometry(moldura)
    // Um grupo, como o do tldraw: quem procura o nome dentro dele acha só que não há nome.
    return new Group2d({ children: [new Rectangle2d({ width: moldura.props.w, height: moldura.props.h, isFilled: false })] })
  }
}
