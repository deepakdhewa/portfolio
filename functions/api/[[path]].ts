// Cloudflare Pages runs this for every address under /api. It passes the request on to the Worker in worker/.
// "MESSAGES" is the connection between them (Settings > Bindings in the Pages project).
export const onRequest: PagesFunction<{ MESSAGES?: Fetcher }> = ({ request, env }) =>
  env.MESSAGES?.fetch(request as never) ??
  Response.json({ problem: "messages don't work right now. try again later." }, { status: 503, headers: { "Cache-Control": "no-store" } });
