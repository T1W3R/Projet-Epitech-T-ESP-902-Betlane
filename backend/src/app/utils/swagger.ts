import swaggerJsdoc from "swagger-jsdoc";
import path from "path";

const options = {
  definition: {
    openapi: "3.0.0",
    info: {
      title: "F1 Mates API",
      version: "1.0.0",
      description: "API backend for F1 Mates mobile application",
    },
    servers: [{ url: process.env.SWAGGER_SERVER_URL || "http://localhost:3001" }],
    tags: [
      { name: "Auth", description: "Inscription et connexion" },
      { name: "RPC", description: "Procédures stockées PostgreSQL" },
      { name: "Upload", description: "Fichiers audio et images" },
      { name: "Data", description: "Lecture/écriture générique sur les tables" },
      { name: "Predictions", description: "Prédictions classiques (winner, podium, top10)" },
      { name: "Betlane", description: "Slip multi-paris et scoring Betlane" },
      { name: "RaceResults", description: "Résultats réels et règlement" },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT",
        },
      },
      schemas: {
        User: {
          type: "object",
          properties: {
            id: { type: "string", format: "uuid" },
            email: { type: "string", format: "email" },
            display_name: { type: "string", nullable: true },
            avatar_url: { type: "string", nullable: true },
            favorite_team: { type: "string", nullable: true },
          },
        },
        AuthResponse: {
          type: "object",
          properties: {
            user: { $ref: "#/components/schemas/User" },
            token: { type: "string" },
          },
        },
        Error: {
          type: "object",
          properties: {
            error: { type: "string" },
          },
        },
      },
    },
  },
  apis: [
    path.join(__dirname, "../routes/*.ts"),
    path.join(__dirname, "../routes/*.js"),
  ],
};

export const swaggerSpec = swaggerJsdoc(options);
