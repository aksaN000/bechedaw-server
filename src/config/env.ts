const required = (name: string) => {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set`);
  return value;
};

export const env = {
  clientUrl: () => (process.env.CLIENT_URL ?? "http://localhost:3000").replace(/\/$/, ""),
  stripeKey: () => required("STRIPE_SECRET_KEY"),
  stripeWebhookSecret: () => process.env.STRIPE_WEBHOOK_SECRET ?? "",
  geminiKey: () => required("GEMINI_API_KEY"),
  geminiModel: () => process.env.GEMINI_MODEL ?? "gemini-flash-lite-latest",
};

export const clientOrigins = () => [env.clientUrl()];
