// Endereco do projeto Supabase e a chave publica (anon).
// A chave anon pode ficar publica: o banco so libera dados para clientes cadastrados.
window.ZENCI_CONFIG = {
  url: "https://ixyjsyuyheyjpumkllrf.supabase.co",
  anonKey: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Iml4eWpzeXV5aGV5anB1bWtsbHJmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU3OTEwNzMsImV4cCI6MjExMTM2NzA3M30.fbJgd-ic3tDRvxu7eYFaDPDi6b6QjYSo8HpBBrXLMS0"
,
  // false = so entra quem a compra (webhook da Kiwify) ja cadastrou. Ligue depois de publicar o webhook.
  criarUsuario: true,
  // true depois que o e-mail de acesso passar a mandar o codigo de 6 digitos ({{ .Token }})
  codigoNoEmail: false,
  // Links de checkout da Kiwify. Vazio = o botao abre o WhatsApp com o plano escolhido.
  checkout: {
    mensal: "https://pay.kiwify.com.br/RVGhIe5",
    semestral: "https://pay.kiwify.com.br/CePskzc",
    anual: "https://pay.kiwify.com.br/XzEp0qt"
  },
  // Faixa dos fundadores. cupom vazio = faixa escondida.
  fundador: {
    cupom: "",
    texto: "use o cupom {cupom} no plano mensal e paga R$ 37 por mês. Só para os 50 primeiros."
  }
};
