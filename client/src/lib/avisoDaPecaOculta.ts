import { useMapStore } from '../stores/mapStore'
import { useToastStore } from '../stores/toastStore'
import type { Prop } from '../types/map'

/**
 * A PEÇA QUE NASCE OCULTA (29/12/2026): a mancha de luminol. O mestre a punha no mapa, a via, e não sabia que os jogadores não a
 * viam. Um aviso só, por mais manchas que ele ponha em seguida: o botão vale para a última.
 */
export function avisarQueNasceuOculta({ id, secret }: Pick<Prop, 'id' | 'secret'>): void {
  if (secret !== true) return
  useToastStore.getState().push('info', 'A mancha de luminol nasce oculta: os jogadores só a veem quando você mostrar.', undefined, {
    chave: 'nasceu-oculta',
    actions: [{ label: 'Mostrar agora', run: () => mostrar(id) }],
  })
}

/** Só mostra: o botão velho de um aviso não mexe na peça que já saiu do mapa nem na que já foi mostrada. */
function mostrar(id: string): void {
  const { map, setItemSecret } = useMapStore.getState()
  if (map.props.some((p) => p.id === id && p.secret === true)) setItemSecret('prop', id, false)
}
