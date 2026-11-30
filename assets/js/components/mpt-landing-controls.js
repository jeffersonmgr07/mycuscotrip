(function () {
  "use strict";
  const es = document.documentElement.lang.toLowerCase().startsWith("es");
  const selectMap = new WeakMap();
  let active = null;
  let nextId = 0;

  function closeMenu(restoreFocus) {
    if (!active) return;
    const current = active;
    active = null;
    current.panel.hidden = true;
    current.button.setAttribute("aria-expanded", "false");
    if (restoreFocus) current.button.focus();
  }

  function enhanceSelect(select) {
    if (selectMap.has(select)) { selectMap.get(select).sync(); return; }
    const wrapper = document.createElement("div");
    wrapper.className = "mpt-styled-select";
    if (select.hasAttribute("data-phone-code-select")) wrapper.classList.add("mpt-styled-select--phone");
    select.before(wrapper);
    wrapper.append(select);
    select.classList.add("mpt-native-select");
    select.tabIndex = -1;
    select.setAttribute("aria-hidden", "true");
    const label = select.getAttribute("aria-label") || select.closest("label")?.querySelector("span")?.textContent || (es ? "Seleccionar" : "Select");
    const button = document.createElement("button");
    button.type = "button";
    button.className = "mpt-select-trigger";
    button.setAttribute("aria-expanded", "false");
    const value = document.createElement("span");
    const chevron = document.createElement("i");
    chevron.className = "fas fa-chevron-down";
    chevron.setAttribute("aria-hidden", "true");
    button.append(value, chevron);
    const panel = document.createElement("div");
    panel.className = "mpt-select-panel";
    panel.id = "mpt-select-panel-" + (++nextId);
    panel.hidden = true;
    button.setAttribute("aria-controls", panel.id);
    const search = document.createElement("input");
    search.type = "search";
    search.className = "mpt-select-search";
    search.placeholder = es ? "Buscar..." : "Search...";
    search.setAttribute("aria-label", search.placeholder);
    search.autocomplete = "off";
    const list = document.createElement("div");
    list.className = "mpt-select-options";
    panel.append(search, list);
    wrapper.append(button, panel);
    function optionLabel(option) { return option.dataset.fullLabel || option.textContent; }
    function sync() {
      const option = select.options[select.selectedIndex];
      value.textContent = option ? (wrapper.classList.contains("mpt-styled-select--phone") && option.value ? option.value : option.textContent) : (es ? "Seleccionar" : "Select");
      button.setAttribute("aria-label", label + ": " + value.textContent);
      button.disabled = select.disabled;
      button.classList.toggle("is-placeholder", !select.value);
      button.setAttribute("aria-invalid", String(!select.validity.valid));
      if (select.disabled && active?.button === button) closeMenu(false);
    }
    function render() {
      list.replaceChildren();
      const term = search.value.trim().toLocaleLowerCase();
      Array.from(select.options).forEach((option, index) => {
        if (option.disabled || (term && !optionLabel(option).toLocaleLowerCase().includes(term))) return;
        const item = document.createElement("button");
        item.type = "button";
        item.className = "mpt-select-option";
        item.textContent = optionLabel(option);
        if (index === select.selectedIndex) {
          item.classList.add("is-selected");
          item.setAttribute("aria-current", "true");
        }
        item.addEventListener("click", event => {
          event.preventDefault();
          select.selectedIndex = index;
          select.dispatchEvent(new Event("input", {bubbles:true}));
          select.dispatchEvent(new Event("change", {bubbles:true}));
          sync();
          closeMenu(true);
        });
        list.append(item);
      });
      if (!list.children.length) {
        const empty = document.createElement("span");
        empty.className = "mpt-select-empty";
        empty.textContent = es ? "Sin resultados" : "No results";
        list.append(empty);
      }
    }
    function openMenu() {
      if (select.disabled) return;
      closeMenu(false);
      active = {wrapper, panel, button};
      panel.hidden = false;
      button.setAttribute("aria-expanded", "true");
      search.hidden = select.options.length <= 8;
      search.value = "";
      render();
      if (!search.hidden) search.focus();
      else (list.querySelector(".is-selected") || list.querySelector("button"))?.focus();
    }
    button.addEventListener("click", event => {
      event.preventDefault();
      if (active?.button === button) closeMenu(true);
      else openMenu();
    });
    search.addEventListener("input", render);
    wrapper.addEventListener("keydown", event => {
      if (event.key === "Escape" && active?.button === button) {
        event.preventDefault(); event.stopPropagation(); closeMenu(true);
      } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        if (active?.button !== button) { openMenu(); return; }
        const items = Array.from(list.querySelectorAll("button"));
        if (!items.length) return;
        const index = items.indexOf(document.activeElement);
        items[index < 0 ? 0 : (index + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length].focus();
      }
    });
    select.addEventListener("change", sync);
    select.addEventListener("invalid", () => { sync(); button.focus(); });
    selectMap.set(select, {sync});
    sync();
  }

  function styleCalendar(instance) {
    instance.calendarContainer.classList.add("mpt-brand-calendar");
  }
  function enhanceBirthDate(input) {
    if (input._flatpickr || !window.flatpickr) return;
    input.type = "text";
    input.placeholder = es ? "AAAA-MM-DD" : "YYYY-MM-DD";
    input.inputMode = "numeric";
    window.flatpickr(input, {
      disableMobile:true, monthSelectorType:"static", dateFormat:"Y-m-d",
      locale:es ? "es" : "default", maxDate:"today", allowInput:true,
      onReady(_, __, instance) { styleCalendar(instance); instance.calendarContainer.classList.add("mpt-birth-calendar"); }
    });
  }
  function enhance(scope) {
    if (!scope) return;
    scope.querySelectorAll("select").forEach(enhanceSelect);
    scope.querySelectorAll('input[type="date"]').forEach(enhanceBirthDate);
  }
  function sync(scope) {
    if (!scope) return;
    scope.querySelectorAll("select").forEach(select => selectMap.get(select)?.sync());
  }
  function syncField(field) {
    if (field._flatpickr) field._flatpickr.setDate(field.value || null, false, "Y-m-d");
    selectMap.get(field)?.sync();
  }
  function destroy(scope) {
    if (!scope) return;
    if (active && scope.contains(active.wrapper)) closeMenu(false);
    scope.querySelectorAll("input").forEach(input => input._flatpickr?.destroy());
  }
  function closeCalendars(scope) {
    closeMenu(false);
    scope?.querySelectorAll("input").forEach(input => input._flatpickr?.close());
  }
  function validBirthDates(scope) {
    for (const field of scope.querySelectorAll('input[name$="Birthdate"],input[name$="_birthdate"]')) {
      if (field.disabled || !field.required) continue;
      const value = field.value;
      const date = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(value+"T00:00:00") : null;
      if (!date || !Number.isFinite(date.getTime()) || date > new Date() ||
        date.getFullYear() !== Number(value.slice(0,4)) || date.getMonth()+1 !== Number(value.slice(5,7)) || date.getDate() !== Number(value.slice(8,10))) {
        field.focus(); return false;
      }
    }
    return true;
  }
  document.addEventListener("pointerdown", event => {
    if (active && !active.wrapper.contains(event.target)) closeMenu(false);
  });
  window.MCTLandingControls = {enhance,sync,syncField,destroy,closeCalendars,validBirthDates,styleCalendar};
})();
