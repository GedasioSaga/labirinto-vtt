import { Fragment, memo, useCallback, useLayoutEffect, useMemo, useRef, type ComponentType, type ReactNode } from 'react'
import type { DrawingTool } from '../../types/tools'
import { TOOL_SHORTCUTS } from '../../lib/keymap'
import { CAMADAS_DO_CHAO } from '../../lib/camadasDoChao'
import { BaldeIcon, EllipseIcon, FloorIcon, PathIcon, RegularPolygonIcon, RoomIcon, TrilhosIcon } from '../icons'
import { ATALHO_DA_ARVORE, CONSTRUCAO_TIPO_GROUP, TOOL_VARIANTS, clusterVariantGroups, type ToolVariantGroup, type ToolVariantStoreKey } from '../../lib/toolVariants'
import { NOME_DA_FERRAMENTA_CONSTRUCAO } from '../../lib/mobilia/construcoes'
import { useConfiguracoesDoMapaStore } from '../../stores/configuracoesDoMapaStore'
import { useLivroDoMestreStore } from '../../stores/livroDoMestreStore'
import { DICAS_DA_FICHA, DICA_DA_FICHA_PENHASCO_FORA_DO_CONTINENTE, DICA_DA_FICHA_SALA_LIVRE_PAREDE, TOOL_LABELS, clusterOfTool } from '../labels'
import { isContinente } from '../../lib/marcadorDeContinente'
import { useMapStore } from '../../stores/mapStore'
import { useTerrenoStore } from '../../stores/terrenoStore'
import { MATERIAL_DA_CARA } from '../../regras/ceu/plataforma'
import { acharPlataformasProntas, PLATAFORMAS_PRONTAS } from '../ceu/plataformasProntas'
import { acharTrilhos, escolherTrilho } from '../ferrovia/acharTrilhos'
import { FormaEmAnelIcon, FormaEmLIcon, FormaLivreIcon } from '../ceu/icones'
import { eixoDaVariante, type ToolVariantBindings } from '../ToolVariantMenu'
import { BLOCOS_VISTOS_DE_CIMA, acharNosBlocos } from '../carimbos/biblioteca'
import { TOOL_ICONS } from '../toolIcons'
import { Cabeca, CabecaMedalha } from '../grimorio/Cabeca'
import { CampoSeg } from '../grimorio/CampoSeg'
import { Nota, type NotaProps } from '../grimorio/Nota'
import { EscolhaDoObjeto, acharNasOpcoes, type AchadoDeOutraFerramenta, type DaOutraFerramenta } from './EscolhaDoObjeto'
import { ehObjetoTracado, jeitoDoFio } from '../../lib/mobilia/fio'
import { acharLugares, escolherLugar } from '../lugares/acharLugares'
import { LugaresProntos } from '../lugares/LugaresProntos'
import { acharBases, escolherBase } from '../marinha/acharBases'
import { BasesDaMarinha } from '../marinha/BasesDaMarinha'
import { MiniaturaDaBase } from '../marinha/MiniaturaDaBase'
import { acharMegas, escolherMega } from '../megaestruturas/acharMegas'
import { Megaestruturas } from '../megaestruturas/Megaestruturas'
import { MiniaturaDaMega } from '../megaestruturas/MiniaturaDaMega'
import { MiniaturaDoLugar } from '../lugares/MiniaturaDoLugar'
import { FazerCom } from '../formaDoTraco/FazerCom'
import { FORMAS } from '../formaDoTraco/dicas'
import { salaSemCanto, useFormaNaMao, type FerramentaComForma } from '../../stores/formaDasFerramentas'
import { FrestasDoMapa } from './FrestasDoMapa'
import { TracadoDaParede } from './TracadoDaParede'
import { TracadoDoMuroDeFogo } from './TracadoDoMuroDeFogo'
import './fichaDaFerramenta.css'

/** O ícone da medalha (o CSS da cabeça fixa 22 px; o tamanho aqui é só o desenho de partida). */
const TAMANHO_DA_MEDALHA = 22
/** O ícone de cada opção do grupo Forma, o mesmo das opções do cantinho da barra. */
const TAMANHO_DA_OPCAO = 16
/** Mais opções que isto não cabem numa linha de 238 px: viram grade, como as formas do protótipo. */
const OPCOES_NUMA_LINHA = 3

/**
 * Eixos que a ficha da ferramenta já mostra pelos controles de sempre: "Parede
 * interna", "Tipo de porta", "Hachurado" e "Lados". Repeti-los como variante
 * seriam dois controles para a mesma escolha, um embaixo do outro.
 */
const EIXOS_JA_NA_FICHA: ReadonlySet<ToolVariantStoreKey> = new Set<ToolVariantStoreKey>(['wallKind', 'doorKind', 'regionFillPattern', 'polygonSides'])

/**
 * As variantes da ferramenta que a ficha mostra, na ordem do cantinho da barra
 * (`clusterVariantGroups`/`TOOL_VARIANTS`): a escolha da forma (Sala, Desenho,
 * Objeto) e os eixos prontos dela, menos os que a ficha já tem
 * (`EIXOS_JA_NA_FICHA`). Os mesmos eixos, a mesma store: a ficha é um segundo
 * caminho até a escolha, não uma escolha nova.
 */
export function variantesDaFicha(ferramenta: DrawingTool): ToolVariantGroup[] {
  const grupo = clusterOfTool(ferramenta)
  const entrada = TOOL_VARIANTS[ferramenta]
  const grupos = grupo !== null ? clusterVariantGroups(grupo, ferramenta) : entrada?.available === true ? entrada.groups : []
  return grupos.filter((g) => !EIXOS_JA_NA_FICHA.has(g.storeKey))
}

/**
 * O que a ferramenta não ajusta antes de criar e mora na ficha do item ou em
 * outro lugar: uma frase, para o mestre não procurar na barra.
 */
const NOTAS_DA_FICHA: Partial<Record<DrawingTool, string>> = {
  light: 'Cor, intensidade e "vista de longe" se ajustam na ficha da luz, depois de criada.',
  stair: 'Sentido, forma e para onde leva se ajustam na ficha da escada, depois de criada.',
  concealZone: 'Nome e "Revelar para jogadores" ficam na ficha da zona, depois de criada.',
  measure: 'A escala e o jeito de medir mudam nas Configurações do mapa.',
}

/** Só a da régua manda a um lugar; as outras falam da ficha que ainda vai nascer. */
const IR_DA_NOTA: Partial<Record<DrawingTool, NotaProps['ir']>> = {
  measure: { rotulo: 'Abrir a Medição', onClick: () => useConfiguracoesDoMapaStore.getState().abrir('medicao') },
}

/** O Chão: o estilo do chão do MAPA inteiro mora na página Cena, a um clique daqui. */
const NOTA_DO_CHAO = 'Cor do chão, contorno e moldura do mapa ficam no marcador Cena.'

/**
 * "Ir para Cena": a página Cena entra (animada só pelo ponteiro, como pelo
 * marcador; pelo teclado, troca na hora) e o foco vai ao "Chão do mapa" — o
 * link some junto com a Ficha, e o foco não pode cair no nada.
 */
function irAoChaoDoMapa(peloPonteiro: boolean): void {
  useLivroDoMestreStore.getState().abrirPagina('cena', peloPonteiro)
  requestAnimationFrame(() => {
    document.querySelector<HTMLElement>('.gr-folha[data-pagina="cena"] [data-secao="floor"] .gr-ficha__cab')?.focus()
  })
}

function iconeDaOpcao(ferramenta: DrawingTool): ReactNode {
  const Icone = TOOL_ICONS[ferramenta]
  return Icone ? <Icone size={TAMANHO_DA_OPCAO} /> : null
}

/** As formas do Chão com os desenhos do protótipo (sala, elipse, polígono, caminho, blocos, balde). */
const ICONES_DA_FORMA_DO_CHAO: Partial<Record<string, ComponentType<{ size?: number }>>> = {
  // CHÃO E CAMINHO (12/11/2026): a forma Caminho leva o desenho da ferramenta Caminho que saiu da barra.
  caminho: PathIcon,
  rect: RoomIcon,
  ellipse: EllipseIcon,
  polygon: RegularPolygonIcon,
  emL: FormaEmLIcon,
  anel: FormaEmAnelIcon,
  livre: FormaLivreIcon,
  corridor: PathIcon,
  blocos: FloorIcon,
  balde: BaldeIcon,
}

/**
 * A pinta de cor da tinta (a camada do Chão), no lugar do ícone. "Chão" não tem
 * cor própria — é a do chão do mapa —, então vira só o anel.
 */
function PintaDaTinta({ cor }: { cor: string | null }) {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
      {cor === null ? <circle cx="10" cy="10" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.4" /> : <circle cx="10" cy="10" r="6" fill={cor} />}
    </svg>
  )
}

/** O desenho de cada opção que o cantinho da barra não tem: as formas e as tintas do Chão. */
function iconeDaFicha(grupo: ToolVariantGroup, id: string): ReactNode {
  if (grupo.storeKey === 'floorShapeKind') {
    const Icone = ICONES_DA_FORMA_DO_CHAO[id]
    return Icone ? <Icone size={TAMANHO_DA_OPCAO} /> : undefined
  }
  if (grupo.storeKey === 'floorCamada') return <PintaDaTinta cor={CAMADAS_DO_CHAO.find((camada) => camada.id === id)?.color ?? null} />
  return undefined
}

/**
 * Eixo que só vale com uma forma do Chão escolhida: o tamanho do pincel com o
 * Pincel de blocos, os lados com o Polígono regular. A ficha mostra só quando
 * vale, como o protótipo; o valor fica guardado (o cantinho da barra mostra
 * sempre).
 */
function grupoValeAgora(grupo: ToolVariantGroup, variantes: ToolVariantBindings): boolean {
  if (grupo.storeKey === 'floorBrushSize') return variantes.floorShapeKind.value === 'blocos'
  if (grupo.storeKey === 'floorPolygonSides') return variantes.floorShapeKind.value === 'polygon'
  // Pedra ou Linha só no Desenhado: no Atual e no Simples a parede já é linha.
  if (grupo.storeKey === 'wallFeitio') return variantes.estiloDoMapa.value === 'desenhado'
  // O material só com "Com textura" (a escolha fica guardada com "Só linhas").
  if (grupo.storeKey === 'wallMaterial') return variantes.wallAcabamento.value === 'textura'
  if (grupo.storeKey === 'roomFreeRounded') return !salaSemCanto()
  return true
}

/** Os carimbos vistos de cima que a busca do Objeto acha, com o desenho da ferramenta deles. */
function acharCarimbos(consulta: string): AchadoDeOutraFerramenta[] {
  const Icone = TOOL_ICONS[ATALHO_DA_ARVORE.ferramenta]
  return acharNosBlocos(BLOCOS_VISTOS_DE_CIMA, consulta).flatMap(({ azulejos }) => azulejos.map(({ cara, nome }) => ({ id: cara.id, label: nome, icon: Icone && <Icone size={TAMANHO_DA_OPCAO} /> })))
}

/**
 * O que a busca do Objeto acha em outras ferramentas. As construções são decisão do mestre (12/11/2026): escolher uma leva
 * à ferramenta Construção com ela escolhida, para quem procura "torre" onde sempre procurou não achar que sumiu. Os
 * carimbos entraram em 29/12/2026, pela mesma razão: a pedra solta, a raiz e a estalagmite são carimbo. A plataforma no
 * ar (30/12/2026) é uma peça de Chão: quem procura "ilha" ou "passarela" sai com o Chão armado para desenhar uma.
 * O lugar pronto (30/12/2026) abre a seção dele, com o lugar já escolhido.
 */
function outrasFerramentas(variantes: ToolVariantBindings): DaOutraFerramenta[] {
  const construcoes = eixoDaVariante(CONSTRUCAO_TIPO_GROUP, variantes, iconeDaOpcao)
  return [
    {
      nome: 'Lugares prontos',
      achar: (consulta) => acharLugares(consulta).map(({ tipo, nome }) => ({ id: tipo, label: nome, icon: <MiniaturaDoLugar tipo={tipo} /> })),
      escolher: escolherLugar,
    },
    {
      nome: 'Bases da Marinha',
      achar: (consulta) => acharBases(consulta).map(({ tipo, nome }) => ({ id: tipo, label: nome, icon: <MiniaturaDaBase tipo={tipo} /> })),
      escolher: escolherBase,
    },
    {
      nome: 'Megaestruturas',
      achar: (consulta) => acharMegas(consulta).map(({ tipo, nome }) => ({ id: tipo, label: nome, icon: <MiniaturaDaMega tipo={tipo} /> })),
      escolher: escolherMega,
    },
    {
      nome: 'Trilhos e trens',
      achar: (consulta) => acharTrilhos(consulta).map(({ id, nome }) => ({ id, label: nome, icon: <TrilhosIcon size={TAMANHO_DA_OPCAO} /> })),
      escolher: escolherTrilho,
    },
    {
      nome: NOME_DA_FERRAMENTA_CONSTRUCAO,
      achar: (consulta) => acharNasOpcoes(construcoes.opcoes, consulta),
      escolher: (id) => {
        construcoes.escolher(id)
        variantes.drawShape.onChange('construcao')
      },
    },
    {
      nome: TOOL_LABELS[ATALHO_DA_ARVORE.ferramenta] ?? 'Carimbos',
      achar: acharCarimbos,
      escolher: (id) => {
        const { setCarimboEscolhido, setCarimboModo } = useMapStore.getState()
        // Com a Borracha como última escolha, o clique no mapa apagaria carimbos em vez de pôr este (o atalho da árvore). Vem antes da
        // escolha: o que se puxa em traço (o Veio de lava) liga o Traço ao ser escolhido, e o Carimbo o desligaria.
        setCarimboModo('carimbo')
        setCarimboEscolhido(id)
        variantes.drawShape.onChange(ATALHO_DA_ARVORE.ferramenta)
      },
    },
    {
      nome: TOOL_LABELS.floor ?? 'Chão',
      achar: (consulta) => acharPlataformasProntas(consulta).map(({ id, nome }) => ({ id, label: nome, icon: <FloorIcon size={TAMANHO_DA_OPCAO} /> })),
      escolher: (id) => {
        const pronta = PLATAFORMAS_PRONTAS.find((p) => p.id === id)
        if (pronta === undefined) return
        const { setFloorShapeKind, setFloorOp, setActiveTool } = useMapStore.getState()
        useTerrenoStore.getState().definirFlutua({ cara: pronta.cara }, { material: MATERIAL_DA_CARA[pronta.cara], borda: 0 })
        useTerrenoStore.getState().definirLargura(pronta.larguraEmCasas)
        setFloorOp('add')
        setFloorShapeKind(pronta.forma)
        setActiveTool('floor')
      },
    },
  ]
}

/** As ferramentas de canto a canto: o "Fazer com" vem logo depois do primeiro grupo delas. As outras o têm nos controles de sempre. */
const FORMA_DA_FICHA: Partial<Record<DrawingTool, FerramentaComForma>> = { roomFree: 'sala', region: 'regiao', concealZone: 'zonaOculta' }

/** Os três leem sozinhos o que precisam: o mapa mudar não os desenha de novo. */
const Prontos = memo(function Prontos() {
  return (
    <>
      <LugaresProntos />
      <BasesDaMarinha />
      <Megaestruturas />
    </>
  )
})
const EscolhaGuardada = memo(EscolhaDoObjeto)

/**
 * A lista dos objetos (ou das construções) na ficha. São centenas de botões, e a ficha se desenha de novo a cada mudança do mapa: o que vai para a
 * lista fica parado, e as funções chamam sempre as escolhas de agora.
 */
function CampoDoObjeto({ grupo, variantes, comOutras }: { grupo: ToolVariantGroup; variantes: ToolVariantBindings; comOutras: boolean }) {
  const { marcada, escolher } = eixoDaVariante(grupo, variantes, iconeDaOpcao)
  const agora = useRef({ escolher, variantes })
  useLayoutEffect(() => {
    agora.current = { escolher, variantes }
  })
  // As opções vêm do catálogo do grupo; das variantes só saem a marcada e o `escolher`.
  const opcoes = useMemo(() => eixoDaVariante(grupo, agora.current.variantes, iconeDaOpcao).opcoes, [grupo])
  const escolherAgora = useCallback((id: string) => agora.current.escolher(id), [])
  const dasOutras = useMemo((): DaOutraFerramenta[] | undefined => {
    if (!comOutras) return undefined
    const deAgora = (nome: string): DaOutraFerramenta | undefined => outrasFerramentas(agora.current.variantes).find((o) => o.nome === nome)
    return outrasFerramentas(agora.current.variantes).map((outra) => ({
      ...outra,
      achar: (consulta) => deAgora(outra.nome)?.achar(consulta) ?? [],
      escolher: (id) => deAgora(outra.nome)?.escolher(id),
    }))
  }, [comOutras])
  return (
    <>
      <Prontos />
      {/* O muro de fogo (15/11/2026) é traçado, não posto: o jeito de traçar fica em cima da lista, à vista sem rolar. */}
      {comOutras && marcada !== null && ehObjetoTracado(marcada) && <TracadoDoMuroDeFogo fio={jeitoDoFio(marcada)} />}
      <EscolhaGuardada rotulo={grupo.label} opcoes={opcoes} marcada={marcada} escolher={escolherAgora} dasOutrasFerramentas={dasOutras} />
    </>
  )
}

function CampoDaVariante({ grupo, variantes }: { grupo: ToolVariantGroup; variantes: ToolVariantBindings }) {
  const { opcoes, marcada, escolher } = eixoDaVariante(grupo, variantes, iconeDaOpcao)
  // Os 48 objetos não cabem numa grade só: grupos, busca e "Usados há pouco" (pedido de 10/11/2026).
  if (grupo.storeKey === 'mobiliaTipo') {
    return <CampoDoObjeto grupo={grupo} variantes={variantes} comOutras />
  }
  if (grupo.storeKey === 'construcaoTipo') {
    return <CampoDoObjeto grupo={grupo} variantes={variantes} comOutras={false} />
  }

  const comIcone = opcoes.map((opcao) => ({ ...opcao, icon: opcao.icon ?? iconeDaFicha(grupo, opcao.id) }))
  // Com ícone, três opções já pedem a grade (ícone em cima do nome, como as formas do protótipo).
  const temIcone = comIcone.some((opcao) => opcao.icon !== undefined && opcao.icon !== null)
  const emGrade = opcoes.length > OPCOES_NUMA_LINHA || (temIcone && opcoes.length > 2)
  return (
    <CampoSeg
      rotulo={grupo.label}
      forma={emGrade ? 'grade' : 'linha'}
      opcoes={comIcone.map((opcao) => ({ valor: opcao.id, rotulo: opcao.label, icone: opcao.icon, atalho: opcao.atalho }))}
      valor={marcada ?? ''}
      onChange={escolher}
    />
  )
}

export interface FichaDaFerramentaProps {
  ferramenta: DrawingTool
  /**
   * As preferências da PRÓXIMA peça, as mesmas do cantinho da barra (App.tsx).
   * Ausente, a ficha mostra só os controles de sempre (`children`).
   */
  variantes?: ToolVariantBindings
  /** Os controles da ferramenta, os de sempre (`PropertiesPanel`), dentro do cartão. */
  children?: ReactNode
}

/**
 * A ficha da ferramenta armada, com nada selecionado: a cabeça (medalha com o
 * ícone da barra, o nome, a dica curta e a tecla) e um cartão com as variantes
 * e os controles da ferramenta. O nome é o primeiro título da página, dito
 * "Ferramenta · Sala Circular" ao leitor de tela: é a ferramenta na mão, não
 * um item do mapa.
 */
export function FichaDaFerramenta({ ferramenta, variantes, children }: FichaDaFerramentaProps) {
  const Icone = TOOL_ICONS[ferramenta]
  const paredeSolta = ferramenta === 'roomFree' && variantes?.roomFreeKind.value === 'parede'
  // PENHASCO fora do continente: a dica fala de região, não de costa.
  const penhascoForaDoContinente = useMapStore((s) => ferramenta === 'penhasco' && !isContinente(s.map))
  // Com uma das formas novas na mão, a cabeça fala do gesto dela, e não do de sempre.
  const forma = useFormaNaMao(ferramenta)
  const comForma = ferramenta === 'floor' ? (variantes?.floorShapeKind.value === 'livre' ? 'chao' : undefined) : FORMA_DA_FICHA[ferramenta]
  const dica = forma !== null ? FORMAS[forma].dica : paredeSolta
    ? DICA_DA_FICHA_SALA_LIVRE_PAREDE
    : penhascoForaDoContinente
      ? DICA_DA_FICHA_PENHASCO_FORA_DO_CONTINENTE
      : (DICAS_DA_FICHA[ferramenta] ?? '')
  const grupos = variantes === undefined ? [] : variantesDaFicha(ferramenta).filter((grupo) => grupoValeAgora(grupo, variantes))
  const depoisDe = ferramenta === 'floor' ? 'floorShapeKind' : grupos[0]?.storeKey
  const nota = NOTAS_DA_FICHA[ferramenta]
  return (
    <div className="lb-ficha-ferramenta">
      <Cabeca
        marca={<CabecaMedalha>{Icone ? <Icone size={TAMANHO_DA_MEDALHA} /> : null}</CabecaMedalha>}
        nome={TOOL_LABELS[ferramenta] ?? ferramenta}
        tipo={dica}
        atalho={TOOL_SHORTCUTS[ferramenta] || undefined}
        comoTitulo
        prefixoOculto="Ferramenta · "
      />
      <div className="gr-ficha gr-ficha--plana">
        <div className="gr-ficha__dentro">
          {ferramenta === 'wall' && <TracadoDaParede />}
          {comForma !== undefined && grupos.length === 0 && <FazerCom ferramenta={comForma} comTamanho />}
          {variantes !== undefined && grupos.map((grupo) => (
            <Fragment key={`${grupo.storeKey}:${grupo.label}`}>
              <CampoDaVariante grupo={grupo} variantes={variantes} />
              {comForma !== undefined && grupo.storeKey === depoisDe && <FazerCom ferramenta={comForma} comTamanho />}
            </Fragment>
          ))}
          {children}
          {nota !== undefined && <Nota ir={IR_DA_NOTA[ferramenta]}>{nota}</Nota>}
          {ferramenta === 'floor' && (
            <Nota ir={{ rotulo: 'Ir para Cena', onClick: (evento) => irAoChaoDoMapa(evento.detail > 0) }}>{NOTA_DO_CHAO}</Nota>
          )}
          {ferramenta === 'wall' && <FrestasDoMapa />}
        </div>
      </div>
    </div>
  )
}
