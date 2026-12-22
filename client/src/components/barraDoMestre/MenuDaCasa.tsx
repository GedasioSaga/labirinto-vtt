/** O menu do botão direito de uma casa cheia da barra de atalhos (22/12/2026, item 45). */
import type { AcaoDaBarra, CasaDaBarra } from '../../lib/barraDoMestre/tipos'
import { acionaveisDaCena } from '../../regras/automacao/alavancasDoMapa'
import { useAdventureStore } from '../../stores/adventureStore'
import { useBarraDoMestreStore } from '../../stores/barraDoMestreStore'
import { MenuItem } from '../grimorio/Pop'
import { IconeDoLivro } from '../livro/icones'
import { IconeSolta } from './icones'
import { mundoDeAgora } from './mundoDaBarra'
import { tirarDaCasa } from './porNaCasa'

/** A mesma peça de outro jeito: a alavanca aciona ou só leva até ela; a rolagem vai à mesa ou fica com o mestre. */
function outroJeito(acao: AcaoDaBarra): { rotulo: string; detalhe: string; acao: AcaoDaBarra } | null {
  if (acao.tipo === 'automacao') {
    const { cenaId, onde, id } = acao
    return { rotulo: 'Só ir até ela', detalhe: 'O clique leva a câmera, sem acionar', acao: { tipo: 'peca', cenaId, peca: onde, id } }
  }
  if (acao.tipo === 'peca' && acao.peca !== 'ficha') {
    const { cenaId, peca, id } = acao
    const map = mundoDeAgora().mapa(cenaId)
    if (map === undefined || !acionaveisDaCena(map).some(({ acionavel }) => acionavel.tipo === peca && acionavel.id === id)) return null
    return { rotulo: 'Acionar ao clicar', detalhe: 'Roda o "Ao acionar" dela na hora', acao: { tipo: 'automacao', cenaId, onde: peca, id } }
  }
  if (acao.tipo !== 'rolagem') return null
  const { formula, escondida } = acao
  return escondida === true
    ? { rotulo: 'Rolar para a mesa ver', detalhe: 'Hoje só você vê o resultado', acao: { tipo: 'rolagem', formula } }
    : { rotulo: 'Rolar escondido', detalhe: 'Só você vê o resultado', acao: { tipo: 'rolagem', formula, escondida: true } }
}

export interface MenuDaCasaProps {
  casa: CasaDaBarra
  travada: boolean
  onTrocar: () => void
  onNomear: () => void
}

export function MenuDaCasa({ casa, travada, onTrocar, onNomear }: MenuDaCasaProps) {
  if (travada) {
    return (
      <MenuItem icone={<IconeSolta />} detalhe="Travada, nada muda de casa" onClick={() => useBarraDoMestreStore.getState().mudar({ travada: false })}>
        Destravar a barra
      </MenuItem>
    )
  }
  const outro = outroJeito(casa.acao)
  return (
    <>
      {outro !== null && (
        <MenuItem icone={<IconeDoLivro nome={casa.acao.tipo === 'automacao' ? 'mira' : casa.acao.tipo === 'peca' ? 'alavanca' : 'olho'} />} detalhe={outro.detalhe} onClick={() => useAdventureStore.getState().porNaBarra({ ...casa, acao: outro.acao })}>
          {outro.rotulo}
        </MenuItem>
      )}
      {casa.acao.tipo === 'rolagem' && (
        <MenuItem icone={<IconeDoLivro nome="ficha" />} onClick={onNomear}>
          Dar um nome…
        </MenuItem>
      )}
      <MenuItem icone={<IconeDoLivro nome="mais" />} onClick={onTrocar}>
        Trocar por outra coisa…
      </MenuItem>
      <MenuItem icone={<IconeDoLivro nome="lixo" />} atalho="Del" perigo onClick={() => tirarDaCasa(casa)}>
        Tirar da barra
      </MenuItem>
    </>
  )
}
