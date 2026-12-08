import coreWebVitals from "eslint-config-next/core-web-vitals";
import typescript from "eslint-config-next/typescript";

const config = [
  { ignores: [".next/**", "node_modules/**", "desktop/**", "next-env.d.ts", "supabase/.temp/**", "coverage/**"] },
  ...coreWebVitals,
  ...typescript,
  {
    // Aturan React Compiler dari eslint-config-next 16: kode lama belum dirapikan,
    // jadi tampil sebagai peringatan (tidak menggagalkan CI) sampai dibereskan.
    rules: { "react-hooks/refs": "warn", "react-hooks/set-state-in-effect": "warn" },
  },
];

export default config;
