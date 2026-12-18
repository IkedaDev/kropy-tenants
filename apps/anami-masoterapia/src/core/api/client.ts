// src/core/api/client.ts
// Cliente HTTP público del navegador para anami-backend (solo lectura de disponibilidad).

export const API_CONFIG = {
  BASE_URL: (
    import.meta.env.PUBLIC_API_URL || "http://localhost:3000/v1"
  ).replace(/\/$/, ""),
  HEADERS: {
    Accept: "application/json",
  },
};

export interface ApiGetOptions {
  params?: Record<string, string | undefined>;
  signal?: AbortSignal;
}

export const apiClient = {
  get: async <T>(
    endpoint: string,
    paramsOrOptions?: Record<string, string> | ApiGetOptions
  ): Promise<T> => {
    const url = new URL(`${API_CONFIG.BASE_URL}${endpoint}`);

    const isOptionsObject =
      paramsOrOptions !== undefined &&
      ("params" in paramsOrOptions || "signal" in paramsOrOptions);

    const params = isOptionsObject
      ? (paramsOrOptions as ApiGetOptions).params
      : (paramsOrOptions as Record<string, string> | undefined);
    const signal = isOptionsObject
      ? (paramsOrOptions as ApiGetOptions).signal
      : undefined;

    if (params) {
      Object.entries(params).forEach(([key, value]) => {
        if (value) url.searchParams.append(key, value);
      });
    }

    const response = await fetch(url.toString(), {
      method: "GET",
      headers: API_CONFIG.HEADERS,
      signal,
    });

    if (!response.ok) {
      const errorBody = await response.text();
      throw new Error(`API Error (${response.status}): ${errorBody}`);
    }

    return (await response.json()) as T;
  },
};
