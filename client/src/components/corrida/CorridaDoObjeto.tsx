import { CampoFaixa } from '../grimorio/CampoFaixa'
import { vencedorDaCorrida } from '../../regras/corrida/corrida'
import { darALargada, estadoDaCorrida, voltarAoBox } from '../../stores/corridasEmCurso'
import { corridaDaPista, type MudancaDaCorrida } from '../../lib/mobilia/relogioECorrida'
import type { Prop } from '../../types/map'
import { FAIXA_DE_SEGUNDOS, FAIXA_DE_VOLTAS, PISO_DE_ANIMAIS, TETO_DE_ANIMAIS } from '../../types/mapa/corrida'
import './corrida.css'

/** A CORRIDA na ficha da pista (31/12/2026): quantos correm, por quanto tempo e quem ganha. Quem ganha só o mestre lê. */
export function CorridaDoObjeto({ prop, onMudar }: { readonly prop: Prop; readonly onMudar: (mudanca: MudancaDaCorrida) => void }) {
  const corrida = corridaDaPista(prop)
  const { animais, voltas, segundos, vencedor } = corrida
  // A largada muda a peça, e a peça redesenha esta ficha: o estado lido aqui é o de agora.
  const estado = estadoDaCorrida(prop.id)
  const correndo = estado === 'correndo'
  const naPista = prop.largada === undefined ? null : vencedorDaCorrida(prop.largada.corrida) + 1
  const recado = { box: 'Os animais estão no box.', correndo: `A corrida está na pista: vai ganhar o animal ${naPista}.`, chegou: `A corrida acabou: venceu o animal ${naPista}.` }[estado]
  // Mexer na próxima corrida tira da pista a que já acabou: o que se vê no mapa é sempre o que a ficha diz.
  const mudar = (mudanca: MudancaDaCorrida): void => {
    voltarAoBox(prop.id)
    onMudar(mudanca)
  }
  return (
    <div className="lb-corrida" role="group" aria-label="Corrida">
      <CampoFaixa rotulo="Animais" valor={animais} min={PISO_DE_ANIMAIS} max={TETO_DE_ANIMAIS} desativado={correndo} onChange={(n) => mudar({ animais: n })} />
      <CampoFaixa rotulo="Voltas" valor={voltas} min={FAIXA_DE_VOLTAS.piso} max={FAIXA_DE_VOLTAS.teto} desativado={correndo} onChange={(n) => mudar({ voltas: n })} />
      <CampoFaixa rotulo="Tempo do vencedor" valor={segundos} min={FAIXA_DE_SEGUNDOS.piso} max={FAIXA_DE_SEGUNDOS.teto} desativado={correndo} formatar={(s) => `${s} s`} falar={(s) => `${s} segundos`} onChange={(n) => mudar({ segundos: n })} />
      <div className="lb-field">
        <span className="lb-label">Quem ganha</span>
        <div className="lb-seg" role="radiogroup" aria-label="Quem ganha">
          <button type="button" role="radio" aria-checked={vencedor === undefined} className="lb-seg__option" disabled={correndo} onClick={() => mudar({ vencedor: null })}>
            Sorteio
          </button>
          {Array.from({ length: animais }, (_, i) => (
            <button key={i} type="button" role="radio" aria-checked={vencedor === i} aria-label={`Animal ${i + 1}`} className="lb-seg__option" disabled={correndo} onClick={() => mudar({ vencedor: i })}>
              {i + 1}
            </button>
          ))}
        </div>
        <p className="lb-corrida__dica">
          {vencedor === undefined ? `${correndo ? '' : `Na próxima largada ganha o animal ${vencedorDaCorrida(corrida) + 1}. `}Os jogadores não recebem o resultado antes da chegada.` : 'Os jogadores não sabem que você escolheu.'}
        </p>
      </div>
      <p className="lb-corrida__estado" role="status">{recado}</p>
      <div className="lb-corrida__acoes">
        <button type="button" className="lb-btn lb-btn--primary" disabled={correndo} onClick={() => darALargada(prop.id)}>
          {estado === 'chegou' ? 'Correr de novo' : 'Dar a largada'}
        </button>
        {estado !== 'box' && (
          <button type="button" className="lb-btn" onClick={() => voltarAoBox(prop.id)}>
            Voltar ao box
          </button>
        )}
        {vencedor === undefined && !correndo && (
          <button type="button" className="lb-btn" onClick={() => mudar({ semente: corrida.semente + 1 })}>
            Sortear outro
          </button>
        )}
      </div>
    </div>
  )
}
