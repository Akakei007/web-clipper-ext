import { getSettings, saveSettings } from "../utils/storage.js";

const form = document.querySelector("#settings-form");
const colorInput = document.querySelector("#badge-color");
const maxInput = document.querySelector("#max-items");
const autoReadInput = document.querySelector("#auto-read");
const status = document.querySelector("#status");

async function load() {
  const settings = await getSettings();
  colorInput.value = settings.badgeColor;
  maxInput.value = settings.maxItems;
  autoReadInput.checked = settings.autoMarkRead;
}

form.addEventListener("submit", async event => {
  event.preventDefault();
  const max = Number(maxInput.value);
  if (!Number.isInteger(max) || max < 10 || max > 200) {
    status.textContent = "Введите целое число от 10 до 200.";
    return;
  }
  await saveSettings({
    badgeColor: colorInput.value,
    maxItems: max,
    autoMarkRead: autoReadInput.checked
  });
  status.textContent = "Настройки сохранены.";
});

void load();