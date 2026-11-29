import { useId, useState } from 'react'
import type { BonusDaBatalha, PedidoDeMarca } from '../../lib/batalha/combate'
import type { PedidoDaMarca } from '../../lib/batalha/comoMarca'
import { modificadorDoTeste, motivoDaMarca, passivaDaMarca, pedidoDaPassivaDeMarca, type ComoMarca } from '../../lib/batalha/marca'
import { numeroDaFicha, type Personagem } from '../../lib/personagem'
import type { SistemaDeRpg } from '../../lib/sistemaDeRpg'
import { formatarNumero, lerModificadorDaReacao } from './dadosDoMenu'
import './batalha.css'
import './combate.css'

/**
 * R1 (lote de 01/11): o lembrete da MARCA (Olhar Artístico, do Vincent),
 * no estilo dos lembretes das passivas: quando ele acerta com arma de fogo,
 * "Marcar o alvo? Pagar 40 SP · Teste de Percepção · Agora não". Nunca
 * automático. O teste rola no host (d20 + modificador, a CD da ficha) e, para
 * quem rolou na mesa, "Rolei fora: Passou / Falhou". A marca não tem turnos:
 * o próximo golpe que acertar o marcado usa o multiplicador da marca (o selo dela diz qual).
 */

/** Um lembrete de marca pronto para a tela. */
export interface MarcaNaTela {
  id: string
  /** Quem atirou, quando a tela mostra lembretes de mais de uma ficha. */
  quem?: string
  alvo: string
  /** O nome da passiva ("Olhar Artístico"). */
  passiva: string
  sp: number | null
  /** O SP de agora de quem marca (o "SP insuficiente" apaga o botão). */
  spAtual: number
  teste: { nome: string; cd: number | null; modificador: number } | null
  /** Pedido de 27/11/2026 ("e/ou", `comoMarca.ts`): os dois juntos, um dos dois, só o SP, só o teste, ou nada. */
  pedido: PedidoDaMarca
}

/**
 * O lembrete da ficha: a passiva e o teste dela, ou `null` (a passiva saiu da
 * ficha). `bonus` = o `bonusDaBatalha` de quem atirou: os selos somam no
 * atributo do teste, como o host faz ao rolar (`modificadorDoTeste`).
 */
export function marcaNaTela(
  lembrete: { id: string; alvoTokenId: string },
  personagem: Personagem | undefined,
  sistema: SistemaDeRpg | null,
  nomeDe: (tokenId: string) => string,
  bonus: BonusDaBatalha | undefined,
  quem?: string,
): MarcaNaTela | null {
  if (personagem === undefined || sistema === null) return null
  const achada = passivaDaMarca(personagem, sistema)
  if (achada === null) return null
  const { cartao, leitura } = achada
  const sp = sistema.recursos.find((recurso) => recurso.tom === 'energia')
  const teste = leitura.teste === null ? null : { nome: leitura.teste.nome, cd: leitura.teste.cd, modificador: modificadorDoTeste(personagem, sistema, leitura.teste.atributoId, bonus) }
  const item: MarcaNaTela = {
    id: lembrete.id,
    alvo: nomeDe(lembrete.alvoTokenId),
    passiva: cartao.nome.replace(/\s*\([^)]*\)/g, '').trim() || cartao.nome,
    sp: leitura.sp,
    spAtual: sp === undefined ? 0 : Math.max(0, numeroDaFicha(personagem.recursos, sp.id)),
    teste,
    pedido: pedidoDaPassivaDeMarca(leitura),
  }
  if (quem !== undefined) item.quem = quem
  return item
}

/** "d20 + 3, 15 ou mais"; sem CD = só o "rolei fora". `modificador` = o do campo (o do rank ou o digitado). */
function textoDoTeste(teste: NonNullable<MarcaNaTela['teste']>, modificador: number): string {
  const mod = modificador === 0 ? '' : ` ${modificador > 0 ? '+' : '−'} ${Math.abs(modificador)}`
  return teste.cd === null ? `d20${mod}` : `d20${mod}, ${teste.cd} ou mais`
}

function UmaMarca({ item, esperando, onResponder }: { item: MarcaNaTela; esperando?: boolean; onResponder: (pedido: PedidoDeMarca) => boolean }) {
  const id = useId()
  const [erro, setErro] = useState<string | null>(null)
  // O modificador vem do rank (+1 a cada 2) e o campo deixa trocar na mão; só o trocado vai no pedido.
  const automatico = item.teste?.modificador ?? 0
  const [modTexto, setModTexto] = useState(() => String(automatico))
  const modificador = lerModificadorDaReacao(modTexto)
  // A regra do "e/ou" é a do host (`motivoDaMarca`): o `como` da tela sai do pedido já lido.
  const leitura = { sp: item.sp, teste: item.teste === null ? null : { atributoId: item.teste.nome, nome: item.teste.nome, cd: item.teste.cd }, como: item.pedido === 'e' ? ('e' as const) : ('ou' as const) }
  const motivo = (como: ComoMarca) => motivoDaMarca(leitura, como, item.spAtual)
  const comPagar = item.sp !== null && (item.pedido === 'ou' || item.pedido === 'soPaga')
  // Na 'e', o teste também paga (se passar): o botão diz.
  const pagaNoTeste = item.pedido === 'e' && item.sp !== null ? ` · paga ${formatarNumero(item.sp)} SP se passar` : ''
  const responder = (como: ComoMarca) => {
    if (esperando) return
    const pedido: PedidoDeMarca = como === 'teste' && modificador !== automatico ? { tipo: 'marcar', lembreteId: item.id, como, modificador } : { tipo: 'marcar', lembreteId: item.id, como }
    const saiu = onResponder(pedido)
    setErro(saiu ? null : 'Não saiu: sem conexão com o mestre, ou o alvo já está marcado.')
  }
  const motivoDoSp = !comPagar ? (item.pedido === 'e' ? motivo('passou') : null) : motivo('sp')
  const comTesteNoApp = item.teste !== null && item.teste.cd !== null

  return (
    <li className="bt-lembrete bt-lembrete--marca" data-tipo="marca">
      <p className="bt-lembrete__texto" id={`${id}-texto`}>
        <span className="bt-lembrete__marca" aria-hidden="true" />
        {item.quem !== undefined && <span className="bt-lembrete__quem">{item.quem} · </span>}
        <b>Marcar {item.alvo}?</b>
        <span className="bt-lembrete__det">
          {' '}
          · {item.passiva}: o próximo golpe que acertar dá o dobro
        </span>
      </p>
      <div className="bt-lembrete__acoes" role="group" aria-labelledby={`${id}-texto`}>
        {comPagar && item.sp !== null && (
          <button type="button" className="bt-botao bt-botao--passiva" disabled={esperando || motivoDoSp !== null} aria-describedby={motivoDoSp === null ? undefined : `${id}-motivo`} onClick={() => responder('sp')}>
            Pagar {formatarNumero(item.sp)} SP
          </button>
        )}
        {item.teste !== null && comTesteNoApp && (
          <button type="button" className={comPagar ? 'bt-botao' : 'bt-botao bt-botao--passiva'} disabled={esperando || (item.pedido === 'e' && motivoDoSp !== null)} title={`O app rola ${textoDoTeste(item.teste, modificador)}`} onClick={() => responder('teste')}>
            Teste de {item.teste.nome} <small>{textoDoTeste(item.teste, modificador)}{pagaNoTeste}</small>
          </button>
        )}
        {item.pedido === 'nada' && (
          <button type="button" className="bt-botao bt-botao--passiva" disabled={esperando} onClick={() => responder('passou')}>
            Marcar
          </button>
        )}
        {item.teste !== null && comTesteNoApp && (
          <label className="bt-mod" title={`Do rank: ${automatico >= 0 ? '+' : '−'}${Math.abs(automatico)} (+1 a cada 2 ranks). Dá para trocar.`}>
            Modificador
            <input className="bt-num" inputMode="numeric" value={modTexto} placeholder="0" disabled={esperando} onChange={(evento) => setModTexto(evento.target.value)} />
          </label>
        )}
        <button type="button" className="bt-botao" disabled={esperando} onClick={() => responder('agoraNao')}>
          Agora não
        </button>
      </div>
      {item.teste !== null && (
        <div className="bt-lembrete__fora" role="group" aria-label={`Rolei o teste de ${item.teste.nome} fora`}>
          <span>Rolei fora:</span>
          <button type="button" className="bt-botao bt-botao--p" disabled={esperando || (item.pedido === 'e' && motivoDoSp !== null)} onClick={() => responder('passou')}>
            Passou{pagaNoTeste === '' ? '' : ` (paga ${formatarNumero(item.sp ?? 0)} SP)`}
          </button>
          <button type="button" className="bt-botao bt-botao--p" disabled={esperando} onClick={() => responder('falhou')}>
            Falhou
          </button>
        </div>
      )}
      {motivoDoSp !== null && (
        <p className="bt-lembrete__motivo" id={`${id}-motivo`}>
          {motivoDoSp}
        </p>
      )}
      {erro !== null && (
        <p className="bt-lembrete__motivo" role="alert">
          {erro}
        </p>
      )}
    </li>
  )
}

export interface LembretesDaMarcaProps {
  itens: readonly MarcaNaTela[]
  esperando?: boolean
  onResponder: (pedido: PedidoDeMarca) => boolean
  className?: string
}

/** A faixa dos lembretes da marca: some quando não há nenhum. */
export function LembretesDaMarca({ itens, esperando, onResponder, className }: LembretesDaMarcaProps) {
  if (itens.length === 0) return null
  return (
    <section className={['bt-lembretes', className].filter(Boolean).join(' ')} aria-label="Lembretes da marca">
      <ul className="bt-lembretes__lista">
        {itens.map((item) => (
          <UmaMarca key={item.id} item={item} esperando={esperando} onResponder={onResponder} />
        ))}
      </ul>
    </section>
  )
}
