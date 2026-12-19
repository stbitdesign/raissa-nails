
// ======================================
// SERVIÇOS E PREÇOS
// ======================================

const services = [
  ["Alongamento mold F1", 100],
  ["Alongamento modo russo", 120],
  ["Banho de gel", 70],
  ["Blindagem (mão)", 50],
  ["Blindagem (pé)", 40],
  ["Manutenção", 75],
  ["Manutenção + blindagem pé", 110],
  ["Manutenção + pedicure", 90],
  ["Manicure", 20],
  ["Pedicure", 20],
  ["Reposição de unhas quebradas", 5]
];

const money = n => n.toLocaleString("pt-BR", {
  style: "currency",
  currency: "BRL"
});

// ======================================
// ELEMENTOS DO SITE
// ======================================

const servicesList = document.querySelector("#servicesList");
const serviceSelect = document.querySelector("#serviceSelect");
const gallery = document.querySelector("#galleryGrid");

const form = document.querySelector("#bookingForm");
const dateInput = document.querySelector("#bookingDate");
const timeInput = document.querySelector("#bookingTime");
const message = document.querySelector("#bookingMessage");

// ======================================
// MOSTRAR SERVIÇOS
// ======================================

if (servicesList) {
  servicesList.innerHTML = services.map(([name, price]) => `
    <div class="price-item">
      <span>${name}</span>
      <b>${money(price)}</b>
    </div>
  `).join("");
}

if (serviceSelect) {
  serviceSelect.innerHTML =
    '<option value="">Selecione um serviço</option>' +
    services.map(([name, price]) => `
      <option value="${name}">
        ${name} — ${money(price)}
      </option>
    `).join("");
}

// ======================================
// CONEXÃO COM SUPABASE
// ======================================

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

// ======================================
// GALERIA AUTOMÁTICA
// ======================================

async function loadGallery() {
  if (!gallery) return;

  if (!db) {
    gallery.innerHTML =
      '<p class="muted">Não foi possível conectar à galeria.</p>';
    return;
  }

  gallery.innerHTML =
    '<p class="muted">Carregando fotos...</p>';

  const { data, error } = await db
    .from("gallery_images")
    .select("id, image_url")
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Erro ao carregar galeria:", error);

    gallery.innerHTML =
      '<p class="muted">Erro ao carregar as fotos. Tente novamente mais tarde.</p>';
    return;
  }

  gallery.innerHTML = "";

  if (!data || data.length === 0) {
    gallery.innerHTML =
      '<p class="muted">Novas fotos em breve.</p>';
    return;
  }

  data.forEach(photo => {
    const img = document.createElement("img");

    img.src = photo.image_url;
    img.alt = "Trabalho de nail design de Raissa Janielly";
    img.loading = "lazy";

    gallery.appendChild(img);
  });
}

loadGallery();

// ======================================
// HORÁRIOS DE ATENDIMENTO
// SEGUNDA A SÁBADO - 08H ÀS 22H
// DOMINGO - FOLGA
// ATENDIMENTOS DE 40 MINUTOS
// ======================================

const pad = n => String(n).padStart(2, "0");

function getTimes() {
  const result = [];

  for (
    let minutes = 8 * 60;
    minutes + 40 <= 22 * 60;
    minutes += 40
  ) {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;

    result.push(`${pad(hours)}:${pad(mins)}`);
  }

  return result;
}

// ======================================
// DATA MÍNIMA
// ======================================

if (dateInput) {
  const today = new Date();

  dateInput.min = new Date(
    today.getTime() - today.getTimezoneOffset() * 60000
  ).toISOString().slice(0, 10);

  dateInput.addEventListener("change", loadSlots);
}

// ======================================
// CARREGAR HORÁRIOS DISPONÍVEIS
// ======================================

async function loadSlots() {
  if (!dateInput || !timeInput) return;

  timeInput.innerHTML =
    '<option value="">Selecione um horário</option>';

  const date = dateInput.value;

  if (!date) return;

  const selectedDate = new Date(date + "T12:00:00");

  if (selectedDate.getDay() === 0) {
    timeInput.innerHTML =
      '<option value="">Domingo: não há atendimento</option>';

    return;
  }

  if (!db) {
    if (message) {
      message.textContent =
        "Não foi possível conectar ao sistema de agendamentos.";
    }
    return;
  }

  const { data, error } = await db.rpc(
    "get_busy_slots",
    { p_date: date }
  );

  if (error) {
    console.error("Erro ao consultar horários:", error);

    timeInput.innerHTML =
      '<option value="">Erro ao consultar horários</option>';

    return;
  }

  const occupied = (data || []).map(item =>
    String(item.start_time).slice(0, 5)
  );

  getTimes().forEach(time => {
    const option = document.createElement("option");

    option.value = time;

    option.textContent = occupied.includes(time)
      ? `${time} — Reservado`
      : time;

    option.disabled = occupied.includes(time);

    timeInput.appendChild(option);
  });
}

// ======================================
// CONFIRMAR AGENDAMENTO
// ======================================

if (form) {
  form.addEventListener("submit", async event => {
    event.preventDefault();

    if (!db) {
      if (message) {
        message.textContent =
          "Não foi possível conectar ao sistema. Tente novamente.";
      }
      return;
    }

    const name = document.querySelector("#clientName")?.value.trim();
    const phone = document.querySelector("#clientPhone")?.value.trim();
    const serviceName = serviceSelect?.value;
    const date = dateInput?.value;
    const time = timeInput?.value;

    if (!name || !phone || !serviceName || !date || !time) {
      if (message) {
        message.textContent =
          "Preencha todos os campos e escolha um horário.";
      }
      return;
    }

    const selectedService = services.find(
      item => item[0] === serviceName
    );

    if (!selectedService) {
      if (message) {
        message.textContent = "Serviço inválido.";
      }
      return;
    }

    const selectedDate = new Date(date + "T12:00:00");

    if (selectedDate.getDay() === 0) {
      if (message) {
        message.textContent =
          "Não há atendimento aos domingos.";
      }
      return;
    }

    const payload = {
      customer_name: name,
      phone: phone,
      service: serviceName,
      price: selectedService[1],
      appointment_date: date,
      start_time: time,
      status: "confirmed"
    };

    if (message) {
      message.textContent = "Confirmando seu agendamento...";
    }

    const { error } = await db
      .from("appointments")
      .insert(payload);

    if (error) {
      console.error("Erro ao agendar:", error);

      if (message) {
        message.textContent =
          error.code === "23505"
            ? "Esse horário acabou de ser reservado. Escolha outro."
            : "Não foi possível concluir o agendamento. Tente novamente.";
      }

      await loadSlots();
      return;
    }

    if (message) {
      message.textContent =
        "Agendamento confirmado! Obrigada por escolher Raissa Janielly.";
    }

    form.reset();

    if (timeInput) {
      timeInput.innerHTML =
        '<option value="">Selecione primeiro a data</option>';
    }
  });
}
