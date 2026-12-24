import { useState } from 'react'
import { parteDe, type EfeitoDeSom } from '../../../lib/sons/biblioteca'
import { levarNoArrasto } from '../../barraDoMestre/levar'
import { classes } from '../../grimorio/comum'
import { IconeDoLivro } from '../icones'
import { AvisosDaLinha } from './AvisosDosSons'
import { IconeLapis, IconeNota, IconeOnda, IconeParar, IconeRepetir } from './iconesDosSons'

/*
 * A linha de um som na página Sons: o botão que toca (selo com a miniatura ou
 * o ícone da parte, a tecla, a barra de progresso) e as ações à direita
 * (Parar, Repetir, lápis). Saiu do `PaginaSons.tsx` (Fase 3 da arrumação).
 */

/** A largura da `mqdefault` do YouTube (320x180); a imagem de "vídeo indisponível" tem 120. */
const MINIATURA_LARGURA_REAL = 320

/** Um som que está soando: a barra de progresso anda a partir daqui. */
export interface Toque {
  /** Conta os toques: a barra recomeça a cada um (a chave do React muda). */
  vez: number
  loop: boolean
  duracaoS: number
  /** Segundos já passados quando o som começou (o deslocamento mais a espera). */
  jaTocouS: number
  /** `performance.now()` de quando a página soube do toque. */
  vistoEmMs: number
}

function rotuloDoBotao(efeito: EfeitoDeSom, tocando: boolean): string {
  const partes = [efeito.nome]
  if (efeito.fonte.tipo === 'youtube') partes.push('pelo YouTube')
  if (efeito.atalho !== undefined) partes.push(`tecla ${efeito.atalho}`)
  if (efeito.loop) partes.push(tocando ? 'repetindo, toque para parar' : 'repete até parar')
  return partes.join(', ')
}

/**
 * O começo da linha: a miniatura do vídeo do YouTube (`mqdefault`, 320x180,
 * cortada em quadrado; preguiçosa, para 200 linhas não pedirem 200 imagens
 * de uma vez), ou o ícone da parte para o arquivo. A miniatura que não
 * carrega (sem internet, vídeo removido) vira o ícone, nunca um buraco. O
 * endereço só leva o id já conferido (`VideoDoYoutube`): nada colado pelo
 * mestre vai para o `src`.
 */
function MiniaturaDoSom({ efeito }: { efeito: EfeitoDeSom }) {
  const video = efeito.fonte.tipo === 'youtube' ? efeito.fonte.video : null
  const [falhou, setFalhou] = useState<string | null>(null)
  if (video !== null && falhou !== video)
    return (
      <img
        className="lb-efeito__mini"
        src={`https://i.ytimg.com/vi/${video}/mqdefault.jpg`}
        alt=""
        width={36}
        height={36}
        loading="lazy"
        decoding="async"
        draggable={false}
        referrerPolicy="no-referrer"
        onError={() => setFalhou(video)}
        // O vídeo que não existe (ou saiu do ar) responde 404 COM uma imagem cinza de 120 px, que o navegador mostra
        // sem erro; a miniatura de verdade tem 320. A cinza também vira o ícone.
        onLoad={(evento) => {
          if (evento.currentTarget.naturalWidth < MINIATURA_LARGURA_REAL) setFalhou(video)
        }}
      />
    )
  return <span className="lb-efeito__icone">{parteDe(efeito) === 'musicas' ? <IconeNota /> : <IconeOnda />}</span>
}

export function BotaoDeSom({
  efeito,
  toque,
  guardarSelo,
  onTocar,
  onAlternarRepetir,
  onParar,
  onEditar,
}: {
  efeito: EfeitoDeSom
  toque: Toque | undefined
  guardarSelo: (no: HTMLElement | null) => void
  /** `peloClique`: clique de ponteiro (detail > 0). Enter e Espaço no botão focado chegam com detail 0 e não pulsam. */
  onTocar: (peloClique: boolean) => void
  onAlternarRepetir: () => void
  onParar: () => void
  onEditar: () => void
}) {
  const tocando = toque !== undefined
  return (
    <li className={classes('lb-efeito', tocando && 'lb-efeito--tocando', efeito.loop && 'lb-efeito--loop')}>
      <button
        type="button"
        className="lb-efeito__tocar"
        aria-label={rotuloDoBotao(efeito, tocando)}
        aria-pressed={efeito.loop ? tocando : undefined}
        aria-keyshortcuts={efeito.atalho === undefined ? undefined : String(efeito.atalho)}
        title={efeito.nome}
        // Arrastar até a barra de atalhos do mestre (`components/barraDoMestre/`).
        draggable
        onDragStart={(evento) => levarNoArrasto(evento, { nome: efeito.nome, acao: { tipo: 'som', somId: efeito.id } })}
        onClick={(evento) => onTocar(evento.detail > 0)}
      >
        {/* O selo: a miniatura do vídeo ou o ícone da parte, com a tecla no canto. É ele que pulsa no clique. */}
        <span className="lb-efeito__selo" ref={guardarSelo} aria-hidden="true">
          <MiniaturaDoSom efeito={efeito} />
          {efeito.atalho !== undefined && <span className="lb-efeito__tecla">{efeito.atalho}</span>}
        </span>
        <span className="lb-efeito__nome" dir="auto">
          {efeito.nome}
        </span>
        {efeito.favorito === true && (
          <span className="lb-efeito__favorito" aria-hidden="true">
            <IconeDoLivro nome="estrela" />
          </span>
        )}
        <span className="lb-efeito__trilho" aria-hidden="true">
          {toque !== undefined && toque.duracaoS > 0 && (
            <span
              key={toque.vez}
              className={classes('lb-efeito__barra', toque.loop && 'lb-efeito__barra--loop')}
              style={{ animationDuration: `${toque.duracaoS}s`, animationDelay: `${-(toque.jaTocouS % toque.duracaoS)}s` }}
            />
          )}
        </span>
      </button>
      {/* Ancoradas à direita: Repetir e o lápis nunca saem do lugar; o Parar só existe enquanto o som soa, à esquerda deles. */}
      <span className="lb-efeito__acoes">
        {tocando && (
          <button type="button" className="lb-efeito__acao lb-efeito__acao--parar" aria-label={`Parar ${efeito.nome}`} title="Parar" onClick={onParar}>
            <IconeParar />
          </button>
        )}
        <button
          type="button"
          className="lb-efeito__acao lb-efeito__acao--repetir"
          aria-label={`Repetir ${efeito.nome} até parar`}
          aria-pressed={efeito.loop}
          title={efeito.loop ? 'Repetir até parar: ligado' : 'Repetir até parar: desligado'}
          onClick={onAlternarRepetir}
        >
          <IconeRepetir />
        </button>
        <button type="button" className="lb-efeito__acao lb-efeito__lapis" aria-label={`Editar ${efeito.nome}`} title="Editar" onClick={onEditar}>
          <IconeLapis />
        </button>
      </span>
      <AvisosDaLinha somId={efeito.id} loop={efeito.loop} loopDoToque={toque?.loop} />
    </li>
  )
}
