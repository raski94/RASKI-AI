
const CHAT_MODEL = "@cf/meta/llama-3.1-8b-instruct-fast";
const IMAGE_MODEL = "@cf/black-forest-labs/flux-1-schnell";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    const headers = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type"
    };

    const json = (data, status = 200) =>
      new Response(JSON.stringify(data), {
        status,
        headers: {
          ...headers,
          "Content-Type": "application/json; charset=utf-8"
        }
      });

    if (request.method === "OPTIONS") {
      return new Response(null, { headers });
    }

    try {
      // CHAT
      if (url.pathname === "/api/chat" && request.method === "POST") {
        const body = await request.json();
        const message = String(body.message || "").trim();

        if (!message) return json({ error: "Message vide." }, 400);

        const history = Array.isArray(body.messages)
          ? body.messages.slice(-12).map(item => ({
              role: item.role === "assistant" ? "assistant" : "user",
              content: String(item.content || "").slice(0, 4000)
            }))
          : [];

        const result = await env.AI.run(CHAT_MODEL, {
          messages: [
            {
              role: "system",
              content: "Tu es RASKI AI, un assistant francophone utile, clair et précis."
            },
            ...history,
            { role: "user", content: message }
          ]
        });

        return json({
          response: result.response || "Je n'ai pas pu répondre."
        });
      }

      // GENERATION D'IMAGE AMELIOREE
      if (url.pathname === "/api/image" && request.method === "POST") {
        const body = await request.json();
        const prompt = String(body.prompt || "").trim();

        if (!prompt) {
          return json({ error: "Décris l'image souhaitée." }, 400);
        }

        // Reconnaissance de certains détails de personnages
        let characterDetails = "";

        if (/mina ashido/i.test(prompt)) {
          characterDetails =
            "Mina Ashido from My Hero Academia, recognizable pink skin, " +
            "short fluffy light pink hair, two small horns, yellow eyes " +
            "with black sclera, preserve her recognizable anime appearance.";
        }

        // L'IA enrichit la demande avant la génération
        let improvedPrompt = prompt;

        try {
          const enhancement = await env.AI.run(CHAT_MODEL, {
            messages: [
              {
                role: "system",
                content:
                  "You are an expert image prompt writer. " +
                  "Rewrite the user's request as one detailed English image prompt. " +
                  "If a known fictional character is named, preserve that exact " +
                  "character's identity, canonical appearance, colors, hairstyle, " +
                  "clothing and distinctive features. Do not replace the character " +
                  "with a generic person. Do not invent unrelated details. " +
                  "Respect the requested scene, pose and art style. " +
                  "Return only the final image prompt."
              },
              {
                role: "user",
                content: prompt
              }
            ]
          });

          if (enhancement.response) {
            improvedPrompt = enhancement.response.trim();
          }
        } catch (error) {
          // En cas d'échec, on utilise la demande originale.
        }

        const finalPrompt = [
          improvedPrompt,
          characterDetails,
          "High quality, carefully composed image, detailed features, " +
          "consistent anatomy, faithful colors and requested visual style."
        ].filter(Boolean).join(" ");

        // Génération de l'image
        const result = await env.AI.run(IMAGE_MODEL, {
          prompt: finalPrompt
        });

        if (!result.image) {
          return json({
            error: "Le moteur n'a pas renvoyé d'image."
          }, 502);
        }

        return json({
          image: result.image.startsWith("data:")
            ? result.image
            : "data:image/jpeg;base64," + result.image
        });
      }

      // METEO
      if (url.pathname === "/api/weather" && request.method === "GET") {
        const city = url.searchParams.get("city") || "Joinville";

        const geoResponse = await fetch(
          "https://geocoding-api.open-meteo.com/v1/search?name=" +
          encodeURIComponent(city) +
          "&count=1&language=fr&format=json"
        );

        const geo = await geoResponse.json();
        const place = geo.results?.[0];

        if (!place) return json({ error: "Ville introuvable." }, 404);

        const weatherResponse = await fetch(
          "https://api.open-meteo.com/v1/forecast?latitude=" +
          place.latitude +
          "&longitude=" +
          place.longitude +
          "&current=temperature_2m,weather_code&timezone=auto"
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
          description: descriptions[code] || "Météo actuelle"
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
