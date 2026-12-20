/**
 * O JOGADOR-LEITOR AO VIVO (plano 10 do esgoto, seção 7): abre o esgoto grande no arreio (`arreio.ts`) e fica ouvindo
 * gestos de texto em http://127.0.0.1:<porta>/, um por chamada, em fila. A resposta é só o que a ficha recebeu.
 *
 *   cd client; $env:LAB_PORTA='1472'; $env:PW_WORKERS='1'; $env:LAB_JOGADOR_LEITOR='1'
 *   rtk proxy npx playwright test e2e/esgoto/jogador-leitor/jogar.spec.ts --reporter=line
 *
 * O `rtk proxy` é obrigatório: sem ele o rtk troca o reporter por json e a linha "[jogador-leitor] pronto" nunca
 * aparece no log. `LAB_PORTA` dá ao vite uma porta própria (a 1420 costuma estar com outro teste); `LAB_ARREIO_PASTA`
 * aponta uma cópia congelada do mapa. Se o log não estiver à mão, "pronto" = a porta 4791 responder ao GET.
 * Se a página do mestre cair (fechada, travada, fora da mesa), cada gesto devolve "A MESA CAIU: <motivo>", o registro
 * grava `mestre: "caiu: …"` e o console avisa; nada do que vier depois disso vale como jogo.
 *
 * Quando o console disser "pronto", em outro terminal:
 *   curl.exe -s http://127.0.0.1:4791/                                (COMO JOGAR e a primeira vista)
 *   curl.exe -s --data-binary "andar norte 3" http://127.0.0.1:4791/  (um gesto; a resposta é o que ela recebeu)
 *   curl.exe -s --data-binary "fim" http://127.0.0.1:4791/            (termina a sessão e fecha o app)
 * Variáveis: LAB_ARREIO_PORTA (4791), LAB_ARREIO_REGISTRO (o arquivo do registro; padrão em %TEMP%\jogador-leitor),
 * LAB_ARREIO_SEMENTE (1, o dado do mestre-robô), LAB_ARREIO_MINUTOS (180: sem gesto por tanto tempo, a sessão fecha),
 * LAB_ARREIO_VITE=solto (o HMR do vite chega às páginas; só para reproduzir a queda de 20/12, ver `vigiaDoMestre.ts`).
 * Cada linha do registro leva também `eventosDoMestre` (erro, console, navegação, pedido que falhou, o vite segurado),
 * `maiorTarefaLongaMs`, `avisoDoMestre` (ocupado, noutra tela) e `fotoDoMestre` (o print, ao lado do registro).
 */
import { test } from '@playwright/test'
import { createServer } from 'node:http'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { abrirArreio, discoDoEsgoto } from './arreio'
import { lerGesto } from './gestos'

/** A pasta do mapa (map.json + adventure.json). `LAB_ARREIO_PASTA` aponta uma cópia congelada, para o construtor seguir editando o mapa do repo. */
const GRANDE = process.env.LAB_ARREIO_PASTA ?? resolve(dirname(fileURLToPath(import.meta.url)), '../../../../docs/design/esgoto-grande/grande')
const TEMP = (process.env.TEMP ?? process.env.TMP ?? '.').replace(/[\\/]+$/, '')

/** Junta os pedaços do corpo do pedido. */
function juntar(pedacos: Uint8Array[]): Uint8Array {
  const tudo = new Uint8Array(pedacos.reduce((s, p) => s + p.length, 0))
  let i = 0
  for (const p of pedacos) (tudo.set(p, i), (i += p.length))
  return tudo
}

/**
 * O gesto em texto. O curl do Windows manda o argumento na página de código do sistema (o "até" do Git Bash chegou
 * torto, medido em 20/12): o que não é UTF-8 válido é lido como Windows-1252. Sem acento também vale ("andar ate p2").
 */
function textoDoCorpo(bytes: Uint8Array): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    return new TextDecoder('windows-1252').decode(bytes)
  }
}

test('jogador-leitor: o laço de texto do esgoto grande', async ({ page: mestre, browser, baseURL }) => {
  test.skip(process.env.LAB_JOGADOR_LEITOR !== '1', 'só com LAB_JOGADOR_LEITOR=1')
  const minutos = Number(process.env.LAB_ARREIO_MINUTOS ?? '180')
  const porta = Number(process.env.LAB_ARREIO_PORTA ?? '4791')
  test.setTimeout((minutos + 15) * 60_000)
  if (baseURL === undefined) throw new Error('sem baseURL')
  const registro = process.env.LAB_ARREIO_REGISTRO ?? `${TEMP}/jogador-leitor/registro-${Date.now()}.jsonl`
  const arreio = await abrirArreio({ mestre, browser, baseURL, disco: discoDoEsgoto(GRANDE), aventura: 'Esgoto: o grande', codigo: 'LEITOR', registro, semente: Number(process.env.LAB_ARREIO_SEMENTE ?? '1'), soltarOVite: process.env.LAB_ARREIO_VITE === 'solto' })

  let fila: Promise<void> = Promise.resolve()
  let ultimoGesto = Date.now()
  let acabar: () => void = () => undefined
  const fim = new Promise<void>((pronto) => (acabar = pronto))
  const servidor = createServer((pedido, resposta) => {
    const pedacos: Uint8Array[] = []
    pedido.on('data', (p) => pedacos.push(p))
    pedido.on('end', () => {
      const gesto = textoDoCorpo(juntar(pedacos)).trim()
      fila = fila
        .then(async () => {
          ultimoGesto = Date.now()
          const saida = gesto === '' ? arreio.boasVindas() : await arreio.executar(gesto)
          resposta.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' })
          resposta.end(`${saida}\n`)
          if (lerGesto(gesto).tipo === 'fim') acabar()
        })
        .catch((erro: unknown) => {
          resposta.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' })
          resposta.end(`O arreio falhou neste gesto: ${erro instanceof Error ? erro.message : String(erro)}\n`)
        })
    })
  })
  servidor.on('error', (erro) => {
    console.log(`[jogador-leitor] a porta ${porta} não abriu: ${erro.message}`)
    acabar()
  })
  servidor.listen(porta, '127.0.0.1', () => console.log(`[jogador-leitor] pronto em http://127.0.0.1:${porta}/ ; registro em ${registro}`))
  const vigia = setInterval(() => {
    if (Date.now() - ultimoGesto > minutos * 60_000) acabar()
  }, 30_000)
  await fim
  clearInterval(vigia)
  await new Promise<void>((fechou) => servidor.close(() => fechou()))
  await arreio.fechar()
})
