import { NOME_DA_DIFICULDADE, NOME_DA_FECHADURA } from '../../lib/fechaduras/tipos'
import { NOME_DO_RESULTADO, type TentativaNaFechadura } from '../../lib/fechaduras/tentativas'
import { useTentativasNasFechadurasStore } from '../../stores/tentativasNasFechadurasStore'
import { Acoes, Botao } from '../grimorio/Botao'
import { Nota } from '../grimorio/Nota'

/**
 * O REGISTRO DAS TENTATIVAS NAS FECHADURAS, na página Jogos (PLANO das
 * fechaduras, pendência do núcleo): o aviso some em segundos; aqui fica cada
 * tentativa que o host conferiu nesta sessão, a mais nova em cima, com o
 * barulho do Arrombar, o lock pick quebrado e a senha errada.
 */

const HORA = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' })

function quem(t: TentativaNaFechadura): string {
  return t.ficha === t.jogador ? t.jogador : `${t.jogador} (${t.ficha})`
}

export function TentativasNasFechaduras() {
  const tentativas = useTentativasNasFechadurasStore((estado) => estado.tentativas)
  const limpar = useTentativasNasFechadurasStore((estado) => estado.limpar)
  return (
    <section className="mg-tentativas" aria-labelledby="mg-tentativas-titulo">
      <h3 id="mg-tentativas-titulo" className="mg-secao">
        Tentativas nas fechaduras <small>{tentativas.length}</small>
      </h3>
      {tentativas.length === 0 ? (
        <Nota>Nenhuma ainda. Quando um jogador tentar abrir uma porta com fechadura, ou um cofre ou baú com senha, a tentativa fica aqui (o aviso some; esta lista não).</Nota>
      ) : (
        <>
          <ol className="mg-tentativas__lista">
            {tentativas.map((t, i) => (
              <li key={`${t.quando}-${i}`} className="mg-tentativas__linha" data-resultado={t.resultado}>
                <span className="mg-tentativas__hora">{HORA.format(t.quando)}</span>
                <span className="mg-tentativas__quem">{quem(t)}</span>
                <span className="mg-tentativas__resultado">{NOME_DO_RESULTADO[t.resultado]}</span>
                <span className="mg-tentativas__onde">
                  {NOME_DA_FECHADURA[t.tipo]}, {NOME_DA_DIFICULDADE[t.dificuldade]} · {t.cena}
                </span>
                <span className="mg-tentativas__texto">{t.texto}</span>
              </li>
            ))}
          </ol>
          <Acoes>
            <Botao variante="fantasma" tamanho="p" onClick={limpar}>
              Limpar a lista
            </Botao>
          </Acoes>
        </>
      )}
    </section>
  )
}
