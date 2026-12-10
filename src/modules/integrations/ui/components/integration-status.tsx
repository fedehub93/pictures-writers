import "client-only";

import { CheckCircleIcon, XCircleIcon } from "lucide-react";

import { Badge } from "@/shared/ui/badge";
import { cn } from "@/shared/lib/utils";
import type { IntegrationListItem } from "@/modules/integrations/lib";

/**
 * The three actionable states of an Integration: not configured yet, configured
 * but disabled, and enabled with every required value present ("ready").
 * "Incomplete" covers an enabled row whose configuration or a required secret
 * disappeared underneath it.
 */
export const IntegrationStatusBadge = ({
  integration,
}: {
  integration: IntegrationListItem;
}) => {
  if (integration.isEnabled && integration.canEnable) {
    return <Badge variant="default">Ready</Badge>;
  }
  if (integration.isEnabled) {
    return <Badge variant="destructive">Incomplete</Badge>;
  }
  if (integration.canEnable) {
    return <Badge variant="secondary">Disabled</Badge>;
  }
  return <Badge variant="outline">Not configured</Badge>;
};

const PresenceDot = ({ present }: { present: boolean }) => (
  <span
    className={cn(
      "size-2 rounded-full",
      present ? "bg-green-500" : "bg-muted-foreground",
    )}
  />
);

const CredentialRow = ({
  label,
  present,
}: {
  label: string;
  present: boolean;
}) => (
  <div className="flex items-center gap-2">
    <PresenceDot present={present} />
    <span className="text-muted-foreground">{label}</span>
    <span>{present ? "Present" : "Missing"}</span>
  </div>
);

/** Write-only credential presence for every secret a provider declares. */
export const CredentialStatusList = ({
  integration,
}: {
  integration: IntegrationListItem;
}) => {
  if (integration.secrets.length === 0) {
    return (
      <div className="flex items-center gap-2 text-sm">
        <PresenceDot present={integration.canEnable} />
        <span className="text-muted-foreground">Configuration</span>
        <span>{integration.canEnable ? "Configured" : "Not configured"}</span>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2 text-sm">
      {integration.secrets.map((secret) => (
        <CredentialRow
          key={secret.key}
          label={secret.label}
          present={secret.present}
        />
      ))}
    </div>
  );
};

/** Last connection-test result, or `null` when the provider has no test. */
export const TestStatus = ({
  integration,
}: {
  integration: IntegrationListItem;
}) => {
  if (!integration.hasConnectionTest || !integration.lastTestedAt) return null;

  const hasPassed = integration.lastTestStatus === "SUCCESS";

  return (
    <div className="flex items-center gap-2 text-sm">
      {hasPassed ? (
        <CheckCircleIcon className="size-4 text-green-500" />
      ) : (
        <XCircleIcon className="size-4 text-destructive" />
      )}
      <span className="text-muted-foreground">Last test</span>
      <span className="capitalize">
        {integration.lastTestStatus?.toLowerCase()}
      </span>
      <span className="text-muted-foreground">
        {integration.lastTestedAt.toLocaleString()}
      </span>
    </div>
  );
};
