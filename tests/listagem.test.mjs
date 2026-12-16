// Testes das regras de listagem (src/utils/productUtils.ts). Rodar: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { expandProductsForListing, prioritizeFeaturedProducts } from "../src/utils/productUtils.ts";

const foto = (n) => ({ url: `/uploads/${n}.png` });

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

const duo = {
  id: 2,
  documentId: "duo",
  Nome: "Duo",
  slug: "duo",
  categorias: [{ id: 20, Nome: "Duo", slug: "duo" }],
  Configuracoes: [
    { id: 201, Nome: "Duo - Poltrona Reunião", Descricao: "Couro", Galeria: [foto("reuniao")] },
    { id: 202, Nome: "Duo - Poltrona Interlocutor", Descricao: "Tecido", Galeria: [foto("interlocutor")] },
    { id: 203, Nome: "duo - poltrona reunião ", Descricao: "Tecido", Galeria: [] },
  ],
};

test("configurações com o mesmo nome viram um único card (1 por modelo)", () => {
  const cards = expandProductsForListing([aura, duo]);
  assert.deepEqual(
    cards.map((c) => c.Nome),
    ["Aura - Giratória Multitask", "Duo - Poltrona Reunião", "Duo - Poltrona Interlocutor"]
  );
  assert.deepEqual(cards.map((c) => c.variantCount), [3, 2, 1]);
});

test("card agrupado usa a 1ª variação com foto, menor preço e leva a ela na PDP", () => {
  const [card] = expandProductsForListing([aura]);
  assert.equal(card.Galeria[0].url, "/uploads/preta.png");
  assert.equal(card.Preco, 800);
  const esperado = new URLSearchParams({ config: "Aura - Giratória Multitask", cfgId: "102" });
  assert.equal(card.slug, `aura?${esperado.toString()}`);
  assert.equal(card.Descricao, "Cadeira giratória");
});

test("card com uma variação mostra o acabamento dela", () => {
  const cards = expandProductsForListing([duo]);
  assert.equal(cards[1].Descricao, "Tecido");
});

// A API do Strapi já filtra os produtos pelo termo; aqui só se escolhem as configurações que batem.
test("busca por acabamento mostra só a variação que bate com o termo", () => {
  const cards = expandProductsForListing([aura], "tela cinza");
  assert.deepEqual(cards.map((c) => c.Nome), ["Aura - Giratória Multitask"]);
  assert.equal(cards[0].variantCount, 1);
});

test("destaques sobem para o topo na ordem do admin", () => {
  const cards = expandProductsForListing([aura, duo]);
  const ordenados = prioritizeFeaturedProducts(cards, [{ documentId: "duo" }]);
  assert.deepEqual(ordenados.map((c) => c.documentId), ["duo", "duo", "aura"]);
});
