
export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/chat" && request.method === "POST") {
      try {
        const body = await request.json();
        const message = body.message;

        if (!message || typeof message !== "string") {
          return Response.json(
            { error: "Écris un message avant d'envoyer." },
            { status: 400 }
          );
        }

        if (!env.AI) {
          return Response.json(
            { error: "Le moteur IA n'est pas connecté." },
            { status: 500 }
          );
        }

        const result = await env.AI.run(
          "@cf/meta/llama-3.1-8b-instruct-fast",
          {
            messages: [
              {
                role: "system",
                content:
                  "Tu es RASKI AI, un assistant intelligent, utile et précis. Tu réponds en français sauf demande contraire. Tu es honnête et tu ne prétends jamais avoir accès à Internet ou aux fichiers si ce n'est pas le cas."
              },
              {
                role: "user",
                content: message
              }
            ]
          }
        );

        return Response.json({
          reply: result.response || "Je n'ai pas réussi à générer une réponse."
        });

      } catch (error) {
        return Response.json(
          { error: "Erreur RASKI AI : " + error.message },
          { status: 500 }
        );
      }
    }

    return env.ASSETS.fetch(request);
  }
};
