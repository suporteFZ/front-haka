/**
 * Configurador de orçamento (tabela da Universal Office).
 *
 * A tabela vem do arquivo tabela-universal.json enviado pela Universal. Ele é carregado
 * pelo Strapi (single type "Configurador de Orçamento", campo Tabela). Sem arquivo lá,
 * a página /orcamentos mostra a mensagem de "sem produtos".
 *
 * Formato do JSON (o mesmo do configurador original):
 *   { atualizado, cores: Cor[], produtos: Produto[] }
 *   Produto.v = [medida, preço, preço amadeirado (0 = igual), código, lugares]
 */

export type Cor = {
  cod: string;
  nome: string;
  tipo: "solido" | "amadeirado" | "metal" | string;
  bg: string;
  real?: number;
};

export type Variacao = [string, number, number, string, string | number];

export type Produto = {
  l: string; // linha
  c: string; // categoria
  n: string; // nome
  d: string; // descrição
  o: string; // observação
  v: Variacao[];
};

export type Tabela = {
  atualizado?: string;
  cores: Cor[];
  produtos: Produto[];
};

export type ConfigOrcamento = {
  empresa: string;
  whatsapp: string;
  nota: string;
};

export type ItemOrcamento = {
  l: string;
  n: string;
  m: string;
  cod: string;
  mdf: string;
  met: string;
  p: number;
  q: number;
};

export const CONFIG_PADRAO: ConfigOrcamento = {
  empresa: "Universal Office",
  whatsapp: "554533791891",
  nota: "Valores unitários de tabela, sujeitos a alteração e confirmação no fechamento. Frete e montagem a combinar.",
};

export const brl = (v: number) =>
  v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export const nrm = (s: unknown) =>
  String(s ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

export const slug = (s: unknown) =>
  nrm(s)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/** Produto leva cor de estrutura (metal)? Mesmas regras do configurador original. */
export const temEstrutura = (g: Produto) =>
  /mesa|esta[cç][aã]o|composi|plataforma|pedestal|linha et|reuni/i.test(g.c + " " + g.n) &&
  !/acess/i.test(g.l);

/** Produto leva cor de tampo/MDF? Mesmas regras do configurador original. */
export const temMdf = (g: Produto) =>
  !/^(suporte|p[ée] avulso|par de p[ée]|calha|m[ãa]o francesa|lixeira|teclado|apoio para p[ée]s)/i.test(
    nrm(g.n).replace(/^\W+/, "")
  ) || /painel/i.test(g.n);

/** Preço da variação: amadeirado tem preço próprio quando a tabela informa (> 0). */
export function precoVariacao(v: Variacao, cor: Cor | undefined) {
  return cor && cor.tipo === "amadeirado" && v[2] > 0 ? v[2] : v[1];
}

/** Texto de busca de um produto (linha, categoria, nome, medidas e códigos). */
export function textoBusca(g: Produto) {
  return nrm([g.l, g.c, g.n, g.v.map((v) => `${v[0]} ${v[3]}`).join(" ")].join(" ")).replace(
    /\s*x\s*/g,
    "x"
  );
}

/** Encontra a linha a partir do parâmetro ?linha= (ex.: iconic-25mm, linha-et). */
export function achaLinha(linhas: string[], param: string | undefined | null) {
  const w = slug(param || "");
  if (!w) return null;
  return (
    linhas.find((l) => slug(l) === w) ||
    linhas.find((l) => slug(l).includes(w) || w.includes(slug(l))) ||
    null
  );
}

/** Garante que o JSON tem o formato esperado antes de usar. */
export function tabelaValida(d: unknown): d is Tabela {
  const t = d as Tabela;
  return Boolean(t && Array.isArray(t.cores) && Array.isArray(t.produtos) && t.produtos.length > 0);
}

export type Contato = { nome: string; emp: string; cid: string; obs: string };

/**
 * Mensagem do pedido enviada pelo WhatsApp, em lista.
 * Usa *negrito* do WhatsApp e quebra de linha \r\n: o WhatsApp Desktop (Windows) ignora
 * a quebra simples \n vinda do link wa.me e junta tudo num parágrafo só.
 */
export function textoPedido(cart: ItemOrcamento[], contato: Contato, empresa: string) {
  const total = cart.reduce((a, c) => a + c.p * c.q, 0);
  const qtd = cart.reduce((a, c) => a + c.q, 0);
  const f = (s: string) => s.trim();

  const L: string[] = [`*Pedido de orçamento · ${empresa}*`, ""];

  cart.forEach((c, k) => {
    L.push(`*${k + 1}. ${c.n}*`);
    L.push(`• Linha: ${c.l}`);
    L.push(`• Medida: ${c.m || "padrão"}${c.cod ? ` (cód. ${c.cod})` : ""}`);
    if (c.mdf) L.push(`• Cor do tampo: ${c.mdf}`);
    if (c.met) L.push(`• Cor da estrutura: ${c.met}`);
    L.push(`• Quantidade: ${c.q} × ${brl(c.p)} = *${brl(c.p * c.q)}*`);
    L.push("");
  });

  L.push(`*Total de tabela: ${brl(total)}*`);
  L.push(`${qtd} ${qtd === 1 ? "item" : "itens"}`);

  const dados = [
    f(contato.nome) && `• Nome: ${f(contato.nome)}`,
    f(contato.emp) && `• Empresa: ${f(contato.emp)}`,
    f(contato.cid) && `• Cidade: ${f(contato.cid)}`,
    f(contato.obs) && `• Observação: ${f(contato.obs)}`,
  ].filter(Boolean) as string[];
  if (dados.length) L.push("", "*Dados do cliente*", ...dados);

  return L.join("\r\n");
}

/**
 * CSS das amostras de cor. As texturas são imagens base64 grandes; em vez de repetir
 * o base64 no style de cada bolinha, gera uma regra por cor.
 */
export function cssAmostras(cores: Cor[]) {
  return cores
    .map((c) => {
      const cod = String(c.cod).replace(/["\\]/g, "");
      // remove só o que poderia fechar a regra/tag (o ";" é necessário em data:image/jpeg;base64)
      const bg = String(c.bg).replace(/[{}<>]/g, "");
      return `[data-amostra="${cod}"]{background:${bg}}`;
    })
    .join("\n");
}
