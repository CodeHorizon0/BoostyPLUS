"use strict";

const FULL_LAYOUT_WIDTH_INPUT_SELECTOR = "#layoutWidth";
const FULL_LAYOUT_WIDTH_VALUE_SELECTOR = "#fullLayoutWidthValue";

function updateFullLayoutWidthValue(width) {
  const valueElement = document.querySelector(FULL_LAYOUT_WIDTH_VALUE_SELECTOR);
  valueElement.textContent = width + "%";
}

function configureFullLayoutWidthControl(width, enabled) {
  const widthInput = document.querySelector(FULL_LAYOUT_WIDTH_INPUT_SELECTOR);
  widthInput.value = String(width);
  widthInput.disabled = !enabled;
  updateFullLayoutWidthValue(width);
  widthInput.addEventListener("input", function() {
    updateFullLayoutWidthValue(widthInput.valueAsNumber);
  });
  document.getElementById("widescreen").addEventListener("change", function(event) {
    widthInput.disabled = !event.currentTarget.checked;
  });
}
