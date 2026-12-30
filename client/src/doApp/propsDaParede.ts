import type { ComponentProps } from 'react'
import type { PropertiesPanel } from '../components/PropertiesPanel'
import { chaveDaCorDaPorta, portaComCor } from '../lib/corDaPorta'
import { setDoorKey } from '../lib/doorKey'
import { estiloDoMapa } from '../lib/estiloDoMapa'
import { paredesLigadas } from '../lib/fabricaDoMapa/paredes'
import { portaTemParedeEmVolta } from '../lib/mapFactory'
import { portaComAnimacao } from '../portas/animacoesDePorta'
import type { MapStoreState } from '../stores/mapa/estado'
import { useMapStore } from '../stores/mapStore'
import type { DoorKind, DoorSide, MapData, MaterialDaParede, Wall } from '../types/map'

type PropsDoPainel = ComponentProps<typeof PropertiesPanel>

/** As props da parede e da porta no painel de propriedades (a selecionada ou a preferência da próxima). */
export type PropsDaParedeNoPainel = Pick<PropsDoPainel, 'selectedWall' | 'wallDoor' | 'doorKind' | 'doorMode' | 'wallStyle'>

/** O que as props da parede leem do App: a parede selecionada e as preferências da próxima parede e porta. */
export interface ContextoDaParedeNoPainel
  extends Pick<MapStoreState, 'doorKind' | 'doorMode' | 'wallKind' | 'wallThickness' | 'wallLineStyle' | 'wallMaterial' | 'wallAcabamento' | 'wallFeitio'> {
  map: MapData
  selectedWall: Wall | null
}

/** Os controles da parede e da porta: cada mudança na parede selecionada passa pelo histórico (Ctrl+Z), como antes de sair do App. */
export function propsDaParedeNoPainel(ctx: ContextoDaParedeNoPainel): PropsDaParedeNoPainel {
  const { map, selectedWall, doorKind, doorMode, wallKind, wallThickness, wallLineStyle, wallMaterial, wallAcabamento, wallFeitio } = ctx
  const acoes = useMapStore.getState()

  const handleToggleDoor = () => {
    if (!selectedWall) return
    // Porta nasce do tamanho padrão no MEIO da parede, partindo a parede como a
    // ferramenta Porta faz. Antes o LADO INTEIRO da sala virava porta (bug P10).
    if (selectedWall.door === null) acoes.turnWallIntoDoor(selectedWall.id)
    else acoes.tirarPorta(selectedWall.id)
  }

  const handleToggleOpen = () => {
    if (!selectedWall || !selectedWall.door) return
    acoes.setWallDoor(selectedWall.id, { ...selectedWall.door, open: !selectedWall.door.open })
  }

  const handleToggleLocked = () => {
    if (!selectedWall || !selectedWall.door) return
    acoes.setDoorLocked(selectedWall.id, !selectedWall.door.locked)
  }

  /** "Jogador pode espiar": o interruptor mostra o contrário do campo (ligado = sem `semEspiar`). */
  const handleToggleSemEspiar = () => {
    if (!selectedWall || !selectedWall.door) return
    acoes.setDoorSemEspiar(selectedWall.id, selectedWall.door.semEspiar !== true)
  }

  const handleToggleSecret = () => {
    if (!selectedWall || !selectedWall.door) return
    acoes.setDoorSecret(selectedWall.id, selectedWall.door.secret !== true)
  }

  const handleRevealPassage = () => {
    if (!selectedWall) return
    acoes.revealSecretPassage(selectedWall.id)
  }

  /** CHAVE ABRE PORTA: "Abre com" da porta selecionada, com histórico (Ctrl+Z desfaz). "" tira a chave. */
  const handleDoorKeyChange = (nome: string) => {
    if (!selectedWall || !selectedWall.door) return
    acoes.setWallDoor(selectedWall.id, setDoorKey(selectedWall.door, nome))
  }

  const handleOpensFromChange = (side: DoorSide | null) => {
    if (!selectedWall || !selectedWall.door) return
    acoes.setDoorOpensFrom(selectedWall.id, side)
  }

  /** PORTA ANIMADA: "Animação ao abrir" da porta selecionada, com histórico (Ctrl+Z desfaz). `null` volta a "Sem animação" (campo ausente). */
  const handleDoorAnimacaoChange = (id: string | null) => {
    if (!selectedWall || !selectedWall.door) return
    acoes.setWallDoor(selectedWall.id, portaComAnimacao(selectedWall.door, id))
  }

  /** COR DA PORTA: "Cor da porta" da porta selecionada, com histórico; cada abertura do seletor é um Ctrl+Z só. `null` volta ao laranja (campo ausente). */
  const handleDoorCorChange = (cor: string | null, abertura?: string) => {
    if (!selectedWall || !selectedWall.door) return
    acoes.setWallDoor(selectedWall.id, portaComCor(selectedWall.door, cor), chaveDaCorDaPorta(selectedWall.id, abertura))
  }

  /**
   * Com uma parede-porta selecionada, o seletor de tipo edita ELA (com
   * histórico, via setWallDoorKind). Sem porta selecionada — ferramenta
   * Porta ativa —, edita a preferência da PRÓXIMA porta (sem histórico, via
   * setDoorKind). Mesmo padrão de handleWallKindChange logo abaixo.
   */
  const handleDoorKindChange = (kind: DoorKind) => {
    if (selectedWall?.door) {
      acoes.setWallDoorKind(selectedWall.id, kind)
      return
    }
    acoes.setDoorKind(kind)
  }

  /**
   * Com uma parede selecionada, o toggle edita ELA (com histórico, via
   * setWallKindForWall). Sem seleção — ferramenta Parede ativa —, edita a
   * preferência da PRÓXIMA parede (sem histórico, via setWallKind). Mesmo
   * padrão de handleRegionColorChange/handleRegionPatternChange do App.
   */
  const handleWallKindChange = (kind: NonNullable<Wall['wallKind']>) => {
    if (selectedWall) {
      acoes.setWallKindForWall(selectedWall.id, kind)
      return
    }
    acoes.setWallKind(kind)
  }

  /** Espessura e acabamento de ponta seguem exatamente a regra de `wallKind`
   *  acima: com parede selecionada editam ELA (com histórico); sem seleção,
   *  editam a preferência da PRÓXIMA parede (sem histórico). */
  const handleWallThicknessChange = (thickness: NonNullable<Wall['thickness']>) => {
    if (selectedWall) {
      acoes.setWallThicknessForWall(selectedWall.id, thickness)
      return
    }
    acoes.setWallThickness(thickness)
  }

  const handleWallLineStyleChange = (lineStyle: NonNullable<Wall['lineStyle']>) => {
    if (selectedWall) {
      acoes.setWallLineStyleForWall(selectedWall.id, lineStyle)
      return
    }
    acoes.setWallLineStyle(lineStyle)
  }

  const portaSolta = selectedWall !== null && selectedWall.door !== null && !portaTemParedeEmVolta(map.walls, selectedWall)

  return {
    selectedWall: selectedWall,
    wallDoor: {
      onToggleDoor: handleToggleDoor,
      onToggleOpen: handleToggleOpen,
      onToggleLocked: handleToggleLocked,
      onToggleSemEspiar: handleToggleSemEspiar,
      onToggleSecret: handleToggleSecret,
      onRevealPassage: handleRevealPassage,
      onKeyChange: handleDoorKeyChange,
      onOpensFromChange: handleOpensFromChange,
      onAnimacaoChange: handleDoorAnimacaoChange,
      onCorChange: handleDoorCorChange,
    },
    doorKind: {
      kind: selectedWall?.door ? selectedWall.door.kind : doorKind,
      onKindChange: handleDoorKindChange,
    },
    doorMode: { mode: doorMode, onModeChange: acoes.setDoorMode },
    wallStyle: {
      wallKind: selectedWall ? selectedWall.wallKind : wallKind,
      onWallKindChange: handleWallKindChange,
      thickness: selectedWall ? selectedWall.thickness : wallThickness,
      onThicknessChange: handleWallThicknessChange,
      lineStyle: selectedWall ? selectedWall.lineStyle : wallLineStyle,
      onLineStyleChange: portaSolta ? undefined : handleWallLineStyleChange,
      portaSolta,
      // Janela só na parede selecionada e sem porta (`setWallJanela`).
      janela: selectedWall?.janela === true,
      onJanelaChange: selectedWall && selectedWall.door === null ? (on: boolean) => acoes.setWallJanela(selectedWall.id, on) : undefined,
      perto:
        selectedWall && selectedWall.door === null
          ? {
              casas: selectedWall.janelaDePerto,
              onChange: (casas, arrastando) => acoes.setJanelaDePerto(selectedWall.id, casas, arrastando ? `janela-de-perto-${selectedWall.id}` : undefined),
            }
          : undefined,
      // Passagem e cor só na parede selecionada e sem porta: a porta tem as regras dela.
      passagem:
        selectedWall && selectedWall.door === null
          ? {
              deixaPassar: !selectedWall.blocksMove,
              onDeixaPassarChange: (on: boolean) => acoes.setWallPassagem(selectedWall.id, { blocksMove: !on }),
              deixaVer: !selectedWall.blocksLight,
              onDeixaVerChange: (on: boolean) => acoes.setWallPassagem(selectedWall.id, { blocksLight: !on }),
            }
          : undefined,
      // Na parede de textura com faixa pintada, a cor é a da faixa, e o botão a leva ao muro inteiro (só quando há parede ligada).
      cor: selectedWall
        ? {
            color: selectedWall.color ?? null,
            onColorChange: (color: string | null) => acoes.setWallColor(selectedWall.id, color),
            onUsarNasLigadas: paredesLigadas(map.walls, selectedWall.id).size > 1 ? () => acoes.setWallColor(selectedWall.id, selectedWall.color ?? null, true) : undefined,
          }
        : undefined,
      // Pedra ou Linha só na parede selecionada e só no Desenhado: no Atual e no
      // Simples a parede já é linha, e o controle não faria nada. A porta selecionada
      // leva pela ficha "Parede em volta" (a escolha vale para a parede partida por ela).
      feitio:
        selectedWall && estiloDoMapa(map) === 'desenhado'
          ? { valor: selectedWall.feitio ?? 'pedra', onChange: (feitio) => acoes.definirFeitioDaParede(selectedWall.id, feitio) }
          : undefined,
      // Pedra por cima de tudo: só no Desenhado e sem textura (a textura cobre a pedra).
      emPedra:
        estiloDoMapa(map) === 'desenhado' &&
        (selectedWall ? (selectedWall.feitio ?? 'pedra') === 'pedra' && !selectedWall.material : wallFeitio === 'pedra' && wallAcabamento !== 'textura'),
      // Só linhas ou Com textura: na parede selecionada (com Ctrl+Z, a parede partida
      // por porta vai junta) ou, sem seleção, a preferência da próxima parede da ferramenta.
      // Sem seleção, a escolha mora na ficha da ferramenta (os eixos do menu dela) e aqui
      // fica só o efeito: a espessura do mundo e sem a Cor e o Desenho.
      acabamento: selectedWall
        ? {
            material: selectedWall.material ?? null,
            lembrado: wallMaterial,
            onChange: (material: MaterialDaParede | null) => acoes.definirMaterialDaParede(selectedWall.id, material),
            grid: map.grid,
          }
        : {
            material: wallAcabamento === 'textura' ? wallMaterial : null,
            lembrado: wallMaterial,
            onChange: (material: MaterialDaParede | null) => {
              if (material !== null) acoes.setWallMaterial(material)
              acoes.setWallAcabamento(material === null ? 'linhas' : 'textura')
            },
            grid: map.grid,
            semEscolha: true,
          },
    },
  }
}
