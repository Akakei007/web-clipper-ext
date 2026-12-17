import {
  getClips, addClip, removeClip, toggleClipRead, clearReadClips,
  getSettings
} from "../utils/storage.js";

const list = document.querySelector("#clips");
const searchInput = document.querySelector("#search");
const filterInput = document.querySelector("#filter");
const message = document.querySelector("#message");
const counter = document.querySelector("#counter");

let clips = [];
let settings = {};

function showMessage(text, isError = false) {
  message.textContent = text;
  message.classList.toggle("error", isError);
  message.classList.toggle("success", !isError);
}

function safeHost(url) {
  try { return new URL(url).hostname; } catch { return url || "Источник неизвестен"; }
}

function render() {
  const query = searchInput.value.trim().toLocaleLowerCase();
  const filter = filterInput.value;
  const unread = clips.filter(clip => !clip.read).length;
  counter.textContent = String(unread);

  const visible = clips.filter(clip => {
    const matchesQuery = [clip.text, clip.title, clip.url]
      .some(value => String(value || "").toLocaleLowerCase().includes(query));
    const matchesFilter = filter === "all" ||
      (filter === "unread" && !clip.read) ||
      (filter === "quotes" && clip.type === "quote");
    return matchesQuery && matchesFilter;
  });

  list.replaceChildren();
  if (!visible.length) {
    const empty = document.createElement("div");
    empty.className = "empty";
    empty.textContent = clips.length ? "По вашему запросу ничего не найдено." : "Пока нет сохранённых записей.";
    list.append(empty);
    return;
  }

  for (const clip of visible) {
    const card = document.createElement("article");
    card.className = "clip";

    const top = document.createElement("div");
    top.className = "clip-top";
    const kind = document.createElement("span");
    kind.className = "kind";
    kind.textContent = clip.type === "quote" ? "Цитата" : "Страница";
    const status = document.createElement("span");
    status.className = "meta";
    status.textContent = clip.read ? "Прочитано" : "Не прочитано";
    top.append(kind, status);

    const link = document.createElement("a");
    link.href = clip.url || "#";
    link.textContent = clip.title || (clip.text.slice(0, 70) || clip.url);
    link.target = "_blank";
    link.rel = "noreferrer";

    const quote = document.createElement("p");
    quote.className = "clip-text";
    quote.textContent = clip.type === "quote" ? clip.text : "";

    const meta = document.createElement("div");
    meta.className = "meta";
    const date = new Date(clip.createdAt);
    meta.textContent = `${safeHost(clip.url)} · ${Number.isNaN(date.getTime()) ? "" : date.toLocaleString()}`;

    const actions = document.createElement("div");
    actions.className = "actions";
    const readButton = document.createElement("button");
    readButton.dataset.action = "toggle";
    readButton.dataset.id = clip.id;
    readButton.textContent = clip.read ? "Не прочитано" : "Прочитано";
    const copyButton = document.createElement("button");
    copyButton.dataset.action = "copy";
    copyButton.dataset.id = clip.id;
    copyButton.textContent = "Копировать";
    const deleteButton = document.createElement("button");
    deleteButton.dataset.action = "delete";
    deleteButton.dataset.id = clip.id;
    deleteButton.textContent = "Удалить";
    actions.append(readButton, copyButton, deleteButton);
    card.append(top, link, quote, meta, actions);
    list.append(card);
  }
}

async function refresh() {
  [clips, settings] = await Promise.all([getClips(), getSettings()]);
  render();
}

document.querySelector("#save-current").addEventListener("click", async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.url || /^(chrome|edge|about|chrome-extension):/i.test(tab.url)) {
    showMessage("Эту системную страницу браузера сохранить нельзя.", true);
    return;
  }
  const result = await addClip({ type: "page", text: "", title: tab.title || tab.url, url: tab.url });
  showMessage(result.added ? "Страница сохранена." : "Эта страница уже есть в списке.", !result.added);
  await refresh();
});

searchInput.addEventListener("input", render);
filterInput.addEventListener("change", render);

list.addEventListener("click", async event => {
  const button = event.target.closest("button[data-action]");
  if (button) {
    const { action, id } = button.dataset;
    const clip = clips.find(item => item.id === id);
    if (!clip) return;
    if (action === "toggle") await toggleClipRead(id);
    if (action === "delete") await removeClip(id);
    if (action === "copy") {
      await navigator.clipboard.writeText(clip.type === "quote" ? clip.text : clip.url);
      showMessage("Скопировано в буфер обмена.");
    }
    await refresh();
    return;
  }

  const link = event.target.closest("a");
  if (link) {
    const card = link.closest(".clip");
    const id = card?.querySelector("button")?.dataset.id;
    const clip = clips.find(item => item.id === id);
    if (clip && settings.autoMarkRead && !clip.read) {
      await toggleClipRead(clip.id);
      await refresh();
    }
  }
});

document.querySelector("#clear-read").addEventListener("click", async () => {
  await clearReadClips();
  showMessage("Прочитанные записи удалены.");
  await refresh();
});

document.querySelector("#export").addEventListener("click", async () => {
  const blob = new Blob([JSON.stringify(clips, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "web-clipper-export.json";
  anchor.click();
  URL.revokeObjectURL(url);
});

document.querySelector("#settings").addEventListener("click", () => chrome.runtime.openOptionsPage());

chrome.storage.onChanged.addListener((changes, area) => {
  if ((area === "local" && changes.clips) || (area === "sync" && changes.badgeColor)) {
    void refresh();
  }
});

void refresh();