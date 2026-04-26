import Constants from "expo-constants";

export const getApiUrl = (): string => {
  if (__DEV__) {
    const hostUri =
      Constants.expoConfig?.hostUri || (Constants as any).manifest?.hostUri;
    // En mode tunnel (--tunnel), hostUri pointe vers Metro, pas vers le backend.
    // Le backend reste sur l'IP locale.
    const isTunnel = hostUri?.includes("exp.direct");
    if (hostUri && !isTunnel) {
      const host = hostUri.split(":")[0];
      return `http://${host}:3001`;
    }
  }
  return "http://localhost:3001";
};

// Appellé dynamiquement à chaque requête pour éviter le problème
// où hostUri n'est pas encore disponible au moment du premier import.
const getUrl = () => getApiUrl();

export interface User {
  id: string;
  email: string;
  display_name?: string;
  avatar_url?: string;
  favorite_team?: string;
}

export interface AuthResponse {
  user: User | null;
  token: string | null;
  error: string | null;
}

class DatabaseClient {
  private token: string | null = null;
  private user: User | null = null;

  async signUp(email: string, password: string): Promise<AuthResponse> {
    try {
      const apiUrl = getUrl();
      console.log(`[signUp] ${apiUrl}/auth/signup`);
      console.log(`${email} ${password}`);
      const res = await fetch(`${apiUrl}/auth/signup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const text = await res.text();
      let data: AuthResponse & { token?: string; user?: User };
      try {
        data = text ? JSON.parse(text) : {};
      } catch {
        return {
          user: null,
          token: null,
          error: "Réponse invalide. Vérifiez que le backend est démarré.",
        };
      }
      if (data.error) return { user: null, token: null, error: data.error };
      this.token = data.token ?? null;
      this.user = data.user ?? null;
      return {
        user: data.user ?? null,
        token: data.token ?? null,
        error: null,
      };
    } catch (err) {
      return {
        user: null,
        token: null,
        error: (err as Error).message,
      };
    }
  }

  async signIn(email: string, password: string): Promise<AuthResponse> {
    try {
      const res = await fetch(`${getUrl()}/auth/signin`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const text = await res.text();
      let data: AuthResponse & { token?: string; user?: User };
      try {
        data = text ? JSON.parse(text) : {};
      } catch {
        return {
          user: null,
          token: null,
          error: "Réponse invalide. Vérifiez que le backend est démarré.",
        };
      }
      if (data.error) return { user: null, token: null, error: data.error };
      this.token = data.token ?? null;
      this.user = data.user ?? null;
      return {
        user: data.user ?? null,
        token: data.token ?? null,
        error: null,
      };
    } catch (err) {
      return {
        user: null,
        token: null,
        error: (err as Error).message,
      };
    }
  }

  async signOut(): Promise<void> {
    this.token = null;
    this.user = null;
  }

  getUser(): User | null {
    return this.user;
  }

  getToken(): string | null {
    return this.token;
  }

  setSession(user: User, token: string): void {
    this.user = user;
    this.token = token;
  }

  // Generic query method for database operations
  async query<T>(
    endpoint: string,
    options: RequestInit = {},
  ): Promise<{ data: T | null; error: string | null }> {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      ...(options.headers as Record<string, string>),
    };
    if (this.token) {
      headers["Authorization"] = `Bearer ${this.token}`;
    }

    try {
      const res = await fetch(`${getUrl()}${endpoint}`, { ...options, headers });
      const text = await res.text();
      let data: T | { error?: string };
      try {
        data = text ? JSON.parse(text) : {};
      } catch {
        return {
          data: null,
          error: res.ok
            ? "Réponse invalide du serveur"
            : `Erreur serveur (${res.status}). Vérifiez que le backend est démarré et accessible à ${getUrl()}`,

        };
      }
      if (!res.ok)
        return {
          data: null,
          error: (data as { error?: string }).error || "Request failed",
        };
      return { data: data as T, error: null };
    } catch (err) {
      return { data: null, error: (err as Error).message };
    }
  }

  // Convenience methods for backend REST API
  from(table: string) {
    return new QueryBuilder(this, table);
  }

  async rpc<T>(
    functionName: string,
    params: Record<string, unknown>,
  ): Promise<{ data: T | null; error: string | null }> {
    return this.query<T>(`/rpc/${functionName}`, {
      method: "POST",
      body: JSON.stringify(params),
    });
  }
}

class QueryBuilder {
  private client: DatabaseClient;
  private table: string;
  private selectColumns = "*";
  private filters: Array<{ column: string; operator: string; value: unknown }> =
    [];
  private limitCount?: number;
  private orderColumn?: string;
  private orderAsc = true;
  private isSingle = false;

  constructor(client: DatabaseClient, table: string) {
    this.client = client;
    this.table = table;
  }

  select(columns = "*") {
    this.selectColumns = columns;
    return this;
  }

  eq(column: string, value: unknown) {
    this.filters.push({ column, operator: "eq", value });
    return this;
  }

  limit(count: number) {
    this.limitCount = count;
    return this;
  }

  order(column: string, { ascending = true } = {}) {
    this.orderColumn = column;
    this.orderAsc = ascending;
    return this;
  }

  single() {
    this.isSingle = true;
    return this;
  }

  async insert(data: Record<string, unknown> | Record<string, unknown>[]) {
    return this.client.query(`/data/${this.table}`, {
      method: "POST",
      body: JSON.stringify({ data }),
    });
  }

  async update(data: Record<string, unknown>) {
    return this.client.query(`/data/${this.table}`, {
      method: "PATCH",
      body: JSON.stringify({ data, filters: this.filters }),
    });
  }

  async upsert(data: Record<string, unknown>) {
    return this.client.query(`/data/${this.table}`, {
      method: "PUT",
      body: JSON.stringify({ data }),
    });
  }

  async delete() {
    return this.client.query(`/data/${this.table}`, {
      method: "DELETE",
      body: JSON.stringify({ filters: this.filters }),
    });
  }

  async then<T>(
    resolve: (value: { data: T | null; error: string | null }) => void,
  ) {
    const params = new URLSearchParams();
    params.set("select", this.selectColumns);
    this.filters.forEach((f) =>
      params.append(`${f.column}`, `${f.operator}.${f.value}`),
    );
    if (this.limitCount) params.set("limit", String(this.limitCount));
    if (this.orderColumn)
      params.set(
        "order",
        `${this.orderColumn}.${this.orderAsc ? "asc" : "desc"}`,
      );
    if (this.isSingle) params.set("single", "true");

    const result = await this.client.query<T>(
      `/data/${this.table}?${params.toString()}`,
    );
    resolve(result);
  }
}

export const db = new DatabaseClient();
