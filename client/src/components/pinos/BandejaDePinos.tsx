/**
 * A BANDEJA DE PINOS: a tira de couro embaixo do mapa, com os pinos já fincados nela. Clica (ou aperta a tecla) e ele vai para a ponta do mouse; ou
 * arrasta direto para o mapa. O buraco fica no lugar enquanto o pino está na mão. Só aparece com a ferramenta Pino.
 */
import { useEffect, useState, type MouseEvent as CliqueDoReact, type PointerEvent as ToqueDoReact, type ReactNode } from 'react'
import { IDS_DE_INTENCAO, INTENCOES, nomeCurto } from '../../regras/pinos/intencoes'
import { moldeDaIntencao, type MoldeDoPino } from '../../regras/pinos/molde'
import { useMaoDosPinos } from '../../stores/maoDosPinosStore'
import { useMapStore } from '../../stores/mapStore'
import { useMeusPinos } from '../../stores/meusPinosStore'
import type { IntencaoDoPino } from '../../types/mapa/pinosDeIntencao'
import { BotaoDeTraco, MiniDoPino, Traco, caraDe } from './pecas'

/** Quanto o mouse anda, com o botão apertado, para o clique virar arrasto. */
const ARRASTO_PX = 6

/** Nome do molde que está na mão ou que o Repetir traz. */
function nomeDoQue(qual: string, meus: readonly { id: string; nome: string }[]): string {
  const intencao = IDS_DE_INTENCAO.find((id) => id === qual)
  return intencao !== undefined ? nomeCurto(intencao) : (meus.find(({ id }) => `meu:${id}` === qual)?.nome ?? 'Pino')
}

interface FuroProps {
  qual: string
  nome: string
  tecla: string
  molde: MoldeDoPino
  dica: string
  acao: ReactNode
  aoFalar: (dica: string | null) => void
  soltarNoMapa: (clientX: number, clientY: number) => boolean
}

function Furo({ qual, nome, tecla, molde, dica, acao, aoFalar, soltarNoMapa }: FuroProps) {
  const naMao = useMaoDosPinos((s) => s.mao?.qual === qual)
  const cara = caraDe(molde)
  /** Apertou e puxou: o pino sai da bandeja na ponta do mouse e finca onde soltar. Só apertou: fica na mão até clicar no mapa. */
  const agarrar = (e: ToqueDoReact<HTMLButtonElement>): void => {
    if (e.button !== 0) return
    const [alvo, x0, y0] = [e.currentTarget, e.clientX, e.clientY]
    let puxou = false
    const mexe = (m: PointerEvent): void => {
      if (puxou || Math.hypot(m.clientX - x0, m.clientY - y0) < ARRASTO_PX) return
      puxou = true
      useMaoDosPinos.getState().pegar(qual, molde)
    }
    const larga = (m: PointerEvent): void => {
      removeEventListener('pointermove', mexe)
      removeEventListener('pointerup', larga)
      removeEventListener('pointercancel', larga)
      if (!puxou) return
      // Soltar em cima do próprio botão ainda conta como clique: este não vale.
      const engole = (c: Event): void => c.stopImmediatePropagation()
      alvo.addEventListener('click', engole, true)
      setTimeout(() => alvo.removeEventListener('click', engole, true), 0)
      if (m.type === 'pointercancel' || !soltarNoMapa(m.clientX, m.clientY)) useMaoDosPinos.getState().largar()
    }
    addEventListener('pointermove', mexe)
    addEventListener('pointerup', larga)
    addEventListener('pointercancel', larga)
  }
  const clicar = (e: CliqueDoReact): void => {
    e.preventDefault()
    if (naMao) useMaoDosPinos.getState().largar()
    else useMaoDosPinos.getState().pegar(qual, molde)
  }
  return (
    <div className="pn-furo" data-na-mao={naMao || undefined}>
      <button
        type="button"
        className="pn-furo__bt"
        aria-pressed={naMao}
        aria-label={tecla === '' ? nome : `${nome}, tecla ${tecla}`}
        onPointerDown={agarrar}
        onClick={clicar}
        onPointerEnter={() => aoFalar(dica)}
        onPointerLeave={() => aoFalar(null)}
        onFocus={() => aoFalar(dica)}
        onBlur={() => aoFalar(null)}
      >
        <span className="pn-furo__buraco" />
        {cara !== null && <MiniDoPino {...cara} lado={56} margem={1} className="pn-furo__pino" />}
        <span className="pn-furo__nome">{nome}</span>
        {tecla !== '' && <kbd>{tecla}</kbd>}
      </button>
      {acao}
    </div>
  )
}

export interface BandejaDePinosProps {
  /** Crava o pino da mão no ponto da tela; `false` = ali não é mapa. */
  soltarNoMapa: (clientX: number, clientY: number) => boolean
  /** Abre o Acervo, de onde a coisa vai arrastada para o mapa. */
  abrirAcervo: () => void
}

export function BandejaDePinos({ soltarNoMapa, abrirAcervo }: BandejaDePinosProps) {
  const armada = useMapStore((s) => s.activeTool === 'pin')
  const [sobre, falar] = useState<string | null>(null)
  const { favoritos, meus } = useMeusPinos()
  const [mao, ultimo, ligando] = [useMaoDosPinos((s) => s.mao), useMaoDosPinos((s) => s.ultimo), useMaoDosPinos((s) => s.ligando)]
  const aberto = useMapStore((s) => s.selectedPinId !== null)
  // Entrar na ferramenta já põe o último na mão; sair larga.
  useEffect(() => {
    const { repetir, pegar, largar, ultimo: antes } = useMaoDosPinos.getState()
    if (!armada) return
    if (antes === null) pegar('algo', moldeDaIntencao('algo'))
    else repetir()
    return largar
  }, [armada])
  if (!armada) return null
  const dica =
    ligando !== null
      ? 'Clique nos pinos na ordem do caminho. Clicar de novo num pino tira ele do fio. Esc termina.'
      : mao !== null
        ? mao.serie
          ? 'Um atrás do outro: cada clique crava mais um. Esc larga.'
          : 'Clique no mapa para cravar. Com Shift, crava vários seguidos. Esc larga.'
        : (sobre ?? (aberto ? '' : 'Pegue um pino e clique no mapa. As teclas de 1 a 9 também pegam.'))
  const daIntencao = (id: IntencaoDoPino): ReactNode => {
    const favorito = favoritos.includes(id)
    const estrela = (
      <button
        type="button"
        className="pn-furo__estrela"
        aria-pressed={favorito}
        aria-label={`${favorito ? 'Tirar dos favoritos' : 'Pôr nos favoritos'}: ${nomeCurto(id)}`}
        title={favorito ? 'Tirar dos favoritos' : 'Pôr nos favoritos'}
        onClick={() => useMeusPinos.getState().favoritar(id)}
      >
        <Traco nome="estrela" />
      </button>
    )
    return <Furo key={id} qual={id} nome={nomeCurto(id)} tecla={INTENCOES[id].tecla} molde={MOLDES[id]} dica={INTENCOES[id].dica} acao={estrela} aoFalar={falar} soltarNoMapa={soltarNoMapa} />
  }
  const caraDoUltimo = ultimo === null ? null : caraDe(ultimo.molde)
  return (
    <div className="pn pn-bandeja" role="toolbar" aria-label="Pinos">
      <p className="pn-bandeja__dica" aria-live="polite" data-visivel={dica !== ''}>
        {dica}
      </p>
      <div className="pn-bandeja__couro">
        {favoritos.length > 0 && (
          <>
            <div className="pn-bandeja__grupo">{favoritos.map(daIntencao)}</div>
            <span className="pn-costura" />
          </>
        )}
        <div className="pn-bandeja__grupo">{IDS_DE_INTENCAO.filter((id) => !favoritos.includes(id)).map(daIntencao)}</div>
        {meus.length > 0 && (
          <>
            <span className="pn-costura" />
            <div className="pn-bandeja__grupo">
              {meus.map(({ id, nome, molde }, i) => (
                <Furo
                  key={id}
                  qual={`meu:${id}`}
                  nome={nome}
                  tecla={i < 9 ? `⇧${i + 1}` : ''}
                  molde={molde}
                  dica={`Seu pino “${nome}”.`}
                  acao={
                    <button type="button" className="pn-furo__estrela" aria-label={`Tirar da bandeja: ${nome}`} title="Tirar da bandeja" onClick={() => useMeusPinos.getState().tirar(id)}>
                      <Traco nome="fechar" />
                    </button>
                  }
                  aoFalar={falar}
                  soltarNoMapa={soltarNoMapa}
                />
              ))}
            </div>
          </>
        )}
        <span className="pn-costura" />
        <div className="pn-bandeja__lados">
          <button type="button" className="pn-lado" disabled={ultimo === null} title={ultimo === null ? undefined : nomeDoQue(ultimo.qual, meus)} onClick={() => useMaoDosPinos.getState().repetir()}>
            {caraDoUltimo === null ? <Traco nome="repete" /> : <MiniDoPino {...caraDoUltimo} lado={24} margem={0} />}
            <span>Repetir</span>
            <kbd>R</kbd>
          </button>
          <button type="button" className="pn-lado" onClick={abrirAcervo}>
            <Traco nome="bolsa" />
            <span>Do Acervo</span>
          </button>
        </div>
      </div>
      <BotaoDeTraco nome="Fechar os pinos" traco="fechar" className="pn-bandeja__fecha" mini onClick={() => useMapStore.getState().setActiveTool('select')} />
    </div>
  )
}

/** Um molde por intenção, para a miniatura não se repintar a cada desenho. O pino que crava é sempre uma cópia. */
const MOLDES = Object.fromEntries(IDS_DE_INTENCAO.map((id) => [id, moldeDaIntencao(id)])) as Record<IntencaoDoPino, MoldeDoPino> // as onze chaves saem da própria lista das intenções.
