//! O HTTP com o Lobby: a ponte (sem seguir redirecionamento, só HTTPS em
//! produção), o corpo, os prazos e os erros, sempre sem a credencial.

use std::time::Duration;

use reqwest::header::{HeaderValue, CONTENT_TYPE};
use serde_json::Value;

use super::credencial::Credencial;
use super::rotas::{Metodo, Rota};
use super::{
    erro_cofre, pedido_invalido, resposta_invalida, ErroNuvem, CABECALHO_CLIENT_ID,
    CABECALHO_CLIENT_SECRET, CORPO_DE_ERRO_MAX_BYTES, CORPO_MAX_BYTES, DETALHE_MAX_CARACTERES, KIB,
    MASCARA, MIB, RESPOSTA_MAX_BYTES, TEMPO_TOTAL, TIPO_JSON, URL_BASE,
};

pub(super) struct Ponte {
    base: String,
    cliente: reqwest::Client,
    /// O prazo total de cada pedido; um pedido pode pedir outro (o pedaço do
    /// vídeo), e a mensagem de erro de rede diz o prazo que valeu.
    tempo: Duration,
}

impl Ponte {
    pub(super) fn producao() -> Result<Self, ErroNuvem> {
        Self::nova(URL_BASE.to_owned(), TEMPO_TOTAL, true)
    }

    pub(super) fn nova(base: String, tempo: Duration, so_https: bool) -> Result<Self, ErroNuvem> {
        let mut construtor = reqwest::Client::builder()
            .timeout(tempo)
            .https_only(so_https)
            // A URL é fixa; redirecionamento levaria a credencial para outro
            // lugar (e é como o Access responde a token recusado).
            .redirect(reqwest::redirect::Policy::none())
            .user_agent(concat!("labirinto-vtt/", env!("CARGO_PKG_VERSION")));
        if !so_https {
            // Só o servidor falso dos testes, em 127.0.0.1.
            construtor = construtor.no_proxy();
        }
        let cliente = construtor
            .build()
            .map_err(|_| ErroNuvem::novo("rede", "Não deu para preparar a conexão com o Lobby."))?;
        Ok(Self { base, cliente, tempo })
    }
}

pub(super) struct Corpo {
    pub(super) bytes: Vec<u8>,
    /// Sempre uma constante deste módulo ou de `TipoDeMidia::mime`.
    pub(super) tipo: &'static str,
}

pub(super) fn corpo_json(valor: &Value) -> Result<Corpo, ErroNuvem> {
    let bytes = serde_json::to_vec(valor)
        .map_err(|_| pedido_invalido("Não deu para preparar o pedido ao Lobby."))?;
    if bytes.len() > CORPO_MAX_BYTES {
        return Err(pedido_invalido(format!(
            "O pedido ao Lobby passou de {} MiB.",
            CORPO_MAX_BYTES / MIB
        )));
    }
    Ok(Corpo {
        bytes,
        tipo: TIPO_JSON,
    })
}

/// Valor de cabeçalho marcado como sensível: o `Debug` do reqwest/http não o
/// imprime.
fn cabecalho_sensivel(texto: &str) -> Result<HeaderValue, ErroNuvem> {
    let mut valor = HeaderValue::from_str(texto).map_err(|_| {
        erro_cofre("A credencial guardada está danificada. Apague e cole de novo em Conta na nuvem.")
    })?;
    valor.set_sensitive(true);
    Ok(valor)
}

/// `prazo` = o prazo total que valeu para ESTE pedido (15 s no comum, 120 s
/// no pedaço de vídeo), para a mensagem não mentir o tempo.
fn erro_rede(erro: &reqwest::Error, prazo: Duration) -> ErroNuvem {
    // Sem o texto do erro do reqwest: não é preciso, e assim nada do pedido
    // escapa por ele.
    let mensagem = if erro.is_timeout() {
        format!(
            "O Lobby demorou mais de {} s para responder. Tente de novo.",
            prazo.as_secs()
        )
    } else if erro.is_connect() {
        "Sem conexão com o Lobby. Confira a internet.".to_owned()
    } else {
        "A conexão com o Lobby caiu no meio. Tente de novo.".to_owned()
    };
    ErroNuvem::novo("rede", mensagem)
}

/// Até 300 caracteres do corpo, com a credencial trocada por "(credencial)".
/// Mascara ANTES de cortar: cortar primeiro poderia deixar um pedaço que já
/// não casa com a busca.
fn detalhe_seguro(corpo: &[u8], credencial: &Credencial) -> String {
    let mut texto = String::from_utf8_lossy(corpo).into_owned();
    for segredo in [&credencial.client_secret, &credencial.client_id] {
        texto = texto.replace(segredo.as_str(), MASCARA);
    }
    texto.trim().chars().take(DETALHE_MAX_CARACTERES).collect()
}

pub(super) fn erro_http(status: u16, corpo: &[u8], credencial: &Credencial) -> ErroNuvem {
    let erro = match status {
        300..=399 | 401 | 403 => ErroNuvem::novo(
            "acesso_negado",
            "O Cloudflare Access recusou a credencial do app. Confira o Client ID e o Client Secret em Conta na nuvem.",
        ),
        404 => ErroNuvem::novo(
            "nao_encontrado",
            "O Lobby não achou isso (campanha não publicada ou já removida).",
        ),
        429 => ErroNuvem::novo(
            "ritmo",
            "O Lobby pediu para esperar um pouco antes de mandar de novo.",
        ),
        500..=599 => ErroNuvem::novo(
            "servidor",
            format!("O Lobby está com problema agora ({status}). Tente de novo em instantes."),
        ),
        _ => ErroNuvem::novo("http", format!("O Lobby recusou o pedido ({status}).")),
    };
    erro.com_http(status, detalhe_seguro(corpo, credencial))
}

/// Lê o corpo em pedaços e para no teto, sem confiar no Content-Length.
async fn ler_limitado(
    resposta: &mut reqwest::Response,
    teto: usize,
    prazo: Duration,
) -> Result<Vec<u8>, ErroNuvem> {
    let grande = || {
        resposta_invalida(format!(
            "A resposta do Lobby veio grande demais (mais de {} KiB).",
            teto / KIB
        ))
    };
    if resposta
        .content_length()
        .is_some_and(|n| n > u64::try_from(teto).unwrap_or(u64::MAX))
    {
        return Err(grande());
    }
    let mut corpo = Vec::new();
    while let Some(pedaco) = resposta.chunk().await.map_err(|e| erro_rede(&e, prazo))? {
        // Saturar aqui é a resposta certa: passou do teto de qualquer jeito.
        if corpo.len().saturating_add(pedaco.len()) > teto {
            return Err(grande());
        }
        corpo.extend_from_slice(&pedaco);
    }
    Ok(corpo)
}

/// Um pedido com a credencial. Devolve o corpo de uma resposta 2xx (até
/// `teto` bytes); qualquer outro status vira [`ErroNuvem`].
pub(super) async fn enviar(
    ponte: &Ponte,
    credencial: &Credencial,
    rota: &Rota,
    corpo: Option<Corpo>,
    teto: usize,
) -> Result<Vec<u8>, ErroNuvem> {
    enviar_com_prazo(ponte, credencial, rota, corpo, teto, None).await
}

/// `enviar` com outro prazo total para ESTE pedido (o pedaço de 4 MiB do vídeo
/// não sobe em 15 s numa internet lenta). `None` = o prazo da ponte.
pub(super) async fn enviar_com_prazo(
    ponte: &Ponte,
    credencial: &Credencial,
    rota: &Rota,
    corpo: Option<Corpo>,
    teto: usize,
    prazo: Option<Duration>,
) -> Result<Vec<u8>, ErroNuvem> {
    let url = format!("{}{}", ponte.base, rota.caminho());
    let mut pedido = match rota.metodo() {
        Metodo::Get => ponte.cliente.get(url),
        Metodo::Post => ponte.cliente.post(url),
        Metodo::Put => ponte.cliente.put(url),
    }
    .header(CABECALHO_CLIENT_ID, cabecalho_sensivel(&credencial.client_id)?)
    .header(CABECALHO_CLIENT_SECRET, cabecalho_sensivel(&credencial.client_secret)?);
    if let Some(prazo) = prazo {
        pedido = pedido.timeout(prazo);
    }
    let prazo = prazo.unwrap_or(ponte.tempo);
    if let Some(corpo) = corpo {
        // `from_static` só recebe as constantes de `Corpo::tipo` (ASCII
        // visível, válidas como cabeçalho).
        pedido = pedido
            .header(CONTENT_TYPE, HeaderValue::from_static(corpo.tipo))
            .body(corpo.bytes);
    }
    let mut resposta = pedido.send().await.map_err(|e| erro_rede(&e, prazo))?;
    let status = resposta.status().as_u16();
    if (200..300).contains(&status) {
        return ler_limitado(&mut resposta, teto, prazo).await;
    }
    // O detalhe é só ajuda: corpo grande demais ou que cai no meio fica vazio,
    // e o status continua dizendo o que houve.
    let corpo_do_erro = ler_limitado(&mut resposta, CORPO_DE_ERRO_MAX_BYTES, prazo)
        .await
        .unwrap_or_default();
    Err(erro_http(status, &corpo_do_erro, credencial))
}

/// Corpo vazio = `null`; o resto tem de ser JSON.
pub(super) fn json_da_resposta(bytes: &[u8]) -> Result<Value, ErroNuvem> {
    if bytes.iter().all(u8::is_ascii_whitespace) {
        return Ok(Value::Null);
    }
    serde_json::from_slice(bytes)
        .map_err(|_| resposta_invalida("A resposta do Lobby veio num formato inesperado."))
}

pub(super) async fn pedir_json(
    ponte: &Ponte,
    credencial: &Credencial,
    rota: &Rota,
    corpo: Option<Corpo>,
) -> Result<Value, ErroNuvem> {
    let bytes = enviar(ponte, credencial, rota, corpo, RESPOSTA_MAX_BYTES).await?;
    json_da_resposta(&bytes)
}
