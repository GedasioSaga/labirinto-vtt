/**
 * O PAINEL DA FERRAMENTA ZONA (Cidade viva, B4 e B5): pintar ou apagar, a zona que a próxima pincelada leva às salas e às
 * ruas, escolhida entre as zonas da campanha (cidade › zona, `Adventure.populacao`), o tamanho do pincel na rua, e quantas
 * salas, quanta rua e quantas bancas da feira na rua a cena já tem dela. O gesto é
 * `pixi/canvas/ponteiro/pincelDaZona.ts`; a escolha mora em `stores/ferramentaDaZona.ts`.
 */
import { useId, useMemo } from 'react'
import { bancasNasRuas } from '../../regras/populacao/bancasDaFeira'
import { areasNaZona } from '../../regras/populacao/efetivo'
import { casasDaMancha, ehRua } from '../../regras/populacao/rua/mancha'
import { useAdventureStore } from '../../stores/adventureStore'
import { cidadesDaCampanha } from '../../stores/aventura/seletores'
import { PINCEL_DA_ZONA, useFerramentaDaZona } from '../../stores/ferramentaDaZona'
import { useMapStore } from '../../stores/mapStore'
import type { AreaDeGente } from '../../types/mapa/vida'
import { irParaOMestre } from '../livro/irPara'
import { LinkDoLivro } from '../livro/LinkDoLivro'
import * as Z from './rotulosDaZona'

/** O que da cena já segue a zona: as salas, e as casas pintadas na rua (de todos os andares). */
function naCenaCom(gente: readonly AreaDeGente[] | undefined, zonaId: string | null): { salas: number; ruas: number; casas: number } {
  if (gente === undefined || zonaId === null) return { salas: 0, ruas: 0, casas: 0 }
  const ruas = gente.filter(ehRua).filter((a) => a.zona === zonaId)
  return { salas: areasNaZona(gente, zonaId) - ruas.length, ruas: ruas.length, casas: ruas.reduce((soma, a) => soma + casasDaMancha(a.mancha).length, 0) }
}

export function ZonaControls() {
  const cidades = useAdventureStore(cidadesDaCampanha)
  const zonaId = useFerramentaDaZona((s) => s.zonaId)
  const modo = useFerramentaDaZona((s) => s.modo)
  const tamanho = useFerramentaDaZona((s) => s.tamanho)
  const naSala = useFerramentaDaZona((s) => s.naSala)
  const { escolherModo, escolherNaSala, escolherTamanho, escolherZona } = useFerramentaDaZona.getState()
  const gente = useMapStore((s) => s.map.gente)
  const bancas = useMapStore((s) => (zonaId === null ? null : bancasNasRuas(s.map, zonaId)))
  const naCena = useMemo(() => naCenaCom(gente, zonaId), [gente, zonaId])
  const feira = Z.feiraNaRua(bancas, naCena.ruas)
  const campoId = useId()
  const tamanhoId = useId()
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
      <div className="lb-seg" role="radiogroup" aria-label={Z.MODO_DO_PINCEL}>
        {([['pintar', Z.PINTAR], ['apagar', Z.APAGAR]] as const).map(([qual, nome]) => (
          <button key={qual} type="button" role="radio" aria-checked={modo === qual} className="lb-seg__option" onClick={() => escolherModo(qual)}>
            {nome}
          </button>
        ))}
      </div>
      <label className="lb-label" htmlFor={campoId}>
        {Z.ROTULO_DA_ZONA}
      </label>
      <select
        id={campoId}
        className="lb-input"
        aria-describedby={dicaId}
        value={existe ? (zonaId ?? '') : ''}
        onChange={(e) => escolherZona(e.target.value === '' ? null : e.target.value)}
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
        {(modo === 'pintar' ? Z.DICA_DO_PINCEL : Z.DICA_DE_APAGAR)[naSala]}
      </p>
      <span className="lb-label">{Z.NA_SALA}</span>
      <div className="lb-seg" role="radiogroup" aria-label={Z.NA_SALA}>
        {(['toda', 'pedaco'] as const).map((qual) => (
          <button key={qual} type="button" role="radio" aria-checked={naSala === qual} className="lb-seg__option" onClick={() => escolherNaSala(qual)}>
            {Z.NOME_DO_NA_SALA[qual]}
          </button>
        ))}
      </div>
      <label className="lb-label" htmlFor={tamanhoId}>
        {Z.tamanhoDoPincel(tamanho, naSala)}
      </label>
      <input id={tamanhoId} className="lb-range" type="range" min={PINCEL_DA_ZONA.minimo} max={PINCEL_DA_ZONA.maximo} step={1} value={tamanho} onChange={(e) => escolherTamanho(Number(e.target.value))} />
      {existe && <p className="lb-field__hint">{Z.salasNaZona(naCena.salas)}</p>}
      {existe && naCena.casas > 0 && <p className="lb-field__hint">{Z.ruaPintada(naCena.casas)}</p>}
      {existe && naCena.casas > 0 && feira !== null && <p className="lb-field__hint">{feira}</p>}
    </div>
  )
}
