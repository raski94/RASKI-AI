
export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    const cors = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type"
    };

    const json = (data, status = 200) =>
      new Response(JSON.stringify(data), {
        status,
        headers: {
          ...cors,
          "Content-Type": "application/json; charset=utf-8"
        }
      });

    if (request.method === "OPTIONS") {
      return new Response(null, { headers: cors });
    }

    try {
      if (url.pathname === "/api/chat" && request.method === "POST") {
        const body = await request.json();
        const message = String(body.message || "").trim();

        if (!message) return json({ error: "Message vide." }, 400);

        let prompt = message;
        const file = body.file;

        if (file?.content) {
          prompt += "\n\nDocument fourni :\n" +
            String(file.content).slice(0, 100000);
        }

        const history = Array.isArray(body.messages)
          ? body.messages.slice(-12).map(item => ({
              role: item.role === "assistant" ? "assistant" : "user",
              content: String(item.content || "").slice(0, 4000)
            }))
          : [];

        const result = await env.AI.run(
          "@cf/meta/llama-3.1-8b-instruct-fast",
          {
            messages: [
              {
                role: "system",
                content:
                  "Tu es RASKI AI, un assistant intelligent francophone, " +
                  "utile, clair, poli et précis. Tu réponds toujours en français. " +
                  "Explique simplement les exercices et les documents. " +
                  "Ne prétends jamais avoir effectué une action que tu n'as pas faite."
              },
              ...history.filter(item => item.content !== message),
              { role: "user", content: prompt }
            ]
          }
        );

        return json({
          response: result.response || "Je n'ai pas pu générer de réponse."
        });
      }

      if (url.pathname === "/api/image" && request.method === "POST") {
        const body = await request.json();
        const prompt = String(body.prompt || "").trim();

        if (!prompt) return json({ error: "Décris ton image." }, 400);

        const result = await env.AI.run(
          "@cf/black-forest-labs/flux-1-schnell",
          {
            prompt,
            steps: 4
          }
        );

        let image = result.image;

        if (!image && result instanceof Uint8Array) {
          image = btoa(
            Array.from(result, byte => String.fromCharCode(byte)).join("")
          );
        }

        if (!image) {
          return json({
            error: "Le moteur d'image n'a pas renvoyé d'image exploitable."
          }, 502);
        }

        return json({
          image: image.startsWith("data:")
            ? image
            : "data:image/png;base64," + image
        });
      }

      if (url.pathname === "/api/weather" && request.method === "GET") {
        const city = url.searchParams.get("city") || "Joinville";

        const geoResponse = await fetch(
          "https://geocoding-api.open-meteo.com/v1/search?name=" +
          encodeURIComponent(city) + "&count=1&language=fr&format=json"
        );

        const geo = await geoResponse.json();
        const place = geo.results?.[0];

        if (!place) {
          return json({ error: "Ville introuvable." }, 404);
        }

        const weatherResponse = await fetch(
          "https://api.open-meteo.com/v1/forecast?latitude=" +
          place.latitude +
          "&longitude=" + place.longitude +
          "&current=temperature_2m,weather_code"
        );

        const weather = await weatherResponse.json();
        const code = weather.current?.weather_code;

        const descriptions = {
          0: "Ciel dégagé",
          1: "Principalement dégagé",
          2: "Partiellement nuageux",
          3: "Couvert",
          45: "Brouillard",
          48: "Brouillard givrant",
          51: "Bruine légère",
          61: "Pluie légère",
          63: "Pluie modérée",
          65: "Forte pluie",
          71: "Neige légère",
          73: "Neige modérée",
          75: "Forte neige",
          80: "Averses légères",
          81: "Averses modérées",
          82: "Fortes averses",
          95: "Orage"
        };

        return json({
          city: place.name,
          temperature: weather.current?.temperature_2m,
          description: descriptions[code] || "Conditions météo actuelles"
        });
      }

      return env.ASSETS.fetch(request);
    } catch (error) {
      return json({
        error: "Erreur RASKI AI : " + error.message
      }, 500);
    }
  }
};
