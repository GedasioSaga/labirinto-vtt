/**
 * CADA UM VÊ UMA PARTE NO QUADRO (24/12/2026): a base fixa do estúdio
 * (`BaseDosOlhares`) e, por cima, quem vê o quê, a placa da sequência, as teclas
 * e a porta redonda, que abre quando todas acendem.
 *
 * O painel só mostra o que veio na vista DESTA pessoa: a tecla sem cor é a de
 * metal liso, a ficha da placa que ela não vê fica coberta. A cor também se lê
 * por extenso embaixo da tecla, para quem não distingue as cores e para dizer
 * em voz alta com o nome certo.
 *
 * Os gestos: clicar (ou Enter e Espaço) aperta; as setas andam pelas teclas;
 * a plaqueta de uma parte sem ninguém é um botão que troca de lado.
 *
 * Quem decide é o host: a tecla afunda no toque e só acende quando a vista
 * volta. Sem `onTecla` (o editor e a miniatura), tudo é só para ver.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from 'react'
import { classes } from '../../lib/primitivosDaTela'
import type { TecladoDoControle } from '../ControlesDaCombinacao'
import type { OlharesNaVista, SimboloDosOlhares, TeclaNaVista } from '../tipos'
import { SIMBOLOS_DOS_OLHARES } from '../tipos'
import { colunasDasTeclas, lugaresDaPlaca, lugaresDasTeclas, lugaresDosVisores, noQuadro, noVao, PARTES_DA_PORTA, PLAQUETA_DA_CONTA, VAO_DA_PORTA } from './geometria'
import { pecaDaEtapa, pecaDaTecla, urlDosOlhares, useImagensDosOlhares } from './imagens'
import { NOME_DA_COR, NOME_DO_SIMBOLO, nomeDoPedaco, textoDasMarcas } from './olhares'
import { tocarSomDosOlhares } from './somDosOlhares'
import './olhares.css'

/** O desfecho espera a porta inteira: a chave gira (ou a mó solta) e o vão se abre. */
export const DURACAO_DA_PORTA_DOS_OLHARES_MS = 1250

export function BaseDosOlhares({ olhares }: { olhares: OlharesNaVista }) {
  return (
    <div className="qpz__arte">
      <img src={urlDosOlhares(olhares.material, 'base')} alt="" draggable={false} />
    </div>
  )
}

export interface PropsDoPainelDosOlhares {
  olhares: OlharesNaVista
  resolvido: boolean
  eu?: string
  /** Ausente = só para ver (o editor e a miniatura). */
  onTecla?: (tecla: number) => void
  onTrocarDeLado?: (pedaco: number) => void
  /** Onde a tela do jogador pendura o teclado do painel; ausente = as teclas ouvem elas mesmas. */
  teclado?: RefObject<TecladoDoControle | null>
}

/** O símbolo sai de uma folha de 4 x 4: o índice dele diz a coluna e a linha. */
function lugarNaFolha(simbolo: SimboloDosOlhares): CSSProperties {
  const i = SIMBOLOS_DOS_OLHARES.indexOf(simbolo)
  return { backgroundPosition: `${((i % 4) * 100) / 3}% ${(Math.floor(i / 4) * 100) / 3}%` }
}

function Marcas({ material, quantas }: { material: OlharesNaVista['material']; quantas: number | undefined }) {
  if (quantas === undefined) return null
  return (
    <span className="qpz-ol__marcas" aria-hidden="true">
      {Array.from({ length: quantas }, (_, i) => (
        <img key={i} src={urlDosOlhares(material, 'marca')} alt="" draggable={false} />
      ))}
    </span>
  )
}

/** "Lua, vermelha, 3 marcas": o nome da tecla só com o que esta pessoa vê. */
function nomeDaTecla(tecla: TeclaNaVista): string {
  return [NOME_DO_SIMBOLO[tecla.simbolo], ...(tecla.cor === undefined ? [] : [NOME_DA_COR[tecla.cor]]), ...(tecla.marcas === undefined ? [] : [textoDasMarcas(tecla.marcas)])].join(', ')
}

function nomeDaEtapa(etapa: OlharesNaVista['placa'][number], i: number): string {
  const partes = [...(etapa.cor === undefined ? [] : [NOME_DA_COR[etapa.cor]]), ...(etapa.marcas === undefined ? [] : [textoDasMarcas(etapa.marcas)])]
  return `Tecla ${i + 1} da placa: ${partes.length === 0 ? 'coberta para você' : partes.join(', ')}${etapa.feita ? ', acesa' : ''}`
}

/** Quem está com um pedaço, para a plaqueta dele; `null` = ninguém. Ausente na vista = o mestre não quer dizer. */
function quemEsta(olhares: OlharesNaVista, pedaco: number, eu: string | undefined): string | null {
  const nomes = (olhares.quem?.[pedaco] ?? []).filter((nome) => nome !== eu || olhares.meu !== pedaco)
  const todos = olhares.meu === pedaco ? ['Você', ...nomes] : nomes
  if (todos.length === 0) return null
  return todos.length <= 2 ? todos.join(' e ') : `${todos[0]} e mais ${todos.length - 1}`
}

function Visores({ olhares, eu, onTrocar }: { olhares: OlharesNaVista; eu: string | undefined; onTrocar: ((pedaco: number) => void) | undefined }) {
  const lugares = useMemo(() => lugaresDosVisores(olhares.pedacos), [olhares.pedacos])
  return (
    <div role="group" aria-label="Quem vê cada parte">
      {lugares.map((lugar, pedaco) => {
        const nome = nomeDoPedaco(olhares.pedacos, pedaco)
        const aberto = olhares.vejo.includes(pedaco)
        const livre = olhares.livres.includes(pedaco)
        const quem = quemEsta(olhares, pedaco, eu)
        const embaixo = olhares.meu === null && quem === null ? 'O mestre vê tudo' : (quem ?? (livre && onTrocar !== undefined ? 'Olhar por aqui' : olhares.quem === undefined ? 'Outra pessoa' : aberto ? 'Ninguém: você vê' : 'Ninguém'))
        const classe = classes('qpz-ol__visor', aberto && 'is-aberto', livre && 'is-livre')
        const dentro = (
          <>
            <img src={urlDosOlhares(olhares.material, 'visor')} alt="" draggable={false} />
            <span className="qpz-ol__lente" aria-hidden="true" />
            <span className="qpz-ol__nome">
              <b>{nome}</b>
              <span>{embaixo}</span>
            </span>
          </>
        )
        return livre && onTrocar !== undefined ? (
          <button key={pedaco} type="button" className={classe} style={noQuadro(lugar)} data-pedaco={pedaco} aria-label={`${nome}: ninguém está olhando. Trocar de lado para ver`} onClick={() => onTrocar(pedaco)}>
            {dentro}
          </button>
        ) : (
          <div key={pedaco} className={classe} style={noQuadro(lugar)} data-pedaco={pedaco}>
            {dentro}
          </div>
        )
      })}
    </div>
  )
}

/** O que mudou desde o desenho anterior, para a tecla virar com a cara de antes e a tela contar o que houve. */
interface Virada {
  vez: number
  antes: readonly TeclaNaVista[]
}

export function PainelDosOlhares({ olhares, resolvido, eu, onTecla, onTrocarDeLado, teclado }: PropsDoPainelDosOlhares) {
  const { material, teclas, placa, ultima, embaralhos } = olhares
  const { pronto, demora } = useImagensDosOlhares(material)
  const interativo = onTecla !== undefined && !resolvido
  const { lado, caixas } = useMemo(() => lugaresDasTeclas(teclas.length), [teclas.length])
  const lugaresDasEtapas = useMemo(() => lugaresDaPlaca(placa.length), [placa.length])
  const feitas = placa.filter((etapa) => etapa.feita).length
  const proxima = olhares.naOrdem && !resolvido ? placa.findIndex((etapa) => !etapa.feita) : -1

  // ---------------------------------------------------------------- as teclas viram quando o painel embaralha
  const [vista, setVista] = useState({ embaralhos, teclas })
  const [virada, setVirada] = useState<Virada | null>(null)
  if (vista.teclas !== teclas) {
    // O ajuste na mudança da prop, no mesmo render: a tecla já sai virando, sem um quadro com a cor nova parada.
    if (embaralhos > vista.embaralhos && teclas.length === vista.teclas.length && onTecla !== undefined) setVirada({ vez: embaralhos, antes: vista.teclas })
    else if (embaralhos !== vista.embaralhos) setVirada(null)
    setVista({ embaralhos, teclas })
  }

  // ---------------------------------------------------------------- o som do que voltou do host
  const chaveDoToque = ultima === null ? '' : `${ultima.tecla}|${ultima.certa ? 1 : 0}|${feitas}|${embaralhos}|${ultima.por}`
  const toqueAntes = useRef(chaveDoToque)
  useLayoutEffect(() => {
    const antes = toqueAntes.current
    toqueAntes.current = chaveDoToque
    if (onTecla === undefined || antes === chaveDoToque || ultima === null) return
    if (resolvido) tocarSomDosOlhares('acerto', material)
    else if (ultima.certa) tocarSomDosOlhares('certa', material, feitas)
    else {
      tocarSomDosOlhares('errada', material)
      if (olhares.embaralha) tocarSomDosOlhares('viram', material)
    }
    // `chaveDoToque` resume o que voltou: a mesma vista repetida pela rede não toca de novo.
  }, [chaveDoToque, resolvido, material, onTecla])

  // ---------------------------------------------------------------- o foco anda pelas teclas (uma parada de Tab só)
  const [focada, setFocada] = useState(0)
  const campo = useRef<HTMLDivElement>(null)
  const naTab = Math.min(focada, teclas.length - 1)
  /** As setas andam a partir da tecla com foco; fora dela, a seta não é do painel. */
  const andar = (evento: globalThis.KeyboardEvent): boolean => {
    const daTecla = evento.target instanceof HTMLElement ? evento.target.closest<HTMLElement>('.qpz-ol__tecla') : null
    if (daTecla === null || evento.ctrlKey || evento.metaKey || evento.altKey) return false
    const de = Number(daTecla.dataset.tecla)
    const colunas = colunasDasTeclas(teclas.length)
    const alvo = { ArrowRight: de + 1, ArrowLeft: de - 1, ArrowDown: de + colunas, ArrowUp: de - colunas, Home: 0, End: teclas.length - 1 }[evento.key]
    if (alvo === undefined) return false
    evento.preventDefault()
    if (alvo < 0 || alvo >= teclas.length) return true
    setFocada(alvo)
    campo.current?.querySelector<HTMLButtonElement>(`[data-tecla="${alvo}"]`)?.focus()
    return true
  }
  const andarAgora = useRef(andar)
  useEffect(() => {
    andarAgora.current = andar
  })
  useEffect(() => {
    if (teclado === undefined) return
    teclado.current = (evento) => andarAgora.current(evento)
    return () => {
      teclado.current = null
    }
  }, [teclado])

  const apertar = (tecla: number) => {
    if (!interativo || onTecla === undefined) return
    setFocada(tecla)
    tocarSomDosOlhares('tecla', material)
    onTecla(tecla)
  }

  const relato =
    onTecla === undefined || ultima === null
      ? ''
      : `${ultima.por === '' || ultima.por === eu ? 'Você apertou' : `${ultima.por} apertou`} ${NOME_DO_SIMBOLO[teclas[ultima.tecla]?.simbolo ?? 'sol']}: ${ultima.certa ? 'acendeu' : olhares.embaralha ? 'errada, e as teclas trocaram de cara' : 'errada'}. ${feitas} de ${placa.length} acesas.`

  if (!pronto) {
    return (
      <div className="qpz-ol" data-material={material}>
        <p className="qpz-ol__carregando" role="status">
          {demora ? 'Montando o painel. As imagens estão demorando a chegar.' : 'Montando o painel'}
        </p>
      </div>
    )
  }

  return (
    <div className={classes('qpz-ol', resolvido && 'is-resolvido', !interativo && 'is-parado')} data-material={material} data-teclas={teclas.length} role="group" aria-label="Painel de teclas: cada pessoa vê uma parte da pista">
      <Visores olhares={olhares} eu={eu} onTrocar={interativo ? onTrocarDeLado : undefined} />

      <ol className="qpz-ol__placa" aria-label="Placa: a sequência das teclas">
        {placa.map((etapa, i) => (
          <li key={i} className={classes('qpz-ol__etapa', etapa.feita && 'is-feita', i === proxima && 'is-proxima')} style={noQuadro(lugaresDasEtapas[i] ?? lugaresDasEtapas[0])} aria-label={nomeDaEtapa(etapa, i)} aria-current={i === proxima ? 'step' : undefined}>
            <img src={urlDosOlhares(material, pecaDaEtapa(etapa.cor, etapa.marcas))} alt="" draggable={false} />
            <Marcas material={material} quantas={etapa.marcas} />
            <span className="qpz-ol__luz" aria-hidden="true" />
          </li>
        ))}
      </ol>

      <div ref={campo} role="group" aria-label={`${teclas.length} teclas`}>
        {teclas.map((tecla, i) => {
          const caixa = caixas[i]
          const antes = virada === null || tecla.acesa ? undefined : virada.antes[i]
          const errada = ultima !== null && !ultima.certa && ultima.tecla === i && !resolvido
          const porOutro = ultima !== null && ultima.tecla === i && ultima.por !== '' && ultima.por !== eu && onTecla !== undefined ? ultima.por : null
          return (
            <button
              key={i}
              type="button"
              className={classes('qpz-ol__tecla', tecla.acesa && 'is-acesa', errada && 'is-errada')}
              style={{ ...noQuadro(caixa), '--ol-lado': `${((lado / caixa.largura) * 100).toFixed(2)}%` } as CSSProperties}
              data-tecla={i}
              data-simbolo={tecla.simbolo}
              tabIndex={onTecla !== undefined && i === naTab ? 0 : -1}
              aria-label={`${nomeDaTecla(tecla)}${tecla.acesa ? ', acesa' : ''}`}
              aria-disabled={!interativo || tecla.acesa || undefined}
              onClick={() => apertar(i)}
              onKeyDown={teclado === undefined ? (evento) => void andar(evento.nativeEvent) : undefined}
              onFocus={() => setFocada(i)}
            >
              <span className="qpz-ol__corpo">
                <img className="qpz-ol__soquete" src={urlDosOlhares(material, 'soquete')} alt="" draggable={false} />
                <span className="qpz-ol__clarao" aria-hidden="true" />
                <span className="qpz-ol__tampa" data-virada={antes === undefined || virada === null ? undefined : virada.vez % 2 === 0 ? 'a' : 'b'} style={{ '--ol-vez': i } as CSSProperties}>
                  <img src={urlDosOlhares(material, pecaDaTecla(tecla.cor))} alt="" draggable={false} />
                  <Marcas material={material} quantas={tecla.marcas} />
                  {antes !== undefined && (
                    <span className="qpz-ol__antes">
                      <img src={urlDosOlhares(material, pecaDaTecla(antes.cor))} alt="" draggable={false} />
                      <Marcas material={material} quantas={antes.marcas} />
                    </span>
                  )}
                  <span className="qpz-ol__simbolo" style={{ backgroundImage: `url(${urlDosOlhares(material, 'simbolos')})`, ...lugarNaFolha(tecla.simbolo) }} aria-hidden="true" />
                  <span className="qpz-ol__luz" aria-hidden="true" />
                </span>
              </span>
              <span className="qpz-ol__legenda" data-virada={antes === undefined || virada === null ? undefined : virada.vez % 2 === 0 ? 'a' : 'b'} style={{ '--ol-vez': i } as CSSProperties} aria-hidden="true">
                <span className={classes(tecla.cor !== undefined && 'qpz-ol__do-simbolo')}>
                  {NOME_DO_SIMBOLO[tecla.simbolo]}
                  {tecla.cor !== undefined && ', '}
                </span>
                {tecla.cor !== undefined && NOME_DA_COR[tecla.cor]}
              </span>
              {porOutro !== null && <span className="qpz-ol__quem">{porOutro}</span>}
            </button>
          )
        })}
      </div>

      <div className="qpz-ol__vao" style={noQuadro(VAO_DA_PORTA)} aria-hidden="true">
        {PARTES_DA_PORTA[material].map((parte) => (
          <img key={parte.id} className="qpz-ol__parte" data-parte={parte.id} src={urlDosOlhares(material, parte.id)} alt="" draggable={false} style={noVao(parte)} />
        ))}
      </div>
      <img className="qpz-ol__luz-do-fim" src={urlDosOlhares(material, 'luz')} alt="" draggable={false} aria-hidden="true" />
      <p className="qpz-ol__conta" style={noQuadro(PLAQUETA_DA_CONTA)} aria-hidden="true">
        {resolvido ? 'Aberta' : `${feitas} de ${placa.length}`}
      </p>
      <p className="qpz-ol__relato" aria-live="polite">
        {relato}
      </p>
    </div>
  )
}
