/**
 * O PAINEL DA GENTE na ficha da Sala (rotina de NPC, R1.1, R1.2 e R1.4). Sem gente: Pouca, Média ou Cheia põe a área
 * (12, 24 ou 40). Com gente: o nível, o que fazem, Assustar, "Falo com aquele ali" e "Tirar a gente" à mão; a hora, a
 * roupa do lugar, o balanço e o susto dobrados em Ajustes, cada um liga/desliga com o valor. Toda mudança é um passo
 * do Ctrl+Z (`stores/mapa/fatiaDaGente.ts`); o arrasto de um deslizante vira um passo só.
 */
import { useEffect, useId, useState } from 'react'
import { QUANTIDADE_DO_NIVEL, NIVEIS_DA_GENTE, FAZERES_DA_GENTE, SENTA_LIGADO, TEMPO_MAXIMO_SENTADO_S, TEMPO_MINIMO_SENTADO_S, VOLTA_MAXIMA_DO_SUSTO, VOLTA_MINIMA_DO_SUSTO } from '../../types/mapa/genteDeFundo'
import { FORCA_MAXIMA_DO_BALANCO, FORCA_MINIMA_DO_BALANCO, LUGARES_DA_GENTE, type AreaDeGente } from '../../types/mapa/vida'
import { areaDaSala, fazerDaArea, horaDaArea, nivelDaArea, quantosNaHora, sentaDaArea, sustoDaArea } from '../../lib/vida/gente/area'
import { areasNaZona, type ZonaDaCampanha, type ZonasDaCampanha, zonaDaArea, zonasDaCampanha } from '../../regras/populacao/efetivo'
import { valoresDaZona } from '../../regras/populacao/zonas'
import type { GenteNaHora } from '../../types/mapa/genteDeFundo'
import * as Z from './rotulosDaZona'
import { assentosDaCena } from '../../lib/vida/assentosDaCena'
import { lugarDaSala } from '../../lib/vida/gente/lugar'
import { PERIODOS } from '../../lib/periodo'
import { periodoDaSessao, useAdventureStore } from '../../stores/adventureStore'
import { useEscolhaNoMapaStore } from '../../stores/escolhaNoMapaStore'
import { useMapStore } from '../../stores/mapStore'
import { useToastStore } from '../../stores/toastStore'
import { useVidaStore } from '../../stores/vidaStore'
import { Toggle } from '../Toggle'
import { armarOFalo, DONO_DO_FALO } from './faloComAqueleAli'
import * as R from './rotulosDaGente'
import './gente.css'

export interface GenteDaSalaProps {
  salaId: string
}


export function GenteDaSala({ salaId }: GenteDaSalaProps) {
  const area = useMapStore((s) => areaDaSala(s.map, salaId))
  const nivelId = useId()
  const dicaId = useId()
  if (area === null) {
    return (
      <div className="lb-gente">
        <p id={dicaId} className="lb-field__hint">
          {R.DICA_SEM_GENTE}
        </p>
        <div className="lb-seg" role="group" aria-label={R.ROTULO_DO_NIVEL} aria-describedby={dicaId}>
          {NIVEIS_DA_GENTE.map((nivel) => (
            <button key={nivel} type="button" className="lb-seg__option" onClick={() => useMapStore.getState().porGenteNaSala(salaId, nivel)}>
              {R.NOME_DO_NIVEL[nivel]} <span className="lb-num">{QUANTIDADE_DO_NIVEL[nivel]}</span>
            </button>
          ))}
        </div>
      </div>
    )
  }
  return <GenteComArea area={area} salaId={salaId} nivelId={nivelId} />
}

/** O cartão da sala com gente. A zona (Cidade viva, B4) vem da campanha pelo efetivo; sem zona, como sempre. */
function GenteComArea({ area, salaId, nivelId }: { area: AreaDeGente; salaId: string; nivelId: string }) {
  const zonas = useAdventureStore((s) => zonasDaCampanha(s.adventure?.populacao))
  const zona = zonaDaArea(area, zonas)
  const nivel = nivelDaArea(area)
  return (
    <div className="lb-gente">
      <Toggle label={R.LIGADA} checked={area.ligada !== false} onChange={(ligada) => useMapStore.getState().mudarAreaDeGente(area.id, { ligada })} />
      <div className="lb-field">
        <span id={nivelId} className="lb-label">
          {R.ROTULO_DO_NIVEL}
        </span>
        <div className="lb-seg" role="radiogroup" aria-labelledby={nivelId}>
          {NIVEIS_DA_GENTE.map((n) => (
            <button key={n} type="button" role="radio" aria-checked={nivel === n} className="lb-seg__option" onClick={() => useMapStore.getState().porGenteNaSala(salaId, n)}>
              {R.NOME_DO_NIVEL[n]} <span className="lb-num">{QUANTIDADE_DO_NIVEL[n]}</span>
            </button>
          ))}
        </div>
        <AgoraNaHora area={area} zonas={zonas} />
      </div>
      <ZonaDaArea area={area} zona={zona} />
      <OQueFazem area={area} zonas={zonas} zona={zona} />
      <SentaNasCadeiras area={area} salaId={salaId} />
      <div className="lb-gente__acoes">
        <BotaoDeAssustar area={area} />
        <BotaoDoFalo />
      </div>
      <details className="lb-gente__ajustes">
        <summary className="lb-label">{R.AJUSTES}</summary>
        <AjustesDaArea area={area} salaId={salaId} comZona={zona !== null} />
      </details>
      <button type="button" className="lb-btn lb-btn--ghost lb-btn--block" onClick={() => useMapStore.getState().tirarAGente(area.id)}>
        {R.TIRAR_A_GENTE}
      </button>
    </div>
  )
}

function AgoraNaHora({ area, zonas }: { area: AreaDeGente; zonas: ZonasDaCampanha }) {
  const periodo = useAdventureStore((s) => periodoDaSessao(s))
  return <p className="lb-field__hint">{R.agoraNaHora(periodo, area.ligada === false ? 0 : quantosNaHora(area, periodo, zonas))}</p>
}

/**
 * A ZONA DA ÁREA (Cidade viva, B4): "Zona: Porto · pobre", a % por hora DA ZONA (mudar aqui muda a zona na campanha, e
 * todas as salas que a seguem; "muda N áreas nesta cena") e "Só esta área", que solta a sala. Sem zona: a linha de hoje.
 */
function ZonaDaArea({ area, zona }: { area: AreaDeGente; zona: ZonaDaCampanha | null }) {
  const naCena = useMapStore((s) => (area.zona === undefined ? 0 : areasNaZona(s.map.gente, area.zona)))
  const dicaId = useId()
  if (area.zona === undefined) return <p className="lb-field__hint">{Z.SEM_ZONA_NA_AREA}</p>
  const soltar = (
    <>
      <button type="button" className="lb-btn lb-btn--block" aria-describedby={dicaId} onClick={() => useMapStore.getState().soltarDaZona(area.id)}>
        {Z.SO_ESTA_AREA}
      </button>
      <p id={dicaId} className="lb-field__hint lb-gente__dica">
        {Z.DICA_SO_ESTA_AREA}
      </p>
    </>
  )
  if (zona === null) {
    return (
      <div className="lb-field">
        <p className="lb-field__hint">{Z.ZONA_SUMIU}</p>
        {soltar}
      </div>
    )
  }
  const { zona: z, cidadeId } = zona
  const hora = valoresDaZona(z).porHora
  const editar = (porHora: GenteNaHora, chave?: string) => useAdventureStore.getState().editarZona(cidadeId, z.id, { porHora }, chave === undefined ? undefined : `zona:${z.id}:${chave}`)
  return (
    <div className="lb-field" role="group" aria-label={Z.linhaDaZona(z.nome, z.padrao)}>
      <span className="lb-label">{Z.linhaDaZona(z.nome, z.padrao)}</span>
      <p className="lb-field__hint">{`${Z.DA_ZONA} ${Z.mudaAreas(naCena)}`}</p>
      <Toggle label={Z.POR_HORA_DA_ZONA} checked={hora.ligada} onChange={(ligada) => editar({ ...hora, ligada })} />
      {PERIODOS.map((h) => (
        <Deslizante key={h} rotulo={R.NOME_DA_HORA[h]} valor={hora[h]} min={0} max={100} passo={10} unidade="%" desligado={!hora.ligada} aoMudar={(v) => editar({ ...hora, [h]: v }, `hora-${h}`)} />
      ))}
      {soltar}
    </div>
  )
}

function OQueFazem({ area, zonas, zona }: { area: AreaDeGente; zonas: ZonasDaCampanha; zona: ZonaDaCampanha | null }) {
  const rotuloId = useId()
  const fazer = fazerDaArea(area, zonas)
  return (
    <div className="lb-field">
      <span id={rotuloId} className="lb-label">
        {R.ROTULO_DO_FAZER}
      </span>
      <div className="lb-seg lb-seg--grid" role="radiogroup" aria-labelledby={rotuloId}>
        {FAZERES_DA_GENTE.map((f) => (
          <button key={f} type="button" role="radio" aria-checked={fazer === f} disabled={zona !== null} className="lb-seg__option" onClick={() => useMapStore.getState().mudarAreaDeGente(area.id, { fazer: f })}>
            {R.NOME_DO_FAZER[f]}
          </button>
        ))}
      </div>
      <p className="lb-field__hint">{zona === null ? R.DICA_DO_FAZER[fazer] : Z.fazerDaZona(zona.zona.nome)}</p>
    </div>
  )
}

/**
 * O SENTA (Cidade viva, C6): liga por cima do que fazem. Ligado, mostra quantos lugares a sala tem e os 3 valores: a
 * chance, quantos ao mesmo tempo e o tempo sentado. Cada mudança é um passo do Ctrl+Z; o arrasto, um passo só.
 */
function SentaNasCadeiras({ area, salaId }: { area: AreaDeGente; salaId: string }) {
  const mudar = useMapStore.getState().mudarAreaDeGente
  const senta = sentaDaArea(area)
  const lugares = useMapStore((s) => assentosDaCena(s.map, salaId).length)
  const tempoId = useId()
  return (
    <div className="lb-field">
      <Toggle label={R.SENTA} checked={senta.ligado} onChange={(ligado) => mudar(area.id, { senta: area.senta === undefined ? { ...SENTA_LIGADO, ligado } : { ...senta, ligado } })} />
      <p className="lb-field__hint">{R.lugaresParaSentar(lugares)}</p>
      {senta.ligado && (
        <>
          <Deslizante
            rotulo={R.chanceDeSentar}
            valor={senta.chance}
            min={0}
            max={100}
            passo={10}
            unidade="%"
            desligado={false}
            aoMudar={(chance) => mudar(area.id, { senta: { ...senta, chance } }, 'senta-chance')}
          />
          <Deslizante
            rotulo={R.quantosSentam}
            valor={senta.quantos}
            min={0}
            max={100}
            passo={5}
            unidade="%"
            desligado={false}
            aoMudar={(quantos) => mudar(area.id, { senta: { ...senta, quantos } }, 'senta-quantos')}
          />
          {/* O par se lê junto: o título diz "Fica sentado de 20 a 90 s", e os dois deslizantes são o começo e o fim. */}
          <div className="lb-field" role="group" aria-labelledby={tempoId}>
            <span id={tempoId} className="lb-label">
              {R.tempoSentado(senta.minS, senta.maxS)}
            </span>
            <Deslizante
              rotulo={R.SENTADO_PELO_MENOS}
              valor={senta.minS}
              min={TEMPO_MINIMO_SENTADO_S}
              max={TEMPO_MAXIMO_SENTADO_S}
              passo={5}
              unidade=" s"
              desligado={false}
              aoMudar={(minS) => mudar(area.id, { senta: { ...senta, minS, maxS: Math.max(minS, senta.maxS) } }, 'senta-tempo')}
            />
            <Deslizante
              rotulo={R.SENTADO_NO_MAXIMO}
              valor={senta.maxS}
              min={TEMPO_MINIMO_SENTADO_S}
              max={TEMPO_MAXIMO_SENTADO_S}
              passo={5}
              unidade=" s"
              desligado={false}
              aoMudar={(maxS) => mudar(area.id, { senta: { ...senta, maxS, minS: Math.min(senta.minS, maxS) } }, 'senta-tempo')}
            />
          </div>
        </>
      )}
    </div>
  )
}

function BotaoDeAssustar({ area }: { area: AreaDeGente }) {
  const dicaId = useId()
  const desligado = !sustoDaArea(area).ligado || area.ligada === false
  return (
    <>
      <button
        type="button"
        className="lb-btn lb-btn--block"
        disabled={desligado}
        aria-describedby={dicaId}
        onClick={() => useToastStore.getState().push('info', R.correram(useVidaStore.getState().assustarAArea(area.id)))}
      >
        {R.ASSUSTAR}
      </button>
      <p id={dicaId} className="lb-field__hint lb-gente__dica">
        {R.DICA_DE_ASSUSTAR}
      </p>
    </>
  )
}

function BotaoDoFalo() {
  const dicaId = useId()
  const armado = useEscolhaNoMapaStore((s) => s.escolha?.dono === DONO_DO_FALO)
  // O painel fechou (outra seleção): o clique armado não fica solto no mapa.
  useEffect(
    () => () => {
      if (useEscolhaNoMapaStore.getState().escolha?.dono === DONO_DO_FALO) useEscolhaNoMapaStore.getState().desarmar()
    },
    [],
  )
  return (
    <>
      <button
        type="button"
        className="lb-btn lb-btn--block"
        aria-pressed={armado}
        aria-describedby={dicaId}
        onClick={() => (armado ? useEscolhaNoMapaStore.getState().desarmar() : armarOFalo())}
      >
        {R.FALO_COM_AQUELE_ALI}
      </button>
      <p id={dicaId} className="lb-field__hint lb-gente__dica">
        {R.DICA_DO_FALO}
      </p>
    </>
  )
}

function AjustesDaArea({ area, salaId, comZona }: { area: AreaDeGente; salaId: string; comZona: boolean }) {
  const mudar = useMapStore.getState().mudarAreaDeGente
  const hora = horaDaArea(area)
  const susto = sustoDaArea(area)
  const roupa = area.roupaDoLugar ?? { ligada: true }
  const balanco = area.balanco ?? { ligado: true, forca: 1 }
  const lugarDoMapa = useMapStore((s) => lugarDaSala(s.map, salaId))
  const lugarId = useId()
  return (
    <div className="lb-gente__ajustes-corpo">
      {/* Com zona, a hora e a roupa são da zona (o bloco da zona, acima): um controle só para a mesma coisa. */}
      {!comZona && (
        <>
          <Toggle label={R.POR_HORA} checked={hora.ligada} onChange={(ligada) => mudar(area.id, { porHora: { ...hora, ligada } })} />
          {PERIODOS.map((h) => (
            <Deslizante
              key={h}
              rotulo={R.NOME_DA_HORA[h]}
              valor={hora[h]}
              min={0}
              max={100}
              passo={10}
              unidade="%"
              desligado={!hora.ligada}
              aoMudar={(v) => mudar(area.id, { porHora: { ...hora, [h]: v } }, `hora-${h}`)}
            />
          ))}
        </>
      )}
      <Toggle label={R.ROUPA_DO_LUGAR} checked={roupa.ligada} disabled={comZona} onChange={(ligada) => mudar(area.id, { roupaDoLugar: { ...roupa, ligada } })} />
      <div className="lb-field">
        <label className="lb-label" htmlFor={lugarId}>
          {R.ROUPA_DO_LUGAR}
        </label>
        <select
          id={lugarId}
          className="lb-input"
          disabled={!roupa.ligada || comZona}
          value={roupa.lugar ?? ''}
          onChange={(e) => {
            const lugar = LUGARES_DA_GENTE.find((l) => l === e.target.value)
            mudar(area.id, { roupaDoLugar: lugar === undefined ? { ligada: roupa.ligada } : { ligada: roupa.ligada, lugar } })
          }}
        >
          <option value="">{`${R.LUGAR_DO_MAPA} (${R.NOME_DO_LUGAR[lugarDoMapa]})`}</option>
          {LUGARES_DA_GENTE.map((l) => (
            <option key={l} value={l}>
              {R.NOME_DO_LUGAR[l]}
            </option>
          ))}
        </select>
      </div>
      <Toggle label={R.BALANCO} checked={balanco.ligado} onChange={(ligado) => mudar(area.id, { balanco: { ...balanco, ligado } })} />
      <Deslizante
        rotulo={R.FORCA}
        valor={balanco.forca}
        min={FORCA_MINIMA_DO_BALANCO}
        max={FORCA_MAXIMA_DO_BALANCO}
        passo={0.1}
        unidade="×"
        desligado={!balanco.ligado}
        aoMudar={(forca) => mudar(area.id, { balanco: { ...balanco, forca } }, 'balanco')}
      />
      <Toggle label={R.SUSTO} checked={susto.ligado} onChange={(ligado) => mudar(area.id, { susto: { ...susto, ligado } })} />
      <Deslizante
        rotulo={R.VOLTA}
        valor={susto.volta}
        min={VOLTA_MINIMA_DO_SUSTO}
        max={VOLTA_MAXIMA_DO_SUSTO}
        passo={10}
        unidade=" s"
        desligado={!susto.ligado}
        aoMudar={(volta) => mudar(area.id, { susto: { ...susto, volta } }, 'susto')}
      />
    </div>
  )
}

interface DeslizanteProps {
  /**
   * O nome, com o número ao lado; ou a FRASE inteira com o número dentro ("Até 75% das pessoas da sala sentadas ao mesmo tempo"),
   * que ocupa a linha toda e se lê de uma vez (volta 1 do conselho da V2: o rótulo solto ao lado do número era ambíguo).
   */
  rotulo: string | ((valor: number) => string)
  valor: number
  min: number
  max: number
  passo: number
  unidade: string
  desligado: boolean
  aoMudar: (valor: number) => void
}

function Deslizante({ rotulo, valor, min, max, passo, unidade, desligado, aoMudar }: DeslizanteProps) {
  const id = useId()
  // O número mostra o arrasto na hora; o mapa recebe o mesmo valor (um passo só do Ctrl+Z por arrasto).
  const [mostrado, setMostrado] = useState(valor)
  useEffect(() => setMostrado(valor), [valor])
  const numero = `${Number.isInteger(mostrado) ? mostrado : mostrado.toFixed(1)}${unidade}`
  return (
    <div className="lb-field">
      {typeof rotulo === 'string' ? (
        <div className="lb-section__row">
          <label className="lb-label" htmlFor={id}>
            {rotulo}
          </label>
          <span className="lb-num">{numero}</span>
        </div>
      ) : (
        <label className="lb-label" htmlFor={id}>
          {rotulo(mostrado)}
        </label>
      )}
      <input
        id={id}
        className="lb-range"
        type="range"
        min={min}
        max={max}
        step={passo}
        value={mostrado}
        disabled={desligado}
        aria-valuetext={numero}
        onChange={(e) => {
          const v = Number(e.target.value)
          setMostrado(v)
          aoMudar(v)
        }}
      />
    </div>
  )
}
