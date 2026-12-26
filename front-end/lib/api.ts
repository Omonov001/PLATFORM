const BASE_URL = "http://127.0.0.1:5000/api";

type ApiOptions = {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  body?: unknown;
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function api<T = any>(
  endpoint: string,
  options: ApiOptions = {},
): Promise<T | null> {
  try {
    const response = await fetch(`${BASE_URL}${endpoint}`, {
      method: options.method || "GET",
      headers: {
        "Content-Type": "application/json",
      },
      body:
        options.body === undefined ? undefined : JSON.stringify(options.body),
    });

    const data = await response.json();

    if (!response.ok) {
      console.error("[PLATFORM API]", data);
      return null;
    }

    return data as T;
  } catch (error) {
    console.error("[PLATFORM API ERROR]", error);
    return null;
  }
}
