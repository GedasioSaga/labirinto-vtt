/**
 * OS CAMPOS DOS EVENTOS QUE NÃO SE APONTAM NO MAPA (automação dos acionáveis, fatia d2; plano §4, "Outros eventos"),
 * embaixo da linha do evento:
 * - estado: qual estado da aventura e o valor que ele passa a ter;
 * - relógio: qual relógio da mesa, PELO NOME que o mestre deu (o verbo e o tempo ficam na linha);
 * - avisar: para quem (só quem tocou, ou quem está numa sala), a frase e o som. O som ainda não toca nos jogadores, então
 *   o campo aparece desligado com o porquê (o controle que não faz nada não finge que faz).
 * Cada mudança é um passo do Ctrl+Z; a frase digitada junta num passo só.
 */
import { useId } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { cortarFrase, FRASE_DA_AUTOMACAO_MAX } from '../../regras/automacao/limites'
import { salaEm } from '../../regras/mundoQueMuda'
import { useMapStore, type AcionavelDoMapa } from '../../stores/mapStore'
import type { EfeitoDaAutomacao, MapData } from '../../types/map'
import { CampoSeg } from '../grimorio/CampoSeg'
import type { NomesDaFicha } from './nomesDeFora'
import * as R from './rotulosDoAoAcionar'

const SEPARADOR = '\u0000'

/** A sala onde o acionável está (o "quem está na sala" começa por ela). */
function salaDoAcionavel(map: MapData, acionavel: AcionavelDoMapa): string | undefined {
  const item = acionavel.tipo === 'objeto' ? map.props.find((p) => p.id === acionavel.id) : map.pins.find((p) => p.id === acionavel.id)
  return item === undefined ? undefined : salaEm(map, item.piso ?? 0, item)?.id
}

interface CamposProps {
  acionavel: AcionavelDoMapa
  efeito: EfeitoDaAutomacao
  nomes: NomesDaFicha
  trocar: (novo: EfeitoDaAutomacao, juntar?: string) => void
}

function CamposDoAviso({ acionavel, efeito, trocar }: Omit<CamposProps, 'nomes'> & { efeito: Extract<EfeitoDaAutomacao, { tipo: 'avisar' }> }) {
  const ids = useId()
  const salas = useMapStore(useShallow((s) => s.map.regions.flatMap((r) => (r.room === undefined || r.room === null ? [] : [`${r.id}${SEPARADOR}${r.room.name.trim() || 'Sala sem nome'}`]))))
  return (
    <>
      <CampoSeg<'quemTocou' | 'sala'>
        nomeAcessivel={R.PARA_QUEM}
        opcoes={[
          { valor: 'quemTocou', rotulo: R.SO_QUEM_TOCOU },
          { valor: 'sala', rotulo: R.A_SALA },
        ]}
        valor={efeito.valor}
        onChange={(valor) => {
          if (valor === efeito.valor) return
          const sala = valor === 'sala' ? (salaDoAcionavel(useMapStore.getState().map, acionavel) ?? salas[0]?.split(SEPARADOR)[0] ?? '') : ''
          trocar({ ...efeito, valor, alvo: sala })
        }}
      />
      {efeito.valor === 'sala' && (
        <div className="lb-ao-acionar__linha">
          <label className="lb-label" htmlFor={`${ids}-sala`}>
            {R.SALA}
          </label>
          <select id={`${ids}-sala`} className="gr-entrada" value={efeito.alvo} onChange={(e) => trocar({ ...efeito, alvo: e.target.value })}>
            {!salas.some((s) => s.startsWith(`${efeito.alvo}${SEPARADOR}`)) && <option value={efeito.alvo}>—</option>}
            {salas.map((linha) => {
              const [id = '', nome = ''] = linha.split(SEPARADOR)
              return (
                <option key={id} value={id}>
                  {nome}
                </option>
              )
            })}
          </select>
        </div>
      )}
      <div className="lb-field">
        <label className="lb-label" htmlFor={`${ids}-frase`}>
          {R.FRASE_DO_AVISO}
        </label>
        <input
          id={`${ids}-frase`}
          className="gr-entrada"
          maxLength={FRASE_DA_AUTOMACAO_MAX}
          placeholder="A água some pelo ralo; uma grade range."
          value={efeito.frase}
          onChange={(e) => trocar({ ...efeito, frase: cortarFrase(e.target.value) }, `aviso:${acionavel.id}:frase`)}
        />
      </div>
      <div className="lb-field">
        <label className="lb-label" htmlFor={`${ids}-som`}>
          {R.SOM_DO_AVISO}
        </label>
        <select id={`${ids}-som`} className="gr-entrada" disabled aria-describedby={`${ids}-som-dica`} value="">
          <option value="">Nenhum</option>
        </select>
        <p className="lb-field__hint" id={`${ids}-som-dica`}>
          {R.SOM_AINDA_NAO}
        </p>
      </div>
      {!efeito.ligado && <p className="lb-field__hint">{R.AVISO_DESLIGADO}</p>}
    </>
  )
}

/** Os campos do estado, do relógio e do aviso; `null` nos outros tipos (eles se apontam no mapa). */
export function CamposDeFora({ acionavel, efeito, nomes, trocar }: CamposProps) {
  const ids = useId()
  if (efeito.tipo === 'avisar') return <CamposDoAviso acionavel={acionavel} efeito={efeito} trocar={trocar} />
  if (efeito.tipo === 'estado') {
    const estado = nomes.estados.find((e) => e.id === efeito.alvo)
    return (
      <div className="lb-ao-acionar__linha">
        <label className="lb-label" htmlFor={`${ids}-estado`}>
          {R.ESTADO}
        </label>
        <select
          id={`${ids}-estado`}
          className="gr-entrada"
          value={estado?.id ?? ''}
          onChange={(e) => {
            const escolhido = nomes.estados.find((s) => s.id === e.target.value)
            if (escolhido !== undefined) trocar({ ...efeito, alvo: escolhido.id, valor: escolhido.valores.find((v) => v !== escolhido.atual) ?? escolhido.atual })
          }}
        >
          {estado === undefined && <option value="">—</option>}
          {nomes.estados.map((s) => (
            <option key={s.id} value={s.id}>
              {s.nome}
            </option>
          ))}
        </select>
        {estado !== undefined && (
          <select className="gr-entrada" aria-label={`${R.VALOR}: ${estado.nome}`} value={efeito.valor} onChange={(e) => trocar({ ...efeito, valor: e.target.value })}>
            {estado.valores.map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>
        )}
      </div>
    )
  }
  if (efeito.tipo === 'relogio') {
    const existe = nomes.relogios.some((r) => r.id === efeito.alvo)
    return (
      <div className="lb-ao-acionar__linha">
        <label className="lb-label" htmlFor={`${ids}-relogio`}>
          {R.RELOGIO}
        </label>
        <select id={`${ids}-relogio`} className="gr-entrada" value={efeito.alvo} onChange={(e) => trocar({ ...efeito, alvo: e.target.value })}>
          {!existe && <option value={efeito.alvo}>{R.RELOGIO_SUMIU}</option>}
          {nomes.relogios.map((r) => (
            <option key={r.id} value={r.id}>
              {r.nome.trim() === '' ? 'Relógio sem nome' : r.nome}
            </option>
          ))}
        </select>
      </div>
    )
  }
  return null
}
