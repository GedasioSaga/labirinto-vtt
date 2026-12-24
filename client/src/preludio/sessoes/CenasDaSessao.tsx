import { useId, useState } from 'react'
import type { AlvoNaMesa } from '../../lib/preparo/sessoes'
import type { LigaCena, Verbete } from '../../lib/preparo/tipos'
import { usePreludio } from '../estado/preludio'
import { useEstadoDoLink } from '../mesa/catalogo'
import { EscolherNaMesa } from '../mesa/EscolherNaMesa'
import { ligarCena } from '../mesa/jogarNaMesa'
import { mesmaCena, useMesaAgora } from '../mesa/mesaAgora'
import { abrirNaMesaPeloPreludio } from '../mesa/ponte'

/**
 * As cenas que a sessão usa (`liga.cenas` do verbete dela): cada uma abre na
 * mesa pela mesma porta dos links do roteiro. Mora na faixa da sessão
 * (`MesaDaSessao.tsx`), à mão no quadro.
 */

function LinhaDaCena({ cena, aberta, editavel, aoTirar }: { cena: LigaCena; aberta: boolean; editavel: boolean; aoTirar: () => void }) {
  const alvo: AlvoNaMesa = { tipo: 'cena', ...cena }
  const link = useEstadoDoLink(alvo)
  const nome = link.t === 'ok' ? link.nome : link.t === 'lendo' ? 'Lendo a cena…' : 'Cena que não existe mais'
  const onde = link.t === 'ok' ? link.onde : link.t === 'quebrado' ? link.aviso : ''
  return (
    <li className={`pr-cenas-da-sessao__item${aberta ? ' e-aberta' : ''}`}>
      <span className="pr-cenas-da-sessao__nome">
        {nome}
        {onde !== '' && onde !== nome && <small>{onde}</small>}
        {aberta && <small>Aberta na mesa</small>}
      </span>
      <button type="button" className="gr-bt gr-bt--latao gr-bt--p" disabled={link.t === 'quebrado'} title={link.t === 'quebrado' ? link.aviso : undefined} onClick={() => void abrirNaMesaPeloPreludio(cena)}>
        {aberta ? 'Ir ao mapa' : 'Abrir na mesa'}
      </button>
      {editavel && (
        <button type="button" className="gr-bt gr-bt--fantasma gr-bt--p" aria-label={`Tirar ${nome} das cenas desta sessão`} title="Tirar das cenas desta sessão" onClick={aoTirar}>
          ×
        </button>
      )}
    </li>
  )
}

export function CenasDaSessao({ sessao, editavel }: { sessao: Verbete; editavel: boolean }) {
  const titulo = useId()
  const mudarVerbete = usePreludio((estado) => estado.mudarVerbete)
  const mesa = useMesaAgora()
  const [escolhendo, setEscolhendo] = useState(false)
  const cenas = sessao.liga?.cenas ?? []
  const mudarCenas = (fazer: (atuais: readonly LigaCena[]) => LigaCena[]) =>
    mudarVerbete(sessao.id, (atual) => ({ ...atual, liga: { ...(atual.liga ?? { fichas: [], cenas: [] }), cenas: fazer(atual.liga?.cenas ?? []) } }))
  const ligar = (cena: LigaCena) => ligarCena(sessao.id, cena)
  // Só o que está mesmo na tela conta como aberto; o último mapa (no Prelúdio de tela cheia) ainda serve para ligar.
  const aberta = mesa.t === 'aberto' ? mesa.cena : null
  const paraLigar = mesa.t === 'aberto' || mesa.t === 'ultimo' ? mesa.cena : null
  const jaLigada = paraLigar !== null && cenas.some((cena) => mesmaCena(cena, paraLigar.alvo))
  return (
    <section className="pr-trilho__bloco pr-cenas-da-sessao" aria-labelledby={titulo}>
      <h3 id={titulo} className="pr-trilho__titulo">
        Cenas desta sessão
      </h3>
      {cenas.length === 0 ? (
        <p className="pr-quieto">Nenhuma cena ligada. Ligue as cenas que esta sessão usa: cada uma abre na mesa com um clique.</p>
      ) : (
        <ol className="pr-cenas-da-sessao__lista">
          {cenas.map((cena, indice) => (
            <LinhaDaCena
              key={`${cena.chave}\n${cena.sceneId}\n${cena.pinoId ?? ''}\n${indice}`}
              cena={cena}
              aberta={aberta !== null && mesmaCena(cena, aberta.alvo) && cena.pinoId === undefined}
              editavel={editavel}
              aoTirar={() => mudarCenas((atuais) => atuais.filter((_, outro) => outro !== indice))}
            />
          ))}
        </ol>
      )}
      {editavel && (
        <div className="pr-cenas-da-sessao__acoes">
          {paraLigar !== null && !jaLigada && (
            <button type="button" className="gr-bt gr-bt--latao gr-bt--p" onClick={() => ligar(paraLigar.alvo)}>
              + Ligar {mesa.t === 'aberto' ? 'a cena aberta' : 'o último mapa aberto'} ({paraLigar.nome})
            </button>
          )}
          {mesa.t === 'sem-mapa' && <p className="pr-quieto">Nenhum mapa aberto agora. Escolha a cena na lista de mapas.</p>}
          {mesa.t === 'sem-salvar' && <p className="pr-quieto">O mapa aberto ({mesa.nome}) ainda não está salvo na pasta dos mapas. Salve-o para poder ligar, ou escolha outro.</p>}
          <button type="button" className="gr-bt gr-bt--fantasma gr-bt--p" onClick={() => setEscolhendo(true)}>
            + Escolher cena…
          </button>
        </div>
      )}
      {escolhendo && (
        <EscolherNaMesa
          soCena
          aoFechar={() => setEscolhendo(false)}
          aoEscolher={(alvo) => {
            setEscolhendo(false)
            if (alvo.tipo !== 'cena') return
            ligar(alvo.pinoId === undefined ? { chave: alvo.chave, sceneId: alvo.sceneId } : { chave: alvo.chave, sceneId: alvo.sceneId, pinoId: alvo.pinoId })
          }}
        />
      )}
    </section>
  )
}
