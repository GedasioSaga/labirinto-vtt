import { fazerNaCidade } from '../../stores/cidade/fazerACidade'
import { useFerramentaDoBairro, type RuaNova as Escolhida } from '../../stores/ferramentaDoBairro'
import type { RuaDaCena } from '../../regras/cidade/terreno'
import type { FloorPiece } from '../../types/map'
import { ApagarNoFim, Cabeca } from './Cabeca'
import { GrupoDeEscolha } from './GrupoDeEscolha'

const LARGURAS = [{ valor: 2, nome: 'Estreita' }, { valor: 3, nome: 'Média' }, { valor: 4, nome: 'Larga' }] as const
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

export function CartaoDaRua({ rua, peca }: { readonly rua: RuaDaCena; readonly peca: FloorPiece }) {
  const largura = Math.round(rua.largura * 10) / 10
  return (
    <>
      <Cabeca titulo={rua.beco ? 'Beco' : 'Rua'}>{`${largura.toLocaleString('pt-BR')} ${largura === 1 ? 'quadrado' : 'quadrados'} de largura`}</Cabeca>
      <EscolhasDaRua valor={{ largura, chao: peca.material ?? '' }} aoMudar={(muda) => fazerNaCidade({ tipo: 'mudarRua', id: rua.id, ...muda })} />
      <ApagarNoFim onClick={() => fazerNaCidade({ tipo: 'apagarRua', id: rua.id })}>{rua.beco ? 'Apagar o beco' : 'Apagar a rua'}</ApagarNoFim>
    </>
  )
}
