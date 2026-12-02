import {describe,it,expect} from "vitest";
import {canManageAccounts,canToggleAccount,validNewPassword,accountFingerprint,type AccountSnapshot} from "@/lib/account-operational";
describe("account operational guards",()=>{
  it("permits only explicit admin management",()=>{
    expect(canManageAccounts(true,"super_admin")).toBe(true);
    expect(canManageAccounts(false,"super_admin")).toBe(false);
    expect(canManageAccounts(true,"leader")).toBe(false);
    expect(canManageAccounts(true,"member")).toBe(false);
  });
  it("prevents toggling one's own account",()=>{
    expect(canToggleAccount("a","a")).toBe(false);
    expect(canToggleAccount("a","b")).toBe(true);
  });
  it("requires eight characters and matching confirmation",()=>{
    expect(validNewPassword("12345678","12345678")).toBe(true);
    expect(validNewPassword("1234567","1234567")).toBe(false);
    expect(validNewPassword("12345678","abcdefgh")).toBe(false);
  });
  it("detects changed account fields",()=>{
    const row:AccountSnapshot={id:"a",full_name:"Test",nickname:"test",job_title:"Staff",email:"test@example.com",role:"member",team_id:"t",fills_daily:true,active:true};
    expect(accountFingerprint({...row})).toBe(accountFingerprint(row));
    expect(accountFingerprint({...row,active:false})).not.toBe(accountFingerprint(row));
    expect(accountFingerprint({...row,role:"leader"})).not.toBe(accountFingerprint(row));
  });
});
