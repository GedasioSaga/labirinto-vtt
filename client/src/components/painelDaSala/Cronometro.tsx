/**
 * CRONÔMETRO, a tela do mestre (plano das mecânicas novas, seção 5): criar
 * (tempo, rótulo, quem vê, estilo, tique, pulso e o que acontece ao zerar) e,
 * durante a contagem, Começar/Pausar, −30 s, +30 s, Segurar e Parar (zerado: Dispensar).
 *
 * Lê a regra de `regras/cronometro.ts` e a sessão de `stores/cronometroStore.ts`:
 * nunca de `net/` (muro `tela-sem-rede`). As ações ao zerar ficam aqui e na
 * store; o jogador recebe só a contagem e, no zero, a frase.
 */
import { useEffect, useId, useState } from 'react'
import {
  AJUSTE_DO_CRONOMETRO_MS,
  CRONOMETROS_MAX,
  estaRodando,
  formatarTempo,
  FRASE_DO_CRONOMETRO_MAX,
  lerTempoDigitado,
  restanteEm,
  ROTULO_DO_CRONOMETRO_MAX,
  vistoPorTodas,
  type AcaoAoZerar,
  type Cronometro,
  type EstiloDoCronometro,
  type QuemVeOCronometro,
} from '../../regras/cronometro'
import type { EstadoDoMundo } from '../../lib/estadoDoMundo'
import type { AcionavelDaCena } from '../../regras/automacao/alavancasDoMapa'
import type { AcionavelNoMapa } from '../../regras/automacao/toque'
import { useCronometroStore } from '../../stores/cronometroStore'
import { Acoes, Botao } from '../grimorio/Botao'
import { CampoLiga } from '../grimorio/CampoLiga'
import { CampoTexto } from '../grimorio/CampoTexto'
import './cronometro.css'

/** De quanto em quanto o número do mestre anda (só com algum contando). */
const PASSO_DA_TELA_MS = 250

export interface PainelDoCronometroProps {
  /** A cena aberta no editor: onde o cronômetro novo nasce. `null` = mapa solto. */
  cenaAberta: string | null
  /** Os estados do mundo da aventura, para a ação "Trocar o estado". */
  estados: readonly EstadoDoMundo[]
  /** As alavancas, válvulas e pinos da cena aberta que já têm uma lista "Ao acionar", para a ação "Acionar". */
  acionaveis?: readonly AcionavelDaCena[]
}

/** O relógio da tela: anda só enquanto algum conta. */
export function useAgoraDoCronometro(algumContando: boolean): number {
  const [agora, setAgora] = useState(() => Date.now())
  useEffect(() => {
    if (!algumContando) return
    const relogio = window.setInterval(() => setAgora(Date.now()), PASSO_DA_TELA_MS)
    return () => window.clearInterval(relogio)
  }, [algumContando])
  return agora
}

function textoDoEstado(cronometro: Cronometro): string {
  if (cronometro.zerado) return cronometro.segurar ? 'Zerou: ações seguradas' : 'Zerou'
  if (estaRodando(cronometro)) return cronometro.segurar ? 'Contando (segurado)' : 'Contando'
  return 'Parado'
}

function CartaoDoCronometro({ cronometro, agora }: { cronometro: Cronometro; agora: number }) {
  const loja = useCronometroStore.getState()
  const rodando = estaRodando(cronometro)
  const nome = cronometro.rotulo.length > 0 ? cronometro.rotulo : 'Cronômetro'
  return (
    <section className="crm-cartao" aria-label={`Cronômetro ${nome}`} data-zerado={cronometro.zerado || undefined}>
      <div className="crm-cartao__topo">
        <span className="crm-cartao__nome">{nome}</span>
        <span className="crm-cartao__quem">{vistoPorTodas(cronometro) ? 'Todos veem' : 'Esta cena vê'}</span>
      </div>
      <div className="crm-cartao__tempo" role="timer" aria-label={`${nome}: ${formatarTempo(restanteEm(cronometro, agora))}`}>
        {formatarTempo(restanteEm(cronometro, agora))}
      </div>
      <p className="crm-cartao__estado">{textoDoEstado(cronometro)}</p>
      <Acoes>
        {rodando ? (
          <Botao tamanho="p" onClick={() => loja.pausar(cronometro.id, Date.now())}>
            Pausar
          </Botao>
        ) : (
          <Botao tamanho="p" variante="primario" onClick={() => loja.comecar(cronometro.id, Date.now())}>
            {cronometro.zerado ? 'De novo' : 'Começar'}
          </Botao>
        )}
        <Botao tamanho="p" aria-label={`Tirar 30 segundos de ${nome}`} onClick={() => loja.ajustar(cronometro.id, -AJUSTE_DO_CRONOMETRO_MS, Date.now())}>
          −30 s
        </Botao>
        <Botao tamanho="p" aria-label={`Dar 30 segundos a ${nome}`} onClick={() => loja.ajustar(cronometro.id, AJUSTE_DO_CRONOMETRO_MS, Date.now())}>
          +30 s
        </Botao>
        <Botao tamanho="p" aria-pressed={cronometro.segurar} title="Ao zerar, nenhuma ação acontece" onClick={() => loja.segurar(cronometro.id, !cronometro.segurar, Date.now())}>
          Segurar
        </Botao>
        {/* Zerado, já parou: o mesmo botão só o dispensa (some daqui e da placa dos jogadores). */}
        <Botao tamanho="p" variante={cronometro.zerado ? undefined : 'perigo'} onClick={() => loja.parar(cronometro.id, Date.now())}>
          {cronometro.zerado ? 'Dispensar' : 'Parar'}
        </Botao>
      </Acoes>
    </section>
  )
}

interface Rascunho {
  tempo: string
  rotulo: string
  quemVe: QuemVeOCronometro
  estilo: EstiloDoCronometro
  tique: boolean
  volume: number
  pulso: boolean
  frase: { ligada: boolean; texto: string }
  tremer: boolean
  pausar: boolean
  estado: { ligada: boolean; estadoId: string; valor: string }
  acionar: { ligada: boolean; qual: string }
}

const RASCUNHO: Rascunho = {
  tempo: '01:00',
  rotulo: '',
  quemVe: 'cena',
  estilo: 'digital',
  tique: true,
  volume: 50,
  pulso: true,
  frase: { ligada: false, texto: '' },
  tremer: false,
  pausar: false,
  estado: { ligada: false, estadoId: '', valor: '' },
  acionar: { ligada: false, qual: '' },
}

const chaveDoAcionavel = ({ tipo, id }: AcionavelNoMapa): string => `${tipo}:${id}`

function acoesDoRascunho(rascunho: Rascunho, acionaveis: readonly AcionavelDaCena[]): AcaoAoZerar[] {
  return [
    { tipo: 'frase', ligada: rascunho.frase.ligada, texto: rascunho.frase.texto },
    { tipo: 'tremer', ligada: rascunho.tremer },
    { tipo: 'pausar', ligada: rascunho.pausar },
    { tipo: 'estado', ligada: rascunho.estado.ligada, estadoId: rascunho.estado.estadoId, valor: rascunho.estado.valor },
    { tipo: 'acionar', ligada: rascunho.acionar.ligada, acionavel: acionaveis.find((a) => chaveDoAcionavel(a.acionavel) === rascunho.acionar.qual)?.acionavel ?? null },
  ]
}

interface NovoCronometroProps extends PainelDoCronometroProps {
  /** Com cronômetros na lista, o formulário abre por cima deles e fecha ao criar ou cancelar. */
  onFechar?: () => void
}

function NovoCronometro({ cenaAberta, estados, acionaveis = [], onFechar }: NovoCronometroProps) {
  const [rascunho, setRascunho] = useState(RASCUNHO)
  const id = useId()
  const mudar = (parte: Partial<Rascunho>) => setRascunho((agora) => ({ ...agora, ...parte }))
  const totalMs = lerTempoDigitado(rascunho.tempo)
  const estadoEscolhido = estados.find((estado) => estado.id === rascunho.estado.estadoId)
  // Aberto pelo "Novo cronômetro", o foco vai ao tempo: o botão que estava com ele saiu da tela.
  const [focarNoTempo] = useState(onFechar !== undefined)
  useEffect(() => {
    if (focarNoTempo) document.getElementById(`${id}-tempo`)?.focus()
  }, [focarNoTempo, id])

  const criar = () => {
    if (totalMs === null) return
    const criado = useCronometroStore.getState().criar(
      {
        rotulo: rascunho.rotulo.trim(),
        totalMs,
        cena: cenaAberta,
        quemVe: rascunho.quemVe,
        estilo: rascunho.estilo,
        tique: { ligado: rascunho.tique, volume: rascunho.volume / 100 },
        pulso: rascunho.pulso,
        aoZerar: acoesDoRascunho(rascunho, acionaveis),
      },
      Date.now(),
    )
    if (criado === null) return
    setRascunho(RASCUNHO)
    onFechar?.()
  }

  return (
    <section className="crm-novo" aria-label="Novo cronômetro">
      <div className="crm-novo__linha">
        <CampoTexto id={`${id}-tempo`} rotulo="Tempo (mm:ss)" valor={rascunho.tempo} maxLength={5} onChange={(tempo) => mudar({ tempo })} />
        <CampoTexto rotulo="Rótulo" placeholder="Bomba" valor={rascunho.rotulo} maxLength={ROTULO_DO_CRONOMETRO_MAX} onChange={(rotulo) => mudar({ rotulo })} />
      </div>
      {totalMs === null && <p className="crm-novo__erro">Escreva o tempo como 1:30, de 0:01 a 99:59.</p>}
      {/* Lado a lado, em lista: o pop tem 300 px e o formulário inteiro cabe sem rolar (conselho, voltas 1 e 2). */}
      <div className="crm-novo__linha">
        <div className="gr-campo">
          <label className="gr-campo__rot" htmlFor={`${id}-quem`}>
            Quem vê
          </label>
          <select id={`${id}-quem`} className="gr-entrada" value={rascunho.quemVe} onChange={(evento) => mudar({ quemVe: evento.currentTarget.value === 'todas' ? 'todas' : 'cena' })}>
            <option value="cena">Esta cena</option>
            <option value="todas">Todos</option>
          </select>
        </div>
        <div className="gr-campo">
          <label className="gr-campo__rot" htmlFor={`${id}-estilo`}>
            Estilo
          </label>
          <select id={`${id}-estilo`} className="gr-entrada" value={rascunho.estilo} onChange={(evento) => mudar({ estilo: evento.currentTarget.value === 'ampulheta' ? 'ampulheta' : 'digital' })}>
            <option value="digital">Digital</option>
            <option value="ampulheta">Ampulheta</option>
          </select>
        </div>
      </div>
      <div className="crm-novo__par">
        <CampoLiga rotulo="Tique nos 10 s" ligado={rascunho.tique} onChange={(tique) => mudar({ tique })} />
        <CampoLiga rotulo="Pulso no fim" ligado={rascunho.pulso} onChange={(pulso) => mudar({ pulso })} />
      </div>
      <div className="crm-novo__volume">
        <label htmlFor={`${id}-volume`}>Volume</label>
        <input
          id={`${id}-volume`}
          type="range"
          className="gr-faixa"
          aria-valuetext={`${rascunho.volume}%`}
          min={5}
          max={100}
          step={5}
          value={rascunho.volume}
          disabled={!rascunho.tique}
          onChange={(evento) => mudar({ volume: Number(evento.currentTarget.value) })}
        />
      </div>
      <fieldset className="crm-novo__zero">
        {/* Os jogadores veem a frase e sentem o tremor, mas nunca a pausa nem o estado por trás (conselho, volta 4). */}
        <legend>Ao zerar (jogadores só veem o resultado)</legend>
        <div className="crm-novo__par">
          <CampoLiga rotulo="Mostrar frase" ligado={rascunho.frase.ligada} onChange={(ligada) => mudar({ frase: { ...rascunho.frase, ligada } })} />
          <CampoLiga rotulo="Tremer a tela" ligado={rascunho.tremer} onChange={(tremer) => mudar({ tremer })} />
        </div>
        {rascunho.frase.ligada && (
          <input
            className="gr-entrada"
            aria-label="Frase"
            placeholder="A frase do zero, ex.: A ponte desaba!"
            value={rascunho.frase.texto}
            maxLength={FRASE_DO_CRONOMETRO_MAX}
            autoComplete="off"
            onChange={(evento) => mudar({ frase: { ...rascunho.frase, texto: evento.currentTarget.value } })}
          />
        )}
        <div className="crm-novo__par">
          <CampoLiga rotulo="Pausar a cena" disabled={cenaAberta === null} ligado={rascunho.pausar && cenaAberta !== null} onChange={(pausar) => mudar({ pausar })} />
          {estados.length > 0 && <CampoLiga rotulo="Trocar estado" ligado={rascunho.estado.ligada} onChange={(ligada) => mudar({ estado: { ...rascunho.estado, ligada } })} />}
        </div>
        {estados.length > 0 && rascunho.estado.ligada && (
          <div className="crm-novo__linha">
            <select aria-label="Estado" className="gr-entrada" value={rascunho.estado.estadoId} onChange={(evento) => mudar({ estado: { ...rascunho.estado, estadoId: evento.currentTarget.value, valor: '' } })}>
              <option value="">Estado…</option>
              {estados.map((estado) => (
                <option key={estado.id} value={estado.id}>
                  {estado.nome}
                </option>
              ))}
            </select>
            <select aria-label="Vira" className="gr-entrada" disabled={estadoEscolhido === undefined} value={rascunho.estado.valor} onChange={(evento) => mudar({ estado: { ...rascunho.estado, valor: evento.currentTarget.value } })}>
              <option value="">Vira…</option>
              {(estadoEscolhido?.valores ?? []).map((valor) => (
                <option key={valor} value={valor}>
                  {valor}
                </option>
              ))}
            </select>
          </div>
        )}
        {acionaveis.length > 0 && <CampoLiga rotulo="Acionar uma alavanca" ligado={rascunho.acionar.ligada} onChange={(ligada) => mudar({ acionar: { ...rascunho.acionar, ligada } })} />}
        {acionaveis.length > 0 && rascunho.acionar.ligada && (
          <select aria-label="Qual alavanca" className="gr-entrada" value={rascunho.acionar.qual} onChange={(evento) => mudar({ acionar: { ligada: true, qual: evento.currentTarget.value } })}>
            <option value="">Qual…</option>
            {acionaveis.map(({ acionavel, nome }) => (
              <option key={chaveDoAcionavel(acionavel)} value={chaveDoAcionavel(acionavel)}>
                {nome}
              </option>
            ))}
          </select>
        )}
      </fieldset>
      <div className="crm-rodape">
        {onFechar !== undefined && (
          <Botao variante="fantasma" onClick={onFechar}>
            Cancelar
          </Botao>
        )}
        <Botao variante="primario" disabled={totalMs === null} onClick={criar}>
          Criar
        </Botao>
      </div>
    </section>
  )
}

/**
 * O painel inteiro: os que existem (até 3) e o "Novo cronômetro". Sem nenhum, o formulário
 * aparece direto. Com algum, ele fica recolhido numa linha e, aberto, toma o lugar dos
 * cartões: o pop não corta nada nem rola (conselho, volta 2).
 */
export function PainelDoCronometro({ cenaAberta, estados, acionaveis }: PainelDoCronometroProps) {
  const lista = useCronometroStore((estado) => estado.lista)
  const agora = useAgoraDoCronometro(lista.some(estaRodando))
  const [criando, setCriando] = useState(false)
  const cabeMais = lista.length < CRONOMETROS_MAX
  if (cabeMais && (lista.length === 0 || criando)) {
    return (
      <div className="crm">
        <NovoCronometro cenaAberta={cenaAberta} estados={estados} acionaveis={acionaveis} onFechar={lista.length === 0 ? undefined : () => setCriando(false)} />
      </div>
    )
  }
  return (
    <div className="crm">
      {lista.map((cronometro) => (
        <CartaoDoCronometro key={cronometro.id} cronometro={cronometro} agora={agora} />
      ))}
      {cabeMais ? (
        <Botao variante="fantasma" onClick={() => setCriando(true)}>
          <span aria-hidden="true">+</span> Novo cronômetro
        </Botao>
      ) : (
        <p className="crm-novo__erro">No máximo {CRONOMETROS_MAX} ao mesmo tempo. Pare um para criar outro.</p>
      )}
    </div>
  )
}
