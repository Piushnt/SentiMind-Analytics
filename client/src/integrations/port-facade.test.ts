import { describe, expect, it } from "vitest";
import { EMPTY_PORT_CONFIG, type PortConfig, type PortId } from "./contracts";
import {
  installPortAdapter,
  installPortAdapterFor,
  PORT_FACADE_CONTRACT,
  portFacade,
  type PortAdapter,
} from "./port-facade";

describe("versioned port facade", () => {
  it("dispatches a request through a replaceable v1 adapter and restores the prior adapter", async () => {
    const calls: unknown[] = [];
    const adapter: PortAdapter = {
      contractVersion: PORT_FACADE_CONTRACT,
      async request<TRequest, TResponse>(
        id: PortId,
        config: PortConfig,
        payload: TRequest,
        sessionToken?: string
      ) {
        calls.push({ id, config, payload, sessionToken });
        return { data: { accepted: true } as TResponse };
      },
      async upload(id, config, body, sessionToken) {
        calls.push({ id, config, body, sessionToken });
        return { uploaded: true };
      },
      async health(id) {
        calls.push({ health: id });
        return { state: "configured-unverified" };
      },
    };
    const restore = installPortAdapter(adapter);
    try {
      const response = await portFacade.request(
        "survey",
        EMPTY_PORT_CONFIG,
        { schemaVersion: "1.0" },
        "ephemeral"
      );
      expect(response.data).toEqual({ accepted: true });
      expect(calls).toEqual([
        {
          id: "survey",
          config: EMPTY_PORT_CONFIG,
          payload: { schemaVersion: "1.0" },
          sessionToken: "ephemeral",
        },
      ]);
    } finally {
      restore();
    }
    expect(portFacade.contractVersion).toBe("1.0");
  });

  it("replaces only the selected port adapter", async () => {
    const routes: string[] = [];
    const adapter: PortAdapter = {
      contractVersion: PORT_FACADE_CONTRACT,
      async request<TRequest, TResponse>(id: PortId) {
        routes.push(id);
        return { data: {} as TResponse };
      },
      async upload(id) {
        routes.push(`${id}:upload`);
        return null;
      },
      async health(id) {
        routes.push(`${id}:health`);
        return { state: "configured-unverified" };
      },
    };
    const restore = installPortAdapterFor("survey", adapter);
    try {
      await portFacade.request("survey", EMPTY_PORT_CONFIG, {});
      expect(routes).toEqual(["survey"]);
    } finally {
      restore();
    }
  });
});
