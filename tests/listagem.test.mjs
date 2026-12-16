// Testes das regras de listagem (src/utils/productUtils.ts). Rodar: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { expandProductsForListing, prioritizeFeaturedProducts } from "../src/utils/productUtils.ts";

const foto = (n) => ({ url: `/uploads/${n}.png` });

// Linha com um único modelo em vários acabamentos
const aura = {
  id: 1,
  documentId: "aura",
  Nome: "Aura",
  slug: "aura",
  Subtitulo: "Cadeira giratória",
  categorias: [{ id: 10, Nome: "Aura", slug: "aura" }],
  Configuracoes: [
    { id: 101, Nome: "Aura - Giratória Multitask", Descricao: "Tecido / Base Alumínio Polido", Galeria: [] },
    { id: 102, Nome: "Aura - Giratória Multitask", Descricao: "Tela Preta / Base Preta", Galeria: [foto("preta")], Preco: 900 },
    { id: 103, Nome: "Aura - Giratória Multitask", Descricao: "Tela Cinza / Base Cinza", Galeria: [foto("cinza")], Preco: 800 },
  ],
};

// Linha com vários modelos (nomes diferentes)
const yon = {
  id: 2,
  documentId: "yon",
  Nome: "Yon",
  slug: "yon",
  Subtitulo: "Linha Yon",
  categorias: [{ id: 20, Nome: "Yon", slug: "yon" }],
  Configuracoes: [
    { id: 201, Nome: "Yon - Giratória Vermelho Aurora", Descricao: "Base vermelha", Galeria: [foto("vermelha")] },
    { id: 202, Nome: "Yon - Giratória Azul Profundo", Descricao: "Base azul", Galeria: [foto("azul")] },
    { id: 203, Nome: "Yon - Aproximação", Descricao: "Fixa", Galeria: [] },
  ],
};

// Linha com uma única configuração
const solo = {
  id: 3,
  documentId: "solo",
  Nome: "Solo",
  slug: "solo",
  Subtitulo: "Banqueta",
  categorias: [{ id: 30, Nome: "Solo", slug: "solo" }],
  Configuracoes: [{ id: 301, Nome: "Solo - Banqueta", Descricao: "Assento Couro", Galeria: [foto("solo")] }],
};

test("cada linha (produto) vira um único card", () => {
  const cards = expandProductsForListing([aura, yon, solo]);
  assert.deepEqual(cards.map((c) => c.documentId), ["aura", "yon", "solo"]);
});

test("título e texto do card conforme modelos e acabamentos", () => {
  const [a, y, s] = expandProductsForListing([aura, yon, solo]);
  // um modelo só: nome do modelo + "N acabamentos"
  assert.equal(a.Nome, "Aura - Giratória Multitask");
  assert.equal(a.variantLabel, "3 acabamentos");
  // vários modelos: nome da linha + "N modelos"
  assert.equal(y.Nome, "Yon");
  assert.equal(y.variantLabel, "3 modelos");
  // uma configuração: sem texto de agrupamento e com o acabamento como descrição
  assert.equal(s.variantLabel, undefined);
  assert.equal(s.Descricao, "Assento Couro");
});

test("card agrupado usa a 1ª variação com foto, menor preço e leva a ela na PDP", () => {
  const [card] = expandProductsForListing([aura]);
  assert.equal(card.Galeria[0].url, "/uploads/preta.png");
  assert.equal(card.Preco, 800);
  const esperado = new URLSearchParams({ config: "Aura - Giratória Multitask", cfgId: "102" });
  assert.equal(card.slug, `aura?${esperado.toString()}`);
  assert.equal(card.Descricao, "Cadeira giratória");
});

// A API do Strapi já filtra os produtos pelo termo; aqui só se escolhem as configurações que batem.
test("busca por acabamento mostra só a variação que bate com o termo", () => {
  const cards = expandProductsForListing([aura], "tela cinza");
  assert.equal(cards.length, 1);
  assert.equal(cards[0].variantCount, 1);
  assert.equal(cards[0].Galeria[0].url, "/uploads/cinza.png");
});

test("destaques sobem para o topo na ordem do admin", () => {
  const cards = expandProductsForListing([aura, yon, solo]);
  const ordenados = prioritizeFeaturedProducts(cards, [{ documentId: "solo" }, { documentId: "yon" }]);
  assert.deepEqual(ordenados.map((c) => c.documentId), ["solo", "yon", "aura"]);
});
