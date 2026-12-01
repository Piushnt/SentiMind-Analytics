import type { PortConfig, PortHealth, PortId, ServiceEnvelope } from "./contracts";
import { PORT_BY_ID } from "./registry";

export type PortConfigs = Record<PortId, PortConfig>;
const STORAGE_KEY = "sentimind.port-configs.v1";

export function loadPortConfigs(): PortConfigs {
  const defaults = Object.fromEntries(Object.entries(PORT_BY_ID).map(([id, port]) => [id, port.defaultConfig])) as PortConfigs;
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return defaults;
    const parsed = JSON.parse(saved) as Partial<PortConfigs>;
    return Object.fromEntries(Object.entries(defaults).map(([id, value]) => [id, { ...value, ...(parsed[id as PortId] ?? {}) }])) as PortConfigs;
  } catch {
    return defaults;
  }
}

export function savePortConfigs(configs: PortConfigs): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(configs));
}

export function portReadiness(config: PortConfig): PortHealth {
  if (!config.enabled || !config.baseUrl.trim()) return { state: "not-configured", detail: "Aucun endpoint actif configuré." };
  return { state: "configured-unverified", detail: "Configuré, mais la disponibilité n’a pas encore été vérifiée." };
}

export function endpoint(config: PortConfig, path: string): URL {
  const base = new URL(config.baseUrl);
  if (base.protocol !== "https:" && base.hostname !== "localhost" && base.hostname !== "127.0.0.1") {
    throw new Error("Utilisez HTTPS, sauf pour localhost en développement.");
  }
  return new URL(path.replace(/^\/+/, ""), base.toString().replace(/\/$/, "") + "/");
}

export async function checkPortHealth(config: PortConfig, token?: string): Promise<PortHealth> {
  if (!config.enabled || !config.baseUrl.trim()) return { state: "not-configured", detail: "Activez le port et configurez son URL avant le test." };
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), config.timeoutMs);
  try {
    const response = await fetch(endpoint(config, config.healthPath), {
      method: "GET", signal: controller.signal,
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });
    const body = await response.text();
    let providerState = "";
    try { const parsed = JSON.parse(body) as { status?: unknown; ok?: unknown }; if (typeof parsed.status === "string") providerState = parsed.status; if (parsed.ok === false) providerState = providerState || "ok=false"; } catch { /* Le corps de santé est facultatif. */ }
    const healthyBody = !["degraded", "unhealthy", "error", "failed", "ok=false"].includes(providerState.toLowerCase());
    const available = response.ok && healthyBody;
    return {
      state: available ? "available" : "unavailable",
      checkedAt: new Date().toISOString(), httpStatus: response.status,
      detail: `${response.ok ? `Réponse HTTP ${response.status}` : `HTTP ${response.status}`}${providerState ? ` · état déclaré par le service : ${providerState}` : ""}${available ? " reçu." : " ; service non disponible."}`,
    };
  } catch (error) {
    return { state: "error", checkedAt: new Date().toISOString(), detail: error instanceof Error && error.name === "AbortError" ? `Délai dépassé après ${config.timeoutMs} ms.` : error instanceof Error ? error.message : "Échec réseau non détaillé." };
  } finally {
    window.clearTimeout(timeout);
  }
}

export async function sendJson<TRequest, TResponse>(
  id: PortId, config: PortConfig, payload: TRequest, token?: string,
): Promise<ServiceEnvelope<TResponse>> {
  if (!config.enabled || !config.baseUrl.trim()) throw new Error("Port non configuré : aucune requête n’a été envoyée.");
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), config.timeoutMs);
  try {
    const response = await fetch(endpoint(config, config.actionPath), {
      method: "POST", signal: controller.signal,
      headers: { "Content-Type": "application/json", Accept: "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: JSON.stringify(payload),
    });
    const raw = await response.text();
    if (!response.ok) throw new Error(`Le service ${PORT_BY_ID[id].name} a réellement répondu HTTP ${response.status}: ${raw.slice(0, 500)}`);
    let parsed: unknown;
    try { parsed = JSON.parse(raw); } catch { throw new Error("Réponse reçue mais non JSON ; aucun résultat métier n’a été interprété."); }
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Contrat invalide : réponse JSON attendue sous forme d’objet.");
    if ("data" in parsed) {
      const envelope = parsed as Partial<ServiceEnvelope<TResponse>>;
      if (!envelope.data || typeof envelope.data !== "object") throw new Error("Contrat invalide : le champ data de l’enveloppe doit être un objet JSON.");
      return envelope as ServiceEnvelope<TResponse>;
    }
    return { data: parsed as TResponse };
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") throw new Error(`Délai dépassé après ${config.timeoutMs} ms.`);
    throw error;
  } finally {
    window.clearTimeout(timeout);
  }
}

export async function sendMultipart(id: PortId, config: PortConfig, body: FormData, token?: string): Promise<unknown> {
  if (!config.enabled || !config.baseUrl.trim()) throw new Error("Port non configuré : aucun fichier n’a été envoyé.");
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), config.timeoutMs);
  try {
    const response = await fetch(endpoint(config, config.actionPath), {
      method: "POST", signal: controller.signal,
      headers: { Accept: "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body,
    });
    const raw = await response.text();
    if (!response.ok) throw new Error(`Le service ${PORT_BY_ID[id].name} a réellement répondu HTTP ${response.status}: ${raw.slice(0, 500)}`);
    try { return JSON.parse(raw) as unknown; }
    catch { throw new Error("Réponse reçue mais non JSON ; aucun résultat métier n’a été interprété."); }
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") throw new Error(`Délai dépassé après ${config.timeoutMs} ms.`);
    throw error;
  } finally {
    window.clearTimeout(timeout);
  }
}
