# Documento com foto ao lado

Protótipo de 07/12/2026 para o pedido do dono: "nos documentos eu gostaria que desse a opção de adicionar tipo uma imagem ao lado no estilo fotografia [...] em preto e branco e em cores". A referência é uma pilha de fotos antigas, com borda branca larga, beira picotada em ondinhas, papel creme gasto e fotos tortas.

- Protótipo: `prototipo.html` (avulso, sem rede, sem armazenamento; as fotos de exemplo são SVG). Abra pelo navegador e use as três abas: Leitura do jogador, Ficha do mestre e Tela estreita.
- Provas de layout em `provas/`:
  - `1280-leitura-pb-e-cores.png`: os três papéis (Com alfinete, Carta, Pergaminho), em preto e branco e em cores;
  - `1280-ficha-do-mestre.png`: a seção nova no editor;
  - `720-leitura-aberta.png`: a leitura aberta numa janela de 720 px, com a foto em cima do papel.

## Decisões

| Ponto | Escolha | Por quê |
| --- | --- | --- |
| Quantas fotos | Uma por documento, igual em todas as páginas | O pedido fala de "uma imagem ao lado"; a foto é do documento, não da página |
| Como fica presa | Clipe de metal no canto de cima, perto do papel | Cantoneira é coisa de álbum; clipe é o que prende uma foto a um cartaz, carta ou relatório |
| Visual | Borda creme larga, beira picotada, manchas leves, um canto vincado, sombra | É o que a referência mostra |
| Cor | Preto e branco (padrão) ou Cores | O dono pediu os dois. O P&B leva um toque de sépia; o Cores fica dessaturado e quente, para parecer foto revelada e não print de tela |
| Lado | Esquerda ou direita, padrão direita | Na direita a foto não atrapalha o começo da leitura; na esquerda serve a dossiê e ficha de procurado |
| Legenda | Opcional, à mão, na borda de baixo, até 48 letras, no máximo 2 linhas | É o que se escreve atrás ou embaixo de uma foto velha. Vazia = sem legenda |
| Giro | Pequeno, sorteado pelo id do documento | Cada documento tem o seu giro e ele não muda entre aberturas nem entre mestre e jogador |
| Tamanho | 232 px de largura; a imagem fica entre 120 e 280 px de altura, recortada com `object-fit: cover` | Foto vertical ou horizontal cabe sem esticar o papel |
| Tela estreita | Abaixo de cerca de 820 px livres na área de leitura, a foto sobe para cima do papel, no mesmo canto, menor (196 px), com o clipe na borda de baixo | Embaixo, num papel comprido, a foto só aparece no fim e a pista passa batido. Em cima, ela só encosta na margem do papel, antes do título |
| Prévia do mestre | Mesmo arranjo da tela estreita | A coluna do livro é estreita |
| Movimento | Nenhum novo | A foto chega junto com o papel, que já tem a sua entrada. Por isso `animate` e `review-animations` não rodaram |
| Tirar a foto | Age na hora, sem pergunta | Como o resto da ficha, que grava sem Salvar. A foto continua na pasta de mídia, então escolher de novo é rápido |
| Trocar a foto | Mantém cor, lado e legenda | Quem troca a imagem quase sempre quer manter o resto |

## O que a construção precisa mudar no app

1. **`client/src/documentos/tipos.ts`**
   - `CORES_DA_FOTO = ['pb', 'cores'] as const`, `LADOS_DA_FOTO = ['esquerda', 'direita'] as const` e `LEGENDA_DA_FOTO_MAX = 48`;
   - `interface FotoDoDocumento { imagem: string; cor: CorDaFoto; lado: LadoDaFoto; legenda: string }`, em que `imagem` guarda `midia:<id>` como as outras imagens;
   - `ExtrasDoDocumento.foto: FotoDoDocumento | null`, com `foto: null` em `extrasPadrao()`.
2. **`client/src/documentos/leitor.ts`, em `lerExtras`**: ler `foto`. Se a imagem não for uma referência válida (`imagemLida`), a foto vira `null`. Cor ou lado desconhecido volta ao padrão. A legenda é cortada em 48 letras.
3. **`client/src/documentos/resolver.ts`, em `extrasNoFio` (por volta da linha 123)**: incluir `foto` por lista branca (imagem resolvida para a URL da sala, mais `cor`, `lado` e `legenda`). Foto cuja imagem não resolve não vai ao jogador. O protocolo herda o campo sozinho por `lerExtrasDoFio` (`client/src/net/protocoloDoDocumento.ts`), então `protocol.ts` não muda.
4. **`client/src/documentos/Papel.tsx` e `Papel.css`**
   - A foto entra como irmã do `article.papel`, dentro de `.folha`, e não dentro do papel: o `clip-path` do papel recortado cortaria a foto.
   - `.folha--recortada` aplica `drop-shadow` à folha inteira, então o papel precisa de um wrapper próprio para a sombra; senão a foto ganha sombra dupla.
   - A beira picotada é uma `mask` CSS (retângulo interno mais fileiras de meias-elipses com `radial-gradient(closest-side ...)` e `round`). A sombra da foto é um `filter: drop-shadow` no wrapper sem máscara. Copie do protótipo o bloco `.foto` inteiro (`__corpo`, `__papel`, `__imagem`, `__tom`, `__grao`, `__fibra`, `__manchas`, `__legenda`, `__clipe`), o filtro de cada cor e o `CLIPE_SVG`.
   - O empilhamento estreito é uma container query (`container: leitura / inline-size`), que no app vai em `.pp-leitura` (`client/src/player/PlayerDocumentos.css`), com a regra `@container leitura (max-width: 819px)`.
   - No `tamanho="previa"` a foto fica sempre empilhada.
   - Imagem que falha ao carregar (`onError`) esconde a foto inteira, e não deixa uma moldura vazia.
   - `ETAPAS_DO_AQUECIMENTO` (o `<Papel>` em `Papel.tsx:499`) ganha uma etapa com foto, para a máscara e o filtro compilarem antes da primeira abertura.
5. **Editor, `client/src/components/documentos/FichaDoDocumento.tsx`**: uma seção nova, "Foto ao lado (opcional)", logo depois de Papel. Ela tem:
   - estado vazio com uma frase e "Escolher a foto";
   - com foto: miniatura, "Trocar a foto" e "Tirar a foto";
   - "Cor da foto" e "Lado do papel" com `CampoSeg`;
   - "Legenda à mão" com `CampoTexto` e `maxLength` 48.

   Os padrões já existem em `SecaoDosExtras.tsx`. Para escolher a imagem, use `escolherImagemDoDocumento()`.
6. **Teto de tamanho e frases**: `escolherImagemDoDocumento` passa por `escolherImagemDoItem`, que tem teto de 2 MB e frases que falam "do item" (`client/src/lib/imagemDoItem.ts:17-23`). Foto de celular passa de 2 MB com facilidade. Proposta: teto de 12 MB na entrada (a imagem é reduzida a WebP de até 1200 px de qualquer jeito) e frases próprias, as mesmas do protótipo:
   - "Essa imagem não é PNG, JPG, WebP nem GIF."
   - "Essa foto passa de 12 MB. Escolha uma menor."
   - "Não deu para abrir essa imagem. Escolha outra."
7. **`client/src/components/documentos/exemplosDoDocumento.ts`, em `comExemplo` (por volta da linha 145)**: hoje monta os extras do zero; precisa preservar `documento.extras.foto`, senão aplicar um exemplo apaga a foto.
8. **Versão do documento**: `VERSAO_DO_DOCUMENTO` de 1 para 2, sem migração (documento sem `foto` lê como `null`). Risco: um app antigo que abrir e gravar um documento novo descarta `extras.foto` em silêncio. Sugestão: o app antigo não grava por cima de documento de versão maior que a sua, ou pelo menos avisa.
9. **Site (`client/src/lobby-site/telas/PainelDocumentos.tsx`)**: nada muda. O site só lista título e papel e não recebe o conteúdo.

## Dado entre telas

- A foto aparece na leitura do jogador (todas as páginas) e na prévia da ficha do mestre.
- Ela não aparece no pino do mapa, na lista de documentos da ficha nem no site. Nenhum desses mostra conteúdo hoje.

## Construção (07/12/2026)

Aprovado pelo dono ("Gostei, pode aplicar"). O que entrou no app, e onde fugiu da lista de cima:

- **Tipos e leitura**: `FotoDoDocumento` e `ExtrasDoDocumento.foto` em `client/src/documentos/tipos.ts`; `lerFoto` em `leitor.ts` (sem `midia:` válida, sem foto; cor e lado desconhecidos, o padrão; legenda aparada e cortada em 48); `fotoNoFio` em `resolver.ts`. A imagem vai ao jogador como `midia:<id>`, igual à do brasão, e ele a resolve no endereço da sala (não há URL no fio).
- **Desenho**: `client/src/documentos/FotoAoLado.tsx` e `FotoAoLado.css` (o bloco `.foto` do protótipo). No `Papel.tsx` a foto é irmã do papel; com foto, o papel ganha o wrapper `.folha__papel`, que leva a sombra do recorte. Sem foto o HTML do papel é o mesmo de antes. O container `leitura` está em `.pp-leitura` (`PlayerDocumentos.css`). O aquecimento ganhou duas etapas, uma em preto e branco e uma em cores, com uma imagem embutida.
- **Escolher a foto**: um campo de arquivo escondido atrás do botão, como no protótipo (e como a imagem do token da Invocação). Não passa pelo diálogo do Tauri de `escolherImagemDoDocumento`. A redução é a mesma (WebP de até 1200 px, `midia:<id>`), em `fotoDoArquivo` (`components/documentos/imagemDoDocumento.ts`), com o teto de 12 MB e as três frases do protótipo.
- **Versão**: `VERSAO_DO_DOCUMENTO` = 2, sem migração.
- **A margem do lado da foto** (auditoria de 07/12/2026): a foto entra 38 px no papel e, presa pelo clipe, pende para dentro dele, e o fim da assinatura "Tomás" da Carta sumia embaixo dela. A foto continua no lugar do protótipo; o papel é que ganha 72 px de margem do lado dela (`--folga-da-foto-*` no `FotoAoLado.css`, com `max` no `Papel.css`, e o diário à esquerda fica nos 86 px dele). Na tela estreita a margem volta à do papel. Medido com a foto em retrato, a mais alta: em Carta, Com alfinete e Pergaminho, dos dois lados, ficam de 10 a 14 px entre a foto e o texto.

### O que o app publicado (0.6.28) faz com um documento versão 2

O código de documentos da tag `v0.6.28` é igual ao da main antes desta construção (`git diff v0.6.28 2e1c2efab -- client/src/documentos` vazio).

- **Lê**: `lerDocumento` mantém a versão 2 (não rebaixa) e monta os extras por lista branca, então a foto some da memória dele.
- **Grava**: grava a lista inteira. Se o índice estivesse na versão 1, a primeira edição de qualquer documento apagaria todas as fotos, sem aviso.
- **A guarda que já existia**: índice de versão maior que 1 abre só para ler, com o aviso "Os seus documentos foram gravados por uma versão mais nova do app. Dá para ler e pôr no mapa, mas não para mudá-los: atualize o app." Nada é gravado por cima.
- **A guarda nova, deste lado** (`serializarBiblioteca`): o índice sai na versão 2 sempre que algum documento tem foto, e na 1 quando nenhum tem. Com foto, a 0.6.28 recusa gravar e avisa. Sem foto, ela edita como sempre, porque não há nada a perder.
- **Na LAN**: um jogador com a 0.6.28 lê o documento sem a foto (`lerExtrasDoFio` usa o mesmo leitor). Ele só não vê a foto, e nada se perde: o host é quem guarda.

### O site e a nuvem

Nada muda nos dois, e a busca mostra por quê:

- **O site**: `lobby-site/telas/PainelDocumentos.tsx` só importa os tipos `DocumentoNaFicha` e `PapelDoDocumento` e não desenha o `Papel`.
- **A nuvem**: em `lobby/nuvem` nenhum arquivo cita documento. A ficha leva para a nuvem só a lista (`lib/nuvem/caminho.ts`, `lerDocumentoNaFicha`, só metadados), e o `Documento` com a foto mora só no app do mestre.

## Ponto para o dono

O papel "Imagem própria" e a imagem de uma página já existem e são outra coisa: trocam o fundo do papel, ou põem uma imagem dentro do texto. A foto ao lado é um objeto preso por fora do papel. Vale mostrar os dois juntos ao dono para ele confirmar que não quer um no lugar do outro.
