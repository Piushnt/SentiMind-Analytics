import type {
  PortConfig,
  PortHealth,
  PortId,
  ServiceEnvelope,
} from "./contracts";
import { checkPortHealth, sendJson, sendMultipart } from "./http-client";

/** Version du contrat de transport applicatif, indépendante des versions des moteurs. */
export const PORT_FACADE_CONTRACT = "1.0" as const;

export interface PortAdapter {
  readonly contractVersion: typeof PORT_FACADE_CONTRACT;
  request<TRequest, TResponse>(
    id: PortId,
    config: PortConfig,
    payload: TRequest,
    sessionToken?: string
  ): Promise<ServiceEnvelope<TResponse>>;
  upload(
    id: PortId,
    config: PortConfig,
    body: FormData,
    sessionToken?: string
  ): Promise<unknown>;
  health(
    id: PortId,
    config: PortConfig,
    sessionToken?: string
  ): Promise<PortHealth>;
}

/** Adaptateur de compatibilité pour les endpoints explicitement configurés par l’utilisateur.
 * Les déploiements de production doivent remplacer cet adaptateur par une façade serveur
 * qui détient les URLs internes et secrets; ce client n’affirme pas fournir ce proxy.
 */
export const browserHttpPortAdapter: PortAdapter = {
  contractVersion: PORT_FACADE_CONTRACT,
  request: (id, config, payload, sessionToken) =>
    sendJson(id, config, payload, sessionToken),
  upload: (id, config, body, sessionToken) =>
    sendMultipart(id, config, body, sessionToken),
  health: (_id, config, sessionToken) => checkPortHealth(config, sessionToken),
};

let activeAdapter: PortAdapter = browserHttpPortAdapter;
const portAdapters = new Map<PortId, PortAdapter>();

export function installPortAdapter(adapter: PortAdapter): () => void {
  if (adapter.contractVersion !== PORT_FACADE_CONTRACT)
    throw new Error(
      `Contrat de façade de ports non pris en charge : ${String(adapter.contractVersion)}.`
    );
  const previous = activeAdapter;
  activeAdapter = adapter;
  return () => {
    if (activeAdapter === adapter) activeAdapter = previous;
  };
}

export function installPortAdapterFor(
  id: PortId,
  adapter: PortAdapter
): () => void {
  if (adapter.contractVersion !== PORT_FACADE_CONTRACT)
    throw new Error(
      `Contrat de façade de ports non pris en charge : ${String(adapter.contractVersion)}.`
    );
  const previous = portAdapters.get(id);
  portAdapters.set(id, adapter);
  return () => {
    if (portAdapters.get(id) !== adapter) return;
    if (previous) portAdapters.set(id, previous);
    else portAdapters.delete(id);
  };
}

function adapterFor(id: PortId): PortAdapter {
  return portAdapters.get(id) ?? activeAdapter;
}

export const portFacade = {
  get contractVersion() {
    return activeAdapter.contractVersion;
  },
  request<TRequest, TResponse>(
    id: PortId,
    config: PortConfig,
    payload: TRequest,
    sessionToken?: string
  ) {
    return adapterFor(id).request<TRequest, TResponse>(
      id,
      config,
      payload,
      sessionToken
    );
  },
  upload(
    id: PortId,
    config: PortConfig,
    body: FormData,
    sessionToken?: string
  ) {
    return adapterFor(id).upload(id, config, body, sessionToken);
  },
  health(id: PortId, config: PortConfig, sessionToken?: string) {
    return adapterFor(id).health(id, config, sessionToken);
  },
};
