// Login do ZenSpy no app de IA (OAuth 2.1 do MCP), sem chave pra copiar.
// O app (Claude, ChatGPT...) recebe o endereco unico .../functions/v1/zenspy-ia, leva 401 com o caminho
// dos metadados, descobre o servidor de login (o proprio Supabase Auth, /auth/v1), abre a tela de
// autorizacao do ZenSpy (autorizar.html) e volta com um token do assinante. A cada chamada a funcao
// confere o token no Supabase Auth e se a assinatura segue ativa: quem perde a assinatura perde o acesso.
// So funciona depois de ligar o "OAuth Server" no painel do Supabase (pede o sim do Bruno).
// Funcoes puras aqui pra dar pra testar sem rede.

export const META = "/.well-known/oauth-protected-resource";

// endereco publico do conector (o que o assinante cola no app)
export const recurso = (sbUrl: string) => `${sbUrl.replace(/\/+$/, "")}/functions/v1/zenspy-ia`;

// RFC 9728: quem e o servidor de login deste recurso
export function metadados(sbUrl: string) {
  const base = sbUrl.replace(/\/+$/, "");
  return {
    resource: recurso(base),
    authorization_servers: [`${base}/auth/v1`],
    bearer_methods_supported: ["header"],
    resource_name: "ZenSpy",
    resource_documentation: "https://zenspy.tech/",
  };
}

// cabecalho do 401 que manda o app pro login (MCP 2025-06-18 em diante)
export function desafio(sbUrl: string, tokenRuim = false) {
  const m = `${recurso(sbUrl)}${META}`;
  return tokenRuim
    ? `Bearer error="invalid_token", error_description="Login vencido ou sem acesso", resource_metadata="${m}"`
    : `Bearer resource_metadata="${m}"`;
}

// token do cabecalho Authorization. A chave anon/publica do Supabase nao conta como login.
export function tokenDe(auth: string | null, anon = ""): string | null {
  const m = /^Bearer\s+(\S+)\s*$/i.exec(auth || "");
  if (!m) return null;
  const t = m[1];
  if (anon && t === anon) return null;
  if (/^(sb_publishable_|sb_secret_)/.test(t)) return null;
  return t.split(".").length === 3 ? t : null;
}

// pedido dos metadados: o app pode pedir no fim do endereco ou no fim do endereco com a chave
export const ehMetadados = (caminho: string) => caminho.replace(/\/+$/, "").endsWith(META);

// assinante ativo: ativo e nao vencido (mesma regra do painel e das chaves)
export const ativo = (c: any, agora = new Date()) =>
  !!c && c.ativo === true && (!c.expira_em || new Date(c.expira_em) > agora);
