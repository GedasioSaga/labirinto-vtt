# Nenhuma noite se perde (0.6.40)

O /goal literal está no topo de `PEDIDOS.md` (13/12/2026). Este arquivo é o plano geral, as decisões e o contrato entre as partes. Os detalhes moram em:

- `VOLTAR-NO-TEMPO.md`: itens 2 e 3 (pontos da campanha e Google Drive);
- `TELA-INTEIRA.md`: item 5;
- `PROVAS-E-MEDIDAS.md`: itens 1, 4 e 6.

## Decisões do Claude

1. **Mapa criado depois do ponto fica.** Restaurar não apaga nada que o ponto não conhece. Ele aparece em "Fora das pastas".
2. **Ficha de jogador criada depois do ponto fica**, porque está no Lobby. A tela avisa.
3. **Sala aberta: a volta é recusada** e a tela pede para fechar a sala. O programa não derruba os jogadores sozinho.
4. **O Prelúdio fica fora do ponto**: ele já tem a cópia dele no Drive.
5. **Contas dos jogadores ficam fora do ponto**: têm credencial, não vão ao Drive e não voltam no tempo.
6. **A volta acontece na abertura do app.** O app guarda o estado de agora, anota a intenção, reinicia e troca os arquivos antes de qualquer janela ler o disco. Trocar com o app vivo deixaria dezenas de partes em memória gravarem o estado novo por cima.
7. **Imagem de mapa apagado vai para uma lixeira**, e não some na hora. Sem isso, voltar um mapa apagado devolveria o mapa sem as imagens. Ela sai sozinha quando nenhum ponto guardado precisa mais dela e já se passaram 7 dias, e não conta nos 500 MB.
8. **Pelo Drive voltam os mapas sem as imagens**, se o PC inteiro se perder. É consequência do "sem imagens" do pedido.
9. **A lista do que entra num ponto mora em `desktop/src-tauri/src/pontos/escopo.json`.** O Rust embute o arquivo, e o teste da campanha lê o mesmo. Arquivo novo que a campanha passe a gravar e não esteja classificado deixa o teste vermelho.

10. **Na limpeza, o dia vira às 6h da manhã de Brasília**, não à meia-noite: a sessão que atravessa a madrugada conta como uma noite só.
11. **Dois Labirintos abertos**: o segundo não cria ponto nem volta no tempo, e a tela da volta pede para fechar o outro antes.
12. **Pasta de mapas que é atalho para outro disco** fica fora do ponto, com aviso na tela. Seguir o atalho gravaria fora da pasta do programa.
13. **`sem_espaco`, `mudando`, `teto` e `vazio` chegam como erro, não como aviso.** O Salvar vale do mesmo jeito: quem pede o ponto engole esses quatro e mostra um aviso por sessão.

## Contrato dos comandos (Rust para TypeScript)

Só a janela `main` chama. Erro: `{ codigo, mensagem }`, com a mensagem já em português para a tela. Campos em camelCase.

```ts
type MotivoDoPonto = 'salvar' | 'abrir' | 'antes-de-restaurar'

/** Um ponto na lista. `id` ordena igual à hora (`2026-12-14T01-30-05-123Z`). */
interface Ponto {
  id: string
  quando: number          // ms desde 1970, UTC
  motivo: MotivoDoPonto
  arquivos: number
  bytes: number           // soma do conteúdo citado
  mudaram: number | null  // arquivos diferentes do ponto anterior; null = é o primeiro
}

pontos_criar({ motivo }): {
  ponto: Ponto
  criado: boolean         // false = nada mudou desde o último, e `ponto` é o último
  avisos: string[]
}
// 'antes-de-restaurar' só devolve o último quando ele também é um 'antes-de-restaurar':
// um ponto comum igual sairia na limpeza depois da volta, com o estado de antes.

pontos_listar(): {
  pontos: Ponto[]         // do mais novo para o mais velho
  bytes: number           // o que os objetos ocupam no disco
  bytesDaLixeira: number
}

pontos_ler({ id, caminho }): string | null       // texto de um arquivo do ponto; null = o ponto não tem
pontos_preparar_volta({ id, guardadoId }): { arquivos: number }
// confere manifesto e todos os objetos dos dois pontos e só então grava a intenção
pontos_desistir_da_volta(): void                 // apaga a intenção, se o reinício não aconteceu
pontos_volta_marcada(): boolean                  // true = há volta marcada ou no meio; só olha o disco, sem esperar ninguém

pontos_ultima_volta(): {
  id: string
  quando: number          // data do ponto
  guardadoId: string
  estado: 'voltou' | 'desfeita'
  avisos: string[]
} | null                                          // entregue uma vez só

pontos_por_na_lixeira({ caminho }): void          // caminho relativo a <appData>, com '/'

// onda 2
pontos_enviar(): { enviados: number, bytesEnviados: number, avisos: string[] }
pontos_no_drive(): Array<{ driveId: string, id: string, quando: number, motivo: MotivoDoPonto, arquivos: number, bytes: number }>
pontos_trazer({ driveId }): { id: string }        // baixa, confere os hashes e põe na lista local
```

## Ordem do trabalho

No máximo 3 escritores por vez, sem arquivo em comum, 1 só em Rust. Tudo na main, commit só dos próprios caminhos.

| Onda | Quem | O quê |
|---|---|---|
| 0 (com a suíte da 0.6.39 rodando) | 1 escritor de Rust | fatia A escrita sem compilar. Nada em `client/` |
| 1 | Rust, Lobby, Disco e gatilhos | fatias A (compilar e testar), B e C de `VOLTAR-NO-TEMPO.md` |
| 1 | thread principal | build de prova da 0.6.39 com outro identificador, e as 4 provas por cliques |
| 2 | Drive, Tela, Tela inteira | fatias A2 e D, e as fatias de `TELA-INTEIRA.md` |
| 3 | 1 escritor | erros em arquivo, e o que as 4 provas reprovarem |
| 4 | provas e medidas | roteiro por cliques na cópia, medidas do item 6, suíte completa, 0.6.40 montada |

## Critério de pronto

Cada item do /goal com a saída mostrada na conversa, `HANDOFF.md` em dia, e a 0.6.40 montada sem publicar.

## Fechamento

Cumprido em 14/12/2026 às 06h17, dentro da primeira noite.

| Item | Pedido | Resultado |
|---|---|---|
| 1 | 4 situações por cliques na 0.6.39 | 7 de 7 passos |
| 2 | restaurar igual em até 1 min | 5,5 s, 72 arquivos por hash, 0 diferentes |
| 2 | Salvar do maior mapa: até 0,2 s a mais | mediana de 466 ms para 447 ms |
| 2 | pontos até 500 MB, sem imagens | teto de 500 MB, só `.json` |
| 3 | Drive simulado | 12 testes |
| 4 | erro em arquivo, com data e hora | provocado na janela do mestre e na da batalha |
| 5 | tela inteira de 51 para até 18 | 0 em 140 passos |
| 6 | só medir | tabela no `HANDOFF.md` |

A 0.6.40 foi publicada em 14/12 às 07h38, com o "pode publicar" do dono. O que ficou de fora e os achados sem conserto estão no `HANDOFF.md`, em "Achados pequenos". O maior deles é a memória do programa no Windows, que sobe na luta: de 1.536 para 2.060 MB em 30 minutos, num ritmo que vai caindo.
