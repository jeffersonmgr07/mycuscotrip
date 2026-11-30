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
    current.wrapper.append(current.panel);
    current.button.setAttribute("aria-expanded", "false");
    if (restoreFocus) current.button.focus();
  }

  function positionMenu() {
    if (!active) return;
    const {button, panel, wrapper} = active;
    const rect = button.getBoundingClientRect();
    const viewport = window.visualViewport;
    const leftEdge = viewport?.offsetLeft || 0, topEdge = viewport?.offsetTop || 0;
    const width = viewport?.width || document.documentElement.clientWidth;
    const height = viewport?.height || window.innerHeight;
    const rightEdge = leftEdge + width, bottomEdge = topEdge + height;
    const modalBody = button.closest(".passenger-modal__body");
    const bodyRect = modalBody?.getBoundingClientRect();
    if (!button.isConnected || rect.bottom < Math.max(topEdge, bodyRect?.top || 0) ||
        rect.top > Math.min(bottomEdge, bodyRect?.bottom || bottomEdge)) { closeMenu(false); return; }
    const panelWidth = Math.min(width - 16, wrapper.classList.contains("mpt-styled-select--phone") ? Math.max(250, rect.width) : rect.width);
    const below = bottomEdge - rect.bottom - 12, above = rect.top - topEdge - 12;
    const up = below < Math.min(panel.scrollHeight, 280) && above > below;
    const maxHeight = Math.max(70, Math.min(300, up ? above : below));
    panel.style.width = panelWidth + "px";
    panel.style.left = Math.max(leftEdge + 8, Math.min(rect.left, rightEdge - panelWidth - 8)) + "px";
    panel.style.maxHeight = maxHeight + "px";
    panel.style.top = up ? "auto" : (rect.bottom + 5) + "px";
    panel.style.bottom = up ? (window.innerHeight - rect.top + 5) + "px" : "auto";
    panel.classList.toggle("opens-up", up);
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
      const modal = wrapper.closest("#mptPassengerModal");
      (modal || document.body).append(panel);
      panel.hidden = false;
      button.setAttribute("aria-expanded", "true");
      search.hidden = select.options.length <= 8;
      search.value = "";
      render();
      positionMenu();
      if (!search.hidden) search.focus({preventScroll:true});
      else (list.querySelector(".is-selected") || list.querySelector("button"))?.focus();
    }
    button.addEventListener("click", event => {
      event.preventDefault();
      if (active?.button === button) closeMenu(true);
      else openMenu();
    });
    search.addEventListener("input", () => { render(); positionMenu(); });
    const handleMenuKeys = event => {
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
    };
    wrapper.addEventListener("keydown", handleMenuKeys);
    panel.addEventListener("keydown", handleMenuKeys);
    select.addEventListener("change", sync);
    select.addEventListener("invalid", () => { sync(); button.focus(); });
    selectMap.set(select, {sync});
    sync();
  }

  function styleCalendar(instance) {
    const calendar = instance.calendarContainer;
    calendar.classList.add("mpt-brand-calendar");
    if (calendar.querySelector(".mpt-calendar-jump")) return;
    const header = calendar.querySelector(".flatpickr-months");
    if (!header) return;
    const nav = document.createElement("div");
    nav.className = "mpt-calendar-jump";
    const monthButton = document.createElement("button");
    const yearButton = document.createElement("button");
    monthButton.type = yearButton.type = "button";
    monthButton.setAttribute("aria-label", es ? "Seleccionar mes" : "Select month");
    yearButton.setAttribute("aria-label", es ? "Seleccionar año" : "Select year");
    nav.append(monthButton, yearButton);
    header.append(nav);
    const choices = document.createElement("div");
    choices.className = "mpt-calendar-choices";
    choices.hidden = true;
    calendar.append(choices);
    let mode = "";
    const formatter = new Intl.DateTimeFormat(es ? "es-PE" : "en-US", {month:"long"});
    const monthName = month => formatter.format(new Date(2020, month, 1));
    function hideChoices() {
      choices.hidden = true; mode = "";
      monthButton.setAttribute("aria-expanded", "false");
      yearButton.setAttribute("aria-expanded", "false");
    }
    function refresh() {
      monthButton.textContent = monthName(instance.currentMonth) + " ▾";
      yearButton.textContent = instance.currentYear + " ▾";
    }
    function available(year, month) {
      const first = new Date(year, month, 1);
      const last = new Date(year, month + 1, 0, 23, 59, 59);
      return (!instance.config.minDate || last >= instance.config.minDate) &&
        (!instance.config.maxDate || first <= instance.config.maxDate);
    }
    function addChoice(text, selected, disabled, action) {
      const b = document.createElement("button");
      b.type = "button"; b.textContent = text; b.disabled = disabled;
      if (selected) { b.classList.add("is-selected"); b.setAttribute("aria-current","true"); }
      b.addEventListener("click", event => { event.preventDefault(); action(); });
      choices.append(b);
    }
    function showChoices(kind) {
      mode = kind; choices.hidden = false;
      choices.classList.toggle("mpt-calendar-years", kind === "year");
      monthButton.setAttribute("aria-expanded", String(kind === "month"));
      yearButton.setAttribute("aria-expanded", String(kind === "year"));
      choices.replaceChildren();
      if (kind === "year") {
        const thisYear = new Date().getFullYear();
        const firstYear = instance.config.minDate?.getFullYear() ?? 1900;
        const lastYear = instance.config.maxDate?.getFullYear() ?? Math.max(thisYear + 10, instance.currentYear + 5);
        for (let year = lastYear; year >= firstYear; year--) {
          addChoice(String(year), year === instance.currentYear, false, () => {
            let month = instance.currentMonth;
            if (!available(year, month)) month = Array.from({length:12}, (_,i)=>i).find(i=>available(year,i));
            if (month === undefined) return;
            instance.jumpToDate(new Date(year,month,1), true);
            refresh(); showChoices("month");
          });
        }
      } else {
        for (let month=0; month<12; month++) {
          addChoice(monthName(month), month === instance.currentMonth, !available(instance.currentYear, month), () => {
            instance.jumpToDate(new Date(instance.currentYear,month,1), true);
            hideChoices(); refresh();
          });
        }
      }
      const selected = choices.querySelector(".is-selected");
      if (selected) choices.scrollTop = Math.max(0, selected.offsetTop - choices.offsetTop - 52);
    }
    monthButton.addEventListener("click", e => { e.preventDefault(); mode === "month" ? hideChoices() : showChoices("month"); });
    yearButton.addEventListener("click", e => { e.preventDefault(); mode === "year" ? hideChoices() : showChoices("year"); });
    instance.config.onMonthChange.push(refresh);
    instance.config.onYearChange.push(refresh);
    instance.config.onOpen.push(() => { hideChoices(); refresh(); });
    instance.config.onClose.push(hideChoices);
    calendar.addEventListener("keydown", e => {
      if (e.key === "Escape" && mode) { e.preventDefault(); e.stopPropagation(); hideChoices(); yearButton.focus(); }
    });
    refresh(); hideChoices();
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
    if (active && !active.wrapper.contains(event.target) && !active.panel.contains(event.target)) closeMenu(false);
  });
  document.addEventListener("scroll", event => { if (active && !active.panel.contains(event.target)) positionMenu(); }, true);
  window.addEventListener("resize", positionMenu);
  window.visualViewport?.addEventListener("resize", positionMenu);
  window.visualViewport?.addEventListener("scroll", positionMenu);
  window.MCTLandingControls = {enhance,sync,syncField,destroy,closeCalendars,validBirthDates,styleCalendar};
})();
