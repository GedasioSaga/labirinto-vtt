import { useMemo, useState } from 'react'
import { comLigacao, comLigacaoMudada, ligacoesDoVerbete, semLigacao, tiposParaSugerir } from '../../lib/preparo/ligacoes'
import type { Verbete } from '../../lib/preparo/tipos'
import { Retrato } from '../enciclopedia/Imagens'
import { retratoDe } from '../enciclopedia/pastas/CartaoDoVerbete'
import { useLigacoes } from '../estado/ligacoes'
import { mudarLigacoes, useBloqueioDasLigacoes } from '../estado/mudarLigacoes'
import { usePreludio } from '../estado/preludio'
import { LigarA } from './LigarA'
import { PerguntaDaLigacao } from './PerguntaDaLigacao'
import './ligacoes.css'

interface LigacoesDoVerbeteProps {
  verbete: Verbete
  aoIr: (verbete: Verbete) => void
  /** O aviso de baixo da página, com o Desfazer. */
  avisar: (texto: string, desfazer?: () => void) => void
  /** Na Teia, o lápis abre a ligação no painel dela (é o fio que se escolheu), e não aqui na lista. */
  aoAbrirLigacao?: (ligacaoId: string) => void
  /** Leva à Teia com este verbete no centro; ausente = já está nela. */
  aoVerNaTeia?: () => void
}

/**
 * "LIGAÇÕES" na página do verbete: com quem ele se liga e como, as mesmas
 * ligações das setas do quadro. Clicar no nome abre o outro verbete; no lápis,
 * muda o tipo, os lados e o segredo, ou apaga.
 */
export function LigacoesDoVerbete({ verbete, aoIr, avisar, aoAbrirLigacao, aoVerNaTeia }: LigacoesDoVerbeteProps) {
  const lista = useLigacoes((estado) => estado.lista)
  const verbetes = usePreludio((estado) => estado.verbetes)
  const bloqueio = useBloqueioDasLigacoes()
  const [ligando, setLigando] = useState(false)
  const [aberta, setAberta] = useState<string | null>(null)
  const minhas = useMemo(() => ligacoesDoVerbete(lista, verbete.id, verbetes), [lista, verbete.id, verbetes])
  const tipos = useMemo(() => tiposParaSugerir(lista), [lista])
  const nome = verbete.titulo || 'Sem nome'

  return (
    <section className="pr-trilho__bloco" aria-labelledby="pr-ligacoes-titulo">
      <h3 id="pr-ligacoes-titulo" className="pr-trilho__titulo">
        Ligações
      </h3>
      {minhas.length === 0 ? (
        <p className="pr-quieto">Com quem {nome} se liga: aliado, rival, família, onde mora. A ligação vale nos dois verbetes e nos quadros.</p>
      ) : (
        <ul className="pr-ligacoes">
          {minhas.map(({ ligacao, outro, sai }) => {
            const nomeDoOutro = outro.titulo || 'Sem nome'
            const [de, para] = sai ? [nome, nomeDoOutro] : [nomeDoOutro, nome]
            if (aberta === ligacao.id)
              return (
                <li key={ligacao.id}>
                  <PerguntaDaLigacao
                    key={`${ligacao.de}-${ligacao.para}`}
                    pergunta={{ de, para, tipo: ligacao.tipo, segredo: ligacao.segredo }}
                    tipos={tipos}
                    bloqueio={bloqueio}
                    focar
                    encaixada
                    aoCriar={async (tipo, segredo) => {
                      const falhou = await mudarLigacoes((agora) => comLigacaoMudada(agora, ligacao.id, { tipo, segredo }))
                      if (falhou === null) setAberta(null)
                      return falhou
                    }}
                    aoInverter={() => void mudarLigacoes((agora) => comLigacaoMudada(agora, ligacao.id, { de: ligacao.para, para: ligacao.de })).then((falhou) => falhou !== null && avisar(falhou))}
                    aoDispensar={() => setAberta(null)}
                    aoApagar={() => {
                      setAberta(null)
                      void mudarLigacoes((agora) => semLigacao(agora, ligacao.id)).then((falhou) => {
                        if (falhou !== null) avisar(falhou)
                        else avisar(`Ligação apagada: ${de} ${ligacao.tipo} ${para}.`, () => void mudarLigacoes((agora) => comLigacao(agora, ligacao)))
                      })
                    }}
                  />
                </li>
              )
            return (
              <li key={ligacao.id} className="lg-linha">
                <button type="button" className="pr-ligacoes__item lg-item" aria-label={`Abrir ${nomeDoOutro}: ${de} ${ligacao.tipo} ${para}${ligacao.segredo ? ' (secreta)' : ''}`} onClick={() => aoIr(outro)}>
                  <Retrato nome={outro.titulo} midia={retratoDe(outro)} tamanho="p" />
                  <span className="lg-item__texto">
                    {/* Na ordem em que se lê: "mentor de / Brasa" quando a frase sai daqui, "Brasa / mentor de Vela" quando chega. */}
                    {sai && <span className="lg-item__tipo">{ligacao.tipo}</span>}
                    <span className="lg-item__nome">{nomeDoOutro}</span>
                    {!sai && (
                      <span className="lg-item__tipo">
                        {ligacao.tipo} {nome}
                      </span>
                    )}
                  </span>
                  {ligacao.segredo && <span className="lg-segredo">Secreta</span>}
                </button>
                <button type="button" className="gr-bt gr-bt--p gr-bt--fantasma gr-bt--ic lg-mudar" aria-label={`Mudar a ligação com ${nomeDoOutro}`} title="Mudar ou apagar" onClick={() => (aoAbrirLigacao ?? setAberta)(ligacao.id)}>
                  <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
                    <path d="M13.2 3.8l3 3L7 16l-3.7.7L4 13z" />
                  </svg>
                </button>
              </li>
            )
          })}
        </ul>
      )}
      <button type="button" className="gr-bt gr-bt--p gr-bt--latao" disabled={bloqueio !== null} title={bloqueio ?? undefined} onClick={() => setLigando(true)}>
        + Ligar a…
      </button>
      {aoVerNaTeia !== undefined && minhas.length > 0 && (
        <button type="button" className="gr-bt gr-bt--p gr-bt--fantasma" onClick={aoVerNaTeia}>
          Ver na Teia
        </button>
      )}
      <LigarA
        aberto={ligando}
        verbete={verbete}
        aoFechar={() => setLigando(false)}
        aoLigar={(ligacao, outro) => {
          setLigando(false)
          const [de, para] = ligacao.de === verbete.id ? [nome, outro.titulo] : [outro.titulo, nome]
          avisar(`Ligação criada: ${de} ${ligacao.tipo} ${para}.`)
        }}
      />
    </section>
  )
}
