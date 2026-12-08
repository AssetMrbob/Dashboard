"use strict";
// Windows: pasang ikon & info versi ke .exe tanpa Wine (pakai resedit, murni JavaScript).
const path = require("path");
const fs = require("fs");

exports.default = async function afterPack(ctx) {
  if (ctx.electronPlatformName !== "win32") return;
  const ResEdit = await import("resedit");
  const { version } = require("../package.json");
  const exe = path.join(ctx.appOutDir, `${ctx.packager.appInfo.productFilename}.exe`);
  const exeObj = ResEdit.NtExecutable.from(fs.readFileSync(exe), { ignoreCert: true });
  const r = ResEdit.NtExecutableResource.from(exeObj);
  const ico = ResEdit.Data.IconFile.from(fs.readFileSync(path.join(__dirname, "..", "build", "icon.ico")));
  const groups = ResEdit.Resource.IconGroupEntry.fromEntries(r.entries);
  const groupId = groups.length ? groups[0].id : 1;
  const lang = groups.length ? groups[0].lang : 1033;
  ResEdit.Resource.IconGroupEntry.replaceIconsForResource(r.entries, groupId, lang, ico.icons.map((i) => i.data));
  const vi = ResEdit.Resource.VersionInfo.fromEntries(r.entries)[0];
  if (vi) {
    const [a, b, c] = version.split(".").map(Number);
    vi.setFileVersion(a, b, c, 0, lang); vi.setProductVersion(a, b, c, 0, lang);
    vi.setStringValues({ lang, codepage: 1200 }, {
      FileDescription: "Creative Dashboard", ProductName: "Creative Dashboard", CompanyName: "Mr.BOB Kampung Inggris",
      OriginalFilename: "Creative Dashboard.exe", InternalName: "Creative Dashboard", LegalCopyright: "Mr.BOB Kampung Inggris",
    });
    vi.outputToResourceEntries(r.entries);
  }
  r.outputResource(exeObj);
  fs.writeFileSync(exe, Buffer.from(exeObj.generate()));
};
