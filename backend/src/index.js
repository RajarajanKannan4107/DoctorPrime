import { loadConfig } from "./config.js";
import { createApp } from "./app.js";
import { createSupabaseAdmin } from "./services/doctorStore.js";
import { createWahaClient } from "./services/waha.js";

const config = loadConfig();
const supabase = createSupabaseAdmin(config.supabaseUrl, config.supabaseSecretKey);
const wahaClient = createWahaClient({
  wahaUrl: config.wahaUrl,
  wahaApiKey: config.wahaApiKey,
});

const app = createApp({ config, supabase, wahaClient });

app.listen(config.port, () => {
  console.log(`DoctorPrime WhatsApp backend listening on port ${config.port}`);
});
