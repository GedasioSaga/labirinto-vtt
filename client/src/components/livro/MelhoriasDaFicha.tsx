import { NOME_DA_OBRA, textoDoEfeito } from '../../puzzles/barco/barco'
import { melhoriasDaFicha, tirarDaFicha, type MelhoriaNaFicha } from '../../puzzles/barco/noMapa'
import { useMapStore } from '../../stores/mapStore'
import '../controlesDoMinigame/barcoDoMapa.css'

/**
 * AS MELHORIAS DESTE BARCO, na ficha dele (25/12/2026): o que os puzzles somaram, cada uma com "Tirar". É a ficha que sabe o
 * que tem, e não o puzzle: apagado, trocado de jogo ou deixado na cena de onde o barco foi copiado, dá para tirar daqui.
 */
export function MelhoriasDaFicha({ tokenId }: { tokenId: string }) {
  const map = useMapStore((estado) => estado.map)
  const mudar = useMapStore((estado) => estado.mudarBarcoDoPuzzle)
  const melhorias = melhoriasDaFicha(map, tokenId)
  if (melhorias.length === 0) return null
  const nomeDoPuzzle = (id: string): string => map.desafios?.find((desafio) => desafio.id === id)?.nome ?? 'um puzzle que não está mais neste mapa'
  return (
    <section className="lb-section" aria-label="Melhorias deste barco">
      <span className="lb-label">Melhorias deste barco</span>
      <ul className="pdp-barco">
        {melhorias.map((melhoria) => (
          <li key={`${melhoria.de}-${melhoria.id}`}>
            <span>
              <b>{NOME_DA_OBRA[melhoria.id]}</b> {oQueSomou(melhoria)}
              <small>De {nomeDoPuzzle(melhoria.de)}</small>
            </span>
            <button type="button" className="lb-btn" aria-label={`Tirar do barco: ${NOME_DA_OBRA[melhoria.id]}`} onClick={() => mudar((antes) => tirarDaFicha(antes, tokenId, melhoria))}>
              Tirar
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** O barco no teto de lugares recebe a melhoria sem ganhar nenhum: a lista diz isso em vez de "0 lugares a mais". */
function oQueSomou(melhoria: MelhoriaNaFicha): string {
  return melhoria.valor === 0 ? 'não coube nenhum lugar a mais' : (textoDoEfeito(melhoria) ?? '')
}
