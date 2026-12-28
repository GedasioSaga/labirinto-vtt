import { useEffect, useId, useMemo, useState, type ReactNode } from 'react'
import { IconeDoLivro } from '../../components/livro/icones'
import { comEstaPrimeiro, type EscritoLido, type ImagemLida, type LeituraDoQuadro } from '../../lib/preparo/leituraDoQuadro'
import { estaNaLixeira } from '../../lib/preparo/lixeira'
import { mapaDaMoldura, mapaDaMolduraNaCena, type MapaDaMoldura } from '../../lib/preparo/mapaDaMoldura'
import type { OndeNoMapa } from '../../lib/preparo/sessaoDoMapa'
import { dadosDaSessao } from '../../lib/preparo/sessoes'
import type { Verbete } from '../../lib/preparo/tipos'
import { useToastStore } from '../../stores/toastStore'
import { usePreludio } from '../estado/preludio'
import { abrirOPreludio, type FocoNoPreludio } from '../janela/portaDaJanela'
import { useEstadoDoLink } from '../mesa/catalogo'
import type { AbrirNaMesa } from '../mesa/ponte'
import { verbeteDoCartao } from '../quadro/cartaoSemTldraw'
import { contaDe, quadroDaSessao, quadroDaSessaoNaLixeira, useQuadros } from '../quadro/estadoDosQuadros'
import { QuandoChega } from '../revelar/Revelar'
import { MostrarImagens } from '../sessoes/MostrarImagens'
import { RevelarOsCartoes } from '../sessoes/RevelarHoje'
import './moldurasDaSessao.css'

/**
 * AS MOLDURAS DO QUADRO DA SESSÃO, na aba Roteiro (28/12/2026): quem prepara a
 * sessão no quadro tem ali o roteiro dela. Uma linha por moldura, na ordem de
 * leitura, com os cartões, o resumo e o Mostrar de cada um; as notas e os textos, que
 * são só do mestre e não têm botão; e as imagens, com a miniatura e o mostrar delas. A
 * do mapa aberto vem primeiro. Só lê: o quadro muda no Prelúdio, e a aba relê ao
 * aparecer; com ela à vista, o que se grava lá (também na janela dele) chega pela
 * lista. Só na tela do mestre.
 */

const POR_VEZ = 20
/** A linha do que não está em moldura nenhuma (o id de forma do tldraw começa com `shape:`). */
const FORA = 'fora'

interface Linha {
  readonly id: string
  readonly nome: string
  /** Aonde o "Ver no quadro" leva: a moldura; no que está fora delas, a primeira coisa da linha. `null` = o quadro inteiro. */
  readonly alvo: string | null
  /** O nome da moldura em que esta está; `null` = direto no quadro. */
  readonly dentroDe: string | null
  /** Há outra moldura dentro desta: sem mais nada, ela não está vazia. */
  readonly comMolduras: boolean
  readonly cartoes: readonly Verbete[]
  /** As notas e os textos. A seta liga duas coisas, e não entra. */
  readonly escritos: readonly EscritoLido[]
  readonly imagens: readonly ImagemLida[]
  /** O mapa desta moldura: o que nasceu dela, ou o que o mestre ligou a ela. */
  readonly mapa: MapaDaMoldura | undefined
  readonly esteMapa: boolean
  /** Esta é a do mapa aberto, ou está dentro dela. */
  readonly daqui: boolean
}

function avisar(texto: string): void {
  useToastStore.getState().push('error', texto)
}

const nomeDaMoldura = (nome: string) => nome || 'Moldura sem nome'

/** "1 cartão, 2 notas, 5 imagens". */
function contaDaLinha({ cartoes, escritos, imagens, comMolduras }: Linha): string {
  const notas = escritos.filter(({ tipo }) => tipo === 'nota').length
  const partes = [...contaDe(cartoes.length, 'cartão', 'cartões'), ...contaDe(notas, 'nota', 'notas'), ...contaDe(escritos.length - notas, 'texto', 'textos'), ...contaDe(imagens.length, 'imagem', 'imagens')]
  return partes.length > 0 ? partes.join(', ') : comMolduras ? 'só molduras' : 'vazia'
}

/** Quem o mestre pode mostrar: fora a Lixeira, o verbete que não existe mais e a sessão; o mesmo cartão duas vezes na moldura é um só. */
function verbetesDosCartoes(leitura: LeituraDoQuadro, verbetes: ReadonlyMap<string, Verbete>): ReadonlyMap<string | null, readonly Verbete[]> {
  const porMoldura = new Map<string | null, Verbete[]>()
  for (const { molduraId, verbeteId } of leitura.cartoes) {
    const verbete = verbeteDoCartao(verbetes, verbeteId)
    if (verbete === undefined || estaNaLixeira(verbete) || verbete.tipo === 'sessao') continue
    const daMoldura = porMoldura.get(molduraId) ?? []
    if (!daMoldura.includes(verbete)) daMoldura.push(verbete)
    porMoldura.set(molduraId, daMoldura)
  }
  return porMoldura
}

function linhasDoQuadro(quadroId: string, leitura: LeituraDoQuadro, verbetes: ReadonlyMap<string, Verbete>, mapas: readonly MapaDaMoldura[], onde: OndeNoMapa | null): readonly Linha[] {
  const cartoes = verbetesDosCartoes(leitura, verbetes)
  const nomes = new Map(leitura.molduras.map(({ formaId, nome }) => [formaId, nomeDaMoldura(nome)]))
  const doQuadro = mapas.filter((um) => um.quadroId === quadroId)
  const deste = onde === null ? undefined : mapaDaMolduraNaCena(doQuadro, onde)
  const { molduras, daqui } = comEstaPrimeiro(leitura.molduras, deste?.molduraId ?? null)
  const oQueHaEm = (molduraId: string | null) => ({
    cartoes: cartoes.get(molduraId) ?? [],
    escritos: leitura.escritos.filter((um) => um.molduraId === molduraId && um.tipo !== 'seta'),
    imagens: leitura.imagens.filter((uma) => uma.molduraId === molduraId),
  })
  const linhas = molduras.map(
    ({ formaId, nome, dentroDe }): Linha => ({
      id: formaId,
      nome: nomeDaMoldura(nome),
      alvo: formaId,
      dentroDe: dentroDe === null ? null : (nomes.get(dentroDe) ?? null),
      comMolduras: leitura.molduras.some((outra) => outra.dentroDe === formaId),
      ...oQueHaEm(formaId),
      mapa: mapaDaMoldura(mapas, quadroId, formaId),
      esteMapa: formaId === deste?.molduraId,
      daqui: daqui.has(formaId),
    }),
  )
  const soltos = oQueHaEm(null)
  if (soltos.cartoes.length + soltos.escritos.length + soltos.imagens.length === 0) return linhas
  const primeiroCartao = soltos.cartoes.length === 0 ? undefined : leitura.cartoes.find(({ molduraId, verbeteId }) => molduraId === null && verbeteDoCartao(verbetes, verbeteId) === soltos.cartoes[0])
  const alvo = (primeiroCartao ?? soltos.escritos[0] ?? soltos.imagens[0])?.formaId ?? null
  return [...linhas, { id: FORA, nome: 'Fora das molduras', alvo, dentroDe: null, comMolduras: false, ...soltos, mapa: undefined, esteMapa: false, daqui: false }]
}

/** O mapa da moldura, na cena dela; apagado, a linha diz, e o botão não leva a lugar nenhum. */
function IrAoMapa({ mapa: { chave, sceneId = '' }, nome, aoAbrirNaMesa }: { mapa: MapaDaMoldura; nome: string; aoAbrirNaMesa: AbrirNaMesa }) {
  const link = useEstadoDoLink({ tipo: 'cena', chave, sceneId })
  return (
    <>
      <button type="button" className="gr-bt gr-bt--latao gr-bt--p" aria-label={`Ir ao mapa: ${nome}`} disabled={link.t !== 'ok'} onClick={() => void aoAbrirNaMesa({ chave, sceneId })}>
        Ir ao mapa
      </button>
      {link.t === 'quebrado' && <span className="pr-no-quadro__motivo">{link.aviso}</span>}
    </>
  )
}

/** Uma moldura cheia não trava a página: vinte de cada vez. */
function PorPartes<T>({ itens, children }: { itens: readonly T[]; children: (agora: readonly T[]) => ReactNode }) {
  const [quantos, setQuantos] = useState(POR_VEZ)
  const faltam = itens.length - quantos
  return (
    <>
      {children(itens.slice(0, quantos))}
      {faltam > 0 && (
        <button type="button" className="gr-bt gr-bt--p gr-bt--fantasma" onClick={() => setQuantos(quantos + POR_VEZ)}>
          Mostrar mais {Math.min(faltam, POR_VEZ)}
        </button>
      )}
    </>
  )
}

interface ConteudoDaLinhaProps {
  linha: Linha
  quadroId: string
  sessao: Verbete
  campanhaId: string | null
  aoAbrirNaMesa: AbrirNaMesa
}

function ConteudoDaLinha({ linha, quadroId, sessao, campanhaId, aoAbrirNaMesa }: ConteudoDaLinhaProps) {
  const { nome, cartoes, escritos, imagens, comMolduras, mapa, esteMapa } = linha
  const abrir = (foco: FocoNoPreludio) => abrirOPreludio(foco, { abrirNaMesa: aoAbrirNaMesa, avisar })
  return (
    <>
      <div className="pr-no-quadro__acoes">
        <button type="button" className="gr-bt gr-bt--p gr-bt--fantasma" aria-label={`Ver no quadro: ${nome}`} onClick={() => abrir({ quadroId, formaId: linha.alvo })}>
          Ver no quadro
        </button>
        {mapa !== undefined && !esteMapa && <IrAoMapa mapa={mapa} nome={nome} aoAbrirNaMesa={aoAbrirNaMesa} />}
      </div>
      {cartoes.length + escritos.length + imagens.length === 0 && <p className="pr-quieto">{comMolduras ? 'Só outras molduras, logo abaixo.' : 'Vazia: nenhum cartão, nota nem imagem.'}</p>}
      {cartoes.length > 0 && (
        <PorPartes itens={cartoes}>
          {(agora) => <RevelarOsCartoes sessao={sessao} verbetes={agora} campanhaId={campanhaId} rotulo={`Cartões de ${nome}`} aoAbrir={(verbete) => abrir({ verbeteId: verbete.id, aba: null })} />}
        </PorPartes>
      )}
      {escritos.length > 0 && (
        <>
          <h5 className="pr-no-quadro__grupo">Notas e textos</h5>
          <PorPartes itens={escritos}>
            {(agora) => (
              <ul className="pr-no-quadro__escritos" aria-label={`Notas e textos de ${nome}`}>
                {agora.map(({ formaId, texto }) => (
                  <li key={formaId}>{texto}</li>
                ))}
              </ul>
            )}
          </PorPartes>
        </>
      )}
      {imagens.length > 0 && (
        <>
          <h5 className="pr-no-quadro__grupo">Imagens</h5>
          <PorPartes itens={imagens}>{(agora) => <MostrarImagens imagens={agora} campanhaId={campanhaId} rotulo={`Imagens de ${nome}`} />}</PorPartes>
        </>
      )}
    </>
  )
}

interface MoldurasDaSessaoProps {
  sessao: Verbete
  /** A mesma do "Revelar hoje" da página. */
  campanhaId: string | null
  /** O mapa aberto e a cena que está na tela: a moldura dela vem primeiro. */
  onde: OndeNoMapa | null
  /** Há texto escrito em cima: ele vem primeiro, e aqui tudo começa fechado. */
  comTexto: boolean
  aVista: boolean
  aoAbrirNaMesa: AbrirNaMesa
}

export function MoldurasDaSessao({ sessao, campanhaId, onde, comTexto, aVista, aoAbrirNaMesa }: MoldurasDaSessaoProps) {
  const ids = useId()
  const lista = useQuadros((estado) => estado.lista)
  const verbetes = usePreludio((estado) => estado.verbetes)
  const mapas = usePreludio((estado) => estado.mapasDasMolduras)
  // O que o mestre abriu ou fechou vence o padrão da linha.
  const [escolhidas, setEscolhidas] = useState<ReadonlyMap<string, boolean>>(new Map())
  const quadro = quadroDaSessao(lista, sessao.id)
  const quadroId = quadro?.id
  const leitura = quadro?.leitura ?? null
  const linhas = useMemo(() => (quadroId === undefined || leitura === null ? [] : linhasDoQuadro(quadroId, leitura, verbetes, mapas, onde)), [quadroId, leitura, verbetes, mapas, onde])

  // A lista de quadros só se lê com o Prelúdio aberto: aqui, quem a pede é a aba.
  useEffect(() => {
    if (aVista) void useQuadros.getState().relerDaSessao(sessao.id)
  }, [aVista, sessao.id])

  const lendo = lista.t === 'nao-lida' || lista.t === 'lendo'
  // Quem escreveu o roteiro e não usa o quadro não precisa saber dele aqui.
  if (comTexto && (lendo || (lista.t === 'pronta' && quadro === undefined))) return null

  const estado = () => {
    if (lendo) {
      return (
        <p className="pr-quieto" role="status">
          Lendo o quadro…
        </p>
      )
    }
    if (lista.t === 'falhou') {
      return (
        <>
          <p className="pr-aviso" role="alert">
            {lista.aviso}
          </p>
          <button type="button" className="gr-bt gr-bt--p" onClick={() => void useQuadros.getState().recarregar()}>
            Tentar de novo
          </button>
        </>
      )
    }
    if (quadro === undefined) {
      return (
        <p className="pr-quieto">
          {quadroDaSessaoNaLixeira(lista, sessao.id) !== undefined
            ? 'Nada escrito nesta sessão, e o quadro dela está na Lixeira. Para trazer de volta, abra o Prelúdio na aba Quadro da sessão.'
            : 'Nada escrito nesta sessão, e ela ainda não tem quadro. Clique em Abrir o Prelúdio, aqui em cima, e depois em Criar o quadro da sessão.'}
        </p>
      )
    }
    if (quadro.leitura === null) {
      return (
        <p className="pr-aviso" role="alert">
          O quadro desta sessão não abriu. {quadro.aviso}
        </p>
      )
    }
    if (linhas.length === 0) return <p className="pr-quieto">O quadro desta sessão ainda não tem moldura, cartão, nota nem imagem.</p>
    return (
      <>
        {/* Com a lista de hoje, o "Revelar hoje" aqui em cima já diz. */}
        {campanhaId !== null && dadosDaSessao(sessao).revelarHoje.length === 0 && linhas.some(({ cartoes }) => cartoes.length > 0) && <QuandoChega campanhaId={campanhaId} className="pr-quieto" />}
        <ol className="pr-no-quadro__lista">
          {linhas.map((linha, indice) => {
            const aberta = escolhidas.get(linha.id) ?? (!comTexto && (linha.daqui || linhas.length === 1))
            const corpo = `${ids}-${indice}`
            return (
              <li key={linha.id} className="pr-no-quadro__linha">
                <h4 className="pr-no-quadro__cabeca">
                  <button type="button" className="pr-no-quadro__abrir" aria-expanded={aberta} aria-controls={aberta ? corpo : undefined} onClick={() => setEscolhidas(new Map(escolhidas).set(linha.id, !aberta))}>
                    <IconeDoLivro nome="baixo" />
                    <span className="pr-no-quadro__nome">
                      {linha.esteMapa ? <strong>Este mapa</strong> : linha.nome}
                      {linha.esteMapa && <small>{linha.nome}</small>}
                      {linha.dentroDe !== null && <small>dentro de {linha.dentroDe}</small>}
                      <small>{contaDaLinha(linha)}</small>
                    </span>
                  </button>
                </h4>
                {aberta && (
                  <div id={corpo} className="pr-no-quadro__corpo">
                    <ConteudoDaLinha linha={linha} quadroId={quadro.id} sessao={sessao} campanhaId={campanhaId} aoAbrirNaMesa={aoAbrirNaMesa} />
                  </div>
                )}
              </li>
            )
          })}
        </ol>
      </>
    )
  }

  return (
    <section className="pr-roteiro__bloco pr-no-quadro" aria-labelledby={`${ids}-titulo`}>
      <h3 id={`${ids}-titulo`} className="pr-trilho__titulo">
        No quadro
      </h3>
      {estado()}
    </section>
  )
}
