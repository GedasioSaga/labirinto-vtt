import { useId } from 'react'
import type { LutaDaCena } from '../../lib/vida/luta'
import { alarmeDoMapa } from '../../lib/vida/alarmes'
import { presasDe } from '../../lib/vida/guarda'
import { CENA_CALMA, calar, cortarCorda, NIVEIS_DA_CENA, podeCortarACorda, type AlarmeDaCena, type NivelDaCena } from '../../regras/vida/alarme'
import { useMapStore } from '../../stores/mapStore'
import { cenaAbertaDaVida, useVidaStore } from '../../stores/vidaStore'
import type { Token } from '../../types/map'
import { BotaoQuePergunta } from './BotaoQuePergunta'
import * as A from './rotulosDoAlarme'
import './alarme.css'

/** O alarme e o nível da cena aberta (da sessão). */
export function useAlarmeDaCenaAberta(): AlarmeDaCena {
  return useVidaStore((s) => s.alarmes.get(cenaAbertaDaVida()) ?? CENA_CALMA)
}

/** A luta da cena aberta (R4.4), se houver. */
export function useLutaDaCenaAberta(): LutaDaCena | undefined {
  return useVidaStore((s) => s.lutas.get(cenaAbertaDaVida()))
}

/** A LUTA NO CARTÃO (R4.4): os guardas que ouviram esperam "Entram" ou "Não entram"; "A luta acabou" volta à rotina. */
function LutaNoCartao({ luta }: { luta: LutaDaCena }) {
  const vida = () => useVidaStore.getState()
  return (
    <>
      <p className="lb-alarme__linha" role="status">
        {A.LUTA_NA_CENA}
      </p>
      {luta.ouviram.length > 0 && (
        <p className="lb-alarme__linha">
          <span>{A.lutaOuvida(luta.ouviram.length)}</span>
          <button type="button" className="lb-btn lb-btn--primary lb-guardas__botao" onClick={() => vida().guardasDaLuta(true)}>
            {A.ENTRAM}
          </button>
          <button type="button" className="lb-btn lb-btn--ghost lb-guardas__botao" onClick={() => vida().guardasDaLuta(false)}>
            {A.NAO_ENTRAM}
          </button>
        </p>
      )}
      <p className="lb-alarme__linha">
        <button type="button" className="lb-btn lb-btn--ghost lb-guardas__botao" onClick={() => vida().terminarALuta()}>
          {A.A_LUTA_ACABOU}
        </button>
      </p>
    </>
  )
}

/**
 * O controle do nível da cena está ESCONDIDO a pedido do dono (24/12/2026), na página Cena e no cartão dos guardas; para
 * voltar, troque para `true`. O nível continua funcionando por trás: o flagra, o alarme e a descida sozinha não mudam.
 */
const NIVEL_DA_CENA_NA_TELA: boolean = false

/** O NÍVEL DA CENA (R4.3), quando está na tela. */
export function NivelDaCenaEscolha() {
  return NIVEL_DA_CENA_NA_TELA ? <EscolhaDoNivel /> : null
}

/** Calmo, Atento e Caçada; o mestre vê e muda. Vale só para quem tem jeito. */
function EscolhaDoNivel() {
  const ids = useId()
  const nivel = useAlarmeDaCenaAberta().nivel
  const mudar = (n: NivelDaCena) => useVidaStore.getState().mudarNivel(n)
  return (
    <div className="lb-alarme__nivel">
      <span className="lb-alarme__rotulo" id={`${ids}-nivel`}>
        {A.NIVEL_DA_CENA}
      </span>
      <div className="lb-seg" role="radiogroup" aria-labelledby={`${ids}-nivel`}>
        {NIVEIS_DA_CENA.map((n) => (
          <button key={n} type="button" role="radio" aria-checked={nivel === n} data-nivel={n} className="lb-seg__option" onClick={() => mudar(n)}>
            {A.NOME_DO_NIVEL[n]}
          </button>
        ))}
      </div>
    </div>
  )
}

function nomeDe(tokens: readonly Token[], id: string | null): string | null {
  return id === null ? null : (tokens.find((t) => t.id === id)?.name ?? A.ALGUEM)
}

/**
 * O ALARME NO CARTÃO DOS GUARDAS (R4.3): o nível da cena, o alarme que toca com "Calar o alarme", a corda que dá para
 * cortar (o guarda tocando e uma ficha de jogador a 1,6 casa do alarme) e "Acalmar também", que pergunta antes quando
 * há ficha presa (como o "Todos esquecem"). `semLinhas` = nenhum guarda com linha no cartão: com a cena ainda fora do
 * Calmo, uma frase diz por que ele continua ali. Sem nada a dizer, não desenha nada.
 */
export function AlarmeNoCartao({ semLinhas }: { semLinhas: boolean }) {
  const alarme = useAlarmeDaCenaAberta()
  const luta = useLutaDaCenaAberta()
  // O cartão re-desenha quando alguém começa ou para de tocar um alarme.
  useVidaStore((s) => [...s.fichas.values()].map((f) => (f.guarda?.fase === 'tocando' ? f.guarda.alarme : '')).join())
  const { fichas, fichasDosJogadores } = useVidaStore.getState()
  const map = useMapStore.getState().map
  const tokens = map.tokens
  const naCena = new Set(tokens.map((t) => t.id))
  const presas = [...presasDe(fichas).keys()].filter((id) => naCena.has(id)).map((id) => nomeDe(tokens, id) ?? id)
  const pergunta = A.perguntaDoAcalmar(presas)
  const acalmar = () => useVidaStore.getState().acalmarACena()
  const tocandoAgora = [...new Set([...fichas].flatMap(([id, f]) => (naCena.has(id) && f.guarda?.fase === 'tocando' && f.guarda.alarme !== undefined ? [f.guarda.alarme] : [])))]
  const jogadores = tokens.filter((t) => fichasDosJogadores.has(t.id))
  const cortaveis = tocandoAgora.filter((id) => {
    const a = alarmeDoMapa(map, id)
    return a !== null && !alarme.cortadas.includes(id) && podeCortarACorda(a.centro, jogadores, map.grid)
  })
  const agitada = alarme.tocando === null && alarme.nivel !== 'calmo' ? alarme.nivel : null
  if (!NIVEL_DA_CENA_NA_TELA && luta === undefined && alarme.tocando === null && cortaveis.length === 0 && agitada === null) return null
  return (
    <div className="lb-alarme">
      <NivelDaCenaEscolha />
      {luta !== undefined && <LutaNoCartao luta={luta} />}
      {alarme.tocando !== null && (
        <p className="lb-alarme__linha" data-tom="ruim" role="status">
          <span>{A.tocou(nomeDe(tokens, alarme.tocando.por))}</span>
          <button type="button" className="lb-btn lb-btn--primary lb-guardas__botao" onClick={() => useVidaStore.getState().mudarOAlarme((a) => calar(a))}>
            {A.CALAR_O_ALARME}
          </button>
        </p>
      )}
      {cortaveis.map((id) => (
        <p key={id} className="lb-alarme__linha">
          <button type="button" className="lb-btn lb-btn--ghost lb-guardas__botao" onClick={() => useVidaStore.getState().mudarOAlarme((a) => cortarCorda(a, id))}>
            {A.CORTAR_A_CORDA}
          </button>
        </p>
      ))}
      {agitada !== null && (
        <p className="lb-alarme__linha">
          {semLinhas && luta === undefined && <span>{A.NINGUEM_SEGUIDO[agitada]}</span>}
          {pergunta === null ? (
            <button type="button" className="lb-btn lb-btn--ghost lb-guardas__botao" onClick={acalmar}>
              {A.ACALMAR_TAMBEM}
            </button>
          ) : (
            <BotaoQuePergunta rotulo={A.ACALMAR_TAMBEM} pergunta={pergunta} onConfirmar={acalmar} className="lb-btn lb-btn--ghost lb-guardas__botao" />
          )}
        </p>
      )}
    </div>
  )
}
