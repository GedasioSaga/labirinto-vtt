import { PORTAO, TORRE } from '../../regras/cidade/modelos'
import { LIMITES_DA_MURALHA, type MedidasDaMuralha } from '../../regras/cidade/muralha'
import { fazerNaCidade, torresEPortoes } from '../../stores/cidade/fazerACidade'
import { useFerramentaDoBairro } from '../../stores/ferramentaDoBairro'
import type { MuralhaDoMapa } from '../../types/mapa/cidade'
import { EditarNaCidade } from '../construtor/agua/EditarNaCidade'
import { ApagarNoFim, Cabeca } from './Cabeca'
import { Regua } from './Regua'

const quadrados = (v: number): string => `${v.toLocaleString('pt-BR')} quadrados`
const graus = (v: number): string => `${v} graus`

function EscolhasDaMuralha({ chave, valor, aoMudar }: {
  /** Outra muralha escolhida: as réguas começam de novo, com os valores dela. */
  readonly chave: string
  readonly valor: MedidasDaMuralha
  readonly aoMudar: (muda: Partial<MedidasDaMuralha>, juntar: string) => void
}) {
  return (
    <>
      <Regua key={`largura-${chave}`} id="lb-cidade-muro-largura" rotulo="Largura" limites={LIMITES_DA_MURALHA.largura} passo={0.1} dizer={quadrados} valor={valor.largura} aoMudar={(largura, juntar) => aoMudar({ largura }, juntar)} />
      <Regua key={`torre-${chave}`} id="lb-cidade-muro-torre" rotulo="Torre a cada" limites={LIMITES_DA_MURALHA.cadaTorre} passo={1} dizer={quadrados} valor={valor.cadaTorre} aoMudar={(cadaTorre, juntar) => aoMudar({ cadaTorre }, juntar)} />
      <Regua key={`quina-${chave}`} id="lb-cidade-muro-quina" rotulo="Torre na quina a partir de" limites={LIMITES_DA_MURALHA.quina} passo={5} dizer={graus} valor={valor.quina} aoMudar={(quina, juntar) => aoMudar({ quina }, juntar)} />
    </>
  )
}

export function CartaoDaMuralhaNova() {
  const muralhaNova = useFerramentaDoBairro((s) => s.muralhaNova)
  const setMuralhaNova = useFerramentaDoBairro((s) => s.setMuralhaNova)
  return (
    <>
      <Cabeca titulo="Muralha nova">Vale para a próxima que você puxar</Cabeca>
      <EscolhasDaMuralha chave="nova" valor={muralhaNova} aoMudar={setMuralhaNova} />
    </>
  )
}

export function CartaoDaMuralha({ muralha }: { readonly muralha: MuralhaDoMapa }) {
  const naBairro = useFerramentaDoBairro((s) => s.modo === 'mover')
  const quantas = (tipo: number): number => muralha.pecas.filter((p) => p[0] === tipo).length
  const portoes = quantas(PORTAO)
  return (
    <>
      <Cabeca titulo="Muralha">
        {`${muralha.fechada ? 'Dá a volta inteira' : 'Aberta nas pontas'}, com ${torresEPortoes({ torres: quantas(TORRE), portoes })}`}
      </Cabeca>
      <EditarNaCidade peca={{ muro: muralha.id }} />
      <EscolhasDaMuralha chave={String(muralha.id)} valor={muralha} aoMudar={(muda, juntar) => fazerNaCidade({ tipo: 'mudarMuralha', id: muralha.id, muda }, { juntar })} />
      <p className="lb-field__hint">
        {naBairro ? 'Puxe um dos pontos do mapa para levar uma quina. ' : ''}
        {portoes === 0 ? 'Uma rua que cruze a muralha abre um portão nela.' : 'Para abrir, fechar ou trancar um portão, clique nele com a ferramenta Selecionar.'}
      </p>
      <ApagarNoFim onClick={() => fazerNaCidade({ tipo: 'apagarMuralha', id: muralha.id })}>Apagar a muralha</ApagarNoFim>
    </>
  )
}
