// Pestañas accesibles: todos los paneles ya vienen en el HTML; aquí solo se muestra el elegido.
export function initTabs(selector: string) {
  document.querySelectorAll<HTMLElement>(selector).forEach((container) => {
    const tabs = Array.from(container.querySelectorAll<HTMLButtonElement>('[role="tab"]'));

    const show = (selected: HTMLButtonElement) => {
      tabs.forEach((tab) => {
        const active = tab === selected;
        tab.setAttribute("aria-selected", String(active));
        tab.tabIndex = active ? 0 : -1;
        const panel = document.getElementById(tab.getAttribute("aria-controls") ?? "");
        if (panel) panel.hidden = !active;
      });
    };

    tabs.forEach((tab, index) => {
      tab.addEventListener("click", () => show(tab));
      tab.addEventListener("keydown", (event) => {
        const last = tabs.length - 1;
        let next: number;
        if (event.key === "ArrowDown" || event.key === "ArrowRight") next = index === last ? 0 : index + 1;
        else if (event.key === "ArrowUp" || event.key === "ArrowLeft") next = index === 0 ? last : index - 1;
        else if (event.key === "Home") next = 0;
        else if (event.key === "End") next = last;
        else return;

        event.preventDefault();
        tabs[next].focus();
        show(tabs[next]);
      });
    });
  });
}
