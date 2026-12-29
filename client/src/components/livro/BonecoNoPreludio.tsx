import { useEffect, useRef } from 'react'
import { ehInvocadoTemporario } from '../../lib/livros/combate'
import { preparoLigado } from '../../lib/preparo/chave'
import { fichasDoBoneco, verbeteDoBoneco } from '../../lib/preparo/fichaDoVerbete'
import { lerPreludioParaAFicha } from '../../lib/vigiaDosPinosLigados'
import { abrirNoPreludio } from '../../preludio/janela/portaDaJanela'
import { personagensAtivos, useAdventureStore } from '../../stores/adventureStore'
import { useSituacaoDosPinosLigados } from '../../stores/colocacaoDoPreludio'
import { pastaQueManda } from '../../stores/donoDasFichas'
import type { Token } from '../../types/map'
import { Botao } from '../grimorio/Botao'
import { ehFichaDeJogador } from '../vida/soltarJeito'
import { DepoisDeGuardar, GuardarNoPreludio, umClique } from './GuardarNoPreludio'
import './fichaDoPino.css'
import './bonecoNoPreludio.css'

/**
 * DO BONECO À PÁGINA DELE (28/12/2026): o "Abrir no Prelúdio" que o pino ligado
 * já tem, no alto da ficha do token. Vale para o que foi posto pelo Prelúdio e
 * para o que só tem a ficha ligada a um verbete (`verbeteDoBoneco`). Sem página,
 * a linha oferece "Guardar no Prelúdio". Prelúdio desligado neste PC: nada aparece.
 */
export function BonecoNoPreludio({ token }: { token: Token }) {
  const pastaId = useAdventureStore((estado) => pastaQueManda(estado)?.pastaId ?? null)
  const personagens = useAdventureStore(personagensAtivos)
  const verbetes = useSituacaoDosPinosLigados((estado) => estado.verbetes)
  const comPreludio = preparoLigado()
  // O mapa sem nada do Prelúdio ainda não o leu, e só ele diz se a ficha deste boneco tem página: lê uma vez, em segundo plano.
  const perguntaPelaFicha = comPreludio && pastaId !== null && token.characterId !== null
  const querLer = perguntaPelaFicha || (comPreludio && token.paginaDoPreludio !== undefined)
  useEffect(() => {
    if (querLer) lerPreludioParaAFicha()
  }, [querLer])
  const verbeteId = comPreludio ? verbeteDoBoneco({ nomeDoVerbete: token.nomeDoVerbete, pagina: token.paginaDoPreludio, pastaId, fichas: fichasDoBoneco(token.characterId, personagens) }, verbetes) : null
  // O botão clicado sai da tela, e outro toma o lugar dele: o foco vai junto, para o teclado não voltar ao começo da página.
  const guardarAqui = useRef<HTMLButtonElement>(null)
  const abrir = useRef<HTMLButtonElement>(null)
  const levarOFoco = useRef(false)
  const aoClicar = () => {
    levarOFoco.current = true
  }
  const temPagina = verbeteId !== null
  useEffect(() => {
    const soltou = document.activeElement === null || document.activeElement === document.body
    if (levarOFoco.current && soltou) (temPagina ? abrir : guardarAqui).current?.focus()
    levarOFoco.current = false
  }, [temPagina])

  if (verbeteId === null) {
    // A ficha ligada pode já ter página, e só o Prelúdio lido diz: até lá, nada se oferece.
    const aindaNaoSeSabe = perguntaPelaFicha && verbetes === null
    const ficha = personagens.find(({ id }) => id === token.characterId)
    const passageiro = ficha !== undefined && ehInvocadoTemporario(ficha)
    // Boneco de jogador tem dono, o invocado some com a batalha, e o objeto que virou veículo não é ninguém.
    if (!comPreludio || aindaNaoSeSabe || passageiro || token.corpo !== undefined || ehFichaDeJogador(token)) return null
    return <GuardarNoPreludio tokenId={token.id} aoClicar={aoClicar} ref={guardarAqui} />
  }
  return (
    <div className="lb-pino-ligado lb-boneco-no-preludio" role="group" aria-label="Página no Prelúdio">
      <div className="lb-boneco-no-preludio__quem">
        <div className="lb-pino-ligado__de">No Prelúdio</div>
        <div className="lb-pino-ligado__caminho">{verbetes?.get(verbeteId)?.titulo || token.tituloCopiado || token.name || 'Sem nome'}</div>
      </div>
      <Botao ref={abrir} variante="latao" tamanho="p" onClick={umClique(() => abrirNoPreludio({ verbeteId, aba: null }))}>
        Abrir no Prelúdio
      </Botao>
      <DepoisDeGuardar tokenId={token.id} verbeteId={verbeteId} aoClicar={aoClicar} />
    </div>
  )
}
