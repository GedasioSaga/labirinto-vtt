import type { ReactNode } from 'react'
import {
  conversar,
  correrAtras,
  deixarPassar,
  esquecer,
  paraALuta,
  prender,
  presasDe,
  soltar,
  todosEsquecem,
  type FaseDoGuarda,
} from '../../lib/vida/guarda'
import type { FichaComVida } from '../../lib/vida/fichas'
import type { CenaDaVida } from '../../lib/vida/tipos'
import { pisoDe } from '../../lib/pisos'
import { useAdventureStore } from '../../stores/adventureStore'
import { useFollowStore } from '../../stores/followStore'
import { useLivroDaMesaStore } from '../../stores/livroDaMesaStore'
import { useMapStore } from '../../stores/mapStore'
import { cenaAbertaDaVida, cenasDaVida, useVidaStore } from '../../stores/vidaStore'
import type { Token } from '../../types/map'
import { BotaoQuePergunta } from './BotaoQuePergunta'
import { AlarmeNoCartao, useAlarmeDaCenaAberta, useLutaDaCenaAberta } from './AlarmeNoCartao'
import { cenaSemNada } from '../../regras/vida/alarme'
import * as A from './rotulosDoAlarme'
import * as R from './rotulosDoGuarda'
import './guarda.css'

/** O cartão mostra no máximo isto de linhas; o resto vira "mais N guardas". */
export const LINHAS_DO_CARTAO = 3

type TipoDaLinha = 'alcancou' | 'pergunta' | 'viu' | 'prendeu' | 'conversa' | 'luta' | 'tocando' | 'aoAlarme' | 'corre' | 'procura'

export interface LinhaDoCartao {
  readonly tipo: TipoDaLinha
  readonly guarda: string
  readonly ficha: string
}

/** A ordem do cartão: primeiro o que espera o mestre. */
const ORDEM: readonly TipoDaLinha[] = ['alcancou', 'pergunta', 'viu', 'conversa', 'prendeu', 'luta', 'tocando', 'aoAlarme', 'corre', 'procura']
const FASE_NA_LINHA: Partial<Record<FaseDoGuarda, TipoDaLinha>> = {
  alcancou: 'alcancou',
  pergunta: 'pergunta',
  prendeu: 'prendeu',
  conversa: 'conversa',
  luta: 'luta',
  aoAlarme: 'aoAlarme',
  tocando: 'tocando',
  corre: 'corre',
  procura: 'procura',
}

/** As linhas do cartão para os guardas da cena aberta (`naCena`), na ordem do que espera o mestre. Puro. */
export function linhasDoCartao(fichas: ReadonlyMap<string, FichaComVida>, vistos: ReturnType<typeof useVidaStore.getState>['vistos'], naCena: ReadonlySet<string>): LinhaDoCartao[] {
  const linhas: LinhaDoCartao[] = []
  const ocupados = new Set<string>()
  for (const [guarda, f] of fichas) {
    const tipo = f.guarda === undefined ? undefined : FASE_NA_LINHA[f.guarda.fase]
    if (tipo === undefined || f.guarda?.alvo === undefined || !naCena.has(guarda)) continue
    linhas.push({ tipo, guarda, ficha: f.guarda.alvo })
    ocupados.add(guarda)
  }
  for (const v of vistos) if (naCena.has(v.guarda) && !ocupados.has(v.guarda)) linhas.push({ tipo: 'viu', guarda: v.guarda, ficha: v.ficha })
  return linhas.sort((a, b) => ORDEM.indexOf(a.tipo) - ORDEM.indexOf(b.tipo))
}

/** Uma linha de um guarda de cena de fundo, com a cena em que ele está. */
export interface LinhaDeOutraCena extends LinhaDoCartao {
  readonly cena: CenaDaVida
}

/** As linhas dos guardas das cenas de fundo (`cenas`, sem a aberta), na mesma ordem das de cá. Puro. */
export function linhasDeOutrasCenas(fichas: ReadonlyMap<string, FichaComVida>, vistos: ReturnType<typeof useVidaStore.getState>['vistos'], cenas: readonly CenaDaVida[]): LinhaDeOutraCena[] {
  if (fichas.size === 0 && vistos.length === 0) return []
  return cenas
    .flatMap((cena) => linhasDoCartao(fichas, vistos, new Set(cena.map.tokens.map((t) => t.id))).map((linha) => ({ ...linha, cena })))
    .sort((a, b) => ORDEM.indexOf(a.tipo) - ORDEM.indexOf(b.tipo))
}

/** A chave que muda só quando o cartão muda (o tique não re-desenha o cartão à toa). */
function chaveDoCartao(fichas: ReadonlyMap<string, FichaComVida>, vistos: ReturnType<typeof useVidaStore.getState>['vistos']): string {
  const partes: string[] = []
  for (const [id, f] of fichas) if (f.guarda !== undefined && f.guarda.fase !== 'volta' && f.guarda.fase !== 'estranhou') partes.push(`${id}:${f.guarda.fase}:${f.guarda.alvo ?? ''}`)
  for (const v of vistos) partes.push(`v:${v.guarda}:${v.ficha}`)
  return partes.join('|')
}

/** Uma ação pura do mestre nos guardas, na hora (`folga`: a suspeita sobre essas fichas zera). */
function mandar(acao: (fichas: ReadonlyMap<string, FichaComVida>, agora: number) => Map<string, FichaComVida>, folga?: readonly string[]): void {
  useVidaStore.getState().mudarOsGuardas(acao, folga)
}

/**
 * O nome da ficha `id`: nas fichas desta cena (`tokens`) e, se ela já não está aqui (fugiu por um pino enquanto a procuram), nas das
 * outras. Apagada ou sem nome, "alguém": o id não diz nada ao mestre.
 */
function nomeDe(tokens: readonly Token[], id: string): string {
  for (const fichas of [tokens, ...cenasDaVida().map((c) => c.map.tokens)]) {
    const nome = fichas.find((t) => t.id === id)?.name.trim() ?? ''
    if (nome !== '') return nome
  }
  return R.ALGUEM
}

function Botao({ children, onClick, primario = false }: { children: ReactNode; onClick: () => void; primario?: boolean }) {
  return (
    <button type="button" className={primario ? 'lb-btn lb-btn--primary lb-guardas__botao' : 'lb-btn lb-btn--ghost lb-guardas__botao'} onClick={onClick}>
      {children}
    </button>
  )
}

/** Os botões de uma linha: o que o mestre decide naquele momento. */
function BotoesDaLinha({ linha, tokens }: { linha: LinhaDoCartao; tokens: readonly Token[] }) {
  const { guarda, ficha } = linha
  const nomeDaFicha = nomeDe(tokens, ficha)
  const soltarA = <Botao onClick={() => mandar((fs, agora) => soltar(fs, ficha, agora), [ficha])}>{R.soltar(nomeDaFicha)}</Botao>
  const escapar = <Botao onClick={() => mandar((fs, agora) => deixarPassar(fs, guarda, agora), [ficha])}>{R.DEIXAR_ESCAPAR}</Botao>
  const prenderA = (
    <Botao primario onClick={() => mandar((fs, agora) => prender(fs, guarda, agora))}>
      {R.prender(nomeDaFicha)}
    </Botao>
  )
  const batalha = (
    <Botao
      onClick={() => {
        // Quem liga a luta é a batalha que já existe: o guarda fica com ela e a página Batalha abre para o mestre.
        mandar((fs, agora) => paraALuta(fs, guarda, agora))
        // R4.4: a luta na cena: a gente foge, os NPCs param e os guardas que ouviram esperam o mestre.
        useVidaStore.getState().comecarALuta(ficha, [guarda])
        useLivroDaMesaStore.getState().abrirPagina('batalha', true)
      }}
    >
      {R.ABRIR_BATALHA}
    </Botao>
  )
  switch (linha.tipo) {
    case 'alcancou':
      return (
        <>
          {prenderA}
          {escapar}
          {batalha}
          <Botao onClick={() => mandar((fs, agora) => conversar(fs, guarda, agora))}>{R.CONVERSAR}</Botao>
        </>
      )
    case 'conversa':
      return (
        <>
          {prenderA}
          {batalha}
          {escapar}
        </>
      )
    case 'pergunta':
      return (
        <>
          <Botao primario onClick={() => mandar((fs, agora) => correrAtras(fs, guarda, agora))}>
            {R.CORRER_ATRAS}
          </Botao>
          <Botao onClick={() => mandar((fs, agora) => deixarPassar(fs, guarda, agora), [ficha])}>{R.DEIXAR_PASSAR}</Botao>
        </>
      )
    case 'viu': {
      const ela = tokens.find((t) => t.id === ficha)
      return ela === undefined ? null : <Botao onClick={() => mandar((fs, agora) => correrAtras(fs, guarda, agora, ficha, { x: ela.x, y: ela.y }))}>{R.MANDAR_ATRAS}</Botao>
    }
    case 'prendeu':
    case 'luta':
      return soltarA
    case 'corre':
    case 'procura':
    case 'aoAlarme':
    case 'tocando':
      return <Botao onClick={() => mandar((fs, agora) => esquecer(fs, guarda, agora))}>{R.esquece(nomeDe(tokens, guarda))}</Botao>
  }
}

const TEXTO_DA_LINHA: Readonly<Record<TipoDaLinha, (guarda: string, ficha: string) => string>> = {
  alcancou: R.alcancou,
  pergunta: R.flagrouPergunta,
  viu: R.viu,
  prendeu: R.prendeu,
  conversa: R.conversa,
  luta: R.emLuta,
  aoAlarme: A.correAoAlarme,
  tocando: (guarda) => A.tocaOAlarme(guarda),
  corre: R.correAtras,
  procura: R.procura,
}

/** "Ir até": abre a cena do guarda onde ele está agora, e não onde estava quando a linha apareceu. */
function irAteOGuarda(sceneId: string, guarda: string): void {
  const token = cenasDaVida().find((c) => c.sceneId === sceneId)?.map.tokens.find((t) => t.id === guarda)
  if (token === undefined) return
  // Escolher para onde olhar desliga o Seguir, como o "Ir até lá" das fichas.
  useFollowStore.getState().stop()
  useAdventureStore.getState().goToPointNoPiso(sceneId, { x: token.x, y: token.y }, pisoDe(token))
}

/** O grupo "Em outras cenas": só avisa e leva até lá. O que se decide sobre um guarda se decide na cena dele. */
function EmOutrasCenas({ linhas }: { linhas: readonly LinhaDeOutraCena[] }) {
  const cenas = useAdventureStore((s) => s.adventure?.scenes)
  if (linhas.length === 0) return null
  const fora = linhas.length - LINHAS_DO_CARTAO
  return (
    <div className="lb-guardas__outras" role="group" aria-label={R.EM_OUTRAS_CENAS}>
      <h3 className="lb-guardas__titulo">{R.EM_OUTRAS_CENAS}</h3>
      <ul className="lb-guardas__linhas">
        {linhas.slice(0, LINHAS_DO_CARTAO).map(({ tipo, guarda, ficha, cena }) => {
          const nomeDaCena = cenas?.find((s) => s.id === cena.sceneId)?.name ?? cena.map.name
          const quem = nomeDe(cena.map.tokens, guarda)
          return (
            <li key={`${cena.sceneId}:${guarda}`} className="lb-guardas__linha lb-guardas__linha--fora" data-tipo={tipo}>
              <span className="lb-guardas__texto">{R.emOutraCena(TEXTO_DA_LINHA[tipo](quem, nomeDe(cena.map.tokens, ficha)), nomeDaCena)}</span>
              <button type="button" className="lb-btn lb-btn--ghost lb-guardas__botao" aria-label={R.irAteOGuarda(quem, nomeDaCena)} onClick={() => irAteOGuarda(cena.sceneId, guarda)}>
                {R.IR_ATE}
              </button>
            </li>
          )
        })}
      </ul>
      {fora > 0 && <p className="lb-guardas__mais">{R.maisGuardas(fora)}</p>}
    </div>
  )
}

/** R4.2: o "Soltar Cris" do clique direito em cima da ficha presa; solta, ou ficha de ninguém, `undefined`. */
export function soltarDoMenu(tokenId: string, nome: string): { rotulo: string; onSoltar: () => void } | undefined {
  if (!presasDe(useVidaStore.getState().fichas).has(tokenId)) return undefined
  return { rotulo: R.soltar(nome), onSoltar: () => mandar((fs, agora) => soltar(fs, tokenId, agora), [tokenId]) }
}

/**
 * O CARTÃO DOS GUARDAS (R4.2 da rotina de NPC): um cartão só para todos os guardas da cena aberta, no canto de cima à
 * esquerda (longe do Livro), com até 3 linhas. O alcance espera o mestre: "Prender", "Deixar escapar", "Abrir batalha"
 * e "Conversar". Embaixo, "Todos esquecem" pergunta antes quando há alguém preso ou uma caçada (o 1º clique troca o
 * rótulo, o 2º faz), e só vale para a cena aberta. Os guardas das cenas de fundo ficam no pé, em "Em outras cenas", com
 * o "Ir até". Nada daqui vai ao jogador: a ficha presa só fica congelada, depois da decisão.
 */
export function CartaoDosGuardas() {
  // Só a chave re-desenha o cartão; o resto é lido na hora.
  useVidaStore((s) => chaveDoCartao(s.fichas, s.vistos))
  // A cena trocada (outras fichas) também muda o cartão.
  useMapStore((s) => s.map.tokens.map((t) => t.id).join())
  const alarme = useAlarmeDaCenaAberta()
  const luta = useLutaDaCenaAberta()
  const { fichas, vistos } = useVidaStore.getState()
  const tokens = useMapStore.getState().map.tokens
  const naCena = new Set(tokens.map((t) => t.id))
  const linhas = linhasDoCartao(fichas, vistos, naCena)
  const aberta = cenaAbertaDaVida()
  const deFora = linhasDeOutrasCenas(fichas, vistos, cenasDaVida().filter((c) => c.sceneId !== aberta))
  // R4.3: com a cena fora do Calmo ou um alarme tocando, o cartão fica, mesmo sem guarda ativo.
  if (linhas.length === 0 && deFora.length === 0 && cenaSemNada({ ...alarme, cortadas: [] }) && luta === undefined) return null
  const presas = [...presasDe(fichas).keys()].filter((id) => naCena.has(id))
  const cacando = linhas.some((l) => l.tipo !== 'viu')
  const pergunta = R.perguntaDoTodosEsquecem(presas.map((id) => nomeDe(tokens, id)), cacando)
  const alvos = [...new Set(linhas.map((l) => l.ficha))]
  const acalmar = () => mandar((fs, agora) => todosEsquecem(fs, agora, naCena), alvos)
  const fora = linhas.length - LINHAS_DO_CARTAO
  return (
    <section className="lb-guardas" aria-label={R.TITULO_DO_CARTAO}>
      <h2 className="lb-guardas__titulo">{R.TITULO_DO_CARTAO}</h2>
      {linhas.length > 0 && (
        <ul className="lb-guardas__linhas">
          {linhas.slice(0, LINHAS_DO_CARTAO).map((linha) => (
            <li key={`${linha.guarda}:${linha.tipo}`} className="lb-guardas__linha" data-tipo={linha.tipo}>
              <span className="lb-guardas__texto">{TEXTO_DA_LINHA[linha.tipo](nomeDe(tokens, linha.guarda), nomeDe(tokens, linha.ficha))}</span>
              <span className="lb-guardas__botoes">
                <BotoesDaLinha linha={linha} tokens={tokens} />
              </span>
            </li>
          ))}
        </ul>
      )}
      {fora > 0 && <p className="lb-guardas__mais">{R.maisGuardas(fora)}</p>}
      <AlarmeNoCartao semLinhas={linhas.length === 0} />
      {linhas.length === 0 ? null : pergunta === null ? (
        <button type="button" className="lb-btn lb-btn--ghost lb-guardas__acalmar" onClick={acalmar}>
          {R.TODOS_ESQUECEM}
        </button>
      ) : (
        <BotaoQuePergunta rotulo={R.TODOS_ESQUECEM} pergunta={pergunta} onConfirmar={acalmar} className="lb-btn lb-btn--ghost lb-guardas__acalmar" />
      )}
      <EmOutrasCenas linhas={deFora} />
    </section>
  )
}
