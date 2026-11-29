import type { ReactNode } from "react";
import { Cloud, Database } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { PortHealth, PortId } from "../../integrations/contracts";
import { PORT_BY_ID } from "../../integrations/registry";
import { portReadiness, type PortConfigs } from "../../integrations/http-client";

export function StatePill({ state, label }: { state: PortHealth["state"]; label?: string }) {
  const names: Record<PortHealth["state"], string> = {
    "not-configured": "Non connecté", "configured-unverified": "Non vérifié", available: "Disponible",
    unavailable: "Indisponible", error: "Erreur de connexion",
  };
  return <span className={`state-pill state-${state}`}><span className="state-dot" />{label ?? names[state]}</span>;
}

export function EmptyState({ icon: Icon = Database, title, detail, action }: { icon?: LucideIcon; title: string; detail: string; action?: ReactNode }) {
  return <div className="empty-state"><div className="empty-icon"><Icon size={19} strokeWidth={1.7}/></div><h3>{title}</h3><p>{detail}</p>{action}</div>;
}

export function SectionHeader({ eyebrow, title, description, action }: { eyebrow: string; title: string; description: string; action?: ReactNode }) {
  return <div className="section-heading"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{description}</p></div>{action && <div className="heading-actions">{action}</div>}</div>;
}

export function ServiceNotice({ id, configs, health }: { id: PortId; configs: PortConfigs; health: Record<string, PortHealth> }) {
  const descriptor = PORT_BY_ID[id], config = configs[id], status = health[id] ?? portReadiness(config);
  return <div className="service-notice"><div className="notice-icon"><Cloud size={17}/></div><div className="notice-copy"><strong>{descriptor.name}</strong><span>{status.detail ?? "Ce module attend une réponse d’un service connecté."}</span></div><StatePill state={status.state}/><a className="text-link" href="/connections">Configurer <span aria-hidden="true">→</span></a></div>;
}
