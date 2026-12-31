import { useId } from 'react'
import { escolhasDaErupcao } from '../../regras/erupcao'
import { LIMITES_DA_ERUPCAO } from '../../regras/relevo/medidas'
import type { EscolhasDaErupcao, VulcaoDaMontanha } from '../../types/mapa/vulcao'
import { CampoDeCorComPipeta } from '../CampoDeCorComPipeta'
import { CollapsibleSection } from '../CollapsibleSection'
import { Regua } from '../cidade/Regua'
import { Chave } from './EscolhasDoRelevo'

/**
 * O QUE O VULCÃO SOLTA, no cartão dele. Fumegando, só a fumaça; em erupção, tudo. A força, a duração e a pausa ficam à vista, com o botão
 * que solta uma na hora; o resto, em "O que ela solta". Dormindo, nada: não há o que mexer.
 */

type Medida = keyof typeof LIMITES_DA_ERUPCAO
type Mudar = (muda: Partial<EscolhasDaErupcao>, juntar?: string) => void

const tempo = (s: number): string => {
  if (s < 60) return `${s} s`
  const sobra = s % 60
  return sobra === 0 ? `${s / 60} min` : `${Math.floor(s / 60)} min ${sobra} s`
}
const parte = (n: number): string => `${n}%`
const quadrados = (n: number): string => `${n} quadrados`

export function ErupcaoNoCartao({ vulcao, mudar }: { readonly vulcao: VulcaoDaMontanha; readonly mudar: Mudar }) {
  const idDaCor = useId()
  if (vulcao.atividade === 'dormindo') return null
  const e = escolhasDaErupcao(vulcao)
  const medida = (nome: Medida, rotulo: string, passo: number, dizer: (n: number) => string) => (
    <Regua id={`lb-erupcao-${nome}`} rotulo={rotulo} limites={LIMITES_DA_ERUPCAO[nome]} passo={passo} dizer={dizer} valor={e[nome]} aoMudar={(v, juntar) => mudar({ [nome]: v }, juntar)} />
  )
  const fumaca = (
    <>
      <Chave ligada={e.fumaca} aoMudar={(sim) => mudar({ fumaca: sim })} dica="A coluna que sai da cratera e anda no vento da cena.">Fumaça</Chave>
      {e.fumaca && (
        <div className="lb-field">
          <label className="lb-label" htmlFor={idDaCor}>Cor da fumaça</label>
          <CampoDeCorComPipeta id={idDaCor} value={e.corDaFumaca} onChange={(corDaFumaca) => mudar({ corDaFumaca }, 'cor-da-fumaca-do-vulcao')} />
        </div>
      )}
    </>
  )
  if (vulcao.atividade === 'fumegando') {
    return (
      <CollapsibleSection id="relevo-vulcao-fumaca" title="Fumaça do vulcão" defaultOpen={false} headingLevel={3} lazy>
        {medida('forca', 'Força', 1, parte)}
        {fumaca}
      </CollapsibleSection>
    )
  }
  return (
    <>
      {medida('forca', 'Força da erupção', 1, parte)}
      {medida('duracao', 'Quanto dura', 1, tempo)}
      <Chave ligada={e.umaVez === true} aoMudar={(sim) => mudar({ umaVez: sim })} dica="Ele fica quieto, só com fumaça, até você soltar, ou até uma alavanca ou um cronômetro soltar por você.">Só quando eu soltar</Chave>
      {e.umaVez !== true && medida('intervalo', 'Uma a cada', 5, tempo)}
      <div className="lb-field">
        <button type="button" className="lb-btn lb-btn--block" onClick={() => mudar({ desde: Date.now() })}>Soltar uma agora</button>
        <p className="lb-field__hint">{e.umaVez === true ? 'Uma só: depois ele se acalma.' : e.intervalo <= e.duracao ? 'A pausa é menor que a erupção: ela não para.' : 'As seguintes contam desta.'}</p>
      </div>
      <CollapsibleSection id="relevo-vulcao-erupcao" title="O que ela solta" defaultOpen={false} headingLevel={3} lazy>
        {fumaca}
        <Chave ligada={e.pedras} aoMudar={(sim) => mudar({ pedras: sim })} dica="Saem da cratera em arco. Não caem em sala coberta.">Pedras</Chave>
        {e.pedras && (
          <>
            {medida('quantasPedras', 'Quantas pedras', 1, parte)}
            {medida('alcance', 'Até onde caem', 1, quadrados)}
            <Chave ligada={e.marcas} aoMudar={(sim) => mudar({ marcas: sim })} dica="O chão fica em brasa onde a pedra bate, e esfria.">Marca no chão</Chave>
            {e.marcas && medida('tempoDaMarca', 'Tempo da marca', 1, tempo)}
            <Chave ligada={e.dano} aoMudar={(sim) => mudar({ dano: sim })} dica="Fere, no começo da vez, quem está a céu aberto e ao alcance das pedras.">Dano a céu aberto</Chave>
            {e.dano && medida('quantoDano', 'Quanto tira', 1, String)}
          </>
        )}
        <Chave ligada={e.cinza} aoMudar={(sim) => mudar({ cinza: sim })} dica="Cinza cai no mapa enquanto ele estiver em erupção.">Cinza no ar</Chave>
        <Chave ligada={e.tremor} aoMudar={(sim) => mudar({ tremor: sim })} dica="A tela treme de leve nos estouros grandes. Quem usa menos movimento não sente.">Tremor</Chave>
        <Chave ligada={e.clarao} aoMudar={(sim) => mudar({ clarao: sim })} dica="A tela clareia um pouco a cada estouro.">Clarão</Chave>
        {(e.cinza || e.tremor || e.clarao) && (
          <Chave ligada={e.longe} aoMudar={(sim) => mudar({ longe: sim })} dica="Desligado, só quem vê a cratera sente a cinza, o tremor e o clarão.">Quem está longe também sente</Chave>
        )}
      </CollapsibleSection>
    </>
  )
}
