import type { MesaDela, VagaNaLoja, VitrineParaEla } from '../../regras/loja/vista'
import { FotoDaCoisa } from '../FotoDaCoisa'
import { Icone, Moedas } from '../Icone'
import type { Fotos } from '../palco/fotos'
import { novidadesNoCaderno, temCaderno } from './Caderno'

/** Por que ela não pode entregar isto agora, ou `null`. O que a loja só aceita de presente também vai para a bandeja. */
export function porQueNao(x: VagaNaLoja, { entrega }: Pick<MesaDela, 'entrega'>, vende: boolean): string | null {
  if (x.usa === true) return 'em uso'
  if (!vende && x.presente !== true) return ''
  if (x.qtd <= (entrega.find((linha) => linha.id === x.v)?.n ?? 0)) return 'na bandeja'
  return x.paga === 0 && x.presente !== true ? 'a loja não quer' : null
}
const quantoVale = ({ paga, presente }: VagaNaLoja): string => (presente === true ? 'só de presente' : `a loja paga ${paga}`)

interface PropsDaMochila {
  fotos: Fotos
  nome: string
  mesa: MesaDela
  vende: boolean
  /** O número que a bolsa mostra enquanto as moedas ainda voam. */
  bolsa: number
  aoEntregar: (x: VagaNaLoja, botao: HTMLElement, voa: boolean) => void
}
export function MochilaDela({ fotos, nome, mesa, vende, bolsa, aoEntregar }: PropsDaMochila) {
  return (
    <section className="mochila" aria-label="Sua mochila">
      <header className="mochila__topo">
        <h2>Mochila de {nome}</h2>
        {mesa.amizade !== undefined && <span className="mochila__amizade">Aqui você é: {mesa.amizade}</span>}
        <div className="bolsa" aria-label={`Bolsa: ${mesa.bolsa} moedas`}><i className="moeda" /><b>{bolsa}</b></div>
      </header>
      <div className="mochila__coisas">
        {mesa.mochila.map((x) => {
          const nao = porQueNao(x, mesa, vende)
          return (
            <button
              key={x.v} type="button" className="coisa" data-id={x.v} data-usa={x.usa === true} aria-disabled={nao !== null}
              title={vende || x.presente === true ? `${x.nome}: ${nao ?? quantoVale(x)}` : x.nome}
              aria-label={`${x.nome}, ${x.qtd}. ${nao ?? `${x.presente === true ? 'Só de presente' : `A loja paga ${x.paga}`}. Pôr na bandeja.`}`}
              onClick={(e) => aoEntregar(x, e.currentTarget, e.detail > 0)}
            >
              <FotoDaCoisa fotos={fotos} coisa={x} lado={62} />
              {x.qtd > 1 && <span className="coisa__n">×{x.qtd}</span>}
            </button>
          )
        })}
      </div>
    </section>
  )
}

const quantas = (linhas: readonly { nome: string; n: number }[]): string => {
  const n = linhas.reduce((s, l) => s + l.n, 0)
  return n === 1 ? linhas[0].nome.toLocaleLowerCase('pt-BR') : `${n} coisas`
}
export function ContaDela({ vitrine, mesa: { conta: c, leva, entrega, acordo, bolsa } }: { vitrine: VitrineParaEla; mesa: MesaDela }) {
  if (leva.length + entrega.length === 0) return (
    <div className="nota nota--vazia">
      <h2>{vitrine.nome || 'Boas-vindas à loja'}</h2>
      <p>Clique numa coisa para olhar de perto. Arraste para a bandeja o que quiser levar.</p>
      {vitrine.tem.includes('vender') && <p>Para vender, ponha na bandeja algo da sua mochila.</p>}
      {!vitrine.tem.includes('vender') && vitrine.tem.includes('amizade') && <p>Para dar um presente, ponha na bandeja algo da sua mochila.</p>}
    </div>
  )
  const presentes = entrega.filter((x) => x.presente === true)
  if (presentes.length > 0) return (
    <div className="nota">
      <p className="nota__linha"><span>Você dá {quantas(entrega)}</span><i /><b>sem moedas</b></p>
      <p className="nota__sobra">{presentes.length === entrega.length ? 'A loja não compra isso, mas aceita de presente.' : `A loja não compra tudo. Para vender o resto, tire ${quantas(presentes)}.`}</p>
    </div>
  )
  return (
    <div className="nota">
      {leva.length > 0 && <p className="nota__linha"><span>Você leva {quantas(leva)}</span><i />{acordo?.lado === 'compra' && c.leva < c.etiqueta && <s>{c.etiqueta}</s>}<b>{c.leva}</b></p>}
      {entrega.length > 0 && <p className="nota__linha"><span>Você entrega {quantas(entrega)}</span><i /><b>−{c.entrega}</b></p>}
      <p className="nota__total"><span>{c.saldo > 0 ? 'A pagar' : c.saldo < 0 ? 'Você recebe' : 'Troca certa'}</span><Moedas valor={Math.abs(c.saldo)} grande /></p>
      <p className="nota__sobra" data-falta={c.sobra < 0}>{c.sobra < 0 ? `Faltam ${-c.sobra} na bolsa` : `Na bolsa ${bolsa}, sobram ${c.sobra}`}{c.poupou > 0 && <em>poupou {c.poupou}</em>}</p>
    </div>
  )
}

/** Menos que isto não rende conversa. */
const VALE_CONVERSAR = 4
interface PropsDosFazeres {
  vitrine: VitrineParaEla
  mesa: MesaDela
  /** Um gesto dela ainda sem resposta do mestre. */
  esperando: boolean
  caderno: boolean
  aoPagar: () => void
  aoPendurar: () => void
  aoPresentear: () => void
  aoDisputar: (m: string) => void
  aoPechinchar: () => void
  aoCaderno: () => void
  aoPassarAVez: () => void
  aoSair: () => void
}
export function FazeresDela({ vitrine: { tem }, mesa, esperando, caderno, aoPagar, aoPendurar, aoPresentear, aoDisputar, aoPechinchar, aoCaderno, aoPassarAVez, aoSair }: PropsDosFazeres) {
  const { conta: c, leva, entrega, fila, acordo, conversado, bolsa, pagando, gente } = mesa
  const vazia = leva.length + entrega.length === 0
  const espera = fila !== null && !fila.minhaVez
  const compra = leva.length > 0
  const preso = vazia || espera || pagando || esperando
  const pendura = tem.includes('fiado') && c.saldo > 0
  const novas = novidadesNoCaderno(mesa)
  const disputa = leva.find((x) => mesa.disputada?.includes(x.id) === true)
  // A última que outra também quer: com "Quem der mais", só o lance a leva.
  const noLance = disputa !== undefined && mesa.porLance === true
  const soPresente = entrega.some((x) => x.presente === true)
  const vale = !vazia && !espera && !pagando && !soPresente && acordo === null
    && (!compra || leva.some((x) => !conversado.includes(x.id)))
    && (compra ? c.etiqueta : c.entrega) >= VALE_CONVERSAR && (!compra || tem.includes('fiado') || bolsa >= Math.floor(c.etiqueta / 2))
  const pechinchar = (jeito: string) => tem.includes('pechincha') && <button type="button" className={`bt ${jeito}`} disabled={!vale || esperando} onClick={aoPechinchar}><Icone nome="boca" />Pechinchar</button>
  return (
    <>
      {espera && <p className="fazeres__fila">{fila.atendida ?? 'Alguém'} está no balcão. Escolha com calma: sua vez já vem.</p>}
      {pagando && <p className="fazeres__fila" role="status">Esperando o mestre dizer se vale.</p>}
      {!pagando && disputa !== undefined && <p className="fazeres__fila" role="status">Alguém mais quer <b>{disputa.nome}</b>, e é a última. {mesa.porLance === true ? 'Leva quem der mais.' : 'Leva quem fechar antes.'}</p>}
      {!pagando && disputa === undefined && mesa.completa === true && <p className="fazeres__fila" role="status">A loja não tem tantas moedas hoje. Escolha coisas daqui para completar.</p>}
      {soPresente ? <button type="button" className="bt bt--forte bt--alto" disabled={preso} onClick={aoPresentear}>Dar de presente</button> : (
        <button type="button" className="bt bt--forte bt--alto" disabled={preso || noLance || c.sobra < 0} onClick={aoPagar}>
          {c.saldo > 0 ? <>Pagar <Moedas valor={c.saldo} /></> : c.saldo < 0 ? <>Vender e receber <Moedas valor={-c.saldo} /></> : vazia ? 'Pagar' : 'Trocar'}
        </button>
      )}
      {pendura ? <button type="button" className="bt bt--alto" disabled={preso || noLance} onClick={aoPendurar}>Pendurar a conta</button> : pechinchar('bt--alto')}
      <div className="fazeres__pe">
        {pendura && pechinchar('bt--leve')}
        {disputa !== undefined && noLance && <button type="button" className="bt" disabled={preso} onClick={() => aoDisputar(disputa.id)}>Disputar no lance</button>}
        {tem.includes('amizade') && entrega.length > 0 && !compra && !soPresente && <button type="button" className="bt bt--leve" disabled={preso} onClick={aoPresentear}>Dar de presente</button>}
        {temCaderno(tem, mesa) && <button type="button" className="bt bt--leve" aria-expanded={caderno} onClick={aoCaderno}><Icone nome="caderno" />Caderno{novas > 0 && <span className="conta-nova" aria-label={novas === 1 ? '1 novidade' : `${novas} novidades`}>{novas}</span>}</button>}
        {fila?.minhaVez === true && gente.length > 0 && <button type="button" className="bt bt--leve" onClick={aoPassarAVez}>Passar a vez</button>}
        <button type="button" className="bt bt--leve" onClick={aoSair}><Icone nome="porta" />Sair</button>
      </div>
    </>
  )
}
