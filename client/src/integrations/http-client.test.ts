import { afterEach, describe, expect, it, vi } from "vitest";
import { EMPTY_PORT_CONFIG } from "./contracts";
import { endpoint, sendJson } from "./http-client";

afterEach(() => vi.unstubAllGlobals());

describe("HTTP integration boundaries", () => {
  it("requires HTTPS for remote services while allowing local development", () => {
    expect(() =>
      endpoint(
        {
          ...EMPTY_PORT_CONFIG,
          baseUrl: "http://api.example.test",
          enabled: true,
        },
        "/health"
      )
    ).toThrow("Utilisez HTTPS");
    expect(
      endpoint(
        {
          ...EMPTY_PORT_CONFIG,
          baseUrl: "http://localhost:4173/v1",
          enabled: true,
        },
        "/health"
      ).toString()
    ).toBe("http://localhost:4173/v1/health");
  });

  it.each([
    ["direct response", { published: true, surveyId: "real-id" }],
    [
      "data envelope",
      {
        data: { published: true, surveyId: "real-id" },
        requestId: "real-request",
      },
    ],
  ])("accepts a %s without manufacturing a response", async (_label, body) => {
    vi.stubGlobal("window", { setTimeout, clearTimeout });
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(JSON.stringify(body), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          })
      )
    );
    const config = {
      ...EMPTY_PORT_CONFIG,
      baseUrl: "https://api.example.test/v1",
      actionPath: "/surveys",
      enabled: true,
    };
    const result = await sendJson("survey", config, {
      survey: { title: "Utilisateur" },
    });
    expect(result.data).toEqual("data" in body ? body.data : body);
  });

  it("keeps non-JSON service replies explicit", async () => {
    vi.stubGlobal("window", { setTimeout, clearTimeout });
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("not-json", { status: 200 }))
    );
    const config = {
      ...EMPTY_PORT_CONFIG,
      baseUrl: "https://api.example.test",
      enabled: true,
    };
    await expect(sendJson("survey", config, {})).rejects.toThrow("non JSON");
  });
});
