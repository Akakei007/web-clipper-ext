const DEFAULT_SETTINGS = {
  badgeColor: "#1f1f1f",
  maxItems: 50,
  autoMarkRead: true
};

export async function getClips() {
  const { clips = [] } = await chrome.storage.local.get({ clips: [] });
  return Array.isArray(clips) ? clips : [];
}

export async function addClip(data) {
  const clips = await getClips();
  const settings = await getSettings();
  const normalized = {
    id: crypto.randomUUID(),
    type: data.type === "quote" ? "quote" : "page",
    text: String(data.text ?? ""),
    title: String(data.title ?? ""),
    url: String(data.url ?? ""),
    createdAt: new Date().toISOString(),
    read: false
  };

  const duplicate = clips.some(
    clip => clip.url === normalized.url && clip.text === normalized.text
  );
  if (duplicate) return { added: false, reason: "duplicate" };

  const updated = [normalized, ...clips].slice(0, settings.maxItems);
  await chrome.storage.local.set({ clips: updated });
  return { added: true, clip: normalized };
}

export async function removeClip(id) {
  const clips = await getClips();
  await chrome.storage.local.set({ clips: clips.filter(clip => clip.id !== id) });
}

export async function toggleClipRead(id) {
  const clips = await getClips();
  const updated = clips.map(clip =>
    clip.id === id ? { ...clip, read: !clip.read } : clip
  );
  await chrome.storage.local.set({ clips: updated });
}

export async function clearReadClips() {
  const clips = await getClips();
  const updated = clips.filter(clip => !clip.read);
  await chrome.storage.local.set({ clips: updated });
}

export async function getSettings() {
  const stored = await chrome.storage.sync.get(DEFAULT_SETTINGS);
  return {
    badgeColor: stored.badgeColor || DEFAULT_SETTINGS.badgeColor,
    maxItems: Math.min(200, Math.max(10, Number(stored.maxItems) || DEFAULT_SETTINGS.maxItems)),
    autoMarkRead: stored.autoMarkRead ?? DEFAULT_SETTINGS.autoMarkRead
  };
}

export async function saveSettings(settings) {
  const current = await getSettings();
  const next = {
    badgeColor: /^#[0-9a-f]{6}$/i.test(settings.badgeColor)
      ? settings.badgeColor
      : current.badgeColor,
    maxItems: Math.min(200, Math.max(10, Number(settings.maxItems) || current.maxItems)),
    autoMarkRead: Boolean(settings.autoMarkRead)
  };
  await chrome.storage.sync.set(next);

  // Если лимит уменьшили, удаляем самые старые записи.
  const clips = await getClips();
  if (clips.length > next.maxItems) {
    await chrome.storage.local.set({ clips: clips.slice(0, next.maxItems) });
  }
  return next;
}