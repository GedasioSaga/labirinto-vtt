import type { ReactNode } from 'react'
import type { FeitioDaParede, MaterialDaParede, Wall, WallThicknessPreset } from '../types/map'
import {
  WALL_COLOR,
  WALL_WIDTH_WORLD_MAX,
  WALL_WIDTH_WORLD_MIN,
  wallWorldWidth,
  type WallLineStyle,
  type WallThickness,
} from '../pixi/drawWalls'
import { Toggle } from './Toggle'
import { MotivoDeEstarParado } from './controleParado/ControleParado'
import { CampoDeCorComPipeta } from './CampoDeCorComPipeta'
import { AmostraDoMaterial } from './AmostraDoMaterial'
import { materiaisParaEscolher, materialDoCatalogo } from '../texturas/paredes/catalogo'
import { espessuraDoMaterial } from '../pixi/paredesComMaterial'
import { JanelaDePertoControls, type JanelaDePertoControlsProps } from './luzViva/JanelaDePertoControls'
import './TexturasControls.css'

/** Mesmo padrão de `LineCapControls.tsx`/`GridControls.tsx` (`LINE_STYLES`):
 *  array explícito de opções, não `Object.keys` (que tiparia `string[]`). */
const THICKNESS_OPTIONS: Array<{ value: WallThicknessPreset; label: string }> = [
  { value: 'thin', label: 'Fina' },
  { value: 'medium', label: 'Média' },
  { value: 'thick', label: 'Grossa' },
]

/** Um único controle montado por vez no painel — id fixo, como o
 *  `lb-region-strokewidth` de `RegionStyleControls`. */
const WALL_WIDTH_INPUT_ID = 'lb-wall-thickness'

/** A frase do limite do ajuste fino, que o campo "Espessura" explica sob demanda. */
const WALL_WIDTH_HINT_ID = 'lb-wall-thickness-hint'

const WALL_COLOR_INPUT_ID = 'lb-wall-color'
const PORTA_SOLTA_ID = 'lb-wall-porta-solta'

/** A frase do "Desenho" (Pedra | Linha), que o campo explica sob demanda. */
const WALL_FEITIO_HINT_ID = 'lb-wall-feitio-hint'

/** A frase do "Acabamento" (Só linhas | Com textura). */
const WALL_ACABAMENTO_HINT_ID = 'lb-wall-acabamento-hint'

const FEITIO_OPTIONS: Array<{ value: FeitioDaParede; label: string }> = [
  { value: 'pedra', label: 'Pedra' },
  { value: 'linha', label: 'Linha' },
]

/** A cor padrão da linha (`WALL_COLOR`) como o `<input type="color">` a lê. */
const WALL_COLOR_HEX = `#${WALL_COLOR.toString(16).padStart(6, '0')}`

const LINE_STYLE_OPTIONS: Array<{ value: WallLineStyle; label: string }> = [
  { value: 'round', label: 'Arredondada' },
  { value: 'straight', label: 'Reta' },
]

/** O pedaço do bloco que a ficha da parede selecionada põe em cada lugar (ver `parte`). */
export type ParteDaParede = 'essencial' | 'deixa' | 'tipo'

export interface WallStyleControlsProps {
  /** `undefined` conta como 'exterior' — mesmo default do schema (ver
   *  Wall.wallKind em types/map.ts). */
  wallKind: Wall['wallKind']
  onWallKindChange: (kind: NonNullable<Wall['wallKind']>) => void
  /**
   * Fase 6 — pedido literal do usuário: "se eu quero poligono finos ou
   * medios ou gordos". `undefined` conta como 'medium' (ver `WallThickness`
   * em `types/map.ts`). Eixo SEPARADO de `wallKind`: dá pra ter parede
   * externa fina (rua/construção artesanal) ou interna grossa.
   *
   * 17/09/2026 — "isso era para ser uma muralha de castelo mas nao consigo
   * engrossar a linha o quanto eu quiser": além dos 3 degraus, aceita NÚMERO
   * (px de mundo, 1..`WALL_WIDTH_WORLD_MAX`), que é o que o slider "Ajuste
   * fino" escreve. A assinatura de `onThicknessChange` não mudou — quem
   * mudou foi `Wall['thickness']`, então `App.tsx`/`mapStore`/`mapFactory`,
   * todos tipados a partir dele, passaram a aceitar o número sem uma linha de
   * alteração em nenhum deles.
   *
   * `thickness`/`onThicknessChange` (e o par `lineStyle`/`onLineStyleChange`
   * abaixo) são OPCIONAIS de propósito, diferente de `wallKind`/
   * `onWallKindChange` (obrigatórios, eixo pré-existente): `PropertiesPanel`/
   * `App.tsx` são arquivos de integrador fora do meu escopo de escrita, e o
   * call site de hoje só passa `wallKind`/`onWallKindChange` — se estes 2
   * pares fossem obrigatórios, o `tsc` do projeto quebraria em arquivo que
   * não é meu até o integrador aplicar o CONTRATO. Com `onThicknessChange`
   * ausente o botão nasce `disabled` (ver render abaixo) — visivelmente
   * inerte, nunca um clique que silenciosamente não faz nada (D5,
   * ROADMAP.md: "feature pronta e inalcançável" já aconteceu 3× por esse
   * motivo exato).
   */
  thickness?: WallThickness
  onThicknessChange?: (thickness: WallThickness) => void
  /**
   * Fase 6 — pedido literal: "essas paredes tem a ponta redonda, quero a
   * opcao de colocar reta ou redondo" + "as linhas dos poligonos se eu
   * quero eles arredondados ou retos". `undefined` conta como 'round'
   * (comportamento de antes desta fase). Um único controle cobre os dois
   * pedidos: numa parede solta vira a PONTA (cap); num canto fechado de
   * Sala/polígono vira o CANTO (join) — ver `pixi/drawWalls.ts`. Opcional
   * pelo mesmo motivo de `thickness` acima.
   */
  lineStyle?: WallLineStyle
  onLineStyleChange?: (lineStyle: WallLineStyle) => void
  /**
   * JANELA — a visão atravessa, a ficha não (`Wall.janela`). Só existe para a
   * parede JÁ SELECIONADA e sem porta: sem `onJanelaChange` o interruptor nem
   * aparece (não há "próxima parede janela": janela se marca na parede certa).
   */
  janela?: boolean
  onJanelaChange?: (janela: boolean) => void
  /**
   * GRADE DE PRISÃO (Meio-Termo, MT10): a janela desenhada como barras de
   * ferro. Só entra numa janela sem porta e com a obra do Meio-Termo ligada
   * (quem decide é `gradeDaParede`); sem ele o interruptor não aparece.
   */
  grade?: { ligada: boolean; onChange: (ligada: boolean) => void }
  /** SÓ DE PERTO (`Wall.janelaDePerto`, 22/12/2026, item 13): só na janela, como a grade. */
  perto?: JanelaDePertoControlsProps
  /**
   * PASSAGEM E COR (pedido de 07/10/2026) — só da parede JÁ SELECIONADA, como
   * a janela: sem o handler o controle não aparece. `deixaPassar` é
   * `!blocksMove`, `deixaVer` é `!blocksLight`; `color` `null` = cor padrão.
   */
  passagem?: {
    deixaPassar: boolean
    onDeixaPassarChange: (on: boolean) => void
    deixaVer: boolean
    onDeixaVerChange: (on: boolean) => void
  }
  cor?: {
    color: string | null
    onColorChange: (color: string | null) => void
    /** Só com a parede encostada em outras do mesmo material: leva a cor da faixa pintada a todas elas. */
    onUsarNasLigadas?: () => void
  }
  /**
   * PEDRA OU LINHA (`Wall.feitio`, pedido de 29/10/2026) — só da parede JÁ
   * SELECIONADA e só com o mapa no Desenhado: no Atual e no Simples a parede já
   * é linha, e o controle não entra (quem decide é o `App`). Trocar é um passo
   * do Ctrl+Z e leva junto os pedaços da parede partida por porta.
   */
  feitio?: { valor: FeitioDaParede; onChange: (feitio: FeitioDaParede) => void }
  /**
   * SÓ LINHAS OU COM TEXTURA (`Wall.material`, pedido de 07/11/2026), em qualquer
   * estilo: `material` `null` = Só linhas. `lembrado` é o material que "Com
   * textura" usa (o da ferramenta). Na parede selecionada, trocar é um passo do
   * Ctrl+Z e leva junto os pedaços da parede partida por porta; na ferramenta, é
   * a preferência da próxima parede. Com textura, a Cor e o Desenho somem: a
   * textura tem a cor do material e cobre a pedra e a linha. Na de faixa pintada
   * a Cor fica, e é a da faixa.
   */
  acabamento?: {
    material: MaterialDaParede | null
    lembrado: MaterialDaParede
    onChange: (material: MaterialDaParede | null) => void
    /** A grade do mapa: a espessura da parede com textura é do mundo (`espessuraDoMaterial`). */
    grid: number
    /**
     * A escolha já está na ficha da ferramenta (os eixos do menu dela): aqui só o
     * efeito dela — a Cor e o Desenho somem e a espessura sai em px do mundo.
     */
    semEscolha?: boolean
  }
  /**
   * O Avançado da parede ("Ponta e canto"), como a ÚLTIMA linha deste bloco
   * (pedido painel-acervo, fatia 3), e não uma seção irmã com fio: é da
   * parede, como o da ficha é de "Trava e visibilidade". Quem monta é o
   * painel, que sabe qual parede está selecionada (`key` para nascer
   * fechado a cada parede).
   */
  avancado?: ReactNode
  /**
   * A parede sai de pedra (estilo Desenhado, sem textura): `pixi/paredesDesenhadas.ts` não usa a opacidade da interna
   * nem a ponta da linha, então "Parede interna" e "Ponta e canto" não entram (27/12/2026).
   */
  emPedra?: boolean
  /** Porta sem parede encostada: a cor, o tipo e a ponta são da parede em volta, e não há nenhuma. Só o Ajuste fino muda a folha. */
  portaSolta?: boolean
  /** Sem o título "Parede": dentro da ficha "Parede em volta" da porta, que já tem o seu. */
  semTitulo?: boolean
  /**
   * Só um pedaço do bloco, para a ficha da parede selecionada (fatia 16a):
   * `essencial` é a cor, a espessura, o ajuste fino e o Avançado; `deixa` é o
   * que atravessa a parede (Janela, Deixa passar, Deixa ver); `tipo` é
   * "Parede interna". Sem título em nenhum deles. Ausente, o bloco inteiro,
   * como antes: a ferramenta Parede e a ficha "Parede em volta" da porta.
   */
  parte?: ParteDaParede
}

/**
 * Classificação visual da parede: interna/externa (semântica, herdada),
 * espessura (3 degraus de fio de planta + ajuste fino contínuo até a muralha
 * de castelo, em px de mundo) e ponta/canto (arredondado/reto) —
 * três eixos independentes, controlam só `pixi/drawWalls.ts`, nunca
 * `blocksLight`/`blocksMove`/collision.
 *
 * Igual RegionStyleControls/LineCapControls: o chamador decide a FONTE deste
 * componente só mostra os controles. Duas ligações possíveis por eixo —
 *  - preferência da PRÓXIMA parede: `wallKind`/`setWallKind` (store, sem histórico);
 *  - a parede JÁ SELECIONADA: `selectedWall.wallKind`/`(k) => setWallKindForWall(selectedWall.id, k)` (com histórico).
 * Mesmo par dual esperado para `thickness`/`lineStyle` (ver CONTRATO).
 */
export function WallStyleControls({
  wallKind,
  onWallKindChange,
  thickness,
  onThicknessChange,
  janela,
  onJanelaChange,
  grade,
  perto,
  passagem,
  cor,
  feitio,
  acabamento,
  avancado,
  emPedra = false,
  portaSolta = false,
  semTitulo = false,
  parte,
}: WallStyleControlsProps) {
  // `lineStyle`/`onLineStyleChange` continuam no tipo (o chamador monta um
  // objeto só), mas quem desenha é `WallLineStyleField`, no Avançado.
  //
  // Com a parede num valor CONTÍNUO nenhum degrau fica marcado, de propósito:
  // "muralha de 32 px" não é Fina, Média nem Grossa, e fingir que é faria o
  // degrau marcado mentir. Clicar num degrau volta para o fio de planta.
  const activePreset = typeof thickness === 'string' ? thickness : thickness === undefined ? 'medium' : null
  // Sem `parte`, o bloco inteiro na ordem de sempre; com ela, só os trechos daquele pedaço.
  const mostra = (pedaco: ParteDaParede) => parte === undefined || parte === pedaco
  const comTextura = acabamento !== undefined && acabamento.material !== null
  // A textura tem a cor do material, menos na parede com faixa pintada: nela a cor é a da faixa.
  const faixa = comTextura && acabamento.material !== null ? materialDoCatalogo(acabamento.material).faixa : undefined
  const escolheAqui = acabamento !== undefined && acabamento.semEscolha !== true
  // Com textura, a espessura é do mundo (fina 12, média 20, grossa 32 por casa de 64): o ajuste fino mostra essa.
  const worldWidth = comTextura ? Math.round(espessuraDoMaterial({ thickness }, acabamento.grid)) : wallWorldWidth(thickness)
  return (
    <section className="lb-section">
      {parte === undefined && !semTitulo && <h2 className="lb-eyebrow">Parede</h2>}
      {portaSolta && <MotivoDeEstarParado id={PORTA_SOLTA_ID}>Esta porta não tem parede encostada nela. Só o Ajuste fino muda a porta.</MotivoDeEstarParado>}
      {mostra('tipo') && !emPedra && (
        <Toggle
          label="Parede interna"
          disabled={portaSolta}
          describedBy={portaSolta ? PORTA_SOLTA_ID : undefined}
          checked={wallKind === 'interior'}
          onChange={(checked) => onWallKindChange(checked ? 'interior' : 'exterior')}
        />
      )}
      {mostra('deixa') && onJanelaChange && (
        <Toggle label="Janela (vê, não passa)" checked={janela === true} onChange={onJanelaChange} />
      )}
      {mostra('deixa') && janela === true && grade && (
        <Toggle label="Grade de prisão (barras de ferro)" checked={grade.ligada} onChange={grade.onChange} />
      )}
      {mostra('deixa') && janela === true && perto && <JanelaDePertoControls {...perto} />}
      {mostra('deixa') && passagem && (
        <>
          <Toggle label="Deixa passar (a ficha atravessa)" checked={passagem.deixaPassar} onChange={passagem.onDeixaPassarChange} />
          <Toggle label="Deixa ver (a visão atravessa)" checked={passagem.deixaVer} onChange={passagem.onDeixaVerChange} />
        </>
      )}
      {mostra('essencial') && acabamento && escolheAqui && (
        // A primeira decisão do bloco: com textura, a cor e o desenho de baixo não valem.
        <div className="lb-field">
          <span className="lb-label">Acabamento</span>
          <div className="lb-seg" role="radiogroup" aria-label="Acabamento da parede" aria-describedby={WALL_ACABAMENTO_HINT_ID}>
            <button type="button" role="radio" aria-checked={!comTextura} className="lb-seg__option" onClick={() => acabamento.onChange(null)}>
              Só linhas
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={comTextura}
              className="lb-seg__option"
              onClick={() => acabamento.onChange(acabamento.material ?? acabamento.lembrado)}
            >
              Com textura
            </button>
          </div>
          <p className="lb-field__hint" id={WALL_ACABAMENTO_HINT_ID}>
            Com textura, a parede leva a imagem do material na cor dele, em qualquer estilo do mapa. A visão e o passo não mudam.
          </p>
        </div>
      )}
      {mostra('essencial') && acabamento && escolheAqui && acabamento.material !== null && (
        <div className="lb-field">
          <span className="lb-label">Material</span>
          <div className="lb-texturas__grade lb-acabamento__grade" role="radiogroup" aria-label="Material da parede">
            {materiaisParaEscolher(acabamento.material).map((m) => (
              <button
                key={m.id}
                type="button"
                role="radio"
                aria-checked={acabamento.material === m.id}
                aria-label={m.nome}
                title={m.descricao}
                className="lb-texturas__opcao"
                onClick={() => acabamento.onChange(m.id)}
              >
                <AmostraDoMaterial material={m.id} forma="faixa" />
                <span className="lb-texturas__nome" aria-hidden="true">
                  {m.nome}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
      {mostra('essencial') && feitio && !comTextura && (
        // A primeira linha do essencial: ela decide o que a cor e a espessura
        // abaixo pintam. Rótulo primeiro filho do campo e a frase por
        // `aria-describedby`, o contrato da dica sob demanda (como "Espessura").
        <div className="lb-field">
          <span className="lb-label">Desenho</span>
          <div className="lb-seg" role="radiogroup" aria-label="Desenho da parede" aria-describedby={WALL_FEITIO_HINT_ID}>
            {FEITIO_OPTIONS.map(({ value, label }) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={feitio.valor === value}
                className="lb-seg__option"
                onClick={() => feitio.onChange(value)}
              >
                {label}
              </button>
            ))}
          </div>
          <p className="lb-field__hint" id={WALL_FEITIO_HINT_ID}>
            Pedra é a alvenaria do estilo Desenhado; Linha é a linha fina de sempre, na cor da parede. A visão e o passo não mudam.
          </p>
        </div>
      )}
      {mostra('essencial') && cor && (!comTextura || faixa !== undefined) && (
        <div className="lb-section__row">
          <label className="lb-label" htmlFor={WALL_COLOR_INPUT_ID}>
            {faixa === undefined ? 'Cor da parede' : 'Cor da faixa'}
          </label>
          <div className="lb-room-title__color">
            {cor.color !== null && (
              <button type="button" className="lb-btn lb-btn--ghost" onClick={() => cor.onColorChange(null)}>
                Padrão
              </button>
            )}
            <CampoDeCorComPipeta
              id={WALL_COLOR_INPUT_ID}
              value={cor.color ?? faixa?.cor ?? WALL_COLOR_HEX}
              disabled={portaSolta}
              rotuloDaPipeta={faixa === undefined ? 'Pegar do mapa a cor da parede' : 'Pegar do mapa a cor da faixa'}
              onChange={cor.onColorChange}
            />
          </div>
        </div>
      )}
      {mostra('essencial') && faixa !== undefined && cor?.onUsarNasLigadas && (
        <button type="button" className="lb-btn lb-btn--ghost" onClick={cor.onUsarNasLigadas} title="Leva a cor desta faixa às paredes do mesmo material encostadas nesta">
          Usar nas paredes ligadas
        </button>
      )}
      {mostra('essencial') && (
        <>
          {/* Painel enxuto (pedido de 30/09/2026, fatia 1): a frase do limite saiu
              de baixo do slider, onde ocupava três linhas fixas, e virou a dica
              deste campo. O rótulo continua o PRIMEIRO filho do campo, porque é
              ele que ganha o "?" (main.css, dicas sob demanda), e o grupo aponta
              a frase por `aria-describedby`, que é o contrato de
              `lib/dicaDoPainel.ts`. Ela mora aqui porque explica o par: os degraus
              são o fio de planta, e o ajuste fino logo abaixo vai além deles. Sem
              handler o grupo se diz desligado, e a frase volta ao fluxo à vista
              (dica de controle morto não abre). */}
          <div className="lb-field">
            <span className="lb-label">Espessura</span>
            <div
              className="lb-seg"
              role="radiogroup"
              aria-label="Espessura da parede"
              aria-describedby={WALL_WIDTH_HINT_ID}
              aria-disabled={onThicknessChange && !portaSolta ? undefined : true}
            >
              {THICKNESS_OPTIONS.map(({ value, label }) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={activePreset === value}
                  className="lb-seg__option"
                  disabled={!onThicknessChange || portaSolta}
                  // Ausência de onThicknessChange é caso legítimo (call site
                  // ainda não integrado, ver doc de WallStyleControlsProps) — o
                  // botão já nasce disabled acima, então este `?.` nunca dispara
                  // silenciosamente num controle que parece ativo.
                  onClick={() => onThicknessChange?.(value)}
                >
                  {label}
                </button>
              ))}
            </div>
            <p className="lb-field__hint" id={WALL_WIDTH_HINT_ID}>
              No ajuste fino a parede vai até {WALL_WIDTH_WORLD_MAX} px, uma casa inteira de muralha. Acompanha o zoom do mapa.
            </p>
          </div>
          <div className="lb-field">
            <div className="lb-section__row">
              <label className="lb-label" htmlFor={WALL_WIDTH_INPUT_ID}>
                Ajuste fino
              </label>
              <span className="lb-num">{worldWidth} px</span>
            </div>
            <input
              id={WALL_WIDTH_INPUT_ID}
              className="lb-range"
              type="range"
              min={WALL_WIDTH_WORLD_MIN}
              max={WALL_WIDTH_WORLD_MAX}
              step={1}
              value={worldWidth}
              disabled={!onThicknessChange}
              // Sem `aria-label`: o nome acessível vem do <label for> visível
              // ("Ajuste fino", o mesmo nome do slider de Região), então o que se
              // lê na tela e o que o leitor de tela anuncia são a mesma palavra.
              // Antes era "Grossura", sinônimo de "Espessura" logo acima: dois
              // nomes para a mesma propriedade.
              // Mesmo `?.` guardado dos degraus: sem o handler o controle já nasce
              // desabilitado, então isto nunca é um arrasto que não faz nada.
              onChange={(event) => onThicknessChange?.(Number(event.target.value))}
            />
          </div>
          {/* O Avançado é "Ponta e canto" da linha: a parede com textura tem ponta reta e quina em esquadro sempre, e a de pedra tem a da alvenaria. */}
          {!comTextura && !emPedra && avancado}
        </>
      )}
    </section>
  )
}

export interface WallLineStyleFieldProps extends Pick<WallStyleControlsProps, 'lineStyle' | 'onLineStyleChange'> {
  /** Id da frase do Avançado que explica o controle. */
  describedBy?: string
}

/**
 * "Ponta e canto" da parede, fora de `WallStyleControls` desde a fatia 3 do
 * plano de 15/09/2026: mora na seção Avançado do painel. `undefined` conta
 * como 'round'; sem `onLineStyleChange` os botões nascem desabilitados.
 */
export function WallLineStyleField({ lineStyle, onLineStyleChange, describedBy }: WallLineStyleFieldProps) {
  const resolvedLineStyle = lineStyle ?? 'round'
  return (
    <div className="lb-field">
      <span className="lb-label">Ponta e canto</span>
      <div className="lb-seg" role="radiogroup" aria-label="Ponta e canto da parede" aria-describedby={describedBy}>
        {LINE_STYLE_OPTIONS.map(({ value, label }) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={resolvedLineStyle === value}
            className="lb-seg__option"
            disabled={!onLineStyleChange}
            onClick={() => onLineStyleChange?.(value)}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  )
}
