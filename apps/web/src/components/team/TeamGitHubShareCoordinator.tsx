import { useEffect } from "react";
import type { EnvironmentId } from "@t3tools/contracts";
import { isElectron } from "~/env";
import { useEnvironments, usePrimaryEnvironmentId } from "~/state/environments";
import { teamEnvironment, useTeamStatesByEnvironment } from "~/state/team";
import { useAtomCommand } from "~/state/use-atom-command";

const SHARE_DISABLED_EVENT = "t3:team-github-share-disabled";
export function cancelPendingTeamGitHubShare(teamId: string) {
  window.dispatchEvent(new CustomEvent(SHARE_DISABLED_EVENT, { detail: teamId }));
}

function ConnectedShare({
  localEnvironmentId,
  environmentId,
  teamId,
}: {
  readonly localEnvironmentId: EnvironmentId;
  readonly environmentId: EnvironmentId;
  readonly teamId: string;
}) {
  const read = useAtomCommand(teamEnvironment.readLocalGitHubShare, { reportFailure: false });
  const share = useAtomCommand(teamEnvironment.connectMyGitHub, { reportFailure: false });
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- Share local credentials with the live remote connection while this component is mounted.
  useEffect(() => {
    let connected = true;
    const onDisable = (event: Event) => {
      if (event instanceof CustomEvent && event.detail === teamId) connected = false;
    };
    window.addEventListener(SHARE_DISABLED_EVENT, onDisable);
    void read({ environmentId: localEnvironmentId, input: { teamId } }).then((result) => {
      if (connected && result._tag === "Success" && result.value !== null) {
        return share({ environmentId, input: result.value });
      }
    });
    return () => {
      window.removeEventListener(SHARE_DISABLED_EVENT, onDisable);
      connected = false;
    };
  }, [environmentId, localEnvironmentId, teamId, read, share]);
  return null;
}

export function TeamGitHubShareCoordinator() {
  const { environments } = useEnvironments();
  const localEnvironmentId = usePrimaryEnvironmentId();
  const states = useTeamStatesByEnvironment();
  if (!isElectron || localEnvironmentId === null) return null;
  return environments.map((environment) => {
    const state = states.get(environment.environmentId);
    if (
      environment.environmentId === localEnvironmentId ||
      environment.connection.phase !== "connected" ||
      !state?.singleAccountMode ||
      !state.team ||
      state.currentMember?.status !== "active"
    )
      return null;
    return (
      <ConnectedShare
        key={environment.environmentId}
        localEnvironmentId={localEnvironmentId}
        environmentId={environment.environmentId}
        teamId={state.team.id}
      />
    );
  });
}
