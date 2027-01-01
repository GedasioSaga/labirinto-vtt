/**
 * A região e a Sala na página Ficha (Fase 3: saíram do PropertiesPanel.tsx): o
 * Avançado do contorno, a Aparência e a Trava que as fichas da Sala e da região
 * usam, e o bloco Sala do topo da página.
 */
import type { ReactNode } from 'react'
import type { Region } from '../../types/map'
import { AdvancedField, AdvancedSection } from '../AdvancedSection'
import { RegionJoinField, RegionLinkWallsButton, RegionSmoothButton, RegionStrokeWidthFields, RegionStyleControls } from '../RegionStyleControls'
import { RoomControls } from '../RoomControls'
import { horaDaCena } from '../../lib/periodo'
import { semGenteNasCasas } from '../../lib/vida/moradores/naCena'
import { GenteDaSala } from '../gente/GenteDaSala'
import { MoradiaDaSala } from '../gente/MoradiaDaSala'
import { SomDaSalaControls } from '../SomDaSalaControls'
import { somDaSalaLigado, TEXTO_PADRAO_DO_SOM } from '../../regras/somPelaPorta'
import { NOME_DO_FAZER } from '../gente/rotulosDaGente'
import { resumoFechadoDaSala } from '../gente/rotulosDaZona'
import { areaDaSala, fazerDaArea, quantosAgoraNaSala } from '../../lib/vida/gente/area'
import { zonaDaArea, zonasDaCampanha } from '../../regras/populacao/efetivo'
import { periodoDaSessao, useAdventureStore } from '../../stores/adventureStore'
import { useMapStore } from '../../stores/mapStore'
import { ItemTransformControls, type ItemTransformControlsProps } from '../ItemTransformControls'
import { ToolPropertiesSection } from '../ToolPropertiesSection'
import { FillControls } from '../FillControls'
import { RegionSplitControls } from '../RegionSplitControls'
import { RegionAguaControls } from '../RegionAguaControls'
import { isAxisAlignedRect, roomDimensions } from '../../lib/roomOps'
import { roomRotationOf } from '../../lib/roomRotation'
import { roomLabelStyleOf } from '../../lib/roomLabelStyle'
import type { PropertiesPanelProps } from './tipos'
import { MovidaPor } from '../aoAcionar/MovidaPor'
import { MudarAFormaDaRegiao } from '../formaDoTraco/MudarAForma'
import { CustoDaAreaControls } from '../movimento/CustoDaAreaControls'

/** O que os blocos da região leem do painel; `salaSelecionada` é a região selecionada quando ela é Sala. */
export type ContextoDaRegiao = Pick<
  PropertiesPanelProps,
  'selectedRegion' | 'groups' | 'regionStyle' | 'fill' | 'regionSplit' | 'regionAgua' | 'regionTransform' | 'playerSecret' | 'room'
> & { salaSelecionada: Region | null }

/**
 * `key` pelo id: outra região selecionada faz o Avançado nascer fechado.
 * `naSala` (na ficha, Sala ou não): o Avançado é o subgrupo do protótipo e
 * leva também a Espessura do contorno e o "Criar parede na borda" (que saem
 * do `RegionStyleControls` com `contornoNoAvancado`). Na ferramenta, como sempre.
 */
export function montarAvancadoDaRegiao({ selectedRegion, regionStyle }: ContextoDaRegiao, naSala: boolean) {
  // Campos da região que moram no Avançado (fatia 3), em consts para o TS estreitar dentro do render prop.
  const { strokeJoin, onStrokeJoinChange, onSmoothRegion, strokeWidth, onStrokeWidthChange, onLinkWalls } = regionStyle
  return (
    <AdvancedSection key={selectedRegion?.id ?? 'region-tool'} variante={naSala ? 'subgrupo' : undefined}>
      {naSala && strokeWidth !== undefined && onStrokeWidthChange && (
        <RegionStrokeWidthFields strokeWidth={strokeWidth} onStrokeWidthChange={onStrokeWidthChange} />
      )}
      {strokeJoin !== undefined && onStrokeJoinChange && (
        <AdvancedField hint="Define se os vértices do contorno ficam arredondados ou em quina.">
          {(hintId) => <RegionJoinField strokeJoin={strokeJoin} onStrokeJoinChange={onStrokeJoinChange} describedBy={hintId} />}
        </AdvancedField>
      )}
      {onSmoothRegion && (
        <AdvancedField hint="Simplifica e arredonda o contorno inteiro de uma vez; Ctrl+Z desfaz.">
          {(hintId) => <RegionSmoothButton onSmoothRegion={onSmoothRegion} describedBy={hintId} />}
        </AdvancedField>
      )}
      {naSala && onLinkWalls && <RegionLinkWallsButton onLinkWalls={onLinkWalls} />}
    </AdvancedSection>
  )
}

/** A Aparência da região selecionada (ficha Aparência da Sala, essencial da região); `undefined` sem região ou sem os grupos. */
export function montarAparenciaDaRegiao(contexto: ContextoDaRegiao) {
  const { selectedRegion, groups, regionStyle, fill, regionSplit, regionAgua, salaSelecionada } = contexto
  return selectedRegion === null || (!groups.has('regionStyle') && !groups.has('fill')) ? undefined : (
    <>
      <ToolPropertiesSection group="regionStyle" groups={groups}>
        <RegionStyleControls {...regionStyle} semTitulo contornoNoAvancado />
      </ToolPropertiesSection>
      <ToolPropertiesSection group="fill" groups={groups}>
        <FillControls {...fill} semTitulo />
        {/* "Pintar parte da sala de outra cor" é só da Sala, como antes. */}
        {regionSplit && salaSelecionada !== null && <RegionSplitControls key={salaSelecionada.id} {...regionSplit} semTitulo />}
        {regionAgua && <RegionAguaControls {...regionAgua} />}
        {salaSelecionada === null && !selectedRegion.locked && <MudarAFormaDaRegiao key={selectedRegion.id} />}
        <CustoDaAreaControls regiaoId={selectedRegion.id} custo={selectedRegion.custoDeAndar} />
      </ToolPropertiesSection>
      <ToolPropertiesSection group="regionStyle" groups={groups}>
        {montarAvancadoDaRegiao(contexto, true)}
      </ToolPropertiesSection>
    </>
  )
}

/**
 * O Oculto da região (grupo `playerVisibility`) mora ao lado do Travado: na
 * região ele não traz mais nada (a lista "Quem vê" é só do pino, e o
 * "Revelar para…", só da escada).
 */
export function montarTravaDaRegiao({ selectedRegion, salaSelecionada, groups, playerSecret, regionTransform }: ContextoDaRegiao): ItemTransformControlsProps | undefined {
  // "Oculto para jogadores" da região selecionada: vai para o bloco do Travado.
  const regionSecret = selectedRegion !== null && groups.has('playerVisibility') ? playerSecret : null
  return selectedRegion === null || !groups.has('itemTransform')
    ? undefined
    : {
        title: salaSelecionada === null ? 'Região' : 'Sala',
        locked: !!selectedRegion.locked,
        secret: regionSecret?.secret,
        onSecretChange: regionSecret?.onSecretChange,
        ...regionTransform,
      }
}

/** A Trava da Sala selecionada, sem título (vai na ficha Trava dela). */
export function montarTravaDaSala(salaSelecionada: Region | null, trava: ItemTransformControlsProps | undefined) {
  return salaSelecionada === null || trava === undefined ? undefined : <ItemTransformControls {...trava} semTitulo />
}

/**
 * O resumo da ficha Gente fechada, lido na hora de montar o painel: "3 agora · Centro", com a MESMA conta da ficha aberta
 * e do passo (a zona, a hora da cena e o teto dos moradores). Na área sem zona, o que fazem. Sem gente, nada.
 */
function resumoDaGenteDaSala(salaId: string): string | undefined {
  const map = useMapStore.getState().map
  const area = areaDaSala(map, salaId)
  if (area === null) return undefined
  const aventura = useAdventureStore.getState()
  const periodo = horaDaCena(map, periodoDaSessao(aventura))
  const zonas = zonasDaCampanha(aventura.adventure?.populacao, periodo)
  const agora = quantosAgoraNaSala(semGenteNasCasas(map), salaId, periodo, zonas)
  const achada = zonaDaArea(area, zonas)
  return resumoFechadoDaSala(agora, achada === null ? NOME_DO_FAZER[fazerDaArea(area, zonas)] : achada.zona.nome)
}

/** Sala no topo: o nome é o que o usuário quer mexer logo depois de desenhar, e no fim do painel ele precisava rolar para achar. */
export function montarSecaoDaSala({ selectedRegion, groups, regionStyle, room }: ContextoDaRegiao, aparencia: ReactNode, trava: ReactNode) {
  return (
    selectedRegion?.room && (
      <ToolPropertiesSection group="room" groups={groups}>
        {/* Fatia d2 da automação: a alavanca que enche esta sala de água, vapor ou fogo. */}
        <MovidaPor alvo={{ tipo: 'sala', id: selectedRegion.id }} />
        <RoomControls
          // Um painel por sala: número digitado e não confirmado no campo
          // Rotação vai para a sala DELE, não para a que o clique no mapa
          // acabou de escolher (ver `RoomRotationField`).
          key={selectedRegion.id}
          salaId={selectedRegion.id}
          name={selectedRegion.room.name}
          shape={selectedRegion.room.shape}
          axisAligned={isAxisAlignedRect(selectedRegion.points)}
          width={roomDimensions(selectedRegion.points).width}
          height={roomDimensions(selectedRegion.points).height}
          rotation={roomRotationOf(selectedRegion.room)}
          locked={!!selectedRegion.locked}
          nameHiddenFromPlayers={!!selectedRegion.room.nameHiddenFromPlayers}
          labelStyle={roomLabelStyleOf(selectedRegion.room)}
          roof={!!selectedRegion.room.roof}
          modeloDoTeto={selectedRegion.room.modeloDoTeto}
          corDoTeto={selectedRegion.room.corDoTeto}
          comodo={selectedRegion.room.comodo === true}
          casaDividida={selectedRegion.planta !== undefined}
          textoAoEntrar={selectedRegion.room.textoAoEntrar ?? ''}
          notaDoMestre={selectedRegion.room.notaDoMestre ?? ''}
          dark={selectedRegion.room.dark === true}
          dentroVeFora={selectedRegion.room.dentroVeFora === true}
          foraVeDentro={selectedRegion.room.foraVeDentro === true}
          faccao={selectedRegion.room.faccao ?? ''}
          raioDeVisao={selectedRegion.room.raioDeVisao ?? null}
          aparencia={aparencia}
          resumoDaAparencia={regionStyle.pattern === 'hatch' ? 'Hachurado' : 'Sólido'}
          trava={trava}
          gente={
            <>
              <MoradiaDaSala salaId={selectedRegion.id} />
              <GenteDaSala salaId={selectedRegion.id} />
            </>
          }
          resumoDaGente={resumoDaGenteDaSala(selectedRegion.id)}
          som={<SomDaSalaControls sala={selectedRegion} />}
          resumoDoSom={somDaSalaLigado(selectedRegion) === undefined ? 'Calada' : (selectedRegion.som?.texto ?? TEXTO_PADRAO_DO_SOM)}
          {...room}
        />
      </ToolPropertiesSection>
    )
  )
}
