import { createServer } from "node:http";
import aiTopLangs from "./api/ai-top-langs.js";
import combined from "./api/combined.js";
import profile from "./api/profile.js";
import vibeStats from "./api/vibe-stats.js";

const routes = new Map([
  ["/api/ai-top-langs", aiTopLangs],
  ["/api/combined", combined],
  ["/api/profile", profile],
  ["/api/vibe-stats", vibeStats],
]);

const port = Number(process.env.PORT ?? 3000);
const host = process.env.HOST ?? "127.0.0.1";
const server = createServer((request, response) => {
  const path = request.url.split("?", 1)[0].replace(/\/$/, "");
  const handler = routes.get(path);
  if (handler) return handler(request, response);
  response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
  response.end("Not found");
});
server.listen(port, host, () => console.log("GitHub Vibe Stats listening on port " + server.address().port));
