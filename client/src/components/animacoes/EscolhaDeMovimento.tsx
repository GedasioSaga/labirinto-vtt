import { useId, useSyncExternalStore, type KeyboardEvent } from 'react'
import { definirMovimento, enderecoSoDestaMesa, escolhaDeMovimento, fraseDoSistema, nomeDoSistema, ouvirMovimento, sistemaReduz, type EscolhaDeMovimento as Escolha } from '../../lib/movimento'
import './animacoes.css'

const OPCOES: readonly { valor: Escolha; rotulo: string }[] = [
  { valor: 'sistema', rotulo: `Seguir o ${nomeDoSistema()}` },
  { valor: 'ligadas', rotulo: 'Sempre ligadas' },
  { valor: 'reduzidas', rotulo: 'Reduzidas' },
]

/** Até onde a escolha chega, conforme a página em que a pessoa mexe. */
const ALCANCE = {
  computador: 'Vale só neste computador.',
  navegador: 'Vale só neste navegador.',
  lobby: 'Vale neste navegador e nas mesas em que você entrar por aqui.',
} as const
/** No link público a página muda de endereço a cada mesa, e o navegador não guarda nada: quem guarda é o Lobby. */
const ALCANCE_NO_LINK_PUBLICO = 'Este link muda a cada mesa. Para a escolha ficar guardada, marque no Lobby, no menu da sua conta, e entre por lá.'

/** As setas trocam a opção; sem parar aqui, elas também andariam com a ficha no mapa de trás. */
function setasFicamAqui(evento: KeyboardEvent): void {
  if (evento.key.startsWith('Arrow')) evento.stopPropagation()
}

/**
 * ANIMAÇÕES (pedido do dono de 01/10/2026): seguir o sistema, sempre ligadas ou reduzidas. O mesmo controle na engrenagem do
 * mestre, no Painel do jogador e no menu da conta do Lobby. Muda na hora e vale só para quem mexeu (`lib/movimento.ts`).
 */
export function EscolhaDeMovimento({ classeDoTitulo, onde = 'computador' }: { classeDoTitulo?: string; onde?: keyof typeof ALCANCE }) {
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
        {fraseDoSistema(escolha, reduz, nomeDoSistema())} {enderecoSoDestaMesa() ? ALCANCE_NO_LINK_PUBLICO : ALCANCE[onde]}
      </p>
    </fieldset>
  )
}
