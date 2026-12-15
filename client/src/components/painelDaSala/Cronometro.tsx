/**
 * CRONÔMETRO, a tela do mestre (plano das mecânicas novas, seção 5): criar
 * (tempo, rótulo, quem vê, estilo, tique, pulso e o que acontece ao zerar) e,
 * durante a contagem, Começar/Pausar, −30 s, +30 s, Segurar e Parar.
 *
 * Lê só da fachada `servicos/cronometro.ts` (os valores) e de `lib/` (os tipos):
 * nunca de `net/` (muro `tela-sem-rede`). As ações ao zerar ficam aqui e na
 * store; o jogador recebe só a contagem e, no zero, a frase.
 */
import { useEffect, useId, useState } from 'react'
import type { AcaoAoZerar, Cronometro, EstiloDoCronometro, QuemVeOCronometro } from '../../regras/cronometro'
import type { EstadoDoMundo } from '../../lib/estadoDoMundo'
import {
  AJUSTE_DO_CRONOMETRO_MS,
  CRONOMETROS_MAX,
  estaRodando,
  formatarTempo,
  FRASE_DO_CRONOMETRO_MAX,
  lerTempoDigitado,
  restanteEm,
  ROTULO_DO_CRONOMETRO_MAX,
  useCronometroStore,
} from '../../servicos/cronometro'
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
        <span className="crm-cartao__quem">{cronometro.quemVe === 'todas' || cronometro.cena === null ? 'Todos veem' : 'Esta cena vê'}</span>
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
        <Botao tamanho="p" variante="perigo" onClick={() => loja.parar(cronometro.id, Date.now())}>
          Parar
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
}

function acoesDoRascunho(rascunho: Rascunho): AcaoAoZerar[] {
  return [
    { tipo: 'frase', ligada: rascunho.frase.ligada, texto: rascunho.frase.texto },
    { tipo: 'tremer', ligada: rascunho.tremer },
    { tipo: 'pausar', ligada: rascunho.pausar },
    { tipo: 'estado', ligada: rascunho.estado.ligada, estadoId: rascunho.estado.estadoId, valor: rascunho.estado.valor },
  ]
}

function NovoCronometro({ cenaAberta, estados }: PainelDoCronometroProps) {
  const [rascunho, setRascunho] = useState(RASCUNHO)
  const id = useId()
  const mudar = (parte: Partial<Rascunho>) => setRascunho((agora) => ({ ...agora, ...parte }))
  const totalMs = lerTempoDigitado(rascunho.tempo)
  const estadoEscolhido = estados.find((estado) => estado.id === rascunho.estado.estadoId)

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
        aoZerar: acoesDoRascunho(rascunho),
      },
      Date.now(),
    )
    if (criado !== null) setRascunho(RASCUNHO)
  }

  return (
    <section className="crm-novo" aria-label="Novo cronômetro">
      <div className="crm-novo__linha">
        <CampoTexto rotulo="Tempo (mm:ss)" valor={rascunho.tempo} maxLength={5} onChange={(tempo) => mudar({ tempo })} />
        <CampoTexto rotulo="Rótulo" placeholder="Bomba" valor={rascunho.rotulo} maxLength={ROTULO_DO_CRONOMETRO_MAX} onChange={(rotulo) => mudar({ rotulo })} />
      </div>
      {totalMs === null && <p className="crm-novo__erro">Escreva o tempo como 1:30, de 0:01 a 99:59.</p>}
      {/* Lado a lado, em lista: o pop tem 300 px e o formulário inteiro cabe sem rolar (conselho, volta 1). */}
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
      <div className="crm-novo__tique">
        <CampoLiga rotulo="Tique nos 10 s finais" ligado={rascunho.tique} onChange={(tique) => mudar({ tique })} />
        <input
          type="range"
          className="gr-faixa"
          aria-label="Volume do tique"
          aria-valuetext={`${rascunho.volume}%`}
          min={5}
          max={100}
          step={5}
          value={rascunho.volume}
          disabled={!rascunho.tique}
          onChange={(evento) => mudar({ volume: Number(evento.currentTarget.value) })}
        />
      </div>
      <CampoLiga rotulo="Pulso vermelho no fim" ligado={rascunho.pulso} onChange={(pulso) => mudar({ pulso })} />
      <fieldset className="crm-novo__zero">
        <legend>Ao zerar</legend>
        <CampoLiga rotulo="Mostrar uma frase" ligado={rascunho.frase.ligada} onChange={(ligada) => mudar({ frase: { ...rascunho.frase, ligada } })} />
        {rascunho.frase.ligada && (
          <CampoTexto rotulo="Frase" placeholder="A ponte desaba!" valor={rascunho.frase.texto} maxLength={FRASE_DO_CRONOMETRO_MAX} onChange={(texto) => mudar({ frase: { ...rascunho.frase, texto } })} />
        )}
        <CampoLiga rotulo="Tremer a tela" ligado={rascunho.tremer} onChange={(tremer) => mudar({ tremer })} />
        <CampoLiga rotulo="Pausar a cena" ajuda={cenaAberta === null ? 'Só com aventura aberta.' : undefined} disabled={cenaAberta === null} ligado={rascunho.pausar && cenaAberta !== null} onChange={(pausar) => mudar({ pausar })} />
        {estados.length > 0 && (
          <>
            <CampoLiga rotulo="Trocar o estado do mundo" ligado={rascunho.estado.ligada} onChange={(ligada) => mudar({ estado: { ...rascunho.estado, ligada } })} />
            {rascunho.estado.ligada && (
              <div className="crm-novo__linha">
                <div className="gr-campo">
                  <label className="gr-campo__rot" htmlFor={`${id}-estado`}>
                    Estado
                  </label>
                  <select id={`${id}-estado`} className="gr-entrada" value={rascunho.estado.estadoId} onChange={(evento) => mudar({ estado: { ...rascunho.estado, estadoId: evento.currentTarget.value, valor: '' } })}>
                    <option value="">Escolha…</option>
                    {estados.map((estado) => (
                      <option key={estado.id} value={estado.id}>
                        {estado.nome}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="gr-campo">
                  <label className="gr-campo__rot" htmlFor={`${id}-valor`}>
                    Vira
                  </label>
                  <select id={`${id}-valor`} className="gr-entrada" disabled={estadoEscolhido === undefined} value={rascunho.estado.valor} onChange={(evento) => mudar({ estado: { ...rascunho.estado, valor: evento.currentTarget.value } })}>
                    <option value="">Escolha…</option>
                    {(estadoEscolhido?.valores ?? []).map((valor) => (
                      <option key={valor} value={valor}>
                        {valor}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}
          </>
        )}
        <p className="crm__nota">Só a frase chega aos jogadores; o resto acontece aqui.</p>
      </fieldset>
      {/* Fixo no pé do pop: com o painel rolando (cronômetros na lista), Criar continua à mão. */}
      <div className="crm-rodape">
        <Botao variante="primario" disabled={totalMs === null} onClick={criar}>
          Criar
        </Botao>
      </div>
    </section>
  )
}

/** O painel inteiro: os que existem (até 3) e o "Novo cronômetro". */
export function PainelDoCronometro({ cenaAberta, estados }: PainelDoCronometroProps) {
  const lista = useCronometroStore((estado) => estado.lista)
  const agora = useAgoraDoCronometro(lista.some(estaRodando))
  return (
    <div className="crm">
      {lista.map((cronometro) => (
        <CartaoDoCronometro key={cronometro.id} cronometro={cronometro} agora={agora} />
      ))}
      {lista.length < CRONOMETROS_MAX ? (
        <NovoCronometro cenaAberta={cenaAberta} estados={estados} />
      ) : (
        <p className="crm-novo__erro">No máximo {CRONOMETROS_MAX} ao mesmo tempo. Pare um para criar outro.</p>
      )}
    </div>
  )
}
