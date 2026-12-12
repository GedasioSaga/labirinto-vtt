//! O Service Token do Cloudflare Access (Client ID e Client Secret): a forma
//! conferida e o cofre do Windows onde ele mora. Nunca sai daqui para a
//! webview nem para log.

use serde::{Deserialize, Serialize};

use super::{
    erro_cofre, erro_credencial, ErroNuvem, ALVO_COFRE, CLIENT_ID_MAX, CLIENT_ID_MIN,
    CLIENT_SECRET_MAX, CLIENT_SECRET_MIN, SUFIXO_DO_CLIENT_ID,
};

/// O JSON guardado no cofre. Sem `Debug` de propósito: nada imprime isto.
#[derive(Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub(super) struct Credencial {
    pub(super) client_id: String,
    pub(super) client_secret: String,
}

fn so_letras_e_digitos(texto: &str) -> bool {
    texto.bytes().all(|b| b.is_ascii_alphanumeric())
}

/// O Client Secret novo do Cloudflare vem com prefixo e sublinhado
/// (`cfast_...`, visto em 07/11/2026); o antigo era só letras e números.
fn forma_do_segredo(texto: &str) -> bool {
    texto.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'_' || b == b'-')
}

/// Aparada e na forma do Cloudflare. As mensagens citam o campo, nunca o
/// conteúdo.
pub(super) fn validar_credencial(client_id: &str, client_secret: &str) -> Result<Credencial, ErroNuvem> {
    let id = client_id.trim();
    let segredo = client_secret.trim();
    if id.is_empty() || segredo.is_empty() {
        return Err(erro_credencial(
            "Cole o Client ID e o Client Secret do Service Token.",
        ));
    }
    if segredo.ends_with(SUFIXO_DO_CLIENT_ID) && !id.ends_with(SUFIXO_DO_CLIENT_ID) {
        return Err(erro_credencial(
            "Os campos parecem trocados: o Client ID é o que termina em .access.",
        ));
    }
    let id_ok = id.strip_suffix(SUFIXO_DO_CLIENT_ID).is_some_and(|prefixo| {
        (CLIENT_ID_MIN..=CLIENT_ID_MAX).contains(&prefixo.len()) && so_letras_e_digitos(prefixo)
    });
    if !id_ok {
        return Err(erro_credencial(
            "O Client ID não tem a forma do Cloudflare (letras e números terminando em .access).",
        ));
    }
    if !(CLIENT_SECRET_MIN..=CLIENT_SECRET_MAX).contains(&segredo.len())
        || !forma_do_segredo(segredo)
    {
        return Err(erro_credencial(format!(
            "O Client Secret não tem a forma do Cloudflare ({CLIENT_SECRET_MIN} a {CLIENT_SECRET_MAX} letras, números, _ ou -)."
        )));
    }
    Ok(Credencial {
        client_id: id.to_owned(),
        client_secret: segredo.to_owned(),
    })
}

#[cfg(windows)]
pub(super) mod cofre {
    use std::collections::HashMap;

    use keyring_core::api::CredentialStoreApi as _;
    use keyring_core::{Entry, Error};

    use super::{erro_cofre, ErroNuvem, ALVO_COFRE};

    const SERVICO: &str = "lobby";
    const USUARIO: &str = "labirinto-vtt";

    fn mensagem(erro: &Error) -> String {
        // O Display da keyring-core descreve a falha do Windows; nunca inclui
        // o segredo (ele não passa pelos erros da crate).
        format!("Não deu para usar o Cofre do Windows ({erro}).")
    }

    fn entrada() -> Result<Entry, ErroNuvem> {
        let store =
            windows_native_keyring_store::Store::new().map_err(|e| erro_cofre(mensagem(&e)))?;
        // `target` fixa o nome da credencial; `Local` = só neste computador
        // (o padrão da crate, Enterprise, viaja com o perfil de domínio).
        let modificadores = HashMap::from([("target", ALVO_COFRE), ("persistence", "Local")]);
        store
            .build(SERVICO, USUARIO, Some(&modificadores))
            .map_err(|e| erro_cofre(mensagem(&e)))
    }

    pub fn ler() -> Result<Option<String>, ErroNuvem> {
        match entrada()?.get_password() {
            Ok(texto) => Ok(Some(texto)),
            Err(Error::NoEntry) => Ok(None),
            Err(e) => Err(erro_cofre(mensagem(&e))),
        }
    }

    pub fn gravar(texto: &str) -> Result<(), ErroNuvem> {
        entrada()?
            .set_password(texto)
            .map_err(|e| erro_cofre(mensagem(&e)))
    }

    pub fn apagar() -> Result<(), ErroNuvem> {
        match entrada()?.delete_credential() {
            Ok(()) | Err(Error::NoEntry) => Ok(()),
            Err(e) => Err(erro_cofre(mensagem(&e))),
        }
    }
}

#[cfg(not(windows))]
pub(super) mod cofre {
    use super::{erro_cofre, ErroNuvem};

    const INDISPONIVEL: &str = "Cofre indisponível neste sistema.";

    pub fn ler() -> Result<Option<String>, ErroNuvem> {
        Err(erro_cofre(INDISPONIVEL))
    }

    pub fn gravar(_texto: &str) -> Result<(), ErroNuvem> {
        Err(erro_cofre(INDISPONIVEL))
    }

    pub fn apagar() -> Result<(), ErroNuvem> {
        Err(erro_cofre(INDISPONIVEL))
    }
}

/// O Credential Manager é chamada bloqueante do Windows: sai do worker async.
pub(super) async fn no_cofre<T, F>(f: F) -> Result<T, ErroNuvem>
where
    T: Send + 'static,
    F: FnOnce() -> Result<T, ErroNuvem> + Send + 'static,
{
    tauri::async_runtime::spawn_blocking(f)
        .await
        .map_err(|_| erro_cofre("O acesso ao Cofre do Windows foi interrompido."))?
}

pub(super) async fn ler_credencial() -> Result<Option<Credencial>, ErroNuvem> {
    let Some(texto) = no_cofre(cofre::ler).await? else {
        return Ok(None);
    };
    let danificada = || {
        erro_cofre(format!(
            "A credencial {ALVO_COFRE} está danificada. Apague e cole de novo em Conta na nuvem."
        ))
    };
    let guardada: Credencial = serde_json::from_str(&texto).map_err(|_| danificada())?;
    // Editada à mão fora do app: só passa a forma que o app grava, que é
    // também o que cabe num cabeçalho HTTP.
    validar_credencial(&guardada.client_id, &guardada.client_secret)
        .map(Some)
        .map_err(|_| danificada())
}
