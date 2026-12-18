// Usado só pelos testes: deixa o Node resolver imports relativos sem extensão (ex.: "./api")
// para o arquivo .ts correspondente, como o Next/TypeScript faz.
export async function resolve(specifier, context, nextResolve) {
  try {
    return await nextResolve(specifier, context);
  } catch (err) {
    if (err?.code === "ERR_MODULE_NOT_FOUND" && specifier.startsWith(".") && !/\.[cm]?[jt]s$/.test(specifier)) {
      return nextResolve(`${specifier}.ts`, context);
    }
    throw err;
  }
}
