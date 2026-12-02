import { describe, expect, it } from "vitest";
import { todoOperationalEnabled, canWriteTodoBoard, canEditTodoScope } from "@/lib/todo-operational";

describe("To-do operational gate", () => {
  it("requires explicit development opt-in", () => {
    expect(todoOperationalEnabled("development", "operasional")).toBe(true);
    expect(todoOperationalEnabled("development", undefined)).toBe(false);
    expect(todoOperationalEnabled("development", "fixture")).toBe(false);
    expect(todoOperationalEnabled("production", "operasional")).toBe(false);
  });
  it("never enables fixture or read-only writes", () => {
    expect(canWriteTodoBoard(true, true, false)).toBe(false);
    expect(canWriteTodoBoard(true, false, true)).toBe(false);
    expect(canWriteTodoBoard(false, false, false)).toBe(false);
    expect(canWriteTodoBoard(true, false, false)).toBe(true);
  });
  const staff = {id:"staff", role:"member" as const, team_id:"a"};
  const colleague = {id:"colleague",team_id:"a"};
  const other = {id:"other",team_id:"b"};
  it("allows staff only their own tasks", () => {
    expect(canEditTodoScope(staff, staff)).toBe(true);
    expect(canEditTodoScope(staff, colleague)).toBe(false);
    expect(canEditTodoScope(staff, other)).toBe(false);
  });
  it("allows leader own team, not other teams", () => {
    const leader = {id:"lead", role:"leader" as const, team_id:"a"};
    expect(canEditTodoScope(leader, leader)).toBe(true);
    expect(canEditTodoScope(leader, colleague)).toBe(true);
    expect(canEditTodoScope(leader, other)).toBe(false);
    expect(canEditTodoScope({...leader,team_id:null}, {id:"unassigned",team_id:null})).toBe(false);
  });
  it("allows SPV scoped by existing server loader and RLS", () => {
    const admin = {id:"admin",role:"super_admin" as const,team_id:null};
    expect(canEditTodoScope(admin, colleague)).toBe(true);
    expect(canEditTodoScope(admin, other)).toBe(true);
  });
});
