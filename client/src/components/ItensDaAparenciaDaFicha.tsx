import { useEffect, useRef, useState, type KeyboardEvent, type RefObject } from 'react'
import { convertFileSrc } from '@tauri-apps/api/core'
import { AURAS, lerAura, type TipoDeAura } from '../lib/auras'
import { molduraDaFicha, MOLDURAS } from '../lib/molduras'
import { ehImagemDaMesa } from '../lib/midia'
import { formaNoToken, formasParaMudar, imagemDaFormaNoToken, retratoNoToken, tokenNaBatalha } from '../lib/mudarFicha'
import { isTokenPhotoData, tokenPhotoRef } from '../lib/tokenPhoto'
import { animarMiniaturaDaAura, aquecerMiniaturasDaAura, miniaturaDaAura } from '../pixi/auras/miniatura'
import { recorteDaArte } from '../pixi/fichas/moldura/recorteDaArte'
import { texturaDaForma } from '../pixi/tokenPhotoSprite'
import { personagensAtivos, sistemaAtivo, useAdventureStore } from '../stores/adventureStore'
import { useBatalhaDBTStore } from '../stores/batalhaDBTStore'
import { useBatalhaStore } from '../stores/batalhaStore'
import { useMapStore } from '../stores/mapStore'
import { MOTIVO_NA_BATALHA, mudarFichaDoToken } from '../stores/mudarFichaDoToken'
import { sistemaPorId, useRpgStore } from '../stores/rpgStore'
import type { Token } from '../types/map'
import type { MolduraDaFicha } from '../types/mapa/visualDasFichas'
import { ImagemOuIniciais } from './FichaPecas'
import { useImagemDaMesa } from './ImagemDaMesa'
import { MiniaturaDaMoldura } from './MiniaturaDaMoldura'
import { SubmenuDeMiniaturas, type MiniaturaDoSubmenu } from './SubmenuDeMiniaturas'
import './MenuDaSelecao.css'

/** Qual dos três submenus está aberto; `focar` = abriu pelo teclado. */
export interface AparenciaAberta {
  qual: 'forma' | 'aura' | 'moldura'
  focar: boolean
}

export interface ItensDaAparenciaDaFichaProps {
  tokenId: string
  /** O menu pai manda (um submenu aberto por vez, contando os dele). */
  aberta: AparenciaAberta | null
  onAbrir: (aberta: AparenciaAberta | null) => void
  /** Os três itens pais, para o menu andar neles com as setas. */
  formaRef: RefObject<HTMLButtonElement | null>
  auraRef: RefObject<HTMLButtonElement | null>
  molduraRef: RefObject<HTMLButtonElement | null>
  /** Fecha o menu inteiro (depois de escolher, ou Tab). */
  onClose: () => void
}

const MOTIVO_SEM_FICHA = 'Ligue uma ficha de personagem a este token.'
const MOTIVO_SEM_FORMA = 'A ficha não tem transformação com imagem.'
const MOLDURAS_DESLIGADAS = 'As molduras estão desligadas nesta cena (Livro, Esta cena).'
const SAI_DO_ANEL = 'Personagem sai do anel'
const IMAGEM_OPACA = 'Esta imagem não tem fundo transparente: fica dentro do anel.'
const NAO_SAI_NA_CENA = 'Na cena, "Sai do anel" está em Não (Livro, Esta cena).'

/** Lado da miniatura da aura, em px do CSS (`.lb-minis__foto`). */
const LADO_DA_MINIATURA = 48
/** Tela densa: o canvas dobra, e não mais (9 miniaturas, não precisa de 3x). */
const DENSIDADE_MAXIMA = 2
/** Os tipos na ordem do submenu: a ordem em que as miniaturas são preparadas. */
const TIPOS_DE_AURA = AURAS.map((aura) => aura.tipo)

/** O lado do canvas da miniatura, em px da tela. */
function ladoDaMiniatura(): number {
  return Math.round(LADO_DA_MINIATURA * Math.min(DENSIDADE_MAXIMA, window.devicePixelRatio || 1))
}

/** Caminho do disco → `src`. A ponte do Tauri não existe no navegador: lá, sem foto (as iniciais). */
function fonteDoDisco(caminho: string): string | null {
  try {
    return convertFileSrc(caminho)
  } catch {
    return null
  }
}

/**
 * A imagem BASE do token, a mesma que o mapa mostra no "Normal": o retrato da
 * ficha ligada quando ele vence a foto (`retratoNoToken`, a foto segue a
 * ficha); senão a do disco do mestre, a da mesa, ou as iniciais do nome.
 * Também o retrato pequeno do "Enviar para perto de ›" (`SubmenuPertoDe`).
 */
export function FotoBase({ token, retrato }: { token: Token; retrato: string | null }) {
  if (retrato !== null) return <ImagemOuIniciais imagem={retrato} nome={token.name} />
  const foto = tokenPhotoRef(token)
  const doDisco = foto !== null && !ehImagemDaMesa(foto) ? fonteDoDisco(foto) : null
  if (doDisco !== null) return <img src={doDisco} alt="" />
  return <ImagemOuIniciais imagem={foto} nome={token.name} />
}

/**
 * A miniatura da aura: o quadro parado, copiado do canvas que `miniaturaDaAura`
 * guarda. Sob o mouse ou com o foco no item (setas), ela anda, como o menu da
 * página de prova; sai do item, volta ao quadro parado. O toque não anda: o
 * toque já é a escolha.
 */
function MiniaturaDaAura({ tipo }: { tipo: TipoDeAura }) {
  const ref = useRef<HTMLCanvasElement | null>(null)
  const lado = ladoDaMiniatura()
  useEffect(() => {
    const canvas = ref.current
    if (canvas === null) return
    const ctx = canvas.getContext('2d')
    if (ctx === null) return
    ctx.clearRect(0, 0, lado, lado)
    ctx.drawImage(miniaturaDaAura(tipo, lado), 0, 0)
    const item = canvas.closest<HTMLElement>('[role="menuitemradio"]')
    if (item === null) return
    let parar: (() => void) | null = null
    const andar = () => {
      if (parar === null) parar = animarMiniaturaDaAura(canvas, tipo)
    }
    const parado = () => {
      parar?.()
      parar = null
    }
    const aoEntrar = (event: PointerEvent) => {
      if (event.pointerType === 'mouse') andar()
    }
    item.addEventListener('pointerenter', aoEntrar)
    item.addEventListener('pointerleave', parado)
    item.addEventListener('focus', andar)
    item.addEventListener('blur', parado)
    if (document.activeElement === item) andar()
    return () => {
      item.removeEventListener('pointerenter', aoEntrar)
      item.removeEventListener('pointerleave', parado)
      item.removeEventListener('focus', andar)
      item.removeEventListener('blur', parado)
      parado()
    }
  }, [tipo, lado])
  return <canvas ref={ref} width={lado} height={lado} />
}

/**
 * A imagem que o mapa mostra nesta ficha tem fundo transparente (e então o personagem pode sair do anel)? `foto` já vem
 * pronta para carregar; `null` = ainda lendo, ou não há cópia para ler.
 */
function useFundoTransparente(foto: string | null): boolean | null {
  const [lida, setLida] = useState<{ foto: string; transparente: boolean } | null>(null)
  useEffect(() => {
    if (foto === null) return
    let vale = true
    texturaDaForma(foto)
      .then((textura) => {
        if (vale) setLida({ foto, transparente: recorteDaArte(textura) !== null })
      })
      // Foto que não abre já aparece quebrada no mapa: aqui só falta a dica.
      .catch(() => undefined)
    return () => {
      vale = false
    }
  }, [foto])
  return lida !== null && lida.foto === foto ? lida.transparente : null
}

/** O que "Da cena" mostra: a moldura da cena, ou o aro liso quando ela não tem. */
function AroDaCena() {
  const id = useMapStore((state) => (state.map.visualDasFichas?.ligado === true ? state.map.visualDasFichas.moldura : undefined))
  return id === undefined ? <span className="lb-minis__aroliso" /> : <MiniaturaDaMoldura id={id} />
}

/**
 * MUDAR FICHA e AURA (pedido de 14/11/2026): os dois itens do botão direito
 * no token, com as miniaturas ao lado (`SubmenuDeMiniaturas`). Servem ao menu
 * da seleção (`MenuDaSelecao`, com um token só) e ao menu do token de jogador
 * (`TokenContextMenu`).
 *
 * "Transformação ›" (até 27/12/2026, "Mudar ficha ›"): a imagem base e cada transformação com imagem da ficha de
 * personagem ligada. Escolher troca a imagem do token e marca a transformação
 * como Ativa na ficha, sem custo (`mudarFichaDoToken`); a base desmarca.
 * Token sem ficha, ficha sem transformação com imagem, ou token na batalha
 * (`tokenNaBatalha`; lá a forma se troca pelo menu da batalha): desligado,
 * com o porquê embaixo.
 *
 * "Aura ›": as 9 auras e "Sem aura". A escolhida começa ligada; o jogador dono
 * só liga e desliga (menu dele). Um passo do Ctrl+Z cada.
 *
 * "Moldura ›" (22/12/2026, item 33): a da cena, o aro simples ou uma do catálogo, só nesta ficha; e se o personagem dela
 * sai do anel. Com as molduras desligadas na cena, o item apaga e diz onde ligar.
 */
export function ItensDaAparenciaDaFicha({ tokenId, aberta, onAbrir, formaRef, auraRef, molduraRef, onClose }: ItensDaAparenciaDaFichaProps) {
  const token = useMapStore((state) => state.map.tokens.find((t) => t.id === tokenId))
  const personagens = useAdventureStore(personagensAtivos)
  const idDoSistema = useAdventureStore(sistemaAtivo)
  const sistema = useRpgStore((state) => sistemaPorId(state.biblioteca, idDoSistema))
  // A cena aberta, como o `App.tsx` a chama (`chaveDaCenaAberta`), e as batalhas da mesa: na batalha, "Transformação" apaga.
  const idDaCena = useAdventureStore((state) => state.activeSceneId)
  const idDoMapa = useMapStore((state) => state.map.id)
  const batalhasOnePiece = useBatalhaStore((state) => state.cenas)
  const batalhasDragonBall = useBatalhaDBTStore((state) => state.cenas)
  const daCena = useMapStore((state) => state.map.visualDasFichas)
  const resolverImagem = useImagemDaMesa()
  const personagem = token === undefined || token.characterId === null ? undefined : personagens.find((p) => p.id === token.characterId)
  // A imagem que a ficha ligada dá ao token, como no mapa (`formasVisiveisDoMapa`): a transformação ligada, senão o retrato.
  const daFicha = token === undefined || personagem === undefined ? null : (imagemDaFormaNoToken(token, personagem, sistema) ?? retratoNoToken(token, personagem))
  // Sem ela, a foto do próprio token, lida da cópia embutida: o caminho do disco não se lê daqui.
  const daCopia = token?.imageData ?? token?.image ?? null
  const fundoTransparente = useFundoTransparente(daFicha !== null ? resolverImagem(daFicha) : isTokenPhotoData(daCopia) ? daCopia : null)
  // O menu abriu: as 9 miniaturas ficam prontas nas folgas, antes de o mouse chegar em "Aura ›".
  useEffect(() => {
    aquecerMiniaturasDaAura(TIPOS_DE_AURA, ladoDaMiniatura())
  }, [])
  if (token === undefined) return null

  const formas = personagem === undefined ? [] : formasParaMudar(personagem, sistema)
  const naBatalha = tokenNaBatalha(idDaCena ?? idDoMapa, token.characterId, { onePiece: batalhasOnePiece, dragonBall: batalhasDragonBall })
  const motivoDaForma = personagem === undefined ? MOTIVO_SEM_FICHA : formas.length === 0 ? MOTIVO_SEM_FORMA : naBatalha ? MOTIVO_NA_BATALHA : null
  // A forma que o token mostra (`formaNoToken`): a escolhida aqui enquanto Ativa, senão a ligada pela ficha.
  // Cartão apagado, ficha trocada depois, ou forma desligada na ficha (ou no fim da batalha): vale a base.
  const formaAtual = personagem === undefined ? null : (formaNoToken(token, personagem, sistema)?.id ?? null)
  const auraAtual = lerAura(token.aura)?.tipo ?? null
  // Cena que nunca teve molduras aceita a escolha: ela liga as molduras só para esta ficha (`setTokenMoldura`).
  const motivoDaMoldura = daCena !== undefined && !daCena.ligado ? MOLDURAS_DESLIGADAS : null
  const molduraAtual = token.moldura
  const sai = molduraAtual?.sai !== false

  const abrir = (qual: AparenciaAberta['qual'], focar: boolean) => {
    const motivo = qual === 'forma' ? motivoDaForma : qual === 'moldura' ? motivoDaMoldura : null
    onAbrir(motivo !== null ? null : { qual, focar })
  }
  const fechar = (qual: AparenciaAberta['qual']) => {
    onAbrir(null)
    const pai = qual === 'forma' ? formaRef : qual === 'aura' ? auraRef : molduraRef
    pai.current?.focus()
  }
  /** Seta para a direita, Enter e Espaço abrem o submenu com o foco dentro; o resto fica com o menu pai. */
  const teclaNoPai = (qual: AparenciaAberta['qual']) => (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key !== 'ArrowRight' && event.key !== 'Enter' && event.key !== ' ') return
    event.preventDefault()
    event.stopPropagation()
    abrir(qual, true)
  }

  const escolherForma = (formaId: string | null) => {
    mudarFichaDoToken(tokenId, formaId)
    onClose()
  }
  const escolherAura = (tipo: TipoDeAura | null) => {
    useMapStore.getState().setTokenAura(tokenId, tipo)
    onClose()
  }
  const mudarMoldura = (moldura: MolduraDaFicha | null) => useMapStore.getState().setTokenMoldura(tokenId, moldura)
  const escolherMoldura = (id: MolduraDaFicha['id'] | null) => {
    // Quem não sai do anel continua sem sair ao trocar de moldura.
    const nova = { ...(id === null ? {} : { id }), ...(sai ? {} : { sai: false as const }) }
    mudarMoldura(id === null && sai ? null : nova)
    onClose()
  }

  const opcoesDeForma: MiniaturaDoSubmenu[] = [
    { chave: 'base', nome: 'Normal', marcada: formaAtual === null, miniatura: <FotoBase token={token} retrato={retratoNoToken(token, personagem)} />, aoEscolher: () => escolherForma(null) },
    ...formas.map((forma) => ({
      chave: `forma-${forma.id}`,
      nome: forma.nome,
      marcada: formaAtual === forma.id,
      miniatura: <ImagemOuIniciais imagem={forma.imagem} nome={forma.nome} />,
      aoEscolher: () => escolherForma(forma.id),
    })),
  ]
  const opcoesDeAura: MiniaturaDoSubmenu[] = [
    { chave: 'sem', nome: 'Sem aura', marcada: auraAtual === null, miniatura: <span className="lb-minis__semaura" />, aoEscolher: () => escolherAura(null) },
    ...AURAS.map((aura) => ({
      chave: aura.tipo,
      nome: aura.nome,
      marcada: auraAtual === aura.tipo,
      miniatura: <MiniaturaDaAura tipo={aura.tipo} />,
      aoEscolher: () => escolherAura(aura.tipo),
    })),
  ]
  const alternarSaida = () => {
    const id = molduraAtual?.id
    if (sai) mudarMoldura({ ...(id === undefined ? {} : { id }), sai: false })
    else mudarMoldura(id === undefined ? null : { id })
  }
  // Só com um aro desenhado há de onde sair; a dica diz por que o personagem fica dentro.
  const comAro = molduraDaFicha(daCena, token) !== null
  const dicaDaSaida = fundoTransparente === false ? IMAGEM_OPACA : (daCena?.sai ?? 0) === 0 ? NAO_SAI_NA_CENA : null
  const peDaMoldura =
    !comAro || (daFicha === null && tokenPhotoRef(token) === null) ? undefined : dicaDaSaida !== null ? (
      <p className="lb-menusel__motivo">{dicaDaSaida}</p>
    ) : (
      <button type="button" role="menuitemcheckbox" tabIndex={-1} aria-checked={sai} className="lb-portamenu__item lb-menusel__pai" onPointerEnter={(event) => event.currentTarget.focus()} onClick={alternarSaida}>
        <span>{SAI_DO_ANEL}</span>
        <span className="lb-menusel__marca" aria-hidden="true">
          {sai ? '✓' : ''}
        </span>
      </button>
    )
  const opcoesDeMoldura: MiniaturaDoSubmenu[] = [
    { chave: 'cena', nome: 'Da cena', marcada: molduraAtual?.id === undefined, miniatura: <AroDaCena />, aoEscolher: () => escolherMoldura(null) },
    { chave: 'nenhuma', nome: 'Aro simples', marcada: molduraAtual?.id === 'nenhuma', miniatura: <span className="lb-minis__aroliso" />, aoEscolher: () => escolherMoldura('nenhuma') },
    ...MOLDURAS.map(({ id, nome }) => ({
      chave: id,
      nome,
      marcada: molduraAtual?.id === id,
      miniatura: <MiniaturaDaMoldura id={id} />,
      aoEscolher: () => escolherMoldura(id),
    })),
  ]

  return (
    <>
      <button
        ref={formaRef}
        type="button"
        role="menuitem"
        tabIndex={-1}
        className="lb-portamenu__item lb-menusel__pai"
        aria-haspopup="menu"
        aria-expanded={aberta?.qual === 'forma'}
        aria-disabled={motivoDaForma !== null}
        title={motivoDaForma ?? undefined}
        onPointerEnter={(event) => {
          event.currentTarget.focus()
          if (aberta?.qual !== 'forma') abrir('forma', false)
        }}
        onClick={() => abrir('forma', true)}
        onKeyDown={teclaNoPai('forma')}
      >
        <span>Transformação</span>
        <span className="lb-menusel__seta" aria-hidden="true">
          ›
        </span>
      </button>
      {motivoDaForma !== null && <p className="lb-menusel__motivo">{motivoDaForma}</p>}
      {aberta?.qual === 'forma' && motivoDaForma === null && (
        <SubmenuDeMiniaturas rotulo="Transformação" itens={opcoesDeForma} ancora={formaRef.current} focar={aberta.focar} onFechar={() => fechar('forma')} onSair={onClose} />
      )}
      <button
        ref={auraRef}
        type="button"
        role="menuitem"
        tabIndex={-1}
        className="lb-portamenu__item lb-menusel__pai"
        aria-haspopup="menu"
        aria-expanded={aberta?.qual === 'aura'}
        onPointerEnter={(event) => {
          event.currentTarget.focus()
          if (aberta?.qual !== 'aura') abrir('aura', false)
        }}
        onClick={() => abrir('aura', true)}
        onKeyDown={teclaNoPai('aura')}
      >
        <span>Aura</span>
        <span className="lb-menusel__seta" aria-hidden="true">
          ›
        </span>
      </button>
      {aberta?.qual === 'aura' && (
        <SubmenuDeMiniaturas rotulo="Aura" itens={opcoesDeAura} ancora={auraRef.current} focar={aberta.focar} onFechar={() => fechar('aura')} onSair={onClose} />
      )}
      <button
        ref={molduraRef}
        type="button"
        role="menuitem"
        tabIndex={-1}
        className="lb-portamenu__item lb-menusel__pai"
        aria-haspopup="menu"
        aria-expanded={aberta?.qual === 'moldura'}
        aria-disabled={motivoDaMoldura !== null}
        title={motivoDaMoldura ?? undefined}
        onPointerEnter={(event) => {
          event.currentTarget.focus()
          if (aberta?.qual !== 'moldura') abrir('moldura', false)
        }}
        onClick={() => abrir('moldura', true)}
        onKeyDown={teclaNoPai('moldura')}
      >
        <span>Moldura</span>
        <span className="lb-menusel__seta" aria-hidden="true">
          ›
        </span>
      </button>
      {motivoDaMoldura !== null && <p className="lb-menusel__motivo">{motivoDaMoldura}</p>}
      {aberta?.qual === 'moldura' && motivoDaMoldura === null && (
        <SubmenuDeMiniaturas rotulo="Moldura" itens={opcoesDeMoldura} pe={peDaMoldura} ancora={molduraRef.current} focar={aberta.focar} onFechar={() => fechar('moldura')} onSair={onClose} />
      )}
    </>
  )
}
