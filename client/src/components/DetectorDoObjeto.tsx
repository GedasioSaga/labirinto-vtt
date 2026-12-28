import { CampoFaixa } from './grimorio/CampoFaixa'
import { CampoLiga } from './grimorio/CampoLiga'
import { detectorEmVigor, detectorLigado, FORCA_DO_DETECTOR, SEGUNDOS_DO_DETECTOR, VERSAO_DESLIGADA, VERSAO_LIGADA } from '../lib/mobilia/detector'
import type { DetectorDoObjeto as EscolhasDoDetector, Prop } from '../types/mapa/objetos'

const POR_CENTO = 100
const PASSO_DO_TEMPO = 0.5

const emSegundos = (segundos: number): string => `${segundos.toLocaleString('pt-BR')} s`
const falarSegundos = (segundos: number): string => `${segundos.toLocaleString('pt-BR')} ${segundos > 1 ? 'segundos' : 'segundo'}`
const emPorCento = (zero: string) => (valor: number): string => (valor === 0 ? zero : `${valor} %`)

interface DetectorDoObjetoProps {
  prop: Prop
  /** Ligar e desligar é trocar a versão: a luzinha verde do desenho e o apito são a mesma coisa. */
  onVersao: (versao: string) => void
  /** Só a barra que mudou; o arrasto de uma é um passo do Ctrl+Z. */
  onMudar: (mudanca: EscolhasDoDetector) => void
}

/** O PÓRTICO DETECTOR na ficha do objeto (28/12/2026, `lib/mobilia/detector.ts`). */
export function DetectorDoObjeto({ prop, onVersao, onMudar }: DetectorDoObjetoProps) {
  const ligado = detectorLigado(prop)
  const { segundos, luz, som } = detectorEmVigor(prop)
  return (
    <>
      <CampoLiga
        rotulo="Acende e apita quando alguém passa"
        ajuda="A luzinha verde mostra aos jogadores que ele está ligado."
        ligado={ligado}
        onChange={(liga) => onVersao(liga ? VERSAO_LIGADA : VERSAO_DESLIGADA)}
      />
      {ligado && (
        <>
          <CampoFaixa
            rotulo="Tempo aceso"
            valor={segundos}
            min={SEGUNDOS_DO_DETECTOR.minimo}
            max={SEGUNDOS_DO_DETECTOR.maximo}
            passo={PASSO_DO_TEMPO}
            formatar={emSegundos}
            falar={falarSegundos}
            onChange={(novo) => onMudar({ segundos: novo })}
          />
          <CampoFaixa
            rotulo="Força da luz"
            valor={Math.round(luz * POR_CENTO)}
            min={FORCA_DO_DETECTOR.minima * POR_CENTO}
            max={FORCA_DO_DETECTOR.maxima * POR_CENTO}
            passo={5}
            formatar={emPorCento('Sem luz')}
            onChange={(nova) => onMudar({ luz: nova / POR_CENTO })}
          />
          <CampoFaixa
            rotulo="Volume do apito"
            valor={Math.round(som * POR_CENTO)}
            min={FORCA_DO_DETECTOR.minima * POR_CENTO}
            max={FORCA_DO_DETECTOR.maxima * POR_CENTO}
            passo={5}
            formatar={emPorCento('Sem som')}
            onChange={(novo) => onMudar({ som: novo / POR_CENTO })}
          />
        </>
      )}
    </>
  )
}
