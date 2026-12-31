# loja: a vitrine desenhada, igual no mestre e na jogadora

Baixa só quando alguém abre uma loja (`lazy` em `doApp/lojaNoEditor.tsx` e em `player/pagina/telasPorCima.tsx`). Nada daqui importa `net/`: a jogadora recebe a vitrine pronta e devolve intenção; o mestre muda o mapa pela store.

- `usePalco.ts` monta o palco num elemento e o fecha ao sair. O palco é imperativo de propósito: é o mesmo código do protótipo aprovado em 30/12/2026, e refaz só o que mudou (`trocar`, pela chave). O React escreve os painéis em volta.
- `palco/palco.ts`: a cena, o balcão, a bandeja, a sineta, a vela, a balança, a etiqueta, o bilhete e o carimbo. Mede numa régua de 1080 de altura (`escala()`, `ponto(e)`).
- `palco/vitrine.ts`: as prateleiras, as páginas, os nichos e onde uma coisa solta cai (`ondeCai`, `mostrarFresta`). A conta dos lugares é de `regras/loja/grade.ts`.
- `palco/fotos.ts` e `palco/pintor.worker.ts`: toda imagem é pintada no tamanho em que aparece, num Worker, e guardada. A imagem do mestre vem por endereço (`useImagemDaMesa`), nunca embutida. Sem Worker (jsdom) o palco funciona sem foto.
- `palco/som.ts` e `palco/sons.ts`: os sons são feitos no Worker, em WAV, e tocados por elemento de áudio. O endereço de um som só se solta quando ele acaba, mesmo com a loja já fechada (`som.test.ts`). Sem `AudioContext`: criar um na linha principal é o suspeito da travada única do protótipo.
- `palco/arrasto.ts`: o arrastar da tela do mestre. O que vai no gesto é a `Carga` de `components/loja/tipos.ts`.
- `arte/`: a pintura por código dos 11 lugares, das coisas sem imagem e da balança.
- `jogadora/TelaDela.tsx`: a tela dela inteira, com a barra de cima do protótipo (o nome, vitrine ou lista, o som). Com `soLer` é a mesma tela, parada, em "Ver a tela dela" do mestre.
- `jogadora/Caderno.tsx`: o caderno dela (a conta que deve, as encomendas, o que vendeu hoje e a palavra baixinha). O botão só existe quando há o que ler nele (`temCaderno`).
- `jogadora/TelaDoLeilao.tsx`: a peça no martelo, por cima da loja ou do mapa, num palco próprio. Quem a põe na página é `player/loja/LeilaoNaPagina.tsx`; recolhida, vira uma pílula. A vela anda no palco dez vezes por segundo, sem passar pelo React.
- `casa.css`: as regras da casa na tela do mestre, o caderno e o leilão. Vem depois da `loja.css`.
- `modelos/modelosSalvos.ts`: as lojas que o mestre guardou para usar em outra cena (até 20), no disco dele.
- `loja.css`: tudo debaixo de `.lj`. Cor e letra saem das variáveis do programa. O `.lj` não protege do caminho contrário: uma classe sem prefixo de outro CSS vale aqui dentro (a `.foto` dos documentos cobria a carta de perto; por isso aqui ela é `.foto-da-coisa`). Antes de dar nome a uma classe nova, procure o nome no resto do `src`.

A tela do mestre mora em `components/loja/`; as regras, em `regras/loja/`; a sessão, em `net/sessao/lojaNaSessao.ts`.

Provas: `regras/loja/loja.robo.test.ts`, `net/hostSession.vitrine.test.ts`, `components/loja/TelaDaLoja.test.tsx`, `jogadora/caderno.test.tsx` e a jornada `e2e/task-jornada-loja-vitrine.spec.ts`.
