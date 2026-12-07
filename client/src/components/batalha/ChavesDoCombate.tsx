import { useEffect, useState } from 'react'
import { NOMES_DOS_ESTILOS } from '../../lib/dados3d/estilos'
import { ligarSomDoCombate, ouvirMudoDoCombate, somDoCombateLigado } from '../../lib/sons/sonsDoCombate'
import { cameraDaBatalhaLigada, ligarCameraDaBatalha, ouvirCameraDaBatalha } from '../../pixi/cameraDaBatalha'
import { proximoEstilo, useEstiloDoDado } from '../../stores/estiloDoDado'

/**
 * As CHAVES DO COMBATE, guardadas neste computador:
 *
 *   BotaoDoSomDoCombate      D5: liga e desliga os sons do combate (ligados por padrão).
 *   BotaoDaCameraDaBatalha   D7: o mestre desliga a câmera que traz a ficha da vez
 *                            para a vista (ligada por padrão). Feito para o painel da
 *                            batalha do mestre: quem monta o painel põe onde couber.
 *   BotaoDoEstiloDoDado      E7 dos dados 3D: Papel, Latão ou Cor (Papel por padrão),
 *                            para todas as mesas 3D (teste da batalha e rolador livre).
 *
 * Os do combate são o mesmo carimbo pequeno do rodapé do menu (`.bt-botao--p`), com o
 * estado no texto ("Som: ligado") e, nas chaves de liga e desliga, em `aria-pressed`.
 */

export function BotaoDoSomDoCombate() {
  const [ligado, setLigado] = useState(somDoCombateLigado)
  useEffect(() => ouvirMudoDoCombate(() => setLigado(somDoCombateLigado())), [])
  return (
    <button
      type="button"
      className="bt-botao bt-botao--p bt-chave-do-combate"
      aria-pressed={ligado}
      title={ligado ? 'Desliga os sons do combate neste computador' : 'Liga os sons do combate neste computador'}
      onClick={() => ligarSomDoCombate(!ligado)}
    >
      Som: {ligado ? 'ligado' : 'mudo'}
    </button>
  )
}

export function BotaoDaCameraDaBatalha() {
  const [ligada, setLigada] = useState(cameraDaBatalhaLigada)
  // A mesa da batalha também troca a chave (o "Mais" dela): o botão acompanha.
  useEffect(() => ouvirCameraDaBatalha(() => setLigada(cameraDaBatalhaLigada())), [])
  return (
    <button
      type="button"
      className="bt-botao bt-botao--p bt-chave-do-combate"
      aria-pressed={ligada}
      title={ligada ? 'A câmera traz a ficha da vez para a vista quando ela está fora da tela ou na borda' : 'A câmera fica onde você deixar'}
      onClick={() => ligarCameraDaBatalha(!ligada)}
    >
      Câmera segue a vez: {ligada ? 'sim' : 'não'}
    </button>
  )
}

/**
 * O estilo dos dados 3D (`stores/estiloDoDado.ts`): o clique passa ao próximo (Papel, Latão, Cor e volta) e a
 * próxima rolagem já sai nele. Um controle, um estado: o mesmo botão mora no rodapé da batalha (onde o Som está) e,
 * com `variante="painel"`, no painel Dados, porque o rolador livre existe fora da batalha. Três estados não cabem
 * em `aria-pressed`: o estado vai no texto, que é o nome do botão.
 */
export function BotaoDoEstiloDoDado({ variante = 'combate' }: { variante?: 'combate' | 'painel' }) {
  const estilo = useEstiloDoDado((s) => s.estilo)
  const trocar = useEstiloDoDado((s) => s.trocar)
  return (
    <button
      type="button"
      className={variante === 'painel' ? 'lb-dice-form__estilo' : 'bt-botao bt-botao--p bt-chave-do-combate'}
      title={`O estilo dos dados 3D neste computador. Clique para ${NOMES_DOS_ESTILOS[proximoEstilo(estilo)]}`}
      onClick={trocar}
    >
      Dado: {NOMES_DOS_ESTILOS[estilo]}
    </button>
  )
}
