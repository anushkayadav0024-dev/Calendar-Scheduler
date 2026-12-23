import api from "./axios";

export async function getDueRemindersApi() {
  const { data } = await api.get("/reminders/due");
  return data.reminders;
}

export async function sendTestEmailApi() {
  const { data } = await api.post("/reminders/test-email");
  return data; // { message, dryRun }
}
