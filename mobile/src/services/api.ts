import { API_BASE_URL } from "../config";
import { getToken, clearToken } from "./storage";

type RequestOptions = {
  method?: string;
  body?: unknown;
  auth?: boolean;
};

export class RequestError extends Error {
  code: string;
  status: number;

  constructor(message: string, code = "REQUEST_FAILED", status = 0) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

class ApiClient {
  private onUnauthorized?: () => void;

  setUnauthorizedHandler(handler: () => void) {
    this.onUnauthorized = handler;
  }

  private async parseResponse<T>(response: Response, auth: boolean): Promise<T> {
    if (response.status === 401 && auth) {
      await clearToken();
      this.onUnauthorized?.();
    }

    const contentType = response.headers.get("content-type") || "";
    let data: unknown = null;

    if (contentType.includes("application/json")) {
      try {
        data = await response.json();
      } catch {
        throw new RequestError("Invalid server response.", "INVALID_RESPONSE", response.status);
      }
    } else if (!response.ok) {
      throw new RequestError(`Request failed (${response.status}).`, "REQUEST_FAILED", response.status);
    }

    if (!response.ok) {
      const err = data as { error?: { code?: string; message?: string } };
      const message = err?.error?.message || "Request failed";
      const code = err?.error?.code || "REQUEST_FAILED";
      throw new RequestError(message, code, response.status);
    }

    return data as T;
  }

  async request<T>(path: string, options: RequestOptions = {}): Promise<T> {
    const { method = "GET", body, auth = true } = options;
    const headers: Record<string, string> = { "Content-Type": "application/json" };

    if (auth) {
      const token = await getToken();
      if (token) headers.Authorization = `Bearer ${token}`;
    }

    try {
      const response = await fetch(`${API_BASE_URL}${path}`, {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined,
      });
      return await this.parseResponse<T>(response, auth);
    } catch (err) {
      if (err instanceof RequestError) throw err;
      throw new RequestError(
        "Cannot reach server. Check Wi-Fi and that Flask is running on your computer.",
        "NETWORK_ERROR",
      );
    }
  }

  get<T>(path: string, auth = true) {
    return this.request<T>(path, { auth });
  }

  post<T>(path: string, body?: unknown, auth = true) {
    return this.request<T>(path, { method: "POST", body, auth });
  }

  put<T>(path: string, body?: unknown) {
    return this.request<T>(path, { method: "PUT", body });
  }

  async downloadPdf(path: string): Promise<ArrayBuffer> {
    const token = await getToken();
    try {
      const response = await fetch(`${API_BASE_URL}${path}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (response.status === 401) {
        await clearToken();
        this.onUnauthorized?.();
        throw new RequestError("Session expired. Please log in again.", "UNAUTHORIZED", 401);
      }
      if (!response.ok) throw new RequestError("Failed to download PDF.", "PDF_FAILED", response.status);
      return response.arrayBuffer();
    } catch (err) {
      if (err instanceof RequestError) throw err;
      throw new RequestError("Cannot download PDF. Check your connection.", "NETWORK_ERROR");
    }
  }
}

export const api = new ApiClient();
