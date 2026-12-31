
const promptBox = document.getElementById("prompt");
const messagesBox = document.getElementById("messages");
const welcomeBox = document.getElementById("welcome");
const historyBox = document.getElementById("history");

let conversations = [];
let currentConversation = [];
let attachedFile = null;
let busy = false;

function renderMessage(role, text) {
  welcomeBox.style.display = "none";

  const div = document.createElement("div");
  div.className = "message " + role;
  div.textContent = text;
  messagesBox.appendChild(div);

  window.scrollTo({
    top: document.body.scrollHeight,
    behavior: "smooth"
  });
}

function saveConversation() {
  try {
    localStorage.setItem("raski_conversations", JSON.stringify(conversations));
  } catch (e) {
    console.warn("Historique non sauvegardé", e);
  }
}

function updateHistory() {
  historyBox.innerHTML = "";

  conversations.forEach((conversation, index) => {
    const button = document.createElement("button");
    button.textContent = conversation.title || "Nouvelle conversation";
    button.onclick = () => openConversation(index);
    historyBox.appendChild(button);
  });
}

function newChat() {
  if (currentConversation.length) {
    conversations.unshift({
      title: currentConversation[0].text.slice(0, 35),
      messages: [...currentConversation]
    });
    saveConversation();
    updateHistory();
  }

  currentConversation = [];
  messagesBox.innerHTML = "";
  welcomeBox.style.display = "block";
  promptBox.value = "";
  document.getElementById("sidebar").classList.remove("open");
}

function openConversation(index) {
  const conversation = conversations[index];
  if (!conversation) return;

  currentConversation = [...conversation.messages];
  messagesBox.innerHTML = "";
  welcomeBox.style.display = "none";

  currentConversation.forEach(message => {
    renderMessage(message.role, message.text);
  });
}

function suggest(text) {
  promptBox.value = text;
  sendMessage();
}

function handleKey(event) {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    sendMessage();
  }
}

async function sendMessage() {
  if (busy) return;

  const message = promptBox.value.trim();

  if (!message && !attachedFile) return;

  if (attachedFile) {
    renderMessage("user", "Fichier joint : " + attachedFile.name);
    currentConversation.push({
      role: "user",
      text: "Fichier joint : " + attachedFile.name
    });
  }

  if (message) {
    renderMessage("user", message);
    currentConversation.push({
      role: "user",
      text: message
    });
  }

  promptBox.value = "";
  const fileToSend = attachedFile;
  attachedFile = null;
  document.getElementById("file").value = "";

  busy = true;
  const loading = document.createElement("div");
  loading.className = "message ai";
  loading.textContent = "RASKI AI réfléchit...";
  messagesBox.appendChild(loading);

  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        message: message || "Analyse ce fichier.",
        fileName: fileToSend ? fileToSend.name : null
      })
    });

    const data = await response.json();
    loading.remove();

    if (!response.ok) {
      throw new Error(data.error || "Erreur du serveur.");
    }

    const reply = data.reply || "Je n'ai pas reçu de réponse.";

    renderMessage("ai", reply);
    currentConversation.push({
      role: "assistant",
      text: reply
    });

    if (currentConversation.length === 2) {
      conversations.unshift({
        title: message.slice(0, 35) || "Fichier importé",
        messages: [...currentConversation]
      });
    } else if (conversations.length) {
      conversations[0].messages = [...currentConversation];
    }

    saveConversation();
    updateHistory();

  } catch (error) {
    loading.remove();
    renderMessage(
      "ai",
      "Une erreur est survenue : " + error.message +
      "\nVérifie ta connexion et réessaie."
    );
  } finally {
    busy = false;
  }
}

function attachFile(input) {
  if (!input.files || !input.files[0]) return;

  attachedFile = input.files[0];
  promptBox.value = "Analyse ce fichier : " + attachedFile.name;
  promptBox.focus();
}

function showFeature(feature) {
  promptBox.value = "";

  const messages = {
    "Recherche Internet":
      "Recherche sur Internet : cette fonction nécessite encore la connexion d'un moteur de recherche.",
    "Génération d’images":
      "Génération d'images : le moteur d'images doit encore être connecté.",
    "Analyse de fichiers":
      "Tu peux joindre un fichier avec le bouton +. L'analyse complète nécessite encore la connexion d'un moteur compatible.",
    "Assistant vocal":
      "La fonction vocale sera disponible après connexion du service vocal.",
    "Paramètres":
      "Paramètres de RASKI AI : les options avancées seront ajoutées."
  };

  renderMessage("ai", messages[feature] || feature);
}

function loadHistory() {
  try {
    conversations = JSON.parse(
      localStorage.getItem("raski_conversations") || "[]"
    );
  } catch (e) {
    conversations = [];
  }

  updateHistory();
}

loadHistory();
