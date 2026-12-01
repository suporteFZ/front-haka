/* Universal Office · botão "Orçar este produto" (abre o configurador numa janela por cima da página)
   Uso: <button data-uo-orcar="iconic-25mm">Orçar este produto</button>
        <script src="/orcamento/botao-orcar.js" defer></script>
   O valor de data-uo-orcar é a linha (veja LEIA-ME). Deixe vazio pra abrir todas as linhas. */
(function(){
  var BASE=(document.currentScript&&document.currentScript.src||"").replace(/[^\/]*$/,"")+"orcamento-universal.html";
  var css=".uo-ov{position:fixed;inset:0;background:rgba(0,0,0,.55);z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:16px}"+
  ".uo-bx{position:relative;width:min(1320px,100%);height:min(92vh,980px);background:#f5f6f7;border-radius:14px;overflow:hidden;box-shadow:0 20px 60px rgba(0,0,0,.35)}"+
  ".uo-bx iframe{width:100%;height:100%;border:0;display:block}"+
  ".uo-x{position:absolute;top:10px;right:12px;z-index:2;width:38px;height:38px;border-radius:50%;border:0;background:#fff;box-shadow:0 2px 8px rgba(0,0,0,.2);font-size:20px;cursor:pointer}"+
  "@media(max-width:700px){.uo-ov{padding:0}.uo-bx{width:100%;height:100%;border-radius:0}}";
  var s=document.createElement("style");s.textContent=css;document.head.appendChild(s);
  function abre(linha){
    var ov=document.createElement("div");ov.className="uo-ov";ov.setAttribute("role","dialog");ov.setAttribute("aria-label","Monte seu orçamento");
    ov.innerHTML='<div class="uo-bx"><button class="uo-x" aria-label="Fechar">×</button><iframe title="Monte seu orçamento"></iframe></div>';
    ov.querySelector("iframe").src=BASE+"?embed=1"+(linha?"&linha="+encodeURIComponent(linha):"");
    function fecha(){document.removeEventListener("keydown",esc);ov.remove();document.documentElement.style.overflow=""}
    function esc(e){if(e.key==="Escape")fecha()}
    ov.querySelector(".uo-x").onclick=fecha;ov.addEventListener("click",function(e){if(e.target===ov)fecha()});
    document.addEventListener("keydown",esc);document.documentElement.style.overflow="hidden";document.body.appendChild(ov);
  }
  document.addEventListener("click",function(e){var b=e.target.closest&&e.target.closest("[data-uo-orcar]");if(!b)return;e.preventDefault();abre(b.getAttribute("data-uo-orcar"))});
})();
