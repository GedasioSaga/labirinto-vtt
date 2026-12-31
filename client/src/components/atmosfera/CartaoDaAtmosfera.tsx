import { type RefObject, useId, useRef, useState } from 'react'
import { FORCA_MAXIMA, TROCA_MAXIMA_S } from '../../regras/atmosfera/leitura'
import { comAjustes, type HoraDaEscolha } from '../../regras/atmosfera/mudar'
import { numerosDaEscolha, RECEITAS } from '../../regras/atmosfera/receitas'
import { useAdventureStore } from '../../stores/adventureStore'
import { useMapStore } from '../../stores/mapStore'
import { useRaiosNaAreaStore } from '../../stores/raiosNaAreaStore'
import { useRaioStore } from '../../stores/raioStore'
import type { AtmosferaSalva } from '../../types/mapa/atmosfera'
import { CenaPresaNoPeriodo } from '../controleParado/CenaPresaNoPeriodo'
import { ControleParado } from '../controleParado/ControleParado'
import { CampoSeg, type OpcaoDoSeg } from '../grimorio/CampoSeg'
import { FichaDaPagina } from '../livro/FichaDaPagina'
import './atmosfera.css'
import { GradeDasAtmosferas } from './GradeDasAtmosferas'
import { IconeDeRaio } from './IconeDeRaio'
import { MaisEscolhas } from './MaisEscolhas'
import { BotaoDosRaiosNumaArea, RaiosNumaArea } from './RaiosNumaArea'
import { Regua } from './Regua'
import { type LugarDaEscolha, useAtmosferaEmEdicao } from './usarAtmosfera'

const T = {
  titulo: 'Atmosfera',
  nenhuma: 'Nenhuma',
  sobre: 'O clima inteiro num clique: luz, nuvens, névoa, o que cai, raios e som. Soma ao que você já ligou na ferramenta Clima, sem mexer nela.',
  raio: 'Cai um raio aqui',
  raioNaMao: 'Clique no mapa para soltar',
  dicaDoRaio: 'Um raio por clique, ou uma área em que fica caindo raio. Com ou sem atmosfera. O botão de novo, ou Esc, guarda.',
  forca: 'Força',
  troca: 'Trocar',
  segundos: 'Segundos',
  dicaDaTroca: 'Vale para o próximo clique numa atmosfera.',
  dentro: 'Esta cena não é externa: a atmosfera do grupo não aparece nela.',
  dicaDoGrupo: 'Vale em toda cena externa que não tem a dela. O Ctrl+Z da cena não desfaz: use o Desfazer do aviso.',
  usarDoGrupo: 'Usar a do grupo',
  interior: 'Esta cena é interior, sempre de dia: o que você escolher só',
  naoAparece: 'não aparece nela.',
  ligarExterna: 'Ligar Cena externa',
} as const

const LUGARES: readonly OpcaoDoSeg<LugarDaEscolha>[] = [
  { valor: 'cena', rotulo: 'Esta cena' },
  { valor: 'grupo', rotulo: 'O grupo todo' },
]
const HORAS: readonly OpcaoDoSeg<HoraDaEscolha>[] = [
  { valor: 'sempre', rotulo: 'Sempre' },
  { valor: 'dia', rotulo: 'De dia' },
  { valor: 'tarde', rotulo: 'À tarde' },
  { valor: 'noite', rotulo: 'À noite' },
]
const NA_FRASE: Readonly<Record<HoraDaEscolha, string>> = { sempre: '', dia: ' de dia', tarde: ' à tarde', noite: ' à noite' }

type TempoDaTroca = '0' | '10' | '60' | '300' | 'outro'
const TROCAS: readonly OpcaoDoSeg<TempoDaTroca>[] = [
  { valor: '0', rotulo: 'Na hora' },
  { valor: '10', rotulo: '10 s' },
  { valor: '60', rotulo: '1 min' },
  { valor: '300', rotulo: '5 min' },
  { valor: 'outro', rotulo: 'Outro' },
]
const OUTRO_PADRAO_S = 30

/**
 * A ATMOSFERA (31/12/2026) na página "Esta cena" do Livro: uma grade de miniaturas vivas, um clique e a cena inteira muda. Em cima, onde e quando
 * ela vale; embaixo, o que o mestre mexe no meio do jogo; o resto mora em "Mais escolhas".
 */
export function CartaoDaAtmosfera() {
  const externa = useMapStore((s) => s.map.externa === true)
  const nome = useNomeDaQueVale()
  return (
    <div className="gr-paginas gr-paginas__corpo">
      <FichaDaPagina id="atmosfera-da-cena" titulo={T.titulo} icone="tempestade" padrao={false} lazy resumo={nome ?? T.nenhuma}>
        <Miolo externa={externa} />
      </FichaDaPagina>
    </div>
  )
}

function useNomeDaQueVale(): string | null {
  const { vale } = useAtmosferaEmEdicao()
  return vale === null ? null : RECEITAS[vale.escolha.pronta].nome
}

function Miolo({ externa }: { externa: boolean }) {
  const edicao = useAtmosferaEmEdicao()
  const { lugar, hora, escolha, vale } = edicao
  const campoDaHora = useRef<HTMLDivElement>(null)
  const salvas = useAdventureStore((s) => s.adventure?.atmosferas) ?? SEM_SALVAS
  const emUso = escolha === undefined ? undefined : salvas.find((s) => JSON.stringify(s.escolha) === JSON.stringify(escolha))
  // Sem escolha e sem nada valendo, a cena está limpa: é a miniatura que fica marcada.
  const marcada = escolha?.pronta ?? (vale === null && hora === 'sempre' ? 'limpo' : null)
  return (
    <div className="lb-atm">
      <p className="lb-field__hint">{T.sobre}</p>
      <div className="lb-atm__onde">
        <CampoSeg nomeAcessivel="Onde a atmosfera vale" opcoes={LUGARES} valor={lugar} onChange={edicao.setLugar} />
        <div ref={campoDaHora} className="lb-atm__hora"><CampoSeg nomeAcessivel="Em que hora ela vale" opcoes={HORAS} valor={hora} onChange={edicao.setHora} /></div>
        <p className="lb-field__hint" role="status">{oQueVale(edicao)}</p>
        {lugar === 'cena' && <HoraQueNaoChega hora={hora} externa={externa} controle={campoDaHora} />}
        {lugar === 'grupo' && <p className="lb-field__hint">{externa ? T.dicaDoGrupo : T.dentro}</p>}
        <Tirar edicao={edicao} externa={externa} />
      </div>
      <GradeDasAtmosferas pronta={marcada} salvaEmUso={emUso?.id ?? null} salvas={salvas} onEscolher={edicao.escolher} onEscolherSalva={(salva) => edicao.por(salva.escolha)} />
      {escolha !== undefined && escolha.pronta !== 'limpo' && (
        <Regua rotulo={T.forca} valor={Math.round(numerosDaEscolha(escolha).forca * 100)} maximo={FORCA_MAXIMA * 100} onChange={(v) => edicao.mudar((e) => comAjustes(e, { forca: v / 100 }), 'forca')} />
      )}
      <Troca segundos={edicao.aosPoucosS} onChange={edicao.setAosPoucosS} />
      <RaioNaMao />
      {escolha !== undefined && <MaisEscolhas edicao={edicao} escolha={escolha} />}
    </div>
  )
}

const SEM_SALVAS: readonly AtmosferaSalva[] = []

/** Uma frase: o que a cena mostra agora e de onde veio. */
function oQueVale({ vale, lugar, hora, escolha, porHora, periodo }: ReturnType<typeof useAtmosferaEmEdicao>): string {
  const agora = vale === null ? 'Agora a cena está sem atmosfera.' : `Agora na cena: ${RECEITAS[vale.escolha.pronta].nome}${vale.de === 'grupo' ? ', a do grupo' : ''}.`
  if (hora === 'sempre') return agora
  if (escolha !== undefined) return hora === periodo ? agora : `${agora} ${RECEITAS[escolha.pronta].nome} só aparece${NA_FRASE[hora]}.`
  const deSempre = porHora?.sempre
  return `${agora} Sem escolha só${NA_FRASE[hora]}${deSempre === undefined ? '' : `: vale a de sempre${lugar === 'grupo' ? ' do grupo' : ''}, ${RECEITAS[deSempre.pronta].nome}`}.`
}

/** A hora escolhida nunca chega nesta cena: a interior é sempre de dia, a presa fica na dela. Diz ali, com o botão que resolve. */
function HoraQueNaoChega({ hora, externa, controle }: { hora: HoraDaEscolha; externa: boolean; controle: RefObject<HTMLDivElement | null> }) {
  const presa = useMapStore((s) => s.map.periodoFixo)
  if (hora === 'sempre' || hora === (presa ?? (externa ? hora : 'dia'))) return null
  if (presa !== undefined) return <CenaPresaNoPeriodo preso={presa} externa={externa} controle={controle} />
  return <ControleParado botao={T.ligarExterna} aoResolver={() => useMapStore.getState().setOutdoor(true)} controle={controle}>{`${T.interior}${NA_FRASE[hora]} ${T.naoAparece}`}</ControleParado>
}

/** O caminho de volta: tirar só a escolha desta hora, ou deixar a do grupo aparecer. */
function Tirar({ edicao: { lugar, hora, escolha, por }, externa }: { edicao: ReturnType<typeof useAtmosferaEmEdicao>; externa: boolean }) {
  const doGrupo = useAdventureStore((s) => s.adventure?.atmosfera !== undefined)
  if (escolha === undefined) return null
  if (hora !== 'sempre') return <button type="button" className="lb-btn lb-btn--ghost lb-btn--compact" onClick={() => por(null)}>{`Tirar a escolha${NA_FRASE[hora]}`}</button>
  if (lugar === 'cena' && externa && doGrupo) return <button type="button" className="lb-btn lb-btn--ghost lb-btn--compact" onClick={() => por(null)}>{T.usarDoGrupo}</button>
  return null
}

function Troca({ segundos, onChange }: { segundos: number; onChange: (segundos: number) => void }) {
  const [outro, setOutro] = useState(false)
  const campoId = useId()
  const valor: TempoDaTroca = outro ? 'outro' : (TROCAS.find(({ valor: v }) => v === String(segundos))?.valor ?? 'outro')
  const escolher = (tempo: TempoDaTroca): void => {
    setOutro(tempo === 'outro')
    onChange(tempo === 'outro' ? OUTRO_PADRAO_S : Number(tempo))
  }
  return (
    <div className="lb-atm__troca">
      <CampoSeg rotulo={T.troca} opcoes={TROCAS} valor={valor} onChange={escolher} />
      {valor === 'outro' && (
        <div className="lb-atm__segundos">
          <label htmlFor={campoId}>{T.segundos}</label>
          <input id={campoId} className="lb-input" type="number" min={1} max={TROCA_MAXIMA_S} step={5} value={segundos} onChange={(e) => onChange(Math.min(TROCA_MAXIMA_S, Math.max(1, Math.round(e.target.valueAsNumber) || 1)))} />
        </div>
      )}
      {segundos > 0 && <p className="lb-field__hint">{T.dicaDaTroca}</p>}
    </div>
  )
}

/** O raio do mestre: arma, e cada clique no mapa solta um. */
function RaioNaMao() {
  const armado = useRaioStore((s) => s.armado)
  const armar = useRaioStore((s) => s.armar)
  const dicaId = useId()
  const soltarUm = (): void => {
    // Um clique no mapa é de um só.
    useRaiosNaAreaStore.getState().pegar(null)
    armar(!armado)
  }
  return (
    <div className="lb-atm__raio">
      <div className="lb-raios__botoes">
        <button type="button" className="lb-btn" aria-pressed={armado} aria-describedby={dicaId} onClick={soltarUm}>
          <IconeDeRaio />
          {armado ? T.raioNaMao : T.raio}
        </button>
        <BotaoDosRaiosNumaArea descritoPor={dicaId} />
      </div>
      <p id={dicaId} className="lb-field__hint">{T.dicaDoRaio}</p>
      <RaiosNumaArea />
    </div>
  )
}
