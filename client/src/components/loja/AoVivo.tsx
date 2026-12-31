/** A LOJA AO VIVO embaixo da vitrine do mestre: um cartão por pessoa, com o que só ele vê (até onde a loja iria e o humor), o bilhete e o diário. */
import { useState } from 'react'
import { Icone, Moedas } from '../../loja/Icone'
import type { GestoDoMestre } from '../../regras/loja/agir'
import type { LojaAoVivo, NegocioAoVivo, PessoaAoVivo } from '../../regras/loja/aoVivo'
import { BILHETES_PRONTOS } from '../../regras/loja/bilhetes'
import { ponteDaLoja } from '../../stores/lojaAoVivoStore'
import { LeilaoNoAr } from './LeilaoDoMestre'
import type { Avisar } from './tipos'

const BILHETE_MAX = 90
const CORES = 3
/** O que a loja responderia à oferta, se o mestre deixasse por conta dela. */
const seria = ({ lado }: NegocioAoVivo, espera: NonNullable<NegocioAoVivo['espera']>): string =>
  espera.seria === 'aceita' ? 'aceitaria' : espera.seria === 'perdeu' ? 'encerraria a conversa' : `${lado === 'compra' ? 'pediria' : 'pagaria'} ${espera.pedido}`

function fazAgora({ caiu, olhando, saldo }: PessoaAoVivo, fila: number): string {
  if (caiu) return 'Caiu da mesa. A bandeja dela espera um pouco.'
  if (olhando !== null) return `Olhando: ${olhando}`
  if (saldo !== 0) return saldo > 0 ? `Na bandeja, ${saldo} moedas` : `Quer vender por ${-saldo}`
  return fila === 0 ? 'No balcão' : fila > 0 ? `Espera a vez, é a ${fila + 1}ª` : 'Olhando a loja'
}

function Conta({ n }: { n: NegocioAoVivo }) {
  const compra = n.lado === 'compra'
  return (
    <dl className="dela__conta">
      <dt>Ela oferece</dt>
      <dd>{n.espera?.valor ?? n.oferta ?? 'nada'}</dd>
      <dt>{compra ? 'A loja pede' : 'A loja paga'}</dt>
      <dd>{n.pedido}</dd>
      <dt className="segredo"><Icone nome="oculto" />{compra ? 'Desce até' : 'Paga até'}</dt>
      <dd className="segredo" title="Só você vê">{n.segredo}</dd>
      <dt className="segredo"><Icone nome="oculto" />Humor</dt>
      <dd className="segredo" title="Só você vê">{Math.round(n.humor)}</dd>
    </dl>
  )
}

function Pessoa({ pessoa, cor, fila, avisar, aoEspiar }: { pessoa: PessoaAoVivo; cor: number; fila: number; avisar: Avisar; aoEspiar: () => void }) {
  const { playerId, nome, bolsa, negocio: n, pagando, brigou } = pessoa
  const oferta = n === null ? null : (n.espera?.valor ?? n.oferta)
  const [outro, setOutro] = useState<string | null>(null)
  const meio = n === null ? 0 : Math.round((n.pedido + (oferta ?? n.segredo)) / 2)
  const responder = (gesto: GestoDoMestre): void => {
    const erro = ponteDaLoja()?.responderNaLoja(playerId, gesto) ?? null
    if (erro !== null) avisar(erro, true)
  }
  const espera = n?.espera ?? null
  return (
    <article className="dela" data-vivo={n !== null} data-espera={espera !== null || pagando !== null}>
      <header>
        <i className="pessoa__disco" data-cor={cor % CORES}>{nome.slice(0, 1)}</i>
        <h3>{nome}</h3>
        <Moedas valor={bolsa} />
        <button type="button" className="gr-bt gr-bt--mini" title={`Ver a tela de ${nome}`} aria-label={`Ver a tela de ${nome}`} disabled={pessoa.tela === null} onClick={aoEspiar}>
          <Icone nome="olho" />
          Ver a tela dela
        </button>
      </header>
      {n === null && pagando === null && <p className="dela__faz">{fazAgora(pessoa, fila)}</p>}
      {n !== null && <Conta n={n} />}
      {n !== null && espera !== null && <p className="dela__faz dela__faz--forte">Espera você. Sozinha, a loja {seria(n, espera)}.</p>}
      {pagando !== null && (
        <>
          <p className="dela__faz dela__faz--forte">{pagando.fiado === true ? `Quer pendurar ${pagando.saldo} moedas.` : pagando.saldo >= 0 ? `Quer fechar a conta: ${pagando.saldo} moedas.` : `Quer vender por ${-pagando.saldo} moedas.`}</p>
          <div className="dela__faz-la">
            <button type="button" className="gr-bt gr-bt--mini gr-bt--primario" onClick={() => responder({ t: 'aceita' })}>Aceitar</button>
            <button type="button" className="gr-bt gr-bt--mini" onClick={() => responder({ t: 'recusa' })}>Recusar</button>
          </div>
        </>
      )}
      {n !== null && pagando === null && (
        <div className="dela__faz-la">
          <button type="button" className="gr-bt gr-bt--mini gr-bt--primario" disabled={oferta === null} onClick={() => responder({ t: 'aceita' })}>{oferta === null ? 'Aceitar' : `Aceitar ${oferta}`}</button>
          <span className="junto">
            <input type="number" min={0} className="gr-texto gr-texto--num" aria-label={`Outro valor para ${nome}`} value={outro ?? String(meio)} onChange={(e) => setOutro(e.target.value)} />
            <button type="button" className="gr-bt gr-bt--mini" onClick={() => {
              responder({ t: 'contra', valor: Math.max(0, Math.round(Number(outro ?? meio) || 0)) })
              setOutro(null)
            }}>Pedir este</button>
          </span>
          <button type="button" className="gr-bt gr-bt--mini" onClick={() => responder({ t: 'recusa' })}>Recusar</button>
        </div>
      )}
      {n === null && fila > 0 && <button type="button" className="gr-bt gr-bt--mini" onClick={() => responder({ t: 'chamar' })}>Chamar agora</button>}
      {brigou && <button type="button" className="gr-bt gr-bt--mini" onClick={() => responder({ t: 'esquecerABriga' })}>Esquecer a briga de hoje</button>}
    </article>
  )
}

export function AoVivo({ pinId, loja, avisar, aoEspiar }: { pinId: string; loja: LojaAoVivo | undefined; avisar: Avisar; aoEspiar: (playerId: string) => void }) {
  const [bilhete, setBilhete] = useState('')
  const pessoas = loja?.pessoas ?? []
  const deixar = (texto: string): void => {
    if (texto.trim() === '') return
    if (pessoas.length === 0) return avisar('Ninguém está na loja para ler o bilhete.', true)
    ponteDaLoja()?.bilheteNaLoja(pinId, texto.trim())
    setBilhete('')
  }
  const desfazer = (id: string): void => {
    const erro = ponteDaLoja()?.desfazerNaLoja(id) ?? null
    avisar(erro ?? 'Venda desfeita: as moedas e as coisas voltaram.', erro !== null)
  }
  return (
    <section className="conversas rola" aria-label="A loja ao vivo">
      <div className="pessoas">
        {loja?.leilao !== undefined && <LeilaoNoAr pinId={pinId} leilao={loja.leilao} avisar={avisar} />}
        {pessoas.map((pessoa, i) => <Pessoa key={pessoa.playerId} pessoa={pessoa} cor={i} fila={loja?.fila?.indexOf(pessoa.playerId) ?? -1} avisar={avisar} aoEspiar={() => aoEspiar(pessoa.playerId)} />)}
        {pessoas.length === 0 && <p className="gr-nota">Ninguém na loja agora. Quem entrar aparece aqui, com o que olha e oferece.</p>}
      </div>
      <div className="aconteceu">
        <form className="recado-da-loja" onSubmit={(e) => {
          e.preventDefault()
          deixar(bilhete)
        }}>
          <label className="bloco__nome" htmlFor="bilhete-da-loja">Deixar um bilhete no balcão</label>
          <span className="junto">
            <input id="bilhete-da-loja" className="gr-texto" maxLength={BILHETE_MAX} autoComplete="off" placeholder="Escreva e aperte Enter" value={bilhete} onChange={(e) => setBilhete(e.target.value)} />
            <button type="submit" className="gr-bt">Pôr</button>
          </span>
          <div className="prontos" role="group" aria-label="Bilhetes prontos">
            {BILHETES_PRONTOS.map((texto) => <button key={texto} type="button" className="gr-bt gr-bt--mini" onClick={() => deixar(texto)}>{texto}</button>)}
          </div>
        </form>
        <div>
          <h3 className="bloco__nome">O que aconteceu</h3>
          {(loja === undefined || loja.diario.length === 0) && <p className="gr-nota">O que elas fizerem na loja aparece aqui, na hora.</p>}
          <ol className="diario" role="log" aria-label="O que aconteceu">
            {(loja?.diario ?? []).map(({ id, quem, texto, venda }) => (
              <li key={id} data-loja={quem === null}>
                {quem !== null && <i className="pessoa__disco" data-cor={Math.max(0, pessoas.findIndex((p) => p.playerId === quem)) % CORES}>{texto.slice(0, 1)}</i>}
                <span>{texto}</span>
                {venda !== undefined && <button type="button" className="gr-bt gr-bt--mini" aria-label={`Desfazer: ${texto}`} onClick={() => desfazer(venda)}><Icone nome="desfazer" />Desfazer</button>}
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  )
}
