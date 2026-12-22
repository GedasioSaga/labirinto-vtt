/**
 * A BARRA DE ATALHOS DO MESTRE (22/12/2026, item 45), em cima da barra de ferramentas: 5 páginas de 10 casas, e em cada
 * casa um som, uma cena, uma ficha, uma alavanca ou uma rolagem. Só o mestre a tem: ela mora no `adventure.json`, que não
 * vai pela rede; o que a mesa ouve ou vê sai pelos caminhos de sempre.
 */
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react'
import { acionarDaBarra } from '../../lib/barraDoMestre/acionar'
import { escreverCasaArrastada, lerArrastoDaBarra, temArrastoDaBarra, type ItemDaBarra } from '../../lib/barraDoMestre/arrasto'
import { CASAS_DA_PAGINA, PAGINAS_DA_BARRA, type CasaDaBarra } from '../../lib/barraDoMestre/tipos'
import type { DiceRequest } from '../../lib/dice'
import { isEditableTarget } from '../../lib/keymap'
import { useAdventureStore } from '../../stores/adventureStore'
import { useBarraDoMestreStore } from '../../stores/barraDoMestreStore'
import { useToastStore } from '../../stores/toastStore'
import { Balao } from '../grimorio/Balao'
import { classes } from '../grimorio/comum'
import { Pop } from '../grimorio/Pop'
import { IconeDoLivro } from '../livro/icones'
import { CasaCheia, CasaVazia } from './Casa'
import { IconeSeta, IconeSolta, IconeTravada } from './icones'
import { alvoNoElemento, chegouPerto } from './lugarNaTela'
import { MenuDaCasa } from './MenuDaCasa'
import { meiosDoApp } from './meiosDoApp'
import { mundoDeAgora, useAlvosDasCasas } from './mundoDaBarra'
import { NomeDaRolagem } from './NomeDaRolagem'
import { PorAqui } from './PorAqui'
import { cenaDaBarra, porNaCasa, soltarNaCasa, tirarDaCasa } from './porNaCasa'
import './barraDoMestre.css'

export interface BarraDoMestreProps {
  irACena: (sceneId: string) => void
  /** `null` = sala fechada: sem mesa, ninguém vê a rolagem. */
  rolar: ((pedido: DiceRequest, escondida: boolean) => void) | null
}

/** Arrastando em cima da seta: o tempo de pausa que vira a página, e o ritmo se a mão ficar. */
const PAUSA_QUE_VIRA_A_PAGINA_MS = 550
const FRASE_DO_FEITO_MS = 5000
const SEM_CASAS: readonly CasaDaBarra[] = []
const TODAS_AS_CASAS = Array.from({ length: CASAS_DA_PAGINA }, (_, casa) => casa)

type Aberto = 'por' | 'menu' | 'nome'

const paginaVizinha = (pagina: number, passo: number): number => (pagina + passo + PAGINAS_DA_BARRA) % PAGINAS_DA_BARRA

export function BarraDoMestre({ irACena, rolar }: BarraDoMestreProps) {
  const ligada = useBarraDoMestreStore((s) => s.ligada)
  const perto = useBarraDoMestreStore((s) => s.gesto?.perto === true)
  useArrastoDoNavegador()
  return (
    <>
      {/* Mede o vão entre os livros mesmo com a barra desligada (`chegouPerto`). */}
      <div className="bm-ancora" />
      {(ligada || perto) && <Barra irACena={irACena} rolar={rolar} />}
    </>
  )
}

/** O arrasto nativo é da janela: a barra se acende assim que algo que cabe nela sai da lista, e não só ao passar por cima. */
function useArrastoDoNavegador(): void {
  useEffect(() => {
    const { setGesto } = useBarraDoMestreStore.getState()
    let perto = false
    const acabar = () => {
      perto = false
      setGesto(null)
    }
    const passar = (evento: globalThis.DragEvent) => {
      const dados = evento.dataTransfer
      if (dados === null || !temArrastoDaBarra(dados)) return
      perto = perto || chegouPerto(evento.clientX, evento.clientY)
      const sobre = alvoNoElemento(evento.target instanceof Element ? evento.target : null)
      setGesto({ perto, sobre })
      if (sobre === null) return
      evento.preventDefault()
      // Quem sai de "Objetos do mapa" e da própria barra só aceita mover; som, alavanca e rolagem, copiar.
      dados.dropEffect = useBarraDoMestreStore.getState().travada ? 'none' : dados.effectAllowed === 'copy' ? 'copy' : 'move'
    }
    const soltar = (evento: globalThis.DragEvent) => {
      const dados = evento.dataTransfer
      const alvo = alvoNoElemento(evento.target instanceof Element ? evento.target : null)
      if (dados !== null && alvo !== null && temArrastoDaBarra(dados)) {
        evento.preventDefault()
        const lido = lerArrastoDaBarra(dados, cenaDaBarra())
        if (lido !== null) soltarNaCasa(lido, alvo)
      }
      acabar()
    }
    window.addEventListener('dragover', passar)
    window.addEventListener('drop', soltar)
    window.addEventListener('dragend', acabar)
    return () => {
      window.removeEventListener('dragover', passar)
      window.removeEventListener('drop', soltar)
      window.removeEventListener('dragend', acabar)
      acabar()
    }
  }, [])
}

function Barra({ irACena, rolar }: BarraDoMestreProps) {
  const pagina = useBarraDoMestreStore((s) => s.pagina)
  const ligada = useBarraDoMestreStore((s) => s.ligada)
  const travada = useBarraDoMestreStore((s) => s.travada)
  const arrastando = useBarraDoMestreStore((s) => s.gesto !== null)
  const sobre = useBarraDoMestreStore((s) => s.gesto?.sobre ?? null)
  const tocando = useBarraDoMestreStore((s) => s.tocando)
  const mudar = useBarraDoMestreStore((s) => s.mudar)
  const todas = useAdventureStore((s) => s.adventure?.barra) ?? SEM_CASAS
  const cenaAberta = useAdventureStore((s) => s.activeSceneId)
  const daPagina = useMemo(() => todas.filter((c) => c.pagina === pagina), [todas, pagina])
  const alvos = useAlvosDasCasas(daPagina)

  const raiz = useRef<HTMLDivElement>(null)
  const gatilho = useRef<HTMLElement | null>(null)
  const [foco, setFoco] = useState(0)
  /** `vez` refaz o miolo a cada abertura: a busca do "Pôr aqui" começa vazia. */
  const [pop, setPop] = useState<{ tipo: Aberto; casa: number; aberto: boolean; vez: number }>({ tipo: 'por', casa: 0, aberto: false, vez: 0 })
  const abrir = (tipo: Aberto, casa: number, de: HTMLElement) => {
    gatilho.current = de
    setPop((antes) => ({ tipo, casa, aberto: true, vez: antes.vez + 1 }))
  }
  const fechar = () => setPop((antes) => ({ ...antes, aberto: false }))
  /** O pop fecha e o foco volta à casa: a mão segue de onde estava. */
  const fecharDevolvendo = () => {
    fechar()
    gatilho.current?.focus({ preventScroll: true })
  }
  const doPop = daPagina.find((c) => c.casa === pop.casa)
  const alvoDoPop = doPop === undefined ? undefined : alvos[daPagina.indexOf(doPop)]

  const usar = (casa: CasaDaBarra) => {
    const feito = acionarDaBarra(casa, mundoDeAgora(), meiosDoApp({ irACena, rolar }))
    const { push } = useToastStore.getState()
    if (!feito.ok) push('error', feito.aviso, undefined, { chave: 'barra:usou' })
    else if (feito.frase !== undefined) {
      push('info', feito.frase, FRASE_DO_FEITO_MS, { chave: 'barra:usou', ...(feito.desfazer === undefined ? {} : { actions: [{ label: 'Desfazer', run: feito.desfazer }] }) })
    }
  }

  useShiftENumero((casa) => {
    // Na batalha o pé do mapa sai da tela, e a barra com ele: tecla de barra que não se vê não faz nada.
    if ((raiz.current?.getClientRects().length ?? 0) === 0) return false
    const cheia = daPagina.find((c) => c.casa === casa)
    if (cheia === undefined) return false
    usar(cheia)
    return true
  })

  const passoDaPausa = sobre?.tipo === 'pagina' ? sobre.passo : null
  useEffect(() => {
    if (passoDaPausa === null) return
    const relogio = window.setInterval(() => {
      const agora = useBarraDoMestreStore.getState()
      agora.mudar({ pagina: paginaVizinha(agora.pagina, passoDaPausa) })
    }, PAUSA_QUE_VIRA_A_PAGINA_MS)
    return () => window.clearInterval(relogio)
  }, [passoDaPausa])

  const andarNasCasas = (evento: KeyboardEvent<HTMLElement>) => {
    const destinos: Partial<Record<string, number>> = { ArrowRight: (foco + 1) % CASAS_DA_PAGINA, ArrowLeft: (foco + CASAS_DA_PAGINA - 1) % CASAS_DA_PAGINA, Home: 0, End: CASAS_DA_PAGINA - 1 }
    const destino = destinos[evento.key]
    if (destino === undefined) return
    // Sem isto a seta também empurraria a peça selecionada no mapa.
    evento.preventDefault()
    evento.stopPropagation()
    setFoco(destino)
    raiz.current?.querySelector<HTMLElement>(`[data-casa-da-barra="${destino}"] button`)?.focus()
  }

  const menuOuTirar = (casa: number) => ({
    onContextMenu: (evento: MouseEvent<HTMLButtonElement>) => {
      evento.preventDefault()
      abrir('menu', casa, evento.currentTarget)
    },
    onKeyDown: (evento: KeyboardEvent<HTMLButtonElement>) => {
      if (evento.key !== 'Delete' && evento.key !== 'Backspace') return
      // O Delete do mapa apagaria a peça selecionada.
      evento.preventDefault()
      evento.stopPropagation()
      if (!travada) tirarDaCasa({ pagina, casa })
    },
  })

  const setaDaPagina = (passo: -1 | 1) => (
    <Balao texto={passo === -1 ? 'Página anterior' : 'Próxima página'}>
      {(balao) => (
        <button
          type="button"
          {...balao}
          className={classes('bm-mini', passo === -1 && 'bm-mini--cima')}
          data-passo={passo}
          data-sobre={passoDaPausa === passo ? '' : undefined}
          aria-label={passo === -1 ? 'Página anterior da barra' : 'Próxima página da barra'}
          onClick={() => mudar({ pagina: paginaVizinha(pagina, passo) })}
        >
          <IconeSeta />
        </button>
      )}
    </Balao>
  )

  const colocar = (item: ItemDaBarra) => {
    porNaCasa(item, { tipo: 'casa', casa: pop.casa })
    fecharDevolvendo()
  }

  return (
    <div ref={raiz} className="bm-barra" role="group" aria-label="Barra de atalhos" data-arrastando={arrastando ? '' : undefined} data-travada={travada ? '' : undefined}>
      <div className="bm-lado">
        {setaDaPagina(-1)}
        <span className="bm-pagina" role="status" aria-label={`Página ${pagina + 1} de ${PAGINAS_DA_BARRA}`}>
          {pagina + 1}
        </span>
        {setaDaPagina(1)}
      </div>
      <ol className="bm-casas" aria-label={`Página ${pagina + 1}`} onKeyDown={andarNasCasas}>
        {TODAS_AS_CASAS.map((casa) => {
          const cheia = daPagina.find((c) => c.casa === casa)
          const alvo = cheia === undefined ? undefined : alvos[daPagina.indexOf(cheia)]
          const comum = { casa, travada, tabIndex: foco === casa ? 0 : -1, aoFocar: () => setFoco(casa) }
          return (
            <li key={casa} className="bm-casa" data-casa-da-barra={casa} data-sobre={sobre?.tipo === 'casa' && sobre.casa === casa ? '' : undefined}>
              {cheia === undefined || alvo === undefined ? (
                <CasaVazia {...comum} onPor={(de) => abrir('por', casa, de)} />
              ) : (
                <CasaCheia
                  {...comum}
                  {...menuOuTirar(casa)}
                  atalho={cheia}
                  alvo={alvo}
                  tocando={cheia.acao.tipo === 'som' && tocando.has(cheia.acao.somId)}
                  aberta={cheia.acao.tipo === 'cena' && cheia.acao.cenaId === cenaAberta}
                  onUsar={() => usar(cheia)}
                  onDragStart={(evento) => escreverCasaArrastada(evento.dataTransfer, { pagina, casa })}
                />
              )}
            </li>
          )
        })}
      </ol>
      <div className="bm-lado">
        <Balao texto={travada ? 'Destravar a barra' : 'Travar a barra'} grupo={travada ? undefined : 'nada entra, sai nem muda de casa'}>
          {(balao) => (
            <button type="button" {...balao} className="bm-mini" aria-label="Travar a barra" aria-pressed={travada} onClick={() => mudar({ travada: !travada })}>
              {travada ? <IconeTravada /> : <IconeSolta />}
            </button>
          )}
        </Balao>
        {/* Desligada e à vista só por causa do arrasto: não há o que desligar. */}
        <Balao texto="Desligar a barra" grupo="volta pela página Mesa">
          {(balao) => (
            <button type="button" {...balao} className="bm-mini" aria-label="Desligar a barra de atalhos" disabled={!ligada} onClick={desligarABarra}>
              <IconeDoLivro nome="x" />
            </button>
          )}
        </Balao>
      </div>
      <Pop aberto={pop.aberto && pop.tipo === 'por'} gatilho={gatilho} onFechar={fechar} lado="cima" tipo="dialogo" rotulo="Pôr na barra de atalhos">
        <PorAqui key={pop.vez} onEscolher={colocar} />
      </Pop>
      <Pop aberto={pop.aberto && pop.tipo === 'nome'} gatilho={gatilho} onFechar={fechar} lado="cima" tipo="dialogo" rotulo="Nome da rolagem" titulo="Nome da rolagem">
        {doPop !== undefined && <NomeDaRolagem key={pop.vez} casa={doPop} onPronto={fecharDevolvendo} />}
      </Pop>
      <Pop aberto={pop.aberto && pop.tipo === 'menu'} gatilho={gatilho} onFechar={fechar} lado="cima" rotulo={`Atalho ${alvoDoPop?.nome ?? ''}`.trim()}>
        {doPop !== undefined && (
          <MenuDaCasa
            casa={doPop}
            travada={travada}
            onTrocar={() => gatilho.current !== null && abrir('por', doPop.casa, gatilho.current)}
            onNomear={() => gatilho.current !== null && abrir('nome', doPop.casa, gatilho.current)}
          />
        )}
      </Pop>
    </div>
  )
}

function desligarABarra(): void {
  const { mudar } = useBarraDoMestreStore.getState()
  mudar({ ligada: false })
  useToastStore.getState().push('info', 'Barra de atalhos desligada. Ela volta pela página Mesa, com tudo no lugar.', FRASE_DO_FEITO_MS, {
    chave: 'barra:mudou',
    actions: [{ label: 'Desfazer', run: () => mudar({ ligada: true }) }],
  })
}

/** Shift+1 a Shift+0 usam as casas. Sem o Shift, 1 a 9 seguem dos Sons (`useAtalhosDeSom`). */
function useShiftENumero(usarCasa: (casa: number) => boolean): void {
  const atual = useRef(usarCasa)
  atual.current = usarCasa
  useEffect(() => {
    const teclar = (evento: globalThis.KeyboardEvent) => {
      if (evento.defaultPrevented || evento.repeat || !evento.shiftKey || evento.ctrlKey || evento.metaKey || evento.altKey) return
      // Pelo `code`: com o Shift, o `key` é "!" ou "@", conforme o teclado.
      const numero = /^Digit(\d)$/.exec(evento.code)?.[1]
      const alvo = evento.target instanceof HTMLElement ? evento.target : null
      if (numero === undefined || document.querySelector('[aria-modal="true"]') !== null) return
      if (alvo !== null && isEditableTarget(alvo.tagName, alvo instanceof HTMLInputElement ? alvo.type : undefined, alvo.isContentEditable)) return
      if (atual.current((Number(numero) + CASAS_DA_PAGINA - 1) % CASAS_DA_PAGINA)) evento.preventDefault()
    }
    window.addEventListener('keydown', teclar)
    return () => window.removeEventListener('keydown', teclar)
  }, [])
}
