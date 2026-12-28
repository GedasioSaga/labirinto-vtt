import { useId, useSyncExternalStore, type KeyboardEvent } from 'react'
import { definirMovimento, escolhaDeMovimento, fraseDoSistema, nomeDoSistema, ouvirMovimento, sistemaReduz, type EscolhaDeMovimento as Escolha } from '../../lib/movimento'
import './animacoes.css'

const OPCOES: readonly { valor: Escolha; rotulo: string }[] = [
  { valor: 'sistema', rotulo: `Seguir o ${nomeDoSistema()}` },
  { valor: 'ligadas', rotulo: 'Sempre ligadas' },
  { valor: 'reduzidas', rotulo: 'Reduzidas' },
]

/** As setas trocam a opção; sem parar aqui, elas também andariam com a ficha no mapa de trás. */
function setasFicamAqui(evento: KeyboardEvent): void {
  if (evento.key.startsWith('Arrow')) evento.stopPropagation()
}

/**
 * ANIMAÇÕES (pedido do dono de 01/10/2026): seguir o sistema, sempre ligadas ou reduzidas. O mesmo controle na engrenagem do
 * mestre, no Painel do jogador e no menu da conta do Lobby. Muda na hora e vale só para quem mexeu (`lib/movimento.ts`).
 */
export function EscolhaDeMovimento({ classeDoTitulo, onde = 'computador' }: { classeDoTitulo?: string; onde?: 'computador' | 'navegador' }) {
  const escolha = useSyncExternalStore(ouvirMovimento, escolhaDeMovimento)
  const reduz = useSyncExternalStore(ouvirMovimento, sistemaReduz)
  const id = useId()
  return (
    <fieldset className="lb-mov-escolha" aria-describedby={`${id}-nota`} onKeyDown={setasFicamAqui}>
      <legend className={classeDoTitulo}>Animações</legend>
      {OPCOES.map((opcao) => (
        <label key={opcao.valor} className="lb-mov-escolha__opcao">
          <input type="radio" name={`${id}-animacoes`} value={opcao.valor} checked={escolha === opcao.valor} onChange={() => definirMovimento(opcao.valor)} />
          <span>{opcao.rotulo}</span>
        </label>
      ))}
      <p id={`${id}-nota`} className="lb-mov-escolha__nota">
        {fraseDoSistema(escolha, reduz, nomeDoSistema())} Vale só neste {onde}.
      </p>
    </fieldset>
  )
}
