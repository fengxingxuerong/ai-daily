const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36 AIDailyBot/0.1";

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function fetchText(url, options = {}, timeout = 25000, attempts = 2) {
  const { headers = {}, ...rest } = options;
  let lastError;

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    try {
      const response = await fetch(url, {
        redirect: "follow",
        ...rest,
        headers: {
          "user-agent": UA,
          accept: "text/html,application/xhtml+xml,application/xml,application/json;q=0.9,*/*;q=0.8",
          "accept-language": "zh-CN,zh;q=0.9,en;q=0.8",
          ...headers,
        },
        signal: controller.signal,
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status} ${response.statusText} · ${url}`);
      }
      return await response.text();
    } catch (error) {
      lastError = error;
      if (attempt < attempts) await wait(1200 * attempt);
    } finally {
      clearTimeout(timer);
    }
  }

  throw lastError;
}

export async function fetchJSON(url, options = {}, timeout = 25000) {
  const { headers = {}, ...rest } = options;
  const text = await fetchText(
    url,
    {
      ...rest,
      headers: { accept: "application/json", ...headers },
    },
    timeout,
  );
  return JSON.parse(text);
}
