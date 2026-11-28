import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode, type Ref } from 'react'
import { copiasForaDosMapas, ehCopiaNumerada, rotuloCurtoDaCopia, separarCopiasNumeradas } from '../../lib/fichasNoAcervo'
import { ehVariacao, variacoesDe } from '../../lib/livros/combate'
import type { Personagem } from '../../lib/personagem'
import { fichasNosMapasDaPasta } from '../../stores/fichasNosMapasDaPasta'
import { useMundoDoLivroStore } from '../../stores/mundoDoLivroStore'
import { ChevronDownIcon } from '../icons'
import { FaixaSoltarDoModelo, LinhaDoBestiario, type ArrastoDoBestiario } from './ArrastoDoBestiario'
import { apagarCopiasNoMundo, Retrato } from './comum'

/**
 * A LISTA "MODELOS E VARIAÇÕES" do bestiário, a mesma nas duas páginas de NPCs
 * de combate (a padrão e a do Dragon Ball; só a coluna da direita muda: força
 * ou rank). Pedido de 28/11/2026, com o print de "Cavaleiro com Clava · Modelo
 * · 14 variações" todas abertas: "você não ia remover as variações?". É o
 * molde do Acervo do livro do mestre (`LinhaDaFichaNoAcervo`, 27/11/2026):
 *
 *  - a família vem FECHADA embaixo do modelo ("› 14 variações") e abre no clique;
 *  - aberta, as variações COM NOME ("Cavaleiro com Maça") vêm listadas, e as
 *    CÓPIAS NUMERADAS ("Cavaleiro com Clava 2", as que o mapa faz ao pôr o NPC
 *    de novo, `ehCopiaNumerada`) ficam num subgrupo "cópias (N)" também
 *    fechado, cada uma como "#2" (o nome inteiro no `title`);
 *  - no subgrupo, "Apagar cópias que não estão em nenhum mapa": lê todas as
 *    cenas da pasta (`fichasNosMapasDaPasta`), pergunta com o número exato e o
 *    aviso traz Desfazer. Nunca apaga sozinho, nunca a variação com nome, nunca
 *    ficha com token num mapa ou escolhida na arena;
 *  - o nome quebra em até duas linhas antes das reticências.
 *
 * A ficha escolhida que mora numa família fechada (o chip do detalhe, o pouso
 * do arrasto, a variação recém-criada) abre a família dela. O arrasto para
 * outra família é o de sempre (`LinhaDoBestiario`): o modelo e a variação
 * fechados continuam alvos, pela linha do modelo.
 */

export const daBatalha = (personagem: Personagem): boolean => personagem.combate?.criadoNaBatalha === true

/** No topo: quem não é variação, e a variação cujo modelo não está entre os de combate (foi para o cenário). */
function topoDoBestiario(deCombate: readonly Personagem[]): Personagem[] {
  const ids = new Set(deCombate.map((personagem) => personagem.id))
  return deCombate.filter((personagem) => {
    const modeloId = personagem.combate?.modeloId
    return modeloId === undefined || modeloId === personagem.id || !ids.has(modeloId)
  })
}

/** As variações que a lista mostra embaixo da linha de cima (a variação no topo não tem família). */
function familiaDe(personagem: Personagem, deCombate: readonly Personagem[]): Personagem[] {
  return ehVariacao(personagem) ? [] : variacoesDe(personagem.id, deCombate)
}

/** O NPC do detalhe: o escolhido, se está na lista; senão o primeiro dela. */
export function escolhidoNoBestiario(deCombate: readonly Personagem[], escolhidoId: string | null): Personagem | undefined {
  const topo = topoDoBestiario(deCombate)
  const naLista = topo.flatMap((personagem) => [personagem, ...familiaDe(personagem, deCombate)])
  return naLista.find((personagem) => personagem.id === escolhidoId) ?? naLista[0]
}

/** "Modelo", "Variação", "NPC único": a linha de baixo do nome (a contagem mora no "› N variações"). */
function papelDoNpc(personagem: Personagem, deCombate: readonly Personagem[]): string {
  if (ehVariacao(personagem)) return 'Variação'
  return variacoesDe(personagem.id, deCombate).length === 0 ? 'NPC único' : 'Modelo'
}

/** Onde a ficha escolhida mora quando é variação: a família a abrir e se é no subgrupo das cópias. */
function lugarDoEscolhido(escolhido: Personagem | undefined, deCombate: readonly Personagem[]): { modeloId: string; copia: boolean } | null {
  const modeloId = escolhido?.combate?.modeloId
  const modelo = modeloId === undefined ? undefined : deCombate.find((candidato) => candidato.id === modeloId)
  if (escolhido === undefined || modelo === undefined || ehVariacao(modelo)) return null
  return { modeloId: modelo.id, copia: ehCopiaNumerada(escolhido, modelo) }
}

function comMais(conjunto: ReadonlySet<string>, id: string): ReadonlySet<string> {
  return conjunto.has(id) ? conjunto : new Set([...conjunto, id])
}

function alternado(conjunto: ReadonlySet<string>, id: string): ReadonlySet<string> {
  const novo = new Set(conjunto)
  if (!novo.delete(id)) novo.add(id)
  return novo
}

export interface ListaDoBestiarioProps {
  deCombate: readonly Personagem[]
  escolhido: Personagem | undefined
  arrasto: ArrastoDoBestiario
  /** A coluna da direita: a força (motor padrão) ou o rank (Dragon Ball). */
  coluna: (personagem: Personagem) => ReactNode
  /** As fichas escolhidas na arena do livro agora: contam como em uso, como as que têm token. */
  idsNaArena: () => Promise<readonly string[]>
}

export function ListaDoBestiario({ deCombate, escolhido, arrasto, coluna, idsNaArena }: ListaDoBestiarioProps) {
  const [abertas, setAbertas] = useState<ReadonlySet<string>>(() => {
    const lugar = lugarDoEscolhido(escolhido, deCombate)
    return new Set(lugar === null ? [] : [lugar.modeloId])
  })
  const [copiasAbertas, setCopiasAbertas] = useState<ReadonlySet<string>>(() => {
    const lugar = lugarDoEscolhido(escolhido, deCombate)
    return new Set(lugar === null || !lugar.copia ? [] : [lugar.modeloId])
  })

  // A ficha escolhida de fora da lista (chip do detalhe, variação nova) e a que pousou de um arrasto: a família dela abre.
  useEffect(() => {
    const pousada = arrasto.pousou === null ? undefined : deCombate.find((personagem) => personagem.id === arrasto.pousou)
    for (const ficha of [escolhido, pousada]) {
      const lugar = lugarDoEscolhido(ficha, deCombate)
      if (lugar === null) continue
      setAbertas((atual) => comMais(atual, lugar.modeloId))
      if (lugar.copia) setCopiasAbertas((atual) => comMais(atual, lugar.modeloId))
    }
    // Só a troca abre: fechar a família com a escolhida dentro tem de continuar valendo.
  }, [escolhido?.id, arrasto.pousou])

  return (
    <ul>
      {topoDoBestiario(deCombate).map((personagem) => {
        const variacoes = familiaDe(personagem, deCombate)
        return (
          <LinhaDoBestiario
            key={personagem.id}
            personagem={personagem}
            deCombate={deCombate}
            escolhido={escolhido?.id === personagem.id}
            variacao={false}
            arrasto={arrasto}
            depois={
              variacoes.length > 0 && (
                <FamiliaDoModelo
                  modelo={personagem}
                  variacoes={variacoes}
                  deCombate={deCombate}
                  escolhidoId={escolhido?.id}
                  arrasto={arrasto}
                  coluna={coluna}
                  idsNaArena={idsNaArena}
                  aberta={abertas.has(personagem.id)}
                  copiasAbertas={copiasAbertas.has(personagem.id)}
                  onAlternar={() => setAbertas((atual) => alternado(atual, personagem.id))}
                  onAlternarCopias={() => setCopiasAbertas((atual) => alternado(atual, personagem.id))}
                />
              )
            }
          >
            <MioloDaLinha personagem={personagem} sub={papelDoNpc(personagem, deCombate)} coluna={coluna(personagem)} />
          </LinhaDoBestiario>
        )
      })}
      <FaixaSoltarDoModelo arrasto={arrasto} />
    </ul>
  )
}

/** Retrato, nome (até duas linhas, o inteiro no `title`), o papel e a coluna da direita. */
function MioloDaLinha({ personagem, sub, coluna }: { personagem: Personagem; sub: string; coluna: ReactNode }) {
  return (
    <>
      <Retrato imagem={personagem.retrato} nome={personagem.nome} tamanho="p" />
      <span className="mu-bes-item__txt">
        <span className="mu-bes-item__nome" title={personagem.nome}>
          {personagem.nome}
        </span>
        <span className="mu-bes-item__sub">
          {sub}
          {daBatalha(personagem) ? ' · criado na batalha' : ''}
        </span>
      </span>
      {coluna}
    </>
  )
}

/** A cópia: "#2" à vista (o nome do modelo está logo acima), o nome inteiro no `title` e para o leitor de tela. */
function MioloDaCopia({ copia, modelo, coluna }: { copia: Personagem; modelo: Personagem; coluna: ReactNode }) {
  return (
    <>
      <Retrato imagem={copia.retrato} nome={copia.nome} tamanho="p" />
      <span className="mu-bes-item__txt">
        <span className="mu-bes-item__nome" title={copia.nome}>
          <span aria-hidden="true">{rotuloCurtoDaCopia(copia, modelo)}</span>
          <span className="lb-sr-only">{copia.nome}</span>
        </span>
        {daBatalha(copia) && <span className="mu-bes-item__sub">criado na batalha</span>}
      </span>
      {coluna}
    </>
  )
}

/** O "› 14 variações": a seta gira, e mais nada se mexe (a lista abre na hora; isto se usa dezenas de vezes). */
function BotaoDeAbrir({ aberta, controla, texto, classe, botaoRef, onClick }: { aberta: boolean; controla: string; texto: string; classe?: string; botaoRef?: Ref<HTMLButtonElement>; onClick: () => void }) {
  return (
    <button ref={botaoRef} type="button" className={classe === undefined ? 'mu-bes-abre' : `mu-bes-abre ${classe}`} aria-expanded={aberta} aria-controls={controla} onClick={onClick}>
      <span className="mu-bes-abre__seta" aria-hidden="true">
        <ChevronDownIcon size={12} />
      </span>
      {texto}
    </button>
  )
}

interface FamiliaDoModeloProps {
  modelo: Personagem
  variacoes: readonly Personagem[]
  deCombate: readonly Personagem[]
  escolhidoId: string | undefined
  arrasto: ArrastoDoBestiario
  coluna: (personagem: Personagem) => ReactNode
  idsNaArena: () => Promise<readonly string[]>
  aberta: boolean
  copiasAbertas: boolean
  onAlternar: () => void
  onAlternarCopias: () => void
}

function FamiliaDoModelo(props: FamiliaDoModeloProps) {
  const { modelo, variacoes, deCombate, escolhidoId, arrasto, coluna, idsNaArena, aberta, copiasAbertas, onAlternar, onAlternarCopias } = props
  const idDaLista = useId()
  const idDasCopias = useId()
  const abrirRef = useRef<HTMLButtonElement | null>(null)
  const { nomeadas, copias } = separarCopiasNumeradas(modelo, variacoes)
  const linha = (variacao: Personagem, miolo: ReactNode) => (
    <LinhaDoBestiario key={variacao.id} personagem={variacao} deCombate={deCombate} escolhido={escolhidoId === variacao.id} variacao arrasto={arrasto}>
      {miolo}
    </LinhaDoBestiario>
  )

  return (
    <div className="mu-bes-familia">
      <BotaoDeAbrir aberta={aberta} controla={idDaLista} texto={variacoes.length === 1 ? '1 variação' : `${variacoes.length} variações`} botaoRef={abrirRef} onClick={onAlternar} />
      {aberta && (
        <ul id={idDaLista} aria-label={`Variações de ${modelo.nome}`}>
          {nomeadas.map((variacao) => linha(variacao, <MioloDaLinha personagem={variacao} sub="Variação" coluna={coluna(variacao)} />))}
          {copias.length > 0 && (
            <li className="mu-bes-copias">
              <BotaoDeAbrir aberta={copiasAbertas} controla={idDasCopias} texto={`cópias (${copias.length})`} classe="mu-bes-abre--copias" onClick={onAlternarCopias} />
              {copiasAbertas && (
                <div id={idDasCopias} className="mu-bes-copias__caixa">
                  <ul aria-label={`Cópias de ${modelo.nome}`}>{copias.map((copia) => linha(copia, <MioloDaCopia copia={copia} modelo={modelo} coluna={coluna(copia)} />))}</ul>
                  <ApagarCopiasForaDosMapas
                    modelo={modelo}
                    copias={copias}
                    deCombate={deCombate}
                    idsNaArena={idsNaArena}
                    // Sem o subgrupo (as cópias saíram todas), o foco vai para o "› N variações", que fica.
                    aoApagar={() => requestAnimationFrame(() => abrirRef.current?.focus())}
                  />
                </div>
              )}
            </li>
          )}
        </ul>
      )}
    </div>
  )
}

type PassoDoApagar =
  | { tipo: 'parado' }
  | { tipo: 'procurando' }
  | { tipo: 'pergunta'; ids: string[]; ficam: number }
  | { tipo: 'apagando' }
  | { tipo: 'aviso'; texto: string }

/** As fichas em uso agora: com token em alguma cena da pasta ou escolhidas na arena; `string` = não deu para saber (a frase). */
async function fichasEmUso(idsNaArena: () => Promise<readonly string[]>): Promise<ReadonlySet<string> | string> {
  const pastaId = useMundoDoLivroStore.getState().aberto?.pastaId
  if (pastaId === undefined) return 'o livro já estava fechado'
  const uso = await fichasNosMapasDaPasta(pastaId)
  if (uso.tipo === 'falhou') return uso.motivo
  return new Set([...uso.usadas, ...(await idsNaArena())])
}

interface ApagarCopiasProps {
  modelo: Personagem
  copias: readonly Personagem[]
  deCombate: readonly Personagem[]
  idsNaArena: () => Promise<readonly string[]>
  aoApagar: () => void
}

/**
 * "APAGAR CÓPIAS QUE NÃO ESTÃO EM NENHUM MAPA". O clique lê os mapas da
 * pasta e só então pergunta, com o número exato ("as 9 de 11"); o "Apagar"
 * confere os mapas DE NOVO (um token pode ter entrado no meio) e a conta final
 * roda sobre a lista do disco (`apagarCopiasNoMundo`). Esc ou "Manter" desistem.
 */
function ApagarCopiasForaDosMapas({ modelo, copias, deCombate, idsNaArena, aoApagar }: ApagarCopiasProps) {
  const [passo, setPasso] = useState<PassoDoApagar>({ tipo: 'parado' })
  const botaoRef = useRef<HTMLButtonElement | null>(null)
  const montado = useRef(true)
  useEffect(() => {
    montado.current = true
    return () => {
      montado.current = false
    }
  }, [])

  /** O aviso no lugar da pergunta, com o foco de volta no botão (o "Manter" e o "Apagar" saíram da tela). */
  const avisar = (texto: string) => {
    if (!montado.current) return
    setPasso({ tipo: 'aviso', texto })
    requestAnimationFrame(() => botaoRef.current?.focus())
  }

  const procurar = async () => {
    if (passo.tipo === 'procurando') return
    setPasso({ tipo: 'procurando' })
    const usadas = await fichasEmUso(idsNaArena)
    if (!montado.current) return
    if (typeof usadas === 'string') {
      avisar(`Não deu para conferir os mapas da pasta (${usadas}). Nada foi apagado.`)
      return
    }
    const saem = copiasForaDosMapas(
      deCombate,
      copias.map((copia) => copia.id),
      usadas,
    )
    if (saem.length === 0) {
      avisar(copias.length === 1 ? 'A cópia está num mapa: nada para apagar.' : `As ${copias.length} cópias estão em algum mapa: nada para apagar.`)
      return
    }
    setPasso({ tipo: 'pergunta', ids: saem.map((copia) => copia.id), ficam: copias.length - saem.length })
  }

  const apagar = async () => {
    if (passo.tipo !== 'pergunta') return
    const { ids } = passo
    setPasso({ tipo: 'apagando' })
    const usadas = await fichasEmUso(idsNaArena)
    if (typeof usadas === 'string') {
      avisar(`Não deu para conferir os mapas da pasta (${usadas}). Nada foi apagado.`)
      return
    }
    const saiu = await apagarCopiasNoMundo(modelo.nome, ids, usadas)
    if (saiu === 0) {
      avisar('Nada foi apagado: as cópias entraram num mapa, ou a gravação não foi.')
      return
    }
    aoApagar()
    if (montado.current) setPasso({ tipo: 'parado' })
  }

  const manter = () => {
    if (passo.tipo === 'apagando') return
    setPasso({ tipo: 'parado' })
    requestAnimationFrame(() => botaoRef.current?.focus())
  }

  // Esc na pergunta é "Manter"; parado aqui, porque chegando ao mundo o Esc fecharia o livro.
  const teclar = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Escape') return
    event.preventDefault()
    event.stopPropagation()
    manter()
  }

  if (passo.tipo === 'pergunta' || passo.tipo === 'apagando') {
    const n = passo.tipo === 'pergunta' ? passo.ids.length : 0
    return (
      <div className="mu-bes-confirma" role="group" aria-label={`Apagar as cópias de ${modelo.nome} fora dos mapas?`} onKeyDown={teclar}>
        {passo.tipo === 'pergunta' ? (
          <p>
            {n === 1 ? `Apagar a cópia de ${modelo.nome} que não está em nenhum mapa?` : `Apagar as ${n} cópias de ${modelo.nome} que não estão em nenhum mapa?`}
            {passo.ficam > 0 && (passo.ficam === 1 ? ' 1 fica: está num mapa.' : ` ${passo.ficam} ficam: estão em algum mapa.`)} As variações com nome ficam. O aviso traz Desfazer.
          </p>
        ) : (
          <p aria-live="polite">Conferindo os mapas de novo…</p>
        )}
        <div className="mu-bes-confirma__botoes">
          {/* `aria-disabled`, e não `disabled`: o botão desligado perde o foco no meio da leitura dos mapas. */}
          <button type="button" className="mu-bt mu-bt--p" autoFocus aria-disabled={passo.tipo === 'apagando'} onClick={manter}>
            Manter
          </button>
          <button type="button" className="mu-bt mu-bt--p mu-bt--perigo" aria-disabled={passo.tipo === 'apagando'} onClick={() => void apagar()}>
            {passo.tipo === 'apagando' ? 'Apagando…' : n === 1 ? 'Apagar 1 cópia' : `Apagar ${n} cópias`}
          </button>
        </div>
      </div>
    )
  }

  return (
    <>
      {passo.tipo === 'aviso' && (
        <p className="mu-bes-copias__aviso" role="status">
          {passo.texto}
        </p>
      )}
      <button
        ref={botaoRef}
        type="button"
        className="mu-bt mu-bt--p mu-bt--fantasma mu-bes-copias__apagar"
        aria-disabled={passo.tipo === 'procurando'}
        aria-busy={passo.tipo === 'procurando'}
        title="Confere todas as cenas dos mapas da pasta antes de perguntar. A variação com nome nunca sai por aqui."
        onClick={() => void procurar()}
      >
        {passo.tipo === 'procurando' ? 'Procurando nos mapas…' : 'Apagar cópias que não estão em nenhum mapa'}
      </button>
    </>
  )
}
