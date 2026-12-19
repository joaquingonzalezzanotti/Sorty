(function () {
  const themeKey = "sorty-theme";
  const themeToggle = document.getElementById("theme-toggle");

  function applyTheme(theme) {
    const next = theme === "dark" ? "dark" : "light";
    document.body.classList.toggle("theme-dark", next === "dark");
    localStorage.setItem(themeKey, next);
  }

  applyTheme(localStorage.getItem(themeKey) || "light");

  if (themeToggle) {
    themeToggle.addEventListener("click", () => {
      const isDark = document.body.classList.contains("theme-dark");
      applyTheme(isDark ? "light" : "dark");
    });
  }

  // Interactive WhatsApp / Email preview switcher in hero
  const mockTabs = document.querySelectorAll("[data-mock-tab]");
  const mockPanels = document.querySelectorAll("[data-mock-panel]");
  mockTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      const target = tab.getAttribute("data-mock-tab");
      mockTabs.forEach((btn) => {
        const active = btn.getAttribute("data-mock-tab") === target;
        btn.classList.toggle("is-active", active);
        btn.setAttribute("aria-selected", active ? "true" : "false");
      });
      mockPanels.forEach((panel) => {
        panel.classList.toggle("hidden", panel.getAttribute("data-mock-panel") !== target);
      });
    });
  });

  const revealTargets = document.querySelectorAll(
    ".landing-hero, .landing-section, .landing-cta"
  );
  if (!("IntersectionObserver" in window)) {
    revealTargets.forEach((node) => node.classList.add("is-visible"));
    return;
  }

  document.body.classList.add("js-reveal");
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      });
    },
    { threshold: 0.08 }
  );

  revealTargets.forEach((node) => observer.observe(node));
})();
