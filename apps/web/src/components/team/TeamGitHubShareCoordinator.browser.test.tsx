import { describe, expect, it, vi } from "vite-plus/test";
import { EnvironmentId } from "@t3tools/contracts";
import { render } from "../../../test/render";
import { TeamGitHubShareCoordinator } from "./TeamGitHubShareCoordinator";

const mocks = vi.hoisted(() => ({
  connected: true,
  read: vi.fn(async () => ({ _tag: "Success", value: { token: "local-only-pat" } })),
  share: vi.fn(async () => ({ _tag: "Success" })),
}));
vi.mock(import("~/env"), () => ({ isElectron: true }));
vi.mock(import("~/state/environments"), () => ({
  usePrimaryEnvironmentId: () => EnvironmentId.make("local"),
  useEnvironments: (() => ({
    environments: [
      {
        environmentId: EnvironmentId.make("shared"),
        connection: { phase: mocks.connected ? "connected" : "reconnecting" },
      },
    ],
  })) as never,
}));
vi.mock(import("~/state/team"), () => ({
  teamEnvironment: {
    readLocalGitHubShare: { run: mocks.read },
    connectMyGitHub: { run: mocks.share },
  } as never,
  useTeamStatesByEnvironment: (() =>
    new Map([
      [
        EnvironmentId.make("shared"),
        { singleAccountMode: true, team: { id: "team" }, currentMember: { status: "active" } },
      ],
    ])) as never,
}));
vi.mock(import("~/state/use-atom-command"), () => ({
  useAtomCommand: ((command: { run: unknown }) => command.run) as never,
}));

describe("desktop GitHub auto-share", () => {
  it("reads only the local backend and re-shares on each remote reconnect", async () => {
    mocks.connected = true;
    mocks.read.mockClear();
    mocks.share.mockClear();
    await using screen = await render(<TeamGitHubShareCoordinator />);
    await expect.poll(() => mocks.share.mock.calls.length).toBe(1);
    expect(mocks.read).toHaveBeenCalledWith({ environmentId: "local", input: { teamId: "team" } });
    expect(mocks.share).toHaveBeenCalledWith({
      environmentId: "shared",
      input: { token: "local-only-pat" },
    });
    mocks.connected = false;
    await screen.rerender(<TeamGitHubShareCoordinator />);
    mocks.connected = true;
    await screen.rerender(<TeamGitHubShareCoordinator />);
    await expect.poll(() => mocks.share.mock.calls.length).toBe(2);
  });
});
