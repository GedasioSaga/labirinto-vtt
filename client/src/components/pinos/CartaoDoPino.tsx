/**
 * O CARTÃO DO MESTRE: um papel que abre do pino, já com o cursor no nome. Diz em frases o que o pino faz e quem vê; o resto mora em Mais escolhas.
 * O lugar segue a câmera por fora do React: arrastar e aproximar o mapa não redesenha o papel.
 */
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { PIN_NOME_MAX_LENGTH } from '../../lib/pins'
import type { Bounds } from '../../pixi/world'
import { FORMAS, fatorDoDesenho } from '../../regras/pinos/formas'
import { fraseDoPino, oQueFalta } from '../../regras/pinos/frases'
import { INTENCOES } from '../../regras/pinos/intencoes'
import { fraseDeQuem, fraseDoEstado } from '../../regras/pinos/leitura'
import { podeTerLugar } from '../../regras/pinos/lugarNoPino'
import { comEstilo, comRegra, modoDeQuemVe, mudarPinos } from '../../regras/pinos/mudar'
import { apagarPino, copiarEstiloDoPino, duplicarPino, terminarPino } from '../../stores/gestosDosPinos'
import { useLivroDoMestreStore } from '../../stores/livroDoMestreStore'
import { useMaoDosPinos, type AbaDoPino } from '../../stores/maoDosPinosStore'
import { useMapStore } from '../../stores/mapStore'
import type { MapData, Pin } from '../../types/map'
import { AnimacaoNoCartao } from './AnimacaoNoCartao'
import { useNomesDaFrase } from './nomesDaFrase'
import { BotaoDeTraco, Glifo, MiniDoPino, Traco, caraDe } from './pecas'
import { usePessoasDaMesa } from './pessoas'
import { useTeclasDosPinos } from './useTeclasDosPinos'

const LARGURA_DO_CARTAO = 316
/** A folga entre a cabeça do pino e o papel, e entre o papel e a borda. */
const FOLGA = 20
const BORDA = 10
/** O pé da tela, onde moram a bandeja e a barra de ferramentas. */
const PE = 130
/** "Esconder até acharem" começa assim: quem passa a duas casas acha. */
const CASAS_PARA_ACHAR = 2

/** O aperto no mapa tira o foco de quem acabou de ganhar (o `mousedown` vem depois do `pointerdown`): o cursor vai no nome depois dele. */
const focarDepoisDoToque = (campo: HTMLElement | null): void => {
  setTimeout(() => campo?.focus({ preventScroll: true }), 0)
}

export interface CartaoDoPinoProps {
  /** A caixa do canvas: o lugar do pino na tela é medido nela. */
  canvasRef: RefObject<HTMLElement | null>
  /** Os livros abertos por cima do mapa. */
  obstaculos: () => Bounds[]
  aoEscolherImagem: (pinId: string) => void
}

/** O pino novo aberto, sozinho; `null` = nenhum, ou um pino de antes. */
export function usePinoNovoAberto(): Pin | null {
  return useMapStore((s) => (s.selectedPinId === null ? null : (s.map.pins.find(({ id, estilo }) => id === s.selectedPinId && estilo !== undefined) ?? null)))
}

export function CartaoDoPino(props: CartaoDoPinoProps) {
  useTeclasDosPinos()
  const pin = usePinoNovoAberto()
  return pin === null ? null : <Papel key={pin.id} pin={pin} {...props} />
}

function Papel({ pin, canvasRef, obstaculos, aoEscolherImagem }: CartaoDoPinoProps & { pin: Pin }) {
  const { id, estilo, regra, image } = pin
  const map = useMapStore((s) => s.map)
  const nomes = useNomesDaFrase()
  const { nomeDe } = usePessoasDaMesa()
  const [no, campoDoNome] = [useRef<HTMLElement>(null), useRef<HTMLInputElement>(null)]
  const cravado = useMaoDosPinos((s) => (s.cravado?.id === id && s.cravado.comCartao ? s.cravado.vez : null))
  const ligando = useMaoDosPinos((s) => s.ligando !== null)
  const [escolhendoAnimacao, setEscolhendoAnimacao] = useState(false)
  const maisAberto = useLivroDoMestreStore((s) => s.pagina === 'ficha' && !s.recolhido)
  const mudar = (muda: (p: Pin) => Pin, chave?: string): void => useMapStore.getState().mudarPinosNoMapa((m: MapData) => mudarPinos(m, [id], muda), chave)

  const lugar = useRef<() => void>(() => {})
  useLayoutEffect(() => {
    lugar.current = () => {
      const [papel, tela] = [no.current, canvasRef.current]
      const { camera, map: agora } = useMapStore.getState()
      const este = agora.pins.find((p) => p.id === id)
      if (papel === null || tela === null || este?.estilo === undefined) return
      const { meio, raio } = FORMAS[este.estilo.forma]
      const e = fatorDoDesenho(camera.scale * agora.grid, este.escala)
      const cabeca = { x: camera.x + este.x * camera.scale + meio[0] * e, y: camera.y + este.y * camera.scale + meio[1] * e, r: raio * e }
      const [W, H] = [tela.clientWidth, tela.clientHeight]
      // O livro que encosta na esquerda empurra o começo; o da direita, o fim.
      let [de, ate] = [BORDA, W - BORDA]
      for (const { minX, maxX, minY, maxY } of obstaculos()) {
        if (maxY - minY < H / 3) continue
        if (minX < W / 4) de = Math.max(de, maxX + BORDA)
        else ate = Math.min(ate, minX - BORDA)
      }
      const cabe = cabeca.x + cabeca.r + FOLGA + LARGURA_DO_CARTAO <= ate
      const alto = papel.offsetHeight
      const x = Math.max(de, Math.min(ate - LARGURA_DO_CARTAO, cabe ? cabeca.x + cabeca.r + FOLGA : cabeca.x - cabeca.r - FOLGA - LARGURA_DO_CARTAO))
      const y = Math.max(BORDA, Math.min(H - alto - PE, cabeca.y - 54))
      papel.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`
      papel.dataset.lado = cabe ? 'direita' : 'esquerda'
      papel.style.setProperty('--bico', `${Math.max(20, Math.min(alto - 20, cabeca.y - y))}px`)
      papel.style.setProperty('--origem', `${cabe ? -20 : LARGURA_DO_CARTAO + 20}px ${Math.round(cabeca.y - y)}px`)
    }
    lugar.current()
  })
  useEffect(() => {
    const parar = useMapStore.subscribe((agora, antes) => {
      if (agora.camera !== antes.camera) lugar.current()
    })
    const tamanho = new ResizeObserver(() => lugar.current())
    if (canvasRef.current !== null) tamanho.observe(canvasRef.current)
    return () => {
      parar()
      tamanho.disconnect()
    }
  }, [canvasRef])
  useEffect(() => {
    if (cravado === null) return
    focarDepoisDoToque(campoDoNome.current)
    campoDoNome.current?.select()
  }, [cravado])

  if (estilo === undefined) return null
  const cara = caraDe(pin)
  const frases = (regra?.frases ?? []).filter(({ ligada }) => ligada)
  const soMinha = modoDeQuemVe(pin) === 'mestre'
  const abrirMais = (aba: AbaDoPino): void => {
    useMaoDosPinos.getState().abrirAba(aba)
    useLivroDoMestreStore.getState().abrirPagina('ficha', true)
  }
  return (
    <section ref={no} className="pn-cartao" role="dialog" aria-label="O pino" data-ligando={ligando || undefined}>
      <div className="pn-cartao__papel" data-abre="">
        <div className="pn-cartao__topo">
          <button type="button" className="pn-cartao__pino" aria-label="Mudar a aparência" title="Mudar a aparência" onClick={() => abrirMais('aparencia')}>
            {cara !== null && <MiniDoPino {...cara} lado={58} />}
          </button>
          <div className="pn-cartao__nomes">
            <span className="pn-cartao__tipo">{INTENCOES[estilo.intencao].nome}</span>
            <input
              ref={campoDoNome}
              className="pn-cartao__nome"
              value={pin.nome ?? ''}
              maxLength={PIN_NOME_MAX_LENGTH}
              placeholder="Dê um nome"
              aria-label="Nome do pino"
              autoComplete="off"
              spellCheck={false}
              onChange={(e) => mudar((p) => ({ ...p, nome: e.target.value === '' ? undefined : e.target.value }), `pino-nome:${id}`)}
              onKeyDown={(e) => {
                if (e.key !== 'Enter' || e.nativeEvent.isComposing) return
                e.preventDefault()
                terminarPino(e.ctrlKey)
              }}
            />
          </div>
          <BotaoDeTraco tinta nome="Fechar (Esc)" traco="fechar" onClick={() => terminarPino(false)} />
        </div>
        {/* Com a bandeja aberta a foto sai: as miniaturas já a mostram, e o papel continua cabendo na tela. */}
        {image !== null && !escolhendoAnimacao && (
          <div className="pn-cartao__foto">
            <img src={image} alt="" />
            <div className="pn-cartao__foto-bts">
              <button type="button" className="pn-etiqueta" aria-pressed={estilo.fotoNaCabeca === true} onClick={() => mudar((p) => comEstilo(p, { fotoNaCabeca: estilo.fotoNaCabeca === true ? undefined : true }))}>
                {estilo.fotoNaCabeca === true ? 'No pino também' : 'Pôr no pino também'}
              </button>
              <button type="button" className="pn-etiqueta" onClick={() => aoEscolherImagem(id)}>
                Trocar
              </button>
              <button type="button" className="pn-etiqueta" onClick={() => mudar((p) => ({ ...comEstilo(p, { fotoNaCabeca: undefined }), image: null }))}>
                Tirar
              </button>
            </div>
          </div>
        )}
        <textarea
          className="pn-cartao__texto"
          rows={2}
          placeholder={soMinha ? 'Sua anotação. Só você lê.' : 'O que eles leem quando abre'}
          aria-label="Texto do pino"
          value={pin.description}
          onChange={(e) => mudar((p) => ({ ...p, description: e.target.value }), `pino-texto:${id}`)}
        />
        <div className="pn-cartao__frases">
          <button type="button" className="pn-leitura" onClick={() => abrirMais('acontece')}>
            <Glifo id="mao" />
            <span>
              {frases.length === 0
                ? 'Não faz nada: só fica ali.'
                : frases.map((frase) => {
                    const falta = oQueFalta(frase, pin, map)
                    return (
                      <span key={frase.id} className="pn-leitura__frase" data-falta={falta === null ? undefined : ''}>
                        {fraseDoPino(frase, map, nomes)} {falta}
                      </span>
                    )
                  })}
            </span>
          </button>
          <button type="button" className="pn-leitura" onClick={() => abrirMais('quem')}>
            <Glifo id="olho" />
            <span>
              {fraseDeQuem(pin, nomeDe)} <span className="pn-leitura__estado">{fraseDoEstado(pin, nomeDe)}</span>
            </span>
          </button>
          {!soMinha && podeTerLugar(pin) && <AnimacaoNoCartao pin={pin} mudar={mudar} aberta={escolhendoAnimacao} aoAbrir={setEscolhendoAnimacao} />}
        </div>
        <div className="pn-cartao__pe">
          <BotaoDeTraco tinta nome={image === null ? 'Pôr uma imagem' : 'Trocar a imagem'} traco="foto" onClick={() => aoEscolherImagem(id)} />
          {!soMinha && (
            <BotaoDeTraco
              tinta
              nome={regra?.escondido === undefined ? 'Esconder até acharem' : 'Mostrar para eles'}
              traco={regra?.escondido === undefined ? 'cego' : 'olho'}
              aria-pressed={regra?.escondido !== undefined}
              onClick={() => mudar((p) => comRegra(p, { escondido: regra?.escondido === undefined ? { casas: CASAS_PARA_ACHAR } : undefined }))}
            />
          )}
          <BotaoDeTraco tinta nome="Copiar o estilo (C)" traco="pincel" onClick={() => copiarEstiloDoPino(pin)} />
          <BotaoDeTraco tinta nome="Fazer outro igual (Ctrl+D)" traco="copia" onClick={() => duplicarPino(pin)} />
          <BotaoDeTraco tinta nome="Apagar (Del)" traco="lixo" onClick={() => apagarPino(pin)} />
          <span className="pn-vao" />
          <button
            type="button"
            className="pn-cartao__mais"
            aria-expanded={maisAberto}
            onClick={() => (maisAberto ? useLivroDoMestreStore.getState().setRecolhido(true) : abrirMais('aparencia'))}
          >
            {maisAberto ? 'Menos escolhas' : 'Mais escolhas'}
            <Traco nome="baixo" />
          </button>
        </div>
      </div>
    </section>
  )
}
