import express, { type Express } from "express";
import cors from "cors";
import { env } from "./config/env.js";
import { requestLogger } from "./middleware/requestLogger.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";

import healthRoutes from "./routes/health.js";
import groupsRoutes from "./routes/groups.js";
import usersRoutes from "./routes/users.js";
import invitationsRoutes from "./routes/invitations.js";
import historyRoutes from "./routes/history.js";
import agentRoutes from "./routes/agent.js";

/** Build the Express app without binding a port; used by the server and smoke tests. */
export function createApp(): Express {
  const app = express();

  // Minimal security: restrict CORS
  app.use(
    cors({
      origin: env.CORS_ORIGIN.split(",").map((s) => s.trim()).filter(Boolean),
      credentials: true,
    })
  );

  app.use(express.json({ limit: "256kb" }));
  app.use(requestLogger);

  app.use("/api", healthRoutes);
  app.use("/api", groupsRoutes);
  app.use("/api", usersRoutes);
  app.use("/api", invitationsRoutes);
  app.use("/api", historyRoutes);
  app.use("/api", agentRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
