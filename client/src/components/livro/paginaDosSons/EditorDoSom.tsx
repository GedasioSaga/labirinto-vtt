import { useEffect, useId, useRef, useState } from 'react'
import type { CarregadorDeBytes } from '../../../lib/sons/aoVivo/motor'
import {
  ehAtalhoDeSom,
  NOME_DE_SOM_MAX,
  nomeDeSomLimpo,
  parteDe,
  PARTES_DOS_SONS,
  type AtalhoDeSom,
  type BibliotecaDeSons,
  type EfeitoDeSom,
  type MudancaNoEfeito,
  type ParteDosSons,
} from '../../../lib/sons/biblioteca'
import { useBibliotecaDeSonsStore } from '../../../stores/bibliotecaDeSonsStore'
import { Botao } from '../../grimorio/Botao'
import { CampoFaixa } from '../../grimorio/CampoFaixa'
import { CampoLiga } from '../../grimorio/CampoLiga'
import { CampoSeg } from '../../grimorio/CampoSeg'
import { CampoSel } from '../../grimorio/CampoTexto'
import { IconeDoLivro } from '../icones'
import type { MotorDaPagina, PonteDaPagina } from '../PaginaSons'
import { EditorDoTrecho } from '../TrechoDoSom'
import { impedimentoDaLoja, NOME_DA_PARTE } from './bibliotecaNaPagina'
import { IconeNota, IconeOnda } from './iconesDosSons'

/* O lápis de um som da página Sons. Saiu do `PaginaSons.tsx` (Fase 3 da arrumação). */

const SEM_PASTA = 'sem'
const NOVA_PASTA = 'nova'
const SEM_ATALHO = 'nenhum'

/** No lápis, o tipo de UM som. */
const TIPO_DO_SOM: Record<ParteDosSons, string> = { musicas: 'Música', efeitos: 'Efeito sonoro' }

/**
 * O lápis: nome, tipo (Música ou Efeito sonoro), categoria, trecho de A até
 * B, volume, repetir, tecla, favorito e apagar. Cada mudança vale na hora (a
 * biblioteca grava sozinha).
 */
export function EditorDoSom({
  efeito,
  biblioteca,
  motor,
  ponte,
  carregarAudio,
  tocando,
  onFechar,
}: {
  efeito: EfeitoDeSom
  biblioteca: BibliotecaDeSons
  motor: MotorDaPagina
  ponte: PonteDaPagina
  carregarAudio: CarregadorDeBytes
  tocando: boolean
  onFechar: () => void
}) {
  const editar = useBibliotecaDeSonsStore((estado) => estado.editarEfeito)
  const [nome, setNome] = useState(efeito.nome)
  const [saiuDoNome, setSaiuDoNome] = useState(false)
  const [notaDoAtalho, setNotaDoAtalho] = useState<string | null>(null)
  const [notaDoTipo, setNotaDoTipo] = useState<string | null>(null)
  const [novaPasta, setNovaPasta] = useState<string | null>(null)
  const [erroDaPasta, setErroDaPasta] = useState<string | null>(null)
  const [recusa, setRecusa] = useState<string | null>(null)
  const [confirmando, setConfirmando] = useState(false)
  const cancelar = useRef<HTMLButtonElement>(null)
  const nomeId = useId()
  const nomeValido = nomeDeSomLimpo(nome) !== null

  useEffect(() => {
    if (confirmando) cancelar.current?.focus()
  }, [confirmando])

  /** Muda na loja e diz se ela aceitou; recusada, o motivo aparece no lápis e quem chamou não mexe no som. */
  const mudar = (mudanca: MudancaNoEfeito): boolean => {
    const aceita = editar(efeito.id, mudanca)
    setRecusa(aceita ? null : `Nada mudou. ${impedimentoDaLoja() ?? 'Esse valor não serve para este som.'}`)
    return aceita
  }

  const mudarNome = (valor: string) => {
    setNome(valor)
    if (nomeDeSomLimpo(valor) !== null) mudar({ nome: valor })
  }

  const mudarVolume = (percentual: number) => {
    // O volume novo vale aqui e na mesa (o toque que já soa lá muda junto).
    if (mudar({ volume: percentual / 100 })) ponte.mudarVolume(efeito.id, percentual / 100)
  }

  const mudarAtalho = (valor: string) => {
    const numero = Number(valor)
    const atalho: AtalhoDeSom | null = ehAtalhoDeSom(numero) ? numero : null
    const dono = atalho === null ? undefined : biblioteca.efeitos.find((outro) => outro.atalho === atalho && outro.id !== efeito.id)
    if (!mudar({ atalho })) return
    setNotaDoAtalho(dono === undefined || atalho === null ? null : `A tecla ${atalho} era de ${dono.nome}. Agora é deste som, e ${dono.nome} ficou sem tecla.`)
  }

  const parte = parteDe(efeito)
  const mudarTipo = (nova: ParteDosSons) => {
    if (nova === parte) return
    const tinhaCategoria = efeito.pastaId !== null
    setNovaPasta(null)
    setErroDaPasta(null)
    if (!mudar({ parte: nova })) return
    // As categorias são de cada parte: a de antes não vai junto.
    setNotaDoTipo(`Foi para ${NOME_DA_PARTE[nova]}${tinhaCategoria ? ', em Sem categoria (as categorias são de cada parte)' : ''}.`)
  }

  const mudarPasta = (valor: string) => {
    setErroDaPasta(null)
    if (valor === NOVA_PASTA) {
      setNovaPasta('')
      return
    }
    setNovaPasta(null)
    mudar({ pastaId: valor === SEM_PASTA ? null : valor })
  }

  const criarPasta = () => {
    const pasta = useBibliotecaDeSonsStore.getState().criarPasta(novaPasta ?? '', parte)
    if (pasta === null) {
      const impedimento = impedimentoDaLoja()
      if (impedimento !== null) setRecusa(`Nada mudou. ${impedimento}`)
      else setErroDaPasta(`Use um nome de 1 a ${NOME_DE_SOM_MAX} caracteres (no máximo 50 categorias nas duas partes).`)
      return
    }
    mudar({ pastaId: pasta.id })
    setNovaPasta(null)
  }

  const apagar = () => {
    // A loja primeiro: recusado, o som segue tocando, o botão fica e o lápis continua aberto com o motivo.
    if (!useBibliotecaDeSonsStore.getState().apagarEfeito(efeito.id)) {
      setRecusa(`${efeito.nome} não foi apagado. ${impedimentoDaLoja() ?? 'Ele já não está na biblioteca.'}`)
      return
    }
    // O som apagado para também na mesa: lá ninguém teria como pará-lo.
    ponte.parar(efeito.id)
    onFechar()
  }

  // Só as categorias da parte do som: a de outra parte não serve (o som e a categoria moram juntos).
  const pastas = biblioteca.pastas.filter((pasta) => parteDe(pasta) === parte).sort((a, b) => a.ordem - b.ordem)
  const opcoesDaPasta = [{ valor: SEM_PASTA, rotulo: 'Sem categoria' }, ...pastas.map((pasta) => ({ valor: pasta.id, rotulo: pasta.nome })), { valor: NOVA_PASTA, rotulo: 'Nova categoria…' }]
  const ouvir = () => (tocando ? ponte.parar(efeito.id) : motor.tocar(efeito.id, efeito.fonte, { loop: false, volumeDoEfeito: efeito.volume }))
  const opcoesDoAtalho = [
    { valor: SEM_ATALHO, rotulo: 'Nenhuma' },
    ...([1, 2, 3, 4, 5, 6, 7, 8, 9] as const).map((numero) => {
      const dono = biblioteca.efeitos.find((outro) => outro.atalho === numero && outro.id !== efeito.id)
      return { valor: String(numero), rotulo: dono === undefined ? String(numero) : `${numero} (hoje em ${dono.nome})` }
    }),
  ]

  return (
    <div className="lb-sons-editor" data-gr-foco>
      <div className="gr-campo">
        <div className="gr-campo__rot">
          <label htmlFor={nomeId}>Nome</label>
          <output htmlFor={nomeId}>
            {nome.length}/{NOME_DE_SOM_MAX}
          </output>
        </div>
        <input
          id={nomeId}
          className="gr-entrada"
          type="text"
          autoComplete="off"
          maxLength={NOME_DE_SOM_MAX}
          value={nome}
          aria-invalid={saiuDoNome && !nomeValido}
          aria-describedby={saiuDoNome && !nomeValido ? `${nomeId}-erro` : undefined}
          onChange={(evento) => mudarNome(evento.currentTarget.value)}
          onBlur={() => setSaiuDoNome(true)}
        />
        {saiuDoNome && !nomeValido && (
          <p className="lb-sons__nota lb-sons__nota--erro" id={`${nomeId}-erro`}>
            O nome precisa de 1 a {NOME_DE_SOM_MAX} caracteres. Vale o último nome guardado: {efeito.nome}.
          </p>
        )}
      </div>
      <CampoSeg
        rotulo="Tipo"
        opcoes={PARTES_DOS_SONS.map((qual) => ({ valor: qual, rotulo: TIPO_DO_SOM[qual], icone: qual === 'musicas' ? <IconeNota /> : <IconeOnda /> }))}
        valor={parte}
        onChange={mudarTipo}
      />
      {notaDoTipo !== null && (
        <p className="lb-sons__nota lb-sons__nota--latao" role="status">
          {notaDoTipo}
        </p>
      )}
      <CampoSel rotulo="Categoria" opcoes={opcoesDaPasta} valor={novaPasta !== null ? NOVA_PASTA : (efeito.pastaId ?? SEM_PASTA)} onChange={mudarPasta} />
      {novaPasta !== null && (
        <div className="lb-sons-editor__nova-pasta">
          <input
            className="gr-entrada"
            type="text"
            autoComplete="off"
            aria-label="Nome da nova categoria"
            maxLength={NOME_DE_SOM_MAX}
            value={novaPasta}
            onChange={(evento) => setNovaPasta(evento.currentTarget.value)}
            onKeyDown={(evento) => {
              if (evento.key !== 'Enter') return
              evento.preventDefault()
              criarPasta()
            }}
          />
          <Botao tamanho="p" onClick={criarPasta}>
            Criar categoria
          </Botao>
        </div>
      )}
      {erroDaPasta !== null && (
        <p className="lb-sons__nota lb-sons__nota--erro" role="alert">
          {erroDaPasta}
        </p>
      )}
      {/* Ouvir dá UMA passada do trecho no volume de agora (mesmo o loop: provar não liga o ambiente). Só do mestre; Parar alcança a mesa. */}
      <EditorDoTrecho key={efeito.fonte.tipo === 'arquivo' ? efeito.fonte.ref : efeito.fonte.video} efeito={efeito} carregar={carregarAudio} tocando={tocando} onOuvir={ouvir} onMudar={(trecho) => mudar({ trecho })} />
      <CampoFaixa rotulo="Volume" min={0} max={100} unidade="%" valor={Math.round(efeito.volume * 100)} onChange={mudarVolume} />
      <CampoLiga rotulo="Repetir até parar" ajuda="Para ambiente: chuva, taverna, vento. Com trecho, repete de A até B. Vale no próximo toque." ligado={efeito.loop} onChange={(loop) => mudar({ loop })} />
      <CampoSel rotulo="Tecla de atalho" opcoes={opcoesDoAtalho} valor={efeito.atalho === undefined ? SEM_ATALHO : String(efeito.atalho)} onChange={mudarAtalho} />
      {notaDoAtalho !== null && (
        <p className="lb-sons__nota lb-sons__nota--latao" role="status">
          {notaDoAtalho}
        </p>
      )}
      <CampoLiga rotulo="Favorito" ajuda="Com o filtro Favoritos ligado, no alto da parte, só eles aparecem." ligado={efeito.favorito === true} onChange={(favorito) => mudar({ favorito })} />
      {recusa !== null && (
        <p className="lb-sons__nota lb-sons__nota--erro" role="alert">
          {recusa}
        </p>
      )}
      {confirmando ? (
        <div className="lb-sons-editor__apagar" role="group" aria-label="Confirmar apagar">
          <p className="lb-sons__nota">Apagar {efeito.nome}? O botão sai de todas as aventuras.</p>
          <div className="gr-acoes">
            <Botao ref={cancelar} tamanho="p" onClick={() => setConfirmando(false)}>
              Cancelar
            </Botao>
            <Botao tamanho="p" variante="perigo" onClick={apagar}>
              Apagar
            </Botao>
          </div>
        </div>
      ) : (
        <div className="lb-sons-editor__pe">
          <Botao tamanho="p" variante="perigo" onClick={() => setConfirmando(true)}>
            <IconeDoLivro nome="lixo" />
            Apagar som…
          </Botao>
          <Botao tamanho="p" variante="primario" className="gr-empurra" onClick={onFechar}>
            Pronto
          </Botao>
        </div>
      )}
    </div>
  )
}
