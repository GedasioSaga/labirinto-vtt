import { useEffect, useState } from 'react'
import type { PinItem, PinKind } from '../types/map'
import { ITEM_NAME_MAX_LENGTH, cleanItemName } from '../lib/items'
import type { FormaDoItem } from '../lib/itemNoMapa'
import type { LeverDoorOption } from '../lib/lever'
import type { PinAttachOption } from '../lib/pinAttach'
import { PIN_GLYPH, PIN_KIND_DO_NOVO_PINO, PIN_KIND_LABELS, PIN_LER_DE_PERTO_MAX, PIN_LER_DE_PERTO_MIN, isPinReadDistance } from '../lib/pins'
import { GatherControls, type GatherControlsProps } from './GatherControls'
import type { PinColecaoControlsProps } from './PinColecaoControls'
import { PinIconControls, type PinIconControlsProps } from './PinIconControls'
import type { PinLockControlsProps } from './PinLockControls'
import type { PinLojaControlsProps } from './PinLojaControls'
import type { MinigameControlsProps } from './MinigameControls'
import { PinControleArt, PinLeverArt, PinTravelArt } from './PinSymbolArt'
import type { CenarioDoPino } from '../cenario/catalogo'
import type { PinCabinControlsProps } from './PinCabinControls'
import type { PinTravelControlsProps } from './PinTravelControls'
import { ShowPinNowControls, type ShowPinNowControlsProps } from './ShowPinNowControls'
import { Toggle } from './Toggle'
import { Acoes, Botao } from './grimorio/Botao'
import { comModoDePegar, DadosDoItemNoMapa } from './ItemNoMapaControls'
import { NomeDoPreludio } from './livro/NomeDoPreludio'
import { itemComNomeDoMestre, nomeParaOMestre } from '../regras/nomeDoVerbete'

export interface PinControlsProps {
  kind: PinKind
  onKindChange: (kind: PinKind) => void
  /** `null` = nenhum pino selecionado: só o tipo do próximo aparece. */
  description: string | null
  onDescriptionChange: (description: string) => void
  /**
   * "Nome do local" do pino aberto: o rótulo ao lado dele no editor e na
   * lista "Pinos", e o título que o jogador vê no painel da revelação. Vazio
   * = sem nome. Ausente `onNomeChange` = sem o campo.
   */
  nome?: string
  onNomeChange?: (nome: string) => void
  /** Pino travado não se move no arrasto — continua clicável para destravar aqui. */
  locked: boolean
  onLockedChange: (locked: boolean) => void
  /** "Marco: todos veem": o pino chega a todo jogador, mesmo na névoa. */
  marco: boolean
  onMarcoChange: (marco: boolean) => void
  /** "Ler só de perto": casas até onde a ficha precisa chegar; `null` = lê de qualquer lugar. */
  lerDePerto: number | null
  onLerDePertoChange: (casas: number | null) => void
  image: string | null
  onChooseImage: () => void
  /** Imagem colada (Ctrl+V) ou solta arrastando na área do painel. */
  onImageBlob?: (blob: Blob) => void
  onClearImage: () => void
  /**
   * ANIMAÇÃO DO CENÁRIO do pino "!": a escolhida e quem grava. Ausente = sem a
   * seção (outros tipos de pino).
   */
  cenario?: { valor: CenarioDoPino | undefined; onChange: (cenario: CenarioDoPino | undefined, chave?: string) => void }
  onDelete: () => void
  /**
   * Pino de VIAGEM aberto no painel: para onde ele leva e como mudar isso.
   * `null` = não há pino de viagem aberto. `pinId` só reinicia a escolha de
   * "Leva a…" quando o painel passa a mostrar outro pino.
   */
  travel?: (PinTravelControlsProps & { pinId: string }) | null
  /**
   * "Reunir o grupo aqui", de QUALQUER tipo de pino aberto no painel. `null` =
   * sem sala (fora do app não há jogador para reunir). `pinId` fecha a lista
   * quando o painel passa a mostrar outro pino.
   */
  gather?: (GatherControlsProps & { pinId: string }) | null
  /**
   * ITEM PEGÁVEL do pino aberto ("!"/"?"): `value` `null` = pino que só se lê.
   * `onChange(null)` desliga. `null` no prop = sem pino aberto, ou pino de viagem.
   * `onTrocarForma` (ITEM NO MAPA): o pino de item vira estrela ou imagem no chão.
   */
  item?: { value: PinItem | null; onChange: (item: PinItem | null) => void; onTrocarForma?: (forma: FormaDoItem) => void } | null
  /**
   * PRESO À FICHA do pino de viagem aberto: `value` é o id da ficha que ele
   * acompanha (`null` = parado); `options`, as fichas desta cena.
   * `onChange(null)` solta. `null` no prop = sem pino aberto, ou pino "!"/"?".
   */
  attachment?: { value: string | null; options: readonly PinAttachOption[]; onChange: (tokenId: string | null) => void } | null
  /**
   * ALAVANCA aberta no painel: `value` é o id da porta ligada (`null` = solta);
   * `options`, as portas desta cena. `onPull` aciona dali (o mestre testa ou
   * opera na mesa); `pullBlocked` é o porquê de não dar (porta trancada), ou
   * `null`. `null` no prop = sem pino aberto, ou pino de outro tipo.
   */
  lever?: {
    /** A porta (o id dela) ou a água (`agua:` + o id, `ligacaoDaAlavanca`); `null` = solta. */
    value: string | null
    options: readonly LeverDoorOption[]
    /** As águas do mapa, depois das portas (`leverWaterOptions`). Ausente = só portas. */
    aguas?: readonly LeverDoorOption[]
    onChange: (wallId: string | null) => void
    onPull: () => void
    pullBlocked: string | null
  } | null
  /**
   * MINIGAME aberto no painel: o desafio de dança (quem desafia, música,
   * dificuldade, nota, porta, prêmio e consequência) e, com a sala aberta, o
   * "Chamar para dançar". `null` no prop = sem pino aberto, ou pino de outro tipo.
   */
  desafio?: MinigameControlsProps | null
  /**
   * O ícone do marcador, no MESMO bloco do tipo e logo abaixo dele: os dois
   * dizem o que aparece na cabeça do pino. `null` = não se aplica (pino de
   * viagem, que desenha a passagem).
   */
  iconChoice: PinIconControlsProps | null
  /**
   * "Só o círculo, sem haste" do pino ABERTO (`Pin.semHaste`), de qualquer
   * tipo: é do pino, não preferência do próximo. Ausente `onSemHasteChange` =
   * sem o controle (quem não grava a escolha não oferece o interruptor).
   */
  semHaste?: boolean
  onSemHasteChange?: (semHaste: boolean) => void
  /**
   * COR DA CABEÇA do pino aberto (`Pin.cor`, `#rrggbb`); `null` = o latão de
   * sempre. `onCorChange(null)` é "Cor padrão" (grava AUSENTE). Sem o
   * callback, sem o controle — a mesma regra do `semHaste`.
   */
  cor?: string | null
  onCorChange?: (cor: string | null) => void
  /**
   * TAMANHO do pino aberto (`Pin.escala`, 0,5 a 3); 1 = o de sempre.
   * `onEscalaChange(null)` é "Padrão" (grava AUSENTE). Sem o callback, sem o controle.
   */
  escala?: number
  onEscalaChange?: (escala: number | null) => void
  /**
   * FECHADURA COM SEGREDO do pino aberto no painel (qualquer tipo). `null` =
   * nenhum pino aberto: não há fechadura para editar.
   */
  lock?: PinLockControlsProps | null
  /**
   * COLEÇÃO DE PISTAS do pino aberto no painel (qualquer tipo). `null` =
   * nenhum pino aberto: não há peça para editar.
   */
  colecao?: PinColecaoControlsProps | null
  /**
   * LOJA COM PREÇOS do pino aberto ("!"/"?"). `null` = nenhum pino aberto.
   * `pinId` reinicia os campos ao trocar de pino.
   */
  loja?: (PinLojaControlsProps & { pinId: string }) | null
  /**
   * "Mostrar agora a…": abre o cartão deste pino na tela de um jogador. `null`
   * = não se oferece (sem sala, pino de viagem, alavanca ou oculto para
   * jogadores). `pinId` fecha a lista quando o painel passa a mostrar outro pino.
   */
  showNow?: (ShowPinNowControlsProps & { pinId: string }) | null
  /**
   * CABINE CONTÍNUA do pino aberto: a próxima parada ("!"/"?") ou o par em
   * outra cena (viagem), e o apito. `null` = sem pino aberto, ou chegada oculta.
   */
  cabin?: PinCabinControlsProps | null
}

/** Id fixo: só existe um pino aberto no painel por vez (o mesmo molde de `lb-pin-description`). */
const PRESO_ID = 'lb-pin-attach'
const PORTA_ID = 'lb-pin-lever-door'

/**
 * "Liga a": a lista nativa das portas desta cena e, depois delas, das águas
 * (pedido de 08/12/2026), no molde de "Preso à ficha". Uma alavanca move uma
 * coisa só: escolher a água solta a porta, e o contrário. Porta ou água
 * apagada depois de ligada não vira opção fantasma: a lista mostra "Nenhuma",
 * que é o que a alavanca faz — nada.
 */
export function PinLeverControls({ value, options, aguas = [], onChange, onPull, pullBlocked }: NonNullable<PinControlsProps['lever']>) {
  const atual = value !== null && (options.some((o) => o.id === value) || aguas.some((o) => o.id === value)) ? value : ''
  const semNada = options.length === 0 && aguas.length === 0
  const ligadaAAgua = aguas.some((o) => o.id === atual)
  const efeito = `${PORTA_ID}-efeito`
  const opcao = (option: LeverDoorOption) => (
    <option key={option.id} value={option.id}>
      {option.label}
    </option>
  )
  return (
    // A lista do grimório (o `sel` do protótipo), com o id de antes.
    <div className="gr-campo">
      <label className="gr-campo__rot" htmlFor={PORTA_ID}>
        Liga a
      </label>
      <select
        id={PORTA_ID}
        className="gr-entrada"
        value={atual}
        disabled={semNada}
        aria-describedby={efeito}
        onChange={(event) => onChange(event.target.value === '' ? null : event.target.value)}
      >
        <option value="">Nenhuma</option>
        {/* Sem água no mapa, a lista é a de sempre (só as portas, sem grupo). */}
        {aguas.length === 0 ? (
          options.map(opcao)
        ) : (
          <>
            {options.length > 0 && <optgroup label="Portas">{options.map(opcao)}</optgroup>}
            <optgroup label="Águas">{aguas.map(opcao)}</optgroup>
          </>
        )}
      </select>
      <span id={efeito} className="lb-label">
        {semNada
          ? 'Ponha uma porta ou uma água no mapa para ligar a alavanca.'
          : ligadaAAgua
            ? 'Puxar a alavanca sobe ou baixa esta água, mesmo em outra sala.'
            : atual === ''
              ? // O MUNDO QUE MUDA (volta 2): sem porta nem água, a ajuda fala do estado, não de uma porta que não existe.
                'Sem porta nem água. Para mudar um estado da aventura, use "Muda o estado" logo abaixo.'
              : 'Puxar a alavanca abre ou fecha esta porta, mesmo em outra sala.'}
      </span>
      {atual !== '' && (
        <>
          {/* O botão de latão da ficha do pino (fatia 12): é a ação da alavanca, não um ajuste. */}
          <Acoes>
            {/* O nome diz o que ele mexe: "Acionar agora" é só o da lista "Ao acionar", logo acima. */}
            <Botao variante="latao" tamanho="p" disabled={pullBlocked !== null} onClick={onPull}>
              {ligadaAAgua ? 'Mexer na água agora' : 'Mover a porta agora'}
            </Botao>
          </Acoes>
          {pullBlocked !== null && <span className="lb-label">{pullBlocked}</span>}
        </>
      )}
    </div>
  )
}

/**
 * "Preso à ficha": a lista nativa (setas, Enter, Esc e a letra inicial já vêm
 * do navegador). A ficha que saiu da cena não vira opção fantasma: a lista
 * mostra "Nenhuma", que é o que o pino faz — fica parado.
 */
export function PinAttachControls({ value, options, onChange }: NonNullable<PinControlsProps['attachment']>) {
  const atual = value !== null && options.some((o) => o.id === value) ? value : ''
  const semFicha = options.length === 0
  const efeito = `${PRESO_ID}-efeito`
  return (
    <div className="lb-field">
      <label className="lb-label" htmlFor={PRESO_ID}>
        Preso à ficha
      </label>
      <select
        id={PRESO_ID}
        className="lb-input"
        value={atual}
        disabled={semFicha}
        aria-describedby={efeito}
        onChange={(event) => onChange(event.target.value === '' ? null : event.target.value)}
      >
        <option value="">Nenhuma (fica parado)</option>
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.label}
          </option>
        ))}
      </select>
      <span id={efeito} className="lb-label">
        {semFicha
          ? 'Ponha uma ficha no mapa para prender o pino nela.'
          : 'O pino anda junto quando a ficha anda: navio, carroça, elevador.'}
      </span>
    </div>
  )
}

/** Nome que o item ganha ao ligar o interruptor: o mestre troca logo abaixo. */
export const NEW_ITEM_NAME = 'Item'

/**
 * "Item pegável": o interruptor diz se o jogador pode pegar; ligado, aparecem
 * o nome que vai para a mochila e se ele pega sem pedir ao mestre. O nome só
 * vale ao sair do campo (ou Enter): cada letra não vira um passo do desfazer.
 */
export function PinItemControls({
  value,
  onChange,
  onTrocarForma,
  embutido = false,
}: {
  value: PinItem | null
  onChange: (item: PinItem | null) => void
  onTrocarForma?: (forma: FormaDoItem) => void
  /** Dentro da ficha do recurso (fatia 12): sem o interruptor, que lá é o "Tirar do pino". */
  embutido?: boolean
}) {
  const nome = value === null ? '' : nomeParaOMestre(value)
  const [draft, setDraft] = useState(nome)
  useEffect(() => setDraft(nome), [nome])
  const commit = () => {
    if (value === null) return
    const limpo = cleanItemName(draft)
    // Nome apagado volta ao que era: item sem nome não é pegável, e sumiria calado.
    if (limpo === '' || limpo === nome) {
      setDraft(nome)
      return
    }
    onChange(itemComNomeDoMestre(value, limpo))
  }
  return (
    <>
      {!embutido && <Toggle label="Item pegável" checked={value !== null} onChange={(on) => onChange(on ? { nome: NEW_ITEM_NAME } : null)} />}
      {value !== null && (
        <>
          <input
            className="lb-input"
            type="text"
            aria-label="Nome do item"
            value={draft}
            maxLength={ITEM_NAME_MAX_LENGTH}
            onChange={(event) => setDraft(event.target.value)}
            onBlur={commit}
            onKeyDown={(event) => {
              if (event.key === 'Enter') commit()
            }}
          />
          <NomeDoPreludio verbeteId={value.doVerbete?.verbeteId} doItem={value.doVerbete} />
          <Toggle label="Pega sem pedir ao mestre" checked={value.livre === true} onChange={(livre) => onChange(comModoDePegar(value, livre))} />
          {/* PINO DE ITEM (entrega 5): o item que veio do acervo mostra a imagem, a pilha e a troca para estrela ou imagem no chão. */}
          {temDadosDoAcervo(value) && onTrocarForma !== undefined && (
            <DadosDoItemNoMapa item={value} forma="pino" onChange={onChange} onTrocarForma={onTrocarForma} />
          )}
        </>
      )}
    </>
  )
}

/** O item tem algo do acervo além do nome (o pino "!" de antes só tem o nome). */
function temDadosDoAcervo(item: PinItem): boolean {
  const { nome: _nome, livre: _livre, ...dados } = item
  return Object.values(dados).some((valor) => valor !== undefined)
}

/** A pastilha de cada tipo: a mesma cabeça que o pino tem no mapa. */
function KindMark({ kind }: { kind: PinKind }) {
  if (kind === 'viagem') {
    return (
      <span className="lb-pin-glyph lb-pin-glyph--viagem" aria-hidden="true">
        <PinTravelArt size={14} />
      </span>
    )
  }
  if (kind === 'alavanca') {
    return (
      <span className="lb-pin-glyph" aria-hidden="true">
        <PinLeverArt size={14} />
      </span>
    )
  }
  if (kind === 'minigame') {
    return (
      <span className="lb-pin-glyph" aria-hidden="true">
        <PinControleArt size={14} />
      </span>
    )
  }
  return (
    <span className="lb-pin-glyph" aria-hidden="true">
      {PIN_GLYPH[kind]}
    </span>
  )
}

/**
 * A ferramenta Pino armada, sem pino aberto: o TIPO e, no marcador, o ícone —
 * a preferência do próximo pino, do mesmo jeito que `DoorKindControls` mostra
 * o tipo da próxima porta. O pino aberto tem a ficha própria
 * (`livro/FichaDoPino.tsx`, fatia 12 do design consolidado), que reusa os
 * controles exportados daqui; `PinControlsProps` continua sendo o que o painel
 * recebe do pino (`description: null` = nenhum pino aberto).
 *
 * O título é "Pino", o nome do botão da barra (caça de 12/11/2026, E20: um
 * nome só para a mesma coisa; antes era "Ponto de interesse"). Título e botão
 * têm papéis diferentes (`heading` e `button`). O de viagem é "Pino de viagem".
 *
 * O tipo vem em LINHAS, não em colunas: são cinco opções, e colunas na largura
 * do rail dariam 60 px a cada rótulo — "Interrogação" mede 68.
 */
export function PinControls({ kind, onKindChange, iconChoice }: PinControlsProps) {
  const viagem = kind === 'viagem'
  const alavanca = kind === 'alavanca'
  const minigame = kind === 'minigame'
  return (
    <section className="lb-section">
      <h2 className="lb-eyebrow">{viagem ? 'Pino de viagem' : alavanca ? 'Alavanca' : minigame ? 'Minigame' : 'Pino'}</h2>
      <div className="lb-seg lb-seg--rows" role="radiogroup" aria-label="Tipo do pino">
        {PIN_KIND_DO_NOVO_PINO.map((option) => (
          <button
            key={option}
            type="button"
            role="radio"
            aria-checked={kind === option}
            className="lb-seg__option"
            onClick={() => onKindChange(option)}
          >
            <KindMark kind={option} />
            {PIN_KIND_LABELS[option]}
          </button>
        ))}
      </div>
      {!viagem && iconChoice !== null && <PinIconControls {...iconChoice} glyph={PIN_GLYPH[kind]} />}
      {viagem && <span className="lb-label">Crave o pino; no painel dele você escolhe para onde ele leva.</span>}
      {alavanca && <span className="lb-label">Crave a alavanca; no painel dela você escolhe a porta que ela abre.</span>}
      {minigame && <span className="lb-label">Crave o pino; no painel dele você escolhe o jogo (dança ou pesca) e monta o desafio.</span>}
    </section>
  )
}

type PinReachControlsProps = Pick<PinControlsProps, 'marco' | 'onMarcoChange' | 'lerDePerto' | 'onLerDePertoChange'>

/**
 * "Marco: todos veem" e "Ler só de perto: N casas". O campo de casas guarda um
 * RASCUNHO enquanto o mestre digita: apagar o "2" para escrever "3" passa por
 * um campo vazio, e o pino não pode perder o "só de perto" nesse meio. Só
 * número inteiro na faixa chega ao pino; o rascunho some ao sair do campo.
 */
export function PinReachControls({ marco, onMarcoChange, lerDePerto, onLerDePertoChange }: PinReachControlsProps) {
  const [rascunho, setRascunho] = useState<string | null>(null)
  return (
    <>
      <Toggle label="Marco: todos veem" checked={marco} onChange={onMarcoChange} describedBy="lb-pin-marco-hint" />
      <span id="lb-pin-marco-hint" className="lb-label">
        Aparece para todos os jogadores, mesmo na névoa. O que está em volta continua escondido.
      </span>
      <Toggle
        label="Ler só de perto"
        checked={lerDePerto !== null}
        onChange={(checked) => onLerDePertoChange(checked ? PIN_LER_DE_PERTO_MIN : null)}
        describedBy="lb-pin-perto-hint"
      />
      {lerDePerto !== null && (
        <div className="lb-field">
          <label className="lb-label" htmlFor="lb-pin-ler-de-perto">
            Casas
          </label>
          <input
            id="lb-pin-ler-de-perto"
            className="lb-input"
            type="number"
            min={PIN_LER_DE_PERTO_MIN}
            max={PIN_LER_DE_PERTO_MAX}
            step={1}
            value={rascunho ?? String(lerDePerto)}
            aria-describedby="lb-pin-perto-hint"
            onChange={(event) => {
              const texto = event.target.value
              setRascunho(texto)
              const casas = Number(texto)
              if (texto.trim() !== '' && isPinReadDistance(casas)) onLerDePertoChange(casas)
            }}
            onBlur={() => setRascunho(null)}
          />
        </div>
      )}
      <span id="lb-pin-perto-hint" className="lb-label">
        {lerDePerto === null
          ? 'Longe, o jogador vê o pino e lê "Chegue mais perto para ler".'
          : `Só quem estiver a ${lerDePerto} ${lerDePerto === 1 ? 'casa' : 'casas'} e enxergando o pino lê o texto e vê a imagem.`}
      </span>
    </>
  )
}

/** A chave é o pino: a lista de reunião aberta num pino não reaparece aberta em outro. */
export function GatherControlsFor({ gather }: { gather: GatherControlsProps & { pinId: string } }) {
  const { pinId, ...props } = gather
  return <GatherControls key={pinId} {...props} />
}

/** A chave é o pino: a lista "Mostrar agora a…" aberta num pino não reaparece aberta em outro. */
export function ShowPinNowControlsFor({ showNow }: { showNow: ShowPinNowControlsProps & { pinId: string } }) {
  const { pinId, ...props } = showNow
  return <ShowPinNowControls key={pinId} {...props} />
}
