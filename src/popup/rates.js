"use strict";

function showState(state) {
    for (const name of ["loading", "success", "error"]) {
        document.getElementById(name + "-state").hidden = name !== state;
    }
}

function formatCurrencyRate(rubles) {
    return rubles.toFixed(4);
}

function formatUpdatedAt(updatedAt) {
    return new Intl.DateTimeFormat(undefined, {
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        month: "2-digit",
        year: "numeric"
    }).format(new Date(updatedAt));
}

function renderCurrencyRate(currencyRate) {
    const currencyRateElement = document.createElement("li");
    currencyRateElement.className = "rate-item";
    const currencyElement = document.createElement("span");
    currencyElement.className = "rate-currency";
    currencyElement.textContent = `1 ${currencyRate.currency}`;
    const rublesElement = document.createElement("span");
    rublesElement.className = "rate-rubles";
    rublesElement.textContent = chrome.i18n.getMessage("popup_rate_value", formatCurrencyRate(currencyRate.rubles)) || `${formatCurrencyRate(currencyRate.rubles)} RUB`;
    currencyRateElement.append(currencyElement, rublesElement);
    return currencyRateElement;
}

function renderCurrencyRates(currencyRatesInfo) {
    const ratesList = document.getElementById("rates-list");
    const updatedAtElement = document.getElementById("updated-at");
    if (!ratesList || !updatedAtElement) {
        showState("error");
        return;
    }
    ratesList.replaceChildren(...currencyRatesInfo.rates.map(renderCurrencyRate));
    updatedAtElement.textContent = chrome.i18n.getMessage("popup_updated_at", formatUpdatedAt(currencyRatesInfo.updatedAt)) || `Updated at ${formatUpdatedAt(currencyRatesInfo.updatedAt)}`;
}
async function requestCurrencyRates(forceRefresh = false) {
    Diagnostics.write("rates.requested");
    showState("loading");
    const currencyRatesInfo = await chrome.runtime.sendMessage({
        type: "rates",
        refresh: forceRefresh
    }).catch(function() {
        return null;
    });
    if (!Array.isArray(currencyRatesInfo?.rates) || !currencyRatesInfo.rates.length) {
        Diagnostics.write("rates.failed");
        showState("error");
        return;
    }
    Diagnostics.write(currencyRatesInfo.stale ? "rates.cachedFallback" : "rates.loaded", currencyRatesInfo.rates.length);
    document.getElementById("stale-rates").hidden = !currencyRatesInfo.stale;
    renderCurrencyRates(currencyRatesInfo);
    showState("success");
}

function configureRateButtons() {
    for (const id of ["refresh-button", "retry-button"]) {
        document.getElementById(id).addEventListener("click", function() {
            requestCurrencyRates(true);
        });
    }
}
