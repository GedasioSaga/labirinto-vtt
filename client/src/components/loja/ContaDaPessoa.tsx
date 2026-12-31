/** AS PESSOAS da loja, na tela do mestre: o humor e o caixa de agora, as encomendas à espera dele e a conta de cada ficha, esteja ou não na loja. */
import { useId, useState } from 'react'
import { LOJA_NOME_MAX, novaMercadoria, precoEmMoedas } from '../../lib/loja'
import { Icone } from '../../loja/Icone'
import { PRIMEIRO_DIA } from '../../regras/colheita/registro'
import type { LojaAoVivo } from '../../regras/loja/aoVivo'
import { AMIZADE_MAX, casaCompleta } from '../../regras/loja/casa'
import { mercadoriaDoAcervo, precoEscrito } from '../../regras/loja/doMestre'
import { DIAS_DA_ENCOMENDA_MAX, escritaDoMestre, type EscritaDoMestre } from '../../regras/loja/doMestreNoLivro'
import { chegou } from '../../regras/loja/encomenda'
import type { RegrasDaLoja } from '../../regras/loja/escolhas'
import { caixaDeHoje, contaNoLivro, dividaDe, venceEm } from '../../regras/loja/livro'
import { useAcervoDeItensStore } from '../../stores/acervoDeItensStore'
import { applyItemsInScene, useAdventureStore } from '../../stores/adventureStore'
import { ponteDaLoja, useLojaAoVivoStore } from '../../stores/lojaAoVivoStore'
import { useMapStore } from '../../stores/mapStore'
import type { ContaNaLoja, EncomendaDaLoja, LojaDoMestre } from '../../types/mapa/loja'
import { Bloco, Campo, Faixa, Numero, Preco } from './campos'
import type { Avisar } from './tipos'

const CAIXA_ESCRITO_MAX = 999_999
const VISTAS_DO_ACERVO = 200
const humorEmTexto = (n: number): string => `${n}, ${n >= 66 ? 'de bom humor' : n >= 40 ? 'tranquila' : n >= 18 ? 'sem paciência' : 'azeda'}`
const emDias = (n: number): string => (n === 0 ? 'hoje' : n === 1 ? 'amanhã' : `em ${n} dias`)
const moedas = (n: number): string => `${n.toLocaleString('pt-BR')} ${n === 1 ? 'moeda' : 'moedas'}`

const diaDeAgora = (): number => useAdventureStore.getState().adventure?.agenda?.agora.dia ?? PRIMEIRO_DIA

const NAO_GRAVOU = 'Não deu para gravar. Nada mudou.'
/** Com a Visão de jogador aberta o mestre mexe na sala de teste: o mapa de verdade fica como está. */
function gravarNoTeste(pinId: string, gesto: EscritaDoMestre): string | null {
  const ponte = ponteDaLoja()
  return ponte === null ? NAO_GRAVOU : ponte.livroNaLoja(pinId, gesto)
}
function gravarNoMapa(pinId: string, gesto: EscritaDoMestre): string | null {
  const mudanca = escritaDoMestre(useMapStore.getState().map, pinId, diaDeAgora(), gesto)
  return typeof mudanca === 'string' ? mudanca : applyItemsInScene(mudanca) ? null : NAO_GRAVOU
}

/** O que o mestre muda no livro grava na hora e fora do Ctrl+Z, como uma venda: desfazer uma edição não pode trazer uma dívida de volta. */
function gravarNoLivro(pinId: string, gesto: EscritaDoMestre, avisar: Avisar, feito?: string): boolean {
  const erro = (useLojaAoVivoStore.getState().doTeste === null ? gravarNoMapa : gravarNoTeste)(pinId, gesto)
  if (erro !== null) avisar(erro, true)
  else if (feito !== undefined) avisar(feito)
  return erro === null
}

function divida(conta: ContaNaLoja, dia: number): string {
  const [deve, vence] = [dividaDe(conta), venceEm(conta)]
  if (deve === 0 || vence === null) return 'Não deve nada.'
  return `Deve ${moedas(deve)}. ${vence < dia ? `Venceu há ${dia - vence === 1 ? '1 dia' : `${dia - vence} dias`}.` : `Vence ${emDias(vence - dia)}.`}`
}

/** A resposta a um pedido: a coisa, o preço, o sinal e em quantos dias chega. O nome de uma coisa do Acervo traz a imagem e o tipo dela. */
function Proposta({ pinId, encomenda, sinalDaCasa, dias, avisar, aoFeita }: { pinId: string; encomenda: EncomendaDaLoja; sinalDaCasa: number; dias: number; avisar: Avisar; aoFeita: () => void }) {
  const acervo = useAcervoDeItensStore((s) => s.itens)
  const lista = useId()
  const [nome, setNome] = useState(encomenda.item?.nome ?? encomenda.texto.slice(0, LOJA_NOME_MAX))
  const doAcervo = acervo.find((x) => x.nome.toLocaleLowerCase('pt-BR') === nome.trim().toLocaleLowerCase('pt-BR'))
  const [preco, setPreco] = useState(encomenda.preco === undefined ? '' : String(encomenda.preco))
  const [sinal, setSinal] = useState<string | null>(encomenda.sinal === undefined ? null : String(encomenda.sinal))
  const [chega, setChega] = useState(String(encomenda.dias ?? dias))
  const id = `item_${encomenda.id}`
  const item = doAcervo === undefined ? { ...novaMercadoria(id), nome: nome.trim() } : mercadoriaDoAcervo(doAcervo, acervo, id)
  const valor = Number(precoEscrito(preco) || (precoEmMoedas(item) ?? Number.NaN))
  const adianta = sinal ?? (Number.isFinite(valor) ? String(Math.ceil((valor * sinalDaCasa) / 100)) : '')
  const falta = nome.trim() === '' ? 'Diga o que é a coisa.' : !Number.isFinite(valor) ? 'Escreva o preço em moedas inteiras.' : null
  return (
    <form className="proposta" onSubmit={(e) => {
      e.preventDefault()
      if (falta !== null) return avisar(falta, true)
      if (gravarNoLivro(pinId, { t: 'propor', id: encomenda.id, item, preco: valor, sinal: Number(adianta) || 0, dias: Number(chega) || 0 }, avisar, `${encomenda.nome} já pode ler a resposta.`)) aoFeita()
    }}>
      <Campo rotulo="A coisa">
        <input className="gr-texto" list={lista} maxLength={LOJA_NOME_MAX} value={nome} autoComplete="off" onChange={(e) => setNome(e.target.value)} />
      </Campo>
      <datalist id={lista}>{acervo.slice(0, VISTAS_DO_ACERVO).map((x) => <option key={x.id} value={x.nome} />)}</datalist>
      <div className="valores-da-casa__tres">
        <Campo rotulo="Preço"><input className="gr-texto" inputMode="numeric" placeholder={Number.isFinite(valor) ? String(valor) : ''} value={preco} onChange={(e) => setPreco(e.target.value)} /></Campo>
        <Campo rotulo="Sinal"><input type="number" min={0} className="gr-texto" value={adianta} onChange={(e) => setSinal(e.target.value)} /></Campo>
        <Campo rotulo="Dias"><input type="number" min={0} max={DIAS_DA_ENCOMENDA_MAX} className="gr-texto" value={chega} onChange={(e) => setChega(e.target.value)} /></Campo>
      </div>
      <button type="submit" className="gr-bt gr-bt--primario">Aceitar assim</button>
    </form>
  )
}

function Encomenda({ pinId, encomenda, sinalDaCasa, dias, dia, avisar }: { pinId: string; encomenda: EncomendaDaLoja; sinalDaCasa: number; dias: number; dia: number; avisar: Avisar }) {
  const { id, nome, texto, estado, item, preco = 0, sinal = 0, chega = dia } = encomenda
  const [mudando, setMudando] = useState(false)
  const recusar = <button type="button" className="gr-bt" onClick={() => gravarNoLivro(pinId, { t: 'recusar', id }, avisar, `${nome} vai ler que não dá.`)}>Recusar</button>
  return (
    <article className="encomenda" data-estado={estado} aria-label={`Encomenda de ${nome}`}>
      <p><b>{nome}</b> {estado === 'pedida' ? 'pede:' : 'encomendou:'} {estado === 'pedida' ? `“${texto}”` : item?.nome ?? texto}</p>
      {estado === 'pedida' && <Proposta pinId={pinId} encomenda={encomenda} sinalDaCasa={sinalDaCasa} dias={dias} avisar={avisar} aoFeita={() => undefined} />}
      {estado === 'pedida' && recusar}
      {estado === 'proposta' && (
        <>
          <p className="gr-nota">{sinal > 0 ? `Espera ela pagar o sinal: ${sinal} de ${preco}.` : `Espera ela confirmar, por ${preco}.`}</p>
          {mudando && <Proposta pinId={pinId} encomenda={encomenda} sinalDaCasa={sinalDaCasa} dias={dias} avisar={avisar} aoFeita={() => setMudando(false)} />}
          <div className="duas">
            <button type="button" className="gr-bt" aria-expanded={mudando} onClick={() => setMudando(!mudando)}>{mudando ? 'Deixar como está' : 'Mudar'}</button>
            {recusar}
          </div>
        </>
      )}
      {estado === 'feita' && (
        <>
          <p className="gr-nota">{chegou(encomenda, dia) ? `Chegou. Falta ela levar e pagar ${Math.max(0, preco - sinal)}.` : `Chega ${emDias(chega - dia)}. Sinal pago: ${sinal} de ${preco}.`}</p>
          <div className="duas">
            <button type="button" className="gr-bt" disabled={chegou(encomenda, dia)} onClick={() => gravarNoLivro(pinId, { t: 'chegou', id }, avisar, `A encomenda de ${nome} chegou.`)}>Chegou hoje</button>
            <button type="button" className="gr-bt gr-bt--sair" onClick={() => gravarNoLivro(pinId, { t: 'cancelar', id }, avisar, sinal > 0 ? `Encomenda cancelada. O sinal voltou para ${nome}.` : 'Encomenda cancelada.')}>{sinal > 0 ? 'Cancelar e devolver' : 'Cancelar'}</button>
          </div>
        </>
      )}
    </article>
  )
}

function Conta({ pinId, conta, loja, regras, dia, avisar }: { pinId: string; conta: ContaNaLoja; loja: LojaDoMestre; regras: RegrasDaLoja; dia: number; avisar: Avisar }) {
  const { faixas } = casaCompleta(loja.vitrine.casa).amizade
  const { de, nome, amizade = 0, limite } = conta
  const faixa = faixas.filter((f) => amizade >= f.de).at(-1) ?? faixas[0]
  const deve = dividaDe(conta)
  return (
    <>
      {regras.amizade.liga && <Numero rotulo={`Amizade, de 0 a ${AMIZADE_MAX}: ${faixa.nome}`} valor={String(amizade)} max={AMIZADE_MAX} aoMudar={(texto) => texto !== '' && gravarNoLivro(pinId, { t: 'amizade', de, nome, pontos: Number(texto) }, avisar)} />}
      {(regras.fiado.liga || deve > 0) && (
        <>
          <p className={deve > 0 ? 'gr-nota gr-nota--forte' : 'gr-nota'}>{divida(conta, dia)}</p>
          {deve > 0 && <button type="button" className="gr-bt" onClick={() => gravarNoLivro(pinId, { t: 'perdoar', de, nome }, avisar, `${nome} não deve mais nada aqui.`)}>Perdoar a dívida</button>}
        </>
      )}
      {regras.fiado.liga && <Numero rotulo="Pode dever até" valor={limite === undefined ? '' : String(limite)} max={CAIXA_ESCRITO_MAX} dica={`${regras.fiado.valor}, como todos`} aoMudar={(texto) => gravarNoLivro(pinId, { t: 'limite', de, nome, valor: texto === '' ? null : Number(texto) }, avisar)} />}
    </>
  )
}

export function Pessoas({ pinId, loja, regras, aoVivo, avisar }: { pinId: string; loja: LojaDoMestre; regras: RegrasDaLoja; aoVivo: LojaAoVivo | undefined; avisar: Avisar }) {
  const dia = useAdventureStore((s) => s.adventure?.agenda?.agora.dia) ?? PRIMEIRO_DIA
  const tokens = useMapStore((s) => s.map.tokens)
  const [abertas, setAbertas] = useState<readonly { de: string; nome: string }[]>([])
  const noTeste = useLojaAoVivoStore((s) => s.doTeste !== null)
  const livro = noTeste && aoVivo !== undefined ? aoVivo.livro : loja.vitrine.livro
  const casa = casaCompleta(loja.vitrine.casa)
  const naLoja = aoVivo?.pessoas ?? []
  const temConta = regras.amizade.liga || regras.fiado.liga
  const encomendas = (livro?.encomendas ?? []).filter((e) => e.estado !== 'recusada')
  const deFora = [...(livro?.contas ?? []).filter((c) => temConta || dividaDe(c) > 0), ...abertas].filter(({ de }, i, todas) => !naLoja.some((p) => p.de === de) && todas.findIndex((x) => x.de === de) === i)
  const outras = temConta ? tokens.filter((t) => t.characterId !== null && !naLoja.some((p) => p.de === t.characterId) && !deFora.some(({ de }) => de === t.characterId)) : []
  const caixa = caixaDeHoje(livro, dia, { cheio: regras.caixa.valor, volta: casa.caixa.volta })
  const conta = (de: string, nome: string) => <Conta pinId={pinId} conta={contaNoLivro(livro, de, nome)} loja={loja} regras={regras} dia={dia} avisar={avisar} />
  const [primeira] = naLoja
  return (
    <>
      {primeira !== undefined && <Faixa rotulo="Humor da loja agora" valor={Math.round(aoVivo?.humor ?? 0)} min={0} max={100} dizer={humorEmTexto} aoMudar={(valor) => ponteDaLoja()?.responderNaLoja(primeira.playerId, { t: 'humor', valor })} />}
      {regras.caixa.liga && (
        <div className="duas duas--campos">
          <Preco rotulo="No caixa agora" valor={String(caixa)} aoMudar={(texto) => {
            const novo = precoEscrito(texto)
            if (novo === undefined || novo === '') avisar('Escreva moedas inteiras.', true)
            else gravarNoLivro(pinId, { t: 'caixa', tem: Number(novo) }, avisar)
          }} />
          <button type="button" className="gr-bt encher" disabled={caixa >= regras.caixa.valor} onClick={() => gravarNoLivro(pinId, { t: 'caixa', tem: regras.caixa.valor }, avisar, `Caixa cheio: ${moedas(regras.caixa.valor)}.`)}>Encher o caixa</button>
        </div>
      )}
      {encomendas.length > 0 && (
        <Bloco nome="Encomendas">
          {encomendas.map((e) => <Encomenda key={`${e.id}:${e.estado}`} pinId={pinId} encomenda={e} sinalDaCasa={casa.encomenda.sinal} dias={regras.encomenda.valor} dia={dia} avisar={avisar} />)}
        </Bloco>
      )}
      {naLoja.length === 0 && <p className="gr-nota">Ninguém na loja agora. A bolsa e a mochila de cada uma são as da ficha.</p>}
      {naLoja.map(({ playerId, de, nome, bolsa, brigou }) => (
        <Bloco key={playerId} nome={nome}>
          <p className="gr-nota">Tem {bolsa} moedas na bolsa. {brigou ? 'A loja não negocia alguma coisa com ela hoje.' : 'Está em paz com a loja.'}</p>
          {de !== undefined && conta(de, nome)}
          <button type="button" className="gr-bt" disabled={!brigou} onClick={() => {
            const erro = ponteDaLoja()?.responderNaLoja(playerId, { t: 'esquecerABriga' }) ?? null
            avisar(erro ?? `A loja volta a negociar com ${nome}.`, erro !== null)
          }}>Esquecer a briga de hoje</button>
        </Bloco>
      ))}
      {deFora.map(({ de, nome }) => <Bloco key={de} nome={`${nome}, fora da loja`}>{conta(de, nome)}</Bloco>)}
      {outras.length > 0 && (
        <Campo rotulo="Abrir a conta de outra ficha">
          <select className="gr-texto" value="" onChange={({ target: { value } }) => {
            const ficha = outras.find((t) => t.characterId === value)
            if (ficha !== undefined) setAbertas([...abertas, { de: value, nome: ficha.name }])
          }}>
            <option value="">Escolha</option>
            {outras.map((t) => <option key={t.id} value={t.characterId ?? ''}>{t.name}</option>)}
          </select>
        </Campo>
      )}
    </>
  )
}
