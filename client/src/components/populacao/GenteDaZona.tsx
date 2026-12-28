/**
 * A GENTE DA ZONA na aba População (Cidade viva, parte 6, fatia b; plano
 * `docs/planos/cidade-viva/PARTE-6-POPULACAO-COMANDA-TUDO.md`): o que fazem, a gente por sala, o liga, o senta, o susto
 * e o balanço de TODAS as salas e ruas que apontam para a zona, e o vai e vem das ruas (B5). Cada controle mostra o que
 * vale (o da zona ou, sem ele, o de fábrica de cada sala) e grava na zona ao mexer; "Voltar ao de cada sala" tira o
 * campo. Cada efeito liga e desliga, com valor. Cada mudança é um passo do desfazer da população; o arrasto de um deslizante é um passo só (a `chave`).
 *
 * Só tela: a regra é `regras/populacao/efetivo.ts` e `genteDaZona.ts`; a ação, `editarZona` da store. Desde a fatia c a
 * sala só mostra a zona (`components/gente/GenteDaSala.tsx`), e o Senta sem campo na zona mostra o das salas dela nesta
 * cena quando é um só (as que o pincel criou nascem sentando).
 */
import { useId } from 'react'
import { valoresDaZona } from '../../regras/populacao/zonas'
import { useAdventureStore } from '../../stores/adventureStore'
import type { MudancaDaZona } from '../../stores/aventura/estadoDaPopulacao'
import { useMapStore } from '../../stores/mapStore'
import type { MapData } from '../../types/map'
import {
  FAZERES_DA_GENTE,
  NIVEIS_DA_GENTE,
  type NivelDaGente,
  PASSAGEM_DA_GENTE_PADRAO,
  QUANTIDADE_DO_NIVEL,
  SENTA_DA_GENTE_PADRAO,
  SENTA_LIGADO,
  type SentaDaGente,
  SUSTO_DA_GENTE_PADRAO,
  TEMPO_MAXIMO_SENTADO_S,
  TEMPO_MINIMO_SENTADO_S,
  VOLTA_MAXIMA_DO_SUSTO,
  VOLTA_MINIMA_DO_SUSTO,
} from '../../types/mapa/genteDeFundo'
import { BALANCO_PADRAO, FORCA_MAXIMA_DO_BALANCO, FORCA_MINIMA_DO_BALANCO, QUANTIDADE_MAXIMA_DA_AREA } from '../../types/mapa/vida'
import type { Cidade, Zona } from '../../types/populacao'
import * as G from '../gente/rotulosDaGente'
import { CampoFaixa } from '../grimorio/CampoFaixa'
import { CampoLiga } from '../grimorio/CampoLiga'
import { CampoNum } from '../grimorio/CampoNum'
import { CampoSeg } from '../grimorio/CampoSeg'
import { CampoSel } from '../grimorio/CampoTexto'
import { GrupoAvancado, Nota } from '../grimorio/Nota'
import * as R from './rotulosDaPopulacao'

const OPCOES_DO_FAZER = FAZERES_DA_GENTE.map((fazer) => ({ valor: fazer, rotulo: G.NOME_DO_FAZER[fazer] }))
type EscolhaDaLotacao = 'sala' | NivelDaGente
const OPCOES_DA_LOTACAO: readonly { valor: EscolhaDaLotacao; rotulo: string }[] = [
  { valor: 'sala', rotulo: R.CADA_SALA },
  ...NIVEIS_DA_GENTE.map((nivel) => ({ valor: nivel, rotulo: `${G.NOME_DO_NIVEL[nivel]} ${QUANTIDADE_DO_NIVEL[nivel]}` })),
]
const PASSO_DA_CHANCE = 10
const PASSO_DE_QUANTOS = 5
const PASSO_DO_TEMPO = 5
const PASSO_DA_VOLTA = 10
const PASSO_DA_FORCA = 0.1
const porcento = (v: number) => `${v}%`
const segundos = (v: number) => `${v} s`
const vezes = (v: number) => `${v.toLocaleString('pt-BR')}×`

type Editar = (mudanca: MudancaDaZona, chave?: string) => void

function editarNa(cidade: Cidade, zona: Zona): Editar {
  return (mudanca, chave) => {
    useAdventureStore.getState().editarZona(cidade.id, zona.id, mudanca, chave)
  }
}

/** A linha que tira o campo da zona; só aparece quando a zona tem o campo. */
function SoNestaZona({ tem, onVoltar }: { tem: boolean; onVoltar: () => void }) {
  if (!tem) return null
  return <Nota ir={{ rotulo: R.VOLTAR_A_CADA_SALA, onClick: onVoltar }}>{R.SO_NESTA_ZONA}</Nota>
}

/** "O que fazem" da zona: deixou de ser só leitura (era o buraco da B3: com zona, o fazer não mudava em lugar nenhum). */
export function OQueFazemDaZona({ cidade, zona }: { cidade: Cidade; zona: Zona }) {
  const editar = editarNa(cidade, zona)
  const fazer = valoresDaZona(zona).fazer
  return (
    <>
      <CampoSel rotulo={G.ROTULO_DO_FAZER} opcoes={OPCOES_DO_FAZER} valor={fazer} onChange={(f) => editar({ fazer: f })} />
      {zona.fazer === undefined ? <Nota>{`${G.DICA_DO_FAZER[fazer]} ${R.VEM_DO_USO}`}</Nota> : <Nota ir={{ rotulo: R.VOLTAR_AO_DO_USO, onClick: () => editar({ fazer: null }) }}>{R.FAZER_SO_DESTA_ZONA}</Nota>}
    </>
  )
}

/** Gente por sala: "Cada sala" (sem o campo), um dos níveis ou o número; na vila, o número de verdade ao lado. */
function GentePorSala({ cidade, zona, editar }: { cidade: Cidade; zona: Zona; editar: Editar }) {
  const lotacao = zona.lotacao
  const nivel = lotacao === undefined ? 'sala' : NIVEIS_DA_GENTE.find((n) => QUANTIDADE_DO_NIVEL[n] === lotacao)
  const escolher = (escolha: EscolhaDaLotacao) => editar({ lotacao: escolha === 'sala' ? null : QUANTIDADE_DO_NIVEL[escolha] })
  return (
    <>
      <CampoSeg rotulo={R.GENTE_POR_SALA} opcoes={OPCOES_DA_LOTACAO} valor={nivel} onChange={escolher} />
      {lotacao === undefined ? (
        <Nota>{R.LOTACAO_DE_CADA_SALA}</Nota>
      ) : (
        <>
          <CampoNum rotulo={R.POR_SALA} valor={lotacao} onChange={(n) => editar({ lotacao: n }, `zona:${zona.id}:lotacao`)} min={0} max={QUANTIDADE_MAXIMA_DA_AREA} nome="a gente por sala" />
          {cidade.moradores < R.MORADORES_DA_VILA_ATE && <Nota>{R.textoDaLotacao(lotacao, cidade.moradores)}</Nota>}
        </>
      )}
    </>
  )
}

/**
 * O Senta de cada sala da zona nesta cena, quando é um só: todas as áreas da zona com o Senta ligado dão o da primeira
 * (o que vale nelas sem o campo na zona); sem área, ou com alguma sem sentar, `undefined` (a tela mostra o de fábrica).
 */
function sentaDasSalasDaZona(gente: MapData['gente'], zonaId: string): Readonly<SentaDaGente> | undefined {
  const areas = (gente ?? []).filter((a) => a.zona === zonaId)
  const primeira = areas[0]?.senta
  return primeira !== undefined && areas.every((a) => a.senta?.ligado === true) ? primeira : undefined
}

/** O Senta da zona: ligado, a chance, quantos ao mesmo tempo e o tempo sentado (os do cartão da sala, um nome só). */
function SentaDaZona({ zona, editar }: { zona: Zona; editar: Editar }) {
  const tempoId = useId()
  // Sem o campo na zona, vale o de cada sala: as que o pincel criou nascem sentando (fatia c), e a tela diz isso.
  const dasSalas = useMapStore((s) => sentaDasSalasDaZona(s.map.gente, zona.id))
  const senta = zona.senta ?? dasSalas ?? SENTA_DA_GENTE_PADRAO
  const chave = (qual: string) => `zona:${zona.id}:senta-${qual}`
  return (
    <>
      <CampoLiga rotulo={G.SENTA} ligado={senta.ligado} onChange={(ligado) => editar({ senta: zona.senta === undefined && dasSalas === undefined ? { ...SENTA_LIGADO, ligado } : { ...senta, ligado } })} />
      {senta.ligado && (
        <>
          <CampoFaixa rotulo={G.chanceDeSentar(senta.chance)} valor={senta.chance} min={0} max={100} passo={PASSO_DA_CHANCE} formatar={porcento} onChange={(chance) => editar({ senta: { ...senta, chance } }, chave('chance'))} />
          <CampoFaixa rotulo={G.quantosSentam(senta.quantos)} valor={senta.quantos} min={0} max={100} passo={PASSO_DE_QUANTOS} formatar={porcento} onChange={(quantos) => editar({ senta: { ...senta, quantos } }, chave('quantos'))} />
          <div className="pop-par" role="group" aria-labelledby={tempoId}>
            <span className="gr-campo__rot" id={tempoId}>
              {G.tempoSentado(senta.minS, senta.maxS)}
            </span>
            <CampoFaixa
              rotulo={G.SENTADO_PELO_MENOS}
              valor={senta.minS}
              min={TEMPO_MINIMO_SENTADO_S}
              max={TEMPO_MAXIMO_SENTADO_S}
              passo={PASSO_DO_TEMPO}
              formatar={segundos}
              onChange={(minS) => editar({ senta: { ...senta, minS, maxS: Math.max(minS, senta.maxS) } }, chave('tempo'))}
            />
            <CampoFaixa
              rotulo={G.SENTADO_NO_MAXIMO}
              valor={senta.maxS}
              min={TEMPO_MINIMO_SENTADO_S}
              max={TEMPO_MAXIMO_SENTADO_S}
              passo={PASSO_DO_TEMPO}
              formatar={segundos}
              onChange={(maxS) => editar({ senta: { ...senta, maxS, minS: Math.min(senta.minS, maxS) } }, chave('tempo'))}
            />
          </div>
        </>
      )}
      <SoNestaZona tem={zona.senta !== undefined} onVoltar={() => editar({ senta: null })} />
    </>
  )
}

/** O vai e vem na rua pintada (B5): ligado de fábrica, com a chance de quem passeia estar só de passagem. */
function VaiEVemDaZona({ zona, editar }: { zona: Zona; editar: Editar }) {
  const passagem = zona.passagem ?? PASSAGEM_DA_GENTE_PADRAO
  return (
    <>
      <CampoLiga rotulo={R.VAI_E_VEM} ajuda={R.DICA_DO_VAI_E_VEM} ligado={passagem.ligada} onChange={(ligada) => editar({ passagem: { ...passagem, ligada } })} />
      {passagem.ligada && (
        <CampoFaixa rotulo={R.chanceDePassagem(passagem.chance)} valor={passagem.chance} min={0} max={100} passo={PASSO_DA_CHANCE} formatar={porcento} onChange={(chance) => editar({ passagem: { ...passagem, chance } }, `zona:${zona.id}:passagem`)} />
      )}
      {zona.passagem !== undefined && <Nota ir={{ rotulo: R.VOLTAR_AO_DE_FABRICA, onClick: () => editar({ passagem: null }) }}>{R.VAI_E_VEM_DESTA_ZONA}</Nota>}
    </>
  )
}

/** O susto (foge com barulho, volta em N s) e o balanço ao andar, com a força: os ajustes, fechados de início. */
function SustoEBalanco({ zona, editar }: { zona: Zona; editar: Editar }) {
  const susto = zona.susto ?? SUSTO_DA_GENTE_PADRAO
  const balanco = zona.balanco ?? BALANCO_PADRAO
  return (
    <GrupoAvancado rotulo={R.SUSTO_E_BALANCO}>
      <CampoLiga rotulo={G.SUSTO} ligado={susto.ligado} onChange={(ligado) => editar({ susto: { ...susto, ligado } })} />
      <CampoFaixa
        rotulo={G.VOLTA}
        valor={susto.volta}
        min={VOLTA_MINIMA_DO_SUSTO}
        max={VOLTA_MAXIMA_DO_SUSTO}
        passo={PASSO_DA_VOLTA}
        formatar={segundos}
        desativado={!susto.ligado}
        onChange={(volta) => editar({ susto: { ...susto, volta } }, `zona:${zona.id}:susto`)}
      />
      <SoNestaZona tem={zona.susto !== undefined} onVoltar={() => editar({ susto: null })} />
      <CampoLiga rotulo={G.BALANCO} ligado={balanco.ligado} onChange={(ligado) => editar({ balanco: { ...balanco, ligado } })} />
      <CampoFaixa
        rotulo={G.FORCA}
        valor={balanco.forca}
        min={FORCA_MINIMA_DO_BALANCO}
        max={FORCA_MAXIMA_DO_BALANCO}
        passo={PASSO_DA_FORCA}
        formatar={vezes}
        desativado={!balanco.ligado}
        onChange={(forca) => editar({ balanco: { ...balanco, forca } }, `zona:${zona.id}:balanco`)}
      />
      <SoNestaZona tem={zona.balanco !== undefined} onVoltar={() => editar({ balanco: null })} />
    </GrupoAvancado>
  )
}

/** A gente da zona depois do que fazem e das horas: a gente por sala, o liga, o senta, o susto e o balanço. */
export function GenteDaZona({ cidade, zona }: { cidade: Cidade; zona: Zona }) {
  const editar = editarNa(cidade, zona)
  const ligada = zona.ligada ?? true
  return (
    <div className="pop-gente" role="group" aria-label={`Gente de fundo da zona ${zona.nome}`.trim()}>
      <Nota>{R.DICA_DA_GENTE_DA_ZONA}</Nota>
      <CampoLiga rotulo={G.LIGADA} ajuda={R.DICA_DA_ZONA_DESLIGADA} ligado={ligada} onChange={(liga) => editar({ ligada: liga })} />
      <SoNestaZona tem={zona.ligada !== undefined} onVoltar={() => editar({ ligada: null })} />
      <GentePorSala cidade={cidade} zona={zona} editar={editar} />
      <SentaDaZona zona={zona} editar={editar} />
      <VaiEVemDaZona zona={zona} editar={editar} />
      <SustoEBalanco zona={zona} editar={editar} />
    </div>
  )
}
