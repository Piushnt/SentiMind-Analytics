import express from "express";
import type { Server } from "node:http";
import { type AddressInfo } from "node:net";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createSurveyRouter } from "./survey-router";
import { InMemorySurveyRepository } from "./survey-service";

const survey = {
  schemaVersion: "1.0" as const,
  title: "Expérience client",
  description: "Questionnaire créé pendant le test.",
  questions: [
    {
      id: "question-1",
      type: "choice" as const,
      prompt: "Quel canal avez-vous utilisé ?",
      options: ["Web", "Téléphone"],
      required: true,
    },
  ],
};

describe("REST interne /api/v1/surveys", () => {
  let server: Server;
  let origin: string;

  beforeEach(async () => {
    const app = express();
    const repository = new InMemorySurveyRepository();
    app.use(
      "/api/v1/surveys",
      express.json({ limit: "128kb" }),
      createSurveyRouter(repository)
    );
    server = app.listen(0, "127.0.0.1");
    await new Promise<void>(resolve => server.once("listening", resolve));
    const address = server.address() as AddressInfo;
    origin = `http://127.0.0.1:${address.port}`;
  });

  afterEach(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close(error => (error ? reject(error) : resolve()));
    });
  });

  it("starts empty and only returns questionnaires submitted by the caller", async () => {
    const empty = await fetch(`${origin}/api/v1/surveys`);
    expect(empty.status).toBe(200);
    expect(await empty.json()).toEqual({
      data: [],
      persistence: "process-memory",
    });

    const created = await fetch(`${origin}/api/v1/surveys`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(survey),
    });
    expect(created.status).toBe(201);
    const envelope = (await created.json()) as {
      data: {
        surveyId: string;
        versionId: string;
        versionNumber: number;
        title: string;
      };
      persistence: string;
    };
    expect(envelope.persistence).toBe("process-memory");
    expect(envelope.data).toMatchObject({
      title: survey.title,
      versionNumber: 1,
    });
    expect(envelope.data.surveyId).toBeTruthy();
    expect(envelope.data.versionId).toBeTruthy();

    const listed = await fetch(`${origin}/api/v1/surveys`);
    expect((await listed.json()).data).toHaveLength(1);
  });

  it("rejects invalid questions without creating any server record", async () => {
    const invalid = {
      ...survey,
      questions: [{ ...survey.questions[0], options: ["Only one"] }],
    };
    const response = await fetch(`${origin}/api/v1/surveys`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(invalid),
    });
    expect(response.status).toBe(400);
    expect((await response.json()).error.code).toBe("invalid_survey");
    const listed = await fetch(`${origin}/api/v1/surveys`);
    expect((await listed.json()).data).toEqual([]);
  });

  it("keeps earlier versions unchanged and rejects a missing survey", async () => {
    const createResponse = await fetch(`${origin}/api/v1/surveys`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(survey),
    });
    const created = (await createResponse.json()) as {
      data: { surveyId: string; versionId: string };
    };
    const updated = { ...survey, title: "Expérience client mise à jour" };
    const versionResponse = await fetch(
      `${origin}/api/v1/surveys/${created.data.surveyId}/versions`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updated),
      }
    );
    expect(versionResponse.status).toBe(201);
    const version = (await versionResponse.json()) as {
      data: { versionNumber: number; title: string };
    };
    expect(version.data).toMatchObject({
      versionNumber: 2,
      title: updated.title,
    });

    const history = await fetch(
      `${origin}/api/v1/surveys/${created.data.surveyId}/versions`
    );
    const versions = (await history.json()).data as Array<{
      versionNumber: number;
      versionId: string;
      title: string;
    }>;
    expect(versions).toHaveLength(2);
    expect(versions[0]).toMatchObject({
      versionNumber: 1,
      versionId: created.data.versionId,
      title: survey.title,
    });

    const missing = await fetch(`${origin}/api/v1/surveys/absent/versions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(survey),
    });
    expect(missing.status).toBe(404);
  });
});
