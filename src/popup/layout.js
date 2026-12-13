"use strict";

function updateFullLayoutWidthValue(width) {
  document.getElementById("fullLayoutWidthValue").textContent = width + "%";
}

function configureFullLayoutWidthControl() {
  const widthInput = document.getElementById("layoutWidth");
  widthInput.addEventListener("input", function() {
    updateFullLayoutWidthValue(widthInput.valueAsNumber);
  });
}
