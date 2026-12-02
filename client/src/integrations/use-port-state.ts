import { useEffect, useRef, useState } from "react";
import type { PortConfig, PortHealth, PortId } from "./contracts";
import {
  loadPortConfigs,
  savePortConfigs,
  type PortConfigs,
} from "./http-client";
import { portFacade } from "./port-facade";

export function usePortState() {
  const [configs, setConfigs] = useState<PortConfigs>(() => loadPortConfigs());
  const configRef = useRef(configs);
  configRef.current = configs;
  const [health, setHealth] = useState<Record<string, PortHealth>>({});
  const [token, setToken] = useState("");
  const tokenRef = useRef(token);
  tokenRef.current = token;
  useEffect(() => savePortConfigs(configs), [configs]);
  useEffect(() => setHealth({}), [token]);
  const update = (id: PortId, patch: Partial<PortConfig>) => {
    setConfigs(current => ({ ...current, [id]: { ...current[id], ...patch } }));
    setHealth(current => {
      const next = { ...current };
      delete next[id];
      return next;
    });
  };
  const check = async (id: PortId) => {
    const checkedConfig = JSON.stringify(configs[id]);
    const checkedToken = token;
    setHealth(current => ({
      ...current,
      [id]: {
        state: "configured-unverified",
        detail: "Vérification réelle en cours…",
      },
    }));
    const checkResult = await portFacade
      .health(id, configs[id], token)
      .catch(error => ({
        state: "error" as const,
        detail: error instanceof Error ? error.message : "Erreur",
      }));
    if (
      JSON.stringify(configRef.current[id]) !== checkedConfig ||
      tokenRef.current !== checkedToken
    )
      return;
    setHealth(current => ({ ...current, [id]: checkResult }));
  };
  return { configs, health, update, check, token, setToken };
}

export type PortState = ReturnType<typeof usePortState>;
