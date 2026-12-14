import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { EscolhaDaData } from '../components/copia/EscolhaDaData'
import type { ListaDePontos, Ponto, PontoNoDrive } from '../lib/pontos/ponteDosPontos'
import { linhaDoPonto, perguntaDaVolta, porDia, textoDoEspaco } from '../lib/pontos/textosDosPontos'
import type { PassoDaVolta, ResultadoDaVolta } from '../tipos/voltaNoTempo'
import { MenuShell } from './MenuShell'
import './voltarNoTempo.css'

/**
 * VOLTAR NO TEMPO (0.6.40, docs/planos/nenhuma-noite-se-perde/VOLTAR-NO-TEMPO.md
 * §7): as datas que o Labirinto guardou da campanha, e a volta para uma delas. Quem
 * guarda, marca e reinicia é `doApp/voltarNoTempoDoApp.ts`; aqui só se escolhe,
 * confirma e acompanha. Tudo entra por prop.
 */
export interface VoltarNoTempoProps {
  onBack: () => void
  listar: () => Promise<ListaDePontos>
  /** Só responde quando a volta NÃO aconteceu: quando acontece, o app reinicia. */
  voltar: (ponto: Ponto, andar: (passo: PassoDaVolta) => void) => Promise<ResultadoDaVolta>
  /** Os pontos do Google Drive; vazia quando não há conta. Lança só o que o mestre precisa saber. */
  listarNoDrive: () => Promise<PontoNoDrive[]>
  trazer: (driveId: string) => Promise<{ id: string } | null>
}

type Leitura<T> = { t: 'lendo' } | { t: 'falhou'; mensagem: string } | { t: 'pronta'; valor: T }

interface Recado {
  tom: 'ok' | 'erro'
  texto: string
  itens: readonly string[]
}

const TEXTO_DO_PASSO: Readonly<Record<PassoDaVolta, string>> = {
  conferindo: 'Conferindo as fichas do Lobby…',
  guardando: 'Guardando a campanha de agora…',
  reiniciando: 'Reiniciando o Labirinto…',
}

const SEM_DATAS = 'Ainda não há data guardada neste PC. A primeira aparece aqui logo depois do próximo Salvar.'

function mensagemDe(erro: unknown): string {
  return erro instanceof Error ? erro.message : String(erro)
}

async function ler<T>(buscar: () => Promise<T>): Promise<Leitura<T>> {
  try {
    return { t: 'pronta', valor: await buscar() }
  } catch (erro) {
    return { t: 'falhou', mensagem: mensagemDe(erro) }
  }
}

export function VoltarNoTempo({ onBack, listar, voltar, listarNoDrive, trazer }: VoltarNoTempoProps) {
  const id = useId()
  const [local, setLocal] = useState<Leitura<ListaDePontos>>({ t: 'lendo' })
  const [drive, setDrive] = useState<Leitura<PontoNoDrive[]>>({ t: 'lendo' })
  /** A hora da última leitura: "Hoje" e "Ontem" saem dela. */
  const [agora, setAgora] = useState(() => Date.now())
  const [escolhida, setEscolhida] = useState<string | null>(null)
  const [confirmando, setConfirmando] = useState(false)
  const [voltando, setVoltando] = useState(false)
  const [passo, setPasso] = useState<PassoDaVolta | null>(null)
  const [trazendo, setTrazendo] = useState<string | null>(null)
  const [recado, setRecado] = useState<Recado | null>(null)
  const [recemTrazida, setRecemTrazida] = useState<string | null>(null)
  const datas = useRef<HTMLElement>(null)
  const montado = useRef(false)

  const lerLocal = useCallback(async () => {
    const lida = await ler(listar)
    if (!montado.current) return
    setAgora(Date.now())
    setLocal(lida)
  }, [listar])

  const lerDrive = useCallback(async () => {
    const lida = await ler(listarNoDrive)
    if (montado.current) setDrive(lida)
  }, [listarNoDrive])

  useEffect(() => {
    montado.current = true
    void lerLocal()
    void lerDrive()
    return () => {
      montado.current = false
    }
  }, [lerLocal, lerDrive])

  // A linha do Drive some quando a data chega: o foco vai para ela na lista, que também rola até ela.
  useEffect(() => {
    if (recemTrazida !== null) datas.current?.querySelector<HTMLInputElement>('input:checked')?.focus()
  }, [recemTrazida])

  const pontos = local.t === 'pronta' ? local.valor.pontos : []
  const ponto = pontos.find((candidato) => candidato.id === escolhida) ?? null
  // A mesma data nas duas listas seria a mesma volta: no Drive ficam só as que faltam aqui.
  const soNoDrive = drive.t === 'pronta' ? drive.valor.filter((remoto) => !pontos.some((daqui) => daqui.id === remoto.id)) : []
  const ocupado = voltando || trazendo !== null

  const voltarPara = async (escolhido: Ponto) => {
    setRecado(null)
    setVoltando(true)
    const resultado = await voltar(escolhido, (novo) => {
      if (montado.current) setPasso(novo)
    }).catch((erro: unknown): ResultadoDaVolta => ({ t: 'nao-voltou', mensagem: mensagemDe(erro), fichas: [] }))
    if (!montado.current) return
    setPasso(null)
    setVoltando(false)
    setConfirmando(false)
    if (resultado.t === 'desistiu') return
    setRecado({ tom: 'erro', texto: resultado.mensagem, itens: resultado.fichas.map(({ nome, motivo }) => `${nome}: ${motivo}`) })
    // O guardado de antes de voltar pode ter nascido: ele já entra na lista.
    void lerLocal()
  }

  const trazerDoDrive = async (remoto: PontoNoDrive) => {
    setRecado(null)
    setTrazendo(remoto.driveId)
    const trazido = await ler(() => trazer(remoto.driveId))
    if (montado.current && trazido.t === 'pronta') await lerLocal()
    if (!montado.current) return
    setTrazendo(null)
    if (trazido.t !== 'pronta' || trazido.valor === null) {
      setRecado({ tom: 'erro', texto: trazido.t === 'falhou' ? trazido.mensagem : 'Não deu para trazer essa data do Google Drive. Tente de novo.', itens: [] })
      return
    }
    setEscolhida(trazido.valor.id)
    setConfirmando(false)
    setRecemTrazida(trazido.valor.id)
    setRecado({ tom: 'ok', texto: 'A data chegou a este PC e está escolhida na lista.', itens: [] })
  }

  return (
    <MenuShell
      title="Voltar no tempo"
      subtitle="Cada Salvar guarda a campanha inteira. Escolha a data para onde ela deve voltar."
      onBack={onBack}
      voltarTravado={ocupado}
      crumbs={['Labirinto', 'Carregar Mapa']}
    >
      <section ref={datas} className="lb-volta" aria-label="Datas guardadas" aria-busy={local.t === 'lendo' || ocupado}>
        {local.t === 'lendo' && (
          <p className="pl-copia__dica" role="status">
            Lendo as datas guardadas…
          </p>
        )}
        {local.t === 'falhou' && (
          <>
            <p className="lb-field__error" role="alert">
              {local.mensagem}
            </p>
            <div className="pl-copia__linha">
              <button type="button" className="lb-btn lb-btn--compact" onClick={() => void lerLocal()}>
                Tentar de novo
              </button>
            </div>
          </>
        )}
        {local.t === 'pronta' && (
          <EscolhaDaData
            legenda="Datas guardadas neste PC"
            semDatas={SEM_DATAS}
            dias={porDia(pontos, agora).map(({ dia, itens }) => ({ nome: dia, datas: itens.map((item) => ({ id: item.id, texto: linhaDoPonto(item, agora) })) }))}
            escolhida={ponto?.id ?? null}
            confirmando={confirmando}
            ocupado={ocupado}
            confirmacao={{
              nome: 'Confirmar a volta',
              pergunta: ponto === null ? '' : perguntaDaVolta(ponto.quando, agora),
              fazer: 'Voltar para esta data',
              fazendo: 'Voltando…',
            }}
            onEscolher={(pontoId) => {
              setEscolhida(pontoId)
              setConfirmando(false)
            }}
            onConfirmar={setConfirmando}
            onFazer={() => {
              if (ponto !== null) void voltarPara(ponto)
            }}
          />
        )}
        {/* Sempre na página: o leitor de tela só anuncia o que muda dentro de uma região que já existia. */}
        <p className="pl-copia__dica lb-volta__passo" role="status">
          {passo === null ? '' : TEXTO_DO_PASSO[passo]}
        </p>
        {recado !== null && (
          <div className="pl-copia__recado" role={recado.tom === 'erro' ? 'alert' : 'status'}>
            <p className={recado.tom === 'erro' ? 'lb-field__error' : 'pl-copia__ok'}>{recado.texto}</p>
            {recado.itens.length > 0 && (
              <ul className="pl-copia__avisos">
                {recado.itens.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            )}
          </div>
        )}
        {local.t === 'pronta' && pontos.length > 0 && <p className="pl-copia__dica">{textoDoEspaco(local.valor)}</p>}
      </section>

      {(soNoDrive.length > 0 || drive.t === 'falhou') && (
        <section className="lb-volta" aria-labelledby={`${id}-drive`}>
          <h2 className="pl-copia__t" id={`${id}-drive`}>
            No Google Drive
          </h2>
          {drive.t === 'falhou' ? (
            <>
              <p className="lb-field__error">{drive.mensagem}</p>
              <div className="pl-copia__linha">
                <button type="button" className="lb-btn lb-btn--compact" disabled={ocupado} onClick={() => void lerDrive()}>
                  Tentar de novo
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="pl-copia__dica">Datas que não estão mais neste PC. Traga uma para poder voltar a ela.</p>
              <ul className="lb-volta__remotas">
                {soNoDrive.map((remoto) => {
                  const linha = linhaDoPonto(remoto, agora)
                  return (
                    <li key={remoto.driveId} className="lb-volta__remota">
                      <span>{linha}</span>
                      <button
                        type="button"
                        className="lb-btn lb-btn--ghost lb-btn--compact"
                        aria-label={`Trazer para este PC: ${linha}`}
                        disabled={ocupado}
                        onClick={() => void trazerDoDrive(remoto)}
                      >
                        {trazendo === remoto.driveId ? 'Trazendo…' : 'Trazer para este PC'}
                      </button>
                    </li>
                  )
                })}
              </ul>
            </>
          )}
        </section>
      )}
    </MenuShell>
  )
}
