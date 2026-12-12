use super::*;
use serde_json::json;
use std::path::Path;
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::TcpListener;

use super::http::{enviar_com_prazo, erro_http, json_da_resposta};
use super::midia::gravar_imagem_baixada;
use super::rotas::{Metodo, Rota};
use super::video::{PEDACO_DO_VIDEO_NA_NUVEM, PRAZO_DO_PEDACO};
use crate::net::media::TipoDeMidia;

type Resultado = Result<(), Box<dyn std::error::Error>>;

/// Credencial inventada, na forma do Cloudflare (32 + `.access`, 64).
const CLIENT_ID: &str = "0123456789abcdef0123456789abcdef.access";
const CLIENT_SECRET: &str = "fedcba9876543210fedcba9876543210fedcba9876543210fedcba9876543210";
const PNG_MINIMO: &[u8] = b"\x89PNG\r\n\x1a\n\x00\x00\x00\x0dIHDR";

fn credencial() -> Credencial {
    Credencial {
        client_id: CLIENT_ID.to_owned(),
        client_secret: CLIENT_SECRET.to_owned(),
    }
}

fn ponte_local(base: String, tempo: Duration) -> Result<Ponte, ErroNuvem> {
    Ponte::nova(base, tempo, false)
}

fn pedido(valor: Value) -> Result<(Rota, Option<Value>), Box<dyn std::error::Error>> {
    let pedido: PedidoNuvem = serde_json::from_value(valor)?;
    pedido.validar().map_err(|e| e.mensagem.into())
}

fn codigo_do_pedido(valor: Value) -> Result<&'static str, Box<dyn std::error::Error>> {
    let pedido: PedidoNuvem = serde_json::from_value(valor)?;
    match pedido.validar() {
        Ok(_) => Err("o pedido devia ser recusado".into()),
        Err(erro) => Ok(erro.codigo),
    }
}

struct Recebido {
    linha: String,
    cabecalhos: Vec<(String, String)>,
    corpo: Vec<u8>,
}

impl Recebido {
    fn cabecalho(&self, nome: &str) -> Option<&str> {
        self.cabecalhos
            .iter()
            .find(|(n, _)| n == nome)
            .map(|(_, v)| v.as_str())
    }
}

/// Servidor HTTP/1.1 de UM pedido em 127.0.0.1: guarda o que chegou e
/// responde `resposta` crua.
async fn servidor_falso(
    resposta: Vec<u8>,
) -> Result<(String, tokio::task::JoinHandle<std::io::Result<Recebido>>), std::io::Error> {
    let ouvinte = TcpListener::bind("127.0.0.1:0").await?;
    let base = format!("http://{}", ouvinte.local_addr()?);
    let tarefa = tokio::spawn(async move {
        let (mut conexao, _) = ouvinte.accept().await?;
        let mut lido = Vec::new();
        let mut buffer = [0u8; 4096];
        let fim_da_cabeca = loop {
            let n = conexao.read(&mut buffer).await?;
            if n == 0 {
                return Err(std::io::Error::new(
                    std::io::ErrorKind::UnexpectedEof,
                    "pedido sem cabeçalho completo",
                ));
            }
            lido.extend_from_slice(&buffer[..n]);
            if let Some(pos) = lido.windows(4).position(|j| j == b"\r\n\r\n") {
                break pos;
            }
        };
        let cabeca = String::from_utf8_lossy(&lido[..fim_da_cabeca]).into_owned();
        let mut linhas = cabeca.split("\r\n");
        let linha = linhas.next().unwrap_or_default().to_owned();
        let cabecalhos: Vec<(String, String)> = linhas
            .filter_map(|l| l.split_once(':'))
            .map(|(n, v)| (n.trim().to_ascii_lowercase(), v.trim().to_owned()))
            .collect();
        let tamanho: usize = cabecalhos
            .iter()
            .find(|(n, _)| n == "content-length")
            .and_then(|(_, v)| v.parse().ok())
            .unwrap_or(0);
        let mut corpo = lido[fim_da_cabeca + 4..].to_vec();
        while corpo.len() < tamanho {
            let n = conexao.read(&mut buffer).await?;
            if n == 0 {
                break;
            }
            corpo.extend_from_slice(&buffer[..n]);
        }
        conexao.write_all(&resposta).await?;
        // O cliente pode fechar primeiro (resposta recusada no cabeçalho).
        let _ = conexao.shutdown().await;
        Ok(Recebido {
            linha,
            cabecalhos,
            corpo,
        })
    });
    Ok((base, tarefa))
}

/// `extras`: linhas de cabeçalho já terminadas em `\r\n`.
fn resposta_http(status: &str, extras: &str, corpo: &str) -> Vec<u8> {
    format!(
        "HTTP/1.1 {status}\r\nContent-Length: {}\r\nConnection: close\r\n{extras}\r\n{corpo}",
        corpo.len()
    )
    .into_bytes()
}

/// Pasta só deste teste (os testes rodam em paralelo), limpa no começo.
fn pasta_de_teste(nome: &str) -> Result<PathBuf, std::io::Error> {
    let pasta = std::env::temp_dir().join(format!(
        "labirinto-nuvem-{nome}-{}",
        std::process::id()
    ));
    if pasta.exists() {
        std::fs::remove_dir_all(&pasta)?;
    }
    std::fs::create_dir_all(&pasta)?;
    Ok(pasta)
}

fn id_de(bytes: &[u8], extensao: &str) -> String {
    format!("{}.{extensao}", media::hash_hex(bytes))
}

// --- credencial ---------------------------------------------------------

#[test]
fn credencial_colada_com_espacos_e_aparada() -> Resultado {
    let guardada = validar_credencial(
        &format!("  {CLIENT_ID}\n"),
        &format!("\t{CLIENT_SECRET}  "),
    )
    .map_err(|e| e.mensagem)?;
    assert_eq!(guardada.client_id, CLIENT_ID);
    assert_eq!(guardada.client_secret, CLIENT_SECRET);
    Ok(())
}

#[test]
fn segredo_novo_com_prefixo_cfast_e_aceito() -> Resultado {
    // Forma do Client Secret que o painel do Cloudflare passou a gerar (valor inventado).
    let segredo = "cfast_aB3dE5fG7hJ9kL1mN3pQ5rS7tU9vW1xY3zA5bC7dE9fG1hJ3k";
    let guardada = validar_credencial(CLIENT_ID, segredo).map_err(|e| e.mensagem)?;
    assert_eq!(guardada.client_secret, segredo);
    Ok(())
}

#[test]
fn credencial_fora_da_forma_e_recusada_sem_ecoar_o_valor() {
    let casos = [
        (CLIENT_SECRET, CLIENT_ID),                 // trocados
        ("", CLIENT_SECRET),                        // vazio
        ("0123456789abcdef0123456789abcdef", CLIENT_SECRET), // sem .access
        (CLIENT_ID, "fedcba98 76543210fedcba9876543210fedcba9876543210"), // espaço no meio
        (CLIENT_ID, "curto"),
        ("0123456789abcdéf0123456789abcdef.access", CLIENT_SECRET), // não ASCII
    ];
    for (id, segredo) in casos {
        match validar_credencial(id, segredo) {
            Ok(_) => panic!("devia recusar o caso com id de {} bytes", id.len()),
            Err(erro) => {
                assert_eq!(erro.codigo, "credencial_invalida");
                assert!(!erro.mensagem.contains("0123456789abcdef"));
                assert!(!erro.mensagem.contains("fedcba98"));
            }
        }
    }
}

// --- rotas --------------------------------------------------------------

#[test]
fn pedidos_viram_rotas_fixas() -> Resultado {
    let (eu, corpo) = pedido(json!({ "rota": "eu" }))?;
    assert_eq!((eu.metodo(), eu.caminho().as_str()), (Metodo::Get, "/api/eu"));
    assert!(corpo.is_none());

    let (desde, _) = pedido(json!({ "rota": "desde", "campanhaId": "camp_1", "rev": 42 }))?;
    assert_eq!(desde.caminho(), "/api/c/camp_1/desde/42?limite=500");

    let (exportar, _) =
        pedido(json!({ "rota": "exportar", "campanhaId": "camp_1", "deRev": 3 }))?;
    assert_eq!(exportar.caminho(), "/api/c/camp_1/exportar?deRev=3");

    // O que o TS manda (limite sempre 500) e o padrão sem limite.
    let (sala, corpo) = pedido(
        json!({ "rota": "salaDoChat", "campanhaId": "camp_1", "desde": 77, "limite": 500 }),
    )?;
    assert_eq!(
        (sala.metodo(), sala.caminho().as_str()),
        (Metodo::Get, "/api/c/camp_1/chat/sala?desde=77&limite=500")
    );
    assert!(corpo.is_none());
    let (sala, _) = pedido(json!({ "rota": "salaDoChat", "campanhaId": "camp_1", "desde": 0 }))?;
    assert_eq!(sala.caminho(), "/api/c/camp_1/chat/sala?desde=0&limite=500");

    let (ops, corpo) = pedido(
        json!({ "rota": "ops", "campanhaId": "pasta_a-1", "corpo": { "lote": [] } }),
    )?;
    assert_eq!((ops.metodo(), ops.caminho().as_str()), (Metodo::Post, "/api/c/pasta_a-1/ops"));
    assert_eq!(corpo, Some(json!({ "lote": [] })));

    // B3: abrir leva o corpo da webview como veio; fechar leva o `{}` fixo.
    let sala = json!({
        "codigo": "ABC123",
        "enderecos": [{ "tipo": "lan", "url": "http://192.168.0.10:7777/player" }],
    });
    let (abrir, corpo) =
        pedido(json!({ "rota": "abrirSala", "campanhaId": "camp_1", "corpo": &sala }))?;
    assert_eq!(
        (abrir.metodo(), abrir.caminho().as_str()),
        (Metodo::Post, "/api/c/camp_1/sala")
    );
    assert_eq!(corpo, Some(sala));
    let (fechar, corpo) = pedido(json!({ "rota": "fecharSala", "campanhaId": "camp_1" }))?;
    assert_eq!(
        (fechar.metodo(), fechar.caminho().as_str()),
        (Metodo::Post, "/api/c/camp_1/sala/fechar")
    );
    assert_eq!(corpo, Some(json!({})));

    let midia = Rota::EnviarMidia {
        campanha: CampanhaId::validar("camp_1").map_err(|e| e.mensagem)?,
        midia: IdDeImagem::validar(&id_de(PNG_MINIMO, "png")).map_err(|e| e.mensagem)?,
    };
    assert_eq!(midia.metodo(), Metodo::Put);
    assert_eq!(
        midia.caminho(),
        format!("/api/c/camp_1/midia/{}", id_de(PNG_MINIMO, "png"))
    );
    Ok(())
}

#[test]
fn pedido_fora_da_lista_ou_com_id_perigoso_e_recusado() -> Resultado {
    let longo = "x".repeat(ID_DE_CAMPANHA_MAX + 1);
    for perigoso in ["../x", "a/b", "", "a?b", "a%2Fb", "a.b", longo.as_str()] {
        let codigo =
            codigo_do_pedido(json!({ "rota": "membros", "campanhaId": perigoso, "corpo": {} }))?;
        assert_eq!(codigo, "pedido_invalido", "id {perigoso:?}");
    }
    for limite in [0, 501] {
        let codigo = codigo_do_pedido(
            json!({ "rota": "desde", "campanhaId": "c", "rev": 0, "limite": limite }),
        )?;
        assert_eq!(codigo, "pedido_invalido");
    }
    let codigo = codigo_do_pedido(
        json!({ "rota": "exportar", "campanhaId": "c", "deRev": 9, "ateRev": 3 }),
    )?;
    assert_eq!(codigo, "pedido_invalido");
    for limite in [0, 501] {
        let codigo = codigo_do_pedido(
            json!({ "rota": "salaDoChat", "campanhaId": "c", "desde": 0, "limite": limite }),
        )?;
        assert_eq!(codigo, "pedido_invalido", "salaDoChat limite {limite}");
    }
    // Na sala também: id que escaparia do caminho, campo a mais e cursor
    // negativo nem chegam à URL.
    let codigo = codigo_do_pedido(
        json!({ "rota": "salaDoChat", "campanhaId": "../x", "desde": 0 }),
    )?;
    assert_eq!(codigo, "pedido_invalido");
    assert!(serde_json::from_value::<PedidoNuvem>(json!({ "rota": "salaDoChat", "campanhaId": "c", "desde": 0, "privado": true })).is_err());
    assert!(serde_json::from_value::<PedidoNuvem>(json!({ "rota": "salaDoChat", "campanhaId": "c", "desde": -1 })).is_err());
    // B3: id perigoso na sala nem chega à URL; fechar não aceita corpo da
    // webview, e abrir sem corpo nem desserializa.
    for rota in ["abrirSala", "fecharSala"] {
        let mut valor = json!({ "rota": rota, "campanhaId": "../x" });
        if rota == "abrirSala" {
            valor["corpo"] = json!({});
        }
        assert_eq!(codigo_do_pedido(valor)?, "pedido_invalido", "{rota}");
    }
    assert!(serde_json::from_value::<PedidoNuvem>(json!({ "rota": "fecharSala", "campanhaId": "c", "corpo": {} })).is_err());
    assert!(serde_json::from_value::<PedidoNuvem>(json!({ "rota": "abrirSala", "campanhaId": "c" })).is_err());
    // A webview não escolhe URL: campo a mais e rota fora da lista nem
    // desserializam.
    assert!(serde_json::from_value::<PedidoNuvem>(json!({ "rota": "eu", "url": "https://x" })).is_err());
    assert!(serde_json::from_value::<PedidoNuvem>(json!({ "rota": "admin" })).is_err());
    assert!(serde_json::from_value::<PedidoNuvem>(json!({ "rota": "desde", "campanhaId": "c", "rev": -1 })).is_err());
    Ok(())
}

// --- HTTP ---------------------------------------------------------------

#[tokio::test]
async fn eu_leva_a_credencial_nos_cabecalhos_e_devolve_o_json() -> Resultado {
    let corpo = r#"{"email":"mestre@example.com","campanhas":[]}"#;
    let (base, servidor) =
        servidor_falso(resposta_http("200 OK", "Content-Type: application/json\r\n", corpo))
            .await?;
    let ponte = ponte_local(base, Duration::from_secs(5)).map_err(|e| e.mensagem)?;
    let (rota, _) = pedido(json!({ "rota": "eu" }))?;
    let resposta = pedir_json(&ponte, &credencial(), &rota, None)
        .await
        .map_err(|e| e.mensagem)?;
    assert_eq!(resposta, json!({ "email": "mestre@example.com", "campanhas": [] }));

    let recebido = servidor.await??;
    assert_eq!(recebido.linha, "GET /api/eu HTTP/1.1");
    assert_eq!(recebido.cabecalho(CABECALHO_CLIENT_ID), Some(CLIENT_ID));
    assert_eq!(recebido.cabecalho(CABECALHO_CLIENT_SECRET), Some(CLIENT_SECRET));
    // O portão confere Origin; o app não manda Origin de navegador.
    assert_eq!(recebido.cabecalho("origin"), None);
    Ok(())
}

#[tokio::test]
async fn redirecionamento_do_access_vira_acesso_negado_sem_seguir() -> Resultado {
    // Se a ponte seguisse o Location, cairia na porta 1 e o erro seria `rede`.
    let corpo = format!("login para {CLIENT_SECRET}");
    let (base, servidor) = servidor_falso(resposta_http(
        "302 Found",
        "Location: http://127.0.0.1:1/cdn-cgi/access/login\r\n",
        &corpo,
    ))
    .await?;
    let ponte = ponte_local(base, Duration::from_secs(5)).map_err(|e| e.mensagem)?;
    let (rota, corpo) = pedido(json!({ "rota": "ops", "campanhaId": "c1", "corpo": { "lote": [1] } }))?;
    let corpo = corpo.as_ref().map(corpo_json).transpose().map_err(|e| e.mensagem)?;
    let Err(erro) = pedir_json(&ponte, &credencial(), &rota, corpo).await else {
        return Err("o 302 devia virar erro".into());
    };
    assert_eq!(erro.codigo, "acesso_negado");
    assert_eq!(erro.status, Some(302));
    let detalhe = erro.detalhe.unwrap_or_default();
    assert!(detalhe.contains(MASCARA));
    assert!(!detalhe.contains(CLIENT_SECRET));

    let recebido = servidor.await??;
    assert_eq!(recebido.linha, "POST /api/c/c1/ops HTTP/1.1");
    assert_eq!(recebido.cabecalho("content-type"), Some(TIPO_JSON));
    assert_eq!(recebido.corpo, br#"{"lote":[1]}"#);
    Ok(())
}

#[tokio::test]
async fn abrir_e_fechar_a_sala_vao_nas_rotas_certas_e_a_chave_volta_inteira() -> Resultado {
    // Chave inventada: 32 bytes em base64url (43 caracteres).
    let chave = "q8Kx0Zr2bN5vW1sT7yUe3iO9pA4dF6gH8jL0zXcVbMn";
    let resposta =
        format!(r#"{{"chave":"{chave}","agora":1762430000000,"expiraEm":1762430600000}}"#);
    let (base, servidor) =
        servidor_falso(resposta_http("200 OK", "Content-Type: application/json\r\n", &resposta))
            .await?;
    let ponte = ponte_local(base, Duration::from_secs(5)).map_err(|e| e.mensagem)?;
    let sala = json!({
        "codigo": "ABC123",
        "enderecos": [{ "tipo": "tunel", "url": "https://a-b.trycloudflare.com/player" }],
    });
    let (rota, corpo) =
        pedido(json!({ "rota": "abrirSala", "campanhaId": "c1", "corpo": &sala }))?;
    let corpo = corpo.as_ref().map(corpo_json).transpose().map_err(|e| e.mensagem)?;
    let aberta = pedir_json(&ponte, &credencial(), &rota, corpo)
        .await
        .map_err(|e| e.mensagem)?;
    assert_eq!(
        aberta,
        json!({ "chave": chave, "agora": 1_762_430_000_000_u64, "expiraEm": 1_762_430_600_000_u64 })
    );
    let recebido = servidor.await??;
    assert_eq!(recebido.linha, "POST /api/c/c1/sala HTTP/1.1");
    assert_eq!(recebido.cabecalho("content-type"), Some(TIPO_JSON));
    assert_eq!(serde_json::from_slice::<Value>(&recebido.corpo)?, sala);

    // Fechar: o `{}` fixo, e a resposta vazia vira `null`.
    let (base, servidor) = servidor_falso(resposta_http("200 OK", "", "")).await?;
    let ponte = ponte_local(base, Duration::from_secs(5)).map_err(|e| e.mensagem)?;
    let (rota, corpo) = pedido(json!({ "rota": "fecharSala", "campanhaId": "c1" }))?;
    let corpo = corpo.as_ref().map(corpo_json).transpose().map_err(|e| e.mensagem)?;
    let fechada = pedir_json(&ponte, &credencial(), &rota, corpo)
        .await
        .map_err(|e| e.mensagem)?;
    assert_eq!(fechada, Value::Null);
    let recebido = servidor.await??;
    assert_eq!(recebido.linha, "POST /api/c/c1/sala/fechar HTTP/1.1");
    assert_eq!(recebido.cabecalho("content-length"), Some("2"));
    assert_eq!(recebido.corpo, b"{}");
    Ok(())
}

#[tokio::test]
async fn servidor_mudo_estoura_o_tempo() -> Resultado {
    let ouvinte = TcpListener::bind("127.0.0.1:0").await?;
    let base = format!("http://{}", ouvinte.local_addr()?);
    let mudo = tokio::spawn(async move {
        if let Ok((conexao, _)) = ouvinte.accept().await {
            tokio::time::sleep(Duration::from_secs(5)).await;
            drop(conexao);
        }
    });
    let ponte = ponte_local(base, Duration::from_millis(300)).map_err(|e| e.mensagem)?;
    let Err(erro) = pedir_json(&ponte, &credencial(), &Rota::Eu, None).await else {
        return Err("o servidor mudo devia estourar o tempo".into());
    };
    mudo.abort();
    assert_eq!(erro.codigo, "rede");
    assert!(erro.mensagem.contains("demorou"), "{}", erro.mensagem);
    Ok(())
}

/// Cutscene (14/11): o pedaço do vídeo tem prazo próprio (120 s em produção,
/// não os 15 s da ponte); o erro de tempo diz o prazo que valeu para ele.
#[tokio::test]
async fn tempo_estourado_diz_o_prazo_do_proprio_pedido() -> Resultado {
    let ouvinte = TcpListener::bind("127.0.0.1:0").await?;
    let base = format!("http://{}", ouvinte.local_addr()?);
    let mudo = tokio::spawn(async move {
        if let Ok((conexao, _)) = ouvinte.accept().await {
            tokio::time::sleep(Duration::from_secs(10)).await;
            drop(conexao);
        }
    });
    let ponte = ponte_local(base, Duration::from_secs(7)).map_err(|e| e.mensagem)?;
    let pedido = enviar_com_prazo(&ponte, &credencial(), &Rota::Eu, None, RESPOSTA_MAX_BYTES, Some(Duration::from_secs(1))).await;
    mudo.abort();
    let Err(erro) = pedido else {
        return Err("o servidor mudo devia estourar o prazo do pedido".into());
    };
    assert_eq!(erro.codigo, "rede");
    assert!(erro.mensagem.contains("mais de 1 s"), "{}", erro.mensagem);
    assert_eq!(PRAZO_DO_PEDACO.as_secs(), 120);
    Ok(())
}

#[tokio::test]
async fn resposta_maior_que_o_teto_e_recusada_antes_de_ler() -> Resultado {
    let cabeca = format!(
        "HTTP/1.1 200 OK\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{{",
        RESPOSTA_MAX_BYTES + 1
    );
    let (base, servidor) = servidor_falso(cabeca.into_bytes()).await?;
    let ponte = ponte_local(base, Duration::from_secs(5)).map_err(|e| e.mensagem)?;
    let Err(erro) = pedir_json(&ponte, &credencial(), &Rota::Eu, None).await else {
        return Err("a resposta grande devia ser recusada".into());
    };
    assert_eq!(erro.codigo, "resposta_invalida");
    servidor.await??;
    Ok(())
}

#[test]
fn status_e_corpo_viram_o_erro_certo() -> Resultado {
    let cred = credencial();
    for (status, codigo) in [
        (401, "acesso_negado"),
        (403, "acesso_negado"),
        (404, "nao_encontrado"),
        (429, "ritmo"),
        (503, "servidor"),
        (418, "http"),
    ] {
        let erro = erro_http(status, CLIENT_ID.as_bytes(), &cred);
        assert_eq!(erro.codigo, codigo);
        assert_eq!(erro.status, Some(status));
        assert_eq!(erro.detalhe.as_deref(), Some(MASCARA));
    }
    assert_eq!(erro_http(500, b"", &cred).detalhe, None);
    assert_eq!(json_da_resposta(b"").map_err(|e| e.mensagem)?, Value::Null);
    assert_eq!(json_da_resposta(b" \n").map_err(|e| e.mensagem)?, Value::Null);
    assert_eq!(
        json_da_resposta(b"<html>login</html>").map_err(|e| e.codigo).err(),
        Some("resposta_invalida")
    );
    Ok(())
}

// --- mídia --------------------------------------------------------------

#[tokio::test]
async fn imagem_sobe_da_pasta_ou_da_midia_do_app_com_o_tipo_certo() -> Resultado {
    let raiz = pasta_de_teste("enviar")?;
    let na_pasta = PNG_MINIMO.to_vec();
    let so_na_mesa = [PNG_MINIMO, b"mesa".as_slice()].concat();
    let pasta_da_pasta = raiz.join("pastas").join("pasta_abc-1").join("midia");
    std::fs::create_dir_all(&pasta_da_pasta)?;
    std::fs::create_dir_all(raiz.join("midia"))?;
    std::fs::write(pasta_da_pasta.join(id_de(&na_pasta, "png")), &na_pasta)?;
    std::fs::write(raiz.join("midia").join(id_de(&so_na_mesa, "png")), &so_na_mesa)?;

    let id_da_mesa = IdDeImagem::validar(&id_de(&so_na_mesa, "png")).map_err(|e| e.mensagem)?;
    let lida = ler_imagem_para_enviar(&raiz, "pasta_abc-1", &id_da_mesa)
        .await
        .map_err(|e| e.mensagem)?;
    assert_eq!(lida, so_na_mesa);

    let id_da_pasta = IdDeImagem::validar(&id_de(&na_pasta, "png")).map_err(|e| e.mensagem)?;
    let bytes = ler_imagem_para_enviar(&raiz, "pasta_abc-1", &id_da_pasta)
        .await
        .map_err(|e| e.mensagem)?;
    assert_eq!(bytes, na_pasta);

    let (base, servidor) = servidor_falso(resposta_http("200 OK", "", r#"{"ok":true}"#)).await?;
    let ponte = ponte_local(base, Duration::from_secs(5)).map_err(|e| e.mensagem)?;
    let campanha = CampanhaId::validar("camp_1").map_err(|e| e.mensagem)?;
    let resposta = enviar_imagem(&ponte, &credencial(), campanha, id_da_pasta, bytes)
        .await
        .map_err(|e| e.mensagem)?;
    assert_eq!(resposta, json!({ "ok": true }));
    let recebido = servidor.await??;
    assert_eq!(
        recebido.linha,
        format!("PUT /api/c/camp_1/midia/{} HTTP/1.1", id_de(&na_pasta, "png"))
    );
    assert_eq!(recebido.cabecalho("content-type"), Some("image/png"));
    assert_eq!(recebido.corpo, na_pasta);
    std::fs::remove_dir_all(&raiz)?;
    Ok(())
}

#[tokio::test]
async fn envio_recusa_audio_pasta_perigosa_arquivo_adulterado_e_ausente() -> Resultado {
    let raiz = pasta_de_teste("recusas")?;
    let audio = format!("{}.mp3", "a".repeat(64));
    assert_eq!(IdDeImagem::validar(&audio).err().map(|e| e.codigo), Some("pedido_invalido"));
    assert_eq!(IdDeImagem::validar("../x.png").err().map(|e| e.codigo), Some("pedido_invalido"));

    let id = IdDeImagem::validar(&id_de(PNG_MINIMO, "png")).map_err(|e| e.mensagem)?;
    for pasta in ["../pasta_x", "pasta_", "pasta_a/b", "outra_1"] {
        let erro = ler_imagem_para_enviar(&raiz, pasta, &id).await.err().map(|e| e.codigo);
        assert_eq!(erro, Some("pedido_invalido"), "pasta {pasta:?}");
    }
    let erro = ler_imagem_para_enviar(&raiz, "pasta_1", &id).await.err().map(|e| e.codigo);
    assert_eq!(erro, Some("midia_ausente"));

    // Bytes que não têm o hash do nome.
    std::fs::create_dir_all(raiz.join("midia"))?;
    std::fs::write(raiz.join("midia").join(&id.id), [PNG_MINIMO, b"x".as_slice()].concat())?;
    let erro = ler_imagem_para_enviar(&raiz, "pasta_1", &id).await.err().map(|e| e.codigo);
    assert_eq!(erro, Some("midia_invalida"));
    std::fs::remove_dir_all(&raiz)?;
    Ok(())
}

#[tokio::test]
async fn imagem_baixada_so_fica_no_disco_se_confere() -> Resultado {
    let raiz = pasta_de_teste("baixar")?;
    let pasta = raiz.join("midia");
    let id = IdDeImagem::validar(&id_de(PNG_MINIMO, "png")).map_err(|e| e.mensagem)?;

    let adulterada = [PNG_MINIMO, b"x".as_slice()].concat();
    let erro = gravar_imagem_baixada(&pasta, &id, &adulterada).await.err().map(|e| e.codigo);
    assert_eq!(erro, Some("midia_invalida"));
    assert!(!pasta.join(&id.id).exists());

    gravar_imagem_baixada(&pasta, &id, PNG_MINIMO)
        .await
        .map_err(|e| e.mensagem)?;
    let (bytes, tipo) = media::ler_midia(&pasta, &id.id)
        .await
        .map_err(|e| format!("{e:?}"))?;
    assert_eq!((bytes.as_slice(), tipo), (PNG_MINIMO, TipoDeMidia::Png));
    // Só a imagem: nenhum temporário sobrou.
    assert_eq!(std::fs::read_dir(&pasta)?.count(), 1);
    std::fs::remove_dir_all(&raiz)?;
    Ok(())
}

// --- Galeria no Worker de verdade (wrangler local) ----------------------

fn erro_legivel(erro: ErroNuvem) -> String {
    format!(
        "{} {:?}: {} {:?}",
        erro.codigo, erro.status, erro.mensagem, erro.detalhe
    )
}

/// Um pedido como o `nuvem_pedir` faz: o JSON da webview, a rota conferida
/// e o corpo fixo.
async fn pedir_como_a_webview(
    ponte: &Ponte,
    valor: Value,
) -> Result<Value, Box<dyn std::error::Error>> {
    let (rota, corpo) = pedido(valor)?;
    let corpo = corpo
        .as_ref()
        .map(corpo_json)
        .transpose()
        .map_err(erro_legivel)?;
    pedir_json(ponte, &credencial(), &rota, corpo)
        .await
        .map_err(|e| erro_legivel(e).into())
}

/// `enviar_video` como o `nuvem_enviar_video` chama; devolve a resposta do
/// fechar e os avisos de andamento.
async fn subir_para_a_galeria(
    ponte: &Ponte,
    campanha_id: &str,
    id: &str,
    pasta: &Path,
) -> Result<(Value, Vec<(u64, u64)>), Box<dyn std::error::Error>> {
    let avisos = std::sync::Mutex::new(Vec::new());
    let avisar = |andamento: ProgressoDoVideo| {
        if let Ok(mut lista) = avisos.lock() {
            lista.push((andamento.enviados, andamento.total));
        }
    };
    let campanha = CampanhaId::validar(campanha_id).map_err(erro_legivel)?;
    let video = IdDeVideo::validar(id).map_err(erro_legivel)?;
    let titulo = "Abertura de teste".to_owned();
    let resposta = enviar_video(ponte, &credencial(), campanha, video, titulo, pasta, &avisar)
        .await
        .map_err(erro_legivel)?;
    let lista = avisos
        .into_inner()
        .map_err(|_| "a lista de avisos ficou envenenada")?;
    Ok((resposta, lista))
}

fn ids_da_galeria(lista: &Value) -> Vec<String> {
    lista["videos"]
        .as_array()
        .map(|videos| {
            videos
                .iter()
                .filter_map(|v| v["id"].as_str().map(str::to_owned))
                .collect()
        })
        .unwrap_or_default()
}

/// O caminho do app até o Worker de verdade: `enviar_video` sobe o vídeo em
/// pedaços de 4 MiB, o vídeo aparece no `GET /galeria` e sai pelo
/// `tirarDaGaleria` do `nuvem_pedir`; subir de novo reabre. Precisa do
/// `wrangler dev` do Worker, do `wrangler pages dev` com o portão e de um
/// Access falso na frente, que confere a credencial INVENTADA deste módulo
/// e assina o JWT com o `common_name` dela (tmp/cutscene-2026-11-14/prova2).
/// Rodar: LOBBY_LOCAL_URL=http://127.0.0.1:<porta do Access falso>
/// LOBBY_LOCAL_CAMPANHA=<campanha publicada>
/// LOBBY_LOCAL_VIDEO=<um .webm de mais de 4 MiB>
/// cargo test --lib galeria_no_worker_local -- --ignored
#[tokio::test]
#[ignore = "precisa do wrangler local e do Access falso (ver o comentário)"]
async fn galeria_no_worker_local_sobe_em_pedacos_lista_e_tira() -> Resultado {
    let base = std::env::var("LOBBY_LOCAL_URL")?;
    let campanha_id = std::env::var("LOBBY_LOCAL_CAMPANHA")?;
    let video = std::fs::read(std::env::var("LOBBY_LOCAL_VIDEO")?)?;
    let id = id_de(&video, "webm");
    let total = u64::try_from(video.len())?;
    let pedacos = video.len().div_ceil(PEDACO_DO_VIDEO_NA_NUVEM);
    assert!(pedacos >= 2, "o vídeo do teste tem de passar de um pedaço");
    let raiz = pasta_de_teste("galeria-local")?;
    std::fs::write(raiz.join(&id), &video)?;
    let ponte = ponte_local(base, TEMPO_TOTAL).map_err(erro_legivel)?;
    let lista = json!({ "rota": "galeria", "campanhaId": campanha_id });

    let (fechado, avisos) = subir_para_a_galeria(&ponte, &campanha_id, &id, &raiz).await?;
    println!("fechar: {fechado}; avisos: {avisos:?}");
    assert_eq!(
        (fechado["id"].as_str(), fechado["tamanho"].as_u64()),
        (Some(id.as_str()), Some(total))
    );
    assert_eq!(avisos.len(), pedacos);
    assert_eq!(avisos.last(), Some(&(total, total)));
    let antes = pedir_como_a_webview(&ponte, lista.clone()).await?;
    println!("galeria depois de subir: {antes}");
    assert!(ids_da_galeria(&antes).contains(&id));

    let tirar = json!({ "rota": "tirarDaGaleria", "campanhaId": campanha_id, "videoId": id });
    let tirado = pedir_como_a_webview(&ponte, tirar).await?;
    let depois = pedir_como_a_webview(&ponte, lista.clone()).await?;
    println!("tirar: {tirado}; galeria depois de tirar: {depois}");
    assert_eq!(tirado["tirado"], json!(true));
    assert!(!ids_da_galeria(&depois).contains(&id));

    // Subir de novo reabre (e deixa o vídeo na Galeria para a prova do site).
    let (reaberto, _) = subir_para_a_galeria(&ponte, &campanha_id, &id, &raiz).await?;
    let de_novo = pedir_como_a_webview(&ponte, lista).await?;
    println!("reaberto: {reaberto}; galeria: {de_novo}");
    assert_eq!(reaberto["novo"], json!(true));
    assert!(ids_da_galeria(&de_novo).contains(&id));
    std::fs::remove_dir_all(&raiz)?;
    Ok(())
}
