import { useEffect, useMemo, useRef, useState } from 'react'
import { Dialogo } from '../../components/grimorio/Dialogo'
import { ATRIBUTO_COLA_IMAGEM, imagemDaTransferencia } from '../../components/PinImageDrop'
import { prepararRetrato } from '../../lib/preparo/imagemDoRetrato'
import { gravarMidiaDoQuadro } from '../../lib/preparo/quadros'
import { comRetrato, retratoAVista, semATroca } from '../../lib/preparo/retratoDaForma'
import type { Forma, Verbete } from '../../lib/preparo/tipos'
import { usePreludio } from '../estado/preludio'
import { haBonecoNoMapa, porRetratoNoBoneco, vigiarIdasAoMapa } from '../janela/mesaNaJanela'
import { urlDaMidia, useRaizDaMidia } from '../midia'
import { Retrato } from './Imagens'
import './retratoDaPagina.css'

/**
 * O RETRATO NA PÁGINA DO VERBETE (28/12/2026): clicar nele, ou nas iniciais,
 * abre a escolha da imagem: um arquivo do computador, uma imagem colada ou uma
 * que já está na galeria. Vale só para a forma que está à vista.
 *
 * O retrato que algum jogador já vê muda na tela dele na hora. Por isso, nesse
 * caso, escolher só mostra como fica, e trocar pede mais um clique. A imagem
 * só vai para o disco ao aplicar: desistir não deixa nada para trás.
 */

const NAO_VEIO_IMAGEM = 'Não veio imagem. Copie uma imagem (ou o arquivo dela) e tente de novo.'
const NAO_GRAVOU = 'Não deu para gravar a imagem. Veja se há espaço no disco e tente de novo. O retrato ficou como estava.'
const NAO_MUDOU = 'O Prelúdio não está aceitando mudanças agora. O retrato ficou como estava: tente de novo em instantes.'
const JA_VEEM = 'Há jogadores que já veem este retrato. A imagem nova aparece no cartão deles, e no de mais ninguém.'
const JA_MOSTRADA = 'Esta forma já foi mostrada a jogadores, sem retrato. A imagem que você puser aparece no cartão deles, e no de mais ninguém.'
/** O item e o "!" do lugar copiaram a imagem ao ir para o mapa. O boneco também, e tem o próprio botão (`UsarNoBoneco`). */
const NO_MAPA_NAO_MUDA: Partial<Record<Verbete['tipo'], string>> = {
  item: ' O item que já está no mapa ou na mochila não recebe a imagem nova.',
  lugar: ' O "!" que já está no mapa não recebe a imagem nova.',
}

/** A imagem escolhida e ainda não aplicada: uma da galeria, ou os bytes prontos de um arquivo. */
type Escolhida = { readonly t: 'galeria'; readonly midia: string } | { readonly t: 'arquivo'; readonly bytes: Uint8Array; readonly extensao: string }

/** O que mudou, para a página avisar e oferecer o Desfazer. `null` = sem retrato. */
export interface TrocaDoRetrato {
  readonly antes: string | null
  readonly midia: string | null
  /** A forma volta ao que era, também para a cópia da imagem que já está no mapa. */
  readonly desfazer: () => void
}

interface RetratoDaPaginaProps {
  verbete: Verbete
  forma: Forma
  editavel: boolean
  /** Chamado com a troca já feita. */
  aoTrocar: (troca: TrocaDoRetrato) => void
}

const formaDaLoja = (verbeteId: string, formaId: string): Forma | undefined => usePreludio.getState().verbetes.get(verbeteId)?.formas.find((uma) => uma.id === formaId)

/** Muda só esta forma. A loja pode não aceitar (só leitura, ou travada por uma importação): quem precisa saber lê a forma de novo. */
function mudarForma(verbeteId: string, formaId: string, fazer: (atual: Forma) => Forma): void {
  usePreludio.getState().mudarVerbete(verbeteId, (atual) => ({ ...atual, formas: atual.formas.map((uma) => (uma.id === formaId ? fazer(uma) : uma)) }))
}

function IconeCamera() {
  return (
    <svg className="pr-retrato-bt__camera" viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 5.2h2.7L5.8 3.4h4.4l1.1 1.8H14v7.4H2z" />
      <circle cx="8" cy="8.7" r="2.2" />
    </svg>
  )
}

export function RetratoDaPagina({ verbete, forma, editavel, aoTrocar }: RetratoDaPaginaProps) {
  const [aberto, setAberto] = useState(false)
  const retrato = <Retrato nome={verbete.titulo} midia={forma.retrato} tamanho="g" />
  if (!editavel) return retrato
  const nome = verbete.titulo || 'Sem nome'
  const convite = forma.retrato === undefined ? 'Pôr um retrato' : 'Trocar o retrato'
  return (
    <>
      <button type="button" className="pr-retrato-bt" aria-haspopup="dialog" aria-label={convite} title={convite} onClick={() => setAberto(true)}>
        {retrato}
        <span className="pr-retrato-bt__selo" aria-hidden="true">
          <IconeCamera />
        </span>
      </button>
      <Dialogo aberto={aberto} titulo={`Retrato de ${nome}`} onFechar={() => setAberto(false)} pequeno descricao={verbete.formas.length > 1 ? `Vale só para a forma ${forma.nome || 'sem nome'}.` : undefined}>
        <EscolhaDoRetrato verbete={verbete} forma={forma} aoTrocar={aoTrocar} aoTerminar={() => setAberto(false)} />
      </Dialogo>
    </>
  )
}

interface EscolhaDoRetratoProps extends Omit<RetratoDaPaginaProps, 'editavel'> {
  aoTerminar: () => void
}

function EscolhaDoRetrato({ verbete, forma, aoTrocar, aoTerminar }: EscolhaDoRetratoProps) {
  const revelados = usePreludio((estado) => estado.revelados)
  const aVista = useMemo(() => retratoAVista(verbete, forma.id, revelados), [verbete, forma.id, revelados])
  const [escolhida, setEscolhida] = useState<Escolhida | null>(null)
  const [motivo, setMotivo] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const campo = useRef<HTMLInputElement>(null)
  const principal = useRef<HTMLButtonElement>(null)
  // Ocupada, a escolha não some do Tab (`disabled` soltaria o foco, e o Esc deixaria de fechar): os botões só não respondem.
  const parada = ocupado ? true : undefined
  // Fechar no meio é desistir: o que ainda estava sendo lido ou gravado não vira retrato.
  const vivo = useRef(true)
  useEffect(() => {
    vivo.current = true
    return () => {
      vivo.current = false
    }
  }, [])

  // Da escolha para a prévia, e de volta, o botão que tinha o foco sai da tela. Ao abrir, quem põe o foco é o diálogo.
  const abriu = useRef(false)
  useEffect(() => {
    if (abriu.current) principal.current?.focus({ preventScroll: true })
    abriu.current = true
  }, [escolhida])

  const por = (midia: string | null) => {
    const antes = formaDaLoja(verbete.id, forma.id)
    mudarForma(verbete.id, forma.id, (atual) => comRetrato(atual, midia))
    const agora = formaDaLoja(verbete.id, forma.id)
    if (antes === undefined || agora === undefined || (agora.retrato ?? null) !== midia) return setMotivo(NAO_MUDOU)
    const foiAoMapa = vigiarIdasAoMapa()
    const desfazer = () => {
      mudarForma(verbete.id, forma.id, (atual) => semATroca(atual, antes, foiAoMapa()))
      // Na hora, e não no relógio da gravação: até lá, a janela do mapa ainda leria do disco a imagem que saiu.
      void usePreludio.getState().salvarPendentes()
    }
    aoTrocar({ antes: antes.retrato ?? null, midia, desfazer })
    aoTerminar()
  }

  const aplicar = async (qual: Escolhida) => {
    if (ocupado) return
    setOcupado(true)
    const midia = qual.t === 'galeria' ? qual.midia : await gravarMidiaDoQuadro(qual.bytes, qual.extensao).catch(() => null)
    if (!vivo.current) return
    setOcupado(false)
    if (midia === null) setMotivo(NAO_GRAVOU)
    else por(midia)
  }

  const escolher = (qual: Escolhida) => {
    if (ocupado) return
    setMotivo(null)
    if (aVista) setEscolhida(qual)
    else void aplicar(qual)
  }

  const receber = async (arquivo: Blob | null) => {
    if (ocupado) return
    if (arquivo === null) return setMotivo(NAO_VEIO_IMAGEM)
    setMotivo(null)
    setOcupado(true)
    const pronta = await prepararRetrato(arquivo)
    if (!vivo.current) return
    setOcupado(false)
    if (pronta.ok) escolher({ t: 'arquivo', bytes: pronta.bytes, extensao: pronta.extensao })
    else setMotivo(pronta.motivo)
  }

  // Colar vale em qualquer ponto da janela, sem clicar num campo antes. Uma imagem por vez.
  const aoColar = useRef<(evento: ClipboardEvent) => void>(() => undefined)
  useEffect(() => {
    aoColar.current = (evento) => {
      evento.preventDefault()
      evento.stopPropagation()
      void receber(imagemDaTransferencia(evento.clipboardData))
    }
  })
  useEffect(() => {
    const ouvir = (evento: ClipboardEvent) => aoColar.current(evento)
    document.addEventListener('paste', ouvir, true)
    return () => document.removeEventListener('paste', ouvir, true)
  }, [])

  const aviso = aVista && (
    <p className="pr-troca__quem-ve" role="note">
      {forma.retrato === undefined ? JA_MOSTRADA : JA_VEEM}
      {NO_MAPA_NAO_MUDA[verbete.tipo]}
    </p>
  )
  const erro = motivo !== null && (
    <p className="pr-aviso" role="alert">
      {motivo}
    </p>
  )

  if (escolhida !== null) {
    return (
      <div className="pr-troca" {...{ [ATRIBUTO_COLA_IMAGEM]: '' }}>
        {aviso}
        <div className="pr-troca__previa">
          <Previa escolhida={escolhida} />
          <p className="pr-troca__ajuda">O retrato vai ficar assim.</p>
        </div>
        {erro}
        <div className="pr-troca__acoes">
          <button ref={principal} type="button" className="gr-bt gr-bt--latao" aria-disabled={parada} onClick={() => void aplicar(escolhida)}>
            Usar e mostrar a eles
          </button>
          <button type="button" className="gr-bt gr-bt--fantasma" aria-disabled={parada} onClick={() => !ocupado && setEscolhida(null)}>
            Escolher outra
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="pr-troca" {...{ [ATRIBUTO_COLA_IMAGEM]: '' }}>
      {aviso}
      {/* Antes do botão, e não depois: o Tab do diálogo conta todo campo, e o último da lista tem de ser um que se vê. */}
      <input
        ref={campo}
        type="file"
        accept="image/*"
        hidden
        aria-label="Arquivo do retrato"
        onChange={(evento) => {
          const arquivo = evento.target.files?.[0] ?? null
          // Limpo, o mesmo arquivo escolhido de novo (depois de um erro) volta a contar como escolha.
          evento.target.value = ''
          if (arquivo !== null) void receber(arquivo)
        }}
      />
      <div className="pr-troca__arquivo" data-gr-foco="">
        <button ref={principal} type="button" className="gr-bt gr-bt--latao" aria-disabled={parada} onClick={() => !ocupado && campo.current?.click()}>
          Escolher do computador…
        </button>
        <p className="pr-troca__ajuda" role="status">
          {ocupado ? 'Preparando a imagem…' : 'Ou cole aqui uma imagem copiada, com Ctrl+V.'}
        </p>
      </div>
      {erro}
      <DaGaleria verbete={verbete} atual={forma.retrato} parada={parada} aoEscolher={(midia) => escolher({ t: 'galeria', midia })} />
      {forma.retrato !== undefined && (
        <div className="pr-troca__acoes pr-troca__acoes--fim">
          <button type="button" className="gr-bt gr-bt--p gr-bt--fantasma" aria-disabled={parada} onClick={() => !ocupado && por(null)}>
            Tirar o retrato
          </button>
        </div>
      )}
    </div>
  )
}

/** A imagem escolhida, no mesmo medalhão da página. */
function Previa({ escolhida }: { escolhida: Escolhida }) {
  const raiz = useRaizDaMidia()
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    if (escolhida.t === 'galeria') {
      setUrl(raiz === null ? null : urlDaMidia(raiz, escolhida.midia))
      return
    }
    // Cópia num ArrayBuffer próprio: o Blob não aceita a vista sobre um buffer compartilhado.
    const endereco = URL.createObjectURL(new Blob([new Uint8Array(escolhida.bytes)]))
    setUrl(endereco)
    return () => URL.revokeObjectURL(endereco)
  }, [escolhida, raiz])
  return <span className="pr-retrato pr-retrato--g">{url !== null && <img src={url} alt="O retrato novo" />}</span>
}

interface DaGaleriaProps {
  verbete: Verbete
  atual: string | undefined
  parada: true | undefined
  aoEscolher: (midia: string) => void
}

/** As imagens que o verbete já tem, de todas as formas, sem repetir e sem a que já é o retrato. */
function DaGaleria({ verbete, atual, parada, aoEscolher }: DaGaleriaProps) {
  const raiz = useRaizDaMidia()
  const imagens = useMemo(() => {
    const legendas = new Map<string, string>()
    for (const { midia, legenda } of verbete.formas.flatMap((uma) => uma.imagens)) if (midia !== atual && !legendas.get(midia)) legendas.set(midia, legenda)
    return [...legendas]
  }, [verbete.formas, atual])
  if (imagens.length === 0) return null
  return (
    <section className="pr-troca__galeria" aria-labelledby="pr-troca-galeria">
      <h3 className="pr-troca__titulo" id="pr-troca-galeria">
        Da galeria
      </h3>
      <ul className="pr-troca__grade">
        {imagens.map(([midia, legenda], indice) => {
          const url = raiz === null ? null : urlDaMidia(raiz, midia)
          return (
            <li key={midia}>
              <button type="button" className="pr-troca__miniatura" aria-disabled={parada} disabled={url === null} aria-label={`Usar: ${legenda || `imagem ${indice + 1}`}`} title={legenda || undefined} onClick={() => aoEscolher(midia)}>
                {url === null ? <span className="pr-galeria__falta">Sem arquivo</span> : <img src={url} alt="" loading="lazy" decoding="async" />}
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

type AndamentoDoBoneco = { readonly t: 'nada' } | { readonly t: 'oferece'; readonly motivo: string | null } | { readonly t: 'trocando' } | { readonly t: 'trocou' }

/**
 * "USAR TAMBÉM NO BONECO", logo depois da troca: o boneco do mapa não muda sozinho. Só aparece se há boneco desta pessoa
 * na cena aberta.
 */
export function UsarNoBoneco({ verbeteId, formaId }: { verbeteId: string; formaId: string }) {
  const [andamento, setAndamento] = useState<AndamentoDoBoneco>({ t: 'nada' })
  const vivo = useRef(true)
  const texto = useRef<HTMLParagraphElement>(null)
  // O botão sai da tela quando a troca dá certo: o foco fica no aviso, e o Tab segue dali.
  const trocou = andamento.t === 'trocou'
  useEffect(() => {
    if (trocou) texto.current?.focus({ preventScroll: true })
  }, [trocou])
  useEffect(() => {
    vivo.current = true
    void haBonecoNoMapa({ verbeteId, formaId }).then((motivo) => {
      if (vivo.current && motivo === null) setAndamento({ t: 'oferece', motivo: null })
    })
    return () => {
      vivo.current = false
    }
  }, [verbeteId, formaId])
  if (andamento.t === 'nada') return null
  const usar = async () => {
    if (andamento.t !== 'oferece') return
    setAndamento({ t: 'trocando' })
    const motivo = await porRetratoNoBoneco({ verbeteId, formaId })
    if (vivo.current) setAndamento(motivo === null ? { t: 'trocou' } : { t: 'oferece', motivo })
  }
  return (
    <div className="pr-no-boneco">
      <p ref={texto} className="pr-no-boneco__texto" role="status" tabIndex={-1}>
        {trocou ? 'O boneco agora usa este retrato. Ctrl+Z no mapa desfaz.' : 'O boneco no mapa continua com a imagem de antes. Se você usar este retrato também nele, quem vê o boneco passa a ver a imagem nova.'}
        {andamento.t === 'oferece' && andamento.motivo !== null && <span className="pr-no-boneco__motivo">{andamento.motivo}</span>}
      </p>
      {!trocou && (
        <button type="button" className="gr-bt gr-bt--p gr-bt--latao" aria-disabled={andamento.t === 'trocando' || undefined} onClick={() => void usar()}>
          {andamento.t === 'trocando' ? 'Trocando…' : 'Usar também no boneco'}
        </button>
      )}
    </div>
  )
}
