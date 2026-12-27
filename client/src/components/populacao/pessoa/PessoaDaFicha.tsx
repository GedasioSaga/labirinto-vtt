/**
 * QUEM É ESTA FICHA (População, fatia 3): a pessoa do censo que o "Falo com aquele ali" encontrou. Nome, ofício, casa, quando falaram e o que
 * ela lembra do grupo, com o campo do que vai lembrar desta sessão. Só do mestre: nada daqui vai ao jogador. O nome é derivado na hora do
 * censo; trocar o nome da ficha não troca o da pessoa.
 */
import { useId, useState } from 'react'
import { lembrancas, memoriaDaSessao, pessoaDoCenso } from '../../../regras/populacao/censo'
import { MORADOR_COM_MEMORIA } from '../../../regras/populacao/chaveDaMemoria'
import { sessaoDaCampanha } from '../../../stores/aventura/seletores'
import { useAdventureStore } from '../../../stores/adventureStore'
import { useMapStore } from '../../../stores/mapStore'
import type { Token } from '../../../types/map'
import { type CensoDaFicha, LETRAS_DA_MEMORIA } from '../../../types/populacao'
import { Acoes, Botao } from '../../grimorio/Botao'
import { CampoTexto } from '../../grimorio/CampoTexto'
import './pessoaDaFicha.css'
import * as P from './rotulosDaPessoa'

export function PessoaDaFicha({ token }: { token: Token }) {
  return MORADOR_COM_MEMORIA && token.censo !== undefined ? <Pessoa censo={token.censo} tokenId={token.id} /> : null
}

/** O censo junta os espaços ao guardar: o rascunho segura o espaço que o mestre acabou de digitar. O desfazer da população vence o rascunho. */
function OQueVaiLembrar({ guardada, onEscrever }: { guardada: string; onEscrever: (texto: string) => void }) {
  const [rascunho, setRascunho] = useState(guardada)
  const valor = rascunho.replace(/\s+/g, ' ').trim() === guardada ? rascunho : guardada
  return (
    <CampoTexto
      rotulo={P.O_QUE_VAI_LEMBRAR}
      multilinha
      maxLength={LETRAS_DA_MEMORIA}
      placeholder={P.EXEMPLO_DA_MEMORIA}
      valor={valor}
      onChange={(texto) => {
        setRascunho(texto)
        onEscrever(texto)
      }}
    />
  )
}

function Pessoa({ censo, tokenId }: { censo: CensoDaFicha; tokenId: string }) {
  const tituloId = useId()
  const dicaId = useId()
  const cidade = useAdventureStore((s) => s.adventure?.populacao?.cidades.find((c) => c.semente === censo.semente && c.zonas.some((z) => z.id === censo.zona)))
  const sessao = useAdventureStore(sessaoDaCampanha)
  const daLoja = useMapStore((s) => s.map.moradia?.lojas?.some((l) => l.ficha === tokenId) === true)
  const zona = cidade?.zonas.find((z) => z.id === censo.zona)
  // A cidade ou a zona saiu da campanha: não há mais quem lembre.
  if (cidade === undefined || zona === undefined || sessao === null) return null
  const endereco = { zona: censo.zona, n: censo.n }
  const pessoa = pessoaDoCenso(cidade, zona, censo.n)
  const consultado = cidade.consultados.find((c) => c.zona === censo.zona && c.n === censo.n)
  const { consultarPessoa, lembrarPessoa, esquecerPessoa } = useAdventureStore.getState()
  const antes = lembrancas(cidade, endereco, sessao)
  const escrever = (texto: string): void => {
    // Escrever hoje já diz que falaram hoje.
    if (consultado?.vista !== sessao) consultarPessoa(cidade.id, endereco)
    lembrarPessoa(cidade.id, endereco, texto, `memoria:${pessoa.id}`)
  }
  return (
    <section className="lb-pessoa" aria-labelledby={tituloId}>
      <h4 className="lb-pessoa__nome" id={tituloId}>
        <span className="lb-pessoa__quem">{P.TITULO}</span>
        {pessoa.nome}
      </h4>
      <p className="lb-pessoa__linha">{P.oficioEIdade(pessoa.oficio, pessoa.idade)}</p>
      <p className="lb-pessoa__linha">{P.mora(pessoa.casa)}</p>
      <p className="lb-pessoa__linha">{P.jeitoDela(pessoa.traco)}</p>
      {daLoja && <p className="lb-pessoa__linha">{P.CUIDA_DA_LOJA}</p>}
      {consultado === undefined ? (
        <>
          <p className="gr-nota">{P.FORA_DO_CENSO}</p>
          <Acoes>
            <Botao tamanho="p" onClick={() => consultarPessoa(cidade.id, endereco)}>
              {P.VOLTAR_AO_CENSO}
            </Botao>
          </Acoes>
        </>
      ) : (
        <>
          <p className="lb-pessoa__linha lb-pessoa__quando">{P.quandoFalaram(consultado.desde, consultado.vista)}</p>
          {antes.length === 0 ? (
            <p className="gr-nota">{P.NADA_AINDA}</p>
          ) : (
            <ul className="lb-pessoa__lembra" aria-label={P.LEMBRA}>
              {antes.map((m) => (
                <li key={m.sessao}>
                  <b>{P.LEMBRA}:</b> {P.lembranca(m.texto, m.sessao)}
                </li>
              ))}
            </ul>
          )}
          <OQueVaiLembrar key={`${pessoa.id}:${sessao}`} guardada={memoriaDaSessao(cidade, endereco, sessao)} onEscrever={escrever} />
          <Acoes>
            {consultado.vista !== sessao && (
              <Botao variante="latao" tamanho="p" onClick={() => consultarPessoa(cidade.id, endereco)}>
                {P.FALAMOS_HOJE}
              </Botao>
            )}
            <Botao variante="fantasma" tamanho="p" aria-describedby={dicaId} onClick={() => esquecerPessoa(cidade.id, endereco)}>
              {P.TIRAR_DO_CENSO}
            </Botao>
          </Acoes>
          <p className="gr-nota" id={dicaId}>
            {P.DICA_DO_TIRAR}
          </p>
        </>
      )}
      <p className="gr-nota">{P.SO_VOCE}</p>
    </section>
  )
}
