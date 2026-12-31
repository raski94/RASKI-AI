export default {
  async fetch(request, env) {
    const cors = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type"
    };

    if (request.method === "OPTIONS") {
      return new Response(null, { headers: cors });
    }

    if (request.method !== "POST") {
      return Response.json(
        { message: "RASKI AI est en ligne !" },
        { headers: cors }
      );
    }

    try {
      const { message } = await request.json();

      if (!message || typeof message !== "string") {
        return Response.json(
          { error: "Écris un message." },
          { status: 400, headers: cors }
        );
      }

      if (!env.AI) {
        return Response.json(
          { error: "Le moteur IA n'est pas encore connecté." },
          { status: 503, headers: cors }
        );
      }

      const result = await env.AI.run(
        "@cf/meta/llama-3.1-8b-instruct",
        {
          messages: [
            {
              role: "system",
              content: "Tu es RASKI AI, un assistant intelligent. Réponds en français, clairement et utilement."
            },
            { role: "user", content: message }
          ]
        }
      );

      return Response.json(
        { reply: result.response || "Aucune réponse reçue." },
        { headers: cors }
      );

    } catch (error) {
      return Response.json(
        { error: "Erreur du moteur IA. Réessaie plus tard." },
        { status: 500, headers: cors }
      );
    }
  }
};
