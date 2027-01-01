/**
 * MAIS ESCOLHAS: a página Ficha do Livro com um pino novo aberto. São quatro abas (Aparência, O que acontece, Quem vê e Caminho). Os recursos que o
 * pino já tinha (viagem, loja, cabine, alavanca, fechadura, falas, coleção, minigame) continuam na ficha de sempre, embaixo de O que acontece.
 */
import { useState, type ReactNode } from 'react'
import { useMaoDosPinos, type AbaDoPino } from '../../stores/maoDosPinosStore'
import { useMapStore } from '../../stores/mapStore'
import { virarNovo } from '../../regras/pinos/molde'
import { mudarPinos } from '../../regras/pinos/mudar'
import type { Pin } from '../../types/map'
import { AnimacaoDoPino } from './AnimacaoDoPino'
import { AparenciaDoPino, type MudarOPino } from './AparenciaDoPino'
import { CaminhosDoPino } from './CaminhosDoPino'
import { FrasesDoPino, type FrasesDoPinoProps } from './FrasesDoPino'
import { BotaoDePino, Traco } from './pecas'
import { QuemVeOPino } from './QuemVeOPino'

const ABAS: readonly (readonly [AbaDoPino, string])[] = [
  ['aparencia', 'Aparência'],
  ['acontece', 'O que acontece'],
  ['quem', 'Quem vê'],
  ['caminho', 'Caminho'],
]

export type AcoesDaFicha = Pick<FrasesDoPinoProps, 'aoExperimentar' | 'salaAberta'>

export function FichaDoPinoNovo({ pin, recursos, aoExperimentar, salaAberta }: AcoesDaFicha & { pin: Pin; recursos: ReactNode }) {
  const aba = useMaoDosPinos((s) => s.aba)
  const [comRecursos, setComRecursos] = useState(false)
  const mudar: MudarOPino = (muda, chave) => useMapStore.getState().mudarPinosNoMapa((map) => mudarPinos(map, [pin.id], muda), chave)
  return (
    <div className="pn pn-ficha">
      <div className="pn-abas" role="tablist" aria-label="Mais escolhas do pino">
        {ABAS.map(([id, nome]) => (
          <button key={id} type="button" role="tab" className="pn-aba" aria-selected={aba === id} onClick={() => useMaoDosPinos.getState().abrirAba(id)}>
            {nome}
          </button>
        ))}
      </div>
      <div className="pn-gaveta__miolo" role="tabpanel">
        {aba === 'aparencia' && <AparenciaDoPino pin={pin} mudar={mudar} />}
        {aba === 'acontece' && (
          <>
            <FrasesDoPino key={pin.id} pin={pin} mudar={mudar} aoExperimentar={aoExperimentar} salaAberta={salaAberta} />
            <AnimacaoDoPino key={`lugar-${pin.id}`} pin={pin} mudar={mudar} />
            <BotaoDePino mini aria-expanded={comRecursos} onClick={() => setComRecursos(!comRecursos)}>
              Destino, loja, cabine, alavanca e fechadura
              <Traco nome="baixo" />
            </BotaoDePino>
          </>
        )}
        {aba === 'quem' && <QuemVeOPino pin={pin} mudar={mudar} />}
        {aba === 'caminho' && <CaminhosDoPino pin={pin} irAte={(id) => useMapStore.getState().setSelectedPin(id)} />}
      </div>
      {aba === 'acontece' && comRecursos && recursos}
    </div>
  )
}

/** Na ficha do pino de antes: num clique ele vira um dos novos, sem perder nada do que guarda. */
export function VirarUmDosNovos({ pinId }: { pinId: string }) {
  return (
    <div className="pn pn-faixa">
      <span>Este é um pino de antes. Ele continua funcionando igual.</span>
      <BotaoDePino mini traco="estrela" onClick={() => useMapStore.getState().mudarPinosNoMapa((map) => mudarPinos(map, [pinId], (pin) => virarNovo(pin)))}>
        Virar um dos novos
      </BotaoDePino>
    </div>
  )
}
