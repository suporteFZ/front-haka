/**
 * Regras de catálogo compartilhadas por listagens, busca e PDP.
 * Principal: expandProductsForListing() gera UM card por produto (linha), juntando todas as
 * configurações (modelos e acabamentos), com "N modelos" / "N acabamentos" (variantLabel).
 * Ver docs/05-funcionalidades/listagem-busca.md e docs/adr/0003-configuracao-vira-card.md
 */
/**
 * Campos que as listagens (categoria, marca, catálogo e busca) pedem ao Strapi.
 * Só o que expandProductsForListing usa para montar o card. Antes as listagens pediam
 * tudo (populate=* em variações, configurações e grupos, com todos os formatos de imagem):
 * ~5,5 MB para o catálogo inteiro; com esta lista, ~0,6 MB e resultado idêntico.
 * Se o card passar a usar outro campo, acrescente-o aqui.
 */
const camposLista = (chave: string, campos: string[]) =>
  campos.map((c, i) => `${chave}[${i}]=${c}`).join("&");

export const CAMPOS_LISTAGEM = [
  camposLista("fields", ["Nome", "slug", "Subtitulo", "Preco", "Preco_promocional", "Parcelas", "Ativo"]),
  camposLista("populate[marca][fields]", ["Nome", "slug"]),
  camposLista("populate[categorias][fields]", ["Nome", "slug"]),
  camposLista("populate[Galeria][fields]", ["url", "alternativeText"]),
  camposLista("populate[Foto_mais_vendidos][fields]", ["url", "alternativeText"]),
  camposLista("populate[Configuracoes][fields]", ["Nome", "Codigo", "Descricao", "Preco", "Preco_promocional"]),
  camposLista("populate[Configuracoes][populate][Galeria][fields]", ["url", "alternativeText"]),
  camposLista("populate[Configuracoes][populate][categorias][fields]", ["Nome", "slug"]),
  camposLista("populate[Grupos_variacao][fields]", ["Titulo"]),
  camposLista("populate[Grupos_variacao][populate][Opcoes][fields]", ["Nome", "Preco", "Preco_promocional"]),
  camposLista("populate[Grupos_variacao][populate][Opcoes][populate][Galeria][fields]", ["url", "alternativeText"]),
  camposLista("populate[Variacoes][fields]", ["Nome_cor", "Preco", "Preco_promocional", "Preco_diferenciado"]),
  camposLista("populate[Variacoes][populate][Miniatura][fields]", ["url"]),
  camposLista("populate[Variacoes][populate][Galeria][fields]", ["url"]),
].join("&");

/**
 * Compara se duas configurações são equivalentes.
 * Prioriza a comparação por ID único do Strapi.
 * Se não houver ID, compara por referência ou por Nome + Descricao + Codigo.
 */
export function isConfigEqual(
  a?: ConfiguracaoItem | null,
  b?: ConfiguracaoItem | null
): boolean {
  if (!a || !b) return false;
  if (a === b) return true;
  if (a.id !== undefined && b.id !== undefined && a.id !== null && b.id !== null) {
    return String(a.id) === String(b.id);
  }
  return (
    a.Nome === b.Nome &&
    (a.Descricao || "") === (b.Descricao || "") &&
    (a.Codigo || "") === (b.Codigo || "")
  );
}

export interface ConfiguracaoItem {
  id?: number | string;
  Nome: string;
  Codigo?: string;
  Foto?: any;
  Galeria?: any[];
  Preco?: number;
  Preco_promocional?: number;
  Preco_adicional?: number;
  Cor_hex?: string;
  Descricao?: string;
  categorias?: Array<{
    id?: number | string;
    documentId?: string;
    Nome?: string;
    slug?: string;
  }>;
}

/**
 * Extrai todas as categorias atribuídas a uma entidade (produto ou configuração/modelo),
 * a partir do campo `categorias`.
 */
export function getEntityCategories(entity: any): any[] {
  if (!entity || !Array.isArray(entity.categorias)) return [];
  return entity.categorias.filter(Boolean);
}

/**
 * Retorna as configurações (variações/modelos de produto) de um produto.
 * Suporta o novo campo `Configuracoes` do Strapi e retrocompatibilidade com grupo "Configuração" de `Grupos_variacao`.
 */
export function getProductConfigurations(product: any): ConfiguracaoItem[] {
  if (!product) return [];

  // 1. Campo dedicado oficial no Strapi
  if (product.Configuracoes && Array.isArray(product.Configuracoes) && product.Configuracoes.length > 0) {
    return product.Configuracoes;
  }

  // 2. Retrocompatibilidade: busca grupo com título "Configuração" / "Configurações" dentro de Grupos_variacao
  if (product.Grupos_variacao && Array.isArray(product.Grupos_variacao)) {
    const configGroup = product.Grupos_variacao.find((g: any) =>
      g.Titulo?.toLowerCase().trim().startsWith("configura")
    );
    if (configGroup?.Opcoes && Array.isArray(configGroup.Opcoes)) {
      return configGroup.Opcoes;
    }
  }

  return [];
}

/**
 * Retorna apenas os grupos de componentes e acessórios (ex: Bases, Braços, etc.),
 * excluindo o grupo "Configuração" se ele foi usado para cadastrar os modelos.
 */
export function getAccessoryGroups(product: any): any[] {
  if (!product?.Grupos_variacao || !Array.isArray(product.Grupos_variacao)) return [];
  return product.Grupos_variacao.filter(
    (g: any) => !g.Titulo?.toLowerCase().trim().startsWith("configura")
  );
}

/**
 * Expande produtos que possuem configurações individuais em cards separados para listagens
 * (Busca, Categorias e Catálogo), exibindo cada variação com sua própria foto e título.
 * Se `query` for fornecida e não corresponder ao nome do produto como um todo, filtra
 * apenas as configurações que correspondam ao termo pesquisado.
 * Se `targetCategorySlugs` for fornecido, respeita o campo de categoria individual de cada
 * modelo (ou do produto se o modelo não tiver categoria própria).
 */
export function expandProductsForListing(
  products: any[],
  query?: string,
  targetCategorySlugs?: string | string[]
): any[] {
  if (!Array.isArray(products)) return [];
  const result: any[] = [];
  const cleanQuery = query?.trim().toLowerCase();

  const allowedSlugs = targetCategorySlugs
    ? (Array.isArray(targetCategorySlugs) ? targetCategorySlugs : [targetCategorySlugs])
        .filter(Boolean)
        .map((s) => s.toLowerCase().trim())
    : null;

  for (const product of products) {
    const configs = getProductConfigurations(product);

    if (configs && configs.length > 0) {
      // Se tiver query, verifica se a query dá match no nome do produto, marca ou categorias
      const prodCats = getEntityCategories(product);
      const categoryMatchesQuery = prodCats.some((c) =>
        c.Nome?.toLowerCase().includes(cleanQuery)
      );
      const productMatchesQuery =
        !cleanQuery ||
        product.Nome?.toLowerCase().includes(cleanQuery) ||
        product.Subtitulo?.toLowerCase().includes(cleanQuery) ||
        product.marca?.Nome?.toLowerCase().includes(cleanQuery) ||
        categoryMatchesQuery;

      let targetConfigs = productMatchesQuery
        ? configs
        : configs.filter((cfg: any) =>
            cfg.Nome?.toLowerCase().includes(cleanQuery!) ||
            cfg.Codigo?.toLowerCase().includes(cleanQuery!) ||
            cfg.Descricao?.toLowerCase().includes(cleanQuery!)
          );

      if (targetConfigs.length === 0) {
        targetConfigs = configs;
      }

      // Se estivermos em uma listagem de categoria específica, filtra apenas as configurações
      // cuja categoria própria (ou herdada do produto) corresponda às categorias permitidas
      if (allowedSlugs && allowedSlugs.length > 0) {
        targetConfigs = targetConfigs.filter((cfg: any) => {
          const cfgCats = getEntityCategories(cfg);
          const prodCats = getEntityCategories(product);

          // Se a configuração possui categorias próprias atribuídas, usa as dela
          if (cfgCats.length > 0) {
            return cfgCats.some((c) => {
              const s = c.slug?.toLowerCase()?.trim();
              return s && allowedSlugs.includes(s);
            });
          }

          // Se a configuração não definiu nenhuma categoria própria, herda as categorias do produto pai
          if (prodCats.length > 0) {
            return prodCats.some((c) => {
              const s = c.slug?.toLowerCase()?.trim();
              return s && allowedSlugs.includes(s);
            });
          }

          return false;
        });
      }

      // UM card por produto (linha): todas as configurações (modelos e acabamentos) entram no mesmo card.
      // Ex.: Yon tem 6 configurações com nomes diferentes → 1 card "Yon" com "6 modelos";
      // Aura tem 6 configurações com o mesmo nome → 1 card "Aura - Giratória Multitask" com "6 acabamentos".
      // As variações continuam todas na página do produto (seletor de modelo/configuração).
      [targetConfigs].forEach((groupCfgs: any[], idx: number) => {
        // Card usa a 1ª configuração que tem foto (ou a 1ª, se nenhuma tiver)
        const cfg =
          groupCfgs.find((c: any) => Array.isArray(c.Galeria) && c.Galeria.some((img: any) => img?.url)) ||
          groupCfgs[0];
        const variantCount = groupCfgs.length;
        const modelCount = new Set(groupCfgs.map((c: any) => String(c?.Nome || "").trim().toLowerCase())).size;
        const variantLabel =
          variantCount <= 1
            ? undefined
            : modelCount > 1
            ? `${modelCount} modelos`
            : `${variantCount} acabamentos`;

        const rootGaleria = Array.isArray(product.Galeria) ? product.Galeria : [];

        // Fotos exclusivas desta configuração específica: APENAS do campo Galeria (ignora campo Foto)
        const cfgPhotos: any[] = [];
        if (Array.isArray(cfg.Galeria)) {
          cfg.Galeria.forEach((img: any) => {
            if (img?.url && !cfgPhotos.some((p) => p.url === img.url)) {
              cfgPhotos.push(img);
            }
          });
        }

        // Se a configuração possui fotos próprias, o card usa EXCLUSIVAMENTE as fotos dela.
        // Se ela tiver apenas 1 foto, o card terá apenas 1 foto (não puxa foto de outra variação no hover!).
        let cardGaleria: any[] = [];
        if (cfgPhotos.length > 0) {
          cardGaleria = cfgPhotos;
        } else if (rootGaleria.length > 0) {
          cardGaleria = rootGaleria;
        }

        // Título: com vários modelos, o nome da linha (produto); com um só modelo, o nome dele
        // (limpo para não duplicar se a opção já contiver o nome do produto)
        const configTitle =
          modelCount > 1
            ? product.Nome
            : cfg.Nome.toLowerCase().includes(product.Nome.toLowerCase())
            ? cfg.Nome
            : `${product.Nome} — ${cfg.Nome}`;

        const params = new URLSearchParams();
        params.set("config", cfg.Nome);
        if (cfg.id !== undefined && cfg.id !== null) {
          params.set("cfgId", String(cfg.id));
        }

        // Categorias do card: união das categorias próprias das configurações do grupo; sem nenhuma, herda do produto
        const cfgCatsMap = new Map<string, any>();
        groupCfgs.forEach((c: any) => {
          getEntityCategories(c).forEach((cat: any) => {
            const k = String(cat.slug || cat.id || cat.Nome);
            if (!cfgCatsMap.has(k)) cfgCatsMap.set(k, cat);
          });
        });
        const cfgCats = Array.from(cfgCatsMap.values());
        const prodCats = getEntityCategories(product);
        const effectiveCats = cfgCats.length > 0 ? cfgCats : prodCats;
        const primaryCategoria = effectiveCats[0] || null;

        // Menor preço entre as variações do grupo (sem preço → usa o do produto; o card mostra "Sob consulta" se nada)
        const minOf = (field: string) => {
          const vals = groupCfgs.map((c: any) => Number(c?.[field] || 0)).filter((v: number) => v > 0);
          return vals.length > 0 ? Math.min(...vals) : undefined;
        };

        // Texto de apoio: com 1 variação, o acabamento dela; com várias, o subtítulo do produto
        const supportText =
          variantCount > 1
            ? product.Subtitulo || cfg.Descricao
            : cfg.Descricao || product.Subtitulo;

        // Limpa payloads pesados para não inflar o HTML da página (otimização crítica de payload e Schema.org)
        result.push({
          id: `${product.id}-cfg-${cfg.id || idx}`,
          originalId: product.id,
          documentId: product.documentId,
          Nome: configTitle,
          slug: `${product.slug}?${params.toString()}`,
          Subtitulo: supportText,
          Descricao: supportText,
          Preco: minOf("Preco") || product.Preco,
          Preco_promocional: minOf("Preco_promocional") || product.Preco_promocional,
          Preco_diferenciado: product.Preco_diferenciado,
          Parcelas: product.Parcelas,
          Ativo: product.Ativo !== false,
          marca: product.marca ? { Nome: product.marca.Nome, slug: product.marca.slug } : undefined,
          categoria: primaryCategoria ? { id: primaryCategoria.id, Nome: primaryCategoria.Nome, slug: primaryCategoria.slug } : undefined,
          categorias: effectiveCats.map((c: any) => ({ id: c.id, Nome: c.Nome, slug: c.slug })),
          Galeria: cardGaleria.slice(0, 3).map((img: any) => ({ url: img.url, alternativeText: img.alternativeText || null })),
          Imagem_destaque: product.Imagem_destaque?.url ? { url: product.Imagem_destaque.url, alternativeText: product.Imagem_destaque.alternativeText || null } : undefined,
          Foto_mais_vendidos: product.Foto_mais_vendidos?.url ? { url: product.Foto_mais_vendidos.url, alternativeText: product.Foto_mais_vendidos.alternativeText || null } : undefined,
          Grupos_variacao: [],
          Variacoes: [],
          isConfigurationCard: true,
          configurationName: cfg.Nome,
          configurationId: cfg.id,
          variantCount,
          variantLabel,
        });
      });
    } else {
      // Produto padrão sem configurações: se estamos filtrando por categoria, valida se ele bate
      if (allowedSlugs && allowedSlugs.length > 0) {
        const prodCats = getEntityCategories(product);
        const matchesCategory = prodCats.some((c) => {
          const s = c.slug?.toLowerCase()?.trim();
          return s && allowedSlugs.includes(s);
        });
        if (!matchesCategory) {
          continue;
        }
      }
      const prodCats = getEntityCategories(product);
      const primaryCategoria = prodCats[0] || null;

      result.push({
        id: product.id,
        originalId: product.id,
        documentId: product.documentId,
        Nome: product.Nome,
        slug: product.slug,
        Subtitulo: product.Subtitulo,
        Descricao: product.Descricao || product.Subtitulo,
        Preco: product.Preco,
        Preco_promocional: product.Preco_promocional,
        Preco_diferenciado: product.Preco_diferenciado,
        Parcelas: product.Parcelas,
        Ativo: product.Ativo !== false,
        marca: product.marca ? { Nome: product.marca.Nome, slug: product.marca.slug } : undefined,
        categoria: primaryCategoria ? { id: primaryCategoria.id, Nome: primaryCategoria.Nome, slug: primaryCategoria.slug } : undefined,
        categorias: prodCats.map((c: any) => ({ id: c.id, Nome: c.Nome, slug: c.slug })),
        Galeria: Array.isArray(product.Galeria)
          ? product.Galeria.slice(0, 3).map((img: any) => ({ url: img.url, alternativeText: img.alternativeText || null }))
          : undefined,
        Imagem_destaque: product.Imagem_destaque?.url ? { url: product.Imagem_destaque.url, alternativeText: product.Imagem_destaque.alternativeText || null } : undefined,
        Foto_mais_vendidos: product.Foto_mais_vendidos?.url ? { url: product.Foto_mais_vendidos.url, alternativeText: product.Foto_mais_vendidos.alternativeText || null } : undefined,
        Variacoes: Array.isArray(product.Variacoes)
          ? product.Variacoes.slice(0, 8).map((v: any) => ({
              Nome_cor: v.Nome_cor,
              Preco: v.Preco,
              Preco_promocional: v.Preco_promocional,
              Preco_diferenciado: v.Preco_diferenciado,
              Miniatura: v.Miniatura?.url ? { url: v.Miniatura.url } : undefined,
              Galeria: Array.isArray(v.Galeria) ? v.Galeria.slice(0, 2).map((img: any) => ({ url: img.url })) : undefined,
            }))
          : [],
        Grupos_variacao: [],
      });
    }
  }

  return result;
}

/**
 * Coloca no topo da listagem os produtos escolhidos no campo "Produtos_destaque"
 * da Categoria ou da Marca no Strapi, na mesma ordem em que foram arrastados no admin.
 * Os demais produtos seguem na ordem normal da consulta, logo depois dos destaques.
 * Funciona com cards expandidos por configuração: todos os cards do mesmo produto
 * (mesmo documentId) sobem juntos, mantendo a ordem entre eles.
 */
export function prioritizeFeaturedProducts<T extends { documentId?: string }>(
  products: T[],
  featured: Array<{ documentId?: string } | null | undefined> | null | undefined
): T[] {
  if (!Array.isArray(products) || !Array.isArray(featured) || featured.length === 0) {
    return products;
  }

  const rank = new Map<string, number>();
  featured.forEach((item, idx) => {
    const docId = item?.documentId;
    if (docId && !rank.has(docId)) rank.set(docId, idx);
  });
  if (rank.size === 0) return products;

  const destaque: Array<{ item: T; pos: number; idx: number }> = [];
  const resto: T[] = [];
  products.forEach((item, idx) => {
    const pos = item?.documentId ? rank.get(item.documentId) : undefined;
    if (pos === undefined) {
      resto.push(item);
    } else {
      destaque.push({ item, pos, idx });
    }
  });

  destaque.sort((a, b) => a.pos - b.pos || a.idx - b.idx);
  return [...destaque.map((d) => d.item), ...resto];
}
