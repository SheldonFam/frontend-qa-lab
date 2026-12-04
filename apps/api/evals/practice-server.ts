import { createServer, type Server } from "node:http";

export interface PracticePage {
  route: string;
  html: string;
}

export interface PracticeServer {
  url: string;
  close: () => Promise<void>;
}

function closeServer(server: Server): Promise<void> {
  return new Promise((resolve, reject) => {
    server.close((error) => {
      if (error) {
        reject(error);
      } else {
        resolve();
      }
    });
  });
}

export async function startPracticeServer(
  pages: PracticePage[],
): Promise<PracticeServer> {
  const server = createServer((request, response) => {
    const page = pages.find((item) => item.route === request.url);

    if (!page) {
      response.writeHead(404, { "Content-Type": "text/plain" });
      response.end("Not found");
      return;
    }

    response.writeHead(200, { "Content-Type": "text/html" });
    response.end(page.html);
  });

  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });

  const address = server.address();

  if (!address || typeof address === "string") {
    await closeServer(server);
    throw new Error("Unable to get the practice server address");
  }

  return {
    url: `http://127.0.0.1:${address.port}`,
    close: () => closeServer(server),
  };
}
