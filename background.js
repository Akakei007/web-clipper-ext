import { addClip, getClips, getSettings } from "./utils/storage.js";

async function updateBadge() {
  const [clips, settings] = await Promise.all([getClips(), getSettings()]);
  const unread = clips.filter(clip => !clip.read).length;
  await chrome.action.setBadgeText({ text: unread === 0 ? "" : unread > 99 ? "99+" : String(unread) });
  await chrome.action.setBadgeBackgroundColor({ color: settings.badgeColor });
}

async function flashBadge(text, color = "#16803c") {
  await chrome.action.setBadgeBackgroundColor({ color });
  await chrome.action.setBadgeText({ text });
  setTimeout(() => { void updateBadge(); }, 800);
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: "save-selection",
      title: "Сохранить цитату в Web Clipper",
      contexts: ["selection"]
    });
    chrome.contextMenus.create({
      id: "save-page",
      title: "Сохранить страницу в Web Clipper",
      contexts: ["page"]
    });
  });
  void updateBadge();
});

chrome.runtime.onStartup.addListener(() => {
  void updateBadge();
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  try {
    let result;
    if (info.menuItemId === "save-selection" && info.selectionText) {
      result = await addClip({
        type: "quote",
        text: info.selectionText,
        title: tab?.title || "",
        url: tab?.url || ""
      });
    } else if (info.menuItemId === "save-page" && tab?.url) {
      result = await addClip({
        type: "page",
        text: "",
        title: tab.title || tab.url,
        url: tab.url
      });
    }
    if (result?.added) await flashBadge("OK");
    else if (result?.reason === "duplicate") await flashBadge("DUP", "#b7791f");
    else await updateBadge();
  } catch (error) {
    console.error("Не удалось сохранить запись:", error);
    await updateBadge();
  }
});

chrome.commands.onCommand.addListener(async command => {
  if (command !== "save-current-tab") return;
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.url || /^(chrome|edge|about|chrome-extension):/i.test(tab.url)) {
      await flashBadge("NO", "#b91c1c");
      return;
    }
    const result = await addClip({
      type: "page",
      text: "",
      title: tab.title || tab.url,
      url: tab.url
    });
    if (result.added) await flashBadge("OK");
    else await flashBadge("DUP", "#b7791f");
  } catch (error) {
    console.error("Ошибка горячей клавиши:", error);
    await updateBadge();
  }
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if ((areaName === "local" && changes.clips) ||
      (areaName === "sync" && changes.badgeColor)) {
    void updateBadge();
  }
});