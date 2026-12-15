import { useId, useState, type ReactNode } from 'react'
import type { PinPassage, StairDirection, StairShape } from '../types/map'
import type { FeitioDaEscada } from '../types/mapa/escadas'
import { stairSizePresetForStepWidth, stairStepWidthForPreset, type StairSizePreset } from '../lib/stairs'
import { PIN_PASSAGE_LABELS, PIN_PASSAGE_ORDER } from '../lib/pins'
import { floorSideOf, type StairTravelProps } from '../lib/stairTravel'
import { travelSceneLabel } from '../lib/pinTravel'
import { STAIR_MAX_LENGTH_CELLS, STAIR_MAX_WIDTH_CELLS, STAIR_MIN_CELLS } from '../lib/stairCurve'
import { Acoes, Botao } from './grimorio/Botao'
import { CampoFaixa } from './grimorio/CampoFaixa'
import { CampoNum } from './grimorio/CampoNum'
import { CampoSeg, type OpcaoDoSeg } from './grimorio/CampoSeg'
import { AcabamentoDaEscada, type AcabamentoDaEscadaProps } from './AcabamentoDaEscada'
import { Toggle } from './Toggle'
import { ROTULO_TRAZER_PAREDES, useAndarNovoStore } from '../stores/andarNovoStore'

export type { StairTravelProps }

export interface StairControlsProps {
  direction: StairDirection
  onDirectionChange: (direction: StairDirection) => void
  /** Forma da escada SELECIONADA ("Reta", "Em L", "Em U" / "Espiral"). */
  shape: StairShape
  onShapeChange: (shape: StairShape) => void
  /** `stepWidth` (largura do lance, px de mundo) da escada SELECIONADA. */
  stepWidth: number
  onStepWidthChange: (stepWidth: number) => void
  /** `map.grid` do mapa atual — só para calcular os 3 presets relativos à
   *  célula (ver STAIR_SIZE_PRESET_RATIO em lib/stairs.ts). Não editável
   *  aqui: é propriedade do mapa, não da escada. */
  grid: number
  /**
   * "Leva a…" (`stairTravelPanel`). `null` = mapa solto, sem outro andar: a
   * seção não aparece. OBRIGATÓRIO de propósito: quem monta o painel da escada
   * não pode esquecer a ligação e sumir com a seção sem o compilador ver.
   */
  travel: StairTravelProps | null
  /**
   * Comprimento e curva da escada SELECIONADA (pedido de 10/10/2026). Ausente
   * = sem os campos (quem monta o painel sem essa ligação); a largura em casas
   * aparece sempre, porque `stepWidth` já é prop.
   */
  tamanho?: StairTamanhoProps
  /**
   * Giro da escada SELECIONADA (pedido de 12/11/2026: "uma vez que eu coloco a
   * escada não da para colocar trocar para vertical e horizontal"). Ausente =
   * sem o campo (quem monta o painel sem essa ligação).
   */
  giro?: StairGiroProps
  /**
   * Material da escada SELECIONADA (pedido de 16/11/2026: "a opção da escada
   * ter textura que nem a parede"). Ausente = sem o campo (quem monta o painel
   * sem essa ligação).
   */
  acabamento?: AcabamentoDaEscadaProps
  /**
   * ESCADA DE BUEIRO (mecânica 3a, 14/12/2026): o "Feitio" que a ficha da
   * escada mostra no essencial (`livro/FichaDaEscada.tsx`). Ausente = sem o
   * campo (quem monta o painel sem essa ligação). Com o bueiro ligado, o
   * Comprimento, a Curva e o Acabamento ficam cinza (`SoNaEscada`).
   */
  feitio?: StairFeitioProps
}

/**
 * O que só vale na escada de lance (Comprimento, Curva, Acabamento): com o
 * bueiro ligado, fica cinza e desativado de verdade (o `fieldset` desliga cada
 * controle de dentro, e o Tab pula), em vez de sumir: o mestre vê o que volta
 * ao escolher Escada. Sem o bueiro, os filhos como sempre, sem caixa a mais.
 */
function SoNaEscada({ bueiro, children }: { bueiro: boolean; children: ReactNode }) {
  if (!bueiro) return <>{children}</>
  return (
    <fieldset className="lb-escada-so-na-escada" disabled>
      {children}
    </fieldset>
  )
}

export interface StairFeitioProps {
  /** A escada se desenha como bueiro hoje (`ehEscadaDeBueiro`: o feitio e a forma reta). */
  bueiro: boolean
  /** `'bueiro'` liga (e volta a escada à reta); `null` desliga. Um Ctrl+Z por clique (`setStairFeitio`). */
  onChange: (feitio: FeitioDaEscada | null) => void
}

export interface StairGiroProps {
  /** Ângulo do primeiro lance em graus, em (−180°, 180°] (`lib/stairRotation.ts`, `stairRotationOf`). */
  degrees: number
  /** Gira a escada `delta` graus (horário) em volta do centro dela. Um Ctrl+Z por chamada. */
  onRotate: (delta: number) => void
}

export interface StairTamanhoProps {
  /** Comprimento de ponta a ponta, em px de mundo (`lib/stairCurve.ts`, `stairLength`). Na espiral, o diâmetro. */
  length: number
  onLengthChange: (length: number) => void
  /**
   * Volta da escada em graus (com o sinal da flecha) e o maior valor que esta
   * escada aguenta (`stairMaxTurnDegrees`). `null` = forma que não curva: L,
   * dupla e espiral.
   */
  curve: { degrees: number; maxDegrees: number } | null
  onCurveChange: (degrees: number) => void
}

/** − e + andam meia casa: as larguras de Pequena, Média e Grande caem nesse passo. */
const PASSO_CASAS = 0.5

/** "4", "4,5", "0,25": casas com vírgula e no máximo duas casas decimais (a alça mexe sem grade). */
const DECIMAIS_DAS_CASAS = 2

interface CampoEmCasasProps {
  id: string
  /** O que se lê acima do campo: "Comprimento", "Largura", "Diâmetro". */
  rotulo: string
  /** O nome nos botões para quem não vê: "o comprimento" → "Aumentar o comprimento". */
  nome: string
  px: number
  grid: number
  maxCasas: number
  onTrocar: (px: number) => void
}

/**
 * Um tamanho da escada em CASAS, no número do Grimório (− e + em volta do
 * miolo). − e + andam meia casa; fora do passo (a alça mexeu sem grade) caem
 * primeiro na meia casa mais perto. O número digitado vale no Enter ou ao sair
 * do campo; Esc desfaz o que foi digitado, e texto que não é número volta ao
 * valor sem gravar nada. Teclado decimal: no celular aparece a vírgula.
 */
function CampoEmCasas({ id, rotulo, nome, px, grid, maxCasas, onTrocar }: CampoEmCasasProps) {
  const casas = px / grid
  return (
    <CampoNum
      id={id}
      rotulo={rotulo}
      nome={nome}
      unidade={casas === 1 ? 'casa' : 'casas'}
      valor={casas}
      min={STAIR_MIN_CELLS}
      max={maxCasas}
      passo={PASSO_CASAS}
      decimais={DECIMAIS_DAS_CASAS}
      onChange={(novas) => onTrocar(novas * grid)}
    />
  )
}

const leituraDaCurva = (graus: number): string => (graus === 0 ? 'Reta' : `${Math.abs(graus)}°`)
const falaDaCurva = (graus: number): string => (graus === 0 ? 'reta' : `${Math.abs(graus)} graus`)

/**
 * A curva da escada reta: deslizante de −máximo a +máximo em graus de volta,
 * 0 no meio = reta. Os dois lados são os dois lados para onde ela dobra — o
 * mesmo que puxar a alça do meio no mapa. "Endireitar" volta ao zero sem
 * precisar acertar o meio do deslizante.
 */
function CampoDeCurva({ degrees, maxDegrees, onCurveChange }: { degrees: number; maxDegrees: number; onCurveChange: (degrees: number) => void }) {
  const maximo = Math.max(0, Math.floor(maxDegrees))
  const valor = Math.max(-maximo, Math.min(maximo, Math.round(degrees)))
  return (
    <>
      <CampoFaixa
        id="lb-stair-curve"
        rotulo="Curva"
        valor={valor}
        min={-maximo}
        max={maximo}
        desativado={maximo === 0}
        formatar={leituraDaCurva}
        falar={falaDaCurva}
        onChange={onCurveChange}
      />
      {valor !== 0 && (
        <Acoes>
          <Botao tamanho="p" onClick={() => onCurveChange(0)}>
            Endireitar
          </Botao>
        </Acoes>
      )}
    </>
  )
}

/** O "Girar 90°": deitada vira em pé, e em pé vira deitada. */
const QUARTO_DE_VOLTA = 90
/** Folga do campo: o ângulo mostrado fica em (−180°, 180°], então − e + nunca travam no limite. */
const LIMITE_DO_CAMPO_DE_GIRO = 360

/**
 * A Rotação da escada: o ângulo do lance em graus inteiros, com − e + de um
 * grau (a mesma trava da bolinha de girar no mapa), e o "Girar 90°" que troca
 * deitada por em pé num clique. O número digitado vale como ângulo final: a
 * escada gira o que falta para chegar nele.
 */
function CampoDeGiro({ degrees, onRotate }: StairGiroProps) {
  return (
    <>
      <CampoNum
        id="lb-stair-rotation"
        rotulo="Rotação"
        nome="a rotação"
        unidade="°"
        valor={degrees}
        min={-LIMITE_DO_CAMPO_DE_GIRO}
        max={LIMITE_DO_CAMPO_DE_GIRO}
        decimais={0}
        onChange={(novo) => onRotate(novo - degrees)}
      />
      <Acoes>
        <Botao tamanho="p" onClick={() => onRotate(QUARTO_DE_VOLTA)}>
          Girar 90°
        </Botao>
      </Acoes>
    </>
  )
}

const LEVA_A_ID = 'lb-stair-leva-a'

const PRESET_ORDER: StairSizePreset[] = ['small', 'medium', 'large']

const DIRECTION_ORDER: StairDirection[] = ['up', 'down']

const DIRECTION_LABELS: Record<StairDirection, string> = {
  up: 'Sobe',
  down: 'Desce',
}

const PRESET_LABELS: Record<StairSizePreset, string> = {
  small: 'Pequena',
  medium: 'Média',
  large: 'Grande',
}

/** As formas na ordem do mais simples ao mais enrolado. 'l' e 'double' são a escadaria de dois lances (lote de 15/11/2026). */
const SHAPE_ORDER = ['straight', 'l', 'double', 'spiral'] as const satisfies readonly StairShape[]

const SHAPE_LABELS: Record<(typeof SHAPE_ORDER)[number], string> = {
  straight: 'Reta',
  l: 'Em L',
  double: 'Em U',
  spiral: 'Espiral',
}

/** Degraus da miniatura da forma, de baixo para cima: o mesmo ritmo nos lances da reta, da L e da U. */
const SHAPE_ART_TREADS = [19, 15.5, 12]

/** Raios da espiral na miniatura, em graus de tela (y para baixo), da boca embaixo até o patamar. */
const SHAPE_ART_SPIRAL_DEGREES = [90, 135, 180, 225, 270, 315]

/**
 * Miniatura da forma, vista de cima como o mapa desenha (`pixi/drawStairs.ts`):
 * o contorno da escada, os degraus dos lances e o patamar como o trecho sem
 * degrau. A reta sobe para o patamar no alto; a L dobra num patamar quadrado; a
 * U volta lado a lado depois do patamar que atravessa os dois lances; a
 * espiral tem os raios em volta do poste e o quarto vazio do patamar. Mesma
 * família de contorno de `icons.tsx` e de `StairDirectionArt`: cor do texto,
 * traço de 1,6 no viewBox de 24.
 */
function StairShapeArt({ shape }: { shape: (typeof SHAPE_ORDER)[number] }) {
  const horizontal = (x1: number, x2: number) => SHAPE_ART_TREADS.map((y) => `M${x1} ${y}H${x2}`).join('')
  let desenho: ReactNode
  switch (shape) {
    case 'straight':
      desenho = (
        <>
          <rect x="8.5" y="2.5" width="7" height="19" rx="1" />
          <path d={horizontal(8.5, 15.5)} />
        </>
      )
      break
    case 'l':
      desenho = (
        <>
          <path d="M2.5 21.5V2.5H21.5V9.5H9.5V21.5Z" />
          {/* O segundo lance espelha o primeiro na diagonal: o degrau a N do patamar fica a N dele. */}
          <path d={horizontal(2.5, 9.5) + SHAPE_ART_TREADS.map((x) => `M${x} 2.5V9.5`).join('')} />
        </>
      )
      break
    case 'double':
      desenho = (
        <>
          <rect x="3.5" y="2.5" width="17" height="19" rx="1" />
          {/* Os degraus param antes da divisa: de longe, duas colunas de lance, e não uma grade. */}
          <path d={`M12 21.5V9.5${horizontal(3.5, 10)}${horizontal(14, 20.5)}`} />
        </>
      )
      break
    case 'spiral':
      desenho = (
        <>
          <circle cx="12" cy="12" r="9.5" />
          <circle cx="12" cy="12" r="2" />
          <path
            d={SHAPE_ART_SPIRAL_DEGREES.map((graus) => {
              const angulo = (graus * Math.PI) / 180
              const ponto = (raio: number) => `${(12 + Math.cos(angulo) * raio).toFixed(2)} ${(12 + Math.sin(angulo) * raio).toFixed(2)}`
              return `M${ponto(2)}L${ponto(9.5)}`
            }).join('')}
          />
        </>
      )
      break
  }
  return (
    <svg
      className="lb-escada-forma"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {desenho}
    </svg>
  )
}

/** Largura do viewBox da miniatura; a altura é 24, a mesma dos ícones da barra, desenhada a 18 px. */
const ART_VIEWBOX_WIDTH = 48

/** Placa deitada, centrada no viewBox (41 x 13): "Desce" espelha só os degraus. */
const ART_PLATE = { x: 3.5, y: 5.5, width: 41, height: 13 }

/** 4 unidades = 3 px a 18 px, o vão em que o mapa ainda desenha degrau (`MIN_TREAD_GAP_SCREEN_PX`). */
const ART_TREAD_PITCH = 4

/** Sete degraus deixam 13 unidades de patamar: quadrado, como no mapa, e mais que o triplo do vão. */
const ART_TREAD_COUNT = 7

/** Degraus de "Sobe", do pé para o topo: o primeiro a um vão da borda esquerda da placa. */
const ART_TREADS_UP = Array.from({ length: ART_TREAD_COUNT }, (_, i) => ART_PLATE.x + (i + 1) * ART_TREAD_PITCH)

/**
 * Miniatura do lance como o mapa desenha (`pixi/stairFlight.ts`): placa de
 * moldura fina, muitos degraus finos de trilho a trilho e o patamar quadrado
 * marcando o topo. No mapa o patamar é chapado; aqui é o trecho da placa sem
 * degrau, porque a miniatura segue a família de contorno de `icons.tsx` (cor
 * do texto, traço de 1,6 no viewBox de altura 24 desenhado a 18 px = 1,2 px, o
 * mesmo da barra). "Sobe" põe o patamar na ponta do arrasto (direita), "Desce"
 * no começo (esquerda): o mesmo desenho espelhado, que é o que o mestre precisa
 * reconhecer no mapa sem abrir painel nenhum.
 *
 * Longa e cheia de degraus de propósito: numa placa curta com três ou quatro
 * barras e um vão vazio na ponta, o olho lê bateria, não escada. Esquemática
 * também de propósito: sempre deitada, enquanto o lance no mapa segue o arrasto
 * (vertical, diagonal). O que ela ensina é a leitura — o patamar é o alto —,
 * não a orientação daquela escada. Os degraus ficam com passo igual porque o
 * aperto de perspectiva do mapa (`STAIR_PERSPECTIVE_RATIO`) poria o vão do pé
 * abaixo dos 3 px, e o patamar já diz sozinho onde é o topo. Mesmo padrão de
 * `GridShapePicker`: o controle mostra o que controla.
 */
function StairDirectionArt({ direction }: { direction: StairDirection }) {
  const treads = direction === 'up' ? ART_TREADS_UP : ART_TREADS_UP.map((x) => ART_VIEWBOX_WIDTH - x)
  const railTop = ART_PLATE.y
  const railBottom = ART_PLATE.y + ART_PLATE.height
  return (
    <svg
      className="lb-escada-placa"
      width="36"
      height="18"
      viewBox={`0 0 ${ART_VIEWBOX_WIDTH} 24`}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <rect x={ART_PLATE.x} y={railTop} width={ART_PLATE.width} height={ART_PLATE.height} rx="1" />
      <path d={treads.map((x) => `M${x} ${railTop}V${railBottom}`).join('')} />
    </svg>
  )
}

const OPCOES_DO_SENTIDO: readonly OpcaoDoSeg<StairDirection>[] = DIRECTION_ORDER.map((sentido) => ({
  valor: sentido,
  rotulo: DIRECTION_LABELS[sentido],
  icone: <StairDirectionArt direction={sentido} />,
}))

const OPCOES_DA_FORMA: readonly OpcaoDoSeg<StairShape>[] = SHAPE_ORDER.map((forma) => ({
  valor: forma,
  rotulo: SHAPE_LABELS[forma],
  icone: <StairShapeArt shape={forma} />,
}))

const OPCOES_DO_TAMANHO: readonly OpcaoDoSeg<StairSizePreset>[] = PRESET_ORDER.map((preset) => ({ valor: preset, rotulo: PRESET_LABELS[preset] }))

/**
 * "Leva a…" da escada. Escolher o andar LIGA na hora: nasce lá a escada par
 * ("Desce" para quem sobe), e nenhum pino aparece em nenhuma das duas cenas.
 * O modo vem antes de ligar — a escada já nasce livre, se o mestre quiser —
 * e, ligada, troca direto no pino dela, com desfazer.
 */
function StairTravelSection({
  scenes,
  linkedSceneId,
  passage,
  onLink,
  onUnlink,
  onPassageChange,
  temPredio,
  onCreateFloor,
  direction,
}: StairTravelProps & { direction: StairDirection }) {
  // Sem ligação, o modo é só a escolha para a ligação que vem: não há pino
  // onde gravar ainda. "Pede ao mestre" é o de sempre, como no pino de viagem.
  const [pendingPassage, setPendingPassage] = useState<PinPassage>('pede')
  const linked = linkedSceneId !== null
  const currentPassage = linked ? passage : pendingPassage
  // "Trazer as paredes do prédio" (07/12/2026): segue o padrão das Configurações
  // do mapa até o mestre mexer aqui; a escolha daqui vale só para este botão.
  const trazerParedesPadrao = useAndarNovoStore((state) => state.trazerParedes)
  const [trazerParedesEscolhido, setTrazerParedes] = useState<boolean | null>(null)
  const trazerParedes = temPredio && (trazerParedesEscolhido ?? trazerParedesPadrao)
  const ajudaDoAndarId = useId()

  return (
    <>
      <div className="lb-field">
        <label className="lb-label" htmlFor={LEVA_A_ID}>
          Leva a
        </label>
        <select
          id={LEVA_A_ID}
          className="lb-input"
          value={linkedSceneId ?? ''}
          onChange={(event) => {
            const sceneId = event.target.value
            if (sceneId === '') onUnlink()
            else onLink(sceneId, currentPassage)
          }}
        >
          <option value="">Nenhum outro andar</option>
          {scenes.map((scene) => (
            <option key={scene.id} value={scene.id} disabled={!scene.available}>
              {scene.available ? travelSceneLabel(scene) : `${travelSceneLabel(scene)} (não abriu)`}
            </option>
          ))}
        </select>
      </div>
      <div className="lb-field">
        <span className="lb-label">Passagem</span>
        <div className="lb-seg" role="radiogroup" aria-label="Passagem da escada">
          {PIN_PASSAGE_ORDER.map((option) => (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={currentPassage === option}
              className="lb-seg__option"
              onClick={() => (linked ? onPassageChange(option) : setPendingPassage(option))}
            >
              {PIN_PASSAGE_LABELS[option]}
            </button>
          ))}
        </div>
        {linked && <p className="lb-field__hint">O jogador toca a escada e lê “Subir” ou “Descer” — nunca o nome do andar.</p>}
      </div>
      {/* Sem ligação ainda: o andar que falta nasce daqui, já ligado, com o
          modo escolhido acima. Escada que sobe cria o de cima; que desce, o de baixo. */}
      {!linked && (
        <div className="lb-field">
          {/* Escada fora de prédio não tem parede para trazer: a escolha não aparece. */}
          {temPredio && (
            <Toggle label={ROTULO_TRAZER_PAREDES} checked={trazerParedes} describedBy={ajudaDoAndarId} onChange={setTrazerParedes} />
          )}
          <button type="button" className="lb-btn lb-btn--block" onClick={() => onCreateFloor(currentPassage, trazerParedes)}>
            Criar andar de {floorSideOf(direction)}
          </button>
          <p id={ajudaDoAndarId} className="lb-field__hint">
            {trazerParedes
              ? 'Copia a grade deste andar e a parede externa do prédio, e põe a escada par no mesmo ponto.'
              : 'Copia a grade deste andar e põe a escada par no mesmo ponto.'}
          </p>
        </div>
      )}
    </>
  )
}

/**
 * Sentido de subida e largura do lance (`stepWidth`) da escada SELECIONADA.
 *
 * `stepWidth` ganhou controle nesta rodada (F4, N1 "escada pequena média
 * grande") — a rodada anterior (F2) omitia de propósito, ver
 * docs/PLANO-FASES.md §3. Dois jeitos de editar o mesmo valor: 3 presets
 * P/M/G (múltiplos de `grid`, critério em lib/stairs.ts) para o caso comum,
 * mais um campo numérico fino para quem quiser um valor entre eles — mesmo
 * padrão de dois controles pro mesmo eixo que `PolygonSidesControls` (slider)
 * versus a setinha de variantes (presets curados) usa para `polygonSides`.
 *
 * Ao contrário de WallStyleControls, não existe (ainda) uma preferência
 * "próxima escada" para `stepWidth` aqui dentro — este componente só edita a
 * entidade JÁ SELECIONADA: `selectedStair.stepWidth`/`(w) =>
 * setStairStepWidth(selectedStair.id, w)`. A preferência de sessão para a
 * PRÓXIMA escada (mesma classe de `wallKind`/`polygonSides`) é o que a
 * setinha de variantes da Toolbar edita — ver CONTRATO do agente.
 */
export function StairControls({
  direction,
  onDirectionChange,
  shape,
  onShapeChange,
  stepWidth,
  onStepWidthChange,
  grid,
  travel,
  tamanho,
  giro,
  acabamento,
  feitio,
  parte,
}: StairControlsProps & {
  /**
   * Na ficha da escada (fatia 16b): `'essencial'` é o Sentido, a Forma, o
   * Tamanho e os números; `'destino'`, o "Leva a" da aventura. Ausente, a
   * seção inteira com o título, como antes.
   */
  parte?: 'essencial' | 'destino'
}) {
  if (parte === 'destino') return travel === null ? null : <StairTravelSection {...travel} direction={direction} />
  const bueiro = feitio?.bueiro === true

  /* Os campos na gramática do Grimório (fatia 17'): seg, número e deslizante.
     Na ficha eles moram direto no cartão do essencial, com o respiro dele;
     sem `parte`, dentro da seção com título, como antes. */
  const campos = (
    <>
      {/* Segmento Sobe | Desce (auditoria 14/09): o toggle "Sobe (desmarcado =
          desce)" pedia para ler a regra antes de clicar. A miniatura é a placa
          que vai para o mapa, com o patamar no topo (28/09; antes era um galão
          que se lia como seta): a escolha e o resultado na mesma tela. */}
      <CampoSeg rotulo="Sentido" nomeAcessivel="Sentido da escada" opcoes={OPCOES_DO_SENTIDO} valor={direction} onChange={onDirectionChange} />
      {/* Quatro formas não cabem em linha na página de 262 px sem cortar o nome: em grade, a miniatura vai em cima
          do nome, como o Modelo do telhado, e a página mais larga põe as quatro lado a lado. */}
      <CampoSeg rotulo="Forma" nomeAcessivel="Forma da escada" opcoes={OPCOES_DA_FORMA} valor={shape} onChange={onShapeChange} forma="grade" />

      {/* A espiral tem o tamanho do círculo (o arrasto é o diâmetro): a largura
          do lance não muda nada nela, então o controle sai em vez de mentir. */}
      {shape !== 'spiral' && (
        <>
          <CampoSeg
            rotulo="Tamanho"
            nomeAcessivel="Tamanho da escada"
            opcoes={OPCOES_DO_TAMANHO}
            valor={stairSizePresetForStepWidth(stepWidth, grid)}
            onChange={(preset) => onStepWidthChange(stairStepWidthForPreset(preset, grid))}
          />

          {/* Comprimento, largura e curva (pedido de 10/10/2026): os mesmos
              números que as alças do mapa mudam, em casas. A largura era em
              px; em casas ela fala a língua do mapa e dos presets acima. */}
          {tamanho !== undefined && (
            <SoNaEscada bueiro={bueiro}>
              <CampoEmCasas
                id="lb-stair-length"
                rotulo="Comprimento"
                nome="o comprimento"
                px={tamanho.length}
                grid={grid}
                maxCasas={STAIR_MAX_LENGTH_CELLS}
                onTrocar={tamanho.onLengthChange}
              />
            </SoNaEscada>
          )}
          <CampoEmCasas
            id="lb-stair-step-width"
            rotulo="Largura"
            nome="a largura"
            px={stepWidth}
            grid={grid}
            maxCasas={STAIR_MAX_WIDTH_CELLS}
            onTrocar={onStepWidthChange}
          />
          {tamanho?.curve != null && (
            <SoNaEscada bueiro={bueiro}>
              <CampoDeCurva degrees={tamanho.curve.degrees} maxDegrees={tamanho.curve.maxDegrees} onCurveChange={tamanho.onCurveChange} />
            </SoNaEscada>
          )}
          {bueiro && (
            <p className="lb-field__hint lb-escada-so-na-escada__dica">
              O bueiro não curva nem troca o acabamento: para curvar, volte a Escada no Feitio.
            </p>
          )}
        </>
      )}

      {/* Espiral: o arrasto é o diâmetro do círculo, e é ele que dá o tamanho. */}
      {shape === 'spiral' && tamanho !== undefined && (
        <CampoEmCasas
          id="lb-stair-length"
          rotulo="Diâmetro"
          nome="o diâmetro"
          px={tamanho.length}
          grid={grid}
          maxCasas={STAIR_MAX_LENGTH_CELLS}
          onTrocar={tamanho.onLengthChange}
        />
      )}

      {/* Rotação (pedido de 12/11/2026): na reta e na espiral, onde girar leva a boca pela volta do círculo. */}
      {giro !== undefined && <CampoDeGiro {...giro} />}

      {/* Material (16/11/2026): por último, porque é acabamento; Sentido, Forma e tamanho dizem o que a escada é. */}
      {acabamento !== undefined && (
        <SoNaEscada bueiro={bueiro}>
          <AcabamentoDaEscada {...acabamento} />
        </SoNaEscada>
      )}
    </>
  )
  if (parte === 'essencial') return campos

  return (
    <section className="lb-section">
      <h2 className="lb-eyebrow">Escada</h2>
      {campos}
      {travel !== null && <StairTravelSection {...travel} direction={direction} />}
    </section>
  )
}
