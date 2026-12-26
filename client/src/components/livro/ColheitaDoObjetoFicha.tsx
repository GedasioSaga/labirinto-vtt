import { useId, useRef, useState } from 'react'
import { itemParaDar, type ItemDoCatalogo } from '../../lib/acervoDeItens'
import { ITENS_NO_CONTEUDO_MAX } from '../../lib/conteudoDoObjeto'
import { ITEM_QUANTIDADE_MAX } from '../../lib/items'
import { colheitaReposta, feitaQueVale, PRIMEIRO_DIA } from '../../regras/colheita/registro'
import { fraseDasRegras, fraseDoQueSaiu } from '../../regras/colheita/textos'
import { nomeParaOMestre } from '../../regras/nomeDoVerbete'
import { useAdventureStore } from '../../stores/adventureStore'
import { esperaODesenho, itemComODesenho } from '../../stores/desenhosDaAlquimia'
import { useMapStore } from '../../stores/mapStore'
import type { ColheitaDoObjeto, ItemDaColheita, Prop } from '../../types/map'
import { ImagemOuIniciais } from '../FichaPecas'
import { EyeIcon, EyeOffIcon } from '../icons'
import { Toggle } from '../Toggle'
import { Desenho } from './conteudo/DesenhosDoConteudo'
import { EscolhaDoAcervo } from './conteudo/EscolhaDoAcervo'
import { Passo } from './conteudo/Passo'
import { Segmentos } from './conteudo/Segmentos'
import './conteudoDoObjeto.css'
import './colheitaDoObjeto.css'

/*
 * "O QUE SE COLHE AQUI" (ideia 5 do dono, 25/12/2026): a lista é do mestre, do Acervo dele, e nenhum objeto dá nada
 * sozinho. As peças são as do Conteúdo do baú (a linha, o passo, a escolha do Acervo); as regras, de `regras/colheita/`.
 * Cada mudança é um passo do Ctrl+Z (`updateProp`).
 */

/** A lista que nasce: dá de novo todo dia, uma vez para o grupo todo. O mestre muda na mesma hora. */
const LISTA_NOVA: ColheitaDoObjeto = { itens: [], vezes: 'dia', para: 'grupo', sai: 'tudo' }

const VEZES = [{ valor: 'uma', rotulo: 'Uma só' }, { valor: 'dia', rotulo: 'Por dia' }, { valor: 'sempre', rotulo: 'Sem limite' }] as const
const PARA = [{ valor: 'jogador', rotulo: 'Cada jogador' }, { valor: 'grupo', rotulo: 'O grupo todo' }] as const
const SAI = [{ valor: 'tudo', rotulo: 'A lista toda' }, { valor: 'sorteado', rotulo: 'Um sorteado' }] as const

/** O resumo da ficha fechada. */
export function resumoDaColheita({ colheita }: Pick<Prop, 'colheita'>): string {
  if (colheita === undefined || colheita.itens.length === 0) return 'Só enfeite'
  if (colheita.desligada === true) return 'Desligado'
  return colheita.itens.length === 1 ? '1 item' : `${colheita.itens.length} itens`
}

interface LinhaDaColheitaProps {
  linha: ItemDaColheita
  aoMudar: (mudanca: Partial<ItemDaColheita>) => void
  aoTirar: () => void
}

function LinhaDaColheita({ linha, aoMudar, aoTirar }: LinhaDaColheitaProps) {
  const nome = nomeParaOMestre(linha.item)
  const escondido = linha.desconhecido === true
  return (
    <li className="lb-conteudo__linha lb-conteudo__linha--colheita">
      <span className="lb-conteudo__vaga" aria-hidden="true">
        <ImagemOuIniciais imagem={linha.item.imagem} nome={nome} />
      </span>
      <span className="lb-conteudo__linha-nome">{nome}</span>
      <button
        type="button"
        className="lb-colheita__nome"
        aria-pressed={escondido}
        title={escondido ? 'Os jogadores colhem sem saber o que é. Clique para mostrar o nome.' : 'Os jogadores leem o nome. Clique para esconder.'}
        aria-label={`Esconder dos jogadores o nome de ${nome}`}
        onClick={() => aoMudar({ desconhecido: escondido ? undefined : true })}
      >
        {escondido ? <EyeOffIcon size={14} /> : <EyeIcon size={14} />}
        {escondido ? 'Desconhecido' : 'Nome à vista'}
      </button>
      <Passo
        rotulo={`Quantidade de ${nome}`}
        valor={linha.quantidade}
        min={1}
        max={ITEM_QUANTIDADE_MAX}
        rotuloMenos={`Menos ${nome}`}
        rotuloMais={`Mais ${nome}`}
        aoMudar={(quantidade) => aoMudar({ quantidade })}
        tirar={{ rotulo: `Tirar ${nome} da lista`, aoTirar }}
      />
    </li>
  )
}

/** As três regras, e a frase que diz em português o que elas fazem juntas. */
function RegrasDaColheita({ colheita, mudar, diaDaAgenda }: { colheita: ColheitaDoObjeto; mudar: (mudanca: Partial<ColheitaDoObjeto>) => void; diaDaAgenda: number | undefined }) {
  return (
    <>
      <div className="lb-colheita__regra">
        <span>Quantas vezes dá</span>
        <Segmentos rotulo="Quantas vezes dá" opcoes={VEZES} valor={colheita.vezes} aoMudar={(vezes) => mudar({ vezes })} />
      </div>
      {/* Sem limite não há conta a dividir: a pergunta some, em vez de ficar parada. */}
      {colheita.vezes !== 'sempre' && (
        <div className="lb-colheita__regra">
          <span>A conta é de quem</span>
          <Segmentos rotulo="A conta é de quem" opcoes={PARA} valor={colheita.para} aoMudar={(para) => mudar({ para })} />
        </div>
      )}
      <div className="lb-colheita__regra">
        <span>O que sai</span>
        <Segmentos rotulo="O que sai" opcoes={SAI} valor={colheita.sai} aoMudar={(sai) => mudar({ sai })} />
      </div>
      <p className="lb-conteudo__nota">
        <b>{fraseDasRegras(colheita)}</b> Só colhe quem está encostado, no mesmo andar e sem parede no meio. Na batalha, ninguém colhe.
      </p>
      {colheita.vezes === 'dia' && (
        <p className="lb-conteudo__nota">
          {diaDaAgenda === undefined ? 'Esta aventura ainda não tem data: o dia só vira com a Agenda ligada. Sem ela, use o Repor agora.' : `Vale o dia da Agenda. Hoje é o dia ${diaDaAgenda}.`}
        </p>
      )}
    </>
  )
}

export function ColheitaDoObjetoFicha({ prop }: { prop: Prop }) {
  const updateProp = useMapStore((state) => state.updateProp)
  const diaDaAgenda = useAdventureStore((state) => state.adventure?.agenda?.agora.dia)
  const [escolhendo, setEscolhendo] = useState(false)
  const [ultimoPosto, setUltimoPosto] = useState<{ id: string; vez: number } | null>(null)
  const [anuncio, setAnuncio] = useState('')
  const tituloId = useId()
  const buscaRef = useRef<HTMLInputElement>(null)
  const botaoRef = useRef<HTMLButtonElement>(null)

  const colheita = prop.colheita ?? LISTA_NOVA
  const { itens } = colheita
  // Quem age depois (o desenho do frasco que ainda sai) parte da lista de agora, não da deste desenho.
  const mudar = (mudanca: (agora: ColheitaDoObjeto) => ColheitaDoObjeto) => {
    const atual = useMapStore.getState().map.props.find(({ id }) => id === prop.id)
    if (atual !== undefined) updateProp(prop.id, { colheita: mudanca(atual.colheita ?? LISTA_NOVA) })
  }

  const porPronto = (escolhido: ItemDoCatalogo) => {
    mudar((agora) => {
      const ja = agora.itens.find(({ item }) => item.itemId === escolhido.id)
      if (ja !== undefined) return { ...agora, itens: agora.itens.map((linha) => (linha === ja ? { ...linha, quantidade: Math.min(ITEM_QUANTIDADE_MAX, linha.quantidade + 1) } : linha)) }
      if (agora.itens.length >= ITENS_NO_CONTEUDO_MAX) return agora
      return { ...agora, itens: [...agora.itens, { id: `colhe_${crypto.randomUUID()}`, item: itemParaDar(escolhido, []), quantidade: 1 }] }
    })
    setUltimoPosto((antes) => ({ id: escolhido.id, vez: (antes?.vez ?? 0) + 1 }))
    setAnuncio(`${escolhido.nome} na lista do que se colhe.`)
  }
  const porItem = (escolhido: ItemDoCatalogo) => {
    if (esperaODesenho(escolhido)) void itemComODesenho(escolhido).then(porPronto)
    else porPronto(escolhido)
  }
  const mudarLinha = (id: string, mudanca: Partial<ItemDaColheita>) => mudar((agora) => ({ ...agora, itens: agora.itens.map((linha) => (linha.id === id ? { ...linha, ...mudanca } : linha)) }))
  const tirarLinha = (id: string, nome: string) => {
    mudar((agora) => ({ ...agora, itens: agora.itens.filter((linha) => linha.id !== id) }))
    setAnuncio(`${nome} saiu da lista. Ctrl+Z devolve.`)
    botaoRef.current?.focus()
  }
  const abrirEscolha = () => {
    if (!escolhendo) setEscolhendo(true)
    buscaRef.current?.focus()
    buscaRef.current?.select()
  }

  const dia = diaDaAgenda ?? PRIMEIRO_DIA
  const saiu = (colheita.feitas ?? []).filter((feita) => feitaQueVale(colheita, feita.de, dia) === feita)
  const quantos = new Map(itens.flatMap(({ item, quantidade }) => (item.itemId === undefined ? [] : [[item.itemId, quantidade] as const])))
  return (
    <div className="lb-conteudo">
      <section className="lb-conteudo__secao" aria-labelledby={tituloId}>
        <div className="lb-conteudo__secao-cab">
          <span id={tituloId}>O que os jogadores levam</span>
          <output>{itens.length === 0 ? '' : resumoDaColheita({ colheita: { ...colheita, desligada: undefined } })}</output>
        </div>
        <ul className="lb-conteudo__lista" aria-labelledby={tituloId}>
          {itens.map((linha) => (
            <LinhaDaColheita key={linha.id} linha={linha} aoMudar={(mudanca) => mudarLinha(linha.id, mudanca)} aoTirar={() => tirarLinha(linha.id, linha.item.nome)} />
          ))}
          {itens.length === 0 && (
            <li className="lb-conteudo__vazio">
              <span className="lb-conteudo__vaga lb-conteudo__vaga--vazia" aria-hidden="true">
                <Desenho nome="nada" />
              </span>
              <span>
                <b>Por enquanto, é só enfeite</b>
                <span>Ponha itens do seu Acervo, e quem encostar aqui pode colher.</span>
              </span>
            </li>
          )}
        </ul>
        <div className="lb-conteudo__acoes">
          <button ref={botaoRef} type="button" className="lb-conteudo__bt lb-conteudo__bt--latao" aria-haspopup="dialog" aria-expanded={escolhendo} onClick={abrirEscolha}>
            <span className="lb-conteudo__bt-mais">+</span> Item do acervo
          </button>
        </div>
        {escolhendo && (
          <EscolhaDoAcervo
            quantos={quantos}
            cheioDeTipos={itens.length >= ITENS_NO_CONTEUDO_MAX}
            tiposMax={ITENS_NO_CONTEUDO_MAX}
            noObjeto="na lista"
            poe="põe na lista"
            desenho="nada"
            ultimoPosto={ultimoPosto}
            buscaRef={buscaRef}
            aoPor={porItem}
            aoFechar={() => {
              setEscolhendo(false)
              botaoRef.current?.focus()
            }}
            anunciar={setAnuncio}
          />
        )}
        {itens.some(({ desconhecido }) => desconhecido === true) && (
          <p className="lb-conteudo__nota">
            <b>Desconhecido:</b> o jogador colhe sem saber o que é. Para mostrar, abra a ficha dele, clique no item da mochila e em Revelar.
          </p>
        )}
      </section>
      {itens.length > 0 && (
        <section className="lb-conteudo__secao lb-colheita__regras" aria-label="Regras do que se colhe">
          <Toggle label="Os jogadores podem colher" checked={colheita.desligada !== true} onChange={(liga) => mudar((agora) => ({ ...agora, desligada: liga ? undefined : true }))} />
          {colheita.desligada === true ? (
            <p className="lb-conteudo__nota">Desligado: para os jogadores, é só enfeite. A lista fica guardada.</p>
          ) : (
            <RegrasDaColheita colheita={colheita} diaDaAgenda={diaDaAgenda} mudar={(mudanca) => mudar((agora) => ({ ...agora, ...mudanca }))} />
          )}
          {saiu.length > 0 && (
            <div className="lb-conteudo__aberto lb-colheita__saiu">
              <ul>
                {saiu.map((feita) => (
                  <li key={feita.de}>{fraseDoQueSaiu(colheita, feita)}</li>
                ))}
              </ul>
              <button type="button" className="lb-conteudo__bt" title="Dá tudo de novo, sem esperar o dia virar" onClick={() => mudar(colheitaReposta)}>
                Repor agora
              </button>
            </div>
          )}
        </section>
      )}
      <p className="gr-sr" role="status">
        {anuncio}
      </p>
    </div>
  )
}
