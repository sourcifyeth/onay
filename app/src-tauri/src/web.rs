//! Reads an answer of the Blockscout PRO API for the webview. The API
//! sends no CORS header, so the webview cannot read its answers. Only
//! this one site is allowed.

use std::time::Duration;

use reqwest::{Client, redirect::Policy};
use serde::Serialize;
use tauri::State;

/// The sites that the app asks for the webview. NATIVE_SITES in
/// src/context/native.ts holds the same list.
const ALLOWED: &[&str] = &["https://api.blockscout.com/"];

/// The cap of one answer. The same as MAX_ANSWER in
/// src/context/explorers.ts.
const MAX_ANSWER: usize = 2 * 1024 * 1024;

const TIMEOUT: Duration = Duration::from_secs(30);

/// `WebAnswer` in src/messages.ts mirrors this.
#[derive(Debug, PartialEq, Serialize)]
pub struct WebAnswer {
    status: u16,
    body: String,
}

/// True if the URL starts with an allowed site and has only the
/// characters a URL is made of.
pub fn allowed(url: &str) -> bool {
    ALLOWED.iter().any(|site| url.starts_with(site))
        && url
            .bytes()
            .all(|c| c.is_ascii_alphanumeric() || b"-._~:/?#[]@!$&'()*+,;=%".contains(&c))
}

/// The client for the requests of the webview. It follows no redirect,
/// so each answer comes from the site that was asked.
pub fn client(agent: &str) -> Result<Client, String> {
    Client::builder()
        .user_agent(agent)
        .timeout(TIMEOUT)
        .redirect(Policy::none())
        .build()
        .map_err(|err| err.to_string())
}

/// The text of a failure, with no URL in it. The query of a URL can
/// hold the API key of the user.
fn failure(err: reqwest::Error) -> String {
    if err.is_timeout() {
        "no answer in time".to_string()
    } else {
        err.without_url().to_string()
    }
}

/// The status and the body of a GET.
async fn get(client: &Client, url: &str) -> Result<WebAnswer, String> {
    let mut response = client.get(url).send().await.map_err(failure)?;
    let status = response.status().as_u16();
    let mut body = Vec::new();
    while let Some(chunk) = response.chunk().await.map_err(failure)? {
        if body.len() + chunk.len() > MAX_ANSWER {
            return Err("the answer is larger than 2 MB".to_string());
        }
        body.extend_from_slice(&chunk);
    }
    Ok(WebAnswer {
        status,
        body: String::from_utf8_lossy(&body).into_owned(),
    })
}

#[tauri::command]
pub async fn web_get(client: State<'_, Client>, url: String) -> Result<WebAnswer, String> {
    if !allowed(&url) {
        return Err("not an allowed site".to_string());
    }
    get(&client, &url).await
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::{Read, Write};
    use std::net::TcpListener;
    use std::thread;

    /// A server that gives one answer to one request. Gives its URL,
    /// with a key in the query.
    fn serve(answer: String) -> String {
        let listener = TcpListener::bind("127.0.0.1:0").unwrap();
        let port = listener.local_addr().unwrap().port();
        thread::spawn(move || {
            let (mut stream, _) = listener.accept().unwrap();
            let mut request = [0u8; 4096];
            let _ = stream.read(&mut request);
            let _ = stream.write_all(answer.as_bytes());
        });
        format!("http://127.0.0.1:{port}/1/api/v2/addresses/0x00?apikey=secretkey")
    }

    fn answer(status: &str, headers: &str, body: &str) -> String {
        format!(
            "HTTP/1.1 {status}\r\ncontent-length: {}\r\nconnection: close\r\n{headers}\r\n{body}",
            body.len()
        )
    }

    fn ask(url: &str) -> Result<WebAnswer, String> {
        let client = client("Onay/test").unwrap();
        tauri::async_runtime::block_on(get(&client, url))
    }

    #[test]
    fn allows_the_blockscout_api_only() {
        assert!(allowed(
            "https://api.blockscout.com/1/api/v2/addresses/0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48?apikey=abc"
        ));
        assert!(allowed(
            "https://api.blockscout.com/8453/api/v2/addresses/0x00/tokens?type=ERC-20&apikey=abc"
        ));
        assert!(!allowed("https://api.blockscout.com.evil.com/1/api"));
        assert!(!allowed("https://api.blockscout.com"));
        assert!(!allowed("http://api.blockscout.com/1/api"));
        assert!(!allowed("https://eth.blockscout.com/api/v2/addresses/0x00"));
        assert!(!allowed("https://evil.com/https://api.blockscout.com/"));
        assert!(!allowed("https://api.blockscout.com/1/api v2"));
        assert!(!allowed("file:///etc/passwd"));
    }

    #[test]
    fn gives_the_status_and_the_body() {
        let url = serve(answer("200 OK", "", "{\"hash\":\"0x00\"}"));
        assert_eq!(
            ask(&url),
            Ok(WebAnswer {
                status: 200,
                body: "{\"hash\":\"0x00\"}".to_string()
            })
        );
        let url = serve(answer(
            "402 Payment Required",
            "",
            "{\"message\":\"no key\"}",
        ));
        assert_eq!(ask(&url).unwrap().status, 402);
    }

    #[test]
    fn follows_no_redirect() {
        let url = serve(answer(
            "302 Found",
            "location: http://127.0.0.1:9/other\r\n",
            "",
        ));
        assert_eq!(ask(&url).unwrap().status, 302);
    }

    #[test]
    fn refuses_an_answer_above_the_cap() {
        let url = serve(answer("200 OK", "", &"a".repeat(MAX_ANSWER + 1)));
        assert_eq!(ask(&url), Err("the answer is larger than 2 MB".to_string()));
        let url = serve(answer("200 OK", "", &"a".repeat(MAX_ANSWER)));
        assert_eq!(ask(&url).unwrap().body.len(), MAX_ANSWER);
    }

    #[test]
    fn a_failure_names_no_url() {
        // The port is free again after the drop: nothing listens there.
        let port = {
            let listener = TcpListener::bind("127.0.0.1:0").unwrap();
            listener.local_addr().unwrap().port()
        };
        let error = ask(&format!("http://127.0.0.1:{port}/1/api?apikey=secretkey")).unwrap_err();
        assert!(!error.contains("secretkey"), "{error}");
        assert!(!error.contains("127.0.0.1"), "{error}");
    }
}
