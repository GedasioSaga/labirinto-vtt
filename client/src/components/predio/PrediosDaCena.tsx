import { useId, type ReactNode } from 'react'
import { roomHasRoof } from '../../lib/roomOps'
import { useMapStore } from '../../stores/mapStore'
import { ALTURAS_DO_ANDAR, EFEITOS_DOS_PREDIOS_PADRAO, LIMITES_DOS_EFEITOS_DOS_PREDIOS, type EfeitosDosPredios } from '../../types/mapa/predios'
import { CampoSeg } from '../grimorio/CampoSeg'
import { ReguaDaSombra } from '../livro/ReguaDaSombra'
import { Toggle } from '../Toggle'
import { DA_CENA, NOME_DA_ALTURA } from './rotulosDoPredio'
import './predio.css'

const PASSO_DA_SOMBRA = 5
const PASSO_DO_CORTE_MS = 20
const PASSO_DO_VEU = 1

const faixaDe = (efeito: 'sombra' | 'corte' | 'veu') => {
  const { min, max } = LIMITES_DOS_EFEITOS_DOS_PREDIOS[efeito]
  return { minimo: min, maximo: max, padrao: EFEITOS_DOS_PREDIOS_PADRAO[efeito].valor }
}
const emSegundos = (ms: number): string => `${(ms / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} s`

/** Um efeito: a chave, o que ela faz agora e, ligada, o valor. */
function Efeito(props: { chave: string; ligado: boolean; sobre: string; desligado: string; aoLigar: (ligado: boolean) => void; children: ReactNode }) {
  const id = useId()
  return (
    <>
      <Toggle label={props.chave} checked={props.ligado} describedBy={id} onChange={props.aoLigar} />
      <p id={id} className="lb-field__hint">
        {props.ligado ? props.sobre : props.desligado}
      </p>
      {props.ligado && props.children}
    </>
  )
}

/**
 * OS PRÉDIOS DA CENA (Cidade viva, A2 a A5) na página "Esta cena" do Livro: aparece com a primeira sala que é prédio. Só os efeitos
 * que já fazem alguma coisa no mapa; as janelas acesas e o figurante que abre a porta entram quando existirem.
 */
export function PrediosDaCena() {
  const temPredio = useMapStore((s) => s.map.regions.some((r) => r.room?.predio !== undefined && roomHasRoof(r.room)))
  const efeitos = useMapStore((s) => s.map.predios)
  const mudarPrediosDaCena = useMapStore((s) => s.mudarPrediosDaCena)
  if (!temPredio) return null
  const { altura, sombra, corte, veu } = { ...EFEITOS_DOS_PREDIOS_PADRAO, ...efeitos }
  const mudar = (mudanca: EfeitosDosPredios, juntar?: string) => mudarPrediosDaCena({ ...efeitos, ...mudanca }, juntar)
  return (
    <div className="lb-field lb-predios-da-cena" data-predios-da-cena="">
      <h2 className="lb-eyebrow">{DA_CENA.titulo}</h2>
      <Efeito chave={DA_CENA.altura} ligado={altura.ligado} sobre={DA_CENA.sobreAAltura} desligado={DA_CENA.semAltura} aoLigar={(ligado) => mudar({ altura: { ...altura, ligado } })}>
        <CampoSeg
          nomeAcessivel="Altura de cada andar"
          opcoes={ALTURAS_DO_ANDAR.map((valor) => ({ valor, rotulo: NOME_DA_ALTURA[valor] }))}
          valor={altura.valor}
          onChange={(valor) => mudar({ altura: { ...altura, valor } })}
        />
      </Efeito>
      <Efeito chave={DA_CENA.sombra} ligado={sombra.ligado} sobre={DA_CENA.sobreASombra} desligado={DA_CENA.semSombra} aoLigar={(ligado) => mudar({ sombra: { ...sombra, ligado } })}>
        <ReguaDaSombra titulo={DA_CENA.forca} mostra={`${sombra.valor}%`} faixa={faixaDe('sombra')} passo={PASSO_DA_SOMBRA} valor={sombra.valor} aoMudar={(valor) => mudar({ sombra: { ...sombra, valor } }, 'predios-sombra')} />
      </Efeito>
      <Efeito chave={DA_CENA.corte} ligado={corte.ligado} sobre={DA_CENA.sobreOCorte} desligado={DA_CENA.semCorte} aoLigar={(ligado) => mudar({ corte: { ...corte, ligado } })}>
        <ReguaDaSombra titulo={DA_CENA.tempo} mostra={emSegundos(corte.valor)} faixa={faixaDe('corte')} passo={PASSO_DO_CORTE_MS} valor={corte.valor} aoMudar={(valor) => mudar({ corte: { ...corte, valor } }, 'predios-corte')} />
      </Efeito>
      <Efeito chave={DA_CENA.veu} ligado={veu.ligado} sobre={DA_CENA.sobreOVeu} desligado={DA_CENA.semVeu} aoLigar={(ligado) => mudar({ veu: { ...veu, ligado } })}>
        <ReguaDaSombra titulo={DA_CENA.opacidade} mostra={`${veu.valor}%`} faixa={faixaDe('veu')} passo={PASSO_DO_VEU} valor={veu.valor} aoMudar={(valor) => mudar({ veu: { ...veu, valor } }, 'predios-veu')} />
      </Efeito>
    </div>
  )
}
