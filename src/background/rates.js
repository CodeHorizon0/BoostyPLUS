"use strict";

const CURRENCY_RATES_CACHE_KEY = "currencyRates";
const BOOSTY_CURRENCY_TARGET_ID = "414314";
const BOOSTY_CURRENCY_BASE_TARGET_SUM = 150000;
const RATE_TTL = 180 * 60000;
let pendingRates;

function roundCurrencyRate(currencyRate) {
  return Math.round(currencyRate * 10000) / 10000;
}

function getCurrencyRatesFromTargetData(currencyTargetData) {
  const {currencyCurrentSums, currencyTargetSums} = currencyTargetData;
  const currencySums = currencyTargetSums ?? currencyCurrentSums;
  const baseCurrencySum = currencySums?.RUB ?? BOOSTY_CURRENCY_BASE_TARGET_SUM;
  if (!Number.isFinite(baseCurrencySum) || baseCurrencySum <= 0) return null;
  const rates = [];
  for (const [currency, sum] of Object.entries(currencySums || {})) {
    if (/^[A-Z]{3}$/.test(currency) && currency !== "RUB" && Number.isFinite(sum) && sum > 0) {
      rates.push({currency, rubles: roundCurrencyRate(baseCurrencySum / sum)});
    }
  }
  if (!rates.length && Number.isFinite(currencyTargetData.targetSum) && currencyTargetData.targetSum > 0) {
    rates.push({currency: "USD", rubles: roundCurrencyRate(BOOSTY_CURRENCY_BASE_TARGET_SUM / currencyTargetData.targetSum)});
  }
  rates.sort(function(left, right) { return left.currency.localeCompare(right.currency); });
  return {rates, updatedAt: Date.now()};
}

async function requestRates(forceRefresh) {
  const record = (await chrome.storage.local.get(CURRENCY_RATES_CACHE_KEY))[CURRENCY_RATES_CACHE_KEY];
  const cached = record?.data ?? record;
  if (!forceRefresh && cached?.rates?.length && Date.now() - cached.updatedAt < RATE_TTL) return cached;
  const url = "https://api.boosty.to/v1/target/" + BOOSTY_CURRENCY_TARGET_ID + "?currency=USD";
  try {
    const response = await fetch(url, {credentials: "omit", redirect: "error", referrerPolicy: "no-referrer", signal: AbortSignal.timeout(8000)});
    if (!response.ok) throw new Error("Rates unavailable");
    const result = getCurrencyRatesFromTargetData(await readJson(response));
    if (!result?.rates.length) throw new Error("Empty rate table");
    await chrome.storage.local.set({[CURRENCY_RATES_CACHE_KEY]: result});
    return result;
  } catch {
    return cached?.rates?.length ? {...cached, stale: true} : null;
  }
}

function getCurrencyRates(forceRefresh) {
  if (!pendingRates) {
    pendingRates = requestRates(forceRefresh).finally(function() { pendingRates = null; });
  }
  return pendingRates;
}
