import { PAGINAS_DA_BARRA } from '../../lib/barraDoMestre/tipos'
import { useBarraDoMestreStore } from '../../stores/barraDoMestreStore'
import { CampoLiga } from '../grimorio/CampoLiga'
import { Ficha } from '../grimorio/Ficha'
import { IconeDaBarra } from './icones'

/** A ficha "Barra de atalhos" da página Mesa (22/12/2026, item 45). Traz a própria moldura. */
export function PreferenciaDaBarra() {
  const ligada = useBarraDoMestreStore((s) => s.ligada)
  const travada = useBarraDoMestreStore((s) => s.travada)
  const mudar = useBarraDoMestreStore((s) => s.mudar)
  return (
    <Ficha titulo="Barra de atalhos" icone={<IconeDaBarra />} resumo={ligada ? 'Ligada' : 'Desligada'}>
      <CampoLiga rotulo="Mostrar a barra" ajuda="Fica no pé do mapa, só para você" ligado={ligada} onChange={(agora) => mudar({ ligada: agora })} />
      <CampoLiga rotulo="Travar" ajuda="Nada entra, sai nem muda de casa" ligado={travada} onChange={(agora) => mudar({ travada: agora })} />
      <p className="gr-nota">
        Arraste para ela um som, uma cena, uma ficha, uma alavanca ou uma rolagem, ou clique numa casa vazia. São {PAGINAS_DA_BARRA} páginas; Shift+1 a Shift+0 usam as casas da página à vista.
      </p>
    </Ficha>
  )
}
