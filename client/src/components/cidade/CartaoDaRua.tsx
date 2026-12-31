import { useState } from 'react'
import { ehBeira } from '../../regras/cidade/mar/obraDaRua'
import { NOMES_DAS_TRAVESSIAS, travessiasDa } from '../../regras/cidade/mar/travessias'
import { fazerNaCidade } from '../../stores/cidade/fazerACidade'
import { porBote } from '../../stores/cidade/boteNoPier'
import { useFerramentaDoBairro, type RuaNova as Escolhida } from '../../stores/ferramentaDoBairro'
import type { RuaDaCena } from '../../regras/cidade/terreno'
import type { FloorPiece } from '../../types/map'
import { ApagarNoFim, Cabeca } from './Cabeca'
import { CaisPosto } from './CartaoDoCais'
import { Escolha } from './Escolha'
import { GrupoDeEscolha } from './GrupoDeEscolha'

const LARGURAS = [{ valor: 2, nome: 'Estreita' }, { valor: 3, nome: 'Média' }, { valor: 4, nome: 'Larga' }] as const
/** Daqui para cima a rua é avenida: a de fábrica do Império tem 7. */
const LARGURA_DE_AVENIDA = 6.9
const CHAOS = [{ valor: 'paralelepipedo', nome: 'Pedra' }, { valor: 'cascalho', nome: 'Cascalho' }, { valor: 'terra-batida', nome: 'Terra' }, { valor: 'lajotas', nome: 'Laje' }] as const

function EscolhasDaRua({ valor, aoMudar }: { readonly valor: Escolhida; readonly aoMudar: (muda: Partial<Escolhida>) => void }) {
  return (
    <>
      <div className="lb-field">
        <p className="lb-label lb-cidade-titulo">Largura</p>
        <GrupoDeEscolha<number> rotulo="Largura" className="lb-seg" opcaoClassName="lb-seg__option" opcoes={LARGURAS} valor={valor.largura} aoEscolher={(largura) => aoMudar({ largura })} />
      </div>
      <div className="lb-field">
        <p className="lb-label lb-cidade-titulo">Chão</p>
        <GrupoDeEscolha<string> rotulo="Chão" className="lb-seg" opcaoClassName="lb-seg__option" opcoes={CHAOS} valor={valor.chao} aoEscolher={(chao) => aoMudar({ chao })} />
      </div>
    </>
  )
}

export function CartaoDaRuaNova() {
  const ruaNova = useFerramentaDoBairro((s) => s.ruaNova)
  const setRuaNova = useFerramentaDoBairro((s) => s.setRuaNova)
  return (
    <>
      <Cabeca titulo="Rua nova">Vale para a próxima que você puxar</Cabeca>
      <EscolhasDaRua valor={ruaNova} aoMudar={setRuaNova} />
    </>
  )
}

/** A rua que chega à água: como ela atravessa, só esta, e o bote de verdade ao lado dela. */
function NaAgua({ rua, peca }: { readonly rua: RuaDaCena; readonly peca: FloorPiece }) {
  const [recado, setRecado] = useState('')
  const { obra } = peca
  if (obra === undefined) return null
  // Escolheram "Nada": não há mais travessia, e a escolha tem de continuar à mão para voltar.
  const atravessa = travessiasDa(obra).length > 0 || obra.travessia !== undefined
  return (
    <>
      {atravessa && (
        <Escolha rotulo="Travessia" opcoes={NOMES_DAS_TRAVESSIAS} valor={obra.travessia ?? 'auto'} aoEscolher={(travessia) => fazerNaCidade({ tipo: 'mudarRua', id: rua.id, travessia })} />
      )}
      <div className="lb-field">
        <button type="button" className="lb-btn lb-btn--block" onClick={() => setRecado(porBote(rua))}>Pôr um bote aqui</button>
        <p className="lb-field__hint lb-field__hint--fixa" role="status">{recado === '' ? 'Quem joga sobe nele e rema.' : recado}</p>
      </div>
    </>
  )
}

export function CartaoDaRua({ rua, peca }: { readonly rua: RuaDaCena; readonly peca: FloorPiece }) {
  const largura = Math.round(rua.largura * 10) / 10
  const feitio = peca.obra?.feitio
  if (feitio !== undefined && !ehBeira(feitio)) return <CaisPosto id={rua.id} feitio={feitio} largura={largura} bote={<NaAgua key={rua.id} rua={rua} peca={peca} />} />
  return (
    <>
      <Cabeca titulo={rua.beco ? 'Beco' : largura >= LARGURA_DE_AVENIDA ? 'Avenida' : 'Rua'}>{`${largura.toLocaleString('pt-BR')} ${largura === 1 ? 'quadrado' : 'quadrados'} de largura`}</Cabeca>
      <EscolhasDaRua valor={{ largura, chao: peca.material ?? '' }} aoMudar={(muda) => fazerNaCidade({ tipo: 'mudarRua', id: rua.id, ...muda })} />
      <NaAgua key={rua.id} rua={rua} peca={peca} />
      <ApagarNoFim onClick={() => fazerNaCidade({ tipo: 'apagarRua', id: rua.id })}>{rua.beco ? 'Apagar o beco' : 'Apagar a rua'}</ApagarNoFim>
    </>
  )
}
