// Testes dos geradores de SEO (src/utils/seo.ts). Rodar: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";

// seo.ts importa "./api" sem extensão (padrão do Next); o resolvedor acha o .ts
register("./_ts-resolver.mjs", import.meta.url);
const { textoCurto, descricaoProduto, generateOrganizationSchema, generateProductSchema } = await import(
  "../src/utils/seo.ts"
);

const globalStrapi = {
  Whatsapp_numero: "+55 (45) 3379-1891",
  Footer: {
    email: "contato@haka.com.br",
    telefone: "+55 (45) 3379-1891",
    cidade: "Toledo - PR",
    redes_sociais: [
      { Link_rede: "https://www.instagram.com/haka.cadeiras/" },
      { Link_rede: "https://www.facebook.com/haka.toledo/" },
    ],
  },
};

test("textoCurto limpa marcação e corta sem quebrar palavra", () => {
  assert.equal(textoCurto("**Olá**   mundo\n\n# título"), "Olá mundo título");
  const t = textoCurto("palavra ".repeat(40), 30);
  assert.ok(t.length <= 30);
  assert.ok(t.endsWith("…"));
  assert.ok(!t.includes("palavr…"));
});

test("descrição do produto completa o subtítulo curto com o texto", () => {
  const d = descricaoProduto({
    Nome: "Yon",
    Subtitulo: "Conectada ao seu estilo.",
    Texto: "Cadeira giratória com encosto em tela e regulagens completas para o dia a dia no escritório.",
  });
  assert.ok(d.startsWith("Conectada ao seu estilo. Cadeira giratória"));
  assert.ok(d.length <= 160);
  assert.match(descricaoProduto({ Nome: "Aura" }), /Aura/);
});

test("Organization usa os dados do Global, sem valores inventados", () => {
  const org = generateOrganizationSchema(globalStrapi);
  assert.equal(org.telephone, "+55-45-3379-1891");
  assert.equal(org.email, "contato@haka.com.br");
  assert.deepEqual(org.sameAs, [
    "https://www.instagram.com/haka.cadeiras/",
    "https://www.facebook.com/haka.toledo/",
  ]);
  assert.equal(org.address.addressLocality, "Toledo");
  assert.equal(org.address.addressRegion, "PR");
  assert.equal(org.legalName, undefined);
  assert.ok(!JSON.stringify(org).includes("99999"));
});

test("Organization sem Global não inventa contato", () => {
  const org = generateOrganizationSchema(undefined);
  assert.equal(org.telephone, undefined);
  assert.equal(org.email, undefined);
  assert.equal(org.sameAs, undefined);
});

test("produto sem preço (sob consulta) não leva oferta; com preço leva", () => {
  const semPreco = generateProductSchema({ Nome: "Yon", slug: "yon", Subtitulo: "Conectada." });
  assert.equal(semPreco.offers, undefined);
  const comPreco = generateProductSchema({ Nome: "X", slug: "x", Variacoes: [{ Preco: 1500 }] });
  assert.equal(comPreco.offers.price, "1500.00");
});
