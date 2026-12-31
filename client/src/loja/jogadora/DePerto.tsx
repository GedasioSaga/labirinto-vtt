import type { ChaveNaTela, CoisaNaVitrine, MesaDela } from '../../regras/loja/vista'
import { CONTA_ATE } from '../../regras/loja/pechincha'
import { FotoDaCoisa } from '../FotoDaCoisa'
import { Icone, Moedas } from '../Icone'
import { NOME_DO_TIPO } from '../nomes'
import type { Fotos } from '../palco/fotos'

/** O que ela lê no lugar do preço, quando a coisa não está para ela agora; `null` = está. */
export function avisoDaCoisa(m: CoisaNaVitrine, mesa: MesaDela): string | null {
  if (mesa.barrado.includes(m.id)) return 'hoje não'
  const com = mesa.com.find((x) => x.m === m.id)
  // A última, se está com ela, saiu da prateleira: o lugar fica vazio.
  if (m.resta < 1 && mesa.leva.some((x) => x.id === m.id)) return 'na bandeja'
  if (com !== undefined && m.resta < 1) return `com ${com.nome}`
  if (m.resta < 1) return 'acabou'
  return m.preco === null ? 'peça ao mestre' : null
}
export const quantasHa = (resta: number): string => (resta > CONTA_ATE ? 'vários' : `×${resta}`)

interface PropsDaCarta {
  fotos: Fotos
  coisa: CoisaNaVitrine
  mesa: MesaDela
  /** De que lado da vitrine a carta abre. */
  lado: 'esquerda' | 'direita' | 'lista'
  pechincha: boolean
  aoPor: (foto: HTMLCanvasElement | null, voa: boolean) => void
  aoFechar: () => void
}
export function CartaDePerto({ fotos, coisa: m, mesa, lado, pechincha, aoPor, aoFechar }: PropsDaCarta) {
  // O texto e a comparação só vêm quando ela olha de perto.
  const perto = mesa.deperto?.id === m.id && mesa.deperto.daMochila !== true ? mesa.deperto : null
  const aviso = avisoDaCoisa(m, mesa)
  const compara = perto?.compara
  return (
    <div className="carta" role="dialog" aria-label={`Olhando de perto: ${m.nome}`} data-lado={lado}>
      <button type="button" className="carta__x" aria-label="Fechar" onClick={aoFechar}><Icone nome="fechar" /></button>
      <div className="carta__foto"><FotoDaCoisa fotos={fotos} coisa={m} lado={268} modo="livre" jeito={m.expor} /></div>
      <div className="carta__texto">
        <h2>{m.nome}</h2>
        <small className="carta__tipo">{NOME_DO_TIPO[m.desenho]}</small>
        {perto !== null && perto.texto !== '' && <p className="carta__fala">{perto.texto}</p>}
        {perto !== null && perto.serve !== '' && <p className="carta__serve"><b>Para que serve: </b>{perto.serve}</p>}
        {compara !== undefined && (
          <div className="carta__compara">
            <p>{compara.com === null ? 'Você não usa nada parecido.' : `Comparando com o que você usa: ${compara.com}`}</p>
            <ul>
              {compara.linhas.map(({ nome, valor, antes }) => {
                const d = valor - antes
                return <li key={nome} data-tom={d > 0 ? 'bom' : d < 0 ? 'ruim' : ''}><span>{nome}</span><b>{valor}</b>{compara.com !== null && <em>{d === 0 ? 'igual' : d > 0 ? `+${d}` : `−${-d}`}</em>}</li>
              })}
            </ul>
          </div>
        )}
        {perto?.defeito != null && <p className="carta__defeito"><b>De perto: </b>{perto.defeito}.{pechincha && <span> Serve de argumento na pechincha.</span>}</p>}
      </div>
      <div className="carta__pe">
        {m.preco !== null && <Moedas valor={m.preco} grande />}
        {aviso === null
          ? <button type="button" className="bt bt--forte" autoFocus onClick={(e) => aoPor(e.currentTarget.closest('.carta')?.querySelector('canvas') ?? null, e.detail > 0)}>{mesa.leva.some((x) => x.id === m.id) ? 'Pôr mais uma' : 'Pôr na bandeja'}</button>
          : <span className="carta__nao">{aviso === 'hoje não' ? 'Hoje a loja não vende isto para você.' : aviso === 'acabou' ? 'Acabou.' : aviso === 'peça ao mestre' ? 'O preço, só com o mestre.' : `Está ${aviso}.`}</span>}
      </div>
    </div>
  )
}

const SENHA_MAX = 40
/** O que ela vendeu hoje e ainda pode pegar de volta, e onde dizer a palavra que abre o que está debaixo do balcão. */
export function CadernoDela({ tem, mesa, aoPegar, aoDizer, aoFechar }: { tem: readonly ChaveNaTela[]; mesa: MesaDela; aoPegar: (r: string) => void; aoDizer: (palavra: string) => void; aoFechar: () => void }) {
  return (
    <div className="caderno" role="dialog" aria-label="Caderno da loja">
      <button type="button" className="carta__x" aria-label="Fechar o caderno" onClick={aoFechar}><Icone nome="fechar" /></button>
      <h2>Caderno da loja</h2>
      {tem.includes('recompra') && (
        <div className="caderno__parte">
          <h3>Vendido hoje</h3>
          {mesa.recompra.length === 0 && <p>O que você vender aqui pode voltar hoje, pelo mesmo valor.</p>}
          {mesa.recompra.map((x) => (
            <p key={x.r} className="caderno__linha"><span><b>{x.nome}</b>{x.n > 1 ? ` (${x.n})` : ''}</span><button type="button" className="bt bt--papel" disabled={mesa.bolsa < x.valor} onClick={() => aoPegar(x.r)}>Pegar de volta por {x.valor}</button></p>
          ))}
        </div>
      )}
      {tem.includes('balcao') && (
        <form className="caderno__parte caderno__senha" onSubmit={(e) => {
          e.preventDefault()
          const palavra = String(new FormData(e.currentTarget).get('senha') ?? '').trim()
          e.currentTarget.reset()
          if (palavra !== '') aoDizer(palavra)
        }}>
          <label htmlFor="senha-da-loja">Dizer uma palavra baixinho</label>
          <input id="senha-da-loja" name="senha" className="campo-papel" autoComplete="off" maxLength={SENHA_MAX} />
          <button type="submit" className="bt bt--papel">Dizer</button>
        </form>
      )}
    </div>
  )
}

export function GenteNaLoja({ mesa }: { mesa: MesaDela }) {
  return (
    <div className="gente">
      {mesa.gente.map((g, i) => {
        const vez = mesa.fila?.atendida === g.nome
        return <div key={`${g.nome}-${i}`} className="pessoa" data-vez={vez}><i className="pessoa__disco" data-cor={i % 3}>{g.nome.slice(0, 1)}</i><span><b>{g.nome}</b><small>{mesa.fila === null ? 'também está aqui' : vez ? 'no balcão' : 'espera a vez'}</small></span></div>
      })}
    </div>
  )
}

interface PropsDaLista {
  fotos: Fotos
  itens: readonly CoisaNaVitrine[]
  mesa: MesaDela
  aoVer: (id: string) => void
  aoPor: (id: string, foto: HTMLCanvasElement | null, voa: boolean) => void
}
export function ListaDela({ fotos, itens, mesa, aoVer, aoPor }: PropsDaLista) {
  return (
    <section className="listagem" aria-label="Mercadorias em lista">
      <table>
        <thead><tr>{['Mercadoria', 'Tipo', 'Preço', 'Tem', ''].map((t) => <th key={t}>{t}</th>)}</tr></thead>
        <tbody>
          {itens.map((m) => {
            const aviso = avisoDaCoisa(m, mesa)
            return (
              <tr key={m.id} data-apagada={aviso !== null}>
                <td><button type="button" className="linha__nome" onClick={() => aoVer(m.id)}><FotoDaCoisa fotos={fotos} coisa={m} lado={58} /><b>{m.nome}</b></button></td>
                <td>{NOME_DO_TIPO[m.desenho]}</td>
                <td>{m.preco === null ? '' : <Moedas valor={m.preco} />}</td>
                <td>{aviso ?? (m.resta > CONTA_ATE ? 'vários' : m.resta)}</td>
                <td><button type="button" className="bt bt--leve" disabled={aviso !== null} onClick={(e) => aoPor(m.id, e.currentTarget.closest('tr')?.querySelector('canvas') ?? null, e.detail > 0)}>Pôr na bandeja</button></td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </section>
  )
}
