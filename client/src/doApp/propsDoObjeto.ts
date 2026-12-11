import type { ComponentProps } from 'react'
import type { PropertiesPanel } from '../components/PropertiesPanel'
import { useMapStore } from '../stores/mapStore'
import { setPropImageShownToPlayers, setPropLabelForPlayers } from '../stores/propPlayerLook'
import type { Prop } from '../types/map'
import { reportFileError } from './ajudantesDoEditor'

type PropsDoPainel = ComponentProps<typeof PropertiesPanel>

/** As props do objeto selecionado no painel de propriedades (giro, vista do jogador, móvel e item no chão). */
export type PropsDoObjetoNoPainel = Pick<PropsDoPainel, 'selectedProp' | 'propTransform' | 'propPlayer' | 'propMobilia' | 'itemNoChao'>

/** Os controles do objeto selecionado: cada mudança passa pelo histórico (Ctrl+Z), como antes de sair do App. */
export function propsDoObjetoNoPainel(selectedProp: Prop | null): PropsDoObjetoNoPainel {
  const acoes = useMapStore.getState()
  return {
    selectedProp: selectedProp,
    propTransform: {
      onRotationChange: (rotation) => selectedProp && acoes.updateProp(selectedProp.id, { rotation }),
      onLockedChange: (locked) => selectedProp && acoes.updateProp(selectedProp.id, { locked }),
      onHiddenChange: (hidden) => selectedProp && acoes.updateProp(selectedProp.id, { hidden }),
      onSecretChange: (secret) => selectedProp && useMapStore.getState().setItemSecret('prop', selectedProp.id, secret),
    },
    propPlayer: {
      onLabelChange: (label) => selectedProp && setPropLabelForPlayers(selectedProp.id, label),
      onShowImageChange: (show) => {
        if (!selectedProp) return
        // Ler o arquivo e reduzir a imagem é assíncrono: o erro vira o
        // mesmo aviso de "trocar a imagem do token", e o interruptor fica
        // desligado (nada foi gravado).
        setPropImageShownToPlayers(selectedProp.id, show).catch((err: unknown) =>
          reportFileError('preparar a imagem do objeto para os jogadores', err),
        )
      },
    },
    // Tipo, vista e aparência do móvel: cada troca é um passo do Ctrl+Z,
    // e o arrastar num seletor de cor vira um passo só (`mapStore`).
    propMobilia: {
      onTipoChange: acoes.trocarTipoDoMovel,
      onVistaChange: acoes.trocarVistaDoMovel,
      onFormaChange: acoes.trocarFormaDoTapete,
      onTamanhoDoFogoChange: acoes.trocarTamanhoDoFogo,
      onFormaDosPratosChange: acoes.trocarFormaDosPratos,
      onFogoChange: acoes.trocarFogoDoMovel,
      onFormaDaPilhaChange: acoes.trocarFormaDaPilha,
      onFormaDoChafarizChange: acoes.trocarFormaDoChafariz,
      onAguaDoChafarizChange: acoes.trocarAguaDoChafariz,
      onVentoChange: acoes.trocarVentoDoMovel,
      onFormaDaPonteChange: acoes.trocarFormaDaPonte,
      onFormaDaCovaChange: acoes.trocarFormaDaCova,
      onVersaoChange: acoes.trocarVersaoDoMovel,
      onNeveDaMontanhaChange: acoes.trocarNeveDaMontanha,
      onPinturaChange: acoes.trocarPintura,
      onFormaDoMoinhoChange: acoes.trocarFormaDoMoinho,
      onAparenciaChange: acoes.setAparenciaDoMovel,
    },
    // ITEM NO CHÃO: nome, modo de pegar e pilha são um passo do Ctrl+Z cada; a forma (estrela, imagem, pino) também.
    itemNoChao: {
      onChange: (item) => selectedProp && acoes.updateProp(selectedProp.id, { item }),
      onTrocarForma: (forma) => selectedProp && useMapStore.getState().trocarFormaDoItem(selectedProp.id, forma),
    },
  }
}
