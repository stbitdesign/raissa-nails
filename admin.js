
// ==========================================
// CONEXÃO COM SUPABASE
// ==========================================

const configured =
  window.SUPABASE_URL?.startsWith("https://") &&
  window.SUPABASE_ANON_KEY?.length > 20 &&
  !window.SUPABASE_URL.includes("COLE_");

const db = configured && window.supabase
  ? window.supabase.createClient(
      window.SUPABASE_URL,
      window.SUPABASE_ANON_KEY
    )
  : null;

const $ = selector => document.querySelector(selector);

const message = $("#adminMessage");
const loginBox = $("#loginBox");
const dashboard = $("#dashboard");

// ==========================================
// MENSAGENS
// ==========================================

function showMessage(text) {
  if (message) {
    message.textContent = text;
  }
}

// ==========================================
// VERIFICAR ADMINISTRADOR
// ==========================================

async function checkAdmin(userId) {
  const { data, error } = await db
    .from("admin_users")
    .select("user_id")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    console.error("Erro ao verificar administrador:", error);
    throw error;
  }

  return !!data;
}

// ==========================================
// MOSTRAR PAINEL
// ==========================================

function showDashboard() {
  if (loginBox) loginBox.style.display = "none";
  if (dashboard) dashboard.style.display = "block";

  loadReport();
}

// ==========================================
// LOGIN
// ==========================================

if ($("#login")) {
   $("#login").addEventListener("click", async event => {
    event.preventDefault();

    if (!db) {
      showMessage("Erro na conexão com o Supabase.");
      return;
    }

    const email = $("#email")?.value.trim();
    const password = $("#password")?.value;

    showMessage("Verificando acesso...");

    const { data, error } = await db.auth.signInWithPassword({
      email,
      password
    });

    if (error) {
      console.error("Erro no login:", error);
      showMessage("E-mail ou senha incorretos.");
      return;
    }

    try {
      const authorized = await checkAdmin(data.user.id);

      if (!authorized) {
        await db.auth.signOut();
        showMessage("Você não tem autorização para acessar o painel.");
        return;
      }

      showMessage("Login realizado com sucesso!");
      showDashboard();

    } catch (error) {
      showMessage("Erro ao verificar autorização. Confira as permissões do banco.");
    }
  });
}

// ==========================================
// RELATÓRIO DE AGENDAMENTOS
// ==========================================

async function loadReport() {
  const container = $("#appointments");

  if (!container) return;

  container.innerHTML = "<p>Carregando agendamentos...</p>";

  const { data, error } = await db
    .from("appointments")
    .select("*")
    .order("appointment_date", { ascending: true })
    .order("start_time", { ascending: true });

  if (error) {
    console.error("Erro ao carregar agendamentos:", error);
    container.innerHTML =
      "<p>Erro ao carregar os agendamentos.</p>";
    return;
  }

  if (!data || data.length === 0) {
    container.innerHTML = "<p>Nenhum agendamento encontrado.</p>";
    return;
  }

  let total = 0;

  container.innerHTML = "";

  data.forEach(appointment => {
    total += Number(appointment.price || 0);

    const item = document.createElement("div");
    item.className = "appointment-item";

    const date = appointment.appointment_date
      ? String(appointment.appointment_date).split("-").reverse().join("/")
      : "";

    const time = String(appointment.start_time || "").slice(0, 5);

    item.innerHTML = `
      <h3>${appointment.customer_name || "Cliente"}</h3>
      <p><strong>Telefone:</strong> ${appointment.phone || ""}</p>
      <p><strong>Serviço:</strong> ${appointment.service || ""}</p>
      <p><strong>Data:</strong> ${date}</p>
      <p><strong>Horário:</strong> ${time}</p>
      <p><strong>Valor:</strong> ${Number(appointment.price || 0).toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL"
      })}</p>
      <p><strong>Status:</strong> ${appointment.status || ""}</p>
    `;

    container.appendChild(item);
  });

  const totalElement = document.createElement("p");
  totalElement.innerHTML =
    `<strong>Total em agendamentos: ${total.toLocaleString("pt-BR", {
      style: "currency",
      currency: "BRL"
    })}</strong>`;

  container.prepend(totalElement);
}

// ==========================================
// SAIR DO PAINEL
// ==========================================

if ($("#logout")) {
  $("#logout").addEventListener("click", async () => {
    await db.auth.signOut();
    window.location.reload();
  });
}

// ==========================================
// ENVIAR FOTO PARA A GALERIA
// ==========================================

if ($("#upload")) {
  $("#upload").addEventListener("click", async () => {
    const photoInput = $("#photo");
    const file = photoInput?.files?.[0];

    if (!file) {
      showMessage("Selecione uma foto primeiro.");
      return;
    }

    if (!file.type.startsWith("image/")) {
      showMessage("Selecione um arquivo de imagem válido.");
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      showMessage("A imagem deve ter no máximo 10 MB.");
      return;
    }

    const { data: sessionData, error: sessionError } =
      await db.auth.getSession();

    if (sessionError || !sessionData.session) {
      showMessage("Sua sessão expirou. Entre novamente.");
      return;
    }

    const user = sessionData.session.user;

    try {
      const authorized = await checkAdmin(user.id);

      if (!authorized) {
        showMessage("Você não tem autorização para enviar fotos.");
        return;
      }
    } catch (error) {
      showMessage("Não foi possível verificar sua autorização.");
      return;
    }

    showMessage("Enviando foto...");

    const extension = file.name.split(".").pop().toLowerCase();
    const path = `${Date.now()}-${crypto.randomUUID()}.${extension}`;

    // Enviar imagem ao Storage
    const { data: uploadData, error: uploadError } =
      await db.storage
        .from("gallery")
        .upload(path, file, {
          cacheControl: "3600",
          upsert: false
        });

    if (uploadError) {
      console.error("Erro no upload:", uploadError);
      showMessage("Erro ao enviar a foto. Tente novamente.");
      return;
    }

    // Obter URL pública
    const { data: urlData } = db.storage
      .from("gallery")
      .getPublicUrl(uploadData.path);

    const publicUrl = urlData.publicUrl;

    // Cadastrar foto na tabela da galeria
    const { error: insertError } = await db
      .from("gallery_images")
      .insert({
        image_url: publicUrl
      });

    if (insertError) {
      console.error("Erro ao cadastrar foto na galeria:", insertError);
      showMessage(
        "A foto foi enviada, mas não foi cadastrada na galeria. Verifique as permissões da tabela gallery_images."
      );
      return;
    }

    showMessage("Foto enviada e adicionada à galeria com sucesso!");

    photoInput.value = "";
  });
}

// ==========================================
// VERIFICAR SESSÃO EXISTENTE
// ==========================================

async function initializeAdmin() {
  if (!db) {
    showMessage("Erro na configuração do Supabase.");
    return;
  }

  const { data, error } = await db.auth.getSession();

  if (error || !data.session) {
    return;
  }

  try {
    const authorized = await checkAdmin(data.session.user.id);

    if (authorized) {
      showDashboard();
    } else {
      await db.auth.signOut();
      showMessage("Acesso não autorizado.");
    }
  } catch (error) {
    showMessage("Erro ao verificar autorização.");
  }
}

initializeAdmin();
