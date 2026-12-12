import { createApp } from "./app.js";

try {
  process.loadEnvFile("../.env");
} catch (error) {
  if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
}

const port = Number(process.env.PORT ?? 4000);
const { app } = createApp();

app.listen(port, () => {
  console.log(`Evently API listening on http://localhost:${port}`);
});

