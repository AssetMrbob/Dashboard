import {describe,expect,it,vi} from "vitest";
import {canCheckPage,canRefresh,nextCheckDelay,shouldShowUpdate,type Version} from "@/lib/open-page-version";

const version=(document_version:string,comment_revision:number|null=null,qc_version:string|null=null):Version=>({document_version,comment_revision,qc_version,qc_comment_revision:null});

describe("pemberitahuan versi halaman",()=>{
  it("dua orang membuka item sama: edit orang lain memunculkan pembaruan",()=>{
    expect(shouldShowUpdate(version("v1"),version("v2"),false)).toBe(true);
    expect(shouldShowUpdate(version("v1",1),version("v1",2),false)).toBe(true);
    expect(shouldShowUpdate(version("v1",1,"q1"),version("v1",1,"q2"),false)).toBe(true);
    expect(shouldShowUpdate(version("v1"),version("v1"),false)).toBe(false);
  });
  it("perubahan sendiri memakai baseline hasil simpan sehingga tidak muncul",()=>{
    expect(shouldShowUpdate(version("v2",2),version("v2",2),false)).toBe(false);
  });
  it("tulisan belum tersimpan harus disalin sebelum refresh",()=>{
    expect(canRefresh(true,false)).toBe(false);
    expect(canRefresh(true,true)).toBe(true);
    expect(canRefresh(false,false)).toBe(true);
  });
  it("tab tersembunyi tidak melakukan pengecekan dan jeda tersebar",()=>{
    expect(canCheckPage(true,"item",false,false,false)).toBe(false);
    expect(canCheckPage(true,"item",true,false,false)).toBe(true);
    const random=vi.spyOn(Math,"random");
    random.mockReturnValueOnce(0).mockReturnValueOnce(0.999);
    expect(nextCheckDelay()).toBe(52000);
    expect(nextCheckDelay()).toBe(67984);
    random.mockRestore();
  });
  it("koneksi gagal atau tanpa data tidak memblokir halaman",()=>{
    expect(shouldShowUpdate(version("v1"),version("v2"),true)).toBe(false);
    expect(shouldShowUpdate(version("v1"),null,false)).toBe(false);
  });
});
