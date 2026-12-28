import { useId, useRef, useState, type CSSProperties } from 'react'
import { MESA_FECHADA, oQueVaiDaImagem, porQueNaoVai, type ImagemDoQuadro } from '../../lib/preparo/imagemDoQuadro'
import { useImagemAosJogadores, type JogadorNaMesa, type ParaQuemVaiAImagem } from '../../stores/imagemAosJogadoresStore'
import { mostrarImagemAosJogadores, useMesaNaJanela } from '../janela/mesaNaJanela'
import { urlDaMidia, useRaizDaMidia } from '../midia'
import { useMesaDaRevelacao } from '../revelar/Revelar'
import { OpcaoDeMostrar } from './MostrarOVerbete'
import './mostrarImagens.css'

/**
 * "MOSTRAR ESTA IMAGEM" (28/12/2026): as imagens soltas do quadro, com a miniatura, para quem vai e o botão. Um componente só
 * para o "Revelar hoje" (a escolhida no quadro) e para a aba Roteiro (as de cada moldura). Vai só a imagem do botão, cortada
 * como no quadro. Quem vê aqui são os jogadores que estão na mesa, e não as contas da campanha: a imagem não é um verbete, e
 * não fica revelada.
 */

/** A miniatura cabe num quadrado deste lado. */
const LADO_PX = 84
const OUTRA_CAMPANHA = 'A mesa aberta é de outra campanha: esta imagem não vai para ela.'
const SEM_A_MESA = 'A janela do mapa não responde. Volte a ela e tente de novo.'
const MANDANDO = 'Mandando…'
const LISTA = new Intl.ListFormat('pt-BR', { type: 'conjunction' })

export interface ImagemNaLista extends ImagemDoQuadro {
  readonly formaId: string
}

interface Escolhido {
  readonly id: string
  readonly nome: string
}

const NINGUEM: readonly JogadorNaMesa[] = []

type Andamento = { readonly t: 'mandando' } | { readonly t: 'foi'; readonly texto: string } | { readonly t: 'falhou'; readonly motivo: string }

/** Quem está na mesa, pelo fio quando o Prelúdio tem janela própria, e o que impede de mostrar; `null` = nada. */
function useMesaParaMostrar(campanhaId: string | null): { jogadores: readonly JogadorNaMesa[]; motivo: string | null } {
  const mesa = useMesaDaRevelacao(campanhaId)
  const semResposta = useMesaNaJanela((estado) => estado.ligada && !estado.viva)
  const pelaJanela = useMesaNaJanela((estado) => (estado.ligada ? (estado.estado?.sala?.jogadores ?? NINGUEM) : null))
  const daqui = useImagemAosJogadores((estado) => estado.jogadores)
  // Sessão sem campanha, ou mapa fora da pasta de uma: não há com o que comparar, e quem decide é o mestre.
  const motivo = semResposta ? SEM_A_MESA : mesa === 'fechada' ? MESA_FECHADA : mesa === 'outra' && campanhaId !== null ? OUTRA_CAMPANHA : null
  return { jogadores: pelaJanela ?? daqui, motivo }
}

/** O que aconteceu, com quem estava na mesa na hora do clique. */
function oQueAconteceu(para: Escolhido | null, jogadores: readonly JogadorNaMesa[]): string {
  const agora = jogadores.filter((um) => um.agora && (para === null || um.id === para.id)).map(({ nome }) => nome)
  if (agora.length > 0) return `Mostrada a ${LISTA.format(agora)}.`
  return para === null ? 'Guardada no chat: ninguém está na mesa agora.' : `Guardada no chat: ${para.nome} vê quando voltar.`
}

interface MostrarImagensProps {
  readonly imagens: readonly ImagemNaLista[]
  /** A da sessão: a imagem não vai à mesa de outra campanha. */
  readonly campanhaId: string | null
  /** O nome da lista para o leitor de tela. */
  readonly rotulo: string
}

/** Monte com `key` onde a escolha troca: "para quem" volta a "para todos", e o "só para Ana" de antes não passa para outra imagem. */
export function MostrarImagens({ imagens, campanhaId, rotulo }: MostrarImagensProps) {
  const raiz = useRaizDaMidia()
  const aviso = useId()
  const { jogadores, motivo: daMesa } = useMesaParaMostrar(campanhaId)
  const [para, setPara] = useState<Escolhido | null>(null)
  const [andamentos, setAndamentos] = useState<ReadonlyMap<string, Andamento>>(new Map())
  const [sumidas, setSumidas] = useState<ReadonlySet<string>>(new Set())
  const mandando = useRef(false)

  // Quem saiu não vira "para todos" em silêncio: a escolha fica, e o botão para.
  const saiu = para !== null && !jogadores.some(({ id }) => id === para.id)
  const motivo = daMesa ?? (saiu ? `${para.nome} não está mais na mesa. Escolha para quem mostrar.` : null)
  const fora = para !== null && jogadores.some(({ id, agora }) => id === para.id && !agora)
  const ocupado = [...andamentos.values()].some(({ t }) => t === 'mandando')

  const mostrar = async ({ formaId, midia, recorte }: ImagemNaLista) => {
    if (mandando.current || midia === null) return
    mandando.current = true
    const passar = (andamento: Andamento) => setAndamentos((antes) => new Map(antes).set(formaId, andamento))
    passar({ t: 'mandando' })
    const destino: ParaQuemVaiAImagem = para === null ? 'todos' : { so: para.id }
    const falha = await mostrarImagemAosJogadores({ midia, ...(recorte === undefined ? {} : { recorte }), para: destino }).catch(() => 'A imagem não saiu. Tente de novo.')
    mandando.current = false
    passar(falha === null ? { t: 'foi', texto: oQueAconteceu(para, jogadores) } : { t: 'falhou', motivo: falha })
  }

  return (
    <div className="pr-imagens">
      <label className="pr-imagens__para">
        <span>Mostrar</span>
        <select
          className="pr-hoje__escolha"
          aria-label="Mostrar para"
          value={para?.id ?? ''}
          onChange={(evento) => {
            const escolhido = jogadores.find(({ id }) => id === evento.target.value)
            setPara(escolhido === undefined ? null : { id: escolhido.id, nome: escolhido.nome })
          }}
        >
          <option value="">para todos</option>
          {jogadores.map(({ id, nome, agora }) => (
            <option key={id} value={id}>
              só para {nome}
              {agora ? '' : ' (fora da mesa)'}
            </option>
          ))}
          {saiu && <option value={para.id}>só para {para.nome} (saiu da mesa)</option>}
        </select>
      </label>
      <p id={aviso} className="pr-quieto">
        {motivo ??
          `${fora ? `${para.nome} está fora da mesa: vê no chat quando voltar.` : 'Abre grande na tela deles e fica no chat.'} O que está por cima da imagem no quadro não vai junto.`}
      </p>
      <ul className="pr-imagens__lista" aria-label={rotulo} aria-describedby={aviso}>
        {imagens.map((imagem, indice) => {
          const { formaId } = imagem
          const andamento = andamentos.get(formaId)
          const dela = sumidas.has(formaId) ? 'Esta imagem não está mais na pasta do Prelúdio.' : porQueNaoVai(imagem)
          const endereco = raiz === null || dela !== null ? null : urlDaMidia(raiz, imagem.midia)
          return (
            <li key={formaId} className="pr-imagens__uma" aria-label={imagens.length === 1 ? undefined : `Imagem ${indice + 1} de ${imagens.length}`}>
              <Miniatura imagem={imagem} endereco={endereco} aoSumir={() => setSumidas((antes) => new Set(antes).add(formaId))} />
              <div className="pr-imagens__ao-lado">
                <OpcaoDeMostrar
                  rotulo={andamento?.t === 'foi' ? 'Mostrar de novo' : 'Mostrar esta imagem'}
                  vai={dela ?? `${para === null ? 'Vai' : `Vai só a ${para.nome}`}: ${oQueVaiDaImagem(imagem)}`}
                  destaque
                  // A que está indo não desliga: o botão desligado soltaria o foco de quem usa o teclado, e o segundo clique já não manda.
                  parado={motivo ?? dela ?? (ocupado && andamento?.t !== 'mandando' ? MANDANDO : null)}
                  aoMostrar={() => void mostrar(imagem)}
                />
                <p className="pr-imagens__andamento" role="status" data-falhou={andamento?.t === 'falhou' || undefined}>
                  {andamento === undefined ? '' : andamento.t === 'mandando' ? MANDANDO : andamento.t === 'foi' ? andamento.texto : andamento.motivo}
                </p>
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/** Como a imagem aparece no quadro, já com o corte: é o que o mestre confere antes de mandar. */
function Miniatura({ imagem: { proporcao, recorte }, endereco, aoSumir }: { imagem: ImagemNaLista; endereco: string | null; aoSumir: () => void }) {
  const moldura: CSSProperties = { width: Math.round(LADO_PX * Math.min(1, proporcao)), aspectRatio: String(proporcao) }
  const dentro: CSSProperties | undefined =
    recorte === undefined
      ? undefined
      : { width: `${100 / recorte.largura}%`, height: `${100 / recorte.altura}%`, left: `${(-100 * recorte.x) / recorte.largura}%`, top: `${(-100 * recorte.y) / recorte.altura}%` }
  return (
    <span className="pr-imagens__lugar">
      <span className="pr-imagens__mini" style={moldura} data-redonda={recorte?.redondo} data-vazia={endereco === null || undefined}>
        {endereco !== null && <img src={endereco} alt="" loading="lazy" decoding="async" draggable={false} style={dentro} onError={aoSumir} />}
      </span>
    </span>
  )
}
