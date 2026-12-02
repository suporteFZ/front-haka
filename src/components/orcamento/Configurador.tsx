"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLenis } from "lenis/react";
import {
  type ConfigOrcamento,
  type Contato,
  type Cor,
  type ItemOrcamento,
  type Produto,
  type Tabela,
  type Variacao,
  achaLinha,
  brl,
  cssAmostras,
  nrm,
  precoVariacao,
  temEstrutura,
  temMdf,
  textoBusca,
  textoPedido,
} from "@/utils/orcamento";

const PAGE_SIZE = 12;
const CART_KEY = "uo_orc_cart"; // mesma chave do configurador original (mantém o carrinho de quem já usou)
const CONTATO_KEYS = ["nome", "emp", "cid"] as const;

type EstadoCard = { v: number; mdf: string; met: string; q: number };
const ESTADO_INICIAL: EstadoCard = { v: 0, mdf: "", met: "", q: 1 };

type Props = {
  tabela: Tabela;
  config: ConfigOrcamento;
  linhaInicial?: string;
  catInicial?: string;
  buscaInicial?: string;
};

const medidaLabel = (v: Variacao) => {
  const base = v[0] || "Padrão";
  if (!v[4]) return base;
  return typeof v[4] === "number" ? `${base} · ${v[4]} lugares` : `${base} · ${v[4]}`;
};

export default function Configurador({ tabela, config, linhaInicial, catInicial, buscaInicial }: Props) {
  const lenis = useLenis();
  const { cores, produtos } = tabela;

  const linhas = useMemo(() => [...new Set(produtos.map((g) => g.l))], [produtos]);
  const coresMdf = useMemo(() => cores.filter((c) => c.tipo !== "metal"), [cores]);
  const coresMetal = useMemo(() => cores.filter((c) => c.tipo === "metal"), [cores]);
  const corPorCod = useMemo(() => new Map(cores.map((c) => [c.cod, c])), [cores]);
  const indiceBusca = useMemo(() => produtos.map(textoBusca), [produtos]);
  const estiloAmostras = useMemo(() => cssAmostras(cores), [cores]);

  const [linha, setLinha] = useState<string | null>(() => achaLinha(linhas, linhaInicial));
  const [cat, setCat] = useState(catInicial || "");
  const [busca, setBusca] = useState(buscaInicial || "");
  const [buscaAtiva, setBuscaAtiva] = useState(buscaInicial || "");
  const [pagina, setPagina] = useState(1);
  const [estados, setEstados] = useState<Record<number, EstadoCard>>({});
  const [cart, setCart] = useState<ItemOrcamento[]>([]);
  const [contato, setContato] = useState<Contato>({ nome: "", emp: "", cid: "", obs: "" });
  const [cartAberto, setCartAberto] = useState(false);
  const [toast, setToast] = useState<{ msg: string; id: number } | null>(null);
  const [carregado, setCarregado] = useState(false);

  const topoListaRef = useRef<HTMLDivElement>(null);
  const nomeRef = useRef<HTMLInputElement>(null);
  const listaCartRef = useRef<HTMLUListElement>(null);
  const qtdLinhasCart = useRef(0);

  // ---------- Persistência (localStorage) ----------
  // Carrega após a montagem (mesmo padrão do CartContext) para não dar mismatch de SSR.
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    try {
      const salvo = JSON.parse(localStorage.getItem(CART_KEY) || "[]");
      if (Array.isArray(salvo)) setCart(salvo);
      const c: Partial<Contato> = {};
      CONTATO_KEYS.forEach((k) => {
        const v = localStorage.getItem("uo_orc_" + k);
        if (v) c[k] = v;
      });
      setContato((prev) => ({ ...prev, ...c }));
    } catch {}
    setCarregado(true);
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  useEffect(() => {
    if (!carregado) return;
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(cart));
    } catch {}
  }, [cart, carregado]);

  const atualizaContato = (k: keyof Contato, v: string) => {
    setContato((prev) => ({ ...prev, [k]: v }));
    if (k !== "obs") {
      try {
        localStorage.setItem("uo_orc_" + k, v);
      } catch {}
    }
  };

  // Ao entrar um item novo no orçamento, rola a lista até ele
  useEffect(() => {
    const el = listaCartRef.current;
    if (el && carregado && cart.length > qtdLinhasCart.current) {
      el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    }
    qtdLinhasCart.current = cart.length;
  }, [cart.length, carregado]);

  // ---------- Toast ----------
  const avisa = useCallback((msg: string) => setToast({ msg, id: Date.now() }), []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2400);
    return () => clearTimeout(t);
  }, [toast]);

  // ---------- Busca com debounce ----------
  useEffect(() => {
    const t = setTimeout(() => {
      setBuscaAtiva(busca);
      setPagina(1);
    }, 200);
    return () => clearTimeout(t);
  }, [busca]);

  // ---------- Gaveta do carrinho (mobile) ----------
  useEffect(() => {
    if (!cartAberto) return;
    lenis?.stop();
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setCartAberto(false);
    };
    const desktop = window.matchMedia("(min-width: 1024px)");
    const fechaNoDesktop = () => {
      if (desktop.matches) setCartAberto(false);
    };
    document.addEventListener("keydown", esc);
    desktop.addEventListener("change", fechaNoDesktop);
    return () => {
      lenis?.start();
      document.removeEventListener("keydown", esc);
      desktop.removeEventListener("change", fechaNoDesktop);
    };
  }, [cartAberto, lenis]);

  // ---------- Filtros ----------
  const daLinha = useMemo(
    () => produtos.map((g, i) => [g, i] as const).filter(([g]) => !linha || g.l === linha),
    [produtos, linha]
  );

  const categorias = useMemo(() => {
    const cont = new Map<string, number>();
    daLinha.forEach(([g]) => cont.set(g.c, (cont.get(g.c) || 0) + 1));
    return [...cont.entries()];
  }, [daLinha]);

  const catAtiva = cat && categorias.some(([c]) => c === cat) ? cat : "";

  const filtrados = useMemo(() => {
    const termos = nrm(buscaAtiva).trim().split(/\s+/).filter(Boolean);
    return daLinha.filter(
      ([g, i]) => (!catAtiva || g.c === catAtiva) && termos.every((t) => indiceBusca[i].includes(t))
    );
  }, [daLinha, catAtiva, buscaAtiva, indiceBusca]);

  const totalPaginas = Math.max(1, Math.ceil(filtrados.length / PAGE_SIZE));
  const paginaAtual = Math.min(pagina, totalPaginas);
  const visiveis = filtrados.slice((paginaAtual - 1) * PAGE_SIZE, paginaAtual * PAGE_SIZE);

  const escolheLinha = (l: string | null) => {
    setLinha(l);
    setCat("");
    setPagina(1);
  };
  const escolheCat = (c: string) => {
    setCat(c);
    setPagina(1);
  };

  const irParaPagina = (p: number) => {
    setPagina(p);
    const el = topoListaRef.current;
    if (!el) return;
    if (lenis) lenis.scrollTo(el, { offset: -130, duration: 0.8 });
    else el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  // ---------- Cards ----------
  const estadoDe = (i: number) => estados[i] || ESTADO_INICIAL;
  const alteraCard = (i: number, patch: Partial<EstadoCard>) =>
    setEstados((prev) => ({ ...prev, [i]: { ...(prev[i] || ESTADO_INICIAL), ...patch } }));

  const adiciona = (i: number) => {
    const g = produtos[i];
    const s = estadoDe(i);
    const v = g.v[s.v];
    if (temMdf(g) && !s.mdf) return avisa("Escolha a cor do tampo");
    if (temEstrutura(g) && !s.met) return avisa("Escolha a cor da estrutura");
    const mdf = corPorCod.get(s.mdf);
    const item: ItemOrcamento = {
      l: g.l,
      n: g.n,
      m: medidaLabel(v) === "Padrão" ? "" : medidaLabel(v),
      cod: v[3],
      mdf: mdf?.nome || "",
      met: corPorCod.get(s.met)?.nome || "",
      p: precoVariacao(v, mdf),
      q: Math.max(1, s.q | 0),
    };
    setCart((prev) => {
      const ex = prev.findIndex(
        (c) => c.l === item.l && c.n === item.n && c.m === item.m && c.mdf === item.mdf && c.met === item.met
      );
      if (ex < 0) return [...prev, item];
      return prev.map((c, k) => (k === ex ? { ...c, q: c.q + item.q } : c));
    });
    avisa("Adicionado ao orçamento ✓");
  };

  // ---------- Carrinho ----------
  const total = cart.reduce((a, c) => a + c.p * c.q, 0);
  const qtdItens = cart.reduce((a, c) => a + c.q, 0);
  const alteraQtd = (k: number, d: number) =>
    setCart((prev) => prev.map((c, i) => (i === k ? { ...c, q: Math.max(1, c.q + d) } : c)));
  const remove = (k: number) => setCart((prev) => prev.filter((_, i) => i !== k));

  const pronto = () => {
    if (!cart.length) {
      avisa("Adicione pelo menos um produto");
      return false;
    }
    if (!contato.nome.trim()) {
      avisa("Preencha seu nome");
      nomeRef.current?.focus();
      return false;
    }
    return true;
  };

  const enviaWhatsapp = () => {
    if (!pronto()) return;
    const n = String(config.whatsapp).replace(/\D/g, "");
    const msg = textoPedido(cart, contato, config.empresa);
    window.open(`https://wa.me/${n}?text=${encodeURIComponent(msg)}`, "_blank", "noopener");
  };

  // ---------- Render ----------
  return (
    <>
      <style>{estiloAmostras}</style>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] xl:grid-cols-[minmax(0,1fr)_400px] gap-8 xl:gap-12 items-start">
        {/* ====================== CATÁLOGO ====================== */}
        <section className="min-w-0 flex flex-col gap-6 md:gap-8">
          {/* Filtros */}
          <div className="flex flex-col gap-5">
            <div className="flex flex-col gap-2.5">
              <span className="text-[12px] font-sans font-semibold uppercase tracking-[0.08em] text-[#777777]">
                Linha
              </span>
              <div className={chipsRowCls}>
                <Chip ativo={!linha} onClick={() => escolheLinha(null)}>
                  Todas
                </Chip>
                {linhas.map((l) => (
                  <Chip key={l} ativo={l === linha} onClick={() => escolheLinha(l)}>
                    {l}
                  </Chip>
                ))}
              </div>
            </div>

            <div className="relative">
              <svg
                className="absolute left-4 top-1/2 -translate-y-1/2 text-stone-400 pointer-events-none"
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden
              >
                <circle cx="11" cy="11" r="7" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <input
                type="search"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="Buscar: mesa L 140, gaveteiro, armário…"
                aria-label="Buscar produto"
                className="w-full h-12 rounded-full border border-stone-200 bg-white pl-11 pr-5 text-[16px] md:text-[14px] font-sans text-black placeholder:text-stone-400 outline-none transition-colors focus:border-black"
              />
            </div>

            {/* Categorias só depois de escolher a linha (com "Todas" seriam 20+ chips) */}
            {(linha || catAtiva) && categorias.length > 1 && (
              <div className="flex flex-col gap-2.5">
                <span className="text-[12px] font-sans font-semibold uppercase tracking-[0.08em] text-[#777777]">
                  Categoria
                </span>
                <div className={chipsRowCls}>
                  <Chip ativo={!catAtiva} onClick={() => escolheCat("")} pequeno>
                    Tudo
                  </Chip>
                  {categorias.map(([c, n]) => (
                    <Chip key={c} ativo={c === catAtiva} onClick={() => escolheCat(c)} pequeno>
                      {c} <span className="opacity-50 ml-0.5">{n}</span>
                    </Chip>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div ref={topoListaRef} className="flex items-center justify-between gap-4 border-t border-[#EDEDED] pt-5 md:pt-6">
            <span className="text-[13px] font-sans text-[#777777]">
              {filtrados.length > 0 ? (
                <>
                  Mostrando{" "}
                  <strong className="font-semibold text-black">
                    {(paginaAtual - 1) * PAGE_SIZE + 1}–{Math.min(paginaAtual * PAGE_SIZE, filtrados.length)}
                  </strong>{" "}
                  de <strong className="font-semibold text-black">{filtrados.length}</strong>{" "}
                  {filtrados.length === 1 ? "produto" : "produtos"}
                </>
              ) : (
                "Nenhum produto"
              )}
            </span>
          </div>

          {/* Lista */}
          {visiveis.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 2xl:grid-cols-3 gap-4 md:gap-5">
              {visiveis.map(([g, i]) => (
                <CardProduto
                  key={i}
                  id={i}
                  produto={g}
                  estado={estadoDe(i)}
                  coresMdf={coresMdf}
                  coresMetal={coresMetal}
                  corPorCod={corPorCod}
                  onChange={(patch) => alteraCard(i, patch)}
                  onAdd={() => adiciona(i)}
                />
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center text-center py-16 px-4">
              <p className="text-[16px] font-heading font-semibold text-black">Nenhum produto encontrado</p>
              <p className="mt-2 text-[13px] font-sans text-[#777777]">
                Tente outra palavra ou fale com a gente pelo WhatsApp.
              </p>
              {(busca || catAtiva || linha) && (
                <button
                  type="button"
                  onClick={() => {
                    setBusca("");
                    escolheLinha(null);
                  }}
                  className="mt-5 px-6 py-2.5 rounded-full bg-black text-white text-[13px] font-sans font-medium hover:bg-neutral-800 transition-colors cursor-pointer"
                >
                  Limpar filtros
                </button>
              )}
            </div>
          )}

          {totalPaginas > 1 && (
            <Paginacao atual={paginaAtual} total={totalPaginas} onChange={irParaPagina} />
          )}
        </section>

        {/* ====================== RESUMO / CARRINHO ====================== */}
        {cartAberto && (
          <div
            className="lg:hidden fixed inset-0 bg-black/50 z-[65]"
            onClick={() => setCartAberto(false)}
            aria-hidden
          />
        )}
        <aside
          aria-label="Seu orçamento"
          className={`bg-white flex flex-col gap-4 [&>*]:shrink-0
            fixed inset-x-0 bottom-0 z-[70] max-h-[88dvh] overflow-y-auto rounded-t-[28px] p-5 pb-8 shadow-[0_-10px_40px_rgba(0,0,0,0.18)] transition-transform duration-300 ease-out
            ${cartAberto ? "translate-y-0" : "translate-y-[105%]"}
            lg:sticky lg:top-28 lg:inset-auto lg:z-auto lg:translate-y-0 lg:transition-none lg:max-h-[calc(100dvh-8rem)] lg:rounded-2xl lg:border lg:border-[#EDEDED] lg:shadow-none lg:p-6`}
        >
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-[20px] md:text-[22px] font-heading font-semibold text-black">Seu orçamento</h2>
            <button
              type="button"
              onClick={() => setCartAberto(false)}
              className="lg:hidden w-9 h-9 rounded-full border border-stone-200 flex items-center justify-center text-stone-600 hover:text-black hover:border-black transition-colors cursor-pointer"
              aria-label="Fechar"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>

          {cart.length === 0 ? (
            <p className="text-[13px] font-sans text-[#777777] leading-relaxed">
              Nenhum item ainda. Escolha um produto e toque em “Adicionar ao orçamento”.
            </p>
          ) : (
            // Só a lista de itens rola; título, total, formulário e botão ficam fixos
            <div className="!shrink flex-1 min-h-[96px] flex flex-col border-y border-[#EDEDED]">
            <ul
              ref={listaCartRef}
              className="flex-1 min-h-0 overflow-y-auto overscroll-contain cart-scroll -mr-2 pr-2 flex flex-col divide-y divide-[#EDEDED]"
            >
              {cart.map((c, k) => (
                <li key={k} className="py-4 flex flex-col gap-2">
                  <div className="flex items-start justify-between gap-3">
                    <span className="text-[14px] font-sans font-semibold text-black leading-snug">{c.n}</span>
                    <span className="text-[14px] font-sans font-semibold text-black whitespace-nowrap">
                      {brl(c.p * c.q)}
                    </span>
                  </div>
                  <span className="text-[12px] font-sans text-[#777777] leading-relaxed">
                    {[c.l, c.m, c.cod ? `cód. ${c.cod}` : "", c.mdf, c.met ? `estrutura ${c.met}` : ""]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                  <div className="flex items-center justify-between gap-3">
                    <Quantidade valor={c.q} onMenos={() => alteraQtd(k, -1)} onMais={() => alteraQtd(k, 1)} pequeno />
                    <button
                      type="button"
                      onClick={() => remove(k)}
                      className="text-[12px] font-sans text-stone-500 underline underline-offset-2 hover:text-black transition-colors cursor-pointer"
                    >
                      Remover
                    </button>
                  </div>
                </li>
              ))}
            </ul>
            </div>
          )}

          <div className="flex items-baseline justify-between">
            <span className="text-[14px] font-sans text-stone-700">Total de tabela</span>
            <span className="text-[24px] font-heading font-semibold text-black">{brl(total)}</span>
          </div>

          <div className="flex flex-col gap-3">
            <Campo label="Seu nome" id="orc-nome">
              <input
                ref={nomeRef}
                id="orc-nome"
                autoComplete="name"
                value={contato.nome}
                onChange={(e) => atualizaContato("nome", e.target.value)}
                className={inputCls}
              />
            </Campo>
            <div className="grid grid-cols-2 gap-3">
              <Campo label="Empresa" id="orc-emp">
                <input
                  id="orc-emp"
                  autoComplete="organization"
                  value={contato.emp}
                  onChange={(e) => atualizaContato("emp", e.target.value)}
                  className={inputCls}
                />
              </Campo>
              <Campo label="Cidade/UF" id="orc-cid">
                <input
                  id="orc-cid"
                  autoComplete="address-level2"
                  value={contato.cid}
                  onChange={(e) => atualizaContato("cid", e.target.value)}
                  className={inputCls}
                />
              </Campo>
            </div>
            <Campo label="Observação (opcional)" id="orc-obs">
              <textarea
                id="orc-obs"
                rows={2}
                value={contato.obs}
                onChange={(e) => atualizaContato("obs", e.target.value)}
                placeholder="Ex.: prazo, local de entrega, montagem…"
                className={`${inputCls} h-auto py-3 resize-y`}
              />
            </Campo>
          </div>

          <button
            type="button"
            onClick={enviaWhatsapp}
            className="w-full h-12 rounded-full bg-black text-white text-[14px] font-sans font-medium hover:bg-neutral-800 transition-colors cursor-pointer"
          >
            Enviar orçamento pelo WhatsApp
          </button>

          {config.nota && (
            <p className="text-[12px] font-sans text-[#777777] leading-relaxed">{config.nota}</p>
          )}
        </aside>
      </div>

      {/* Barra do orçamento (mobile/tablet) */}
      <button
        type="button"
        onClick={() => setCartAberto(true)}
        className={`lg:hidden fixed left-3 right-3 bottom-3 z-40 h-14 px-5 rounded-full bg-black text-white flex items-center justify-between gap-3 shadow-[0_8px_24px_rgba(0,0,0,0.25)] text-[14px] font-sans font-medium cursor-pointer transition-opacity ${
          cartAberto ? "opacity-0 pointer-events-none" : "opacity-100"
        }`}
      >
        <span>
          {qtdItens} {qtdItens === 1 ? "item" : "itens"}
        </span>
        <span>Ver orçamento · {brl(total)}</span>
      </button>

      {/* Toast */}
      <div
        role="status"
        aria-live="polite"
        className={`fixed left-1/2 -translate-x-1/2 bottom-20 lg:bottom-8 z-[80] px-5 py-3 rounded-full bg-black text-white text-[13px] font-sans whitespace-nowrap shadow-lg pointer-events-none transition-opacity duration-200 ${
          toast ? "opacity-100" : "opacity-0"
        }`}
      >
        {toast?.msg}
      </div>
    </>
  );
}

/* ======================================================================== */

// No mobile os chips rolam na horizontal (economiza altura); no desktop quebram linha
const chipsRowCls =
  "flex gap-2 overflow-x-auto no-scrollbar -mx-[17px] px-[17px] md:mx-0 md:px-0 md:flex-wrap md:overflow-visible";

const inputCls =
  "w-full h-11 rounded-xl border border-stone-200 bg-white px-4 text-[16px] md:text-[14px] font-sans text-black placeholder:text-stone-400 outline-none transition-colors focus:border-black";

function Campo({ label, id, children }: { label: string; id: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[12px] font-sans font-medium text-stone-600">
        {label}
      </label>
      {children}
    </div>
  );
}

function Chip({
  ativo,
  onClick,
  pequeno,
  children,
}: {
  ativo: boolean;
  onClick: () => void;
  pequeno?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={ativo}
      className={`shrink-0 whitespace-nowrap rounded-full border font-sans font-medium transition-colors cursor-pointer ${
        pequeno ? "h-9 px-4 text-[12.5px]" : "h-10 px-5 text-[13px]"
      } ${
        ativo
          ? "bg-black border-black text-white"
          : "bg-white border-stone-200 text-stone-700 hover:border-stone-400 hover:text-black"
      }`}
    >
      {children}
    </button>
  );
}

function Quantidade({
  valor,
  onMenos,
  onMais,
  onValor,
  pequeno,
}: {
  valor: number;
  onMenos: () => void;
  onMais: () => void;
  onValor?: (v: number) => void;
  pequeno?: boolean;
}) {
  const h = pequeno ? "h-8" : "h-10";
  const btn = `${pequeno ? "w-8" : "w-10"} ${h} flex items-center justify-center text-stone-600 hover:text-black text-[16px] cursor-pointer select-none`;
  return (
    <div className={`inline-flex items-center rounded-full border border-stone-200 ${h}`}>
      <button type="button" onClick={onMenos} className={btn} aria-label="Menos">
        −
      </button>
      {onValor ? (
        <input
          type="number"
          min={1}
          value={valor}
          onChange={(e) => onValor(Math.max(1, Number(e.target.value) | 0))}
          aria-label="Quantidade"
          className="w-9 text-center text-[14px] font-sans font-medium text-black outline-none bg-transparent [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        />
      ) : (
        <span className="min-w-6 text-center text-[13px] font-sans font-medium text-black">{valor}</span>
      )}
      <button type="button" onClick={onMais} className={btn} aria-label="Mais">
        +
      </button>
    </div>
  );
}

function Amostras({
  lista,
  selecionada,
  onChange,
  nome,
}: {
  lista: Cor[];
  selecionada: string;
  onChange: (cod: string) => void;
  nome: string;
}) {
  return (
    <div role="radiogroup" aria-label={nome} className="flex flex-wrap gap-2.5">
      {lista.map((c) => {
        const ativo = c.cod === selecionada;
        return (
          <button
            key={c.cod}
            type="button"
            role="radio"
            aria-checked={ativo}
            aria-label={c.nome}
            title={c.nome}
            data-amostra={c.cod}
            onClick={() => onChange(c.cod)}
            className={`w-8 h-8 rounded-full cursor-pointer transition-shadow shadow-[inset_0_0_0_1px_rgba(0,0,0,0.12)] ${
              ativo ? "ring-2 ring-black ring-offset-2" : "hover:ring-1 hover:ring-stone-400 hover:ring-offset-2"
            }`}
          />
        );
      })}
    </div>
  );
}

function CardProduto({
  id,
  produto: g,
  estado: s,
  coresMdf,
  coresMetal,
  corPorCod,
  onChange,
  onAdd,
}: {
  id: number;
  produto: Produto;
  estado: EstadoCard;
  coresMdf: Cor[];
  coresMetal: Cor[];
  corPorCod: Map<string, Cor>;
  onChange: (patch: Partial<EstadoCard>) => void;
  onAdd: () => void;
}) {
  const v = g.v[s.v] || g.v[0];
  const mdf = corPorCod.get(s.mdf);
  const met = corPorCod.get(s.met);
  const preco = precoVariacao(v, mdf);
  const comMdf = temMdf(g);
  const comEstrutura = temEstrutura(g);

  return (
    <article className="flex flex-col gap-5 rounded-2xl border border-[#EDEDED] bg-white p-5 md:p-6 transition-colors hover:border-stone-300">
      <div className="flex flex-col gap-1.5">
        <span className="text-[11px] font-sans font-semibold uppercase tracking-[0.08em] text-[#777777]">
          {g.l} · {g.c}
        </span>
        <h3 className="text-[17px] md:text-[18px] font-heading font-semibold text-black leading-snug">{g.n}</h3>
        {g.d && (
          <details className="group mt-1">
            <summary className="list-none cursor-pointer text-[12.5px] font-sans text-stone-600 underline underline-offset-2 hover:text-black w-fit [&::-webkit-details-marker]:hidden">
              <span className="group-open:hidden">Ver descrição</span>
              <span className="hidden group-open:inline">Ocultar descrição</span>
            </summary>
            <p className="mt-2 text-[12.5px] font-sans text-[#777777] leading-relaxed">{g.d}</p>
          </details>
        )}
      </div>

      {g.o && (
        <p className="text-[12.5px] font-sans text-amber-800 bg-amber-50 rounded-xl px-3.5 py-2.5 leading-relaxed">
          {g.o}
        </p>
      )}

      {(g.v.length > 1 || v[0]) && (
        <div className="flex flex-col gap-2">
          <label htmlFor={`orc-medida-${id}`} className="text-[13px] font-sans font-medium text-black">
            Medida
          </label>
          <div className="relative">
            <select
              id={`orc-medida-${id}`}
              value={s.v}
              onChange={(e) => onChange({ v: Number(e.target.value) })}
              className="appearance-none w-full h-11 rounded-xl border border-stone-200 bg-white pl-4 pr-10 text-[14px] font-sans text-black outline-none transition-colors focus:border-black cursor-pointer"
            >
              {g.v.map((x, k) => (
                <option key={k} value={k}>
                  {medidaLabel(x)} — {brl(x[1])}
                </option>
              ))}
            </select>
            <svg
              className="absolute right-4 top-1/2 -translate-y-1/2 text-stone-500 pointer-events-none"
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden
            >
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </div>
        </div>
      )}

      {comMdf && (
        <div className="flex flex-col gap-2.5">
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-[13px] font-sans font-medium text-black">Cor do tampo</span>
            <span className="text-[12px] font-sans text-[#777777] text-right">
              {mdf ? `${mdf.nome}${mdf.tipo === "amadeirado" && v[2] > 0 ? " · amadeirado" : ""}` : "Selecione"}
            </span>
          </div>
          <Amostras lista={coresMdf} selecionada={s.mdf} onChange={(c) => onChange({ mdf: c })} nome="Cor do tampo" />
        </div>
      )}

      {comEstrutura && (
        <div className="flex flex-col gap-2.5">
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-[13px] font-sans font-medium text-black">Cor da estrutura</span>
            <span className="text-[12px] font-sans text-[#777777]">{met ? met.nome : "Selecione"}</span>
          </div>
          <Amostras
            lista={coresMetal}
            selecionada={s.met}
            onChange={(c) => onChange({ met: c })}
            nome="Cor da estrutura"
          />
        </div>
      )}

      <div className="mt-auto flex flex-col gap-4 pt-5 border-t border-[#EDEDED]">
        <div className="flex items-center justify-between gap-3">
          <Quantidade
            valor={s.q}
            onMenos={() => onChange({ q: Math.max(1, s.q - 1) })}
            onMais={() => onChange({ q: s.q + 1 })}
            onValor={(q) => onChange({ q })}
          />
          <div className="flex flex-col items-end">
            <span className="text-[20px] font-heading font-semibold text-black leading-none">{brl(preco * s.q)}</span>
            <span className="mt-1.5 text-[11.5px] font-sans text-[#777777]">
              {s.q > 1 ? `${s.q} × ${brl(preco)}` : "por unidade"}
              {v[3] ? ` · cód. ${v[3]}` : ""}
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={onAdd}
          className="w-full h-11 rounded-full bg-black text-white text-[13px] font-sans font-medium hover:bg-neutral-800 transition-colors cursor-pointer"
        >
          Adicionar ao orçamento
        </button>
      </div>
    </article>
  );
}

function Paginacao({ atual, total, onChange }: { atual: number; total: number; onChange: (p: number) => void }) {
  const itens = useMemo<(number | "…")[]>(() => {
    if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
    if (atual <= 4) return [1, 2, 3, 4, 5, "…", total];
    if (atual >= total - 3) return [1, "…", total - 4, total - 3, total - 2, total - 1, total];
    return [1, "…", atual - 1, atual, atual + 1, "…", total];
  }, [atual, total]);

  const navCls =
    "px-3.5 py-2 rounded-lg text-[13px] font-sans font-medium transition-colors border border-stone-200 text-stone-700 hover:border-stone-400 hover:text-black disabled:opacity-40 disabled:pointer-events-none cursor-pointer flex items-center gap-1.5";

  return (
    <nav aria-label="Paginação" className="flex items-center justify-center gap-1.5 w-full flex-wrap pt-2">
      <button type="button" onClick={() => onChange(atual - 1)} disabled={atual === 1} className={navCls} aria-label="Página anterior">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <polyline points="15 18 9 12 15 6" />
        </svg>
        <span className="hidden sm:inline">Anterior</span>
      </button>
      <div className="flex items-center gap-1 mx-1">
        {itens.map((p, idx) =>
          typeof p === "string" ? (
            <span key={`e${idx}`} className="w-7 h-[38px] flex items-center justify-center text-stone-400 select-none font-sans text-[14px]">
              …
            </span>
          ) : (
            <button
              key={p}
              type="button"
              onClick={() => onChange(p)}
              aria-current={p === atual ? "page" : undefined}
              className={`min-w-[38px] h-[38px] px-2 rounded-lg text-[13px] font-sans font-medium transition-all cursor-pointer ${
                p === atual ? "bg-black text-white shadow-xs" : "text-stone-700 hover:bg-stone-100 hover:text-black"
              }`}
            >
              {p}
            </button>
          )
        )}
      </div>
      <button type="button" onClick={() => onChange(atual + 1)} disabled={atual === total} className={navCls} aria-label="Próxima página">
        <span className="hidden sm:inline">Próxima</span>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <polyline points="9 18 15 12 9 6" />
        </svg>
      </button>
    </nav>
  );
}
