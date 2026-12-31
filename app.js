
const $ = (id) => document.getElementById(id);

const messages = $("messages");
const welcome = $("welcome");
const chatForm = $("chatForm");
const messageInput = $("messageInput");
const fileInput = $("fileInput");
const featurePanel = $("featurePanel");
const featureContent = $("featureContent");
const attachmentPreview = $("attachmentPreview");

let attachedFile = null;
let attachedData = null;
let conversations = JSON.parse(localStorage.getItem("raski_history") || "[]");
let currentConversation = [];
let currentFeature = "chat";

function saveHistory() {
  localStorage.setItem("raski_history", JSON.stringify(conversations));
}

function showMessage(role, content) {
  welcome.hidden = true;
  const div = document.createElement("div");
  div.className = "message " + role;
  div.textContent = content;
  messages.appendChild(div);
  messages.scrollTop = messages.scrollHeight;
  return div;
}

function renderHistory() {
  const list = $("historyList");
  list.replaceChildren();

  conversations.slice(-20).reverse().forEach((conversation, index) => {
    const button = document.createElement("button");
    button.className = "history-item";
    button.textContent = conversation.title || "Discussion";
    button.addEventListener("click", () => {
      currentConversation = [...conversation.messages];
      messages.replaceChildren();
      welcome.hidden = true;
      currentConversation.forEach(item => showMessage(item.role, item.content));
    });
    list.appendChild(button);
  });
}

function saveConversation() {
  if (!currentConversation.length) return;

  const first = currentConversation.find(m => m.role === "user");
  conversations.push({
    title: first ? first.content.slice(0, 35) : "Discussion",
    messages: [...currentConversation]
  });

  conversations = conversations.slice(-30);
  saveHistory();
  renderHistory();
}

async function sendMessage(text) {
  if (!text.trim()) return;

  featurePanel.hidden = true;
  showMessage("user", text);
  currentConversation.push({ role: "user", content: text });

  const answer = showMessage("assistant", "RASKI AI réfléchit...");
  $("sendButton").disabled = true;

  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: text,
        messages: currentConversation.slice(-12),
        file: attachedData
      })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Erreur du serveur.");
    }

    answer.textContent = data.response || data.text || "Je n'ai pas reçu de réponse.";
    currentConversation.push({
      role: "assistant",
      content: answer.textContent
    });

    saveConversation();
  } catch (error) {
    answer.textContent = "Impossible de contacter RASKI AI : " + error.message;
  } finally {
    $("sendButton").disabled = false;
    attachedFile = null;
    attachedData = null;
    attachmentPreview.hidden = true;
    attachmentPreview.textContent = "";
  }
}

chatForm.addEventListener("submit", event => {
  event.preventDefault();
  const text = messageInput.value.trim();
  if (!text) return;
  messageInput.value = "";
  sendMessage(text);
});

messageInput.addEventListener("keydown", event => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    chatForm.requestSubmit();
  }
});

fileInput.addEventListener("change", async () => {
  const file = fileInput.files[0];
  if (!file) return;

  if (file.size > 5 * 1024 * 1024) {
    alert("Fichier trop volumineux. Maximum : 5 Mo.");
    fileInput.value = "";
    return;
  }

  attachedFile = file;
  attachmentPreview.hidden = false;
  attachmentPreview.textContent = "📎 " + file.name + " — préparation...";

  try {
    const isImage = file.type.startsWith("image/");
    const isText = [
      "text/plain", "text/csv", "application/json"
    ].includes(file.type) ||
      /\.(txt|md|csv|json)$/i.test(file.name);

    if (isImage) {
      attachedData = {
        name: file.name,
        type: file.type,
        data: await fileToBase64(file)
      };
      attachmentPreview.textContent = "🖼 Image prête : " + file.name;
      messageInput.value = "Analyse cette image et explique-moi ce qu'elle contient.";
    } else if (isText) {
      const content = await file.text();
      attachedData = {
        name: file.name,
        type: "text",
        content: content.slice(0, 100000)
      };
      attachmentPreview.textContent = "📄 Document prêt : " + file.name;
      messageInput.value = "Analyse ce document et explique-moi son contenu.";
    } else {
      attachedData = null;
      attachmentPreview.textContent =
        "⚠️ Ce format devra être pris en charge par le serveur pour être analysé.";
      messageInput.value =
        "Je souhaite analyser le fichier " + file.name + ".";
    }
  } catch (error) {
    attachedData = null;
    attachmentPreview.textContent = "Erreur de lecture du fichier.";
  }
});

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(",")[1]);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function showFeature(feature) {
  currentFeature = feature;
  welcome.hidden = true;
  featurePanel.hidden = false;
  messages.replaceChildren();

  const features = {
    image: {
      icon: "▧",
      title: "Créer une image",
      description: "Transforme tes idées en images.",
      html: `
        <textarea id="imagePrompt" rows="4"
          placeholder="Décris l'image que tu souhaites créer..."></textarea>
        <button id="generateImage">✦ Générer mon image</button>
        <div id="imageResult"></div>`
    },
    edit: {
      icon: "✎",
      title: "Modifier une image",
      description: "Importe une image et décris les changements.",
      html: `
        <p>Joins une image avec le bouton +, puis décris les modifications souhaitées dans le chat.</p>
        <textarea id="editPrompt" rows="3"
          placeholder="Exemple : change le fond et ajoute un coucher de soleil..."></textarea>
        <button id="sendEdit">Envoyer la demande</button>`
    },
    files: {
      icon: "▤",
      title: "Analyser un document",
      description: "Ajoute un fichier pour obtenir une explication.",
      html: `
        <p>Appuie sur le bouton + près de la zone de message pour importer un document ou une photo.</p>
        <button id="openFiles">Choisir un fichier</button>`
    },
    search: {
      icon: "⌕",
      title: "Recherche Internet",
      description: "Pose une question sur l'actualité ou le Web.",
      html: `
        <input id="searchPrompt" placeholder="Que veux-tu rechercher ?">
        <button id="runSearch">Rechercher</button>
        <p>La recherche doit être activée côté serveur pour fournir des résultats Web.</p>`
    },
    weather: {
      icon: "☼",
      title: "Météo",
      description: "Consulte la météo d'une ville.",
      html: `
        <input id="weatherCity" value="Joinville" placeholder="Nom de la ville">
        <button id="getWeather">Voir la météo</button>
        <div id="weatherResult"></div>`
    },
    voice: {
      icon: "♫",
      title: "Mode vocal",
      description: "Dicte tes messages et écoute les réponses.",
      html: `
        <p>Utilise le microphone du clavier ou le bouton 🎙 pour dicter un message.</p>
        <button id="startVoice">🎙 Commencer à parler</button>
        <button id="stopVoice">Arrêter la lecture</button>`
    }
  };

  const item = features[feature];
  if (!item) return;

  $("featureIcon").textContent = item.icon;
  $("featureTitle").textContent = item.title;
  $("featureDescription").textContent = item.description;
  featureContent.innerHTML = item.html;

  if (feature === "image") {
    $("generateImage").onclick = generateImage;
  }

  if (feature === "edit") {
    $("sendEdit").onclick = () => {
      const prompt = $("editPrompt").value.trim();
      if (!prompt) return;
      featurePanel.hidden = true;
      sendMessage("Je veux modifier l'image importée : " + prompt);
    };
  }

  if (feature === "files") {
    $("openFiles").onclick = () => fileInput.click();
  }

  if (feature === "search") {
    $("runSearch").onclick = () => {
      const query = $("searchPrompt").value.trim();
      if (query) {
        featurePanel.hidden = true;
        sendMessage("Recherche sur Internet : " + query);
      }
    };
  }

  if (feature === "weather") {
    $("getWeather").onclick = getWeather;
  }

  if (feature === "voice") {
    $("startVoice").onclick = startVoice;
    $("stopVoice").onclick = () => speechSynthesis.cancel();
  }
}

async function generateImage() {
  const prompt = $("imagePrompt").value.trim();
  if (!prompt) {
    alert("Décris d'abord ton image.");
    return;
  }

  const result = $("imageResult");
  result.textContent = "Création de ton image...";

  try {
    const response = await fetch("/api/image", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt })
    });

    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Génération impossible.");

    result.replaceChildren();

    const image = document.createElement("img");
    image.src = data.image;
    image.alt = prompt;
    result.appendChild(image);

    const download = document.createElement("a");
    download.href = data.image;
    download.download = "raski-ai-image.png";
    download.textContent = "Télécharger l'image";
    result.appendChild(download);
  } catch (error) {
    result.textContent = "Erreur : " + error.message;
  }
}

async function getWeather() {
  const city = $("weatherCity").value.trim();
  if (!city) return;

  const result = $("weatherResult");
  result.textContent = "Recherche de la météo...";

  try {
    const response = await fetch(
      "/api/weather?city=" + encodeURIComponent(city)
    );
    const data = await response.json();

    if (!response.ok) throw new Error(data.error || "Météo indisponible.");

    result.textContent =
      `${data.city || city} : ${data.temperature} °C, ${data.description || "conditions actuelles"}`;
  } catch (error) {
    result.textContent = "Erreur météo : " + error.message;
  }
}

let recognition;

function startVoice() {
  const SpeechRecognition =
    window.SpeechRecognition || window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    alert("La dictée vocale n'est pas disponible dans ce navigateur.");
    return;
  }

  recognition = new SpeechRecognition();
  recognition.lang = "fr-FR";
  recognition.continuous = false;
  recognition.interimResults = false;

  recognition.onresult = event => {
    messageInput.value = event.results[0][0].transcript;
    messageInput.focus();
  };

  recognition.onerror = () => {
    alert("Le microphone n'a pas pu démarrer.");
  };

  recognition.start();
}

$("voiceButton").addEventListener("click", startVoice);

document.querySelectorAll("[data-feature]").forEach(button => {
  button.addEventListener("click", () => {
    const feature = button.dataset.feature;

    document.querySelectorAll(".nav-item").forEach(item => {
      item.classList.toggle("active", item.dataset.feature === feature);
    });

    if (feature === "chat") {
      featurePanel.hidden = true;
      welcome.hidden = currentConversation.length > 0;
      return;
    }

    showFeature(feature);
  });
});

$("newChat").addEventListener("click", () => {
  saveConversation();
  currentConversation = [];
  messages.replaceChildren();
  featurePanel.hidden = true;
  welcome.hidden = false;
  messageInput.value = "";
  attachedFile = null;
  attachedData = null;
  attachmentPreview.hidden = true;
});

$("menuButton").addEventListener("click", () => {
  $("sidebar").classList.toggle("open");
});

function speak(text) {
  if (!("speechSynthesis" in window)) return;
  speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "fr-FR";
  speechSynthesis.speak(utterance);
}

renderHistory();
