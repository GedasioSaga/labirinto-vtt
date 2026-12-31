import { useId, useRef, type CSSProperties } from 'react'
import { abreEFechaLigado } from '../regras/abreEFecha/estado'
import { ehPlaca } from '../regras/placa/estado'
import {
  FORMAS_DO_TAPETE,
  FORMAS_DOS_PRATOS,
  PALETA_DE_TECIDO,
  ROTULO_FORMA,
  ROTULO_FORMA_DOS_PRATOS,
  ROTULO_MOBILIA,
  ROTULO_VISTA,
  VISTAS_MOBILIA,
  aceitaVista,
  ehMovelVazado,
  ehTipoMobilia,
  formaDoTapete,
  formaDosPratos,
  fogoDoMovel,
  normalizarCorDeTecido,
  normalizarCorDoMovel,
  vistaDoMovel,
  type AparenciaDoMovelPatch,
} from '../lib/mobilia'
import { catalogoComOTipo } from '../lib/mobilia/pecasNovas'
import { ROTULO_DO_TAMANHO_DO_FOGO, TAMANHOS_DO_FOGO, tamanhoDoFogo, type TamanhoDoFogo } from '../lib/mobilia/fogo'
import { ofereceDesenhoEmLinhas, saiComTextura } from '../lib/mobilia/desenhoDoMovel'
import { aceitaTresQuartos, movelEmTresQuartos } from '../lib/mobilia/vistaTresQuartos'
import { DEFAULT_FLOOR_STYLE } from '../lib/mapFile'
import { parseHexColor } from '../lib/tokenColor'
import { desenhadoLigado, meioTermoLigado } from '../lib/estiloDoMapa'
import { useMapStore } from '../stores/mapStore'
import { PROP_SILHOUETTE_EDGE_COLOR, PROP_SILHOUETTE_FILL_ALPHA, PROP_SILHOUETTE_FILL_COLOR } from '../pixi/drawPropSilhouettes'
import type { FogoDoMovel, FormaDoTapete, FormaDosPratos, Prop, TipoMobilia, VistaMobilia } from '../types/map'
import { FOGOS_DO_MOVEL, ROTULO_DO_FOGO_DO_MOVEL, ehMovelQueAcende, rotuloDoAcender } from '../lib/mobilia/fogoDeCasa'
import { FORMAS_DA_PILHA, ROTULO_DA_FORMA_DA_PILHA, ehMovelDePilha, formaDaPilha, type FormaDaPilha } from '../lib/mobilia/pilhas'
import {
  AGUAS_DO_CHAFARIZ,
  FORMAS_DO_CHAFARIZ,
  ROTULO_DA_AGUA_DO_CHAFARIZ,
  ROTULO_DA_FORMA_DO_CHAFARIZ,
  aguaDoChafariz,
  formaDoChafariz,
  type AguaDoChafariz,
  type FormaDoChafariz,
} from '../lib/mobilia/chafariz'
import {
  FORMAS_DO_MOINHO,
  ROTULO_DA_FORMA_DO_MOINHO,
  ROTULO_DO_VENTO,
  VENTOS_DO_MOVEL,
  ehMovelDeVento,
  formaDoMoinho,
  ventoDoMovel,
  type FormaDoMoinho,
  type VentoDoMovel,
} from '../lib/mobilia/cataVento'
import { FORMAS_DA_PONTE, ROTULO_DA_FORMA_DA_PONTE, formaDaPonte, type FormaDaPonte } from '../lib/mobilia/ponte'
import { FORMAS_DA_COVA, ROTULO_DA_FORMA_DA_COVA, formaDaCova, type FormaDaCova } from '../lib/mobilia/cova'
import { NEVES_DA_MONTANHA, ROTULO_DA_NEVE_DA_MONTANHA, ehMontanha, neveDaMontanha, type NeveDaMontanha } from '../lib/mobilia/montanha'
import type { MudancaDaPintura } from '../lib/mobilia'
import { aceitaImagemDoMestre } from '../lib/mobilia/pintura'
import { PinturaControls } from './PinturaControls'
import { VersaoComImagem } from './VersaoComImagem'
import { forcaEmOutroCampo, temLuz } from '../lib/mobilia/luzDaPeca'
import { opcoesDoPainel, versaoEmVigor, versaoSemLuz, versoesDoMovel } from '../lib/mobilia/versoes'
import { Toggle } from './Toggle'
import './MobiliaControls.css'
import { CampoDeCorComPipeta } from './CampoDeCorComPipeta'
import { FormaDoTapeteIcon } from './icons'
import { MaterialDaPeca } from './MaterialDaPeca'
import { FormaDoDirigivelControls } from './veiculo/FormaDoDirigivelControls'
import { PinturaDaPeca } from './PinturaDaPeca'
import { camposDaPintura, paletaDoObjeto, pinturaEmVigor } from '../lib/mobilia/pinturaDoObjeto'
import { ehDetector } from '../lib/mobilia/detector'
import { temEfeitos } from '../lib/mobilia/efeitosDaPeca'
import { ehLuminoso } from '../lib/mobilia/luminosos'
import { lembrarCorDoObjeto } from '../stores/corLembrada'
import { DetectorDoObjeto } from './DetectorDoObjeto'
import { CorridaDoObjeto } from './corrida/CorridaDoObjeto'
import { RelogioDoObjeto } from './relogio/RelogioDoObjeto'
import { ehPistaDeCorrida, ehRelogioDaCena } from '../lib/mobilia/relogioECorrida'
import { EfeitosDaPeca } from './EfeitosDaPeca'
import { LuzDaPeca } from './LuzDaPeca'
import { LuzesDoObjeto } from './LuzesDoObjeto'

function hexDaCor(cor: number): string {
  return `#${cor.toString(16).padStart(6, '0')}`
}

/**
 * O que cada seletor mostra enquanto o móvel não tem cor própria: as cores de
 * hoje da silhueta. O fundo padrão é preto translúcido (escurece o chão), então
 * a amostra sai preta; a primeira cor escolhida já pinta chapado e opaco.
 */
const COR_PADRAO = hexDaCor(PROP_SILHOUETTE_FILL_COLOR)
const COR_DA_LINHA_PADRAO = hexDaCor(PROP_SILHOUETTE_EDGE_COLOR)

export interface MobiliaControlsProps {
  prop: Prop
  /** Troca o móvel de tipo no lugar (o tamanho vai para o padrão do tipo novo). */
  onTipoChange: (id: string, tipo: TipoMobilia) => void
  /** Cadeira e baú: troca a vista (Frente | Lado) no lugar; o tamanho vai para o padrão da vista nova. */
  onVistaChange: (id: string, vista: VistaMobilia) => void
  /** Tapete: troca a forma (Retangular | Redondo) no lugar; o tamanho vai para o padrão da forma nova. */
  onFormaChange: (id: string, forma: FormaDoTapete) => void
  /**
   * Fogo: troca o tamanho (Chama | Fogaréu | Incêndio) no lugar; a pegada vai
   * para a do tamanho. Ausente = o painel não oferece o tamanho (as fichas que
   * só mostram o móvel, sem editar a pegada).
   */
  onTamanhoDoFogoChange?: (id: string, tamanho: TamanhoDoFogo) => void
  /**
   * Pratos (a mesa posta): troca a forma (Prato cheio | Prato vazio | Pilha)
   * no lugar; o tamanho fica. Ausente = o painel não oferece a forma.
   */
  onFormaDosPratosChange?: (id: string, forma: FormaDosPratos) => void
  /**
   * Lareira e fornalha: acende ou apaga o fogo (Aceso | Apagado) no lugar; o
   * tamanho fica. Ausente = o painel não oferece o fogo.
   */
  onFogoChange?: (id: string, fogo: FogoDoMovel) => void
  /**
   * Troncos e feno: troca a forma (Pilha de toras | Lenha empilhada; Fardos
   * empilhados | Monte de feno) no lugar; a pegada vai para a da forma nova.
   * Ausente = o painel não oferece a forma.
   */
  onFormaDaPilhaChange?: (id: string, forma: FormaDaPilha) => void
  /**
   * Chafariz: troca a forma (Redondo | Quadrado) no lugar; o tamanho e a água
   * ficam. Ausente = o painel não oferece a forma.
   */
  onFormaDoChafarizChange?: (id: string, forma: FormaDoChafariz) => void
  /**
   * Chafariz: liga ou desliga a água (Ligada | Desligada) no lugar; o tamanho
   * e a forma ficam. Ausente = o painel não oferece a água.
   */
  onAguaDoChafarizChange?: (id: string, agua: AguaDoChafariz) => void
  /**
   * Objetos de vento (cata-vento de fazenda, moinho, cata-vento de brinquedo):
   * as pás Girando ou Paradas, no lugar. Ausente = o painel não oferece o vento.
   */
  onVentoChange?: (id: string, vento: VentoDoMovel) => void
  /**
   * Ponte: troca a forma (Madeira | Pedra | Corda) no lugar; o tamanho e o giro
   * ficam. Ausente = o painel não oferece a forma.
   */
  onFormaDaPonteChange?: (id: string, forma: FormaDaPonte) => void
  /**
   * Cova: troca a versão do Atual (Fresca | Antiga | Com pedras) no lugar; o
   * tamanho e o giro ficam. Ausente = o painel não oferece a versão.
   */
  onFormaDaCovaChange?: (id: string, forma: FormaDaCova) => void
  /**
   * "Versão" de todo tipo da tabela `lib/mobilia/versoes.ts` (I0-a, 28/11/2026: nicho funerário, pirâmide em
   * degraus e as versões dos lotes de arte por tema), no lugar; o tamanho e o giro ficam. Ausente = o painel não
   * oferece a versão.
   */
  onVersaoChange?: (id: string, versao: string) => void
  /** "Neve" da montanha (Sem | Com). */
  onNeveDaMontanhaChange?: (id: string, neve: NeveDaMontanha) => void
  /** O painel da PINTURA de parede (28/11/2026): a pintura, a moldura, o tamanho e a imagem do mestre. */
  onPinturaChange?: (id: string, mudanca: MudancaDaPintura) => void
  /**
   * Moinho: troca a forma (Clássico | Torre) no lugar; o tamanho e o vento
   * ficam. Ausente = o painel não oferece a forma.
   */
  onFormaDoMoinhoChange?: (id: string, forma: FormaDoMoinho) => void
  /** Um eixo da aparência por vez: "Preencher", "Cor" ou "Cor da linha" (`null` = volta ao padrão). */
  onAparenciaChange: (id: string, patch: AparenciaDoMovelPatch) => void
}

interface CampoDeCorProps {
  id: string
  rotulo: string
  /** Cor própria já normalizada; `undefined` = o móvel usa a cor de sempre. */
  corPropria: string | undefined
  corPadrao: string
  /** A cor não aparece no desenho agora (o fundo com "Preencher" desligado): o campo fica inerte à vista. */
  desabilitado: boolean
  onEscolher: (cor: string) => void
  /**
   * O botão "Padrão" ao lado da amostra, com o nome acessível dele (com as
   * cores trocadas há vários "Padrão" na seção). Ausente = sem botão: as cores
   * de tecido voltam ao padrão pela primeira amostra da paleta.
   */
  padrao?: { rotulo: string; onPadrao: () => void }
}

/**
 * Uma cor do móvel no molde da "Cor do título" da Sala: amostra nativa na ponta
 * da linha e "Padrão" ao lado dela só quando há cor própria para desfazer.
 * Arrastar dentro do seletor dispara uma troca por movimento; quem junta tudo
 * num passo só do Ctrl+Z é o `mapStore` (`setAparenciaDoMovel`).
 */
function CampoDeCor({ id, rotulo, corPropria, corPadrao, desabilitado, onEscolher, padrao }: CampoDeCorProps) {
  return (
    <div className="lb-section__row">
      <label className="lb-label" htmlFor={id}>
        {rotulo}
      </label>
      <div className="lb-mobilia__color">
        {padrao !== undefined && corPropria !== undefined && (
          <button type="button" className="lb-btn lb-btn--ghost" aria-label={padrao.rotulo} disabled={desabilitado} onClick={padrao.onPadrao}>
            Padrão
          </button>
        )}
        <CampoDeCorComPipeta
          id={id}
          value={corPropria ?? corPadrao}
          disabled={desabilitado}
          rotuloDaPipeta={`Pegar do mapa: ${rotulo}`}
          onChange={(cor) => onEscolher(cor)}
        />
      </div>
    </div>
  )
}

/** A amostra pinta a cor pela variável `--amostra` (o CSS desenha o risco do "Padrão" por cima dela). */
type EstiloDaAmostra = CSSProperties & { '--amostra': string }

/** Uma opção da paleta: `cor: null` = "Padrão" (o tecido pinta com a cama, como hoje). */
const OPCOES_DE_TECIDO: readonly { nome: string; cor: string | null }[] = [{ nome: 'Padrão', cor: null }, ...PALETA_DE_TECIDO]

/** A tecla que anda na paleta, para onde ela leva a partir de `i`; `null` = não é tecla de andar. */
function destinoNaPaleta(tecla: string, i: number, ultimo: number): number | null {
  if (tecla === 'ArrowRight' || tecla === 'ArrowDown') return i === ultimo ? 0 : i + 1
  if (tecla === 'ArrowLeft' || tecla === 'ArrowUp') return i === 0 ? ultimo : i - 1
  if (tecla === 'Home') return 0
  if (tecla === 'End') return ultimo
  return null
}

interface CampoDeTecidoProps {
  id: string
  rotulo: string
  /** Cor própria do tecido, já normalizada; `undefined` = pinta com a cama. */
  corPropria: string | undefined
  /** O tom da cama (a "Cor", ou o da cama padrão no chão padrão): o que o tecido pinta sem cor própria. */
  corDaCama: string
  desabilitado: boolean
  /** `null` = volta ao padrão (a amostra riscada). */
  onEscolher: (cor: string | null) => void
}

/**
 * Uma cor de TECIDO da cama: a linha de cor de sempre (pipeta e seletor livre,
 * sem o botão "Padrão") e, embaixo, a paleta de tecido. O "Padrão" é a
 * primeira amostra da paleta, a cor da cama riscada na diagonal: com o botão na
 * linha, o rótulo longo quebrava em duas linhas no primeiro clique e a paleta
 * descia debaixo do cursor. A paleta é um ponto de Tab só (roving tabindex):
 * setas, Home e End andam e escolhem, como um grupo de rádio.
 */
function CampoDeTecido({ id, rotulo, corPropria, corDaCama, desabilitado, onEscolher }: CampoDeTecidoProps) {
  const amostras = useRef<(HTMLButtonElement | null)[]>([])
  const marcada = OPCOES_DE_TECIDO.findIndex((opcao) => opcao.cor === (corPropria ?? null))
  // Cor livre fora da paleta: nenhuma marcada, e o Tab entra pela primeira.
  const pontoDeTab = marcada === -1 ? 0 : marcada
  const ultimo = OPCOES_DE_TECIDO.length - 1

  function escolher(i: number): void {
    const opcao = OPCOES_DE_TECIDO[i]
    if (opcao === undefined) return
    onEscolher(opcao.cor)
    amostras.current[i]?.focus()
  }

  return (
    <div className="lb-cor-de-tecido">
      <CampoDeCor id={id} rotulo={rotulo} corPropria={corPropria} corPadrao={corDaCama} desabilitado={desabilitado} onEscolher={onEscolher} />
      <div className="lb-paleta" role="radiogroup" aria-label={`Paleta: ${rotulo.toLowerCase()}`}>
        {OPCOES_DE_TECIDO.map((opcao, i) => {
          const estilo: EstiloDaAmostra = { '--amostra': opcao.cor ?? corDaCama }
          return (
            <button
              key={opcao.nome}
              ref={(amostra) => {
                amostras.current[i] = amostra
              }}
              type="button"
              role="radio"
              aria-checked={i === marcada}
              aria-label={opcao.cor === null ? 'Padrão (como hoje)' : opcao.nome}
              title={opcao.cor === null ? 'Padrão: pinta com a cama, como hoje' : opcao.nome}
              className={opcao.cor === null ? 'lb-paleta__amostra lb-paleta__amostra--padrao' : 'lb-paleta__amostra'}
              style={estilo}
              tabIndex={i === pontoDeTab ? 0 : -1}
              disabled={desabilitado}
              onClick={() => escolher(i)}
              onKeyDown={(evento) => {
                const destino = destinoNaPaleta(evento.key, i, ultimo)
                if (destino === null) return
                evento.preventDefault()
                // A tecla é da paleta: sem isto ela chegava ao atalho do mapa (na
                // bolha do window) e as setas também empurravam a cama selecionada.
                evento.stopPropagation()
                escolher(destino)
              }}
            />
          )
        })}
      </div>
    </div>
  )
}

/** O tom da cama padrão no chão padrão: o preto translúcido da silhueta sobre o chão de sempre. */
function tomDaCamaPadrao(): string {
  // Chão que não seja cor: a amostra cai no preto da silhueta, a de antes da paleta.
  const chao = parseHexColor(DEFAULT_FLOOR_STYLE.fillColor) ?? PROP_SILHOUETTE_FILL_COLOR
  const canal = (deslocamento: number): number => Math.round(((chao >> deslocamento) & 0xff) * (1 - PROP_SILHOUETTE_FILL_ALPHA))
  return hexDaCor((canal(16) << 16) | (canal(8) << 8) | canal(0))
}
const COR_DA_CAMA_PADRAO = tomDaCamaPadrao()

/** As duas versões do móvel de antes com o Meio-Termo (MT12): `null` tira o pedido de linhas (volta à textura). */
const DESENHOS_DO_MOVEL: readonly { rotulo: string; desenho: 'linhas' | null }[] = [
  { rotulo: 'Textura', desenho: null },
  { rotulo: 'Linhas', desenho: 'linhas' },
]

/**
 * O interruptor "Vista 3/4" DESTE MÓVEL (`Prop.mobiliaTresQuartos`, pedido de
 * 15/11/2026: ligar num objeto mudava todos). Mostra a vista que vale para ele
 * (a escolha dele ou, sem escolha, a do mapa) e grava direto na store, com
 * desfazer (`definirTresQuartosDosMoveis`), só neste objeto. O mapa inteiro
 * muda nas Configurações do mapa ("Todos os móveis em 3/4").
 */
function VistaTresQuartosDoMovel({ prop }: { prop: Prop }) {
  const ajudaId = useId()
  const vistaDoMapa = useMapStore((state) => state.map.vistaDosMoveis)
  return (
    <div className="lb-switch-com-ajuda">
      <Toggle
        label="Vista 3/4"
        checked={movelEmTresQuartos(prop, vistaDoMapa)}
        onChange={(ligar) => useMapStore.getState().definirTresQuartosDosMoveis([prop.id], ligar)}
        describedBy={ajudaId}
      />
      <p className="gr-nota" id={ajudaId}>
        Só este objeto: a frente aparece embaixo do tampo.
      </p>
    </div>
  )
}

/** O pedaço do móvel que a ficha do objeto põe em cada lugar: o essencial (o que a peça É) ou a ficha Aparência. */
export type ParteDoMovel = 'essencial' | 'aparencia'

/**
 * MÓVEL — o que só o móvel desenhado (objeto com `mobilia`) tem: o tipo, a
 * vista (só os tipos com vista), a forma (só o tapete) e a aparência da
 * silhueta. Objeto de imagem não mostra nada. Na ficha do objeto (fatia 16a)
 * vem em dois pedaços: `essencial` (Tipo, Vista, Forma e, com o Meio-Termo, o
 * Desenho: o que diz o que a peça É) e `aparencia` (na ficha Aparência: o
 * material de cada lugar no móvel com textura; Preencher, Cor, as cores da
 * cama e Cor da linha no desenho de linhas). Nenhum controle trava com "Travado": ele segura o gesto no
 * mapa, não o painel.
 */
export function MobiliaControls({
  parte,
  prop,
  onTipoChange,
  onVistaChange,
  onFormaChange,
  onTamanhoDoFogoChange,
  onFormaDosPratosChange,
  onFogoChange,
  onFormaDaPilhaChange,
  onFormaDoChafarizChange,
  onAguaDoChafarizChange,
  onVentoChange,
  onFormaDaPonteChange,
  onFormaDaCovaChange,
  onVersaoChange,
  onNeveDaMontanhaChange,
  onPinturaChange,
  onFormaDoMoinhoChange,
  onAparenciaChange,
}: MobiliaControlsProps & { parte: ParteDoMovel }) {
  const baseId = useId()
  // O tamanho do fogo é a pegada na grade do mapa: esticado à mão, nenhum dos três fica marcado.
  const grade = useMapStore((state) => state.map.grid)
  const tipo = prop.mobilia
  if (tipo === undefined) return null

  if (parte === 'essencial') {
    const tipoId = `${baseId}-tipo`
    const vista = vistaDoMovel(prop)
    const forma = formaDoTapete(prop)
    const versoes = versoesDoMovel(tipo)
    const opcoesDeVersao = opcoesDoPainel(tipo, prop.mobiliaVersao)
    return (
      <section className="lb-section">
        <div className="lb-field">
          <label className="lb-label" htmlFor={tipoId}>
            Tipo
          </label>
          <select
            id={tipoId}
            className="lb-input"
            value={tipo}
            onChange={(event) => {
              const novo = event.target.value
              if (ehTipoMobilia(novo)) onTipoChange(prop.id, novo)
            }}
          >
            {catalogoComOTipo(tipo).map((opcao) => (
              <option key={opcao} value={opcao}>
                {ROTULO_MOBILIA[opcao]}
              </option>
            ))}
          </select>
        </div>
        {/* A vista (de frente ou de lado) só existe nos tipos com vista (`TIPOS_COM_VISTA`): vem logo
            depois do "Tipo", que decide se ela aparece. Mesmo segmentado dos
            outros painéis (`lb-seg`), com as duas opções à vista. */}
        {aceitaVista(tipo) && (
          <div className="lb-field">
            <span className="lb-label">Vista</span>
            <div className="lb-seg" role="radiogroup" aria-label="Vista">
              {VISTAS_MOBILIA.map((opcao) => (
                <button
                  key={opcao}
                  type="button"
                  role="radio"
                  aria-checked={vista === opcao}
                  className="lb-seg__option"
                  onClick={() => onVistaChange(prop.id, opcao)}
                >
                  {ROTULO_VISTA[opcao]}
                </button>
              ))}
            </div>
          </div>
        )}
        {/* A forma só existe no tapete: logo depois da vista, o mesmo segmentado,
            com a silhueta de cada forma em cima do nome. */}
        {tipo === 'tapete' && (
          <div className="lb-field">
            <span className="lb-label">Forma</span>
            <div className="lb-seg" role="radiogroup" aria-label="Forma">
              {FORMAS_DO_TAPETE.map((opcao) => (
                <button
                  key={opcao}
                  type="button"
                  role="radio"
                  aria-checked={forma === opcao}
                  className="lb-seg__option"
                  onClick={() => onFormaChange(prop.id, opcao)}
                >
                  <FormaDoTapeteIcon forma={opcao} size={16} strokeWidth={1.8} />
                  {ROTULO_FORMA[opcao]}
                </button>
              ))}
            </div>
          </div>
        )}
        {/* A forma dos pratos (a mesa posta): o mesmo segmentado da forma do tapete, só com o nome. */}
        {tipo === 'pratos' && onFormaDosPratosChange !== undefined && (
          <div className="lb-field">
            <span className="lb-label">Forma</span>
            <div className="lb-seg" role="radiogroup" aria-label="Forma">
              {FORMAS_DOS_PRATOS.map((opcao) => (
                <button
                  key={opcao}
                  type="button"
                  role="radio"
                  aria-checked={formaDosPratos(prop) === opcao}
                  className="lb-seg__option"
                  onClick={() => onFormaDosPratosChange(prop.id, opcao)}
                >
                  {ROTULO_FORMA_DOS_PRATOS[opcao]}
                </button>
              ))}
            </div>
          </div>
        )}
        {/* O fogo da lareira e da fornalha: o mesmo segmentado da forma dos pratos. Apagado, a chama e o brilho somem e sobra a lenha fria.
            O holofote (14/11/2026) usa o mesmo, com o nome "Luz": apagado, a luz do mapa some e a lente fica escura. */}
        {ehMovelQueAcende(tipo) && onFogoChange !== undefined && (
          <div className="lb-field">
            <span className="lb-label">{rotuloDoAcender(tipo)}</span>
            <div className="lb-seg" role="radiogroup" aria-label={rotuloDoAcender(tipo)}>
              {FOGOS_DO_MOVEL.map((opcao) => (
                <button
                  key={opcao}
                  type="button"
                  role="radio"
                  aria-checked={fogoDoMovel(prop) === opcao}
                  className="lb-seg__option"
                  onClick={() => onFogoChange(prop.id, opcao)}
                >
                  {ROTULO_DO_FOGO_DO_MOVEL[opcao]}
                </button>
              ))}
            </div>
          </div>
        )}
        {/* A forma dos troncos e do feno: o mesmo segmentado da forma dos pratos. Trocar leva a pegada
            para a da forma nova (como no tapete); esticado à mão, a forma continua marcada. */}
        {ehMovelDePilha(tipo) && onFormaDaPilhaChange !== undefined && (
          <div className="lb-field">
            <span className="lb-label">Forma</span>
            <div className="lb-seg" role="radiogroup" aria-label="Forma">
              {FORMAS_DA_PILHA[tipo].map((opcao) => (
                <button
                  key={opcao}
                  type="button"
                  role="radio"
                  aria-checked={formaDaPilha(tipo, prop.mobiliaForma) === opcao}
                  className="lb-seg__option"
                  onClick={() => onFormaDaPilhaChange(prop.id, opcao)}
                >
                  {ROTULO_DA_FORMA_DA_PILHA[opcao]}
                </button>
              ))}
            </div>
          </div>
        )}
        {/* O chafariz: a forma (a bacia redonda ou a oitavada) e a água, no mesmo segmentado da lareira.
            Desligada, o jato, as gotas e os anéis somem e a água fica parada na bacia. */}
        {tipo === 'chafariz' && onFormaDoChafarizChange !== undefined && (
          <div className="lb-field">
            <span className="lb-label">Forma</span>
            <div className="lb-seg" role="radiogroup" aria-label="Forma">
              {FORMAS_DO_CHAFARIZ.map((opcao) => (
                <button
                  key={opcao}
                  type="button"
                  role="radio"
                  aria-checked={formaDoChafariz(prop.mobiliaForma) === opcao}
                  className="lb-seg__option"
                  onClick={() => onFormaDoChafarizChange(prop.id, opcao)}
                >
                  {ROTULO_DA_FORMA_DO_CHAFARIZ[opcao]}
                </button>
              ))}
            </div>
          </div>
        )}
        {tipo === 'chafariz' && onAguaDoChafarizChange !== undefined && (
          <div className="lb-field">
            <span className="lb-label">Água</span>
            <div className="lb-seg" role="radiogroup" aria-label="Água">
              {AGUAS_DO_CHAFARIZ.map((opcao) => (
                <button
                  key={opcao}
                  type="button"
                  role="radio"
                  aria-checked={aguaDoChafariz(prop.mobiliaForma) === opcao}
                  className="lb-seg__option"
                  onClick={() => onAguaDoChafarizChange(prop.id, opcao)}
                >
                  {ROTULO_DA_AGUA_DO_CHAFARIZ[opcao]}
                </button>
              ))}
            </div>
          </div>
        )}
        {/* O moinho: o Clássico (pedra, telhado em cone, 4 velas de lona) ou a Torre (branca, cúpula azul,
            varanda de madeira, 6 velas azuis). O tamanho e o vento ficam. */}
        {tipo === 'moinho' && onFormaDoMoinhoChange !== undefined && (
          <div className="lb-field">
            <span className="lb-label">Forma</span>
            <div className="lb-seg" role="radiogroup" aria-label="Forma">
              {FORMAS_DO_MOINHO.map((opcao) => (
                <button
                  key={opcao}
                  type="button"
                  role="radio"
                  aria-checked={formaDoMoinho(prop.mobiliaForma) === opcao}
                  className="lb-seg__option"
                  onClick={() => onFormaDoMoinhoChange(prop.id, opcao)}
                >
                  {ROTULO_DA_FORMA_DO_MOINHO[opcao]}
                </button>
              ))}
            </div>
          </div>
        )}
        {/* Os objetos de vento: as pás girando devagar ou paradas, no mesmo segmentado da água. */}
        {ehMovelDeVento(tipo) && onVentoChange !== undefined && (
          <div className="lb-field">
            <span className="lb-label">Vento</span>
            <div className="lb-seg" role="radiogroup" aria-label="Vento">
              {VENTOS_DO_MOVEL.map((opcao) => (
                <button
                  key={opcao}
                  type="button"
                  role="radio"
                  aria-checked={ventoDoMovel(prop.mobiliaForma) === opcao}
                  className="lb-seg__option"
                  onClick={() => onVentoChange(prop.id, opcao)}
                >
                  {ROTULO_DO_VENTO[opcao]}
                </button>
              ))}
            </div>
          </div>
        )}
        {/* A ponte: tábuas com corrimão, o arco de pedra ou a pênsil de corda, no mesmo segmentado do chafariz.
            O tamanho e o giro ficam (o mestre pode ter esticado a ponte por cima do rio). */}
        {tipo === 'ponte' && onFormaDaPonteChange !== undefined && (
          <div className="lb-field">
            <span className="lb-label">Forma</span>
            <div className="lb-seg" role="radiogroup" aria-label="Forma">
              {FORMAS_DA_PONTE.map((opcao) => (
                <button
                  key={opcao}
                  type="button"
                  role="radio"
                  aria-checked={formaDaPonte(prop.mobiliaForma) === opcao}
                  className="lb-seg__option"
                  onClick={() => onFormaDaPonteChange(prop.id, opcao)}
                >
                  {ROTULO_DA_FORMA_DA_PONTE[opcao]}
                </button>
              ))}
            </div>
          </div>
        )}
        {/* A cova: as três versões do estúdio no estilo Atual (o monte fresco, o antigo com mato, a roda de
            pedras). Só onde o desenho as mostra: no Desenhado a cova é a arte do estúdio, uma só, e no
            Simples é a silhueta; lá o segmentado não teria efeito e some. A versão fica gravada. */}
        {/* A NEVE da montanha (16/11/2026): Sem | Com. Só onde o desenho a mostra (o Atual sem o Desenhado), como a
            versão da cova; a neve fica gravada e a pegada não muda. */}
        {ehMontanha(tipo) && onNeveDaMontanhaChange !== undefined && meioTermoLigado() && !desenhadoLigado() && (
          <div className="lb-field">
            <span className="lb-label">Neve</span>
            <div className="lb-seg" role="radiogroup" aria-label="Neve">
              {NEVES_DA_MONTANHA.map((opcao) => (
                <button
                  key={opcao}
                  type="button"
                  role="radio"
                  aria-checked={neveDaMontanha(prop.mobiliaForma) === opcao}
                  className="lb-seg__option"
                  onClick={() => onNeveDaMontanhaChange(prop.id, opcao)}
                >
                  {ROTULO_DA_NEVE_DA_MONTANHA[opcao]}
                </button>
              ))}
            </div>
          </div>
        )}
        {tipo === 'cova' && onFormaDaCovaChange !== undefined && meioTermoLigado() && !desenhadoLigado() && (
          <div className="lb-field">
            <span className="lb-label">Versão</span>
            <div className="lb-seg" role="radiogroup" aria-label="Versão">
              {FORMAS_DA_COVA.map((opcao) => (
                <button
                  key={opcao}
                  type="button"
                  role="radio"
                  aria-checked={formaDaCova(prop.mobiliaForma) === opcao}
                  className="lb-seg__option"
                  onClick={() => onFormaDaCovaChange(prop.id, opcao)}
                >
                  {ROTULO_DA_FORMA_DA_COVA[opcao]}
                </button>
              ))}
            </div>
          </div>
        )}
        {/* VERSÃO DENTRO DO OBJETO (I0-a, 28/11/2026): um segmentado só para todo tipo da tabela
            `lib/mobilia/versoes.ts`. Como o da cova, só onde o desenho a mostra (o Atual sem o Desenhado):
            no Simples o objeto é a silhueta e o segmentado não teria efeito. A pegada muda só na versão que tem a
            dela (a pilha, o trio), e nunca no objeto que o mestre esticou. */}
        {/* A PINTURA DE PAREDE (28/11/2026): a pintura, a moldura e o tamanho num lugar só, e o encaixe da imagem do
            mestre. Em todo estilo: o tamanho mexe na pegada e a imagem do mestre aparece também no Simples. */}
        {tipo === 'pintura' && onPinturaChange !== undefined && <PinturaControls prop={prop} onChange={onPinturaChange} />}
        {/* A bandeira, o tapete, a torre-farol e o círculo de pouso, que recebem a imagem do mestre: a mesma escolha, sem moldura nem tamanho. */}
        {tipo !== 'pintura' && aceitaImagemDoMestre(tipo) && onPinturaChange !== undefined && <VersaoComImagem prop={prop} onChange={onPinturaChange} />}
        {/* A COMPORTA fica fora (volta 3 do conselho, 14/12/2026): abrir e fechar é a seção Comporta da ficha
            (`trocarComporta`, que liga o "Corta a água" da comporta antiga). Dois controles do mesmo estado, e o
            daqui baixava a folha sem secar o rio. */}
        {/* A grade, a jaula e o portão ligados também: a versão é o aberto e o fechado do "Abre e fecha". E o pórtico detector: a
            versão dele é o ligado e o desligado do interruptor abaixo. Com uma opção só (as outras se aposentaram), não há o que escolher. */}
        {versoes !== undefined && opcoesDeVersao.length > 1 && !aceitaImagemDoMestre(tipo) && tipo !== 'comporta' && !ehDetector(tipo) && !abreEFechaLigado(prop) && !ehPlaca(prop) && onVersaoChange !== undefined && meioTermoLigado() && !desenhadoLigado() && (
          <div className="lb-field">
            <span className="lb-label">{versoes.rotulo}</span>
            {/* Quatro nomes não cabem numa fila na largura do livro (o "De viagem" da mesa de alquimia saía do painel). */}
            <div className={`lb-seg${opcoesDeVersao.length === 4 ? ' lb-seg--pairs' : opcoesDeVersao.length > 4 ? ' lb-seg--grid' : ''}`} role="radiogroup" aria-label={versoes.rotulo}>
              {opcoesDeVersao.map((opcao) => (
                <button
                  key={opcao.id}
                  type="button"
                  role="radio"
                  aria-checked={versaoEmVigor(tipo, prop.mobiliaVersao) === opcao.id}
                  className="lb-seg__option"
                  onClick={() => onVersaoChange(prop.id, opcao.id)}
                >
                  {opcao.nome}
                </button>
              ))}
            </div>
          </div>
        )}
        {/* AS LUZES QUE ANDAM e o texto do letreiro (26/12/2026, o Cassino). */}
        {ehLuminoso(tipo) && <LuzesDoObjeto prop={prop} onMudar={(luminoso) => onAparenciaChange(prop.id, { luminoso })} />}
        {/* A LUZ DA PEÇA (29/12/2026, as cavernas): a cor e o alcance de tudo que ilumina; a força da peça com lâmpada está logo acima, e a da máquina, no efeito dela, logo abaixo. */}
        {temLuz(tipo) && !versaoSemLuz(tipo, prop.mobiliaVersao) && <LuzDaPeca prop={prop} semForca={forcaEmOutroCampo(tipo)} onMudar={(luz) => onAparenciaChange(prop.id, { luz })} />}
        {/* OS EFEITOS DA MÁQUINA (29/12/2026): o giro, o vapor, a fumaça, a faísca, a fornalha e a luz. */}
        {temEfeitos(tipo) && <EfeitosDaPeca prop={prop} onMudar={(efeitos) => onAparenciaChange(prop.id, { efeitos })} />}
        {/* O QUE VOA (30/12/2026): os gomos, as hélices, a escada e o emblema, os mesmos do veículo. */}
        <FormaDoDirigivelControls prop={prop} onMudar={(mudanca) => onAparenciaChange(prop.id, mudanca)} />
        {/* O PÓRTICO DETECTOR (28/12/2026): em todo estilo, porque o apito não depende do desenho. */}
        {ehDetector(tipo) && onVersaoChange !== undefined && (
          <DetectorDoObjeto prop={prop} onVersao={(versao) => onVersaoChange(prop.id, versao)} onMudar={(detector) => onAparenciaChange(prop.id, { detector })} />
        )}
        {/* O RELÓGIO DA TORRE e a CORRIDA DE ANIMAIS (31/12/2026). */}
        {ehRelogioDaCena(tipo) && <RelogioDoObjeto key={prop.id} prop={prop} onMudar={(relogio) => onAparenciaChange(prop.id, { relogio })} />}
        {ehPistaDeCorrida(tipo) && <CorridaDoObjeto prop={prop} onMudar={(corrida) => onAparenciaChange(prop.id, { corrida })} />}
        {/* O tamanho só existe no fogo: os três de partida, no mesmo segmentado. */}
        {tipo === 'fogo' && onTamanhoDoFogoChange !== undefined && (
          <div className="lb-field">
            <span className="lb-label">Tamanho</span>
            <div className="lb-seg" role="radiogroup" aria-label="Tamanho">
              {TAMANHOS_DO_FOGO.map((opcao) => (
                <button
                  key={opcao}
                  type="button"
                  role="radio"
                  aria-checked={tamanhoDoFogo(prop.width, prop.height, grade) === opcao}
                  className="lb-seg__option"
                  onClick={() => onTamanhoDoFogoChange(prop.id, opcao)}
                >
                  {ROTULO_DO_TAMANHO_DO_FOGO[opcao]}
                </button>
              ))}
            </div>
          </div>
        )}
        {/* DESENHO (Meio-Termo, MT12): a versão com textura (o padrão) ou a EM LINHAS, a de antes,
            com cor livre. Só nos 11 móveis de antes (a peça nova nasceu com textura) e só com a
            chave de obra: sem ela tudo já é o desenho de linhas, e controle sem efeito não entra. */}
        {meioTermoLigado() && ofereceDesenhoEmLinhas(tipo) && (
          <div className="lb-field">
            <span className="lb-label">Desenho</span>
            <div className="lb-seg" role="radiogroup" aria-label="Desenho">
              {DESENHOS_DO_MOVEL.map((opcao) => (
                <button
                  key={opcao.rotulo}
                  type="button"
                  role="radio"
                  aria-checked={(prop.mobiliaDesenho === 'linhas') === (opcao.desenho === 'linhas')}
                  className="lb-seg__option"
                  onClick={() => onAparenciaChange(prop.id, { desenho: opcao.desenho })}
                >
                  {opcao.rotulo}
                </button>
              ))}
            </div>
          </div>
        )}
        {/* VISTA 3/4 DESTE MÓVEL (Meio-Termo, MT11; por objeto desde 15/11/2026): no fim do essencial.
            Só com a chave de obra (sem ela a vista não desenha nada) e só onde a vista muda o desenho:
            no tapete e no desenho de linhas, controle sem efeito não entra. */}
        {meioTermoLigado() && aceitaTresQuartos(prop) && <VistaTresQuartosDoMovel prop={prop} />}
      </section>
    )
  }

  // COM COR À ESCOLHA (a Marinha, 25/12/2026): as duas tintas do objeto, e a escolha fica lembrada para o próximo.
  const pintura = pinturaEmVigor(prop)
  if (pintura !== null) {
    return (
      <section className="lb-section">
        <PinturaDaPeca
          pintura={pintura}
          paleta={paletaDoObjeto(tipo)}
          onEscolher={(nova, tinta) => {
            lembrarCorDoObjeto(nova, tipo)
            const campos = camposDaPintura(nova, tipo)
            // O arrasto manda só a tinta dele: a loja junta num Ctrl+Z os passos seguidos de uma cor só.
            if (tinta === 'corpo') onAparenciaChange(prop.id, { cor: campos.cor })
            else if (tinta === 'faixa') onAparenciaChange(prop.id, { corDaLinha: campos.corDaLinha })
            else onAparenciaChange(prop.id, campos)
          }}
        />
      </section>
    )
  }

  // COM TEXTURA (a peça nova sempre; os 11 de antes com o Meio-Termo e sem pedir linhas): a aparência é o
  // MATERIAL (o hex oficial nos campos de cor de sempre). "Preencher" e a cor livre só no desenho de linhas.
  if (saiComTextura(prop, meioTermoLigado())) return <MaterialDaPeca prop={prop} tipo={tipo} onAparenciaChange={onAparenciaChange} />

  const corId = `${baseId}-cor`
  const corDaLinhaId = `${baseId}-cor-da-linha`
  const preenchido = prop.mobiliaPreenchido !== false
  // O que o tecido pinta sem cor própria: a "Cor" da cama, ou o tom da cama padrão no chão padrão.
  const corDaCama = normalizarCorDoMovel(prop.mobiliaCor) ?? COR_DA_CAMA_PADRAO

  return (
    <section className="lb-section">
      {/* Móvel vazado (a cerca) não tem fundo: "Preencher" e "Cor" não teriam o que pintar. */}
      {!ehMovelVazado(tipo) && (
        <>
          <Toggle label="Preencher" checked={preenchido} onChange={(ligado) => onAparenciaChange(prop.id, { preenchido: ligado })} />
          {/* Sem "Preencher" não há fundo para a "Cor" pintar: escolher ali não
              mudaria nada na tela, então o campo fica inerte (e guarda a cor, que
              volta quando o fundo volta). */}
          <CampoDeCor
            id={corId}
            rotulo="Cor"
            corPropria={normalizarCorDoMovel(prop.mobiliaCor)}
            corPadrao={COR_PADRAO}
            desabilitado={!preenchido}
            onEscolher={(cor) => onAparenciaChange(prop.id, { cor })}
            padrao={{ rotulo: 'Padrão da cor', onPadrao: () => onAparenciaChange(prop.id, { cor: null }) }}
          />
          {/* CAMA EM TRÊS CORES: a "Cor" fica na madeira; travesseiro e cobertor
              têm a paleta de tecido. Sem "Preencher" também ficam inertes (não
              há fundo onde o tecido entre). */}
          {tipo === 'catre' && (
            <>
              <CampoDeTecido
                id={`${baseId}-cor-do-travesseiro`}
                rotulo="Cor do travesseiro"
                corPropria={normalizarCorDeTecido(tipo, prop.mobiliaCorDoTravesseiro)}
                corDaCama={corDaCama}
                desabilitado={!preenchido}
                onEscolher={(corDoTravesseiro) => onAparenciaChange(prop.id, { corDoTravesseiro })}
              />
              <CampoDeTecido
                id={`${baseId}-cor-do-cobertor`}
                rotulo="Cor do cobertor"
                corPropria={normalizarCorDeTecido(tipo, prop.mobiliaCorDoCobertor)}
                corDaCama={corDaCama}
                desabilitado={!preenchido}
                onEscolher={(corDoCobertor) => onAparenciaChange(prop.id, { corDoCobertor })}
              />
            </>
          )}
        </>
      )}
      <CampoDeCor
        id={corDaLinhaId}
        rotulo="Cor da linha"
        corPropria={normalizarCorDoMovel(prop.mobiliaCorDaLinha)}
        corPadrao={COR_DA_LINHA_PADRAO}
        desabilitado={false}
        onEscolher={(corDaLinha) => onAparenciaChange(prop.id, { corDaLinha })}
        padrao={{ rotulo: 'Padrão da cor da linha', onPadrao: () => onAparenciaChange(prop.id, { corDaLinha: null }) }}
      />
    </section>
  )
}
