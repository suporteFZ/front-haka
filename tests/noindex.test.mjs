// Testes da regra de noindex por ambiente (src/utils/noindex.ts). Rodar: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { deveBloquearIndexacao } from "../src/utils/noindex.ts";

const OFICIAL = "https://haka.com.br";

test("subdomínio de apresentação não é indexado", () => {
  assert.equal(deveBloquearIndexacao("haka.fzcommerce.com.br", OFICIAL), true);
});

test("domínio oficial é indexado (com ou sem www e porta)", () => {
  assert.equal(deveBloquearIndexacao("haka.com.br", OFICIAL), false);
  assert.equal(deveBloquearIndexacao("www.haka.com.br", OFICIAL), false);
  assert.equal(deveBloquearIndexacao("HAKA.com.br:443", OFICIAL), false);
});

test("NOINDEX força o resultado", () => {
  assert.equal(deveBloquearIndexacao("haka.com.br", OFICIAL, "true"), true);
  assert.equal(deveBloquearIndexacao("haka.fzcommerce.com.br", OFICIAL, "false"), false);
});

test("x-forwarded-host com vários valores usa o primeiro", () => {
  assert.equal(deveBloquearIndexacao("haka.com.br, proxy.interno", OFICIAL), false);
});
