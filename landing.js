/* HailHerald — landing page client logic */
(function () {
  const form = document.getElementById("subscribe-form");
  const status = document.getElementById("subscribe-status");

  // Update card-strap day to today
  const day = document.getElementById("hero-card-day");
  if (day) {
    const today = new Date().toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" });
    day.textContent = today + ", Front Range";
  }

  if (form) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(form);
      status.hidden = false;
      status.className = "status";
      status.textContent = "Sending…";
      try {
        const res = await fetch("/api/subscribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: fd.get("email"),
            zip: fd.get("zip"),
            source: "landing",
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || "Couldn't subscribe right now — try again?");
        status.classList.add("success");
        status.textContent = "Subscribed. Look for the next outlook within 24 hours.";
        form.reset();
        if (window.posthog) window.posthog.capture("subscribed", { source: "landing" });
      } catch (err) {
        status.classList.add("error");
        status.textContent = err.message;
      }
    });
  }

  // PostHog (lightweight, optional)
  try {
    if (window.HAILHERALD_PUBLIC && window.HAILHERALD_PUBLIC.posthogKey) {
      const k = window.HAILHERALD_PUBLIC.posthogKey;
      !function(t,e){var o,n,p,r;e.__SV||(window.posthog=e,e._i=[],e.init=function(i,s,a){function g(t,e){var o=e.split(".");2==o.length&&(t=t[o[0]],e=o[1]),t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}}(p=t.createElement("script")).type="text/javascript",p.async=!0,p.src=s.api_host+"/static/array.js",(r=t.getElementsByTagName("script")[0]).parentNode.insertBefore(p,r);var u=e;for(void 0!==a?u=e[a]=[]:a="posthog",u.people=u.people||[],u.toString=function(t){var e="posthog";return"posthog"!==a&&(e+="."+a),t||(e+=" (stub)"),e},u.people.toString=function(){return u.toString(1)+".people (stub)"},o="capture identify alias people.set people.set_once set_config register register_once unregister opt_out_capturing has_opted_out_capturing opt_in_capturing reset isFeatureEnabled onFeatureFlags getFeatureFlag getFeatureFlagPayload reloadFeatureFlags group updateEarlyAccessFeatureEnrollment getEarlyAccessFeatures getActiveMatchingSurveys getSurveys getNextSurveyStep onSessionId".split(" "),n=0;n<o.length;n++)g(u,o[n]);e._i.push([i,s,a])},e.__SV=1)}(document,window.posthog||[]);
      window.posthog.init(k, {api_host:"https://us.i.posthog.com", capture_pageview:true});
    }
  } catch (_) {}
})();
