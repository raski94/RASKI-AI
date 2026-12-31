export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/chat" && request.method === "POST") {
      try {
        const { message } = await request.json();

        if (!message || typeof message !== "string") {
          return Response.json({ error: "Message vide." }, { status: 400 });
        }

        const result = await env.AI.run(
          "@cf/meta/llama-3.1-8b-instruct-fast",,
          {
            messages: [
              {
                role: "system",
                content: "Tu es RASKI AI, un assistant intelligent. Réponds en français."
              },
              { role: "user", content: message }
            ]
          }
        );

        return Response.json({
          reply: result.response || "Aucune réponse reçue."
        });
      } catch (error) {
        return Response.json({
          error: "Le moteur IA n'est pas disponible. Vérifie sa configuration Cloudflare."
        }, { status: 500 });
      }
    }

    return env.ASSETS.fetch(request);
  }
};
