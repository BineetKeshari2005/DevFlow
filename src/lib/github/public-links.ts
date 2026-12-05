export type PublicGitHubItemKind = "pull" | "issue";

export type PublicGitHubItemLink = {
  owner: string;
  repo: string;
  number: number;
  kind: PublicGitHubItemKind;
};

const itemPath = /^\/([A-Za-z0-9](?:[A-Za-z0-9-]{0,38})?)\/([A-Za-z0-9_.-]{1,100})\/(pull|issues)\/([1-9][0-9]{0,6})\/?$/;

export function parsePublicGitHubItemLink(value: string, expectedKind: PublicGitHubItemKind): PublicGitHubItemLink | null {
  if (value.length > 500) return null;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }

  if (url.protocol !== "https:" || url.hostname !== "github.com" || url.port || url.username || url.password) return null;
  const match = url.pathname.match(itemPath);
  if (!match) return null;
  const kind = match[3] === "pull" ? "pull" : "issue";
  if (kind !== expectedKind) return null;

  return { owner: match[1], repo: match[2], kind, number: Number(match[4]) };
}
