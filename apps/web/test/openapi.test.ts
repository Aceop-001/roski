import { describe, it, expect } from "vitest";
import { endpointsOf } from "../lib/openapi";

const doc = {
  openapi: "3.1.0",
  paths: {
    "/api/v1/resolve/{address}": { get: { summary: "Passport resolution", parameters: [{ name: "address", in: "path", required: true, schema: { type: "string" } }],
      responses: { 200: { content: { "application/json": { schema: { properties: { data: { $ref: "#/components/schemas/Resolve" } } } } } }, 400: { description: "invalid_address" } } } },
    "/api/v1/contracts": { get: { summary: "List contracts", parameters: [{ name: "q", in: "query", schema: { type: "string" } },
      { name: "sort", in: "query", schema: { enum: ["activity", "name"] } }],
      responses: { 200: { content: { "application/json": { schema: { properties: { data: { type: "array", items: { $ref: "#/components/schemas/ContractListItem" } } } } } } } } } },
    "/api/v1/health": { get: { summary: "Health", responses: { 200: { content: { "application/json": { schema: { $ref: "#/components/schemas/Health" } } } }, 503: { description: "x" } } } },
  },
};

describe("endpointsOf(openapi)", () => {
  it("lists every GET route with summary, params, response schema and status codes, in path order", () => {
    expect(endpointsOf(doc)).toEqual([
      { method: "GET", path: "/api/v1/contracts", summary: "List contracts", params: [
          { name: "q", in: "query", required: false, type: "string" }, { name: "sort", in: "query", required: false, type: "activity | name" }],
        returns: "ContractListItem[]", statuses: ["200"] },
      { method: "GET", path: "/api/v1/health", summary: "Health", params: [], returns: "Health", statuses: ["200", "503"] },
      { method: "GET", path: "/api/v1/resolve/{address}", summary: "Passport resolution",
        params: [{ name: "address", in: "path", required: true, type: "string" }], returns: "Resolve", statuses: ["200", "400"] },
    ]);
  });
  it("returns [] for a document without paths", () => {
    expect(endpointsOf({})).toEqual([]);
  });
});
