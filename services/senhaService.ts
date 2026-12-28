import { API_URL } from "./api_url";

async function postSenha(path: string, body: object, mensagemPadrao: string): Promise<void> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}/senha/${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error("Sem conexão com o servidor. Verifique sua internet e tente novamente.");
  }

  if (response.ok) return;

  // Só o 400 traz uma mensagem escrita para o usuário (validação ou link expirado).
  const json = response.status === 400 ? await response.json().catch(() => null) : null;
  throw new Error(json?.erros?.[0] ?? mensagemPadrao);
}

export function solicitarRedefinicaoSenha(email: string): Promise<void> {
  return postSenha("esqueci", { email }, "Não foi possível enviar o e-mail. Tente novamente.");
}

export function redefinirSenha(token: string, novaSenha: string): Promise<void> {
  return postSenha(
    "redefinir",
    { token, novaSenha },
    "Não foi possível redefinir a senha. Tente novamente."
  );
}
