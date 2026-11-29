// LantaWires Global Loading, Disabled-Button & Page-Transition Engine
(function () {
  "use strict";

  var failsafeTimer = null;
  var lastDownloadClickAt = 0;

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function inferLoadingText(rawText) {
    var text = (rawText || "").replace(/\s+/g, " ").trim();
    if (!text) return "Loading…";
    var lower = text.toLowerCase();
    if (lower.includes("log in") || lower === "login" || lower.includes("sign in")) return "Signing in…";
    if (lower.includes("create account")) return "Creating account…";
    if (lower.includes("update password")) return "Updating password…";
    if (lower.includes("dispatch")) return "Dispatching…";
    if (lower.includes("delete")) return "Deleting…";
    if (lower.includes("withdraw")) return "Withdrawing…";
    if (lower.includes("export")) return "Exporting…";
    if (lower.includes("locate") || lower.includes("gps")) return "Locating…";
    if (lower.includes("update")) return "Updating…";
    if (lower.includes("save")) return "Saving…";
    return "Loading…";
  }

  function inferLinkLabel(link) {
    if (!link) return "Loading…";
    var explicit = link.getAttribute("data-loading-label");
    if (explicit) return explicit.trim();

    var text = (link.textContent || "").replace(/\s+/g, " ").trim();
    var aria = (link.getAttribute("aria-label") || link.getAttribute("title") || "").trim();
    var label = text || aria;
    if (!label) return "Loading…";

    var lower = label.toLowerCase();
    if (lower.includes("sign out") || lower.includes("log out")) return "Signing out…";
    if (lower.includes("back to ")) {
      var target = label.replace(/^back to\s+/i, "").trim();
      return target ? "Returning to " + target + "…" : "Loading…";
    }
    if (lower.includes("open ")) {
      return label + "…";
    }
    if (lower.includes("create an account")) return "Opening registration…";
    if (lower === "login" || lower === "sign in") return "Opening login…";
    if (lower.includes("view all my reports")) return "Opening My Reports…";
    if (lower.includes("go to watch")) return "Opening Watch…";
    return "Opening " + label + "…";
  }

  function announce(message) {
    var live = document.getElementById("lw-live-status");
    if (live) {
      live.textContent = message || "";
    }
  }

  function setButtonLoading(btn, isLoading, loadingText) {
    if (!btn || !(btn instanceof HTMLElement)) return;

    if (isLoading) {
      if (btn.dataset.lwLoading !== "true") {
        btn.dataset.lwOriginalHtml = btn.innerHTML;
        if (btn.offsetWidth > 0) {
          btn.style.minWidth = btn.offsetWidth + "px";
        }
      }
      var label =
        loadingText ||
        btn.getAttribute("data-loading-text") ||
        inferLoadingText(btn.textContent);

      btn.disabled = true;
      btn.setAttribute("aria-busy", "true");
      btn.dataset.lwLoading = "true";
      btn.classList.add("is-loading");
      btn.innerHTML =
        '<span class="lw-btn-spinner" aria-hidden="true"></span>' +
        "<span>" + escapeHtml(label) + "</span>";
      announce(label);
      return;
    }

    if (btn.dataset.lwLoading === "true" && typeof btn.dataset.lwOriginalHtml === "string") {
      btn.innerHTML = btn.dataset.lwOriginalHtml;
      delete btn.dataset.lwOriginalHtml;
    }
    btn.style.minWidth = "";
    btn.disabled = false;
    btn.removeAttribute("aria-busy");
    delete btn.dataset.lwLoading;
    btn.classList.remove("is-loading");
    if (window.lucide) {
      window.lucide.createIcons();
    }
  }

  function startPageLoading(label) {
    var message = label || "Loading…";
    var bar = document.getElementById("lw-page-progress");

    document.documentElement.classList.add("lw-navigating");
    if (bar) {
      bar.classList.add("is-active");
    }
    announce(message);

    if (failsafeTimer) {
      clearTimeout(failsafeTimer);
    }
    failsafeTimer = setTimeout(function () {
      resetAllLoading();
    }, 15000);
  }

  function stopPageLoading() {
    if (failsafeTimer) {
      clearTimeout(failsafeTimer);
      failsafeTimer = null;
    }
    document.documentElement.classList.remove("lw-navigating");
    var bar = document.getElementById("lw-page-progress");
    if (bar) bar.classList.remove("is-active");
    announce("");
  }

  function resetAllLoading() {
    stopPageLoading();

    document.querySelectorAll('[data-lw-loading="true"]').forEach(function (btn) {
      setButtonLoading(btn, false);
    });

    document.querySelectorAll("form[data-lw-submitting]").forEach(function (form) {
      delete form.dataset.lwSubmitting;
      form.querySelectorAll("button[disabled], input[type='submit'][disabled]").forEach(function (el) {
        if (el.dataset.lwPrevDisabled === "true") {
          delete el.dataset.lwPrevDisabled;
          return;
        }
        el.disabled = false;
      });
    });

    document.querySelectorAll("a.is-loading-link").forEach(function (link) {
      link.classList.remove("is-loading-link");
      link.removeAttribute("aria-disabled");
      if (typeof link.dataset.lwOriginalHtml === "string") {
        link.innerHTML = link.dataset.lwOriginalHtml;
        delete link.dataset.lwOriginalHtml;
        link.style.minWidth = "";
      }
    });

    if (window.lucide) {
      window.lucide.createIcons();
    }
  }

  // Standard HTML <form> submissions -> disable buttons & show global indicator
  document.addEventListener("submit", function (e) {
    if (e.defaultPrevented) return;
    var form = e.target;
    if (!(form instanceof HTMLFormElement)) return;
    if (form.getAttribute("data-async-form") === "true") return;

    if (form.dataset.lwSubmitting === "true") {
      e.preventDefault();
      return;
    }
    form.dataset.lwSubmitting = "true";

    var submitter =
      e.submitter ||
      form.querySelector('button[type="submit"], button:not([type]), input[type="submit"]');

    // Preserve named submitter button value before disabling
    if (submitter && submitter.name) {
      var hidden = document.createElement("input");
      hidden.type = "hidden";
      hidden.name = submitter.name;
      hidden.value = submitter.value || "";
      form.appendChild(hidden);
    }

    form.querySelectorAll("button, input[type='submit']").forEach(function (ctrl) {
      if (ctrl === submitter) return;
      if (ctrl.disabled) {
        ctrl.dataset.lwPrevDisabled = "true";
      } else {
        ctrl.disabled = true;
      }
    });

    if (form.id === "login-form") {
      ["demo-citizen-btn", "demo-resolver-btn"].forEach(function (id) {
        var demoBtn = document.getElementById(id);
        if (demoBtn) demoBtn.disabled = true;
      });
    }

    var label =
      (submitter && submitter.getAttribute("data-loading-text")) ||
      (submitter ? inferLoadingText(submitter.textContent) : "Submitting…");

    if (submitter && submitter.tagName === "BUTTON") {
      setButtonLoading(submitter, true, label);
    } else if (submitter && submitter.tagName === "INPUT") {
      submitter.disabled = true;
      submitter.classList.add("is-loading");
    }

    startPageLoading(label);
  });

  // Same-origin page link transitions -> instant feedback + progress rail + pill
  document.addEventListener("click", function (e) {
    if (e.defaultPrevented || e.button !== 0) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;

    var link = e.target instanceof Element ? e.target.closest("a[href]") : null;
    if (!link) return;

    var rawHref = (link.getAttribute("href") || "").trim();
    if (
      !rawHref ||
      rawHref.startsWith("#") ||
      rawHref.startsWith("javascript:") ||
      rawHref.startsWith("mailto:") ||
      rawHref.startsWith("tel:")
    ) {
      return;
    }

    if (link.hasAttribute("download") || rawHref.includes("/export/")) {
      lastDownloadClickAt = Date.now();
      return;
    }

    if (
      link.getAttribute("data-no-page-loader") === "true" ||
      (link.target && link.target !== "_self")
    ) {
      return;
    }

    var url;
    try {
      url = new URL(link.href, window.location.href);
    } catch (err) {
      return;
    }
    if (url.origin !== window.location.origin) return;

    // Skip in-page hash jumps
    if (
      url.pathname === window.location.pathname &&
      url.search === window.location.search &&
      url.hash
    ) {
      return;
    }

    if (document.documentElement.classList.contains("lw-navigating")) {
      e.preventDefault();
      return;
    }

    var label = inferLinkLabel(link);
    link.classList.add("is-loading-link");
    link.setAttribute("aria-disabled", "true");

    // If CTA button-link has visible label text, swap icon/text subtly while preserving width
    var isButtonLink =
      link.classList.contains("clay-btn-primary") ||
      link.classList.contains("clay-btn-ghost") ||
      link.classList.contains("profile-btn-cancel") ||
      link.classList.contains("btn-secondary");

    if (isButtonLink && (link.textContent || "").trim()) {
      link.dataset.lwOriginalHtml = link.innerHTML;
      if (link.offsetWidth > 0) {
        link.style.minWidth = link.offsetWidth + "px";
      }
      var btnShortLabel = (link.getAttribute("data-loading-text") || label).trim();
      link.innerHTML =
        '<span class="lw-btn-spinner" aria-hidden="true"></span>' +
        "<span>" + escapeHtml(btnShortLabel) + "</span>";
    }

    startPageLoading(label);
  });

  // Reset everything cleanly on browser Back/Forward (bfcache) or initial paint
  window.addEventListener("pageshow", function () {
    resetAllLoading();
  });

  // Cover programmatic navigations like window.location.reload()
  window.addEventListener("beforeunload", function () {
    if (Date.now() - lastDownloadClickAt < 1500) return;
    if (!document.documentElement.classList.contains("lw-navigating")) {
      startPageLoading("Loading…");
    }
  });

  window.LantaUI = {
    setButtonLoading: setButtonLoading,
    startPageLoading: startPageLoading,
    stopPageLoading: stopPageLoading,
    resetAllLoading: resetAllLoading,
  };
})();
