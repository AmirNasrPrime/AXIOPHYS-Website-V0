(() => {
  const page = document.body;
  const tabs = new Map();

  for (const switcher of document.querySelectorAll("[data-part-switcher]")) {
    const list = [...switcher.querySelectorAll("[data-part-tablist]")].find(
      (candidate) => candidate.closest("[data-part-switcher]") === switcher,
    );
    if (!list) continue;
    const buttons = [...list.querySelectorAll("[data-part-target]")];
    const panels = buttons.map((button) =>
      document.getElementById(button.dataset.partTarget),
    );
    if (panels.some((panel) => !panel)) continue;

    list.setAttribute("role", "tablist");
    for (const [index, button] of buttons.entries()) {
      const panel = panels[index];
      button.id = panel.id + "-tab";
      button.setAttribute("role", "tab");
      button.setAttribute("aria-controls", panel.id);
      panel.setAttribute("role", "tabpanel");
      panel.setAttribute("aria-labelledby", button.id);
      panel.tabIndex = 0;
    }

    function select(index, moveFocus = false) {
      for (const [current, button] of buttons.entries()) {
        const active = index === current;
        const panel = panels[current];
        button.tabIndex = active ? 0 : -1;
        button.setAttribute("aria-selected", String(active));
        if (active && panel.hidden) {
          panel.classList.remove("part-enter");
          requestAnimationFrame(() => panel.classList.add("part-enter"));
        }
        if (!active && !panel.hidden) {
          for (const video of panel.querySelectorAll("video")) video.pause();
        }
        panel.hidden = !active;
      }
      if (moveFocus) buttons[index].focus();
    }

    for (const [index, button] of buttons.entries()) {
      button.addEventListener("click", () => select(index));
      tabs.set(panels[index].id, () => select(index));
    }
    list.addEventListener("keydown", (event) => {
      const current = buttons.indexOf(event.target);
      if (current < 0) return;
      let next;
      if (event.key === "ArrowRight" || event.key === "ArrowDown")
        next = (current + 1) % buttons.length;
      else if (event.key === "ArrowLeft" || event.key === "ArrowUp")
        next = (current + buttons.length - 1) % buttons.length;
      else if (event.key === "Home") next = 0;
      else if (event.key === "End") next = buttons.length - 1;
      else return;
      event.preventDefault();
      select(next, true);
    });
    select(0);
  }
  page.classList.add("part-enhanced");

  function showLinkedPanel(match) {
    const hiddenPanels = [];
    for (
      let panel = match?.closest("[data-part-panel]");
      panel;
      panel = panel.parentElement.closest("[data-part-panel]")
    ) {
      if (panel.hidden) hiddenPanels.unshift(panel);
    }
    for (const panel of hiddenPanels) tabs.get(panel.id)?.();
    if (hiddenPanels.length) match.scrollIntoView({ block: "start" });
  }
  function showCurrentPanel() {
    showLinkedPanel(document.getElementById(location.hash.slice(1)));
  }
  showCurrentPanel();
  window.addEventListener("hashchange", showCurrentPanel);

  const inquiry = document.querySelector("[data-partnership-form]");
  const interests = [...inquiry.querySelectorAll('input[name="interest"]')];
  const count = inquiry.querySelector("[data-part-interest-count]");
  function updateInterestCount() {
    const selected = interests.filter((input) => input.checked).length;
    count.textContent = selected ? `(${selected} selected)` : "(optional)";
  }
  for (const link of document.querySelectorAll("[data-part-interest]")) {
    link.addEventListener("click", (event) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
        return;
      const input = interests.find(
        (item) => item.value === link.dataset.partInterest,
      );
      if (input) {
        input.checked = true;
        updateInterestCount();
      }
    });
  }
  inquiry.addEventListener("change", updateInterestCount);
  inquiry.addEventListener("reset", () =>
    requestAnimationFrame(updateInterestCount),
  );
  updateInterestCount();

  const capability = document.getElementById("part-capability-dialog");
  if (typeof capability?.showModal === "function") {
    const capabilityBody = capability.querySelector(".part-dialog-body");
    const capabilityTitle = capability.querySelector("h2");
    let activePanel;
    let placeholder;
    let capabilityOpener;
    let leavingForSection = false;
    function openCapability(link) {
      const panel = document.getElementById(link.hash.slice(1));
      if (!panel || capability.open) return;
      activePanel = panel;
      placeholder = document.createComment("Capability detail position");
      capabilityOpener = link;
      leavingForSection = false;
      panel.replaceWith(placeholder);
      capabilityTitle.textContent = link.querySelector("strong").textContent;
      capabilityBody.append(panel);
      capability.showModal();
    }
    for (const link of document.querySelectorAll("[data-part-capability]")) {
      link.setAttribute("aria-haspopup", "dialog");
      link.addEventListener("click", (event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
          return;
        event.preventDefault();
        openCapability(link);
      });
      if (link.hash === location.hash) openCapability(link);
    }
    capability.addEventListener("click", (event) => {
      const link = event.target.closest('a[href^="#"]');
      if (
        !link ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      leavingForSection = true;
      capability.close();
      const destination = document.getElementById(link.hash.slice(1));
      showLinkedPanel(destination);
      if (destination) {
        destination.tabIndex = -1;
        destination.focus({ preventScroll: true });
      }
    });
    capability.addEventListener("close", () => {
      placeholder?.replaceWith(activePanel);
      if (!leavingForSection) capabilityOpener?.focus({ preventScroll: true });
    });
    page.classList.add("part-capability-dialog-ready");
  }

  const dialog = document.getElementById("part-demo-dialog");
  if (typeof dialog?.showModal !== "function") return;
  const media = dialog.querySelector(".part-dialog-body");
  const title = dialog.querySelector("h2");
  let opener;
  for (const link of document.querySelectorAll("[data-part-demo]")) {
    link.setAttribute("aria-haspopup", "dialog");
    link.addEventListener("click", (event) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
        return;
      event.preventDefault();
      opener = link;
      title.textContent =
        link.getAttribute("aria-label") ||
        link.textContent.replace("↗", "").trim();
      const url = new URL(link.href);
      if (["dispersion", "pylon"].includes(link.dataset.partDemo)) {
        const frame = document.createElement("iframe");
        frame.title = title.textContent;
        if (link.dataset.partDemo === "dispersion") {
          url.searchParams.set("embed", "1");
          url.searchParams.set("v", "lamb-wave-13");
          frame.sandbox = "allow-scripts allow-downloads";
        } else {
          url.searchParams.set("v", "connections-1");
        }
        frame.src = url.href;
        media.replaceChildren(frame);
      } else if (
        link.dataset.partDemo === "image" ||
        link.dataset.partDemo.startsWith("workspace-")
      ) {
        const image = document.createElement("img");
        image.src = url.href;
        image.alt = link.querySelector("img")?.alt || title.textContent;
        media.replaceChildren(image);
      } else {
        const video = document.createElement("video");
        video.controls = true;
        video.muted = true;
        video.playsInline = true;
        video.preload = "metadata";
        video.setAttribute("aria-label", title.textContent);
        video.src = url.href;
        media.replaceChildren(video);
      }
      dialog.showModal();
    });
  }
  dialog.addEventListener("click", (event) => {
    if (event.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (
      event.clientX < box.left ||
      event.clientX > box.right ||
      event.clientY < box.top ||
      event.clientY > box.bottom
    )
      dialog.close();
  });
  window.addEventListener("message", (event) => {
    const frame = media.querySelector("iframe");
    if (
      dialog.open &&
      frame &&
      event.source === frame.contentWindow &&
      (event.origin === location.origin ||
        (frame.hasAttribute("sandbox") && event.origin === "null")) &&
      event.data?.type === "axiophys-demo-close"
    )
      dialog.close();
  });
  dialog.addEventListener("close", () => {
    media.replaceChildren();
    opener?.focus({ preventScroll: true });
  });
})();
