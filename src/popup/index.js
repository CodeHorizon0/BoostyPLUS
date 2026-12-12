"use strict";

const tabs = Array.from(document.querySelectorAll('[role="tab"]'));
let ratesOpened = false;

function selectTab(selected) {
  for (const tab of tabs) {
    const active = tab === selected;
    tab.tabIndex = active ? 0 : -1;
    tab.setAttribute("aria-selected", String(active));
    document.getElementById(tab.getAttribute("aria-controls")).hidden = !active;
  }
  if (selected.id === "tab-rates" && !ratesOpened) {
    ratesOpened = true;
    requestCurrencyRates();
  }
}

for (const [index, tab] of tabs.entries()) {
  tab.addEventListener("click", function() { selectTab(tab); });
  tab.addEventListener("keydown", function(event) {
    const next = {Home: 0, End: tabs.length - 1, ArrowLeft: index - 1, ArrowRight: index + 1};
    if (!Object.hasOwn(next, event.key)) return;
    event.preventDefault();
    const target = tabs[(next[event.key] + tabs.length) % tabs.length];
    selectTab(target);
    target.focus();
  });
}
configureRateButtons();
selectTab(tabs[0]);
Promise.all([openSettings(), Diagnostics.ready]).then(function() {
  Diagnostics.write("popup.ready");
}).catch(showFailure);
