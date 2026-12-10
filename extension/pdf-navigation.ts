export const PDF_READER_PATH = "lab/pdf.html";

export async function isPdfTab(tab: chrome.tabs.Tab) {
  if (!tab.url || tab.id === undefined) return false;
  const url = new URL(tab.url);
  if (!["https:", "http:", "file:"].includes(url.protocol)) return false;
  if (/\.pdf$/i.test(url.pathname)) return true;
  try {
    const [result] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => {
        if (document.contentType === "application/pdf") return true;
        const child = document.body?.firstElementChild;
        return (
          document.body?.childElementCount === 1 &&
          child?.matches('embed[type="application/pdf"][name="plugin"]') ===
            true
        );
      },
    });
    return result?.result === true;
  } catch {
    return false;
  }
}

export function openPdfReader(source?: string) {
  const url = new URL(chrome.runtime.getURL(PDF_READER_PATH));
  if (source) {
    const pdf = new URL(source);
    if (
      ["https:", "http:"].includes(pdf.protocol) &&
      !pdf.username &&
      !pdf.password
    ) {
      url.hash = new URLSearchParams({ url: pdf.href }).toString();
    }
  }
  return chrome.tabs.create({ url: url.href });
}
