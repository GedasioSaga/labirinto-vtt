import { tomDoNome } from '../components/FichaPecas'
import { MiniaturaDoItem } from '../components/MiniaturaDoItem'
import { ImagemOuGlifo } from './DesenhoDoItem'
import { itemGlyph } from './inventario'
import { itemNoticeText } from './itemNotice'
import type { ItemNotice } from './playerConnection'

/**
 * O aviso do item na tela do jogador ("Pegar", "Dar item", a troca com NPC). Com a miniatura no item pego (pedido de
 * 21/11/2026) e, no que o NPC entregou (N2, 02/12: "Hector 2 te entregou Barra de Ouro"), o desenho do item como a
 * grade do Comigo o mostra (`DesenhoDoItem.tsx`: a imagem do item, senão o desenho do nome) na mesma moldura. As
 * moedas são só texto. O texto é o mesmo de `itemNoticeText`, para o leitor de tela e para quem confere.
 */
export function AvisoDoItem({ notice }: { notice: ItemNotice }) {
  const pego = notice.phase === 'taken' ? notice : null
  const entregue = notice.phase === 'npc_entregou' && notice.verbo === 'entregou' ? notice : null
  return (
    <p className={pego === null && entregue === null ? 'pp-notice' : 'pp-notice pp-notice--item'} role="status" aria-live="polite">
      {pego !== null && <MiniaturaDoItem imagem={pego.imagem} nome={pego.nome} className="pp-notice__miniatura" />}
      {entregue !== null && (
        <span className="lb-miniatura pp-notice__miniatura" data-tom={tomDoNome(entregue.oQue)} aria-hidden="true">
          <ImagemOuGlifo slot={{ imagem: entregue.imagem, glyph: itemGlyph(entregue.oQue) }} className="lb-miniatura__desenho" />
        </span>
      )}
      {itemNoticeText(notice)}
    </p>
  )
}
