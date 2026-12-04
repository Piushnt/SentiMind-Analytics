import "dotenv/config";
import express from "express";
import { createServer } from "http";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./oauth";
import { publicPlatformScript } from "./publicConfig";
import { appRouter } from "../routers";
import { createContext } from "./context";
import { serveStatic, setupVite } from "./vite";
import { createSurveyRouter } from "../features/surveys/survey-router";
import { InMemorySurveyRepository } from "../features/surveys/survey-service";
import { createIngestionRouter } from "../features/ingestion/ingestion-router";
import { InMemoryDatasetRepository } from "../features/ingestion/ingestion-service";

async function startServer() {
  const app = express();
  const server = createServer(app);
  const surveyRepository = new InMemorySurveyRepository();
  const datasetRepository = new InMemoryDatasetRepository();
  // Le service Survey est disponible uniquement pendant cette exécution du serveur.
  app.use(
    "/api/v1/surveys",
    express.json({ limit: "128kb" }),
    createSurveyRouter(surveyRepository)
  );
  app.use(
    "/api/v1/datasets",
    createIngestionRouter(datasetRepository, surveyRepository)
  );
  // Configure body parser with larger size limit for file uploads
  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));
  app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
  app.get("/api/platform/config.js", (_req, res) => {
    res
      .set("Cache-Control", "no-store")
      .type("application/javascript")
      .send(publicPlatformScript());
  });
  registerOAuthRoutes(app);
  // tRPC API
  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
    })
  );
  // development mode uses Vite, production mode uses static files
  if (process.env.NODE_ENV === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  const port = Number(process.env.PORT || "3000");
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw new Error("Invalid PORT");
  server.on("error", error => {
    console.error("Server failed:", error.message);
    process.exit(1);
  });
  server.listen(port, "0.0.0.0", () =>
    console.log(`Server listening on port ${port}`)
  );
}

startServer().catch(error => {
  console.error(error);
  process.exit(1);
});
