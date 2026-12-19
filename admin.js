
const configured =
  window.SUPABASE_URL?.startsWith("https://") &&
  window.SUPABASE_ANON_KEY?.length > 20 &&
  !window.SUPABASE_URL.includes("COLE_");

const db = configured
  ? window.supabase.createClient(
      window.SUPABASE_URL,
      window.SUPABASE_ANON_KEY
    )
  : null;

const $ = (s) => document.querySelector(s);

if (!db) {
  $("#adminMessage")?.replaceChildren(
    document.createTextNode(
      "Configure o Supabase seguindo o LEIA-ME para habilitar o acesso seguro."
    )
  );
}

$("#login").onclick = async () => {
  if (!db) return alert("Configure o Supabase primeiro.");

  const email = $("#email").value.trim();
  const password = $("#password").value;

  const { data, error } = await db.auth.signInWithPassword({
    email,
    password
  });

  if (error) {
    console.error("Erro no login:", error);
    return alert("Não foi possível entrar: " + error.message);
  }

  const {
    data: profile,
    error: profileError
  } = await db
    .from("admin_users")
    .select("user_id")
    .eq("user_id", data.user.id)
    .maybeSingle();

  console.log("Verificação do administrador:", {
    profile,
    profileError,
    userId: data.user.id
  });

  if (profileError) {
    await db.auth.signOut();
    console.error("Erro ao consultar admin_users:", profileError);
    return alert(
      "Erro ao verificar autorização: " + profileError.message
    );
  }

  if (!profile) {
    await db.auth.signOut();
    return alert("Esta conta não está autorizada como administradora.");
  }

  $("#loginBox").hidden = true;
  $("#dashboard").hidden = false;

  loadReport();
};

async function loadReport() {
  const { data, error } = await db
    .from("appointments")
    .select("*")
    .order("appointment_date", { ascending: true })
    .order("start_time");

  if (error) {
    console.error("Erro ao carregar agendamentos:", error);
    $("#adminMessage").textContent =
      "Erro ao carregar relatório: " + error.message;
    return;
  }

  const rows = data || [];

  const total = rows
    .filter(x => x.status !== "cancelled")
    .reduce((s, x) => s + Number(x.price || 0), 0);

  $("#adminMessage").textContent =
    `${rows.length} agendamento(s) · ` +
    total.toLocaleString("pt-BR", {
      style: "currency",
      currency: "BRL"
    }) +
    " em valores agendados";

  $("#appointments").innerHTML = rows.map(x => `
    <div class="price-item">
      <span>
        ${x.appointment_date} ${x.start_time.slice(0, 5)} · ${x.customer_name}
        <small style="display:block">
          ${x.service} · ${x.status}
        </small>
      </span>
      <b>
        ${Number(x.price).toLocaleString("pt-BR", {
          style: "currency",
          currency: "BRL"
        })}
      </b>
    </div>
  `).join("");
}

$("#logout").onclick = async () => {
  if (db) await db.auth.signOut();
  location.reload();
};

$("#upload").onclick = async () => {
  if (!db) return;

  const file = $("#photo").files[0];

  if (!file) return alert("Escolha uma imagem.");

  const path =
    `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9.-]/g, "-")}`;

  const { error } = await db.storage
    .from("gallery")
    .upload(path, file);

  if (error) {
    console.error("Erro no upload:", error);
    return alert(error.message);
  }

  alert(
    "Foto enviada. Para exibi-la no site, adicione a URL pública à galeria."
  );
};
