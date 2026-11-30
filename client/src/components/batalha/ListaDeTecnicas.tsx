import { Fragment, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent, type KeyboardEvent, type ReactNode, type Ref, type UIEvent } from 'react'
import { CUSTO_MAX } from '../../lib/batalha/combate'
import { tocarSomDoCombate } from '../../lib/sons/sonsDoCombate'
import { ContaComBonus } from './ContaComBonus'
import { lerInteiro, textoDaCarga, type EvolucaoNaTela, type GolpeNaTela, type LinhaDaLeitura, type PipDaVez } from './dadosDoMenu'
import type { PerguntaNaHora, RespostasDoPedido } from '../../lib/batalha/perguntaNaHora'
import { TiposDoGolpe } from './IconeDoGolpe'
import { PerguntasDosRequisitos, faltaResponder, respostasDeAgora } from './PerguntasDosRequisitos'
import type { MedidorNaTela, PartesNaTela } from './requisitosNoMenu'
import './batalha.css'
import './combate.css'
import './requisitosNoMenu.css'

/**
 * AS TIRAS DO MENU DE BATALHA (o `.tira` do protótipo aprovado) e a LISTA DE
 * TÉCNICAS (Atacar com as armas, Habilidades): tiras com nome, descrição,
 * custo à direita ("45 SP", "? SP"), chips Ação · Dano · Tempo, apagadas com
 * o motivo, e a LEITURA da escolhida (pedido de 30/10: "expandir para a pessoa
 * ler a habilidade"): o texto inteiro da ficha (descrição, efeito, dano com a
 * fórmula e a conta, ação, custo, tempo, os extras) numa caixa ao lado da
 * lista quando cabe, ou aberta no lugar, sob a tira, quando não cabe; com
 * rolagem própria.
 *
 * Teclado: setas sobem e descem (a seleção e a leitura seguem o foco), seta
 * para a direita ou Espaço abrem e fecham a leitura, PageUp e PageDown rolam
 * o texto, Enter escolhe, seta para a esquerda fecha a leitura (ou volta), Esc
 * volta. O mouse escolhe a tira passando por cima; no toque, o primeiro toque
 * lê e o segundo escolhe. Tira apagada recebe foco (para o motivo ser lido) e
 * não escolhe.
 *
 * Tipos de habilidade F4: as marcas "Evolui", "Evoluída", "Evoluiu" e "2
 * opções" nos chips; no alto da leitura da técnica que ainda evolui, o
 * Evoluir (custo em SP opcional, o motivo quando não pode). Dentro dele as
 * teclas são do campo; Esc volta à tira.
 */

const GIROS = [-3, -1.6, -2.6, -1.2, -3.4, -2] as const
/**
 * Sobra da L3 (fila nº 7c): a partir de quantas letras o título da tira desce um tamanho (`data-longo`, combate.css).
 * "Transformação" (13) quebrava em "TRANSFORMAÇÃ / O" no menu da vez da Arena a 1280; "Habilidades" (11) cabe.
 */
const NOME_LONGO_DA_TIRA = 12

/** PRNG pequeno e determinístico (o mesmo rasgo para a mesma tira a cada render). */
function mulberry32(semente: number): () => number {
  let a = semente >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** A borda rasgada da tira (protótipo `rasgo`): pontos aleatórios em volta, com a mesma semente. */
export function rasgo(semente: number, amplitude = 4): string {
  const r = mulberry32(semente)
  const n = 28
  const pontos: string[] = []
  for (let i = 0; i <= n; i += 1) pontos.push(`${((i / n) * 100).toFixed(2)}% ${(r() * amplitude).toFixed(1)}px`)
  for (let i = 1; i <= 3; i += 1) pontos.push(`calc(100% - ${(r() * amplitude * 1.6).toFixed(1)}px) ${i * 25}%`)
  for (let i = n; i >= 0; i -= 1) pontos.push(`${((i / n) * 100).toFixed(2)}% calc(100% - ${(r() * amplitude).toFixed(1)}px)`)
  for (let i = 3; i >= 1; i -= 1) pontos.push(`${(r() * amplitude * 1.6).toFixed(1)}px ${i * 25}%`)
  return `polygon(${pontos.join(',')})`
}

export function sementeDe(texto: string): number {
  let h = 2166136261
  for (let i = 0; i < texto.length; i += 1) h = Math.imul(h ^ texto.charCodeAt(i), 16777619)
  return h >>> 0
}

export interface TiraProps {
  indice: number
  /** Dá a semente do rasgo. */
  chave: string
  nome: string
  /** À direita: o custo, a carga, o atalho. */
  lado?: string | null
  /** A linha de baixo; com `motivo`, o motivo toma o lugar. */
  detalhe?: string | null
  motivo?: string | null
  /** C5: o que a técnica faz, curto, embaixo da linha de baixo (duas linhas no máximo; o texto inteiro no papel). */
  resumo?: string | null
  chips?: ReactNode
  esta: boolean
  forma?: boolean
  /** Tipos de habilidade F3: a tira da passiva (a sombra dourada). */
  passiva?: boolean
  pequena?: boolean
  expandida?: boolean
  controla?: string
  /** O id da leitura aberta desta tira (o leitor de tela lê o texto inteiro depois do nome). */
  descritaPor?: string
  /** `teclado` = o clique veio do Enter ou do Espaço no botão. */
  onEscolher: (teclado: boolean) => void
  onFoco: () => void
  /** O mouse passou por cima (só mouse: no toque o "hover" vem junto do toque). */
  onApontar?: () => void
  refDaTira?: (elemento: HTMLButtonElement | null) => void
  /** D2: a tecla de atalho (1 a 9), escrita miúda na ponta da tira. Ausente = sem atalho. */
  tecla?: number
  /** REQUISITOS G: a versão SUPER pronta para usar (a tira de latão). */
  super?: boolean
  /** REQUISITOS G: acabou de evoluir: o brilho de latão corre a tira uma vez. */
  evoluiu?: boolean
}

export function Tira({ indice, chave, nome, lado, detalhe, motivo, resumo, chips, esta, forma, passiva, pequena, expandida, controla, descritaPor, onEscolher, onFoco, onApontar, refDaTira, tecla, super: ehSuper, evoluiu }: TiraProps) {
  const estilo = useMemo(() => {
    const semente = sementeDe(chave)
    return {
      '--giro': `${GIROS[indice % GIROS.length]}deg`,
      '--rasgo': rasgo(semente),
      '--rasgo2': rasgo(semente + 101, 5),
      '--i': indice,
    } as CSSProperties
  }, [chave, indice])
  const classe = ['bt-tira', forma ? 'bt-tira--forma' : '', passiva ? 'bt-tira--passiva' : '', pequena ? 'bt-tira--pequena' : '', ehSuper ? 'bt-tira--super' : ''].filter(Boolean).join(' ')
  const linha = motivo ?? detalhe ?? null
  return (
    <button
      ref={refDaTira}
      type="button"
      className={classe}
      style={estilo}
      data-esta={esta ? 'sim' : 'nao'}
      data-tira={chave}
      aria-disabled={motivo ? true : undefined}
      aria-expanded={expandida}
      aria-controls={controla}
      aria-describedby={descritaPor}
      aria-keyshortcuts={tecla === undefined ? undefined : String(tecla)}
      data-evoluiu={evoluiu ? '' : undefined}
      onFocus={onFoco}
      onPointerEnter={(evento) => {
        if (evento.pointerType === 'mouse') onApontar?.()
      }}
      onClick={(evento) => {
        // `detail` 0 = o clique veio do teclado (Enter ou Espaço no botão).
        if (!motivo) onEscolher(evento.detail === 0)
      }}
    >
      {evoluiu && <span className="bt-tira__brilho" aria-hidden="true" />}
      {tecla !== undefined && (
        <span className="bt-tira__tecla" aria-hidden="true">
          {tecla}
        </span>
      )}
      <span className="bt-tira__nome" data-longo={nome.length >= NOME_LONGO_DA_TIRA ? '' : undefined}>
        {nome}
      </span>
      <span className="bt-tira__lado">{lado ?? ''}</span>
      {linha !== null && linha !== '' && <span className="bt-tira__det">{linha}</span>}
      {resumo !== undefined && resumo !== null && resumo !== '' && <span className="bt-tira__resumo">{resumo}</span>}
      {chips !== undefined && chips !== null && <span className="bt-tira__chips">{chips}</span>}
    </button>
  )
}

/**
 * O mouse acendeu uma tira: se o foco já está no menu, ele vai junto (um
 * cursor só: a seta seguinte anda dali, sem um contorno sobrando em outra
 * tira). Com o foco fora (no mapa, no chat), o mouse não puxa o foco.
 */
export function focoSegueOMouse(tira: HTMLButtonElement | null | undefined) {
  if (tira === null || tira === undefined) return
  tocarSomDoCombate('mover')
  const menu = tira.closest('.bt-vez')
  if (menu !== null && menu.contains(document.activeElement) && document.activeElement !== tira) tira.focus({ preventScroll: true })
}

/**
 * O foco pode entrar no menu sozinho (ao nascer, ao abrir a lista)? Não
 * quando alguém digita num campo, nem com uma janela aberta por cima.
 */
export function podeTomarOFoco(): boolean {
  const ativo = document.activeElement
  if (!(ativo instanceof HTMLElement) || ativo === document.body) return true
  if (ativo.isContentEditable || ativo.tagName === 'INPUT' || ativo.tagName === 'TEXTAREA' || ativo.tagName === 'SELECT') return false
  return ativo.closest('[role="dialog"], dialog, [aria-modal="true"]') === null
}

/**
 * T3 (10/11): o foco que se perde quando uma caixa por cima do menu some (a REAÇÃO resolvida com o
 * teclado deixava o foco no corpo da página, e as setas e o Enter não faziam mais nada). Quem some
 * avisa; o menu da vez à vista pega o foco de volta, na tira lembrada (sem ação, no Encerrar vez).
 */
export const FOCO_DE_VOLTA_AO_MENU = 'bt:foco-de-volta-ao-menu'

/** Avisa o menu da vez que o foco caiu no corpo da página (um quadro depois, se ninguém o pegou). */
export function devolverFocoAoMenu(): void {
  window.requestAnimationFrame(() => {
    const ativo = document.activeElement
    if (ativo === null || ativo === document.body) window.dispatchEvent(new Event(FOCO_DE_VOLTA_AO_MENU))
  })
}

/** As setas andam entre as tiras; Home e End vão às pontas. Devolve se tratou a tecla. */
export function andarComSetas(evento: KeyboardEvent, tiras: readonly (HTMLButtonElement | null)[], atual: number): boolean {
  const total = tiras.length
  if (total === 0) return false
  let proxima: number | null = null
  if (evento.key === 'ArrowDown') proxima = (atual + 1) % total
  else if (evento.key === 'ArrowUp') proxima = (atual - 1 + total) % total
  else if (evento.key === 'Home') proxima = 0
  else if (evento.key === 'End') proxima = total - 1
  if (proxima === null) return false
  evento.preventDefault()
  tiras[proxima]?.focus()
  tocarSomDoCombate('mover')
  return true
}

/**
 * A coluna das tiras só rola para cima e para baixo. O foco que anda pelas
 * setas rola a coluna até a tira, e a ponta girada da tira em papel (com a
 * sombra) podia rolar a coluna para o lado também: a borda esquerda das tiras
 * sumia, cortando a primeira letra. Volta para o começo na hora.
 */
export function semRolarDeLado(evento: UIEvent<HTMLElement>) {
  const coluna = evento.currentTarget
  if (coluna.scrollLeft !== 0) coluna.scrollLeft = 0
}

/** A cabeça do menu: o nome e a economia da vez ("Simples 1 · Bônus 0 · Mov 2/4"). */
export function CabecaDaVez({ quem, pips, carga, titulo, medidores, partes }: { quem: string; pips: readonly PipDaVez[] | null; carga: number; titulo?: string; medidores?: readonly MedidorNaTela[]; partes?: PartesNaTela | null }) {
  const textoCarga = textoDaCarga(carga)
  // REQUISITOS G: cada acumulador da ficha vira um medidor ("POLARIDADE 1/3").
  // L4 (ACU): com teto por rodada, "subiu 1 de 1 nesta rodada".
  const textosDosMedidores = (medidores ?? []).map((medidor) => `${medidor.nome} ${medidor.nivel} de ${medidor.maximo}${medidor.naRodada === undefined ? '' : `, subiu ${medidor.naRodada.subiu} de ${medidor.naRodada.teto} nesta rodada`}`)
  return (
    <>
    <div className="bt-vez__cabeca">
      <h2 className="bt-vez__quem">{titulo === undefined ? quem : `${titulo}`}</h2>
      <div className="bt-vez__economia" aria-label={[...(pips ?? []).map((pip) => pip.texto), textoCarga, ...textosDosMedidores].filter(Boolean).join(', ')}>
        {(pips ?? []).map((pip) => (
          <span key={pip.id} className="bt-pip" data-gasto={pip.gasto ? 'sim' : 'nao'} data-passou={pip.passou ? 'sim' : 'nao'} aria-hidden="true">
            {pip.texto}
          </span>
        ))}
        {textoCarga !== null && (
          <span className="bt-pip bt-pip--carga" aria-hidden="true">
            Carga {carga}
          </span>
        )}
        {(medidores ?? []).map((medidor) => (
          <Fragment key={medidor.id}>
            <span className="bt-pip bt-pip--medidor" data-cheio={medidor.nivel >= medidor.maximo ? 'sim' : undefined} aria-hidden="true">
              {medidor.nome} {medidor.nivel}/{medidor.maximo}
            </span>
            {medidor.naRodada !== undefined && (
              <span className="bt-pip bt-pip--teto" data-cheio={medidor.naRodada.subiu >= medidor.naRodada.teto ? 'sim' : undefined} aria-hidden="true">
                {medidor.naRodada.subiu}/{medidor.naRodada.teto} nesta rodada
              </span>
            )}
          </Fragment>
        ))}
      </div>
    </div>
    {partes !== undefined && partes !== null && <PartesDaForma partes={partes} />}
    </>
  )
}

/** REQUISITOS G: as Partes da forma ("Forma Híbrida · Parte 2"), em segmentos inclinados, sob o topo. */
function PartesDaForma({ partes }: { partes: PartesNaTela }) {
  const { grupo, parte, total } = partes
  const segmentos = Array.from({ length: total }, (_, i) => i)
  return (
    <div className="bt-partes" role="img" aria-label={parte > 0 ? `${grupo}, Parte ${parte} de ${total}` : `Fora de ${grupo}`}>
      <span className="bt-partes__txt">{grupo}</span>
      {/* `as`: CSSProperties não tipa variável CSS ("--n"); o valor é só o número de segmentos (o mesmo padrão da tira, acima). */}
      <span className="bt-partes__segs" style={{ '--n': total } as CSSProperties}>
        {segmentos.map((i) => (
          <span key={i} className="bt-partes__seg" data-cheio={i < parte ? '' : undefined} />
        ))}
      </span>
      <span className="bt-partes__txt">{parte > 0 ? `Parte ${parte}` : 'Fora'}</span>
    </div>
  )
}

/** Quanto o brilho da evolução fica na tira: os 440 ms do varrer mais a entrada do nome e dos chips. */
const BRILHO_DA_EVOLUCAO_MS = 700

/**
 * REQUISITOS G (o momento da evolução, raro: uma vez por batalha): a técnica que acabou de virar a versão
 * evoluída pronta para usar (a SUPER liberada, ou a base sem link que virou a evoluída). Lê a mudança
 * entre um render e o seguinte; ao abrir a lista nada brilha.
 */
function useMomentoDaEvolucao(golpes: readonly GolpeNaTela[]): string | null {
  const antes = useRef<ReadonlyMap<string, { marca: string | undefined; motivo: string | null }> | null>(null)
  const [brilha, setBrilha] = useState<string | null>(null)
  useLayoutEffect(() => {
    const anterior = antes.current
    antes.current = new Map(golpes.map((golpe) => [golpe.chave, { marca: golpe.evolucao?.marca, motivo: golpe.motivo }]))
    if (anterior === null) return
    const nova = golpes.find((golpe) => {
      const era = anterior.get(golpe.chave)
      return era !== undefined && golpe.evolucao?.marca === 'Evoluída' && golpe.motivo === null && (era.marca !== 'Evoluída' || era.motivo !== null)
    })
    if (nova !== undefined) setBrilha(nova.chave)
  }, [golpes])
  useEffect(() => {
    if (brilha === null) return undefined
    const relogio = window.setTimeout(() => setBrilha(null), BRILHO_DA_EVOLUCAO_MS)
    return () => window.clearTimeout(relogio)
  }, [brilha])
  return brilha
}

/** REQUISITOS G: a versão evoluída pronta para usar ganha a tira de latão (a SUPER do protótipo). */
function ehSuperPronta(golpe: GolpeNaTela): boolean {
  return golpe.evolucao?.marca === 'Evoluída' && golpe.motivo === null
}

/** Tipos de habilidade F4: a marca da evolução ("Evolui", "Evoluída", "Evoluiu"), com o que ela quer dizer no título. */
export function MarcaDaEvolucao({ evolucao }: { evolucao: EvolucaoNaTela }) {
  const marca = evolucao.marca === 'Evolui' ? 'evolui' : evolucao.marca === 'Evoluída' ? 'evoluida' : 'evoluiu'
  return (
    <span className="bt-etq bt-etq--evolucao" data-marca={marca} title={evolucao.dica}>
      {evolucao.marca}
    </span>
  )
}

/** Tipos de habilidade F4: "2 opções", com as opções no título. */
export function MarcaDasOpcoes({ golpe }: { golpe: GolpeNaTela }) {
  if (golpe.opcoes === undefined) return null
  return (
    <span className="bt-etq bt-etq--opcoes" title={`Um ou outro: ${golpe.opcoes.map((opcao) => opcao.rotulo).join(' ou ')}. A escolha é na mira.`}>
      {golpe.opcoes.length} opções
    </span>
  )
}

/** Os chips Ação · Dano · Tempo de um golpe. */
export function ChipsDoGolpe({ golpe }: { golpe: GolpeNaTela }) {
  return (
    <>
      <TiposDoGolpe tipos={golpe.tiposDoGolpe} />
      {golpe.somas?.map((soma) => (
        <span key={soma.nome} className="bt-etq bt-etq--acum" title={`Ao usar, ${soma.nome} sobe ${soma.quanto}`}>
          +{soma.quanto} {soma.nome}
        </span>
      ))}
      {golpe.tipoTexto !== undefined && (
        <span
          className="bt-etq bt-etq--tipo"
          data-natureza={golpe.alvosDeMod === undefined ? undefined : golpe.selo?.natureza}
          title={golpe.tipoInferido === true ? `Tipo: ${golpe.tipoTexto} (pela Ação; o campo Tipo da ficha está vazio)` : `Tipo: ${golpe.tipoTexto}`}
        >
          {golpe.tipoTexto}
        </span>
      )}
      {golpe.evolucao !== undefined && <MarcaDaEvolucao evolucao={golpe.evolucao} />}
      <MarcaDasOpcoes golpe={golpe} />
      {golpe.forma !== undefined && <span className="bt-etq bt-etq--forma">{golpe.forma}</span>}
      {golpe.categoria !== undefined && <span className="bt-etq bt-etq--categoria">{golpe.categoria}</span>}
      {golpe.capacidade !== undefined && <span className="bt-etq" title={`Capacidade: ${golpe.capacidade}`}>Cap. {golpe.capacidade}</span>}
      <span className="bt-etq">{golpe.acaoTexto}</span>
      {!golpe.dano.semDano && <span className="bt-etq bt-etq--dano">{golpe.dano.valor === null ? 'Dano: fórmula' : `Dano ${golpe.dano.valor}`}</span>}
      {golpe.tempoTexto !== null && <span className={golpe.overload ? 'bt-etq bt-etq--over' : 'bt-etq'}>{golpe.tempoTexto}</span>}
      {golpe.overload && golpe.tempoTexto !== 'Overload' && <span className="bt-etq bt-etq--over">Overload</span>}
      {golpe.perfurante && <span className="bt-etq">Perfurante</span>}
      {golpe.balas !== undefined && <span className="bt-etq">{golpe.balas.length === 1 ? '1 tipo de bala' : `${golpe.balas.length} tipos de bala`}</span>}
    </>
  )
}

export interface ListaDeTecnicasProps {
  /** "Atacar" ou "Habilidades". */
  titulo: string
  pips: readonly PipDaVez[] | null
  carga: number
  golpes: readonly GolpeNaTela[]
  /** `teclado` = escolhida pelo Enter (a mira abre com o foco dentro). */
  onEscolher: (golpe: GolpeNaTela, teclado: boolean) => void
  /** Achado 6: a chave do golpe que o app sugere para a vez do NPC (a marca "sugestão" na tira). */
  sugerida?: string | null
  onVoltar: () => void
  /** Aberta pelo teclado: as tiras entram na hora. */
  instantaneo?: boolean
  /** O que dizer sem golpe nenhum. */
  vazio: string
  /** Tipos de habilidade F4: o Evoluir na leitura da técnica que ainda evolui. Ausente = sem o botão. */
  evoluir?: EvoluirNaTela
  /** D2: a chave da memória (ficha e lista): a lista reabre na última técnica escolhida. Ausente = na primeira. */
  memoria?: string
  /** REQUISITOS G: a lista é do mestre: a tira cinza pelos requisitos ganha "Usar mesmo assim" na leitura. */
  forcar?: boolean
  /** REQUISITOS G: os medidores e as Partes no topo (os mesmos do menu). */
  medidores?: readonly MedidorNaTela[]
  partes?: PartesNaTela | null
  /** Embaixo das tiras (o Guardar/Equipar das armas no Atacar). Ausente = nada. */
  rodape?: ReactNode
}

/** D2: a última técnica escolhida em cada lista de cada ficha (enquanto o app está aberto). */
const ultimaTecnica = new Map<string, string>()

/**
 * Tipos de habilidade F4: o Evoluir da leitura. `motivo` = por que não evolui
 * agora, com o custo digitado (`null` = pode); `onEvoluir` pede (`false` =
 * não saiu). Quem monta decide a regra (o mestre sempre; o jogador, na vez).
 */
export interface EvoluirNaTela {
  /** `respostas` (REQUISITOS G) = as da caixa e do "Um destes" já marcadas. */
  motivo: (cartaoId: string, custo: number | null, respostas?: RespostasDoPedido) => string | null
  onEvoluir: (cartaoId: string, custo: number | null, extra?: ExtraDoEvoluir) => boolean
  /** REQUISITOS G: o que falta dos requisitos do Evoluir (`null` = nada); com o motivo igual, o mestre vê "Evoluir mesmo assim". Ausente = o jogador. */
  faltaDosRequisitos?: (cartaoId: string) => string | null
  /** REQUISITOS G: as perguntas do grupo "Para evoluir" (o "Um destes", a caixa). Ausente = não pergunta. */
  perguntas?: (cartaoId: string, respostas: RespostasDoPedido) => readonly PerguntaNaHora[]
}

/** REQUISITOS G: o que o Evoluir leva além do custo: as respostas dos requisitos, ou o mestre forçando. */
export interface ExtraDoEvoluir {
  respostas?: RespostasDoPedido
  forcarRequisitos?: true
}

/** A leitura ao lado da lista: largura entre o mínimo e o máximo, com o vão até a lista e a folga até a borda da janela. */
const LEITURA_MIN = 280
const LEITURA_MAX = 420
const LEITURA_ALTURA_MIN = 160
const LEITURA_ALTURA_MAX = 600
const VAO_DA_LEITURA = 20
const FOLGA_DA_JANELA = 16

/** Onde a leitura mora: ao lado da lista (com a medida) ou no lugar, sob a tira. */
type LugarDaLeitura = { tipo: 'lado'; largura: number; topo: number; altura: number } | { tipo: 'lugar' }

function mesmoLugar(a: LugarDaLeitura, b: LugarDaLeitura): boolean {
  if (a.tipo === 'lugar' || b.tipo === 'lugar') return a.tipo === b.tipo
  return a.largura === b.largura && a.topo === b.topo && a.altura === b.altura
}

export function ListaDeTecnicas({ titulo, pips, carga, golpes, onEscolher, sugerida = null, onVoltar, instantaneo, vazio, evoluir, memoria, forcar = false, medidores, partes, rodape }: ListaDeTecnicasProps) {
  const raiz = useRef<HTMLDivElement>(null)
  const coluna = useRef<HTMLUListElement>(null)
  const leitura = useRef<HTMLDivElement>(null)
  const tiras = useRef<(HTMLButtonElement | null)[]>([])
  /** O último toque (não mouse) numa tira: o primeiro toque lê, o segundo escolhe. */
  const toque = useRef<{ indice: number; jaLia: boolean } | null>(null)
  // D2: abre na última técnica escolhida (memória da ficha); senão na primeira técnica.
  const [atual, setAtual] = useState(() => {
    const lembrada = memoria === undefined ? undefined : ultimaTecnica.get(memoria)
    return Math.max(0, golpes.findIndex((golpe) => golpe.chave === lembrada))
  })
  const [comFoco, setComFoco] = useState(false)
  /** `null` = o padrão do lugar: aberta ao lado; fechada no lugar (aberta, ela empurra as tiras). */
  const [lendoEscolhido, setLendo] = useState<boolean | null>(null)
  const [lugar, setLugar] = useState<LugarDaLeitura>({ tipo: 'lugar' })
  const total = golpes.length
  tiras.current.length = total
  const golpeAtual = golpes[atual]
  const lendo = lendoEscolhido ?? lugar.tipo === 'lado'
  const idDaLeitura = golpeAtual === undefined ? undefined : `bt-leitura-${golpeAtual.chave}`
  const chaveAtual = golpeAtual?.chave ?? null
  const evoluiuAgora = useMomentoDaEvolucao(golpes)

  // Cabe ao lado? A sobra à direita da lista na janela (o livro aberto empurra a lista para a direita).
  useLayoutEffect(() => {
    const el = raiz.current
    if (el === null) return
    const medir = () => {
      const caixa = el.getBoundingClientRect()
      // Pedido de 09/11 (item 5): no mestre a lista mora entre os dois livros; a sobra vai até a borda de quem a cerca, não até a da janela.
      const borda = el.closest('[data-limite-da-leitura]')?.getBoundingClientRect().right ?? window.innerWidth
      const sobra = Math.floor(borda - caixa.right - VAO_DA_LEITURA - FOLGA_DA_JANELA)
      const topo = coluna.current?.offsetTop ?? 0
      const altura = Math.min(LEITURA_ALTURA_MAX, Math.max(LEITURA_ALTURA_MIN, Math.floor(window.innerHeight - caixa.top - topo - FOLGA_DA_JANELA)))
      const novo: LugarDaLeitura = sobra < LEITURA_MIN ? { tipo: 'lugar' } : { tipo: 'lado', largura: Math.min(LEITURA_MAX, sobra), topo, altura }
      setLugar((antes) => (mesmoLugar(antes, novo) ? antes : novo))
    }
    medir()
    window.addEventListener('resize', medir)
    const observador = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(medir)
    observador?.observe(el)
    return () => {
      window.removeEventListener('resize', medir)
      observador?.disconnect()
    }
  }, [])

  // Outra técnica: o texto começa do alto. No lugar, a leitura aberta fica à vista na coluna.
  useLayoutEffect(() => {
    const caixa = leitura.current
    if (caixa === null) return
    caixa.scrollTop = 0
    if (lugar.tipo === 'lugar') caixa.scrollIntoView({ block: 'nearest' })
  }, [chaveAtual, lendo, lugar.tipo])

  // D2: ao abrir, o foco entra na tira (as setas e o Enter funcionam de cara, como a dica diz).
  useLayoutEffect(() => {
    if (podeTomarOFoco()) tiras.current[atual]?.focus({ preventScroll: true })
    // Só ao abrir: depois, quem anda é o foco.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const escolher = (golpe: GolpeNaTela, indice: number, teclado: boolean) => {
    const tocou = toque.current
    toque.current = null
    // Sem mouse não há "passar por cima": o primeiro toque numa tira abre a leitura dela; o segundo escolhe.
    if (tocou !== null && tocou.indice === indice && !tocou.jaLia) {
      setAtual(indice)
      setLendo(true)
      return
    }
    if (memoria !== undefined) ultimaTecnica.set(memoria, golpe.chave)
    tocarSomDoCombate('confirmar')
    onEscolher(golpe, teclado)
  }

  // Evoluiu: o bloco some da leitura; o foco volta à tira (a marca nova está nela).
  const evoluirAqui: EvoluirNaTela | undefined =
    evoluir === undefined
      ? undefined
      : {
          ...evoluir,
          onEvoluir: (cartaoId, custo, extra) => {
            const saiu = evoluir.onEvoluir(cartaoId, custo, extra)
            if (saiu) tiras.current[atual]?.focus()
            return saiu
          },
        }

  // REQUISITOS G: só o mestre, e só a tira apagada PELOS requisitos (o resto do cinza, ação ou SP, o host recusa igual).
  const forcarDe = (golpe: GolpeNaTela): (() => void) | undefined =>
    forcar && golpe.faltaDosRequisitos !== undefined && golpe.motivo === golpe.faltaDosRequisitos
      ? () => {
          if (memoria !== undefined) ultimaTecnica.set(memoria, golpe.chave)
          tocarSomDoCombate('confirmar')
          onEscolher({ ...golpe, motivo: null, forcarRequisitos: true }, false)
        }
      : undefined

  const teclar = (evento: KeyboardEvent<HTMLDivElement>) => {
    toque.current = null
    // No Evoluir as teclas são do campo e do botão (seta não troca de tira); Esc volta à tira.
    if (evento.target instanceof HTMLElement && evento.target.closest('.bt-evoluir') !== null) {
      if (evento.key === 'Escape') {
        evento.preventDefault()
        evento.stopPropagation()
        tiras.current[atual]?.focus()
      }
      return
    }
    if (andarComSetas(evento, tiras.current, atual)) return
    if (evento.key === 'Escape' || evento.key === 'ArrowLeft') {
      evento.preventDefault()
      evento.stopPropagation()
      if (lendo && golpeAtual !== undefined && evento.key === 'ArrowLeft') setLendo(false)
      else onVoltar()
      return
    }
    // → e Espaço numa tira de técnica abrem e fecham a leitura (Espaço ali não escolhe; "Escolher armas" e os botões seguem normais).
    const naTira = evento.target instanceof HTMLElement && evento.target.classList.contains('bt-tira')
    if ((evento.key === 'ArrowRight' || evento.key === ' ') && naTira && golpeAtual !== undefined) {
      evento.preventDefault()
      setLendo(!lendo)
      return
    }
    if ((evento.key === 'PageDown' || evento.key === 'PageUp') && lendo && leitura.current !== null) {
      evento.preventDefault()
      const passo = Math.round(leitura.current.clientHeight * 0.8)
      leitura.current.scrollBy({ top: evento.key === 'PageDown' ? passo : -passo })
    }
  }

  return (
    <div
      ref={raiz}
      className="bt-vez bt-vez--lista"
      data-instantaneo={instantaneo ? 'sim' : 'nao'}
      onKeyDown={teclar}
      onFocus={() => setComFoco(true)}
      onBlur={(evento) => {
        if (!evento.currentTarget.contains(evento.relatedTarget as Node | null)) setComFoco(false)
      }}
    >
      <CabecaDaVez quem={titulo} pips={pips} carga={carga} medidores={medidores} partes={partes} />
      {total === 0 ? (
        <p className="bt-vez__aviso">{vazio}</p>
      ) : (
        <ul ref={coluna} className="bt-vez__tiras" aria-label={titulo} onScroll={semRolarDeLado}>
          {golpes.map((golpe, i) => {
            const indice = i
            const aberta = lendo && atual === indice
            const id = `bt-leitura-${golpe.chave}`
            return (
              <li
                key={golpe.chave}
                onPointerDown={(evento) => {
                  toque.current = evento.pointerType === 'mouse' ? null : { indice, jaLia: aberta }
                }}
              >
                <Tira
                  indice={indice}
                  chave={golpe.chave}
                  nome={golpe.nome}
                  lado={golpe.custoTexto}
                  detalhe={golpe.descricao || null}
                  motivo={golpe.motivo}
                  chips={
                    <>
                      {sugerida === golpe.chave && (
                        <span className="bt-opcao__sug" title="O app sugere este golpe para a vez do NPC">
                          sugestão
                        </span>
                      )}
                      <ChipsDoGolpe golpe={golpe} />
                    </>
                  }
                  forma={golpe.forma !== undefined}
                  super={ehSuperPronta(golpe)}
                  evoluiu={evoluiuAgora === golpe.chave}
                  esta={atual === indice}
                  expandida={aberta}
                  controla={aberta ? id : undefined}
                  descritaPor={aberta ? id : undefined}
                  onFoco={() => setAtual(indice)}
                  onApontar={() => {
                    setAtual(indice)
                    focoSegueOMouse(tiras.current[indice])
                  }}
                  onEscolher={(teclado) => escolher(golpe, indice, teclado)}
                  refDaTira={(elemento) => {
                    tiras.current[indice] = elemento
                  }}
                />
                {aberta && lugar.tipo === 'lugar' && <DetalheDoGolpe id={id} golpe={golpe} refDaCaixa={leitura} evoluir={evoluirAqui} onForcar={forcarDe(golpe)} />}
              </li>
            )
          })}
        </ul>
      )}
      {/* Enter e Espaço são do botão do rodapé, não do "usa a técnica" da lista. */}
      {rodape !== undefined && (
        <div
          className="bt-vez__rodape"
          onKeyDown={(evento) => {
            if (evento.key === 'Enter' || evento.key === ' ') evento.stopPropagation()
          }}
        >
          {rodape}
        </div>
      )}
      {lendo && lugar.tipo === 'lado' && golpeAtual !== undefined && (
        <DetalheDoGolpe
          id={idDaLeitura}
          golpe={golpeAtual}
          comNome
          className="bt-detalhe--lado"
          style={{ left: `calc(100% + ${VAO_DA_LEITURA}px)`, top: lugar.topo, width: lugar.largura, maxHeight: lugar.altura }}
          refDaCaixa={leitura}
          evoluir={evoluirAqui}
          onForcar={forcarDe(golpeAtual)}
        />
      )}
      {/* D2: a dica das teclas só com o foco na lista (é quando elas funcionam). */}
      <p className="bt-vez__dica">
        {comFoco ? (
          <>
            <kbd>↑</kbd> <kbd>↓</kbd> escolhe · <kbd>→</kbd> ou <kbd>Espaço</kbd> lê · <kbd>Enter</kbd> usa · <kbd>Esc</kbd> volta
          </>
        ) : (
          'Clique numa técnica para usar'
        )}
      </p>
      <div className="bt-vez__rodape">
        <button type="button" className="bt-botao bt-botao--p" onClick={onVoltar}>
          Voltar
        </button>
        {golpeAtual !== undefined && (
          <button type="button" className="bt-botao bt-botao--p" aria-expanded={lendo} aria-controls={lendo ? idDaLeitura : undefined} onClick={() => setLendo(!lendo)}>
            {lendo ? 'Fechar o texto' : 'Ler o texto'}
          </button>
        )}
      </div>
    </div>
  )
}

export interface DetalheDoGolpeProps {
  id?: string
  golpe: GolpeNaTela
  /** A leitura ao lado da lista traz o nome e o custo no alto (no lugar, a tira logo acima já diz). */
  comNome?: boolean
  className?: string
  style?: CSSProperties
  refDaCaixa?: Ref<HTMLDivElement>
  /** Tipos de habilidade F4: o Evoluir, na técnica que ainda evolui. Ausente = só a leitura. */
  evoluir?: EvoluirNaTela
  /** REQUISITOS G: o "Usar mesmo assim" do mestre (a tira apagada pelos requisitos). Ausente = sem o botão. */
  onForcar?: () => void
}

/**
 * As linhas da leitura: o texto da ficha; o custo que a mira pergunta; o
 * tempo como está nesta batalha ("1/2 usos"), quando difere da ficha; e o que
 * impede agora (o motivo). Ficha sem texto nenhum: a ação e a conta do dano.
 */
function linhasDoGolpe(golpe: GolpeNaTela): LinhaDaLeitura[] {
  const linhas: LinhaDaLeitura[] =
    golpe.leitura.length > 0
      ? golpe.leitura.map((linha) => (linha.campo === 'custo' && golpe.custo.tipo === 'pergunta' ? { ...linha, texto: `${linha.texto} (você confirma na mira)` } : linha))
      : [
          { rotulo: 'Ação', texto: golpe.acaoTexto },
          { rotulo: 'Dano', texto: golpe.dano.conta },
        ]
  const tempoDaFicha = golpe.leitura.find((linha) => linha.campo === 'tempo')?.texto ?? null
  if (golpe.tempoTexto !== null && golpe.tempoTexto !== tempoDaFicha) linhas.push({ rotulo: 'Nesta batalha', texto: golpe.tempoTexto })
  // Tipos de habilidade F4: o "Evolui para" escrito que não acha técnica: sem link, evoluir troca o efeito pelo da Evolução.
  const naoAchada = golpe.evolucao?.paraNaoAchada ?? null
  if (naoAchada !== null) linhas.push({ rotulo: 'Evolução', texto: `"${naoAchada}" não está entre as técnicas: evoluir troca o efeito pelo da Evolução` })
  if (golpe.motivo !== null) linhas.push({ rotulo: 'Agora', texto: golpe.motivo, campo: 'motivo' })
  return linhas
}

/** A leitura inteira de um golpe (na lista do jogador e na seta do painel do NPC no mestre), com rolagem própria. */
export function DetalheDoGolpe({ id, golpe, comNome, className, style, refDaCaixa, evoluir, onForcar }: DetalheDoGolpeProps) {
  const evolucao = golpe.evolucao
  return (
    <div ref={refDaCaixa} className={className === undefined ? 'bt-detalhe' : `bt-detalhe ${className}`} id={id} style={style}>
      {comNome && (
        <p className="bt-detalhe__nome">
          <span>{golpe.nome}</span>
          {golpe.custoTexto !== null && <span className="bt-detalhe__custo">{golpe.custoTexto}</span>}
        </p>
      )}
      {evoluir !== undefined && evolucao?.podeEvoluir === true && golpe.cartaoId !== null && <EvoluirDaTecnica key={golpe.chave} cartaoId={golpe.cartaoId} evolucao={evolucao} evoluir={evoluir} />}
      <dl>
        {linhasDoGolpe(golpe).map((linha, i) => (
          <div key={`${i}:${linha.rotulo}`} className="bt-detalhe__linha" data-agora={linha.campo === 'motivo' ? 'sim' : undefined}>
            <dt>{linha.rotulo}</dt>
            {/* Tipos de habilidade F2: a conta do dano pinta o bônus dos selos de quem age ("+20 (Fúria)"). */}
            <dd>{linha.texto === golpe.dano.conta ? <ContaComBonus conta={linha.texto} bonus={golpe.bonus} /> : linha.texto}</dd>
          </div>
        ))}
      </dl>
      {onForcar !== undefined && (
        <div className="bt-forcar">
          <button type="button" className="bt-forcar__botao" onClick={onForcar}>
            Usar mesmo assim
          </button>
          <p className="bt-forcar__nota">Só o mestre vê este botão. O registro anota o que faltava; o custo normal continua.</p>
        </div>
      )}
    </div>
  )
}

/** O custo digitado no Evoluir: só algarismos (o `lerInteiro` sozinho aceitaria "12a"). */
const SO_ALGARISMOS = /^[0-9]+$/

/**
 * Tipos de habilidade F4: o Evoluir no alto da leitura (é a única ação dela):
 * o destino ("Vira SUPER CAÇA AS BRUXAS!" ou "o efeito vira o da Evolução"),
 * o custo em SP opcional e o motivo quando não pode. A condição da Evolution
 * o app não confere: ela está no texto logo abaixo, e quem aperta decide.
 */
function EvoluirDaTecnica({ cartaoId, evolucao, evoluir }: { cartaoId: string; evolucao: EvolucaoNaTela; evoluir: EvoluirNaTela }) {
  const id = useId()
  const [custoTexto, setCustoTexto] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const limpo = custoTexto.trim()
  const custo = limpo === '' ? null : lerInteiro(limpo, CUSTO_MAX)
  const torto = limpo !== '' && (!SO_ALGARISMOS.test(limpo) || Number(limpo) > CUSTO_MAX)
  // REQUISITOS G: o "Um destes" e a caixa do grupo "Para evoluir", relidos a cada resposta.
  const [respostas, setRespostas] = useState<Readonly<Record<string, string | number>>>({})
  const perguntas = evoluir.perguntas?.(cartaoId, respostas) ?? []
  const deAgora = respostasDeAgora(perguntas, respostas)
  const faltaDasPerguntas = faltaResponder(perguntas, respostas)
  const motivo = torto ? `O custo é um número de 0 a ${CUSTO_MAX} (vazio = sem custo)` : (faltaDasPerguntas ?? evoluir.motivo(cartaoId, custo, deAgora))
  // REQUISITOS G: o mestre evolui mesmo assim quando o que impede é só o que falta dos requisitos.
  const falta = torto ? null : (evoluir.faltaDosRequisitos?.(cartaoId) ?? null)
  const forcavel = falta !== null && motivo === falta
  const destino = evolucao.para !== null ? `vira ${evolucao.para}` : evolucao.overload ? 'o efeito vira o da Evolução, como Overload' : 'o efeito vira o da Evolução'

  const enviar = (evento: FormEvent) => {
    evento.preventDefault()
    if (motivo !== null) {
      setErro(motivo)
      return
    }
    const saiu = evoluir.onEvoluir(cartaoId, custo, Object.keys(deAgora).length === 0 ? undefined : { respostas: deAgora })
    setErro(saiu ? null : 'Não evoluiu: sem conexão com o mestre, ou a regra recusou. Tente de novo.')
  }

  const forcarOEvoluir = () => {
    const saiu = evoluir.onEvoluir(cartaoId, custo, { forcarRequisitos: true })
    setErro(saiu ? null : 'Não evoluiu: sem conexão, ou a regra recusou (o custo normal continua valendo).')
  }

  return (
    <form className="bt-evoluir" onSubmit={enviar} aria-labelledby={`${id}-titulo`} noValidate>
      <p className="bt-evoluir__titulo" id={`${id}-titulo`}>
        Evoluir <span className="bt-evoluir__destino">· {destino}</span>
      </p>
      <PerguntasDosRequisitos
        idBase={id}
        nome="A evolução"
        perguntas={perguntas}
        respostas={respostas}
        onResponder={(chave, valor) => {
          setErro(null)
          setRespostas((antes) => ({ ...antes, [chave]: valor }))
        }}
      />
      <div className="bt-evoluir__linha">
        <label className="bt-evoluir__custo">
          <span>Custo SP</span>
          <input
            className="bt-num"
            inputMode="numeric"
            value={custoTexto}
            placeholder="0"
            aria-invalid={torto ? true : undefined}
            onChange={(evento) => {
              setErro(null)
              setCustoTexto(evento.target.value)
            }}
          />
        </label>
        <button type="submit" className="bt-botao bt-botao--evoluir" disabled={motivo !== null} aria-describedby={`${id}-nota`}>
          Evoluir
        </button>
      </div>
      <p className={motivo === null ? 'bt-evoluir__nota' : 'bt-evoluir__nota bt-evoluir__nota--motivo'} id={`${id}-nota`}>
        {motivo ?? (evolucao.condicoes === '' ? 'Só nesta batalha, sem gastar ação.' : 'Só nesta batalha, sem gastar ação. A condição está no texto: o app não confere.')}
      </p>
      {forcavel && (
        <div className="bt-forcar">
          <button type="button" className="bt-forcar__botao" onClick={forcarOEvoluir}>
            Evoluir mesmo assim
          </button>
          <p className="bt-forcar__nota">Só o mestre vê este botão. O registro anota o que faltava.</p>
        </div>
      )}
      {erro !== null && erro !== motivo && (
        <p className="bt-evoluir__nota bt-evoluir__nota--motivo" role="alert">
          {erro}
        </p>
      )}
    </form>
  )
}
