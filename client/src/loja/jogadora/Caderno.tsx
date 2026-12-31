import type { ChaveNaTela, EncomendaParaEla, MesaDela } from '../../regras/loja/vista'
import type { AcaoDaLoja } from '../../tipos/rede'
import { Icone } from '../Icone'

/** O CADERNO DELA: a conta que deve, o que encomendou, o que vendeu hoje e a palavra que abre o que está debaixo do balcão. */

const SENHA_MAX = 40
const ENCOMENDA_MAX = 80
const emDias = (n: number): string => (n === 0 ? 'hoje' : n === 1 ? 'amanhã' : `em ${n} dias`)

/** Quantas coisas no caderno pedem a atenção dela: uma resposta, uma encomenda que chegou, uma conta vencida. */
export const novidadesNoCaderno = ({ encomendas = [], fiado }: Pick<MesaDela, 'encomendas' | 'fiado'>): number =>
  encomendas.filter(({ estado, falta }) => estado === 'proposta' || estado === 'recusada' || (estado === 'feita' && falta === 0)).length + (fiado !== undefined && fiado.vence < 0 ? 1 : 0)
/** O botão do caderno só existe quando há o que ler ou fazer nele. */
export const temCaderno = (tem: readonly ChaveNaTela[], { encomendas = [], fiado }: Pick<MesaDela, 'encomendas' | 'fiado'>): boolean =>
  tem.some((chave) => chave === 'recompra' || chave === 'balcao' || chave === 'fiado' || chave === 'encomenda') || encomendas.length > 0 || fiado !== undefined

interface Props {
  tem: readonly ChaveNaTela[]
  mesa: MesaDela
  aoFazer: (acao: AcaoDaLoja) => void
  aoFechar: () => void
}

function Fiado({ mesa: { fiado, bolsa }, aoFazer }: Pick<Props, 'mesa' | 'aoFazer'>) {
  if (fiado === undefined) return <p>Você não deve nada aqui.</p>
  const { deve, vence } = fiado
  const alcanca = Math.min(deve, bolsa)
  return (
    <>
      <p className="caderno__forte" data-tom={vence < 0 ? 'ruim' : ''}>Você deve {deve}. {vence < 0 ? `Venceu há ${vence === -1 ? '1 dia' : `${-vence} dias`}.` : `Vence ${emDias(vence)}.`}</p>
      <form className="caderno__fila" onSubmit={(e) => {
        e.preventDefault()
        const valor = Math.round(Number(new FormData(e.currentTarget).get('valor')))
        if (valor > 0) aoFazer({ t: 'pagarFiado', valor: Math.min(valor, deve) })
      }}>
        <input key={alcanca} name="valor" type="number" className="campo-papel" aria-label="Quanto pagar agora" min={1} max={Math.max(1, alcanca)} defaultValue={Math.max(1, alcanca)} />
        <button type="submit" className="bt bt--papel" disabled={alcanca < 1}>Pagar parte</button>
        <button type="button" className="bt bt--papel" disabled={bolsa < deve} onClick={() => aoFazer({ t: 'pagarFiado', valor: deve })}>Pagar tudo</button>
      </form>
    </>
  )
}

function Encomenda({ encomenda: { id, texto, estado, coisa, preco = 0, sinal = 0, falta = 0 }, bolsa, aoFazer }: { encomenda: EncomendaParaEla; bolsa: number; aoFazer: Props['aoFazer'] }) {
  const resto = Math.max(0, preco - sinal)
  const deixar = (rotulo: string) => <button type="button" className="bt bt--papel" onClick={() => aoFazer({ t: 'desistir', id })}>{rotulo}</button>
  return (
    <li>
      <p><b>{coisa?.nome ?? `“${texto}”`}</b>{' '}
        {estado === 'pedida' ? 'A loja ainda vai responder.' : estado === 'recusada' ? 'A loja não consegue.' : estado === 'proposta' ? `Sai por ${preco}. Chega ${emDias(falta)}.` : falta === 0 ? 'Chegou.' : `Chega ${emDias(falta)}.`}
      </p>
      <span className="caderno__fila">
        {estado === 'proposta' && <button type="button" className="bt bt--papel" disabled={bolsa < sinal} onClick={() => aoFazer({ t: 'sinal', id })}>{sinal > 0 ? `Pagar o sinal de ${sinal}` : 'Quero'}</button>}
        {estado === 'feita' && falta === 0 && <button type="button" className="bt bt--papel" disabled={bolsa < resto} onClick={() => aoFazer({ t: 'retirar', id })}>{resto > 0 ? `Retirar por ${resto}` : 'Retirar'}</button>}
        {estado === 'proposta' && deixar('Não quero')}
        {estado === 'pedida' && deixar('Desistir')}
        {estado === 'recusada' && deixar('Entendi')}
      </span>
    </li>
  )
}

export function CadernoDela({ tem, mesa, aoFazer, aoFechar }: Props) {
  const { encomendas = [], fiado } = mesa
  return (
    <div className="caderno" role="dialog" aria-label="Caderno da loja">
      <button type="button" className="carta__x" aria-label="Fechar o caderno" onClick={aoFechar}><Icone nome="fechar" /></button>
      <h2>Caderno da loja</h2>
      {(tem.includes('fiado') || fiado !== undefined) && (
        <div className="caderno__parte">
          <h3>Sua conta</h3>
          <Fiado mesa={mesa} aoFazer={aoFazer} />
        </div>
      )}
      {(tem.includes('encomenda') || encomendas.length > 0) && (
        <div className="caderno__parte">
          <h3>Encomendas</h3>
          {encomendas.length > 0 && <ul className="caderno__encomendas">{encomendas.map((e) => <Encomenda key={e.id} encomenda={e} bolsa={mesa.bolsa} aoFazer={aoFazer} />)}</ul>}
          {tem.includes('encomenda') && (
            <form className="caderno__fila" onSubmit={(e) => {
              e.preventDefault()
              const texto = String(new FormData(e.currentTarget).get('texto') ?? '').trim()
              e.currentTarget.reset()
              if (texto !== '') aoFazer({ t: 'encomendar', texto })
            }}>
              <input name="texto" className="campo-papel" aria-label="O que você procura" placeholder="O que você procura?" autoComplete="off" maxLength={ENCOMENDA_MAX} />
              <button type="submit" className="bt bt--papel">Encomendar</button>
            </form>
          )}
        </div>
      )}
      {tem.includes('recompra') && (
        <div className="caderno__parte">
          <h3>Vendido hoje</h3>
          {mesa.recompra.length === 0 && <p>O que você vender aqui pode voltar hoje, pelo mesmo valor.</p>}
          {mesa.recompra.map((x) => (
            <p key={x.r} className="caderno__linha"><span><b>{x.nome}</b>{x.n > 1 ? ` (${x.n})` : ''}</span><button type="button" className="bt bt--papel" disabled={mesa.bolsa < x.valor} onClick={() => aoFazer({ t: 'pegarDeVolta', r: x.r })}>Pegar de volta por {x.valor}</button></p>
          ))}
        </div>
      )}
      {tem.includes('balcao') && (
        <form className="caderno__parte caderno__senha" onSubmit={(e) => {
          e.preventDefault()
          const palavra = String(new FormData(e.currentTarget).get('senha') ?? '').trim()
          e.currentTarget.reset()
          if (palavra !== '') aoFazer({ t: 'senha', texto: palavra })
        }}>
          <label htmlFor="senha-da-loja">Dizer uma palavra baixinho</label>
          <input id="senha-da-loja" name="senha" className="campo-papel" autoComplete="off" maxLength={SENHA_MAX} />
          <button type="submit" className="bt bt--papel">Dizer</button>
        </form>
      )}
    </div>
  )
}
