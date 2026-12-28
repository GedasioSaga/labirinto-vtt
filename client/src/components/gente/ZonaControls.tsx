/**
 * O PAINEL DA FERRAMENTA ZONA (Cidade viva, B4): a zona que a próxima pincelada leva às salas, escolhida entre as zonas
 * da campanha (cidade › zona, `Adventure.populacao`), e quantas salas da cena já a seguem. O gesto é
 * `pixi/canvas/ponteiro/pincelDaZona.ts`; a escolha mora em `stores/ferramentaDaZona.ts`.
 */
import { useId } from 'react'
import { areasNaZona } from '../../regras/populacao/efetivo'
import { useAdventureStore } from '../../stores/adventureStore'
import { cidadesDaCampanha } from '../../stores/aventura/seletores'
import { useFerramentaDaZona } from '../../stores/ferramentaDaZona'
import { useMapStore } from '../../stores/mapStore'
import { irParaOMestre } from '../livro/irPara'
import { LinkDoLivro } from '../livro/LinkDoLivro'
import * as Z from './rotulosDaZona'

export function ZonaControls() {
  const cidades = useAdventureStore(cidadesDaCampanha)
  const zonaId = useFerramentaDaZona((s) => s.zonaId)
  const naCena = useMapStore((s) => (zonaId === null ? 0 : areasNaZona(s.map.gente, zonaId)))
  const campoId = useId()
  const dicaId = useId()
  const temZona = cidades.some((c) => c.zonas.length > 0)
  if (!temZona) {
    return (
      <div className="lb-field">
        <p className="lb-field__hint">{Z.SEM_ZONAS_NA_CAMPANHA}</p>
        <LinkDoLivro rotulo={Z.IR_PARA_POPULACAO} aoClicar={irParaOMestre('populacao')} />
      </div>
    )
  }
  const existe = zonaId !== null && cidades.some((c) => c.zonas.some((z) => z.id === zonaId))
  return (
    <div className="lb-field">
      <label className="lb-label" htmlFor={campoId}>
        {Z.ROTULO_DA_ZONA}
      </label>
      <select
        id={campoId}
        className="lb-input"
        aria-describedby={dicaId}
        value={existe ? (zonaId ?? '') : ''}
        onChange={(e) => useFerramentaDaZona.getState().escolherZona(e.target.value === '' ? null : e.target.value)}
      >
        <option value="">{Z.NENHUMA_ESCOLHIDA}</option>
        {cidades
          .filter((c) => c.zonas.length > 0)
          .map((c) => (
            <optgroup key={c.id} label={c.nome}>
              {c.zonas.map((z) => (
                <option key={z.id} value={z.id}>
                  {Z.nomeDaZona(z.nome, z.padrao)}
                </option>
              ))}
            </optgroup>
          ))}
      </select>
      <p id={dicaId} className="lb-field__hint">
        {Z.DICA_DO_PINCEL}
      </p>
      {existe && <p className="lb-field__hint">{Z.salasNaZona(naCena)}</p>}
    </div>
  )
}
