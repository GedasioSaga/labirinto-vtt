import { useState, type ReactNode } from 'react'
import { useImagemDaMesa } from '../components/ImagemDaMesa'
import { textoDoPente } from './acoesDaMochila'
import type { InventorySlot, ItemGlyph } from './inventario'

/**
 * O desenho e o nome falado de uma vaga da mochila, num lugar só: a grade do
 * inventário (tecla I) e a do "Comigo" do painel mostram o item igual. Saíram
 * de `PlayerInventory.tsx` sem mudar nada (01/12/2026).
 */

/** O que o leitor de tela diz da vaga: o nome, a quantidade e o estado ("Barra de Ouro, 2 unidades"). */
export function slotLabel(slot: InventorySlot): string {
  if (slot.kind === 'moedas') return `Moedas: ${slot.quantidade}`
  const partes = [slot.quantidade > 1 ? `${slot.nome}, ${slot.quantidade} unidades` : slot.nome]
  if (slot.equipado) partes.push('equipado')
  if (slot.pente !== undefined) partes.push(textoDoPente(slot).toLocaleLowerCase('pt-BR'))
  if (slot.luz?.acesa === true) partes.push('aceso')
  return partes.join(', ')
}

/**
 * O desenho do item, no lugar da foto do RE, que a mesa não tem. Na vaga ele
 * tem o traço fino dos ícones da barra ("Minha ficha"); no palco do visor o
 * CSS o amplia, afina o traço na proporção e dá corpo às formas fechadas.
 * O nome vem sempre junto.
 *
 * ACERVO DE ITENS: a imagem do item, quando ele tem uma (o jogador a busca por
 * URL da sala, `useImagemDaMesa`); sem ela, ou se não carregar, o desenho do nome.
 */
export function ImagemOuGlifo({ slot, className }: { slot: Pick<InventorySlot, 'imagem' | 'glyph'>; className: string }) {
  const src = useImagemDaMesa()(slot.imagem)
  const [falhou, setFalhou] = useState<string | null>(null)
  if (src === null || src === falhou) return <Glyph kind={slot.glyph} className={className} />
  // `draggable={false}`: o arrasto nativo da imagem do navegador deixava uma cópia translúcida deslocada atrás do
  // ponteiro (print do dono de 04/12, a Barra de Ouro em dobro); o item se arrasta pelo arrasto do Inventário.
  return <img className={`${className} pp-inv__foto`} src={src} alt="" aria-hidden="true" draggable={false} onError={() => setFalhou(src)} />
}

function Glyph({ kind, className }: { kind: ItemGlyph; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {GLYPHS[kind]}
    </svg>
  )
}

const GLYPHS: Record<ItemGlyph, ReactNode> = {
  // Duas moedas empilhadas.
  moedas: (
    <>
      <ellipse cx="12" cy="7" rx="6.5" ry="2.6" />
      <path d="M5.5 7v4.5c0 1.4 2.9 2.6 6.5 2.6s6.5-1.2 6.5-2.6V7" />
      <path d="M5.5 11.5V16c0 1.4 2.9 2.6 6.5 2.6s6.5-1.2 6.5-2.6v-4.5" />
    </>
  ),
  // Chave de argola, dentes para baixo.
  chave: (
    <>
      <circle cx="7" cy="12" r="3.6" />
      <path d="M10.6 12H21M17.5 12v3.2M20.5 12v2.4" />
    </>
  ),
  // Folha dobrada com linhas de texto.
  papel: (
    <>
      <path d="M7 3h7.5L19 7.5V21H7Z" />
      <path d="M14.5 3v4.5H19M9.8 11.5h6.2M9.8 14.5h6.2M9.8 17.5h4" />
    </>
  ),
  // Raminho de erva: haste e três folhas.
  erva: (
    <>
      <path d="M12 21V9" />
      <path d="M12 14.5c-3.6 0-5.6-2.1-6.1-5.2 3.6 0 5.6 2.1 6.1 5.2Z" />
      <path d="M12 11.5c3.6 0 5.6-2.1 6.1-5.2-3.6 0-5.6 2.1-6.1 5.2Z" />
      <path d="M12 9c-1.6-1.5-1.6-4.2 0-6 1.6 1.8 1.6 4.5 0 6Z" />
    </>
  ),
  // Frasco de gargalo estreito, com o nível do líquido.
  frasco: (
    <>
      <path d="M9.5 3h5M10.5 3v5.2L6.3 16.3A2.5 2.5 0 0 0 8.5 20h7a2.5 2.5 0 0 0 2.2-3.7L13.5 8.2V3" />
      <path d="M7.6 14h8.8" />
    </>
  ),
  // Punhal de ponta para cima.
  arma: (
    <>
      <path d="M12 2.5 14 6v8.5h-4V6Z" />
      <path d="M7.5 14.5h9M12 14.5V19" />
      <circle cx="12" cy="20.5" r="1.2" />
    </>
  ),
  // Arma de fogo de perfil, cano para a direita.
  pistola: (
    <>
      <path d="M3.5 8.5h16.5v3.5H11l-1.2 1.4.9 5.6H6.4l-.9-5.4L3.5 12Z" />
      <path d="M9.8 13.4c.9 1.6 2.3 1.9 3.6 1.1M20 8.5v-1.6" />
    </>
  ),
  // Duas balas em pé, ponta arredondada.
  bala: (
    <>
      <path d="M6.5 20V10.5c0-2.6 1.1-4.8 2.5-6 1.4 1.2 2.5 3.4 2.5 6V20Z" />
      <path d="M12.5 20V10.5c0-2.6 1.1-4.8 2.5-6 1.4 1.2 2.5 3.4 2.5 6V20Z" />
      <path d="M6.5 17h5M12.5 17h5" />
    </>
  ),
  // Tocha: o cabo afinando para baixo, o copo e a chama.
  tocha: (
    <>
      <path d="M10.6 21h2.8l.9-8.5H9.7Z" />
      <path d="M8.6 12.5h6.8" />
      <path d="M12 3.2c2 2 3.2 3.6 3.2 5.4a3.2 3.2 0 0 1-6.4 0c0-1.8 1.2-3.4 3.2-5.4Z" />
    </>
  ),
  // Lampião: a alça, a tampa, o vidro com a chama dentro e a base.
  lampiao: (
    <>
      <path d="M10 5a2 2 0 0 1 4 0" />
      <path d="M8.5 6.5h7M9.2 6.5v11h5.6v-11M7.8 17.5h8.4V20H7.8Z" />
      <path d="M12 9.6c1 1 1.5 1.8 1.5 2.6a1.5 1.5 0 0 1-3 0c0-.8.5-1.6 1.5-2.6Z" />
    </>
  ),
  // Vela no pires: o corpo, o pavio e a chama.
  vela: (
    <>
      <path d="M9.5 10.5h5V20h-5ZM6.5 20.5h11M12 10.5V9" />
      <path d="M12 3.5c1.3 1.3 2 2.3 2 3.2a2 2 0 0 1-4 0c0-.9.7-1.9 2-3.2Z" />
    </>
  ),
  // Barra (lingote) em perspectiva: a frente e o topo.
  barra: (
    <>
      <path d="M3.5 18h17l-2.6-6.2H6.1Z" />
      <path d="M6.1 11.8 8 8.5h8l1.9 3.3M8 8.5l-1 3.3M16 8.5l1 3.3" />
    </>
  ),
  // Joia lapidada: a mesa em cima e as facetas até a ponta.
  joia: (
    <>
      <path d="M7 4.5h10l3.5 4.5L12 20 3.5 9Z" />
      <path d="M3.5 9h17M9.5 4.5 8.2 9 12 20l3.8-11-1.3-4.5" />
    </>
  ),
  // Uma moeda só (a bolsa é a pilha de duas): o aro e o miolo.
  moeda: (
    <>
      <circle cx="12" cy="12" r="8" />
      <circle cx="12" cy="12" r="5" />
    </>
  ),
  // Escudo: o que se veste ou se usa na defesa.
  armadura: (
    <>
      <path d="M12 3.2 19 6v5.6c0 4.3-2.9 7.4-7 9.2-4.1-1.8-7-4.9-7-9.2V6Z" />
      <path d="M12 3.2v17.6M5.2 11h13.6" />
    </>
  ),
  // Caixinha: o objeto genérico.
  item: (
    <>
      <path d="M12 3 20 7.5v9L12 21l-8-4.5v-9Z" />
      <path d="M4 7.5 12 12l8-4.5M12 12v9" />
    </>
  ),
}
