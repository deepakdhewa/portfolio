// Talks to the Worker in worker/. The visitor's key is in a cookie that this code can't see.
export type Line = { id: number; at: number; developer: number; text: string; seen: number };
type Answer = { lines: Line[] };

export const readChat = () => ask("GET");
export const sendMessage = (message: string) => ask("POST", { message });
export const deleteChat = () => ask("DELETE");

async function ask(method: string, data?: object): Promise<Answer> {
  const reply = await fetch("/api/messages", {
    method,
    headers: data && { "Content-Type": "application/json" },
    body: data && JSON.stringify(data),
  }).catch(() => null);
  const answer = await reply?.json().catch(() => null);
  if (!reply?.ok || !Array.isArray(answer?.lines))
    throw new Error(answer?.problem ?? "this didn't work. check your internet and try again.");
  return answer;
}
