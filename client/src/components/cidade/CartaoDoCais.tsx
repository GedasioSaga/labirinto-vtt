import type { ReactNode } from 'react'
import { FEITIOS_DO_CAIS, LARGURAS_DO_CAIS, type FeitioDoCais } from '../../regras/cidade/mar/travessias'
import { fazerNaCidade } from '../../stores/cidade/fazerACidade'
import { useFerramentaDoBairro, type CaisNovo } from '../../stores/ferramentaDoBairro'
import { ApagarNoFim, Cabeca } from './Cabeca'
import { Escolha, emQuadrados } from './Escolha'
import { Regua } from './Regua'

const O_QUE_POR: readonly { readonly id: CaisNovo['oQue']; readonly nome: string }[] = [
  { id: 'cais', nome: FEITIOS_DO_CAIS.cais.nome }, { id: 'pier', nome: FEITIOS_DO_CAIS.pier.nome }, { id: 'quebramar', nome: FEITIOS_DO_CAIS.quebramar.nome }, { id: 'farol', nome: 'Farol' },
]
const COMO_POR: Readonly<Record<CaisNovo['oQue'], string>> = {
  cais: 'Puxe ao longo da margem. Ele ganha guindaste, carga e navios encostados.',
  pier: 'Puxe da terra para o mar. Os barcos menores encostam dos dois lados.',
  quebramar: 'Puxe pela água. As ondas batem nele, e a ponta de fora ganha um farolete.',
  farol: 'Clique no lugar dele: na ponta de uma pedra ou numa ilha pequena. A luz se vê de longe.',
}
const DEPOIS_DE_POSTO: Readonly<Record<FeitioDoCais, string>> = {
  cais: 'Se você mudar a margem, ele vai junto.',
  pier: 'Puxe outro ao lado para caber mais barco.',
  quebramar: 'Dentro dele os barcos se abrigam.',
}

function Largura({ chave, feitio, valor, aoMudar }: { readonly chave: string; readonly feitio: FeitioDoCais; readonly valor: number; readonly aoMudar: (largura: number, juntar: string) => void }) {
  return <Regua key={`largura-${chave}`} id="lb-cais-largura" rotulo="Largura" limites={LARGURAS_DO_CAIS[feitio]} passo={0.5} dizer={emQuadrados} valor={valor} aoMudar={aoMudar} />
}

export function CartaoDoCaisNovo() {
  const { oQue, larguras } = useFerramentaDoBairro((s) => s.caisNovo)
  const setCaisNovo = useFerramentaDoBairro((s) => s.setCaisNovo)
  return (
    <>
      <Cabeca titulo="No porto">Vale para o próximo que você puser</Cabeca>
      <Escolha rotulo="O que pôr" opcoes={O_QUE_POR} valor={oQue} aoEscolher={(novo) => setCaisNovo({ oQue: novo })} />
      <p className="lb-field__hint lb-field__hint--fixa">{COMO_POR[oQue]}</p>
      {oQue !== 'farol' && <Largura chave={oQue} feitio={oQue} valor={larguras[oQue]} aoMudar={(largura) => setCaisNovo({ larguras: { ...larguras, [oQue]: largura } })} />}
    </>
  )
}

/** O cais, o píer ou o quebra-mar que está no mapa. O chão dele é do feitio: não se escolhe. */
export function CaisPosto({ id, feitio, largura, bote }: { readonly id: string; readonly feitio: FeitioDoCais; readonly largura: number; readonly bote: ReactNode }) {
  const { nome } = FEITIOS_DO_CAIS[feitio]
  return (
    <>
      <Cabeca titulo={nome}>{`${emQuadrados(largura)} de largura`}</Cabeca>
      <Largura chave={id} feitio={feitio} valor={largura} aoMudar={(nova, juntar) => fazerNaCidade({ tipo: 'mudarRua', id, largura: nova }, { juntar })} />
      <p className="lb-field__hint lb-field__hint--fixa">{DEPOIS_DE_POSTO[feitio]}</p>
      {bote}
      <ApagarNoFim onClick={() => fazerNaCidade({ tipo: 'apagarRua', id })}>{`Apagar: ${nome.toLowerCase()}`}</ApagarNoFim>
    </>
  )
}
