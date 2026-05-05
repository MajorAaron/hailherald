/* HailHerald — tool client logic */

(function () {
  const COLORADO_PREFIXES = ["80", "81"];

  const $ = (id) => document.getElementById(id);
  const form = $("outlook-form");
  const zipInput = $("zip");
  const resultPane = $("result");
  const errorPane = $("error-pane");
  const loadingPane = $("loading-pane");
  const submitBtn = $("submit-btn");
  const recentList = $("recent-list");

  function setLoading(on) {
    loadingPane.hidden = !on;
    if (on) {
      resultPane.hidden = true;
      errorPane.hidden = true;
      submitBtn.disabled = true;
      submitBtn.textContent = "Reading the sky…";
    } else {
      submitBtn.disabled = false;
      submitBtn.textContent = "Get outlook";
    }
  }

  function showError(msg) {
    errorPane.hidden = false;
    $("error-msg").textContent = msg || "Something went wrong reading the forecast. Try again?";
    resultPane.hidden = true;
    loadingPane.hidden = true;
  }

  function isColoradoZip(zip) {
    if (!/^\d{5}$/.test(zip)) return false;
    return COLORADO_PREFIXES.some((p) => zip.startsWith(p));
  }

  function relTime(iso) {
    const then = new Date(iso).getTime();
    const diff = Math.max(0, Date.now() - then);
    const m = Math.floor(diff / 60000);
    if (m < 1) return "just now";
    if (m < 60) return m + " min ago";
    const h = Math.floor(m / 60);
    if (h < 24) return h + "h ago";
    const d = Math.floor(h / 24);
    return d + "d ago";
  }

  async function fetchOutlook(zip) {
    const res = await fetch("/api/outlook", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ zip }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.brief) {
      throw new Error(data.error || "Forecast service unavailable.");
    }
    return data;
  }

  function renderResult(data) {
    resultPane.hidden = false;
    errorPane.hidden = true;
    loadingPane.hidden = true;

    $("result-zip").textContent = data.location || "Zip " + data.zip;
    $("result-meta").textContent =
      "Outlook for " + new Date(data.generated_at).toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" }) +
      " · valid " + (data.valid_through || "next 24 hours");

    const pill = $("result-risk");
    const risk = (data.risk_level || "low").toLowerCase();
    pill.className = "risk-pill risk-" + (risk === "high" ? "high" : risk === "medium" ? "medium" : "low");
    pill.textContent = risk.charAt(0).toUpperCase() + risk.slice(1) + " risk";

    const briefEl = $("result-brief");
    briefEl.innerHTML = "";
    (data.brief || "").split(/\n\n+/).forEach((para) => {
      const p = document.createElement("p");
      p.textContent = para.trim();
      briefEl.appendChild(p);
    });

    const actionsEl = $("result-actions");
    actionsEl.innerHTML = "";
    (data.actions || []).forEach((a) => {
      const li = document.createElement("li");
      li.textContent = a;
      actionsEl.appendChild(li);
    });

    $("data-source").textContent = "Source: " + (data.data_source || "NOAA Storm Prediction Center");

    $("email-zip").value = data.zip || "";
    resultPane.scrollIntoView({ behavior: "smooth", block: "start" });
    loadRecent();
  }

  async function submitOutlook(zip) {
    if (!zip) zip = zipInput.value.trim();
    if (!isColoradoZip(zip)) {
      showError("HailHerald is Front Range only for now — try a Colorado zip starting with 80 or 81.");
      return;
    }
    setLoading(true);
    try {
      const data = await fetchOutlook(zip);
      renderResult(data);
    } catch (err) {
      showError(err.message);
    } finally {
      setLoading(false);
    }
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    submitOutlook();
  });

  document.querySelectorAll(".hint-zip").forEach((btn) => {
    btn.addEventListener("click", () => {
      const z = btn.dataset.zip;
      zipInput.value = z;
      submitOutlook(z);
    });
  });

  $("error-retry").addEventListener("click", () => submitOutlook());

  $("copy-brief").addEventListener("click", () => {
    const text = $("result-brief").innerText + "\n\nNext steps:\n" +
      Array.from(document.querySelectorAll(".action-list li")).map((li) => "- " + li.innerText).join("\n");
    navigator.clipboard.writeText(text).then(() => {
      $("copy-brief").textContent = "Copied!";
      setTimeout(() => ($("copy-brief").textContent = "Copy brief"), 1600);
    });
  });

  $("email-capture").addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const status = $("capture-status");
    status.hidden = false;
    status.className = "capture-status";
    status.textContent = "Sending…";
    try {
      const res = await fetch("/api/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: fd.get("email"),
          zip: fd.get("zip"),
          source: fd.get("source") || "tool",
        }),
      });
      const out = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(out.error || "Couldn't save that email — try again?");
      status.classList.add("success");
      status.textContent = "Subscribed. Look for the daily 5am email starting tomorrow.";
      e.target.reset();
    } catch (err) {
      status.classList.add("error");
      status.textContent = err.message;
    }
  });

  async function loadRecent() {
    try {
      const res = await fetch("/api/history?limit=6");
      const data = await res.json().catch(() => ({}));
      const items = data.outlooks || [];
      recentList.innerHTML = "";
      if (!items.length) {
        recentList.innerHTML = '<li class="recent-empty">No recent outlooks yet — be the first.</li>';
        return;
      }
      items.forEach((it) => {
        const li = document.createElement("li");
        const btn = document.createElement("button");
        btn.type = "button";
        btn.innerHTML =
          '<span><span class="recent-zip">' + (it.zip || "?") + "</span> &middot; " +
          escapeHtml(it.location || "Colorado") + " &middot; " +
          escapeHtml(it.risk_level ? it.risk_level + " risk" : "outlook") + "</span>" +
          '<span class="recent-when">' + relTime(it.created_at) + "</span>";
        btn.addEventListener("click", () => {
          zipInput.value = it.zip;
          submitOutlook(it.zip);
        });
        li.appendChild(btn);
        recentList.appendChild(li);
      });
    } catch (err) {
      // soft fail — recent is optional
      recentList.innerHTML = '<li class="recent-empty">Recent outlooks aren\'t available right now.</li>';
    }
  }

  function escapeHtml(s) {
    return String(s || "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  // PostHog (lightweight, optional)
  try {
    if (window.HAILHERALD_PUBLIC && window.HAILHERALD_PUBLIC.posthogKey) {
      const k = window.HAILHERALD_PUBLIC.posthogKey;
      !function(t,e){var o,n,p,r;e.__SV||(window.posthog=e,e._i=[],e.init=function(i,s,a){function g(t,e){var o=e.split(".");2==o.length&&(t=t[o[0]],e=o[1]),t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}}(p=t.createElement("script")).type="text/javascript",p.async=!0,p.src=s.api_host+"/static/array.js",(r=t.getElementsByTagName("script")[0]).parentNode.insertBefore(p,r);var u=e;for(void 0!==a?u=e[a]=[]:a="posthog",u.people=u.people||[],u.toString=function(t){var e="posthog";return"posthog"!==a&&(e+="."+a),t||(e+=" (stub)"),e},u.people.toString=function(){return u.toString(1)+".people (stub)"},o="capture identify alias people.set people.set_once set_config register register_once unregister opt_out_capturing has_opted_out_capturing opt_in_capturing reset isFeatureEnabled onFeatureFlags getFeatureFlag getFeatureFlagPayload reloadFeatureFlags group updateEarlyAccessFeatureEnrollment getEarlyAccessFeatures getActiveMatchingSurveys getSurveys getNextSurveyStep onSessionId".split(" "),n=0;n<o.length;n++)g(u,o[n]);e._i.push([i,s,a])},e.__SV=1)}(document,window.posthog||[]);
      window.posthog.init(k, {api_host:"https://us.i.posthog.com", capture_pageview:true});
    }
  } catch (_) {}

  loadRecent();
})();
