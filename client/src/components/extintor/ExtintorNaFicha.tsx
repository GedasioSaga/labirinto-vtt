import { useId, useState } from 'react'
import { ALCANCE_DO_EXTINTOR, CARGAS_DO_EXTINTOR, cargasQueRestam, comLigaDoExtintor, comNumeroDoExtintor, extintorPronto } from '../../regras/extintor'
import { useMapStore } from '../../stores/mapStore'
import type { Prop } from '../../types/map'
import { Acoes, Botao } from '../grimorio/Botao'
import { CampoFaixa } from '../grimorio/CampoFaixa'
import { Toggle } from '../Toggle'

const casas = (valor: number): string => (valor === 1 ? '1 casa' : `${valor} casas`)
const cargasNoTexto = (valor: number): string => (valor === 1 ? '1 carga' : `${valor} cargas`)

/** O resumo da seção fechada. */
export function resumoDoExtintor({ extintor }: Pick<Prop, 'extintor'>): string {
  if (extintor === undefined || extintor.desligado === true) return 'Só enfeite'
  const restam = cargasQueRestam(extintor)
  return restam === 0 ? 'Vazio' : cargasNoTexto(restam)
}

/** A seção "Extintor" da ficha (29/12/2026): liga e desliga, cargas, alcance, "Usar agora" e "Recarregar". */
export function ExtintorNaFicha({ prop }: { prop: Prop }) {
  const updateProp = useMapStore((estado) => estado.updateProp)
  const usar = useMapStore((estado) => estado.usarExtintor)
  const recarregar = useMapStore((estado) => estado.recarregarExtintor)
  const dica = useId()
  const [semFogo, setSemFogo] = useState(false)
  const { extintor } = prop
  const ligado = extintor !== undefined && extintor.desligado !== true
  return (
    <section className="lb-section">
      <div className="lb-field">
        <Toggle label="Apaga o fogo" checked={ligado} describedBy={dica} onChange={(liga) => updateProp(prop.id, { extintor: comLigaDoExtintor(extintor, liga) })} />
        <p id={dica} className="lb-field__hint">
          {ligado ? 'O jogador encostado usa e apaga o fogo que vê em volta. Cada uso gasta uma carga. O fogo solto, a fogueira e o muro de fogo, apagados, ficam com “Oculto no editor” ligado: desligue para reacender.' : 'Desligado, o extintor só enfeita.'}
        </p>
      </div>
      {ligado && (
        <>
          <CampoFaixa
            rotulo="Cargas"
            valor={extintor.cargas}
            min={CARGAS_DO_EXTINTOR.minimo}
            max={CARGAS_DO_EXTINTOR.maximo}
            onChange={(cargas) => updateProp(prop.id, { extintor: comNumeroDoExtintor(extintor, 'cargas', cargas) }, `extintor-cargas:${prop.id}`)}
          />
          <CampoFaixa
            rotulo="Alcance"
            valor={extintor.alcance ?? ALCANCE_DO_EXTINTOR.padrao}
            min={ALCANCE_DO_EXTINTOR.minimo}
            max={ALCANCE_DO_EXTINTOR.maximo}
            formatar={casas}
            onChange={(alcance) => updateProp(prop.id, { extintor: comNumeroDoExtintor(extintor, 'alcance', alcance) }, `extintor-alcance:${prop.id}`)}
          />
          <p className="lb-field__hint">{cargasQueRestam(extintor) === 0 ? 'Vazio.' : `Restam ${cargasNoTexto(cargasQueRestam(extintor))}.`}</p>
          <Acoes>
            <Botao disabled={extintorPronto(prop) === null} onClick={() => setSemFogo(!usar(prop.id))}>
              Usar agora
            </Botao>
            <Botao
              disabled={(extintor.usadas ?? 0) === 0}
              onClick={() => {
                recarregar(prop.id)
                setSemFogo(false)
              }}
            >
              Recarregar
            </Botao>
          </Acoes>
          <p className="lb-field__hint" role="status">
            {semFogo ? 'Não há fogo ao alcance. Nenhuma carga foi gasta.' : ''}
          </p>
        </>
      )}
    </section>
  )
}
