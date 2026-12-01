import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { idDoItemDaPeca } from '../../lib/acervoDeItens'
import type { Fechadura } from '../../lib/fechaduras/tipos'
import { IDS_DAS_PECAS_DO_TIPO, tipoDaPecaDesenhada } from '../../puzzles/arte/pecas'
import { lerOAcervoSeFaltar, useAcervoDeItensStore } from '../../stores/acervoDeItensStore'
import { classes } from '../grimorio/comum'
import { Nota } from '../grimorio/Nota'
import { useImagemDaMesa } from '../ImagemDaMesa'
import { garantirNoAcervo, imagemDoItem, srcDaPeca, usePecasDoEditor, type PecaDoEditor, type PecasDoEditor } from '../puzzles/pecasDoEditor'
import './escolhaDaPeca.css'

/**
 * A PEÇA QUE FALTA NO MECANISMO, ESCOLHIDA NUMA LISTA (pedido de 01/12/2026:
 * "que nem no puzzle você cria um acervo de itens pré-prontos"). A mesma
 * biblioteca do editor de puzzles (`usePecasDoEditor`): as peças prontas do
 * mecanismo (entram no Acervo, pasta Peça de puzzle, ao escolher) e as outras
 * peças que o mestre já tem no Acervo. A porta guarda o id do item (o host e a
 * tela conferem a mochila por ele), o nome e a imagem (a miniatura no encaixe
 * tracejado da tela do jogador).
 */

type MudarAFechadura = (fechadura: Fechadura | null, chave?: string) => void

/** As peças prontas do mecanismo, na ordem do desenho. */
const IDS_DAS_PRONTAS = IDS_DAS_PECAS_DO_TIPO.mecanismo

function texto(erro: unknown): string {
  return erro instanceof Error ? erro.message : String(erro)
}

/** A porta com a peça escolhida (o nome e a imagem vêm do item; o "onde está" do mestre fica). */
export function comAPeca(fechadura: Fechadura, peca: Pick<PecaDoEditor, 'itemId' | 'nome'>, imagem: string | null): Fechadura {
  const { pecaImagem: _antes, ...semImagem } = fechadura
  return { ...semImagem, peca: peca.nome, pecaItemId: peca.itemId, ...(imagem === null ? {} : { pecaImagem: imagem }) }
}

/** As duas partes da lista: as prontas do mecanismo e as outras peças do Acervo (as do mestre e as desenhadas que ele já pôs). */
export function partesDaLista(pecas: PecasDoEditor): { prontas: PecaDoEditor[]; doAcervo: PecaDoEditor[] } {
  const prontas = IDS_DAS_PRONTAS.map((id) => pecas.porId(idDoItemDaPeca(id))).filter((peca): peca is PecaDoEditor => peca !== null)
  const doAcervo = pecas.biblioteca.filter((peca) => peca.noAcervo && (peca.desenhada === null || tipoDaPecaDesenhada(peca.desenhada) !== 'mecanismo'))
  return { prontas, doAcervo }
}

/** A primeira peça pronta: a que o "Falta uma peça" escolhe ao ligar. */
export function primeiraPronta(pecas: PecasDoEditor): PecaDoEditor | null {
  return partesDaLista(pecas).prontas[0] ?? null
}

/**
 * Escolher uma peça: a porta muda NA HORA (o id do item é fixo, a peça pronta
 * ainda fora do Acervo também tem o dela); a peça pronta entra no Acervo em
 * seguida e a imagem chega à porta no mesmo passo de desfazer (mesma `chave`).
 * Lança com a frase pronta quando o Acervo não deixa gravar; a porta fica com a peça.
 */
export async function escolherAPeca(peca: PecaDoEditor, atual: () => Fechadura | undefined, onChange: MudarAFechadura): Promise<void> {
  const chave = `peca:${peca.itemId}`
  const antes = atual()
  if (antes === undefined) return
  onChange(comAPeca(antes, peca, peca.noAcervo ? peca.imagem : null), chave)
  if (peca.noAcervo) return
  const itemId = await garantirNoAcervo(peca)
  const depois = atual()
  // O mestre trocou de peça (ou de porta) enquanto o desenho saía: a escolha nova vale.
  if (depois === undefined || depois.pecaItemId !== itemId) return
  onChange(comAPeca(depois, peca, imagemDoItem(itemId)), chave)
}

interface EscolhaDaPecaProps {
  fechadura: Fechadura
  onChange: MudarAFechadura
}

export function EscolhaDaPeca({ fechadura, onChange }: EscolhaDaPecaProps) {
  const pecas = usePecasDoEditor()
  const resolver = useImagemDaMesa()
  const podeGravar = useAcervoDeItensStore((estado) => estado.podeGravar)
  const [pondo, setPondo] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const grade = useRef<HTMLDivElement>(null)
  const idDoRotulo = useId()
  // A porta de agora para quem termina depois de gravar: a escolha que chega tarde não desfaz a nova,
  // e a que chega depois de o mestre desligar o "Falta uma peça" (a lista some) não liga de novo.
  const atual = useRef<Fechadura>(fechadura)
  atual.current = fechadura
  const montada = useRef(true)

  useEffect(() => {
    montada.current = true
    lerOAcervoSeFaltar()
    return () => {
      montada.current = false
    }
  }, [])

  const { prontas, doAcervo } = partesDaLista(pecas)
  const escolhida = pecas.porId(fechadura.pecaItemId ?? null)
  const pelaLista = fechadura.pecaItemId !== undefined

  const escolher = (peca: PecaDoEditor) => {
    if (pondo !== null || peca.itemId === fechadura.pecaItemId) return
    setErro(null)
    setPondo(peca.itemId)
    escolherAPeca(peca, () => (montada.current ? atual.current : undefined), onChange)
      .catch((falha: unknown) => setErro(texto(falha)))
      .finally(() => setPondo(null))
  }

  // Setas andam pela grade (o foco); Enter ou Espaço escolhem, como em qualquer botão.
  const andar = (evento: KeyboardEvent<HTMLDivElement>) => {
    const passos: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }
    const passo = passos[evento.key]
    if (passo === undefined && evento.key !== 'Home' && evento.key !== 'End') return
    const botoes = Array.from(grade.current?.querySelectorAll<HTMLButtonElement>('button.lb-peca-mec') ?? [])
    if (botoes.length === 0) return
    evento.preventDefault()
    const agora = botoes.indexOf(document.activeElement as HTMLButtonElement)
    const proximo = evento.key === 'Home' ? 0 : evento.key === 'End' ? botoes.length - 1 : (Math.max(0, agora) + (passo ?? 0) + botoes.length) % botoes.length
    botoes[proximo]?.focus()
  }

  // A peça que o Tab encontra primeiro: a escolhida, senão a primeira.
  const focavel = escolhida?.itemId ?? prontas[0]?.itemId ?? doAcervo[0]?.itemId

  const cartao = (peca: PecaDoEditor) => {
    const src = srcDaPeca(peca, resolver)
    const marcada = peca.itemId === fechadura.pecaItemId
    const ocupada = pondo === peca.itemId
    return (
      <button
        key={peca.itemId}
        type="button"
        className={classes('lb-peca-mec', !peca.noAcervo && 'is-fora')}
        aria-pressed={marcada}
        aria-busy={ocupada || undefined}
        aria-label={peca.noAcervo ? peca.nome : `${peca.nome} (pronta, entra no Acervo ao escolher)`}
        title={peca.nome}
        tabIndex={peca.itemId === focavel ? 0 : -1}
        disabled={pondo !== null && !ocupada}
        onClick={() => escolher(peca)}
      >
        {src !== null ? <img src={src} alt="" draggable={false} /> : <span className="lb-peca-mec__inicial">{Array.from(peca.nome.trim())[0] ?? '?'}</span>}
      </button>
    )
  }

  return (
    <div className="lb-escolha-da-peca">
      <span className="lb-escolha-da-peca__rotulo" id={idDoRotulo}>
        Qual peça (o item que o jogador precisa ter)
      </span>
      <div ref={grade} className="lb-escolha-da-peca__grade" role="group" aria-labelledby={idDoRotulo} onKeyDown={andar}>
        <span className="lb-escolha-da-peca__grupo">Prontas do mecanismo</span>
        {prontas.map(cartao)}
        {doAcervo.length > 0 && <span className="lb-escolha-da-peca__grupo">No seu Acervo</span>}
        {doAcervo.map(cartao)}
      </div>
      <EscolhidaAgora fechadura={fechadura} escolhida={escolhida} pelaLista={pelaLista} pondo={pondo !== null} podeGravar={podeGravar} src={srcDaPeca(escolhida, resolver)} />
      {erro !== null && <Nota>Não deu para pôr a peça no Acervo: {erro}</Nota>}
    </div>
  )
}

interface EscolhidaAgoraProps {
  fechadura: Fechadura
  escolhida: PecaDoEditor | null
  pelaLista: boolean
  pondo: boolean
  podeGravar: boolean
  src: string | null
}

/** A peça da porta, por extenso: o desenho, o nome, a descrição e onde ela mora (ou por que ainda não mora). */
function EscolhidaAgora({ fechadura, escolhida, pelaLista, pondo, podeGravar, src }: EscolhidaAgoraProps) {
  if (!pelaLista) {
    // A porta de antes da lista: a peça é só um nome e continua valendo por ele.
    return (
      <Nota>
        Esta porta pede “{fechadura.peca}” pelo nome: vale qualquer item com esse nome na mochila. Escolha a peça na lista para ela ter desenho no encaixe.
      </Nota>
    )
  }
  const nome = escolhida?.nome ?? fechadura.peca ?? ''
  const onde = pondo
    ? 'Pondo no Acervo…'
    : escolhida === null
      ? 'O item desta peça foi apagado do Acervo: escolha outra.'
      : escolhida.noAcervo
        ? 'Está no Acervo: dê ao jogador como qualquer item.'
        : podeGravar
          ? 'Ainda fora do Acervo.'
          : 'O Acervo não abriu aqui: a peça entra nele quando abrir no app.'
  return (
    <div className="lb-escolha-da-peca__escolhida" aria-live="polite">
      <span className="lb-escolha-da-peca__desenho">{src !== null && <img src={src} alt="" draggable={false} />}</span>
      <span className="lb-escolha-da-peca__texto">
        <strong>{nome}</strong>
        {escolhida !== null && escolhida.descricao !== '' && <span>{escolhida.descricao}</span>}
        <span className="lb-escolha-da-peca__onde">{onde}</span>
      </span>
    </div>
  )
}
