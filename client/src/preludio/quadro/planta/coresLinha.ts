// Copiado do Grimório: src/lib/coresLinha.ts
import { CONTORNO_SALA } from './salaMapa'

/**
 * Cor da divisória (linha nativa do tldraw, tipo `line`) ao nascer: o cinza-azulado que
 * ela sempre teve, casado com o contorno da sala (`CONTORNO_SALA`).
 *
 * Por que a cor não mora em `props.color` do shape nativo: a paleta de cor do tldraw
 * (`DefaultColorStyle`) é uma lista FECHADA de 13 nomes (`node_modules/@tldraw/tlschema/
 * src/styles/TLColorStyle.ts:23-37`) validada em runtime por `T.literalEnum(...)`
 * (`StyleProp.ts:119`) — passar um hex ali é rejeitado pelo schema do store antes mesmo
 * de chegar à tela. A cor da divisória vive em `shape.meta.corPersonalizada` (string
 * hex), lida por `LinhaMapaColoridaShapeUtil` — ver o porquê completo lá. `meta` não é
 * validado por um schema fixo neste app (já é assim para `meta.camada`/`meta.peca`/
 * `meta.decorativo`), então aceita qualquer hex sem precisar de migração de shape.
 */
export const COR_LINHA_PADRAO = CONTORNO_SALA
