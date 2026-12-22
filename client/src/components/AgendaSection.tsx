import { useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import {
  APITOS,
  adicionarEvento,
  avisoDoEvento,
  compararMomentos,
  criarEfeitoAlarme,
  DIA_MAXIMO,
  formatarMomento,
  isApito,
  isDiaValido,
  jaPassou,
  levarAgendaA,
  minutoDoMomento,
  momentoNoMinuto,
  NOME_DO_APITO,
  novaAgenda,
  proximoApito,
  proximoDia,
  removerEvento,
  TITULO_MAX,
  type AgendaDaCampanha,
  type Apito,
  type EfeitoDoEvento,
  type EventoDaAgenda,
  type MomentoDaMesa,
} from '../lib/agendaDaCampanha'
import { textoCurtoDaData, textoDaHora } from '../regras/calendario/data'
import { comCalendarioDeFabrica, periodoDaAgenda } from '../regras/calendario/horaDaSessao'
import { MINUTOS_DO_DIA } from '../regras/calendario/limitesDaAgenda'
import type { CalendarioDaCampanha } from '../regras/calendario/tipos'
import { ALARM_MAX_LENGTH } from '../servicos/sessao'
import { periodoDaSessao, useAdventureStore, type SceneListItem } from '../stores/adventureStore'
import { useToastStore } from '../stores/toastStore'
import { quantosMudamNaHoraDaSessao, useVidaStore } from '../stores/vidaStore'
import { DataDaMesa } from './calendario/DataDaMesa'
import { DesfazerDaAgenda, useDesfazerDaAgenda } from './calendario/DesfazerDaAgenda'
import { minutoDoCampo, minutoNoCampo } from './calendario/horaNoCampo'
import { MesDoCalendario } from './calendario/MesDoCalendario'
import { OpcoesDoCalendario } from './calendario/OpcoesDoCalendario'
import './calendario/calendario.css'
import { FichaDaPagina } from './livro/FichaDaPagina'
import { JA_ESTAR_LA } from './vida/rotulosDaVida'

/** O grupo dos avisos da agenda na Caixa: "Agenda (2)". */
export const GRUPO_DA_AGENDA = 'Agenda'

/** Soa o alarme nas cenas (`hostBridge.sceneAlarm`): quantos receberam, ou `null` se não deu. */
export type SoarAlarme = (sceneIds: string[], text: string) => number | null

export interface AgendaSectionProps {
  /** A agenda da aventura; ausente = campanha que ainda não marcou nada. */
  agenda: AgendaDaCampanha | undefined
  /** Grava a agenda nova (hora que andou, evento marcado ou removido). */
  onChange(agenda: AgendaDaCampanha): void
  /** As cenas da aventura, para escolher onde soa o alarme de um evento. Ausente = sem alarme no formulário. */
  cenas?: readonly SceneListItem[]
  /** Soa o alarme de um evento que disparou. Ausente = sala fechada: o alarme não soa e a Caixa diz isso. */
  onAlarm?: SoarAlarme
  /**
   * O APITO move o movimento imposto: a cada "Próximo apito", as esteiras e as
   * cabines andam uma vez (o mesmo Avançar do "Avançar esteiras"). "Próximo
   * dia" não chama: pular à Aurora não é um apito. Ausente = só a hora anda.
   */
  onApito?: () => void
}

const AVISO_NA_CAIXA = { grupo: GRUPO_DA_AGENDA, sempreEmCaixa: true } as const

/**
 * Cada evento que disparou vira um aviso na Caixa do mestre, no grupo
 * "Agenda", sem prazo: quem decide que já leu é ele. O alarme do evento é a
 * única coisa que sai da janela do mestre, e só aqui, no disparo. Vários
 * alarmes no mesmo avanço soam na ordem da hora: o último fica soando.
 * Devolve os avisos que pôs, para o Desfazer tirá-los.
 */
function dispararEventos(disparados: readonly EventoDaAgenda[], calendario: CalendarioDaCampanha | undefined, onAlarm: SoarAlarme | undefined): string[] {
  const { push } = useToastStore.getState()
  const avisos: string[] = []
  for (const evento of disparados) {
    avisos.push(push('info', avisoDoEvento(evento, calendario), null, AVISO_NA_CAIXA))
    if (evento.efeito === undefined) continue
    const enviados = onAlarm === undefined ? null : onAlarm([...evento.efeito.cenas], evento.efeito.texto)
    if (enviados === null) avisos.push(push('error', `Alarme de "${evento.titulo}" não soou: a mesa online não está aberta.`, null, AVISO_NA_CAIXA))
  }
  return avisos
}

/** As cenas onde o alarme pode soar: da aventura (não o mapa solto) e com o arquivo aberto. */
function cenasComAlarme(cenas: readonly SceneListItem[]): SceneListItem[] {
  return cenas.filter((cena) => cena.id !== '' && cena.available)
}

interface EventoFormProps {
  agora: MomentoDaMesa
  /** Com calendário, o evento é do dia escolhido no mês e leva a hora do relógio, no lugar do Dia e do Apito. */
  noCalendario?: { calendario: CalendarioDaCampanha; dia: number }
  cenas: readonly SceneListItem[]
  onMarcar(titulo: string, quando: MomentoDaMesa, efeito: EfeitoDoEvento | undefined): boolean
}

interface AlarmeDoEventoProps {
  baseId: string
  cenas: readonly SceneListItem[]
  texto: string
  escolhidas: ReadonlySet<string>
  onTexto(texto: string): void
  onEscolher(cenaId: string, marcada: boolean): void
}

/** O alarme do evento: o aviso que o jogador lê no disparo e as cenas onde soa. */
function AlarmeDoEvento({ baseId, cenas, texto, escolhidas, onTexto, onEscolher }: AlarmeDoEventoProps) {
  return (
    <div className="lb-agenda__alarme">
      <div className="lb-field">
        <label className="lb-label" htmlFor={`${baseId}-alarme-texto`}>
          Aviso de alarme
        </label>
        <textarea
          id={`${baseId}-alarme-texto`}
          className="lb-input lb-cenas__recado-campo"
          rows={2}
          value={texto}
          maxLength={ALARM_MAX_LENGTH}
          placeholder="O sino da torre tocou!"
          onChange={(event) => onTexto(event.target.value)}
        />
      </div>
      <fieldset className="lb-alarme__cenas">
        <legend className="lb-label">Soar em</legend>
        <ul className="lb-gather__list">
          {cenas.map((cena) => (
            <li key={cena.id}>
              <label className="lb-gather__item">
                <input
                  type="checkbox"
                  className="lb-gather__check"
                  checked={escolhidas.has(cena.id)}
                  onChange={(event) => onEscolher(cena.id, event.target.checked)}
                />
                <span>{cena.name}</span>
              </label>
            </li>
          ))}
        </ul>
      </fieldset>
    </div>
  )
}

/** O que o mestre escolheu nos campos Dia e Apito (o dia fica em texto enquanto ele digita). */
interface MomentoEscolhido {
  dia: string
  apito: Apito
}

/** Os campos do momento e o momento que eles dão agora; `null` = campo vazio ou pela metade. */
interface QuandoDoEvento {
  quando: MomentoDaMesa | null
  campos: ReactNode
  /** Marcou: os campos voltam a acompanhar a hora da mesa. */
  soltar(): void
}

/**
 * Dia e apito, sem calendário. Enquanto o mestre não mexe em nenhum dos dois, o momento acompanha a hora da mesa (o apito seguinte
 * a agora); mexeu em um, o momento inteiro fica com ele até marcar.
 */
function useQuandoPorApito(baseId: string, agora: MomentoDaMesa): QuandoDoEvento {
  const [escolhido, setEscolhido] = useState<MomentoEscolhido | null>(null)
  const padrao = proximoApito(agora)
  const dia = escolhido?.dia ?? String(padrao.dia)
  const apito = escolhido?.apito ?? padrao.apito
  const diaNumero = Number(dia)
  return {
    quando: dia.trim().length > 0 && isDiaValido(diaNumero) ? { dia: diaNumero, apito } : null,
    soltar: () => setEscolhido(null),
    campos: (
      <div className="lb-agenda__quando">
        <div className="lb-field">
          <label className="lb-label" htmlFor={`${baseId}-dia`}>
            Dia
          </label>
          <input
            id={`${baseId}-dia`}
            className="lb-input"
            type="number"
            min={1}
            max={DIA_MAXIMO}
            step={1}
            value={dia}
            onChange={(event) => setEscolhido({ dia: event.target.value, apito })}
          />
        </div>
        <div className="lb-field">
          <label className="lb-label" htmlFor={`${baseId}-apito`}>
            Apito
          </label>
          <select
            id={`${baseId}-apito`}
            className="lb-input"
            value={apito}
            onChange={(event) => {
              const novo = event.target.value
              if (isApito(novo)) setEscolhido({ dia, apito: novo })
            }}
          >
            {APITOS.map((opcao) => (
              <option key={opcao} value={opcao}>
                {NOME_DO_APITO[opcao]}
              </option>
            ))}
          </select>
        </div>
      </div>
    ),
  }
}

const HORA_MIN = 60
const MEIO_DIA_MIN = 720

/** A hora que o campo sugere: hoje, a hora cheia seguinte; noutro dia, o meio-dia. */
function horaSugerida(agora: MomentoDaMesa, dia: number): number {
  if (dia !== agora.dia) return MEIO_DIA_MIN
  return Math.min(MINUTOS_DO_DIA - 1, (Math.floor(minutoDoMomento(agora) / HORA_MIN) + 1) * HORA_MIN)
}

/** O dia escolhido no mês e a hora do relógio. */
function useQuandoPorHora(baseId: string, agora: MomentoDaMesa, noCalendario: EventoFormProps['noCalendario']): QuandoDoEvento {
  const [hora, setHora] = useState<string | null>(null)
  const dia = noCalendario?.dia ?? agora.dia
  const valor = hora ?? minutoNoCampo(horaSugerida(agora, dia))
  const minuto = minutoDoCampo(valor)
  return {
    quando: minuto === null ? null : momentoNoMinuto(dia, minuto),
    soltar: () => setHora(null),
    campos: noCalendario !== undefined && (
      <div className="lb-agenda__quando">
        <div className="lb-field">
          <span className="lb-label">No dia</span>
          <span className="lb-agenda__dia-do-evento">{textoCurtoDaData(noCalendario.calendario, dia)}</span>
        </div>
        <div className="lb-field">
          <label className="lb-label" htmlFor={`${baseId}-hora`}>
            Hora
          </label>
          <input id={`${baseId}-hora`} className="lb-input" type="time" value={valor} onChange={(event) => setHora(event.target.value)} />
        </div>
      </div>
    ),
  }
}

/** "Novo evento": título, quando, e o alarme opcional. Momento que já passou não deixa marcar. */
function EventoForm({ agora, noCalendario, cenas, onMarcar }: EventoFormProps) {
  const baseId = useId()
  const [titulo, setTitulo] = useState('')
  const porApito = useQuandoPorApito(baseId, agora)
  const porHora = useQuandoPorHora(baseId, agora, noCalendario)
  const { quando, campos, soltar } = noCalendario === undefined ? porApito : porHora
  const [comAlarme, setComAlarme] = useState(false)
  const [textoAlarme, setTextoAlarme] = useState('')
  const [escolhidas, setEscolhidas] = useState<ReadonlySet<string>>(new Set())
  const passou = quando !== null && jaPassou(agora, quando)
  const podeAlarme = cenas.length > 0
  // Na ordem da lista de cenas, não na dos cliques.
  const efeito = comAlarme && podeAlarme ? criarEfeitoAlarme(cenas.filter((cena) => escolhidas.has(cena.id)).map((cena) => cena.id), textoAlarme) : undefined
  const pronto = titulo.trim().length > 0 && quando !== null && !passou && efeito !== null

  const escolher = (cenaId: string, marcada: boolean) => {
    setEscolhidas((atuais) => {
      const proximas = new Set(atuais)
      if (marcada) proximas.add(cenaId)
      else proximas.delete(cenaId)
      return proximas
    })
  }

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!pronto || quando === null || efeito === null || !onMarcar(titulo, quando, efeito)) return
    setTitulo('')
    soltar()
    setComAlarme(false)
    setTextoAlarme('')
    setEscolhidas(new Set())
  }

  return (
    <form className="lb-agenda__form" aria-label="Novo evento" onSubmit={submit}>
      <div className="lb-field">
        <label className="lb-label" htmlFor={`${baseId}-titulo`}>
          Evento
        </label>
        <input
          id={`${baseId}-titulo`}
          className="lb-input"
          value={titulo}
          maxLength={TITULO_MAX}
          placeholder="Disparo dos Gêmeos"
          onChange={(event) => setTitulo(event.target.value)}
        />
      </div>
      {campos}
      {podeAlarme && (
        <label className="lb-gather__item">
          <input type="checkbox" className="lb-gather__check" checked={comAlarme} onChange={(event) => setComAlarme(event.target.checked)} />
          <span>Soar alarme ao disparar</span>
        </label>
      )}
      {podeAlarme && comAlarme && (
        <AlarmeDoEvento baseId={baseId} cenas={cenas} texto={textoAlarme} escolhidas={escolhidas} onTexto={setTextoAlarme} onEscolher={escolher} />
      )}
      {passou && (
        <p className="lb-agenda__dica" role="status">
          Esse momento já passou: escolha um depois de agora.
        </p>
      )}
      <div className="lb-cenas__acoes">
        <button type="submit" className="lb-btn" disabled={!pronto}>
          Marcar
        </button>
      </div>
    </form>
  )
}

/** Quanta gente com dia marcado muda de lugar com esta agenda na mesa. Pergunta-se ANTES de gravar: depois, a hora da mesa já é a nova. */
function quantosMudamCom(agenda: AgendaDaCampanha): number {
  const periodo = periodoDaAgenda(agenda)
  return periodo === null || periodo === periodoDaSessao(useAdventureStore.getState()) ? 0 : quantosMudamNaHoraDaSessao(periodo)
}

/** A hora que o Desfazer devolve: "era 13h30", e com o dia quando ele mudou. */
function eraEm(antes: MomentoDaMesa, depois: MomentoDaMesa, calendario: CalendarioDaCampanha | undefined): string {
  const soAHora = calendario !== undefined && antes.dia === depois.dia
  return `era ${soAHora ? textoDaHora(minutoDoMomento(antes)) : formatarMomento(antes, calendario)}`
}

/** Gente com dia marcado que a hora nova manda a outro lugar: por padrão vai andando, e aqui o mestre a põe lá de uma vez. */
function GenteDaHora({ quantos, onJaLa, onDispensar }: { quantos: number; onJaLa(): void; onDispensar(): void }) {
  return (
    <div className="lb-agenda__gente" role="status">
      <span>{quantos === 1 ? '1 pessoa está indo' : `${quantos} pessoas estão indo`} para o lugar desta hora.</span>
      <div className="lb-cenas__acoes">
        <button type="button" className="lb-btn" onClick={onJaLa}>
          {JA_ESTAR_LA}
        </button>
        <button type="button" className="lb-btn lb-btn--ghost" onClick={onDispensar}>
          Deixar ir
        </button>
      </div>
    </div>
  )
}

/**
 * AGENDA DA CAMPANHA, no painel do mestre: a hora da mesa, os botões que a
 * fazem andar e os eventos marcados. Quando a hora chega ao momento de um
 * evento, ele vai para a Caixa ("Agenda") — o título nunca vai ao jogador; o
 * alarme do evento, se houver, soa só nesse momento.
 *
 * Sem calendário a hora é "Dia N" e o apito. Com ele (22/12/2026, item 44) é a
 * data do mundo do mestre e a hora do relógio, que muda a luz. Nos dois, o que a
 * Agenda muda ela desfaz (`calendario/DesfazerDaAgenda.tsx`).
 */
export function AgendaSection({ agenda, onChange, cenas = [], onAlarm, onApito }: AgendaSectionProps) {
  const atual = agenda ?? novaAgenda()
  const { calendario } = atual
  // O dia escolhido no mês; `null` = segue o dia da mesa.
  const [escolhido, setEscolhido] = useState<number | null>(null)
  const [indo, setIndo] = useState(0)
  const diaNoMes = escolhido ?? atual.agora.dia
  const { passo, gravar, desfazer, aoTeclar } = useDesfazerDaAgenda(agenda, onChange)

  const raizRef = useRef<HTMLDivElement>(null)
  /** Há botão que sai da tela no próprio clique ("Levar a mesa a", "Já estar lá", "Apagar mesmo") e leva o foco: sem isto o Ctrl+Z logo depois iria para o mapa. */
  const segurarOFoco = () => {
    requestAnimationFrame(() => {
      if (document.activeElement === document.body) raizRef.current?.focus({ preventScroll: true })
    })
  }

  const levarA = (momento: MomentoDaMesa) => {
    const { agenda: nova, disparados } = levarAgendaA(atual, momento)
    const mudam = quantosMudamCom(nova)
    gravar(nova, eraEm(atual.agora, momento, calendario), { aoGravar: () => dispararEventos(disparados, calendario, onAlarm) })
    setIndo(mudam)
  }

  /** A volta também é uma troca de hora: quem já tinha saído do lugar volta andando, ou de uma vez. */
  const voltar = () => {
    if (passo === null) return
    const mudam = quantosMudamCom(passo.antes)
    if (passo.antes.agora.dia !== atual.agora.dia) setEscolhido(null)
    desfazer()
    setIndo(mudam)
  }

  /** O relógio andou para a frente: trocou de apito, as esteiras andam uma vez, por mais apitos que a hora tenha pulado. */
  const andarA = (momento: MomentoDaMesa) => {
    const soou = momento.apito !== atual.agora.apito && compararMomentos(momento, atual.agora) > 0
    levarA(momento)
    if (soou) onApito?.()
  }

  const irAoDia = (dia: number) => {
    setEscolhido(null)
    levarA(momentoNoMinuto(dia, minutoDoMomento(atual.agora)))
  }

  const marcar = (titulo: string, quando: MomentoDaMesa, efeito: EfeitoDoEvento | undefined): boolean => {
    const nova = adicionarEvento(atual, titulo, quando, efeito)
    if (nova === null) return false
    gravar(nova, 'evento marcado')
    return true
  }

  const botaoDeDesfazer = <DesfazerDaAgenda passo={passo} onDesfazer={voltar} />

  // O resumo é o dia da mesa, não quantos eventos há (protótipo consolidado,
  // fichas da Aventura): de fora, o mestre consulta a hora em que a mesa está.
  return (
    <FichaDaPagina id="agenda" titulo="Agenda" icone="relogio" padrao={false} resumo={calendario === undefined ? `Dia ${atual.agora.dia}` : textoCurtoDaData(calendario, atual.agora.dia)}>
      <div ref={raizRef} className="lb-agenda" tabIndex={-1} onClick={segurarOFoco} onKeyDown={(evento) => aoTeclar(evento, voltar)}>
        {calendario === undefined ? (
          <>
            <p className="lb-agenda__agora" aria-live="polite">
              Agora: {formatarMomento(atual.agora)}
            </p>
            <div className="lb-cenas__acoes">
              <button
                type="button"
                className="lb-btn"
                title={onApito === undefined ? 'Avança a hora da mesa um apito' : 'Avança a hora da mesa um apito e move as esteiras e cabines da cena'}
                onClick={() => {
                  levarA(proximoApito(atual.agora))
                  onApito?.()
                }}
              >
                Próximo apito
              </button>
              <button type="button" className="lb-btn lb-btn--ghost" title="Vai à Aurora do dia seguinte" onClick={() => levarA(proximoDia(atual.agora))}>
                Próximo dia
              </button>
            </div>
            {passo !== null && botaoDeDesfazer}
            <button
              type="button"
              className="lb-agenda__criar"
              onClick={() => gravar(comCalendarioDeFabrica(atual, periodoDaSessao(useAdventureStore.getState())), 'calendário criado')}
            >
              <b>Criar calendário</b>
              <span>Meses, luas e estações do seu mundo. A hora passa a mudar a luz das cenas externas.</span>
            </button>
          </>
        ) : (
          <>
            <DataDaMesa agora={atual.agora} calendario={calendario} onAndar={andarA} onDiaSeguinte={() => irAoDia(Math.min(DIA_MAXIMO, atual.agora.dia + 1))} desfazer={botaoDeDesfazer} />
            {indo > 0 && (
              <GenteDaHora
                quantos={indo}
                onJaLa={() => {
                  setIndo(0)
                  useVidaStore.getState().porNaHora()
                }}
                onDispensar={() => setIndo(0)}
              />
            )}
            <MesDoCalendario calendario={calendario} hoje={atual.agora.dia} eventos={atual.eventos} escolhido={diaNoMes} onEscolher={setEscolhido} />
            {diaNoMes !== atual.agora.dia && (
              <div className="lb-agenda__ida">
                <button type="button" className="lb-btn" title="A mesa vai a esse dia, na mesma hora do relógio" onClick={() => irAoDia(diaNoMes)}>
                  Levar a mesa a {textoCurtoDaData(calendario, diaNoMes)}
                </button>
                <button type="button" className="lb-btn lb-btn--ghost" onClick={() => setEscolhido(null)}>
                  Voltar a hoje
                </button>
              </div>
            )}
          </>
        )}
        {atual.eventos.length === 0 ? (
          <p className="lb-agenda__vazio">Nenhum evento marcado.</p>
        ) : (
          <ul className="lb-agenda__lista" aria-label="Eventos da agenda">
            {atual.eventos.map((evento) => (
              <li key={evento.id} className="lb-agenda__evento" data-disparado={evento.disparado === true ? 'true' : undefined}>
                <span className="lb-agenda__titulo">{evento.titulo}</span>
                <span className="lb-agenda__momento">
                  {formatarMomento(evento.quando, calendario)}
                  {evento.efeito !== undefined && ' · Alarme'}
                  {evento.disparado === true && ' · Disparou'}
                </span>
                <button
                  type="button"
                  className="lb-btn lb-btn--ghost lb-agenda__remover"
                  aria-label={`Remover ${evento.titulo}`}
                  title="Remover evento"
                  onClick={() => gravar(removerEvento(atual, evento.id), 'evento removido')}
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        )}
        <EventoForm agora={atual.agora} noCalendario={calendario === undefined ? undefined : { calendario, dia: diaNoMes }} cenas={cenasComAlarme(cenas)} onMarcar={marcar} />
        {calendario !== undefined && <OpcoesDoCalendario agenda={atual} calendario={calendario} onGravar={(nova, rotulo, arrasto) => gravar(nova, rotulo, { arrasto })} />}
      </div>
    </FichaDaPagina>
  )
}
