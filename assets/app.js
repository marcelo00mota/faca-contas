/* ================= CALCULADORAS ================= */
    (function () {
      "use strict";
      var fmtBRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
      var fmtPct = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

      function $(id) { return document.getElementById(id); }

      /* Lê um campo em formato brasileiro: "20.000", "6.484", "4,5", "10". */
      function parseBR(str) {
        if (str == null) return 0;
        var s = String(str).replace(/[^\d.,-]/g, "");
        if (!s) return 0;
        if (s.indexOf(",") >= 0) {
          /* vírgula é o decimal; pontos são milhar */
          s = s.replace(/\./g, "").replace(",", ".");
        } else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) {
          /* sem vírgula e grupos de 3 dígitos: pontos são milhar ("20.000" = 20000) */
          s = s.replace(/\./g, "");
        }
        var v = parseFloat(s);
        return isFinite(v) ? v : 0;
      }
      function val(id) { var el = $(id); return el ? parseBR(el.value) : 0; }
      function money(v) { return fmtBRL.format(isFinite(v) ? v : 0); }
      var fmtNum = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      function tableMoney(v) { return fmtNum.format(isFinite(v) ? v : 0); }
      function monthlyRate(annualPct) { return Math.pow(1 + annualPct / 100, 1 / 12) - 1; }

      /* Reformata o campo ao sair dele, sem atrapalhar a digitação. */
      function attachFormat(id, decimals) {
        var el = $(id);
        if (!el) return;
        el.addEventListener("blur", function () {
          var v = parseBR(el.value);
          if (!el.value.trim()) return;
          el.value = new Intl.NumberFormat("pt-BR", {
            minimumFractionDigits: decimals, maximumFractionDigits: decimals
          }).format(v);
        });
      }
      ["c1-inicial", "c1-mensal", "c2-inicial", "c2-mensal", "c2-meta", "c3-inicial", "c3-meta", "c3-mensal-atual"].forEach(function (id) { attachFormat(id, 2); });
      ["c1-taxa", "c1-correcao", "c2-taxa", "c2-rendimento", "c3-rendimento"].forEach(function (id) { attachFormat(id, 0); });

      /* ---------- 1. Juros compostos com aporte corrigido todo ano ----------
         Duas taxas separadas:
         - taxa de juros (c1-taxa): só rende o saldo e continua
           sincronizada com as outras calculadoras;
         - taxa que atualiza o aporte (c1-correcao): taxa anual própria,
           só desta calculadora, que não rende nada — a cada 12 meses
           completos, o aporte passa a ser aporte × (1 + correção). */
      function calc1() {
        if (!$("c1-inicial")) return;
        var inicial = Math.max(0, val("c1-inicial"));
        var mensalBase = Math.max(0, val("c1-mensal"));
        var taxa = val("c1-taxa");
        var periodoEl = $("c1-taxa-periodo");
        var isAnnual = !periodoEl || periodoEl.value === "ano";
        var i = isAnnual ? monthlyRate(taxa) : taxa / 100;
        var correcaoAnual = Math.max(0, val("c1-correcao")) / 100;
        var prazoVal = Math.max(0, Math.round(val("c1-prazo")));
        var meses = $("c1-prazo-unidade").value === "anos" ? prazoVal * 12 : prazoVal;

        var saldo = inicial, investido = inicial, aporteAtual = mensalBase;
        var yearly = [{ ano: 0, aporte: mensalBase, investido: investido, juros: 0, saldo: saldo }];
        for (var m = 1; m <= meses; m++) {
          aporteAtual = mensalBase * Math.pow(1 + correcaoAnual, Math.floor((m - 1) / 12));
          saldo = saldo * (1 + i) + aporteAtual;
          investido += aporteAtual;
          if (m % 12 === 0 || m === meses) {
            yearly.push({ ano: Math.ceil(m / 12), aporte: aporteAtual, investido: investido, juros: saldo - investido, saldo: saldo });
          }
        }
        $("r1-final").textContent = money(saldo);
        $("r1-investido").textContent = money(investido);
        $("r1-juros").textContent = money(saldo - investido);
        $("r1-aporte-final").textContent = meses > 0 ? money(aporteAtual) + " por mês" : "—";

        var tb = $("t1-body"), rows = "";
        yearly.forEach(function (r) {
          rows += "<tr><td>" + r.ano + "</td><td>" + tableMoney(r.aporte) + "</td><td>" + tableMoney(r.investido) + "</td><td>" + tableMoney(r.juros) + "</td><td>" + tableMoney(r.saldo) + "</td></tr>";
        });
        tb.innerHTML = rows;
        drawChart(yearly, "chart1");
      }

      function compactBRL(v) {
        if (v >= 1000000) return "R$ " + (v / 1000000).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " mi";
        if (v >= 1000) return "R$ " + Math.round(v / 1000) + " mil";
        return "R$ " + Math.round(v);
      }

      function drawChart(yearly, boxId) {
        var box = $(boxId || "chart1");
        if (!box) return;
        if (!yearly.length) { box.innerHTML = ""; return; }
        var cs = getComputedStyle(document.documentElement);
        function cv(name, fallback) { var x = cs.getPropertyValue(name).trim(); return x || fallback; }
        var gridColor = cv("--chart-grid", "#232839"), labelColor = cv("--chart-label", "#79819a"),
            saldoColor = cv("--chart-saldo", "#7cbc54"), invColor = cv("--chart-investido", "#e0568a"),
            areaColor = cv("--chart-area", "rgba(124,188,84,.13)"), mutedColor = cv("--muted", "#a7aec2");
        var W = 640, H = 330, L = 90, R = 14, T = 14, B = 34;
        var iw = W - L - R, ih = H - T - B;
        var maxY = 0, maxX = 0;
        yearly.forEach(function (r) { if (r.saldo > maxY) maxY = r.saldo; if (r.ano > maxX) maxX = r.ano; });
        if (maxY <= 0) maxY = 1;
        if (maxX <= 0) maxX = 1;
        function X(a) { return L + (a / maxX) * iw; }
        function Y(v) { return T + ih - (v / maxY) * ih; }

        var grid = "", ylabels = "", xlabels = "";
        for (var g = 0; g <= 4; g++) {
          var gv = maxY * g / 4, gy = Y(gv);
          grid += '<line x1="' + L + '" y1="' + gy + '" x2="' + (W - R) + '" y2="' + gy + '" stroke="' + gridColor + '" stroke-width="1"/>';
          ylabels += '<text x="' + (L - 8) + '" y="' + (gy + 4) + '" fill="' + labelColor + '" font-size="11" text-anchor="end" font-family="JetBrains Mono, monospace">' + compactBRL(gv) + "</text>";
        }
        var step = Math.max(1, Math.ceil(maxX / 6));
        for (var a = 0; a <= maxX; a += step) {
          xlabels += '<text x="' + X(a) + '" y="' + (H - 10) + '" fill="' + labelColor + '" font-size="11.5" text-anchor="middle" font-family="JetBrains Mono, monospace">' + a + "</text>";
        }
        xlabels += '<text x="' + (L + iw / 2) + '" y="' + (H - 10) + '" fill="transparent" font-size="1">anos</text>';

        function pts(key) {
          return yearly.map(function (r) { return X(r.ano).toFixed(1) + "," + Y(r[key]).toFixed(1); }).join(" ");
        }
        var area = "M" + yearly.map(function (r) { return X(r.ano).toFixed(1) + "," + Y(r.saldo).toFixed(1); }).join(" L")
          + " L" + X(maxX).toFixed(1) + "," + Y(0) + " L" + X(0) + "," + Y(0) + " Z";

        box.innerHTML =
          '<svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Gráfico do saldo crescendo ano a ano">' +
          grid + ylabels + xlabels +
          '<path d="' + area + '" fill="' + areaColor + '"/>' +
          '<polyline points="' + pts("investido") + '" fill="none" stroke="' + invColor + '" stroke-width="2"/>' +
          '<polyline points="' + pts("saldo") + '" fill="none" stroke="' + saldoColor + '" stroke-width="2.4"/>' +
          '<text x="' + (W - R) + '" y="' + (T + 4) + '" fill="' + mutedColor + '" font-size="11.5" text-anchor="end">ano →</text>' +
          "</svg>";
      }

      /* ---------- 2. Aposentadoria e renda passiva ----------
         Rendimento e inflação separados:
         - rendimento anual: faz o capital crescer e paga a renda mensal;
         - inflação (IPCA): só corrige a meta de renda ao longo do prazo. */
      function calc2() {
        if (!$("c2-inicial")) return;
        var inicial = Math.max(0, val("c2-inicial"));
        var mensal = Math.max(0, val("c2-mensal"));
        var i = monthlyRate(val("c2-rendimento"));
        var ipcaAnual = val("c2-taxa") / 100;
        var prazoVal2 = Math.max(0, Math.round(val("c2-prazo")));
        var unidade2 = $("c2-prazo-unidade") ? $("c2-prazo-unidade").value : "anos";
        var n = unidade2 === "anos" ? prazoVal2 * 12 : prazoVal2;
        var anos = n / 12;
        var meta = Math.max(0, val("c2-meta"));
        var metaCorrigida = meta * Math.pow(1 + ipcaAnual, anos);

        var capital;
        if (Math.abs(i) < 1e-12) capital = inicial + mensal * n;
        else {
          var f = Math.pow(1 + i, n);
          capital = inicial * f + mensal * ((f - 1) / i);
        }
        var renda = capital * i;
        var necessario = Math.abs(i) < 1e-12 ? Infinity : metaCorrigida / i;

        $("r2-capital").textContent = money(capital);
        $("r2-renda").textContent = money(renda) + " por mês";
        $("r2-meta-corrigida").textContent = meta > 0 ? money(metaCorrigida) + " por mês" : "—";
        $("r2-necessario").textContent = meta <= 0 ? "—" : (isFinite(necessario) ? money(necessario) : "— (rendimento zero)");

        var st = $("r2-status");
        if (meta <= 0) {
          st.className = "status-line";
          st.textContent = "Digite uma meta de renda mensal para ver se ela é atingida.";
        } else if (Math.abs(i) < 1e-12) {
          st.className = "status-line miss";
          st.textContent = "Com rendimento zero, o capital não gera renda mensal. Digite uma taxa de rendimento anual para calcular a renda e o capital necessário para a meta corrigida de " + money(metaCorrigida) + " por mês.";
        } else if (renda >= metaCorrigida) {
          st.className = "status-line ok";
          st.textContent = "Meta atingida: a renda estimada de " + money(renda) + " por mês passa a sua meta corrigida pela inflação de " + money(metaCorrigida) + " por mês (meta de hoje: " + money(meta) + "), sobrando " + money(renda - metaCorrigida) + " por mês.";
        } else {
          st.className = "status-line miss";
          st.textContent = "Meta não atingida: a renda estimada é " + money(renda) + " por mês e faltam " + money(metaCorrigida - renda) + " por mês para a meta corrigida pela inflação de " + money(metaCorrigida) + " por mês (meta de hoje: " + money(meta) + "). Em capital, faltam " + (isFinite(necessario) ? money(necessario - capital) : "—") + " para chegar ao necessário.";
        }
      }

      /* ---------- 3. Calculadora reversa — quanto aportar para a meta ----------
         Resolve o aporte mensal (PMT) a partir da meta final:
         meta = inicial × (1+i)^n + PMT × [((1+i)^n − 1) ÷ i]
         PMT  = (meta − inicial × (1+i)^n) × i ÷ ((1+i)^n − 1)
         Se i = 0: PMT = (meta − inicial) ÷ n. */
      function calc3() {
        if (!$("c3-meta")) return;
        var inicial = Math.max(0, val("c3-inicial"));
        var meta = Math.max(0, val("c3-meta"));
        var i = monthlyRate(val("c3-rendimento"));
        var prazoVal3 = Math.max(0, Math.round(val("c3-prazo")));
        var unidade3 = $("c3-prazo-unidade") ? $("c3-prazo-unidade").value : "anos";
        var n = unidade3 === "anos" ? prazoVal3 * 12 : prazoVal3;
        var mensalAtualEl = $("c3-mensal-atual");
        var mensalAtual = mensalAtualEl ? Math.max(0, val("c3-mensal-atual")) : 0;

        var heroEl = $("r3-mensal"), iniEl = $("r3-inicial-final"), invEl = $("r3-investido"), jurosEl = $("r3-juros"), st = $("r3-status");
        if (!heroEl) return;

        if (meta <= 0) {
          heroEl.textContent = "—";
          iniEl.textContent = "—";
          invEl.textContent = "—";
          jurosEl.textContent = "—";
          st.className = "status-line";
          st.textContent = "Digite a sua meta, o prazo e a taxa para ver quanto aportar por mês.";
          return;
        }
        if (n <= 0) {
          heroEl.textContent = "—";
          iniEl.textContent = money(inicial);
          invEl.textContent = "—";
          jurosEl.textContent = "—";
          st.className = "status-line miss";
          st.textContent = "Digite um prazo maior que zero para calcular o aporte mensal necessário para chegar a " + money(meta) + ".";
          return;
        }

        var f = Math.pow(1 + i, n);
        var inicialFinal = inicial * f;
        var restante = meta - inicialFinal;

        var mensalNecessario;
        if (restante <= 0) {
          mensalNecessario = 0;
        } else if (Math.abs(i) < 1e-12) {
          mensalNecessario = restante / n;
        } else {
          mensalNecessario = restante * i / (f - 1);
        }

        var totalInvestido = inicial + mensalNecessario * n;
        var totalJuros = meta - totalInvestido;
        if (totalJuros < 0) totalJuros = 0;

        heroEl.textContent = mensalNecessario > 0 ? money(mensalNecessario) + " por mês" : money(0) + " por mês";
        iniEl.textContent = money(inicialFinal);
        invEl.textContent = money(totalInvestido);
        jurosEl.textContent = money(totalJuros);

        if (restante <= 0) {
          st.className = "status-line ok";
          st.textContent = "Boa notícia: só o seu aporte inicial de " + money(inicial) + ", rendendo nesse prazo, já vira " + money(inicialFinal) + " e passa a sua meta de " + money(meta) + " — você não precisa aportar nada por mês para chegar lá nessas condições.";
        } else if (mensalAtual > 0) {
          if (mensalAtual >= mensalNecessario) {
            st.className = "status-line ok";
            st.textContent = "Você já está no caminho: aportando " + money(mensalAtual) + " por mês, você passa o necessário de " + money(mensalNecessario) + " por mês e chega na meta de " + money(meta) + " com folga de " + money(mensalAtual - mensalNecessario) + " por mês.";
          } else {
            st.className = "status-line miss";
            st.textContent = "Falta pouco no ritmo: você aporta " + money(mensalAtual) + " por mês, mas para chegar a " + money(meta) + " nesse prazo precisa de " + money(mensalNecessario) + " por mês — faltam " + money(mensalNecessario - mensalAtual) + " por mês.";
          }
        } else {
          st.className = "status-line";
          st.textContent = "Para chegar a " + money(meta) + " em " + (unidade3 === "anos" ? prazoVal3 + (prazoVal3 === 1 ? " ano" : " anos") : prazoVal3 + (prazoVal3 === 1 ? " mês" : " meses")) + ", aporte " + money(mensalNecessario) + " por mês. Do total, " + money(totalInvestido) + " sai do seu bolso e " + money(totalJuros) + " vem dos juros.";
        }
      }

      var calcs = { 1: calc1, 2: calc2, 3: calc3 };
      var defaults = {
        1: { "c1-inicial": "", "c1-mensal": "", "c1-taxa": "", "c1-correcao": "", "c1-prazo": "" },
        2: { "c2-inicial": "", "c2-mensal": "", "c2-rendimento": "", "c2-taxa": "", "c2-prazo": "", "c2-meta": "" },
        3: { "c3-inicial": "", "c3-rendimento": "", "c3-prazo": "", "c3-meta": "", "c3-mensal-atual": "" }
      };
      var selects = {
        1: { "c1-taxa-periodo": "ano", "c1-prazo-unidade": "anos" },
        2: { "c2-prazo-unidade": "anos" },
        3: { "c3-prazo-unidade": "anos" }
      };

      /* ---------- Campos compartilhados entre as páginas ----------
         Aporte inicial, aporte mensal, prazo (com a unidade) e taxa de
         rendimento anual valem para as três calculadoras. Como cada uma
         agora tem sua página, esses valores ficam guardados no navegador
         (localStorage) e já vêm preenchidos ao abrir outra calculadora.
         A taxa da calculadora 1 pode ser digitada ao mês; nesse caso o
         valor guardado para as outras é a taxa anual equivalente:
         anual = (1 + mensal)^12 − 1 · mensal = (1 + anual)^(1/12) − 1. */
      var SHARED_KEY = "faca-contas-campos-compartilhados-v1";
      function sharedLoad() {
        try { return JSON.parse(localStorage.getItem(SHARED_KEY) || "{}") || {}; }
        catch (e) { return {}; }
      }
      function sharedSave(state) {
        try { localStorage.setItem(SHARED_KEY, JSON.stringify(state)); } catch (e) {}
      }
      function currentCalc() {
        if ($("f1")) return 1;
        if ($("f2")) return 2;
        if ($("f3")) return 3;
        return 0;
      }
      function formatRateValue(v) {
        return v.toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: 4 });
      }
      function calc1RateIsAnnual() {
        var el = $("c1-taxa-periodo");
        return !el || el.value === "ano";
      }
      function saveShared() {
        var n = currentCalc();
        if (!n) return;
        var s = sharedLoad();
        if (n === 1) {
          s.inicial = $("c1-inicial").value;
          s.mensal = $("c1-mensal").value;
          s.prazo = $("c1-prazo").value;
          s.prazoUnidade = $("c1-prazo-unidade").value;
          s.c1Taxa = $("c1-taxa").value;
          s.c1TaxaPeriodo = calc1RateIsAnnual() ? "ano" : "mes";
          if (!$("c1-taxa").value.trim()) s.taxaAnual = "";
          else if (calc1RateIsAnnual()) s.taxaAnual = $("c1-taxa").value;
          else s.taxaAnual = formatRateValue((Math.pow(1 + val("c1-taxa") / 100, 12) - 1) * 100);
        } else if (n === 2) {
          s.inicial = $("c2-inicial").value;
          s.mensal = $("c2-mensal").value;
          s.prazo = $("c2-prazo").value;
          s.prazoUnidade = $("c2-prazo-unidade").value;
          s.taxaAnual = $("c2-rendimento").value;
          syncStoredCalc1Rate(s);
        } else {
          s.inicial = $("c3-inicial").value;
          s.mensal = $("c3-mensal-atual").value;
          s.prazo = $("c3-prazo").value;
          s.prazoUnidade = $("c3-prazo-unidade").value;
          s.taxaAnual = $("c3-rendimento").value;
          syncStoredCalc1Rate(s);
        }
        sharedSave(s);
      }
      function syncStoredCalc1Rate(s) {
        if (!s.taxaAnual || !String(s.taxaAnual).trim()) { s.c1Taxa = ""; return; }
        if (s.c1TaxaPeriodo === "mes") {
          var annual = parseBR(s.taxaAnual);
          s.c1Taxa = formatRateValue((Math.pow(1 + annual / 100, 1 / 12) - 1) * 100);
        } else {
          s.c1Taxa = s.taxaAnual;
        }
      }
      function setField(id, value) {
        var el = $(id);
        if (el && typeof value === "string") el.value = value;
      }
      function restoreShared() {
        var s = sharedLoad();
        var n = currentCalc();
        if (n === 1) {
          setField("c1-inicial", s.inicial);
          setField("c1-mensal", s.mensal);
          setField("c1-prazo", s.prazo);
          setField("c1-prazo-unidade", s.prazoUnidade);
          setField("c1-taxa-periodo", s.c1TaxaPeriodo);
          setField("c1-taxa", typeof s.c1Taxa === "string" ? s.c1Taxa : s.taxaAnual);
        } else if (n === 2) {
          setField("c2-inicial", s.inicial);
          setField("c2-mensal", s.mensal);
          setField("c2-prazo", s.prazo);
          setField("c2-prazo-unidade", s.prazoUnidade);
          setField("c2-rendimento", s.taxaAnual);
        } else if (n === 3) {
          setField("c3-inicial", s.inicial);
          setField("c3-mensal-atual", s.mensal);
          setField("c3-prazo", s.prazo);
          setField("c3-prazo-unidade", s.prazoUnidade);
          setField("c3-rendimento", s.taxaAnual);
        }
      }
      function runCurrentCalc() {
        var n = currentCalc();
        if (n && calcs[n]) calcs[n]();
      }

      ["f1", "f2", "f3"].forEach(function (fid) {
        var form = $(fid);
        if (!form) return;
        form.addEventListener("input", function () { saveShared(); runCurrentCalc(); });
        form.addEventListener("change", function () { saveShared(); runCurrentCalc(); });
        /* Depois que o campo é formatado ao sair dele (blur),
           guarda o valor já formatado para as outras páginas. */
        form.addEventListener("focusout", function () { saveShared(); runCurrentCalc(); });
        form.addEventListener("submit", function (e) { e.preventDefault(); });
      });
      document.querySelectorAll("[data-calc]").forEach(function (b) {
        b.addEventListener("click", function () {
          saveShared();
          runCurrentCalc();
          var card = $("calc" + b.getAttribute("data-calc"));
          var res = card ? card.querySelector(".results") : null;
          if (res) res.scrollIntoView({ behavior: "smooth", block: "nearest" });
        });
      });
      document.querySelectorAll("[data-reset]").forEach(function (b) {
        b.addEventListener("click", function () {
          var n = b.getAttribute("data-reset");
          Object.keys(defaults[n]).forEach(function (id) {
            var el = $(id);
            if (el) el.value = defaults[n][id];
          });
          if (selects[n]) Object.keys(selects[n]).forEach(function (id) {
            var el = $(id);
            if (el) el.value = selects[n][id];
          });
          /* Limpar também esvazia os campos compartilhados,
             para as outras calculadoras abrirem limpas também. */
          sharedSave({
            inicial: "", mensal: "", prazo: "", prazoUnidade: "anos",
            taxaAnual: "", c1Taxa: "", c1TaxaPeriodo: "ano"
          });
          runCurrentCalc();
        });
      });

      restoreShared();
      runCurrentCalc();

      /* ---------- Tema claro / escuro ---------- */
      (function () {
        var toggle = $("theme-toggle");
        var toggleLabel = $("theme-toggle-label");
        var barLabel = $("theme-bar-label");
        var metaScheme = document.getElementById("meta-color-scheme");
        try {
          var savedTheme = localStorage.getItem("faca-contas-tema");
          if (savedTheme === "light" || savedTheme === "dark") {
            document.documentElement.setAttribute("data-theme", savedTheme);
          }
        } catch (e) {}
        function currentTheme() {
          return document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark";
        }
        function renderTheme() {
          var isLight = currentTheme() === "light";
          if (toggle) {
            toggle.setAttribute("aria-pressed", isLight ? "true" : "false");
            toggle.setAttribute("aria-label", isLight ? "Mudar para tema escuro" : "Mudar para tema claro");
          }
          if (toggleLabel) toggleLabel.textContent = isLight ? "escuro" : "claro";
          if (barLabel) barLabel.textContent = isLight ? "Tema claro ativo" : "Tema escuro ativo";
          if (metaScheme) metaScheme.setAttribute("content", isLight ? "light" : "dark");
        }
        function setTheme(next) {
          document.documentElement.setAttribute("data-theme", next);
          try { localStorage.setItem("faca-contas-tema", next); } catch (e) {}
          renderTheme();
          calc1(); /* redesenha o gráfico com as cores do novo tema */
        }
        if (toggle) toggle.addEventListener("click", function () {
          setTheme(currentTheme() === "light" ? "dark" : "light");
        });
        renderTheme();
      })();

    })();

    /* ================= MENU DO CELULAR ================= */
    (function () {
      "use strict";
      var btn = document.getElementById("menu-toggle");
      var header = btn ? btn.closest(".theme-bar") : null;
      if (!btn || !header) return;
      function close() {
        header.classList.remove("menu-open");
        btn.setAttribute("aria-expanded", "false");
        btn.setAttribute("aria-label", "Abrir menu");
      }
      btn.addEventListener("click", function () {
        var open = header.classList.toggle("menu-open");
        btn.setAttribute("aria-expanded", open ? "true" : "false");
        btn.setAttribute("aria-label", open ? "Fechar menu" : "Abrir menu");
      });
      header.querySelectorAll(".mobile-nav a").forEach(function (a) {
        a.addEventListener("click", close);
      });
      document.addEventListener("click", function (e) {
        if (header.classList.contains("menu-open") && !header.contains(e.target)) close();
      });
      document.addEventListener("keydown", function (e) {
        if (e.key === "Escape") close();
      });
    })();

    /* ================= WEB APP (PWA) ================= */
    (function () {
      "use strict";
      if (!("serviceWorker" in navigator)) return;
      var local = location.hostname === "localhost" || location.hostname === "127.0.0.1";
      if (location.protocol !== "https:" && !local) return;
      window.addEventListener("load", function () {
        navigator.serviceWorker.register("/sw.js").catch(function () {});
      });
    })();
